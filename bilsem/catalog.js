(function () {
  'use strict';

  const bank = window.BilsemBank;
  const karne = window.BilsemKarne;

  const catalogSection = document.getElementById('denemeler');
  const examList = document.getElementById('exam-list');
  const catalogTitle = document.getElementById('catalog-title');
  const catalogSubtitle = document.getElementById('catalog-subtitle');
  const progressStrip = document.getElementById('grade-progress');
  const filterGroup = document.getElementById('difficulty-filters');
  const gradeCards = [...document.querySelectorAll('[data-grade-card]')];
  const formatNumber = new Intl.NumberFormat('tr-TR');
  const totalQuestions = bank.catalog.reduce((sum, e) => sum + e.count, 0);
  document.getElementById('hub-exam-count').textContent = `${bank.catalog.length} özgün deneme`;
  document.getElementById('hub-question-count').textContent = `${formatNumber.format(totalQuestions)} soru`;

  let activeTierFilter = 'all';

  function tierBucket(level) {
    if (level <= 2) return 'basic';
    if (level <= 4) return 'mid';
    return 'adv';
  }

  function tierClass(level) {
    if (level <= 2) return 'tier-basic';
    if (level <= 4) return 'tier-mid';
    if (level <= 6) return 'tier-high';
    return 'tier-expert';
  }

  function updateGradeCardBadges(bestMap) {
    gradeCards.forEach(card => {
      const g = Number(card.dataset.gradeCard);
      const gradeExams = bank.catalog.filter(e => e.grade === g);
      const done = gradeExams.filter(e => bestMap[e.id]).length;
      const counts = gradeExams.map(e => e.count);
      const metaEl = card.querySelector('[data-grade-progress]');
      if (metaEl) {
        metaEl.textContent = done > 0
          ? `${done} / ${gradeExams.length} deneme tamamlandı`
          : `${gradeExams.length} deneme · ${Math.min(...counts)}–${Math.max(...counts)} soru`;
      }
    });
  }

  function renderGradeProgress(grade, gradeExams, bestMap) {
    const gradeHistory = karne.readHistory().filter(h => h.grade === grade);
    const doneExams = gradeExams.filter(e => bestMap[e.id]);
    if (!doneExams.length && !gradeHistory.length) {
      progressStrip.hidden = true;
      return;
    }
    progressStrip.hidden = false;
    const avgScore = gradeHistory.length
      ? Math.round(gradeHistory.reduce((s, h) => s + (h.score100 || 0), 0) / gradeHistory.length)
      : null;
    const latest = gradeHistory[0] || null;

    progressStrip.innerHTML = `
      <div class="hub-prog-item">
        <span>Tamamlanan</span>
        <strong>${doneExams.length} / ${gradeExams.length} Deneme</strong>
      </div>
      <div class="hub-prog-item">
        <span>Ortalama Puan</span>
        <strong>${avgScore !== null ? avgScore + ' / 100' : '—'}</strong>
      </div>
      <div class="hub-prog-item">
        <span>Toplam Çözüm</span>
        <strong>${gradeHistory.length} Oturum</strong>
      </div>
      ${latest ? `
        <a class="hub-prog-karne" href="/bilsem/deneme.html?id=${latest.examId}&karne=${encodeURIComponent(latest.attemptId)}">
          📊 Son Karneyi Aç (Deneme ${latest.examNumber}) →
        </a>
      ` : ''}
    `;
  }

  function renderCatalog() {
    const bestMap = karne.getBestByExam();
    updateGradeCardBadges(bestMap);

    const grade = Number(new URLSearchParams(location.search).get('sinif'));
    const hasGrade = [1, 2, 3].includes(grade);

    gradeCards.forEach(card => {
      if (Number(card.dataset.gradeCard) === grade) card.setAttribute('aria-current', 'true');
      else card.removeAttribute('aria-current');
    });

    catalogSection.hidden = !hasGrade;
    if (!hasGrade) return;

    const gradeExams = bank.catalog.filter(e => e.grade === grade);
    const totalQ = gradeExams.reduce((sum, e) => sum + e.count, 0);
    catalogTitle.textContent = `${grade}. Sınıf BİLSEM Deneme Parkuru`;
    if (catalogSubtitle) {
      catalogSubtitle.textContent = `${gradeExams.length} deneme · ${formatNumber.format(totalQ)} soru · ${bank.TYPES_LIST.length} yetenek alanı`;
    }

    renderGradeProgress(grade, gradeExams, bestMap);

    const practiceCount = gradeExams.filter(e => e.practice).length;
    filterGroup.querySelector('[data-tier="all"]').textContent = `Tümü (${gradeExams.length})`;
    filterGroup.querySelector('[data-tier="practice"]').textContent = `Ek Provalar (${practiceCount})`;
    const filtered = gradeExams.filter(e => activeTierFilter === 'all' ||
      (activeTierFilter === 'practice' ? e.practice : tierBucket(e.level) === activeTierFilter));

    examList.replaceChildren(...filtered.map(exam => {
      const best = bestMap[exam.id];
      const latest = karne.getLatestAttemptForExam(exam.id);
      let inProgress = false;
      let completed = Boolean(best);
      try {
        const session = JSON.parse(sessionStorage.getItem('kemal-bilsem-session-v2:' + exam.id));
        inProgress = session?.finished === false && Number.isFinite(session.deadline);
        completed ||= session?.finished === true;
      } catch {}
      const action = inProgress ? 'Devam Et' : completed ? 'Tekrar Çöz' : 'Denemeyi Aç';
      const href = `/bilsem/deneme.html?id=${exam.id}${completed && !inProgress ? '&amp;retry=1' : ''}`;
      const card = document.createElement('article');
      card.className = `bilsem-exam-card ${best ? 'is-completed' : ''}`;

      const pips = Array.from({ length: 8 }, (_, i) =>
        `<i class="${i < exam.level ? 'is-on' : ''}"></i>`
      ).join('');

      const bestHTML = best ? `
        <div class="exam-card-best">
          <span>✓ En İyi: <strong>${best.correct}/${exam.count}</strong>${best.score100 != null ? ` · ${best.score100} Puan` : ''}</span>
        </div>
      ` : '';

      const karneLinkHTML = latest ? `
        <a class="bilsem-btn-karne-mini" href="/bilsem/deneme.html?id=${exam.id}&karne=${encodeURIComponent(latest.attemptId)}">
          📊 Karneyi Gör
        </a>
      ` : '';

      card.innerHTML = `
        <div class="exam-card-top">
          <span class="exam-num-badge">${exam.practice ? 'Ek Prova' : 'Deneme'} ${exam.number}</span>
          <span class="exam-tier-pill ${tierClass(exam.level)}">${exam.tier}</span>
        </div>
        <h3>${exam.title}</h3>
        <p class="exam-card-focus">${exam.focus}</p>
        <div class="exam-diff-meter" aria-label="Zorluk seviyesi 8 üzerinden ${exam.level}">
          <small>Zorluk ${exam.level}/8</small>
          <div class="diff-pips">${pips}</div>
        </div>
        <div class="exam-card-meta">
          <span>📝 ${exam.count} soru</span>
          <span>⏱ ${exam.minutes} dk</span>
          <span>🧩 ${exam.testedTypes.length} alan</span>
        </div>
        ${bestHTML}
        <div class="exam-card-actions">
          <a class="bilsem-btn-start" href="${href}" aria-label="${action} · ${grade}. sınıf, Deneme ${exam.number}, ${exam.title}">
            ${action} →
          </a>
          ${karneLinkHTML}
        </div>
      `;
      return card;
    }));
  }

  // Render 4 Pillars + 12 Cognitive Ability Domains showcase
  function renderAbilityShowcase() {
    const grid = document.getElementById('pillar-grid');
    if (!grid) return;
    const pillars = Object.values(bank.PILLARS);
    grid.replaceChildren(...pillars.map(p => {
      const box = document.createElement('article');
      box.className = 'hub-pillar-card';
      const types = bank.TYPES_LIST
        .filter(t => bank.TYPE_META[t].pillar === p.id)
        .map(t => {
          const tm = bank.TYPE_META[t];
          return `<li><span>${tm.icon}</span> ${tm.label}</li>`;
        }).join('');
      box.innerHTML = `
        <div class="hub-pillar-head" style="--pcol:${p.color}">
          <h3>${p.label}</h3>
          <p>${p.description}</p>
        </div>
        <ul>${types}</ul>
      `;
      return box;
    }));
  }

  // Wire Grade Card navigation
  gradeCards.forEach(card => {
    card.addEventListener('click', event => {
      if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      activeTierFilter = 'all';
      if (filterGroup) {
        [...filterGroup.querySelectorAll('button')].forEach(b => {
          b.classList.toggle('is-active', b.dataset.tier === 'all');
          b.setAttribute('aria-pressed', String(b.dataset.tier === 'all'));
        });
      }
      if (location.search !== card.search) history.pushState(null, '', card.search);
      renderCatalog();
      catalogTitle.focus({ preventScroll: true });
      catalogSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  // Wire Difficulty Filter pills
  if (filterGroup) {
    filterGroup.addEventListener('click', e => {
      const btn = e.target.closest('button[data-tier]');
      if (!btn) return;
      activeTierFilter = btn.dataset.tier;
      [...filterGroup.querySelectorAll('button')].forEach(b => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      renderCatalog();
    });
  }

  window.addEventListener('popstate', renderCatalog);
  window.addEventListener('pageshow', event => { if (event.persisted) renderCatalog(); });
  renderAbilityShowcase();
  renderCatalog();
})();
