import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { bank } from './quiz-data.js';

export function openStore(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
  db.exec(
    'CREATE TABLE IF NOT EXISTS creators (token_hash TEXT PRIMARY KEY, created_at INTEGER NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS quizzes (id TEXT PRIMARY KEY, owner_hash TEXT, title TEXT NOT NULL, public INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS questions (quiz_id TEXT NOT NULL REFERENCES quizzes(id), position INTEGER NOT NULL, prompt TEXT NOT NULL, answer INTEGER NOT NULL, time_limit INTEGER NOT NULL, points INTEGER NOT NULL, explanation TEXT NOT NULL, PRIMARY KEY(quiz_id,position));' +
    'CREATE TABLE IF NOT EXISTS options (quiz_id TEXT NOT NULL, question_position INTEGER NOT NULL, position INTEGER NOT NULL, text TEXT NOT NULL, PRIMARY KEY(quiz_id,question_position,position), FOREIGN KEY(quiz_id,question_position) REFERENCES questions(quiz_id,position));' +
    'CREATE TABLE IF NOT EXISTS game_sessions (pin TEXT PRIMARY KEY, state TEXT NOT NULL, updated_at INTEGER NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS player_responses (pin TEXT NOT NULL, player_id TEXT NOT NULL, question_position INTEGER NOT NULL, answer INTEGER, correct INTEGER NOT NULL, time_taken_ms INTEGER NOT NULL, points INTEGER NOT NULL, PRIMARY KEY(pin,player_id,question_position));' +
    'CREATE TABLE IF NOT EXISTS homework (code TEXT PRIMARY KEY, owner_hash TEXT NOT NULL, title TEXT NOT NULL, questions TEXT NOT NULL, deadline INTEGER NOT NULL, created_at INTEGER NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS homework_attempts (token_hash TEXT PRIMARY KEY, code TEXT NOT NULL REFERENCES homework(code), state TEXT NOT NULL);'
  );
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const get = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  function saveQuiz(id, owner, quiz, isPublic = false) {
    db.exec('BEGIN');
    try {
      run('INSERT INTO quizzes VALUES (?,?,?,?,?)', id, owner, quiz.title, Number(isPublic), Date.now());
      quiz.questions.forEach((q, i) => {
        run('INSERT INTO questions VALUES (?,?,?,?,?,?,?)', id, i, q.prompt, q.answer, q.timeLimit, q.points, q.explanation);
        q.options.forEach((o, j) => run('INSERT INTO options VALUES (?,?,?,?)', id, i, j, o));
      });
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  function readQuiz(id) {
    const quiz = get('SELECT * FROM quizzes WHERE id=?', id);
    if (!quiz) return null;
    const questions = all('SELECT * FROM questions WHERE quiz_id=? ORDER BY position', id).map(q => ({
      prompt: q.prompt, answer: q.answer, timeLimit: q.time_limit, points: q.points, explanation: q.explanation,
      options: all('SELECT text FROM options WHERE quiz_id=? AND question_position=? ORDER BY position', id, q.position).map(o => o.text)
    }));
    return { ...quiz, questions };
  }
  function updateQuiz(id, owner, quiz) {
    const existing = get('SELECT id FROM quizzes WHERE id=? AND owner_hash=? AND public=0', id, owner);
    if (!existing) return false;
    db.exec('BEGIN');
    try {
      run('DELETE FROM options WHERE quiz_id=?', id);
      run('DELETE FROM questions WHERE quiz_id=?', id);
      run('UPDATE quizzes SET title=? WHERE id=?', quiz.title, id);
      quiz.questions.forEach((q, i) => {
        run('INSERT INTO questions VALUES (?,?,?,?,?,?,?)', id, i, q.prompt, q.answer, q.timeLimit, q.points, q.explanation);
        q.options.forEach((o, j) => run('INSERT INTO options VALUES (?,?,?,?)', id, i, j, o));
      });
      db.exec('COMMIT');
      return true;
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  for (const quiz of bank) {
    if (!get('SELECT id FROM quizzes WHERE id=?', quiz.id)) {
      const questions = quiz.questions.filter(q => q.options.length >= 3 && new Set(q.options).size === q.options.length);
      if (questions.length >= 2 && questions.every(q => q.answer < q.options.length))
        saveQuiz(quiz.id, null, { ...quiz, questions }, true);
    }
  }
  function saveGame(game) {
    db.exec('BEGIN');
    try {
      run('INSERT INTO game_sessions VALUES (?,?,?) ON CONFLICT(pin) DO UPDATE SET state=excluded.state,updated_at=excluded.updated_at',
        game.pin, JSON.stringify(game), Date.now());
      if (game.phase === 'LEADERBOARD') for (const p of game.players) {
        const a = p.answers.find(answer => answer.index === game.index && answer.finalized);
        if (a) run('INSERT OR REPLACE INTO player_responses VALUES (?,?,?,?,?,?,?)',
          game.pin, p.id, a.index, a.option, Number(a.correct), a.timeTakenMs, a.points);
      }
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  return {
    db, run, get, all, saveQuiz, readQuiz, updateQuiz, saveGame,
    games: () => all('SELECT state FROM game_sessions').map(r => JSON.parse(r.state)),
    listQuizzes: owner => all('SELECT id,title,public FROM quizzes WHERE public=1 OR owner_hash=? ORDER BY public DESC,title', owner ?? ''),
    close: () => db.close()
  };
}
