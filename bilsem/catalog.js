(function () {
  'use strict';

  const bank = window.BilsemBank;
  const catalog = document.getElementById('denemeler');
  const list = document.getElementById('exam-list');
  const title = document.getElementById('catalog-title');
  const cards = [...document.querySelectorAll('[data-grade-card]')];

  function render() {
    const grade = Number(new URLSearchParams(location.search).get('sinif'));
    const hasGrade = [1, 2, 3].includes(grade);
    cards.forEach(card => {
      if (Number(card.dataset.gradeCard) === grade) card.setAttribute('aria-current', 'true');
      else card.removeAttribute('aria-current');
    });
    catalog.hidden = !hasGrade;
    if (!hasGrade) return;
    title.textContent = `${grade}. sınıf denemeleri`;
    let scores = {};
    try { scores = JSON.parse(localStorage.getItem('kemal-bilsem-best-v1')) || {}; } catch {}
    list.replaceChildren(...bank.catalog.filter(exam => exam.grade === grade).map(exam => {
      const card = document.createElement('article');
      card.className = 'bilsem-exam';
      card.innerHTML = `<p class="bilsem-kicker">Deneme ${exam.number}</p><h3>${exam.title}</h3>
        <p>${exam.count} soru · ${exam.minutes} dakika · 10 soru alanı</p>
        <a class="bilsem-primary" href="/bilsem/deneme.html?id=${exam.id}" aria-label="${exam.title} denemesini aç">Denemeyi aç →</a>`;
      if (Number.isInteger(scores[exam.id]) && scores[exam.id] >= 0 && scores[exam.id] <= exam.count) {
        const score = document.createElement('p');
        score.className = 'bilsem-best';
        score.textContent = `En iyi sonucun ${scores[exam.id]}/${exam.count}`;
        card.append(score);
      }
      return card;
    }));
  }

  cards.forEach(card => {
    card.addEventListener('click', event => {
      if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      if (location.search !== card.search) history.pushState(null, '', card.search);
      render();
      title.focus();
    });
  });
  window.addEventListener('popstate', render);
  const topics = Object.values(bank.TYPES).map(label => {
    const li = document.createElement('li');
    li.textContent = label;
    return li;
  });
  document.getElementById('topic-list').append(...topics);
  render();
})();
