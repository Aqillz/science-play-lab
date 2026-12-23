import { bank } from '../server/quiz-data.js';

export function cloudStore(storage) {
  const exec = (sql, ...args) => storage.sql.exec(sql, ...args);
  const all = (sql, ...args) => exec(sql, ...args).toArray();
  const get = (sql, ...args) => all(sql, ...args)[0] ?? null;
  const run = (sql, ...args) => exec(sql, ...args);
  for (const statement of [
    'CREATE TABLE IF NOT EXISTS creators (token_hash TEXT PRIMARY KEY, created_at INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS quizzes (id TEXT PRIMARY KEY, owner_hash TEXT NOT NULL, title TEXT NOT NULL, questions TEXT NOT NULL)',
    'CREATE TABLE IF NOT EXISTS game_sessions (pin TEXT PRIMARY KEY, state TEXT NOT NULL, ends_at INTEGER, created_at INTEGER NOT NULL)',
    'CREATE INDEX IF NOT EXISTS game_deadlines ON game_sessions(ends_at)',
    'CREATE INDEX IF NOT EXISTS game_created ON game_sessions(created_at)',
    'CREATE TABLE IF NOT EXISTS homework (code TEXT PRIMARY KEY, owner_hash TEXT NOT NULL, title TEXT NOT NULL, questions TEXT NOT NULL, deadline INTEGER NOT NULL, created_at INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS homework_attempts (token_hash TEXT PRIMARY KEY, code TEXT NOT NULL, state TEXT NOT NULL)',
    'CREATE INDEX IF NOT EXISTS homework_owner ON homework(owner_hash)',
    'CREATE INDEX IF NOT EXISTS homework_attempt_code ON homework_attempts(code)',
    'CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, until_at INTEGER NOT NULL)',
    'CREATE INDEX IF NOT EXISTS limit_expiry ON limits(until_at)'
  ]) exec(statement);
  const publicQuizzes = new Map(bank.map(q => [q.id, q]));
  function readQuiz(id) {
    if (publicQuizzes.has(id)) return { ...publicQuizzes.get(id), public:1, owner_hash:null };
    const row = get('SELECT * FROM quizzes WHERE id=?', id);
    return row ? { ...row, public:0, questions:JSON.parse(row.questions) } : null;
  }
  function saveQuiz(id, owner, quiz) {
    run('INSERT INTO quizzes VALUES (?,?,?,?)', id, owner, quiz.title, JSON.stringify(quiz.questions));
  }
  function updateQuiz(id, owner, quiz) {
    if (!get('SELECT id FROM quizzes WHERE id=? AND owner_hash=?', id, owner)) return false;
    run('UPDATE quizzes SET title=?,questions=? WHERE id=?', quiz.title, JSON.stringify(quiz.questions), id);
    return true;
  }
  function game(pin) {
    const row = get('SELECT state FROM game_sessions WHERE pin=?', pin);
    return row ? JSON.parse(row.state) : null;
  }
  function saveGame(g) {
    run('INSERT INTO game_sessions VALUES (?,?,?,?) ON CONFLICT(pin) DO UPDATE SET state=excluded.state,ends_at=excluded.ends_at',
      g.pin, JSON.stringify(g), g.endsAt, g.createdAt);
  }
  return {
    run, get, all, readQuiz, saveQuiz, updateQuiz, game, saveGame,
    pins: () => new Set(all('SELECT pin FROM game_sessions').map(r => r.pin)),
    listQuizzes: owner => [
      ...bank.map(q => ({ id:q.id, title:q.title, public:1 })),
      ...all('SELECT id,title FROM quizzes WHERE owner_hash=? ORDER BY title', owner ?? '').map(q => ({ ...q, public:0 }))
    ]
  };
}
