(function () {
  'use strict';

  const bank = window.BilsemBank;
  const visual = window.BilsemVisual;
  const sound = window.BilsemSound;
  const karne = window.BilsemKarne;
  const $ = id => document.getElementById(id);

  const params = new URLSearchParams(location.search);
  const examId = params.get('id');
  const viewKarneId = params.get('karne');

  const exam = bank.catalog.find(t => t.id === examId);
  if (!exam) {
    $('exam-title').textContent = 'Deneme bulunamadı';
    $('exam-description').textContent = 'BİLSEM denemeleri sayfasından sınıfını ve denemeni seçebilirsin.';
    $('setup-controls').hidden = true;
    $('start-exam').hidden = true;
    return;
  }

  const questions = bank.questionsFor(exam.id);
  const LETTERS = ['A', 'B', 'C', 'D'];
  const SESSION_KEY = 'kemal-bilsem-session-v2:' + exam.id;
  const catalogHref = '/bilsem/index.html?sinif=' + exam.grade;

  const finishDialog = $('finish-dialog');
  const exitDialog = $('exit-dialog');
  const mapDrawer = $('map-drawer');
  const clockEl = $('exam-clock');

  let state = null;
  let shownPhase = '';
  let lastTickSec = -1;
  let questionEnteredAt = 0;
  let timerHandle = null;

  // Wire static metadata on Start Screen
  $('return-link').href = catalogHref;
  $('start-meta').textContent = `${exam.grade}. Sınıf · Deneme ${exam.number} · Seviye ${exam.level}/8 (${exam.tier})`;
  $('exam-title').textContent = exam.title;
  $('exam-description').textContent = exam.focus;
  $('start-count').textContent = `${exam.count} Soru`;
  $('start-minutes').textContent = `${exam.minutes} Dakika`;
  $('start-level').textContent = `Seviye ${exam.level}/8 · ${exam.tier}`;
  $('running-title').textContent = `${exam.grade}. Sınıf · Deneme ${exam.number}`;
  document.title = `${exam.grade}. Sınıf Deneme ${exam.number}: ${exam.title} · BİLSEM | Kemal Öğretmenim`;

  // Populate difficulty pips & tested ability pills on setup screen
  const pipsEl = $('start-pips');
  if (pipsEl) {
    pipsEl.innerHTML = Array.from({ length: 8 }, (_, i) =>
      `<i class="${i < exam.level ? 'is-on' : ''}"></i>`
    ).join('');
  }
  const areasEl = $('start-areas');
  if (areasEl) {
    areasEl.innerHTML = exam.testedTypes.map(t => {
      const tm = bank.TYPE_META[t];
      return `<span>${tm.icon} ${tm.label}</span>`;
    }).join('');
  }

  // Restore saved student name & audio preferences
  const nameInput = $('student-name-input');
  if (nameInput) nameInput.value = karne.getStudentName();
  const voiceCheck = $('pref-voice');
  const sfxCheck = $('pref-sfx');
  if (voiceCheck) voiceCheck.checked = sound.isVoiceEnabled();
  if (sfxCheck) sfxCheck.checked = sound.isSfxEnabled();

  function syncAudioButtons() {
    const vOn = sound.isVoiceEnabled();
    const sOn = sound.isSfxEnabled();
    const hudVoice = $('hud-voice-toggle');
    const hudSfx = $('hud-sfx-toggle');
    if (hudVoice) {
      hudVoice.setAttribute('aria-pressed', String(vOn));
      hudVoice.textContent = 'Sesli yönerge';
    }
    if (hudSfx) {
      hudSfx.setAttribute('aria-pressed', String(sOn));
      hudSfx.textContent = 'Ses efektleri';
    }
    if (voiceCheck) voiceCheck.checked = vOn;
    if (sfxCheck) sfxCheck.checked = sOn;
  }
  syncAudioButtons();

  function readSession() {
    if (params.get('retry') === '1') {
      params.delete('retry');
      const query = params.toString();
      history.replaceState(history.state, '', location.pathname + (query ? '?' + query : '') + location.hash);
      // A retry discards the completed snapshot only. An unfinished attempt remains resumable.
      try {
        const previous = JSON.parse(sessionStorage.getItem(SESSION_KEY));
        if (previous?.finished) sessionStorage.removeItem(SESSION_KEY);
      } catch {}
    }
    try {
      const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY));
      if (!saved || !Number.isFinite(saved.deadline) ||
        !Number.isInteger(saved.index) || saved.index < 0 || saved.index >= questions.length ||
        !Array.isArray(saved.answers) || saved.answers.length !== questions.length ||
        !saved.answers.every(value => value === null || Number.isInteger(value) && value >= 0 && value < LETTERS.length) ||
        !Array.isArray(saved.memoryUntil) || saved.memoryUntil.length !== questions.length ||
        !saved.memoryUntil.every(value => value === null || Number.isFinite(value))) return null;
      if (!Array.isArray(saved.timingsMs) || saved.timingsMs.length !== questions.length) {
        saved.timingsMs = questions.map(() => 0);
      }
      return saved;
    } catch {
      return null;
    }
  }

  function saveSession() {
    if (!state) return;
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(state)); } catch {}
  }

  function commitActiveQuestionTime() {
    if (!state || state.finished || !questionEnteredAt) return;
    const now = Date.now();
    const delta = Math.max(0, Math.min(now, state.deadline) - questionEnteredAt);
    if (shownPhase === 'answer') {
      state.timingsMs[state.index] = (state.timingsMs[state.index] || 0) + delta;
    }
    questionEnteredAt = now;
  }

  function formatClock(ms) {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function getPhase() {
    const q = questions[state.index];
    if (!q.cue) return 'answer';
    const until = state.memoryUntil[state.index];
    if (until === null) return 'ready';
    return until > Date.now() ? 'look' : 'answer';
  }

  function currentSpokenPrompt() {
    const q = questions[state.index];
    if (shownPhase === 'ready') {
      return `Hafıza sorusu. Hazır olduğunda görseli göster düğmesine dokun. Görsel ${q.exposure} saniye boyunca ekranda kalacak.`;
    }
    if (shownPhase === 'look') {
      return 'Görseli dikkatle incele ve aklında tut.';
    }
    return q.prompt;
  }

  function updateControls() {
    const { index, answers, mode } = state;
    const locked = shownPhase === 'look';
    const isPractice = mode === 'practice';
    const hasAnswer = answers[index] !== null;
    const isLast = index === questions.length - 1;
    const answeredTotal = answers.filter(a => a !== null).length;

    // Progress bar & header
    $('question-count').textContent = `Soru ${index + 1} / ${questions.length}`;
    const barFill = $('hud-progress-fill');
    if (barFill) barFill.style.width = `${Math.round(((index + 1) / questions.length) * 100)}%`;

    const nextBtn = $('next-btn');
    const nextLabel = $('next-btn-label');
    const skipBtn = $('skip-btn');

    nextLabel.textContent = isLast ? 'Sınavı Bitir' : 'Sıradaki Soru';
    nextBtn.classList.toggle('is-finish', isLast);

    if (shownPhase !== 'answer') {
      nextBtn.hidden = true;
      skipBtn.hidden = true;
    } else if (!isPractice) {
      nextBtn.hidden = !hasAnswer;
      nextBtn.disabled = !hasAnswer;
      nextBtn.classList.toggle('is-ready', hasAnswer);
      skipBtn.hidden = hasAnswer;
      skipBtn.textContent = isLast ? 'Boş bırak ve bitir' : 'Boş geç';
    } else {
      // Practice mode: always visible & enabled
      nextBtn.hidden = false;
      nextBtn.disabled = false;
      nextBtn.classList.add('is-ready');
      skipBtn.hidden = true;
    }

    // Practice-only navigation controls
    const practiceBar = $('practice-controls');
    const mapBtn = $('map-toggle-btn');
    if (practiceBar) practiceBar.hidden = !isPractice || shownPhase !== 'answer';
    if (mapBtn) mapBtn.hidden = !isPractice;
    if (isPractice) {
      $('prev-btn').disabled = locked || index === 0;
      $('clear-btn').disabled = locked || !hasAnswer;
      $('answered-count').textContent = `${answeredTotal} / ${questions.length} cevaplandı`;
      const mapGrid = $('question-map');
      [...mapGrid.children].forEach((btn, i) => {
        btn.classList.toggle('is-answered', answers[i] !== null);
        btn.classList.toggle('is-current', i === index);
        btn.setAttribute('aria-current', i === index ? 'step' : 'false');
        btn.disabled = locked;
      });
    }
  }

  function selectOption(optionIdx) {
    if (!state || state.finished) return;
    if (Date.now() >= state.deadline) return finishExam(true);
    if (getPhase() !== 'answer') return;
    state.answers[state.index] = optionIdx;
    saveSession();
    sound.sfx.select();
    [...$('answer-list').children].forEach((btn, i) => {
      const selected = optionIdx === i;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
    });
    updateControls();
  }

  function renderQuestion(speakNow = true) {
    const idx = state.index;
    const q = questions[idx];
    const stimBox = $('stimulus-card');
    const promptEl = $('question-prompt');
    const catPill = $('question-category');
    const memBarWrap = $('memory-bar-wrap');
    const answersEl = $('answer-list');
    const restoreFocus = stimBox.contains(document.activeElement) || answersEl.contains(document.activeElement);

    shownPhase = getPhase();
    lastTickSec = -1;
    questionEnteredAt = document.hidden ? 0 : Date.now();

    stimBox.replaceChildren();
    answersEl.replaceChildren();
    stimBox.classList.remove('is-memory-qmark', 'is-memory-ready', 'is-memory-look', 'is-question-text');

    const tm = bank.TYPE_META[q.type];
    catPill.textContent = `${tm.icon} ${tm.label}`;

    if (shownPhase === 'ready') {
      stimBox.classList.add('is-memory-ready');
      memBarWrap.hidden = true;
      promptEl.textContent = `Hafıza Sorusu · Kartı ${q.exposure} saniye boyunca dikkatle incele!`;

      const readyWrap = document.createElement('div');
      readyWrap.className = 'memory-ready-inner';
      readyWrap.innerHTML = `
        <span class="memory-eye" aria-hidden="true">👁️</span>
        <p>Hazır olduğunda düğmeye dokun.<br>Görsel <strong>${q.exposure} saniye</strong> sonra kapanacak.</p>
      `;
      const revealBtn = document.createElement('button');
      revealBtn.type = 'button';
      revealBtn.className = 'bilsem-reveal-btn';
      revealBtn.id = 'reveal-memory-btn';
      revealBtn.textContent = 'Görseli Göster';
      revealBtn.addEventListener('click', () => {
        if (Date.now() >= state.deadline) return finishExam(true);
        sound.sfx.next();
        state.memoryUntil[idx] = Date.now() + q.exposure * 1000;
        saveSession();
        renderQuestion(true);
      });
      readyWrap.append(revealBtn);
      stimBox.append(readyWrap);

      // Show 4 calm locked placeholder option frames (authentic tablet feel!)
      LETTERS.forEach(letter => {
        const ph = document.createElement('div');
        ph.className = 'bilsem-option-card is-locked-placeholder';
        ph.innerHTML = `<span class="opt-badge">${letter}</span><span class="opt-lock" aria-hidden="true">🔒</span>`;
        answersEl.append(ph);
      });
    } else if (shownPhase === 'look') {
      stimBox.classList.add('is-memory-look');
      memBarWrap.hidden = false;
      promptEl.textContent = 'Şekilleri, renkleri ve sırayı aklında tut!';
      stimBox.append(visual.render(q.cue, false));

      LETTERS.forEach(letter => {
        const ph = document.createElement('div');
        ph.className = 'bilsem-option-card is-locked-placeholder';
        ph.innerHTML = `<span class="opt-badge">${letter}</span><span class="opt-lock" aria-hidden="true">👀</span>`;
        answersEl.append(ph);
      });
      updateMemoryCountdown();
    } else {
      // Answer phase!
      memBarWrap.hidden = true;
      promptEl.textContent = q.prompt;

      if (q.visual) {
        stimBox.append(visual.render(q.visual, false));
      } else if (q.cue) {
        stimBox.classList.add('is-memory-qmark');
        stimBox.append(visual.render({ kind: 'questionMark' }, false));
      } else {
        stimBox.classList.add('is-question-text');
      }

      q.options.forEach((opt, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'bilsem-option-card';
        const isSel = state.answers[idx] === i;
        if (isSel) btn.classList.add('is-selected');
        btn.setAttribute('aria-pressed', String(isSel));
        btn.setAttribute('aria-label', `${LETTERS[i]} seçeneği: ${visual.describe(opt)}`);

        const badge = document.createElement('span');
        badge.className = 'opt-badge';
        badge.textContent = LETTERS[i];

        const inner = document.createElement('div');
        inner.className = 'opt-inner';
        inner.append(visual.render(opt, true));

        btn.append(badge, inner);
        btn.addEventListener('click', () => selectOption(i));
        answersEl.append(btn);
      });
    }

    updateControls();
    if (restoreFocus && !finishDialog.open && !exitDialog.open) promptEl.focus({ preventScroll: true });
    if (speakNow) sound.speak(currentSpokenPrompt());
  }

  function updateMemoryCountdown() {
    const q = questions[state.index];
    const until = state.memoryUntil[state.index];
    if (!until) return;
    const remMs = Math.max(0, until - Date.now());
    const remSec = Math.ceil(remMs / 1000);
    const pct = Math.max(0, Math.min(100, (remMs / (q.exposure * 1000)) * 100));
    const fill = $('memory-bar-fill');
    const txt = $('memory-countdown-text');
    if (fill) fill.style.width = `${pct.toFixed(1)}%`;
    if (txt) txt.textContent = `Görsel ${remSec} sn sonra kapanacak`;
    if (remSec <= 3 && remSec > 0 && remSec !== lastTickSec) {
      lastTickSec = remSec;
      sound.sfx.tick();
    }
  }

  function tick() {
    if (!state || state.finished) return;
    const remMs = state.deadline - Date.now();
    if (remMs <= 0) return finishExam(true);
    const formatted = formatClock(remMs);
    if (clockEl.textContent !== formatted) clockEl.textContent = formatted;
    clockEl.classList.toggle('is-low', remMs <= 120000);

    if (shownPhase === 'look') {
      if (getPhase() === 'answer') {
        sound.sfx.memoryHide();
        renderQuestion(true);
      } else {
        updateMemoryCountdown();
      }
    }
  }

  function goTo(targetIdx) {
    if (!state || state.finished) return;
    if (Date.now() >= state.deadline) return finishExam(true);
    if (getPhase() === 'look') return;
    if (targetIdx < 0 || targetIdx >= questions.length || targetIdx === state.index) return;
    commitActiveQuestionTime();
    state.index = targetIdx;
    saveSession();
    sound.sfx.next();
    setMapOpen(false);
    renderQuestion(true);
    $('question-prompt').focus({ preventScroll: true });
    $('question-scroll').scrollTop = 0;
  }

  function handleNextOrFinish() {
    if (!state || state.finished) return;
    if (state.index < questions.length - 1) {
      goTo(state.index + 1);
    } else {
      openFinishDialog();
    }
  }

  function openFinishDialog() {
    if (!state || state.finished) return;
    if (Date.now() >= state.deadline) return finishExam(true);
    const blank = state.answers.filter(a => a === null).length;
    const isReal = state.mode === 'real';
    $('finish-message').textContent = blank
      ? isReal
        ? `${blank} boş sorun var. Sınavı şimdi bitirirsen detaylı BİLSEM karnen hazırlanacak.`
        : `${blank} sorun boş. İstersen dönüp bu sorulara bakabilir ya da sınavı bitirip karneni görebilirsin.`
      : 'Tüm soruları cevapladın! Sınavı bitirip detaylı BİLSEM karneni görmek ister misin?';
    finishDialog.returnValue = '';
    finishDialog.showModal();
  }

  function finishExam(timedOut) {
    if (!state || state.finished) return;
    commitActiveQuestionTime();
    state.finished = true;
    state.timedOut = !!timedOut;
    state.finishedAt = new Date().toISOString();
    state.elapsedSec = Math.max(0, Math.round((Math.min(Date.now(), state.deadline) - state.startedAt) / 1000));
    saveSession();
    clearInterval(timerHandle);
    sound.stopVoice();
    sound.sfx.finish();

    if (finishDialog.open) finishDialog.close();
    if (exitDialog.open) exitDialog.close();
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }

    const report = karne.computeReport(exam, questions, state.answers, state.timingsMs, {
      studentName: state.studentName,
      mode: state.mode,
      timedOut: state.timedOut,
      finishedAt: state.finishedAt,
      elapsedSec: state.elapsedSec
    });

    const attemptRecord = {
      attemptId: state.attemptId || `att-${exam.id}-${Date.now()}`,
      examId: exam.id,
      grade: exam.grade,
      examNumber: exam.number,
      examTitle: exam.title,
      examTier: exam.tier,
      examLevel: exam.level,
      studentName: state.studentName,
      mode: state.mode,
      timedOut: state.timedOut,
      finishedAt: state.finishedAt,
      elapsedSec: state.elapsedSec,
      correct: report.correct,
      wrong: report.wrong,
      blank: report.blank,
      total: report.total,
      accuracy: report.accuracy,
      score100: report.score100,
      answers: state.answers,
      timingsMs: state.timingsMs
    };
    karne.saveAttempt(attemptRecord);
    showKarneScreen(report, state.answers, state.timingsMs);
  }

  function showKarneScreen(report, answers, timingsMs) {
    document.body.classList.remove('is-exam-running');
    $('start-screen').hidden = true;
    $('exam-screen').hidden = true;
    $('result-screen').hidden = false;
    karne.renderKarne($('result-screen'), report, questions, answers, timingsMs);
    const heading = $('result-title');
    if (heading) heading.focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function startExamScreen() {
    document.body.classList.add('is-exam-running');
    $('start-screen').hidden = true;
    $('result-screen').hidden = true;
    $('exam-screen').hidden = false;
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (Date.now() >= state.deadline) return finishExam(true);

    // Populate practice-mode question map
    const mapGrid = $('question-map');
    mapGrid.replaceChildren(...questions.map((_, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = i + 1;
      btn.addEventListener('click', () => goTo(i));
      return btn;
    }));

    renderQuestion(true);
    $('question-prompt').focus({ preventScroll: true });
    tick();
    clearInterval(timerHandle);
    timerHandle = setInterval(tick, 150);
  }

  // Event bindings
  $('start-exam').addEventListener('click', () => {
    const modeRadio = document.querySelector('input[name="exam-mode"]:checked');
    const mode = modeRadio ? modeRadio.value : 'real';
    const studentName = nameInput ? nameInput.value.trim() : '';
    karne.setStudentName(studentName);
    if (voiceCheck) sound.setVoice(voiceCheck.checked);
    if (sfxCheck) sound.setSfx(sfxCheck.checked);
    syncAudioButtons();

    const now = Date.now();
    state = {
      attemptId: `att-${exam.id}-${now}`,
      studentName: studentName || 'Öğrenci',
      mode,
      index: 0,
      startedAt: now,
      deadline: now + exam.minutes * 60000,
      answers: questions.map(() => null),
      memoryUntil: questions.map(() => null),
      timingsMs: questions.map(() => 0),
      finished: false
    };
    saveSession();
    sound.sfx.start();
    startExamScreen();
  });

  $('next-btn').addEventListener('click', handleNextOrFinish);
  $('skip-btn').addEventListener('click', handleNextOrFinish);
  $('prev-btn').addEventListener('click', () => goTo(state.index - 1));
  $('clear-btn').addEventListener('click', () => selectOption(null));
  $('finish-open').addEventListener('click', openFinishDialog);

  $('hud-exit-btn').addEventListener('click', () => {
    exitDialog.returnValue = '';
    exitDialog.showModal();
  });

  exitDialog.addEventListener('close', () => {
    if (exitDialog.returnValue === 'leave') {
      commitActiveQuestionTime();
      saveSession();
      sound.stopVoice();
      clearInterval(timerHandle);
      location.href = catalogHref;
    }
  });

  finishDialog.addEventListener('close', () => {
    if (finishDialog.returnValue === 'finish') {
      finishExam(Date.now() >= state.deadline);
    }
  });

  $('replay-voice-btn').addEventListener('click', () => {
    sound.speak(currentSpokenPrompt(), true);
  });

  $('hud-voice-toggle').addEventListener('click', () => {
    sound.setVoice(!sound.isVoiceEnabled());
    syncAudioButtons();
    if (sound.isVoiceEnabled()) sound.speak(currentSpokenPrompt(), true);
  });

  $('hud-sfx-toggle').addEventListener('click', () => {
    sound.setSfx(!sound.isSfxEnabled());
    syncAudioButtons();
    if (sound.isSfxEnabled()) sound.sfx.select();
  });

  $('hud-fullscreen-btn').addEventListener('click', () => {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {}
  });

  if (!document.documentElement.requestFullscreen) $('hud-fullscreen-btn').hidden = true;
  document.addEventListener('fullscreenchange', () => {
    $('hud-fullscreen-btn').textContent = document.fullscreenElement ? 'Tam ekrandan çık' : 'Tam ekran';
  });

  const settings = $('hud-settings');
  document.addEventListener('click', event => {
    if (settings.open && !settings.contains(event.target)) settings.open = false;
  });

  function setMapOpen(open) {
    mapDrawer.hidden = !open;
    $('map-toggle-btn').setAttribute('aria-expanded', String(open));
  }

  $('map-toggle-btn').addEventListener('click', () => {
    setMapOpen(mapDrawer.hidden);
    if (!mapDrawer.hidden) $('map-close-btn').focus();
  });
  $('map-close-btn').addEventListener('click', () => {
    setMapOpen(false);
    $('map-toggle-btn').focus();
  });

  document.addEventListener('keydown', e => {
    if (!state || state.finished || $('exam-screen').hidden) return;
    if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
      finishDialog.open || exitDialog.open) return;
    const k = e.key.toLowerCase();
    if (k === 'escape' && settings.open) {
      settings.open = false;
      settings.querySelector('summary').focus();
      return;
    }
    if (!mapDrawer.hidden) {
      if (k === 'escape') $('map-close-btn').click();
      return;
    }
    const interactive = e.target.closest?.('button, a, input, select, textarea, summary, [contenteditable], [role="button"]');
    if (interactive && (k === 'enter' || k === ' ')) return;
    if (e.target.closest?.('input, select, textarea, [contenteditable]')) return;
    if (shownPhase === 'ready' && (k === 'enter' || k === ' ')) {
      e.preventDefault();
      $('reveal-memory-btn')?.click();
      return;
    }
    if (shownPhase !== 'answer') return;
    const keyMap = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };
    if (Object.hasOwn(keyMap, k)) {
      e.preventDefault();
      selectOption(keyMap[k]);
    } else if (k === 'enter' && (state.answers[state.index] !== null || state.mode === 'practice')) {
      e.preventDefault();
      handleNextOrFinish();
    } else if (k === 'r') {
      e.preventDefault();
      sound.speak(currentSpokenPrompt(), true);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (state && !state.finished) {
      if (document.hidden) {
        commitActiveQuestionTime();
        questionEnteredAt = 0;
        saveSession();
      } else {
        questionEnteredAt = Date.now();
      }
    }
    tick();
  });
  window.addEventListener('pagehide', () => {
    if (!state || state.finished) return;
    commitActiveQuestionTime();
    saveSession();
  });
  window.addEventListener('pageshow', tick);

  // Boot: Check if viewing a saved Karne directly from Hub
  if (viewKarneId) {
    const savedAttempt = karne.getAttemptById(viewKarneId);
    if (savedAttempt && savedAttempt.examId === exam.id && Array.isArray(savedAttempt.answers)) {
      const report = karne.computeReport(exam, questions, savedAttempt.answers, savedAttempt.timingsMs || [], {
        studentName: savedAttempt.studentName,
        mode: savedAttempt.mode,
        timedOut: savedAttempt.timedOut,
        finishedAt: savedAttempt.finishedAt,
        elapsedSec: savedAttempt.elapsedSec
      });
      showKarneScreen(report, savedAttempt.answers, savedAttempt.timingsMs || []);
      return;
    }
  }

  // Otherwise resume active session or show Start Screen
  state = readSession();
  if (state?.finished) {
    const report = karne.computeReport(exam, questions, state.answers, state.timingsMs || [], {
      studentName: state.studentName,
      mode: state.mode,
      timedOut: state.timedOut,
      finishedAt: state.finishedAt,
      elapsedSec: state.elapsedSec
    });
    showKarneScreen(report, state.answers, state.timingsMs || []);
  } else if (state) {
    startExamScreen();
  }
})();
