import { GameError, nickname, token, hash } from './game.js';

export function createHomework(store, owner, quiz, deadline, now = Date.now()) {
  if (!Number.isFinite(deadline) || deadline <= now || deadline > now + 366 * 86400000)
    throw new GameError('Choose a deadline within the next year.');
  const code = token().slice(0, 24);
  store.run('INSERT INTO homework VALUES (?,?,?,?,?,?)', code, owner, quiz.title, JSON.stringify(quiz.questions), deadline, now);
  return code;
}
export function readHomework(store, code) {
  const row = store.get('SELECT * FROM homework WHERE code=?', code);
  if (!row) throw new GameError('Homework link not found.', 404);
  return { ...row, questions: JSON.parse(row.questions) };
}
function save(store, secret, state) {
  store.run('INSERT INTO homework_attempts VALUES (?,?,?) ON CONFLICT(token_hash) DO UPDATE SET state=excluded.state',
    hash(secret), state.code, JSON.stringify(state));
}
export function startHomework(store, code, name, now = Date.now()) {
  const hw = readHomework(store, code);
  if (now >= hw.deadline) throw new GameError('This homework has closed.', 409);
  const secret = token();
  const state = { code, name: nickname(name), index: 0, startedAt: now, answers: [], score: 0, done: false };
  save(store, secret, state);
  return { secret, view: homeworkView(store, code, secret, now) };
}
function attempt(store, code, secret) {
  const row = store.get('SELECT state FROM homework_attempts WHERE token_hash=? AND code=?', hash(secret), code);
  if (!row) throw new GameError('Invalid homework credential.', 401);
  return JSON.parse(row.state);
}
function advance(hw, state, now) {
  let changed = false;
  while (!state.done && (now >= hw.deadline || now >= state.startedAt + hw.questions[state.index].timeLimit * 1000)) {
    const q = hw.questions[state.index];
    state.answers.push({ index: state.index, option: null, correct: false, timeTakenMs: q.timeLimit * 1000, points: 0 });
    state.startedAt += q.timeLimit * 1000;
    state.index++;
    state.done = state.index >= hw.questions.length || state.startedAt >= hw.deadline;
    changed = true;
  }
  return changed;
}
export function homeworkView(store, code, secret, now = Date.now()) {
  const hw = readHomework(store, code), state = attempt(store, code, secret);
  if (advance(hw, state, now)) save(store, secret, state);
  const view = { title: hw.title, deadline: hw.deadline, serverNow: now, index: state.index,
    total: hw.questions.length, done: state.done, score: state.score,
    correct: state.answers.filter(a => a.correct).length };
  if (!state.done) {
    const q = hw.questions[state.index];
    view.question = { prompt: q.prompt, options: q.options,
      endsAt: Math.min(hw.deadline, state.startedAt + q.timeLimit * 1000) };
  }
  return view;
}
export function answerHomework(store, code, secret, input, now = Date.now()) {
  const hw = readHomework(store, code), state = attempt(store, code, secret);
  if (advance(hw, state, now)) save(store, secret, state);
  if (state.done || input.index !== state.index) throw new GameError('This question has closed.', 409);
  const q = hw.questions[state.index], option = input.option;
  if (!Number.isInteger(option) || option < 0 || option >= q.options.length) throw new GameError('Choose a valid answer.');
  const correct = option === q.answer, points = correct ? q.points : 0;
  state.answers.push({ index: state.index, option, correct, points, timeTakenMs: Math.max(0, now - state.startedAt) });
  state.score += points; state.index++; state.startedAt = now; state.done = state.index >= hw.questions.length;
  save(store, secret, state);
  return homeworkView(store, code, secret, now);
}
export function homeworkReport(store, code, owner, now = Date.now()) {
  const hw = readHomework(store, code);
  if (hw.owner_hash !== owner) throw new GameError('Only the creator can view results.', 403);
  const states = store.all('SELECT state FROM homework_attempts WHERE code=?', code).map(row => JSON.parse(row.state));
  for (const state of states) advance(hw, state, now);
  return {
    title: hw.title, pin: code, phase: 'HOMEWORK',
    players: states.map(s => ({ name: s.name, score: s.score, correct: s.answers.filter(a => a.correct).length,
      answered: s.answers.filter(a => a.option !== null).length, team: null, visibility: 0, redemption: 0 })),
    questions: hw.questions.map((q, i) => {
      const answers = states.flatMap(s => s.answers.filter(a => a.index === i));
      const correct = answers.filter(a => a.correct).length;
      return { number: i + 1, prompt: q.prompt, correct, total: answers.length,
        accuracy: answers.length ? Math.round(100 * correct / answers.length) : null };
    })
  };
}
