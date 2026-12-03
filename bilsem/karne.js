(function (root) {
  'use strict';

  const HISTORY_KEY = 'kemal-bilsem-history-v2';
  const LEGACY_BEST_KEY = 'kemal-bilsem-best-v1';
  const STUDENT_NAME_KEY = 'kemal-bilsem-student-v2';
  const LETTERS = ['A', 'B', 'C', 'D'];

  function getBank() {
    return root.BilsemBank || (typeof require === 'function' ? require('./bank.js') : null);
  }

  function getVisual() {
    return root.BilsemVisual || (typeof require === 'function' ? require('./visual.js') : null);
  }

  function formatDuration(totalSeconds) {
    const sec = Math.max(0, Math.round(totalSeconds || 0));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    if (m === 0) return `${s} sn`;
    return `${m} dk ${String(s).padStart(2, '0')} sn`;
  }

  function formatDateTR(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('tr-TR', {
        day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    } catch {
      return '';
    }
  }

  function readHistory() {
    try {
      const raw = JSON.parse(localStorage.getItem(HISTORY_KEY));
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  function readLegacyBest() {
    try {
      const raw = JSON.parse(localStorage.getItem(LEGACY_BEST_KEY));
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  }

  function saveAttempt(attempt) {
    try {
      const list = readHistory().filter(item => item.attemptId !== attempt.attemptId);
      list.unshift(attempt);
      // Keep latest 80 attempts locally so storage stays fast and clean
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 80)));
      // Also update legacy best score key for seamless compatibility
      const best = readLegacyBest();
      const prev = Number.isInteger(best[attempt.examId]) ? best[attempt.examId] : 0;
      best[attempt.examId] = Math.max(prev, attempt.correct);
      localStorage.setItem(LEGACY_BEST_KEY, JSON.stringify(best));
    } catch {}
  }

  function getStudentName() {
    try {
      return String(localStorage.getItem(STUDENT_NAME_KEY) || '').trim();
    } catch {
      return '';
    }
  }

  function setStudentName(name) {
    try {
      const clean = String(name || '').trim().slice(0, 48);
      if (clean) localStorage.setItem(STUDENT_NAME_KEY, clean);
      else localStorage.removeItem(STUDENT_NAME_KEY);
    } catch {}
  }

  function getBestByExam() {
    const legacy = readLegacyBest();
    const map = {};
    Object.entries(legacy).forEach(([examId, correct]) => {
      if (Number.isInteger(correct)) map[examId] = { correct, score100: null, attemptId: null };
    });
    readHistory().forEach(a => {
      const cur = map[a.examId];
      if (!cur || a.correct > cur.correct || (a.correct === cur.correct && !cur.attemptId)) {
        map[a.examId] = {
          correct: a.correct,
          total: a.total,
          score100: a.score100,
          accuracy: a.accuracy,
          attemptId: a.attemptId,
          finishedAt: a.finishedAt
        };
      }
    });
    return map;
  }

  function getLatestAttemptForExam(examId) {
    return readHistory().find(a => a.examId === examId) || null;
  }

  function getAttemptById(attemptId) {
    return readHistory().find(a => a.attemptId === attemptId) || null;
  }

  function masteryInfo(pct) {
    if (pct >= 85) return { key: 'strong', label: 'Çok Güçlü', color: '#15803d', bg: '#dcfce7' };
    if (pct >= 65) return { key: 'good', label: 'İyi Düzey', color: '#1d4ed8', bg: '#dbeafe' };
    if (pct >= 45) return { key: 'growing', label: 'Gelişmekte', color: '#b45309', bg: '#fef3c7' };
    return { key: 'focus', label: 'Pratik Gerekli', color: '#be123c', bg: '#ffe4e6' };
  }

  function readinessBadge(score100) {
    if (score100 >= 88) {
      return {
        title: 'Bu denemede güçlü sonuç',
        tier: 'gold',
        stars: 5,
        summary: 'Bu denemede soruların büyük bölümünü doğru çözdün.'
      };
    }
    if (score100 >= 74) {
      return {
        title: 'İleri Düzey Hazırlık',
        tier: 'emerald',
        stars: 4,
        summary: 'Yanlış ve boş bıraktığın sorulara bakarak çalışmaya devam edebilirsin.'
      };
    }
    if (score100 >= 55) {
      return {
        title: 'Gelişmekte Olan Performans',
        tier: 'sky',
        stars: 3,
        summary: 'Güzel bir temel kurmuşsun! Özellikle zorlandığın yetenek alanlarındaki soru çözümlerini inceleyerek hızla ilerleyebilirsin.'
      };
    }
    return {
      title: 'Başlangıç Adımı',
      tier: 'amber',
      stars: 2,
      summary: 'Her deneme yeni bir keşiftir! Yanlış ve boş soruların ipuçlarını inceleyip yeniden çözerek büyük fark yaratabilirsin.'
    };
  }

  // Pure analytical computation for the detailed Karne
  function computeReport(exam, questions, answers, timingsMs = [], meta = {}) {
    const bank = getBank();
    const { PILLARS, TYPE_META, catalog } = bank;
    const total = questions.length;
    let correct = 0, wrong = 0, blank = 0;
    let weightedEarned = 0, weightedMax = 0;

    const domainMap = {};
    const pillarMap = {};
    Object.values(PILLARS).forEach(p => {
      pillarMap[p.id] = { id: p.id, label: p.label, short: p.short, color: p.color, correct: 0, wrong: 0, blank: 0, total: 0, timeMs: 0 };
    });

    const waves = [
      { wave: 0, label: '1. Bölüm · Isınma', correct: 0, total: 0 },
      { wave: 1, label: '2. Bölüm · Standart', correct: 0, total: 0 },
      { wave: 2, label: '3. Bölüm · İleri Zorluk', correct: 0, total: 0 }
    ];

    let totalTimeMs = 0;
    let answeredTimeMs = 0;
    let answeredCount = 0;
    let rushedWrong = 0;
    let carefulCorrect = 0;

    questions.forEach((q, i) => {
      const sel = answers[i];
      const tMs = Number.isFinite(timingsMs[i]) && timingsMs[i] > 0 ? timingsMs[i] : 0;
      const weight = q.wave === 2 ? 1.25 : q.wave === 1 ? 1.1 : 1.0;
      weightedMax += weight;
      totalTimeMs += tMs;

      if (!domainMap[q.type]) {
        const tm = TYPE_META[q.type];
        domainMap[q.type] = {
          type: q.type,
          label: tm.label,
          icon: tm.icon,
          pillar: tm.pillar,
          tip: tm.tip,
          correct: 0,
          wrong: 0,
          blank: 0,
          total: 0,
          timeMs: 0
        };
      }
      const dom = domainMap[q.type];
      const pil = pillarMap[q.pillar || TYPE_META[q.type].pillar];
      const wv = waves[q.wave] || waves[1];

      dom.total++;
      dom.timeMs += tMs;
      pil.total++;
      pil.timeMs += tMs;
      wv.total++;

      if (sel === null || sel === undefined) {
        blank++;
        dom.blank++;
        pil.blank++;
      } else {
        answeredCount++;
        answeredTimeMs += tMs;
        if (sel === q.answer) {
          correct++;
          dom.correct++;
          pil.correct++;
          wv.correct++;
          weightedEarned += weight;
          if (tMs >= 8000) carefulCorrect++;
        } else {
          wrong++;
          dom.wrong++;
          pil.wrong++;
          if (tMs > 0 && tMs < 5000) rushedWrong++;
        }
      }
    });

    const accuracy = total ? Math.round((correct / total) * 100) : 0;
    const score100 = weightedMax ? Math.round((weightedEarned / weightedMax) * 100) : 0;
    const badge = readinessBadge(score100);

    const domainStats = Object.values(domainMap).map(d => {
      const pct = d.total ? Math.round((d.correct / d.total) * 100) : 0;
      const avgSec = d.total ? Math.round(d.timeMs / d.total / 1000) : 0;
      return { ...d, pct, avgSec, mastery: masteryInfo(pct) };
    });

    const pillarStats = Object.values(pillarMap).map(p => {
      const pct = p.total ? Math.round((p.correct / p.total) * 100) : 0;
      return { ...p, pct, mastery: masteryInfo(pct) };
    });

    const waveStats = waves.filter(w => w.total > 0).map(w => ({
      ...w,
      pct: Math.round((w.correct / w.total) * 100)
    }));

    const sortedByPctDesc = domainStats.slice().sort((a, b) => b.pct - a.pct || b.total - a.total);
    const strongDomains = sortedByPctDesc.filter(d => d.pct >= 75).slice(0, 3);
    const focusDomains = domainStats.slice().sort((a, b) => a.pct - b.pct || b.wrong - a.wrong).filter(d => d.pct < 75).slice(0, 3);

    const timedDomains = domainStats.filter(d => d.avgSec > 0);
    const fastestDomain = timedDomains.length ? timedDomains.slice().sort((a, b) => a.avgSec - b.avgSec)[0] : null;
    const slowestDomain = timedDomains.length ? timedDomains.slice().sort((a, b) => b.avgSec - a.avgSec)[0] : null;
    const elapsedSec = Number.isFinite(meta.elapsedSec) ? meta.elapsedSec : Math.round(totalTimeMs / 1000);
    const avgSecPerQ = answeredCount ? Math.round((answeredTimeMs || elapsedSec * 1000) / answeredCount / 1000) : 0;

    // Pacing advice
    let pacingNote = 'Sorulara dengeli bir süre ayırarak düzenli bir tempoda ilerledin.';
    if (meta.timedOut) {
      pacingNote = 'Süre dolduğunda işaretlediğin cevaplar değerlendirildi.';
    } else if (rushedWrong >= 3) {
      pacingNote = `${rushedWrong} yanlış soruda cevap ekranına 5 saniyeden az zaman ayırdın. İlerlemeye geçmeden önce seçenekleri bir kez daha karşılaştırabilirsin.`;
    } else if (avgSecPerQ > 0 && avgSecPerQ <= 18 && accuracy >= 80) {
      pacingNote = 'Bu denemede kısa sürede çok sayıda doğru yanıt verdin.';
    } else if (blank >= Math.ceil(total * 0.2)) {
      pacingNote = 'Bazı sorular boş kaldı. Soru incelemesinden bu soruların açıklamalarına bakabilirsin.';
    }

    // Recommend next exam in same grade
    const sameGradeExams = catalog.filter(e => e.grade === exam.grade);
    let recommendedExam = sameGradeExams.find(e => e.number === exam.number + 1) || null;
    if (accuracy < 55) {
      recommendedExam = exam;
    } else if (!recommendedExam && exam.grade < 3 && accuracy >= 85) {
      recommendedExam = catalog.find(e => e.grade === exam.grade + 1 && e.number === 1) || null;
    }

    return {
      examId: exam.id,
      grade: exam.grade,
      examNumber: exam.number,
      examTitle: exam.title,
      examTier: exam.tier,
      examLevel: exam.level,
      studentName: meta.studentName || 'Öğrenci',
      mode: meta.mode === 'practice' ? 'practice' : 'real',
      timedOut: !!meta.timedOut,
      finishedAt: meta.finishedAt || new Date().toISOString(),
      total,
      correct,
      wrong,
      blank,
      accuracy,
      score100,
      badge,
      pillarStats,
      domainStats,
      waveStats,
      strongDomains,
      focusDomains,
      timing: {
        elapsedSec,
        avgSecPerQ,
        rushedWrong,
        carefulCorrect,
        fastestDomain,
        slowestDomain,
        pacingNote
      },
      recommendedExam
    };
  }

  // Build crisp SVG Radar Chart across the 4 Cognitive Pillars
  function buildRadarSVG(pillarStats) {
    const w = 390, h = 296;
    const cx = w / 2, cy = h / 2;
    const maxR = 84;
    const count = pillarStats.length;
    const angle = i => (i * Math.PI * 2) / count - Math.PI / 2;
    const pt = (i, ratio) => [
      cx + Math.cos(angle(i)) * maxR * ratio,
      cy + Math.sin(angle(i)) * maxR * ratio
    ];

    const rings = [0.25, 0.5, 0.75, 1].map(r => {
      const pts = pillarStats.map((_, i) => pt(i, r).map(n => n.toFixed(1)).join(',')).join(' ');
      return `<polygon points="${pts}" fill="${r === 1 ? '#f8fafc' : 'none'}" stroke="#cbd5e1" stroke-width="${r === 1 ? 1.5 : 1}" stroke-dasharray="${r === 1 ? '' : '3,3'}"/>`;
    }).join('');

    const axes = pillarStats.map((_, i) => {
      const [x, y] = pt(i, 1);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#cbd5e1" stroke-width="1"/>`;
    }).join('');

    const dataPts = pillarStats.map((p, i) => pt(i, Math.max(0.08, p.pct / 100)).map(n => n.toFixed(1)).join(',')).join(' ');
    const dots = pillarStats.map((p, i) => {
      const [x, y] = pt(i, Math.max(0.08, p.pct / 100));
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="${p.color}" stroke="#ffffff" stroke-width="2"/>`;
    }).join('');

    const labels = pillarStats.map((p, i) => {
      const [x, y] = pt(i, 1.2);
      const anchor = Math.abs(x - cx) < 10 ? 'middle' : x > cx ? 'start' : 'end';
      const lx = anchor === 'start' ? x + 4 : anchor === 'end' ? x - 4 : x;
      const dy = y < cy - 10 ? -8 : y > cy + 10 ? 10 : -2;
      return `<text x="${lx.toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="${anchor}" font-size="12" font-weight="800" fill="#1e293b">${p.short}</text>
        <text x="${lx.toFixed(1)}" y="${(y + dy + 15).toFixed(1)}" text-anchor="${anchor}" font-size="11.5" font-weight="800" fill="${p.color}">%${p.pct}</text>`;
    }).join('');

    return `<svg class="karne-radar-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="4 ana bilişsel beceri grubu radar grafiği">
      ${rings}${axes}
      <polygon points="${dataPts}" fill="rgba(116, 184, 42, 0.24)" stroke="#5a9a1a" stroke-width="2.6" stroke-linejoin="round"/>
      ${dots}${labels}
    </svg>`;
  }

  // Build crisp SVG Progress Trend Chart for past attempts in same grade
  function buildTrendSVG(gradeHistory) {
    const items = gradeHistory.slice(0, 8).reverse();
    if (items.length < 2) return '';
    const w = 480, h = 148, padL = 34, padR = 18, padT = 18, padB = 30;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const xAt = i => padL + (i / (items.length - 1)) * plotW;
    const yAt = score => padT + plotH - (Math.max(0, Math.min(100, score)) / 100) * plotH;

    const gridLines = [0, 50, 100].map(v => {
      const y = yAt(v).toFixed(1);
      return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="3,3"/>
        <text x="${padL - 8}" y="${Number(y) + 4}" text-anchor="end" font-size="10.5" fill="#64748b" font-weight="700">${v}</text>`;
    }).join('');

    const pathD = items.map((it, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(it.score100).toFixed(1)}`).join(' ');
    const areaD = `${pathD} L ${xAt(items.length - 1).toFixed(1)} ${yAt(0).toFixed(1)} L ${xAt(0).toFixed(1)} ${yAt(0).toFixed(1)} Z`;

    const points = items.map((it, i) => {
      const x = xAt(i).toFixed(1), y = yAt(it.score100).toFixed(1);
      return `<circle cx="${x}" cy="${y}" r="5" fill="#2b6cb0" stroke="#fff" stroke-width="2"/>
        <text x="${x}" y="${Number(y) - 9}" text-anchor="middle" font-size="11" font-weight="800" fill="#1e293b">${it.score100}</text>
        <text x="${x}" y="${h - 8}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#475569">D${it.examNumber}</text>`;
    }).join('');

    return `<svg class="karne-trend-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Deneme gelişim grafiği">
      ${gridLines}
      <path d="${areaD}" fill="rgba(43, 108, 176, 0.12)"/>
      <path d="${pathD}" fill="none" stroke="#2b6cb0" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      ${points}
    </svg>`;
  }

  function escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Full Karne DOM Renderer
  function renderKarne(container, report, questions, answers, timingsMs = []) {
    const visual = getVisual();
    const bank = getBank();
    const catalogHref = `/bilsem/index.html?sinif=${report.grade}`;
    const retryHref = `/bilsem/deneme.html?id=${report.examId}&retry=1`;
    const nextHref = report.recommendedExam ? `/bilsem/deneme.html?id=${report.recommendedExam.id}&amp;retry=1` : catalogHref;
    const nextIsRetry = report.recommendedExam?.id === report.examId;
    const sameGradeHistory = readHistory().filter(h => h.grade === report.grade);
    const starsStr = '★'.repeat(report.badge.stars) + '☆'.repeat(5 - report.badge.stars);

    const circumference = 2 * Math.PI * 52;
    const dashOffset = circumference * (1 - report.score100 / 100);

    container.innerHTML = `
      <div class="karne-sheet">
        <header class="karne-banner karne-tier-${report.badge.tier}">
          <div class="karne-banner-top">
            <div class="karne-brand">
              <span class="karne-seal" aria-hidden="true">🎓</span>
              <div>
                <p class="karne-eyebrow">KEMAL ÖĞRETMENİM · BİLSEM HAZIRLIK AKADEMİSİ</p>
                <h1 id="result-title" tabindex="-1">BİLSEM Deneme Karnesi</h1>
              </div>
            </div>
            <div class="karne-actions-top no-print">
              <button type="button" class="bilsem-btn-print" id="karne-print-btn">🖨️ Yazdır / PDF</button>
              <a class="bilsem-btn-ghost" href="${catalogHref}">← Denemelere Dön</a>
            </div>
          </div>

          <div class="karne-identity">
            <div><span>Öğrenci</span><strong>${escapeHTML(report.studentName)}</strong></div>
            <div><span>Sınıf & Deneme</span><strong>${report.grade}. Sınıf · Deneme ${report.examNumber}: ${escapeHTML(report.examTitle)}</strong></div>
            <div><span>Zorluk Seviyesi</span><strong>Seviye ${report.examLevel}/8 (${escapeHTML(report.examTier)})</strong></div>
            <div><span>Çözme biçimi</span><strong>${report.mode === 'real' ? 'Süreli Deneme' : 'Alıştırma Modu'}</strong></div>
            <div><span>Tarih</span><strong>${escapeHTML(formatDateTR(report.finishedAt))}</strong></div>
          </div>
        </header>

        <dl class="karne-kpi-grid" aria-label="Deneme özeti">
          <div class="kpi-correct"><dt>Doğru</dt><dd>${report.correct}</dd><small>${report.total} soruda</small></div>
          <div class="kpi-wrong"><dt>Yanlış</dt><dd>${report.wrong}</dd></div>
          <div class="kpi-blank"><dt>Boş</dt><dd>${report.blank}</dd></div>
          <div class="kpi-speed"><dt>Kullanılan süre</dt><dd>${formatDuration(report.timing.elapsedSec)}</dd></div>
        </dl>
        <section class="karne-next-callout" aria-label="Sonraki çalışma">
          <p>Önerilen sonraki çalışma</p>
          ${nextIsRetry ? '<strong>Bu denemenin çözümlerini incele, ardından yeniden dene.</strong>'
            : report.recommendedExam
              ? `<a href="${nextHref}">${report.recommendedExam.grade}. sınıf · Deneme ${report.recommendedExam.number} · ${escapeHTML(report.recommendedExam.title)} →</a>`
              : '<strong>Çözüm açıklamalarından tekrar etmek istediğin soruları seç.</strong>'}
        </section>
        <details class="karne-detail" id="karne-analysis">
          <summary>Alanlar, süre ve gelişim ayrıntıları</summary>
          <div class="karne-detail-content">
        <section class="karne-hero-metrics">
          <div class="karne-gauge-box">
            <svg class="karne-gauge" viewBox="0 0 128 128" aria-label="Ağırlıklı deneme puanı ${report.score100}">
              <circle cx="64" cy="64" r="52" fill="none" stroke="#e2e8f0" stroke-width="12"/>
              <circle cx="64" cy="64" r="52" fill="none" stroke="#65a30d" stroke-width="12"
                stroke-linecap="round" transform="rotate(-90 64 64)"
                stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}"/>
              <text x="64" y="61" text-anchor="middle" font-size="31" font-weight="900" fill="#0f172a">${report.score100}</text>
              <text x="64" y="81" text-anchor="middle" font-size="11.5" font-weight="800" fill="#64748b">100 PUAN</text>
            </svg>
            <div class="karne-badge-copy">
              <p class="karne-stars" aria-label="${report.badge.stars} yıldız">${starsStr}</p>
              <h2>${escapeHTML(report.badge.title)}</h2>
              <p>${escapeHTML(report.badge.summary)} Puan, bu denemenin zorluk ağırlıklarına göre hesaplanır.</p>
            </div>
          </div>

          <p>Doğru cevap oranı %${report.accuracy}${report.timedOut ? ' · Süre doldu' : ''}</p>
        </section>

        <section class="karne-grid-two">
          <article class="karne-card">
            <h3>🕸️ Bilişsel Beceri Profili (4 Ana Alan)</h3>
            <div class="karne-radar-wrap">
              ${buildRadarSVG(report.pillarStats)}
            </div>
            <div class="karne-pillar-list">
              ${report.pillarStats.map(p => `
                <div class="karne-pillar-row">
                  <div class="karne-pillar-head">
                    <strong>${escapeHTML(p.label)}</strong>
                    <span>${p.correct}/${p.total} · <b>%${p.pct}</b></span>
                  </div>
                  <div class="karne-bar"><i style="width:${p.pct}%;background:${p.color}"></i></div>
                </div>
              `).join('')}
            </div>
          </article>

          <article class="karne-card">
            <h3>📈 Zorluk Aşamalarına Göre Başarı</h3>
            <p class="karne-subnote">Deneme, kolaydan zora üç aşamada ilerler.</p>
            <div class="karne-wave-list">
              ${report.waveStats.map(w => `
                <div class="karne-wave-row">
                  <div class="karne-pillar-head">
                    <strong>${escapeHTML(w.label)}</strong>
                    <span>${w.correct}/${w.total} (%${w.pct})</span>
                  </div>
                  <div class="karne-bar"><i style="width:${w.pct}%;background:${w.wave === 0 ? '#16a34a' : w.wave === 1 ? '#0284c7' : '#7c3aed'}"></i></div>
                </div>
              `).join('')}
            </div>

            <div class="karne-timing-box">
              <h4>⏱️ Zaman Yönetimi Analizi</h4>
              <p>${escapeHTML(report.timing.pacingNote)}</p>
              <ul class="karne-timing-facts">
                ${report.timing.fastestDomain ? `<li>En hızlı alan: <strong>${escapeHTML(report.timing.fastestDomain.label)}</strong> (ort. ${report.timing.fastestDomain.avgSec} sn)</li>` : ''}
                ${report.timing.slowestDomain ? `<li>En çok düşündüren alan: <strong>${escapeHTML(report.timing.slowestDomain.label)}</strong> (ort. ${report.timing.slowestDomain.avgSec} sn)</li>` : ''}
                <li>Acele edilen yanlışlar (&lt;5 sn): <strong>${report.timing.rushedWrong}</strong> · Dikkatli doğrular: <strong>${report.timing.carefulCorrect}</strong></li>
              </ul>
            </div>
          </article>
        </section>

        <section class="karne-card">
          <h3>🎯 12 Yetenek Alanı Detaylı Performans Tablosu</h3>
          <div class="karne-table-wrap">
            <table class="karne-table">
              <thead>
                <tr>
                  <th>Yetenek Alanı</th>
                  <th>Doğru</th>
                  <th>Yanlış</th>
                  <th>Boş</th>
                  <th>Başarı</th>
                  <th>Ort. Süre</th>
                  <th>Değerlendirme</th>
                </tr>
              </thead>
              <tbody>
                ${report.domainStats.map(d => `
                  <tr>
                    <td><span class="karne-dom-name">${d.icon} ${escapeHTML(d.label)}</span></td>
                    <td><strong>${d.correct}</strong>/${d.total}</td>
                    <td>${d.wrong}</td>
                    <td>${d.blank}</td>
                    <td>
                      <div class="karne-cell-bar">
                        <span>%${d.pct}</span>
                        <div class="karne-bar"><i style="width:${d.pct}%;background:${d.mastery.color}"></i></div>
                      </div>
                    </td>
                    <td>${d.avgSec ? d.avgSec + ' sn' : '—'}</td>
                    <td><span class="karne-tag" style="color:${d.mastery.color};background:${d.mastery.bg}">${d.mastery.label}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>

        <section class="karne-grid-two">
          <article class="karne-card karne-advice-card">
            <h3>Çalışma önerileri</h3>
            ${report.strongDomains.length ? `
              <div class="karne-highlight-box is-good">
                <strong>🌟 En Güçlü Yönlerin:</strong>
                <p>${report.strongDomains.map(d => `${escapeHTML(d.label)} (%${d.pct})`).join(', ')} alanlarında harika bir hakimiyet gösterdin!</p>
              </div>
            ` : ''}
            ${report.focusDomains.length ? `
              <div class="karne-highlight-box is-focus">
                <strong>🚀 Geliştirebileceğin Öncelikli Alanlar:</strong>
                <ul>
                  ${report.focusDomains.map(d => `<li><strong>${escapeHTML(d.label)} (%${d.pct}):</strong> ${escapeHTML(d.tip)}</li>`).join('')}
                </ul>
              </div>
            ` : `
              <div class="karne-highlight-box is-good">
                <strong>🏆 Tüm Alanlarda Üstün Başarı!</strong>
                <p>Bütün yetenek alanlarında %75 ve üzeri başarı yakaladın. Bir sonraki zorluk seviyesindeki denemeye geçmeye hazırsın!</p>
              </div>
            `}
          </article>

          <article class="karne-card">
            <h3>📊 ${report.grade}. Sınıf Gelişim Grafiği</h3>
            ${sameGradeHistory.length >= 2
              ? `<p class="karne-subnote">Bu sınıfta tamamladığın son ${Math.min(8, sameGradeHistory.length)} denemenin puan değişimi:</p>${buildTrendSVG(sameGradeHistory)}`
              : '<p class="karne-subnote">Gelişim grafiği, bu sınıfta iki deneme tamamlandığında görünür.</p>'
            }
          </article>
        </section>
          </div>
        </details>

        <section class="karne-cta-bar no-print">
          ${report.recommendedExam && report.recommendedExam.id !== report.examId
            ? `<a class="bilsem-btn-orange" href="${nextHref}">Sıradaki Önerilen Deneme: Deneme ${report.recommendedExam.number} →</a>`
            : ''}
          <a class="bilsem-btn-primary" href="${retryHref}" id="try-again">🔄 Bu Denemeyi Yeniden Çöz</a>
          <a class="bilsem-btn-secondary" href="${catalogHref}" id="result-return">📋 Tüm Denemelere Dön</a>
        </section>

        <details class="karne-detail karne-review-section no-print" id="karne-review">
          <summary id="review-heading">Soruları ve çözümleri incele</summary>
          <div class="karne-detail-content">
          <div class="karne-review-header">
            <div>
              <p class="karne-subnote">Hatalarını ve doğru çözümlerin püf noktalarını görselleriyle incele.</p>
            </div>
            <div class="karne-filter-group" role="group" aria-label="Soru filtresi">
              <button type="button" class="karne-filter is-active" data-filter="wrong">Yanlışlar (${report.wrong})</button>
              <button type="button" class="karne-filter" data-filter="blank">Boşlar (${report.blank})</button>
              <button type="button" class="karne-filter" data-filter="correct">Doğrular (${report.correct})</button>
              <button type="button" class="karne-filter" data-filter="all">Tümü (${report.total})</button>
            </div>
          </div>
          <div id="karne-review-list" class="karne-review-list"></div>
          </div>
        </details>
      </div>
    `;

    // Wire print button
    const printBtn = container.querySelector('#karne-print-btn');
    if (printBtn) {
      printBtn.addEventListener('click', () => {
        container.querySelector('#karne-analysis').open = true;
        if (typeof root.print === 'function') root.print();
      });
    }

    // Render interactive visual review list by filter
    const reviewList = container.querySelector('#karne-review-list');
    const filterButtons = [...container.querySelectorAll('.karne-filter')];

    function renderReview(filter) {
      reviewList.replaceChildren();
      const matching = questions.map((q, idx) => ({
        q,
        idx,
        sel: answers[idx],
        tSec: Math.round((timingsMs[idx] || 0) / 1000),
        state: answers[idx] === null || answers[idx] === undefined ? 'blank' : answers[idx] === q.answer ? 'correct' : 'wrong'
      })).filter(item => filter === 'all' || item.state === filter);

      if (!matching.length) {
        const empty = document.createElement('p');
        empty.className = 'karne-review-empty';
        empty.textContent = filter === 'wrong' ? 'Harika! Bu denemede hiç yanlış cevabın yok.'
          : filter === 'blank' ? 'Bu denemede boş bıraktığın soru yok.'
            : 'Bu filtreye uygun soru bulunamadı.';
        reviewList.append(empty);
        return;
      }

      matching.forEach(({ q, idx, sel, tSec, state }) => {
        const card = document.createElement('article');
        card.className = `karne-q-card is-${state}`;
        const statusLabel = state === 'correct' ? '✓ Doğru' : state === 'wrong' ? '✗ Yanlış' : '○ Boş';
        const tm = bank.TYPE_META[q.type];

        const head = document.createElement('div');
        head.className = 'karne-q-head';
        head.innerHTML = `
          <div>
            <span class="karne-q-num">Soru ${idx + 1}</span>
            <span class="karne-q-type">${tm.icon} ${escapeHTML(tm.label)}</span>
          </div>
          <div class="karne-q-meta">
            ${tSec > 0 ? `<span class="karne-q-time">⏱ ${tSec} sn</span>` : ''}
            <span class="karne-q-status status-${state}">${statusLabel}</span>
          </div>
        `;

        const promptEl = document.createElement('p');
        promptEl.className = 'karne-q-prompt';
        promptEl.textContent = q.prompt;

        const visWrap = document.createElement('div');
        visWrap.className = 'karne-q-visuals';
        if (q.cue) {
          const cueBox = document.createElement('div');
          cueBox.className = 'karne-q-stim';
          const lbl = document.createElement('small');
          lbl.textContent = 'Hafıza Kartı';
          cueBox.append(lbl, visual.render(q.cue, false));
          visWrap.append(cueBox);
        }
        if (q.visual) {
          const stimBox = document.createElement('div');
          stimBox.className = 'karne-q-stim';
          stimBox.append(visual.render(q.visual, false));
          visWrap.append(stimBox);
        }

        const optsRow = document.createElement('div');
        optsRow.className = 'karne-q-options';
        q.options.forEach((opt, oi) => {
          const cell = document.createElement('div');
          cell.className = 'karne-q-opt';
          if (oi === q.answer) cell.classList.add('is-correct-opt');
          if (sel === oi && oi !== q.answer) cell.classList.add('is-wrong-opt');
          const tag = document.createElement('span');
          tag.className = 'karne-q-letter';
          tag.textContent = LETTERS[oi] + (oi === q.answer ? ' ✓' : sel === oi ? ' ✗' : '');
          cell.append(tag, visual.render(opt, true));
          optsRow.append(cell);
        });

        const expl = document.createElement('p');
        expl.className = 'karne-q-expl';
        expl.innerHTML = `<strong>💡 Çözüm İpucu:</strong> ${escapeHTML(q.explanation)} <em>(Doğru cevap: ${LETTERS[q.answer]}${sel === null || sel === undefined ? ', Boş bırakıldı' : `, Senin cevabın: ${LETTERS[sel]}`})</em>`;

        card.append(head, promptEl);
        if (visWrap.childElementCount) card.append(visWrap);
        card.append(optsRow, expl);
        reviewList.append(card);
      });
    }

    // Default to 'wrong' if there are wrong answers, otherwise 'all'
    const initialFilter = report.wrong > 0 ? 'wrong' : report.blank > 0 ? 'blank' : 'all';
    filterButtons.forEach(btn => {
      const active = btn.dataset.filter === initialFilter;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
      btn.addEventListener('click', () => {
        filterButtons.forEach(b => {
          b.classList.toggle('is-active', b === btn);
          b.setAttribute('aria-pressed', String(b === btn));
        });
        renderReview(btn.dataset.filter);
      });
    });
    const review = container.querySelector('#karne-review');
    review.addEventListener('toggle', () => {
      if (review.open && !reviewList.childElementCount) renderReview(initialFilter);
    });
  }

  const api = {
    computeReport,
    renderKarne,
    readHistory,
    saveAttempt,
    getBestByExam,
    getLatestAttemptForExam,
    getAttemptById,
    getStudentName,
    setStudentName,
    formatDuration,
    formatDateTR
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BilsemKarne = api;
})(globalThis);
