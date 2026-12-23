import y2 from '../content/year-2.js';
import y4 from '../content/year-4.js';
import y6 from '../content/year-6.js';

export const bank = [...y2, ...y4, ...y6]
  .map(unit => ({
    id: unit.id,
    title: 'Year ' + unit.year + ' · ' + unit.title,
    questions: unit.questions.filter(q => q.type === 'choice').map(q => ({
      prompt: q.prompt, options: q.options, answer: q.answer,
      explanation: q.explanation, timeLimit: 20, points: 1000
    }))
  }))
  .filter(quiz => quiz.questions.length >= 2);

export function validateQuiz(input) {
  if (!input || typeof input !== 'object') throw new Error('Provide a quiz.');
  const title = String(input.title ?? '').trim();
  if (title.length < 3 || title.length > 100) throw new Error('Use a title of 3–100 characters.');
  if (!Array.isArray(input.questions) || input.questions.length < 2 || input.questions.length > 30)
    throw new Error('A quiz needs 2–30 questions.');
  const questions = input.questions.map((q, i) => {
    const fail = message => { throw new Error('Question ' + (i + 1) + ' ' + message); };
    if (!q || typeof q !== 'object') fail('is invalid.');
    const prompt = String(q.prompt ?? '').trim();
    if (prompt.length < 5 || prompt.length > 500) fail('needs a prompt of 5–500 characters.');
    if (!Array.isArray(q.options) || q.options.length < 3 || q.options.length > 6)
      fail('needs 3–6 choices.');
    const options = q.options.map(o => String(o ?? '').trim());
    if (options.some(o => !o || o.length > 200) || new Set(options.map(o => o.toLowerCase())).size !== options.length)
      fail('needs distinct, nonempty choices of at most 200 characters.');
    const answer = Number(q.answer);
    if (q.answer === null || q.answer === '' || !Number.isInteger(answer) || answer < 0 || answer >= options.length)
      fail('needs a valid correct choice.');
    const timeLimit = Number(q.timeLimit ?? 20), points = Number(q.points ?? 1000);
    if (!Number.isInteger(timeLimit) || timeLimit < 5 || timeLimit > 120) fail('needs a time limit of 5–120 seconds.');
    if (!Number.isInteger(points) || points < 100 || points > 5000) fail('needs 100–5000 points.');
    return { prompt, options, answer, timeLimit, points, explanation: String(q.explanation ?? '').trim().slice(0, 700) };
  });
  return { title, questions };
}
