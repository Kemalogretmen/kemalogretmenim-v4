(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.KemalAgendaBookResults = api;
})(typeof window === 'undefined' ? globalThis : window, function () {
  function counts(questionCount, correct, wrong) {
    if (![questionCount, correct, wrong].every(Number.isSafeInteger) || questionCount < 1 || questionCount > 1000 ||
      correct < 0 || wrong < 0 || correct + wrong > questionCount) return null;
    return { d: correct, y: wrong, b: questionCount - correct - wrong };
  }

  function classStats(results) {
    const rows = Object.entries(results || {}).map(([studentId, result]) => ({
      studentId,
      percent: result?.total?.percent
    })).filter(row => Number.isFinite(row.percent)).sort((a, b) => b.percent - a.percent);
    return {
      count: rows.length,
      average: rows.length ? rows.reduce((sum, row) => sum + row.percent, 0) / rows.length : null,
      rankFor(studentId) {
        const own = rows.find(row => row.studentId === studentId);
        return own ? 1 + rows.filter(row => row.percent > own.percent + 1e-9).length : null;
      }
    };
  }

  function bookClassStats(exams, selectedExam, normalizeName = value => String(value || '').trim().toLocaleLowerCase('tr-TR')) {
    if (!selectedExam) return classStats({});
    const selectedResult = Object.values(selectedExam.results || {}).find(result => Number.isSafeInteger(result?.total?.questionCount));
    const questionCount = selectedResult?.total?.questionCount;
    const title = normalizeName(selectedExam.name);
    const matching = (exams || []).filter(exam => {
      if (exam.classId !== selectedExam.classId || exam.date !== selectedExam.date || normalizeName(exam.name) !== title) return false;
      if (!Number.isSafeInteger(questionCount)) return true;
      return Object.values(exam.results || {}).some(result => result?.total?.questionCount === questionCount);
    }).sort((a, b) => String(a.updatedAt || a.importedAt || '').localeCompare(String(b.updatedAt || b.importedAt || '')));
    const results = {};
    matching.forEach(exam => Object.assign(results, exam.results || {}));
    return classStats(results);
  }

  return { counts, classStats, bookClassStats };
});
