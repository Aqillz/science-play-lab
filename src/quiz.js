export function newAttempt(questions, mode = 'practice') {
  return { questions, mode, index: 0, submitted: false,
    items: questions.map(() => ({ answer: null, first: null, recorded: false, checked: false, flagged: false, hint: false, retry: null })) };
}

export function numericValue(value, unit = '') {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  let s = String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (unit) {
    const suffixes = { 'm/s': ['metres per second', 'meters per second', 'm/s'], m: ['metres', 'meters', 'm'], s: ['seconds', 'second', 's'], cm: ['centimetres', 'centimeters', 'cm'], ml: ['millilitres', 'milliliters', 'ml'] };
    for (const suffix of suffixes[unit.toLowerCase()] || [unit.toLowerCase()]) {
      if (s.endsWith(suffix)) { s = s.slice(0, -suffix.length).trim(); break; }
    }
  }
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
export function questionUnit(q) {
  return ({ 'y2-u01-q03': 'cm', 'y6-u01-q03': 'mL', 'y6-u01-q07': 'm',
    'y6-u07-q02': 'm/s', 'y6-u07-q03': 'm', 'y6-u07-q04': 's' })[q.id] || '';
}
export function isAnswered(value) { return value !== null && value !== undefined && String(value).trim() !== ''; }
export function isCorrect(q, answer) {
  if (!isAnswered(answer)) return false;
  if (q.type === 'number') {
    const n = numericValue(answer, questionUnit(q));
    return n !== null && Math.abs(n - q.answer) < 1e-9;
  }
  return Number(answer) === q.answer;
}
export function setAnswer(attempt, value) {
  if (!attempt.submitted) attempt.items[attempt.index].answer = value;
}
export function checkAnswer(attempt) {
  const item = attempt.items[attempt.index];
  if (attempt.mode !== 'practice' || attempt.submitted || !isAnswered(item.answer)) return null;
  if (!item.recorded) { item.first = item.answer; item.recorded = true; }
  item.checked = true;
  return isCorrect(attempt.questions[attempt.index], item.answer);
}
export function retryQuestion(attempt) {
  const item = attempt.items[attempt.index];
  if (attempt.submitted) return;
  item.answer = null; item.checked = false;
}
export function submitAttempt(attempt) {
  if (attempt.submitted) return;
  for (const item of attempt.items) {
    if (!item.recorded) { item.first = item.answer; item.recorded = true; }
  }
  attempt.submitted = true;
}
export function results(attempt) {
  const rows = attempt.items.map((item, index) => {
    const q = attempt.questions[index];
    const answered = isAnswered(item.first);
    return { q, item, index, answered, correct: isCorrect(q, item.first) };
  });
  return { rows, correct: rows.filter(r => r.correct).length,
    unanswered: rows.filter(r => !r.answered).length,
    review: rows.filter(r => r.item.flagged || !r.correct) };
}
export function displayAnswer(q, value) {
  if (!isAnswered(value)) return 'No answer';
  if (q.type === 'number') return String(value) + (questionUnit(q) && !String(value).toLowerCase().includes(questionUnit(q).toLowerCase()) ? ' ' + questionUnit(q) : '');
  return q.options[Number(value)] ?? 'No answer';
}
