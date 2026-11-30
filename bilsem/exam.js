(function () {
  'use strict';

  const { catalog, questionsFor, TYPES } = window.BilsemBank;
  const { render: renderVisual } = window.BilsemVisual;
  const element = id => document.getElementById(id);
  const id = new URLSearchParams(location.search).get('id');
  const exam = catalog.find(test => test.id === id);
  if (!exam) {
    element('exam-title').textContent = 'Deneme bulunamadı';
    element('exam-description').textContent = 'BİLSEM denemeleri sayfasından sınıfını ve denemeni seçebilirsin.';
    element('exam-instructions').hidden = true;
    element('start-exam').hidden = true;
    return;
  }

  const questions = questionsFor(exam.id);
  const letters = ['A', 'B', 'C', 'D'];
  const storageKey = 'kemal-bilsem-session-v1:' + exam.id;
  const bestKey = 'kemal-bilsem-best-v1';
  const catalogHref = '/bilsem/index.html?sinif=' + exam.grade;
  const dialog = element('finish-dialog');
  const clock = element('exam-clock');
  let current = readSession();
  let shownPhase = '';
  let interval;
  element('return-link').href = catalogHref;
  element('result-return').href = catalogHref;
  element('try-again').href = location.pathname + '?' + new URLSearchParams({ id: exam.id });
  element('start-meta').textContent = `${exam.grade}. sınıf · Deneme ${exam.number}`;
  element('exam-title').textContent = exam.title;
  element('exam-description').textContent = `${exam.count} soru · ${exam.minutes} dakika`;
  element('running-title').textContent = `${exam.grade}. sınıf · ${exam.title}`;
  document.title = `${exam.title} · BİLSEM Denemesi | Kemal Öğretmenim`;

  function readSession() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey));
      if (!saved || !Number.isFinite(saved.deadline) ||
        !Number.isInteger(saved.index) || saved.index < 0 || saved.index >= questions.length ||
        !Array.isArray(saved.answers) || saved.answers.length !== questions.length ||
        !saved.answers.every(value => value === null || letters[value]) ||
        !Array.isArray(saved.memoryUntil) || saved.memoryUntil.length !== questions.length ||
        !saved.memoryUntil.every(value => value === null || Number.isFinite(value))) return null;
      return saved;
    } catch { return null; }
  }

  function saveSession() {
    try { sessionStorage.setItem(storageKey, JSON.stringify(current)); } catch {}
  }

  function formatTime(ms) {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return [Math.floor(seconds / 60), seconds % 60].map(part => String(part).padStart(2, '0')).join(':');
  }

  function getPhase() {
    if (!questions[current.index].cue) return 'answer';
    const until = current.memoryUntil[current.index];
    if (until === null) return 'ready';
    return until > Date.now() ? 'look' : 'answer';
  }

  function updateNav() {
    const { index, answers } = current;
    const locked = shownPhase === 'look';
    const answered = answers.filter(answer => answer !== null).length;
    element('answered-count').textContent = `${answered} / ${questions.length} cevaplandı`;
    element('previous').disabled = locked || index === 0;
    element('next').disabled = locked;
    element('next').textContent = index === questions.length - 1 ? 'Denemeyi bitir →' : 'Sonraki →';
    element('clear-answer').disabled = shownPhase !== 'answer' || answers[index] === null;
    const map = element('question-map');
    [...map.children].forEach((button, i) => {
      button.classList.toggle('is-answered', answers[i] !== null);
      button.setAttribute('aria-label', `${i + 1}. soru, ${answers[i] === null ? 'boş' : 'cevaplandı'}`);
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      button.disabled = locked;
    });
  }

  function setAnswer(index, option) {
    if (Date.now() >= current.deadline) return finish(true);
    if (index !== current.index || getPhase() !== 'answer') return;
    current.answers[index] = option;
    saveSession();
    [...element('answer-list').children].forEach((button, i) => {
      button.setAttribute('aria-pressed', String(option === i));
    });
    updateNav();
  }

  function renderQuestion(focusTitle = true) {
    const index = current.index, question = questions[index];
    const title = element('question-title');
    const visual = element('question-visual');
    const answers = element('answer-list');
    shownPhase = getPhase();
    visual.replaceChildren();
    answers.replaceChildren();
    answers.hidden = shownPhase !== 'answer';
    element('question-count').textContent = `Soru ${index + 1} / ${questions.length}`;
    element('question-category').textContent = TYPES[question.type];
    if (shownPhase === 'ready') {
      title.textContent = 'Görseli dikkatle incele';
      const note = document.createElement('p');
      note.textContent = 'Hazır olduğunda kartı aç. Kart 10 saniye sonra kapanacak.';
      const reveal = document.createElement('button');
      reveal.type = 'button';
      reveal.className = 'bilsem-primary';
      reveal.textContent = 'Görseli göster';
      reveal.addEventListener('click', () => {
        if (Date.now() >= current.deadline) return finish(true);
        current.memoryUntil[index] = Date.now() + question.exposure * 1000;
        saveSession();
        renderQuestion();
      });
      visual.append(note, reveal);
    } else if (shownPhase === 'look') {
      title.textContent = 'Karttaki şekillere dikkat et';
      const remaining = document.createElement('p');
      remaining.className = 'memory-clock';
      remaining.id = 'memory-clock';
      remaining.setAttribute('role', 'timer');
      visual.append(renderVisual(question.cue), remaining);
    } else {
      title.textContent = question.prompt;
      if (question.visual) visual.append(renderVisual(question.visual));
      question.options.forEach((option, i) => {
        const button = document.createElement('button');
        const mark = document.createElement('span');
        mark.className = 'option-letter';
        mark.textContent = letters[i];
        button.type = 'button';
        button.className = 'exam-option';
        button.setAttribute('aria-pressed', String(current.answers[index] === i));
        button.append(mark, renderVisual(option, true));
        button.addEventListener('click', () => setAnswer(index, i));
        answers.append(button);
      });
    }
    visual.hidden = !visual.childElementCount;
    updateNav();
    if (shownPhase === 'look') updateMemoryClock();
    if (focusTitle && !dialog.open) title.focus({ preventScroll: true });
  }

  function updateMemoryClock() {
    const timer = element('memory-clock');
    const remaining = Math.max(0, Math.ceil((current.memoryUntil[current.index] - Date.now()) / 1000));
    const text = `Görsel ${remaining} saniye sonra kapanır`;
    if (timer && timer.textContent !== text) timer.textContent = text;
  }

  function tick() {
    if (!current || current.finished) return;
    const ms = current.deadline - Date.now();
    if (ms <= 0) return finish(true);
    const time = formatTime(ms);
    if (clock.textContent !== time) clock.textContent = time;
    clock.classList.toggle('is-low', ms <= 60000);
    if (shownPhase === 'look') {
      if (getPhase() === 'answer') renderQuestion();
      else updateMemoryClock();
    }
  }

  function go(index) {
    if (Date.now() >= current.deadline) return finish(true);
    if (getPhase() === 'look' || index < 0 || index >= questions.length || index === current.index) return;
    current.index = index;
    saveSession();
    renderQuestion();
    element('question-title').scrollIntoView({ block: 'nearest' });
  }

  function showExam() {
    element('start-screen').hidden = true;
    element('result-screen').hidden = true;
    element('exam-screen').hidden = false;
    if (Date.now() >= current.deadline) return finish(true);
    element('question-map').replaceChildren(...questions.map((_, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = i + 1;
      button.addEventListener('click', () => go(i));
      return button;
    }));
    renderQuestion();
    tick();
    clearInterval(interval);
    interval = setInterval(tick, 200);
  }

  function openFinish() {
    if (Date.now() >= current.deadline) return finish(true);
    const blank = current.answers.filter(answer => answer === null).length;
    element('finish-message').textContent = blank
      ? `${blank} sorun boş. İstersen dönüp bu sorulara bakabilirsin.` : 'Tüm soruları cevapladın.';
    dialog.returnValue = '';
    dialog.showModal();
  }

  function result() {
    const areas = Object.fromEntries(Object.keys(TYPES).map(type => [type, { correct: 0, total: 0 }]));
    let correct = 0, blank = 0;
    questions.forEach((question, i) => {
      const bucket = areas[question.type];
      bucket.total++;
      if (current.answers[i] === question.answer) {
        correct++;
        bucket.correct++;
      } else if (current.answers[i] === null) blank++;
    });
    return { correct, blank, wrong: questions.length - correct - blank, areas };
  }

  function finish(timedOut) {
    if (current.finished) return;
    current.finished = true;
    current.timedOut = timedOut;
    saveSession();
    try {
      const best = JSON.parse(localStorage.getItem(bestKey)) || {};
      best[exam.id] = Math.max(Number.isInteger(best[exam.id]) ? best[exam.id] : 0, result().correct);
      localStorage.setItem(bestKey, JSON.stringify(best));
    } catch {}
    showResult();
  }

  function showResult() {
    clearInterval(interval);
    if (dialog.open) dialog.close();
    element('start-screen').hidden = true;
    element('exam-screen').hidden = true;
    element('question-visual').replaceChildren();
    element('result-screen').hidden = false;
    const { correct, blank, wrong, areas } = result();
    element('result-meta').textContent = `${exam.grade}. sınıf · ${exam.title}`;
    element('result-message').textContent = current.timedOut ? 'Süre doldu ve cevapların değerlendirildi.' : 'Cevapların değerlendirildi.';
    element('result-totals').innerHTML = [['Doğru', correct], ['Yanlış', wrong], ['Boş', blank]]
      .map(([label, count]) => `<div><dt>${label}</dt><dd>${count}</dd></div>`).join('');
    element('result-areas').innerHTML = Object.entries(areas).map(([type, score]) =>
      `<div><span>${TYPES[type]}</span><strong>${score.correct} / ${score.total}</strong></div>`).join('');
    element('result-title').focus();
  }

  function populateReview(panel) {
    questions.forEach((question, i) => {
      const selected = current.answers[i];
      const item = document.createElement('details');
      const summary = document.createElement('summary');
      const status = selected === null ? 'Boş' : selected === question.answer ? 'Doğru' : 'Yanlış';
      summary.textContent = `${i + 1}. ${TYPES[question.type]} · ${status}`;
      item.append(summary);
      item.addEventListener('toggle', () => {
        if (!item.open || item.children.length > 1) return;
        const content = document.createElement('div');
        const prompt = document.createElement('p');
        const explanation = document.createElement('p');
        prompt.textContent = question.prompt;
        content.append(prompt);
        if (question.cue) content.append(renderVisual(question.cue));
        if (question.visual) content.append(renderVisual(question.visual));
        const caption = document.createElement('p');
        caption.textContent = `Doğru cevap ${letters[question.answer]}. Senin cevabın ${selected === null ? 'boş' : letters[selected]}.`;
        explanation.textContent = question.explanation;
        content.append(caption, renderVisual(question.options[question.answer], true), explanation);
        item.append(content);
      });
      panel.append(item);
    });
  }

  element('start-exam').addEventListener('click', () => {
    current = {
      index: 0,
      deadline: Date.now() + exam.minutes * 60000,
      answers: questions.map(() => null),
      memoryUntil: questions.map(() => null)
    };
    saveSession();
    showExam();
  });
  element('previous').addEventListener('click', () => go(current.index - 1));
  element('clear-answer').addEventListener('click', () => setAnswer(current.index, null));
  element('next').addEventListener('click', () => current.index < questions.length - 1 ? go(current.index + 1) : openFinish());
  element('finish-open').addEventListener('click', openFinish);
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'finish') finish(Date.now() >= current.deadline);
  });
  element('review-toggle').addEventListener('click', event => {
    const panel = element('review');
    if (!panel.childElementCount) populateReview(panel);
    panel.hidden = !panel.hidden;
    event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
    event.currentTarget.textContent = panel.hidden ? 'Soruları incele' : 'Soruları gizle';
  });
  element('try-again').addEventListener('click', () => {
    try { sessionStorage.removeItem(storageKey); } catch {}
  });
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('pageshow', tick);
  if (current?.finished) showResult();
  else if (current) showExam();
})();
