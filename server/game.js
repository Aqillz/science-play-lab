import { randomBytes, randomInt, createHash, timingSafeEqual } from 'node:crypto';

export const token = () => randomBytes(32).toString('base64url');
export const hash = value => createHash('sha256').update(String(value)).digest('hex');
export function matches(value, digest) {
  if (typeof value !== 'string' || value.length > 200 || !digest) return false;
  const a = Buffer.from(hash(value), 'hex'), b = Buffer.from(digest, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
export class GameError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const fail = (message, status) => { throw new GameError(message, status); };
export const avatars = ['Fox', 'Owl', 'Panda', 'Otter', 'Tiger', 'Koala', 'Whale', 'Rabbit'];
export const reactions = ['🔥', '😱', '🎉', '👏', '💡'];
export const powers = ['double', 'fifty', 'freeze', 'shield'];
export function nickname(value) {
  const name = String(value ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 24 || !/^[\p{L}\p{N} _'-]+$/u.test(name))
    fail('Use 2–24 letters, numbers, spaces, apostrophes or hyphens.');
  return name;
}
export function createGame(quiz, mode, existingPins, now = Date.now()) {
  if (!['classic', 'team'].includes(mode)) fail('Choose classic or team mode.');
  let pin;
  for (let i = 0; i < 100; i++) {
    pin = String(randomInt(100000, 1000000));
    if (!existingPins.has(pin)) break;
    pin = null;
  }
  if (!pin) fail('No room codes are available. Try again.', 503);
  const secret = token();
  const game = {
    pin, hostHash: hash(secret), title: quiz.title, questions: quiz.questions,
    mode, phase: 'LOBBY', index: -1, players: [], createdAt: now,
    startedAt: null, endsAt: null, baseEndsAt: null, revision: 0
  };
  return { game, secret };
}
export function joinGame(game, input, now = Date.now()) {
  if (game.phase !== 'LOBBY') fail('This game has already started.', 409);
  if (game.players.length >= 100) fail('This room is full.', 409);
  const name = nickname(input.name);
  if (game.players.some(p => p.name.toLowerCase() === name.toLowerCase())) fail('That nickname is already in use.', 409);
  if (!avatars.includes(input.avatar)) fail('Choose an avatar.');
  const secret = token();
  const a = game.players.filter(p => p.team === 'A').length;
  const b = game.players.filter(p => p.team === 'B').length;
  const player = {
    id: randomBytes(12).toString('hex'), tokenHash: hash(secret), name, avatar: input.avatar,
    team: game.mode === 'team' ? (a <= b ? 'A' : 'B') : null,
    score: 0, streak: 0, inventory: [], shield: false, power: null,
    answers: [], visibilityCount: 0, lastReaction: 0, lastVisibility: 0,
    redemption: null, joinedAt: now
  };
  game.players.push(player);
  return { secret, player };
}
export function identity(game, secret) {
  if (typeof secret !== 'string' || !secret || secret.length > 200) fail('Invalid or expired room credential.', 401);
  const digest = hash(secret);
  if (digest === game.hostHash) return { host: true };
  const player = game.players.find(p => p.tokenHash === digest);
  if (!player) fail('Invalid or expired room credential.', 401);
  return { host: false, player };
}
function beginQuestion(game, now) {
  game.index++;
  game.phase = 'QUESTION_ACTIVE';
  game.startedAt = now;
  game.baseEndsAt = now + game.questions[game.index].timeLimit * 1000;
  game.endsAt = game.baseEndsAt;
  for (const p of game.players) p.power = null;
}
function finishQuestion(game) {
  const q = game.questions[game.index];
  for (const p of game.players) {
    let a = p.answers.find(x => x.index === game.index);
    if (!a) {
      a = { index: game.index, option: null, timeTakenMs: q.timeLimit * 1000, finalized: false };
      p.answers.push(a);
    }
    if (a.finalized) continue;
    a.correct = a.option === q.answer;
    if (a.correct) {
      const fraction = Math.max(0, Math.min(1, 1 - a.timeTakenMs / (q.timeLimit * 1000)));
      a.points = Math.round(q.points * (0.5 + 0.5 * fraction)) * (p.power?.kind === 'double' ? 2 : 1);
      p.streak++;
      if (p.streak % 3 === 0) {
        const kind = powers[(Math.floor(p.streak / 3) - 1) % powers.length];
        if (!p.inventory.includes(kind)) p.inventory.push(kind);
      }
    } else {
      a.points = 0;
      if (p.shield) p.shield = false;
      else p.streak = 0;
    }
    a.finalized = true;
    p.score += a.points;
  }
  game.phase = 'LEADERBOARD';
  game.endsAt = null;
}
export function tick(game, now = Date.now()) {
  if (game.phase === 'QUESTION_ACTIVE' && now >= game.endsAt) { finishQuestion(game); return true; }
  if (game.phase === 'REDEMPTION' && now >= game.endsAt) {
    game.phase = 'PODIUM'; game.endsAt = null; return true;
  }
  return false;
}
export function action(game, secret, input, now = Date.now()) {
  const who = identity(game, secret);
  if (!input || typeof input.type !== 'string') fail('Provide an action.');
  const { type } = input;
  if (type === 'start' || type === 'next' || type === 'redemption' || type === 'finish') {
    if (!who.host) fail('Only the host can control the game.', 403);
    if (type === 'start' && game.phase === 'LOBBY') {
      if (!game.players.length) fail('Wait for at least one player.', 409);
      beginQuestion(game, now);
    } else if (type === 'next' && game.phase === 'LEADERBOARD') {
      if (game.index + 1 < game.questions.length) beginQuestion(game, now);
      else { game.phase = 'PODIUM'; game.endsAt = null; }
    } else if (type === 'redemption' && game.phase === 'LEADERBOARD' && game.index === game.questions.length - 1) {
      game.phase = 'REDEMPTION'; game.endsAt = now + 45000;
    } else if (type === 'finish' && game.phase === 'REDEMPTION') {
      game.phase = 'PODIUM'; game.endsAt = null;
    } else fail('That action is unavailable in the current phase.', 409);
    return {};
  }
  if (who.host) fail('This action is for players.', 403);
  const p = who.player;
  if (type === 'react') {
    if (!reactions.includes(input.emoji) || !['LOBBY', 'LEADERBOARD', 'PODIUM'].includes(game.phase))
      fail('Reactions are available in the lobby and between questions.', 409);
    if (now - p.lastReaction < 1500) fail('Wait a moment before reacting again.', 429);
    p.lastReaction = now;
    return { reaction: { emoji: input.emoji, name: p.name } };
  }
  if (type === 'visibility') {
    if (game.phase !== 'QUESTION_ACTIVE') fail('No active question.', 409);
    if (now - p.lastVisibility >= 3000) { p.visibilityCount++; p.lastVisibility = now; }
    return {};
  }
  if (type === 'redeem' || type === 'redeem-answer') {
    if (game.phase !== 'REDEMPTION') fail('Redemption is closed.', 409);
    if (type === 'redeem') {
      const index = Number(input.index);
      if (p.redemption || !Number.isInteger(index) || !p.answers.some(a => a.index === index && !a.correct))
        fail('Choose one missed question.', 409);
      p.redemption = { index, endsAt: Math.min(now + 20000, game.endsAt), done: false };
    } else {
      const r = p.redemption;
      if (!r || r.done || now >= r.endsAt) fail('Redemption time has ended.', 409);
      const q = game.questions[r.index], option = input.option;
      if (!Number.isInteger(option) || option < 0 || option >= q.options.length) fail('Choose a valid answer.');
      r.done = true; r.option = option; r.correct = option === q.answer;
      r.points = r.correct ? Math.round(q.points / 2) : 0;
      p.score += r.points;
    }
    return {};
  }
  if (game.phase !== 'QUESTION_ACTIVE' || Number(input.index) !== game.index)
    fail('This question is no longer active.', 409);
  const deadline = game.baseEndsAt + (p.power?.kind === 'freeze' ? 5000 : 0);
  if (now >= deadline || p.answers.some(a => a.index === game.index))
    fail('The answer window has closed or was already used.', 409);
  const q = game.questions[game.index];
  if (type === 'power') {
    if (p.power || !p.inventory.includes(input.kind) || !powers.includes(input.kind))
      fail('This power is unavailable.', 409);
    p.inventory = p.inventory.filter(x => x !== input.kind);
    p.power = { kind: input.kind, removed: [] };
    if (input.kind === 'fifty') {
      const wrong = q.options.map((_, i) => i).filter(i => i !== q.answer);
      for (let i = wrong.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [wrong[i], wrong[j]] = [wrong[j], wrong[i]];
      }
      p.power.removed = wrong.slice(0, Math.min(q.options.length - 2, Math.floor(q.options.length / 2)));
    }
    if (input.kind === 'freeze') game.endsAt = Math.max(game.endsAt, game.baseEndsAt + 5000);
    if (input.kind === 'shield') p.shield = true;
  } else if (type === 'answer') {
    const option = input.option;
    if (!Number.isInteger(option) || option < 0 || option >= q.options.length || p.power?.removed.includes(option))
      fail('Choose a valid answer.');
    p.answers.push({ index: game.index, option, timeTakenMs: Math.max(0, now - game.startedAt), finalized: false });
  } else fail('Unknown action.');
  return {};
}
function ranking(game) {
  return [...game.players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}
export function view(game, secret, connected = new Set(), now = Date.now()) {
  const who = identity(game, secret), p = who.player;
  const active = game.phase === 'QUESTION_ACTIVE';
  const board = ranking(game).map(x => ({
    id: x.id, name: x.name, avatar: x.avatar, team: x.team,
    score: x.score, connected: connected.has(x.id)
  }));
  const teams = game.mode === 'team' ? ['A', 'B'].map(team => ({
    team, score: game.players.filter(x => x.team === team).reduce((n, x) => n + x.score, 0)
  })) : [];
  const out = {
    pin: game.pin, title: game.title, mode: game.mode, phase: game.phase,
    index: game.index, total: game.questions.length, serverNow: now, endsAt: game.endsAt, revision: game.revision ?? 0,
    players: board, teams, host: who.host, answered: game.players.filter(x => x.answers.some(a => a.index === game.index)).length
  };
  if (p) out.me = { id: p.id, score: p.score, streak: p.streak, inventory: [...p.inventory], shield: p.shield };
  if (active) {
    const q = game.questions[game.index];
    out.question = { prompt: q.prompt, options: q.options, startedAt: game.startedAt,
      endsAt: game.baseEndsAt + (p?.power?.kind === 'freeze' ? 5000 : 0) };
    if (p) {
      out.me.answered = p.answers.some(a => a.index === game.index);
      out.me.removed = p.power?.removed ?? [];
      out.me.power = p.power?.kind ?? null;
    }
  }
  if (game.phase === 'LEADERBOARD' && game.index >= 0) {
    const q = game.questions[game.index];
    out.reveal = { prompt: q.prompt, options: q.options, answer: q.answer, explanation: q.explanation };
    if (p) out.me.result = p.answers.find(a => a.index === game.index) ?? null;
  }
  if (game.phase === 'REDEMPTION' && p) {
    out.me.missed = p.answers.filter(a => !a.correct).map(a => ({ index: a.index, prompt: game.questions[a.index].prompt }));
    out.me.redemption = p.redemption ? { ...p.redemption } : null;
    const r = p.redemption;
    if (r && !r.done && now < r.endsAt) {
      const q = game.questions[r.index];
      out.me.redemption.question = { prompt: q.prompt, options: q.options };
    }
  }
  return out;
}
