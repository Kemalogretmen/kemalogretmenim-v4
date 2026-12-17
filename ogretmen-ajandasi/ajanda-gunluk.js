/* Öğretmen Ajandası: üst bardaki günlük şerit (saat, hava durumu, takvim notu).
 * Hava durumu verisini app.js'teki refreshAgendaWeather üretir ve 'kemal-agenda-weather' olayıyla yayınlar. */
(function () {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const SVG = (body, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const SUN = '<circle cx="12" cy="12" r="4.2" fill="#f6b73c" stroke="#e59a12"/><g stroke="#e59a12"><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></g>';
  const MOON = '<path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z" fill="#c9d4f2" stroke="#7c8fc4"/>';
  const CLOUD = (fill = '#e8eef6', stroke = '#8a9bb3', y = 0) => `<path d="M7.2 ${18.5 + y}h9.6a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.6A3.3 3.3 0 0 0 7.2 ${18.5 + y}Z" fill="${fill}" stroke="${stroke}"/>`;
  const ICONS = {
    clear_day: SUN,
    clear_night: MOON,
    partly_day: '<g transform="translate(-3 -3) scale(.8)">' + SUN + '</g>' + CLOUD('#f2f6fb', '#8a9bb3', 1),
    partly_night: '<g transform="translate(-2 -3) scale(.75)">' + MOON + '</g>' + CLOUD('#f2f6fb', '#8a9bb3', 1),
    cloudy: CLOUD('#e3e9f2', '#7d8ea6'),
    rain: CLOUD('#dfe6f0', '#6f819b', -3) + '<path d="M9 18.5l-1 2.5M13 18.5l-1 2.5M17 18.5l-1 2.5" stroke="#3b82c4"/>',
    snow: CLOUD('#eef2f8', '#7d8ea6', -3) + '<g stroke="#5aa0d8"><path d="M9 19v3M7.7 20.5h2.6M15 19v3M13.7 20.5h2.6"/></g>',
    thunder: CLOUD('#d6dde8', '#5e6f88', -3) + '<path d="M12.5 16.5 10.5 20h3l-2 3.5" stroke="#e59a12" fill="none"/>',
    fog: '<g stroke="#8a9bb3"><path d="M4 9h16M6 13h12M4 17h16"/></g>',
    none: CLOUD('#eef2f7', '#a3b0c2')
  };
  function iconKey(symbol) {
    const s = String(symbol || ''); const night = /night/.test(s);
    if (/thunder/.test(s)) return 'thunder';
    if (/snow|sleet/.test(s)) return 'snow';
    if (/rain/.test(s)) return 'rain';
    if (/fog/.test(s)) return 'fog';
    if (/partlycloudy|fair/.test(s)) return night ? 'partly_night' : 'partly_day';
    if (/cloudy/.test(s)) return 'cloudy';
    if (/clearsky/.test(s)) return night ? 'clear_night' : 'clear_day';
    return 'none';
  }
  const weatherIcon = symbol => SVG(ICONS[iconKey(symbol)], 'adb-wx-icon');
  const round = value => Number.isFinite(value) ? Math.round(value) : null;

  let bar = null, popover = null, last = window.kemalAgendaWeatherLast || { status: 'idle' };

  function build() {
    const topbar = document.querySelector('.main > .topbar');
    if (!topbar || document.getElementById('agendaDaybar')) return;
    bar = document.createElement('div');
    bar.id = 'agendaDaybar';
    bar.className = 'agenda-daybar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Günün özeti');
    bar.innerHTML = `
      <div class="adb-chip adb-clock" aria-live="off">
        ${SVG('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', 'adb-ico')}
        <span class="adb-txt"><strong data-adb-time>--:--</strong><small data-adb-date></small></span>
      </div>
      <button type="button" class="adb-chip adb-weather" aria-haspopup="dialog" aria-expanded="false" data-adb-weather>
        <span class="adb-wx" data-adb-wx-icon>${weatherIcon('')}</span>
        <span class="adb-txt"><strong data-adb-temp>--°</strong><small data-adb-cond>Hava durumu</small></span>
        <svg class="adb-caret" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M3 4.5 6 7.5l3-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
      </button>
      <button type="button" class="adb-chip adb-cal" data-adb-cal title="Bugünün takvimini aç">
        <span class="adb-calicon" aria-hidden="true"><i data-adb-mon></i><b data-adb-day></b></span>
        <span class="adb-txt"><strong>Takvim</strong><small data-adb-note>Bugün kayıt yok</small></span>
      </button>`;
    const switcher = topbar.querySelector('.class-switcher');
    topbar.insertBefore(bar, switcher || null);

    popover = document.createElement('div');
    popover.className = 'adb-popover';
    popover.hidden = true;
    popover.setAttribute('role', 'dialog');
    popover.setAttribute('aria-label', 'Hava durumu ayrıntıları');
    popover.innerHTML = `<div class="adb-pop-main" data-adb-pop-main></div>
      <label class="adb-pop-city"><span>Şehir</span></label>
      <p class="adb-pop-source" data-adb-source></p>`;
    bar.appendChild(popover);
    const select = document.getElementById('agendaWeatherCity');
    if (select) popover.querySelector('.adb-pop-city').appendChild(select);

    const wxBtn = bar.querySelector('[data-adb-weather]');
    const setOpen = open => {
      popover.hidden = !open;
      wxBtn.setAttribute('aria-expanded', String(open));
      if (open) { renderPopover(); (popover.querySelector('select') || popover).focus(); }
    };
    wxBtn.addEventListener('click', () => setOpen(popover.hidden));
    document.addEventListener('click', event => { if (!popover.hidden && !bar.contains(event.target)) setOpen(false); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && !popover.hidden) { setOpen(false); wxBtn.focus(); } });
    bar.querySelector('[data-adb-cal]').addEventListener('click', () => document.getElementById('agendaTodayNoteBtn')?.click());

    const note = document.getElementById('agendaDayNote');
    if (note) new MutationObserver(renderNote).observe(note, { childList: true, characterData: true, subtree: true });
    renderClock(); renderNote(); renderWeather();
    setInterval(renderClock, 15000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) renderClock(); });
  }

  function renderClock() {
    if (!bar) return;
    const now = new Date();
    bar.querySelector('[data-adb-time]').textContent = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    bar.querySelector('[data-adb-date]').textContent = now.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
    bar.querySelector('[data-adb-day]').textContent = String(now.getDate());
    bar.querySelector('[data-adb-mon]').textContent = now.toLocaleDateString('tr-TR', { month: 'short' }).replace('.', '');
  }
  function renderNote() {
    if (!bar) return;
    const text = (document.getElementById('agendaDayNote')?.textContent || '').trim();
    const empty = !text || /(kayıt|kaydı) yok/i.test(text);
    const el = bar.querySelector('[data-adb-note]');
    el.textContent = empty ? 'Bugün kayıt yok' : text;
    bar.querySelector('[data-adb-cal]').classList.toggle('has-note', !empty);
    bar.querySelector('[data-adb-cal]').title = empty ? 'Bugünün takvimini aç' : `Bugün: ${text}`;
  }
  function renderWeather() {
    if (!bar) return;
    const temp = bar.querySelector('[data-adb-temp]'), cond = bar.querySelector('[data-adb-cond]');
    const btn = bar.querySelector('[data-adb-weather]');
    btn.classList.toggle('is-error', last.status === 'error');
    if (last.status === 'ok') {
      bar.querySelector('[data-adb-wx-icon]').innerHTML = weatherIcon(last.symbol);
      temp.textContent = `${round(last.temperature)}°`;
      cond.textContent = [last.conditions, last.city].filter(Boolean).join(' · ');
      btn.title = `${last.city}: ${round(last.temperature)} °C${last.conditions ? ', ' + last.conditions : ''}`;
    } else {
      bar.querySelector('[data-adb-wx-icon]').innerHTML = weatherIcon('');
      temp.textContent = last.status === 'loading' ? '…' : '--°';
      cond.textContent = last.status === 'nocity' ? 'Şehir seçin' : last.status === 'error' ? 'Alınamadı · yeniden dene' : last.status === 'loading' ? `${last.city || ''} yükleniyor` : 'Hava durumu';
      btn.title = 'Hava durumu ayrıntıları ve şehir seçimi';
    }
    if (popover && !popover.hidden) renderPopover();
  }
  function renderPopover() {
    const main = popover.querySelector('[data-adb-pop-main]');
    const source = popover.querySelector('[data-adb-source]');
    if (last.status !== 'ok') {
      main.innerHTML = `<p class="adb-pop-msg">${last.status === 'error' ? 'Tahmin şu anda alınamadı. İnternet bağlantınızı kontrol edin; birkaç dakika içinde yeniden denenir.' : last.status === 'loading' ? 'Tahmin yükleniyor…' : 'Hava durumunu görmek için şehrinizi seçin.'}</p>` +
        (last.status === 'error' ? '<button type="button" class="ghost-btn" data-adb-retry>Şimdi yeniden dene</button>' : '');
      main.querySelector('[data-adb-retry]')?.addEventListener('click', () => document.getElementById('agendaWeatherCity')?.dispatchEvent(new Event('change')));
      source.textContent = '';
      return;
    }
    const facts = [
      Number.isFinite(last.min) && Number.isFinite(last.max) ? ['Bugün en düşük / yüksek', `${round(last.min)}° / ${round(last.max)}°`] : null,
      Number.isFinite(last.feels) ? ['Hissedilen', `${round(last.feels)}°`] : null,
      Number.isFinite(last.wind) ? ['Rüzgâr', `${round(last.wind)} km/sa`] : null,
      Number.isFinite(last.rain) ? ['Yağış olasılığı', `%${round(last.rain)}`] : null
    ].filter(Boolean);
    main.innerHTML = `<div class="adb-pop-now">${weatherIcon(last.symbol)}<div><strong>${round(last.temperature)}°C</strong><span>${esc(last.conditions || '')}</span></div></div>` +
      (facts.length ? `<dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : '') +
      (/(snow|sleet)/.test(last.symbol) || (Number.isFinite(last.max) && last.max <= 2) ? '<p class="adb-pop-tip">Soğuk bir gün: teneffüslerde öğrencilerin mont ve atkılarını hatırlatın.</p>' :
        /rain|thunder/.test(last.symbol) ? '<p class="adb-pop-tip">Yağış bekleniyor: beden eğitimi ve teneffüs etkinliklerini kapalı alana göre planlayın.</p>' : '');
    source.innerHTML = last.source === 'open-meteo'
      ? 'Kaynak: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>'
      : 'Kaynak: <a href="https://www.met.no/" target="_blank" rel="noopener">MET Norway</a>';
  }

  document.addEventListener('kemal-agenda-weather', event => { last = event.detail || { status: 'idle' }; renderWeather(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
  window.KemalAgendaDaybar = { weatherIcon, iconKey };
})();
