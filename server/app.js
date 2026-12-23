import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { openStore } from './store.js';
import { validateQuiz } from './quiz-data.js';
import { GameError, token, hash, matches, createGame, joinGame, identity, action, tick, view } from './game.js';
import { extractPdf, generateQuiz } from './creator.js';
import { gameReport, reportCsv, streamPdf } from './reports.js';
import { createHomework, readHomework, startHomework, homeworkView, answerHomework, homeworkReport } from './homework.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const error = (message, status = 400) => { throw new GameError(message, status); };
const bearer = req => {
  const value = req.headers.authorization ?? '';
  return value.startsWith('Bearer ') && value.length <= 210 ? value.slice(7) : '';
};
function checkedQuiz(input) {
  try { return validateQuiz(input); } catch (e) { error(e.message); }
}
function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}
async function body(req) {
  if (!String(req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json'))
    error('Use application/json.', 415);
  const limit = 7100000;
  if (Number(req.headers['content-length'] ?? 0) > limit) { req.resume(); error('Request is too large.', 413); }
  let size = 0; const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) error('Request is too large.', 413);
    chunks.push(chunk);
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    return parsed;
  } catch { error('Invalid JSON.'); }
}

export function createLabServer({ dbPath = resolve('data/lab.sqlite'), env = process.env, now = Date.now } = {}) {
  const store = openStore(dbPath);
  const games = new Map(store.games().map(g => [g.pin, g]));
  const subscribers = new Set(), timers = new Map(), limits = new Map();
  const work = { pdf: 0, ai: 0 };
  let closing = false;
  function limit(key, max, duration = 60000) {
    const t = now(), item = limits.get(key);
    if (!item || t >= item.until) {
      if (limits.size > 10000) for (const [k, v] of limits) if (t >= v.until) limits.delete(k);
      if (limits.size > 20000) error('Too many requests. Try again later.', 429);
      limits.set(key, { count: 1, until: t + duration }); return;
    }
    if (++item.count > max) error('Too many requests. Try again later.', 429);
  }
  function allowedOrigin(req) {
    const origin = req.headers.origin;
    if (!origin) return req.headers['sec-fetch-site'] !== 'cross-site';
    try {
      const parsed = new URL(origin);
      if (!['http:', 'https:'].includes(parsed.protocol)) return false;
      return env.PUBLIC_ORIGIN ? parsed.origin === new URL(env.PUBLIC_ORIGIN).origin : parsed.host === req.headers.host;
    } catch { return false; }
  }
  function creator(req, required = true) {
    const secret = bearer(req);
    const owner = secret ? hash(secret) : '';
    if (owner && store.get('SELECT token_hash FROM creators WHERE token_hash=?', owner)) return owner;
    if (required || secret) error('A valid creator credential is required.', 401);
    return '';
  }
  function gameByPin(pin) {
    const g = games.get(pin);
    if (!g) error('Room not found.', 404);
    return g;
  }
  function send(ws, value) {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 256000) ws.send(JSON.stringify(value));
  }
  function publish(g, audience = () => true) {
    const connected = new Set([...subscribers].filter(s => s.pin === g.pin && s.playerId).map(s => s.playerId));
    for (const s of subscribers) if (s.pin === g.pin && audience(s)) {
      try { send(s.ws, { type: 'state', state: view(g, s.secret, connected, now()) }); } catch { s.ws.close(1008); }
    }
  }
  function schedule(g) {
    clearTimeout(timers.get(g.pin)); timers.delete(g.pin);
    if (closing || !['QUESTION_ACTIVE', 'REDEMPTION'].includes(g.phase)) return;
    const timer = setTimeout(() => {
      if (tick(g, now())) { g.revision = (g.revision ?? 0) + 1; store.saveGame(g); publish(g); }
      schedule(g);
    }, Math.max(1, Math.min(2147483647, g.endsAt - now())));
    timer.unref(); timers.set(g.pin, timer);
  }
  function sync(g) {
    if (tick(g, now())) { g.revision = (g.revision ?? 0) + 1; store.saveGame(g); publish(g); schedule(g); }
  }
  function changed(g, audience) { g.revision = (g.revision ?? 0) + 1; store.saveGame(g); schedule(g); publish(g, audience); }
  function getView(g, secret) {
    const who = identity(g, secret);
    const connected = new Set([...subscribers].filter(s => s.pin === g.pin && s.playerId).map(s => s.playerId));
    return view(g, secret, connected, now());
  }
  function quizFor(id, owner) {
    const q = store.readQuiz(id);
    if (!q || (!q.public && q.owner_hash !== owner)) error('Quiz not found.', 404);
    return q;
  }
  function report(res, value, format) {
    if (format === 'pdf') {
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store',
        'Content-Disposition': 'attachment; filename="science-report.pdf"' });
      streamPdf(value, res);
    } else if (format === 'csv') {
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store',
        'Content-Disposition': 'attachment; filename="science-report.csv"' });
      res.end('\uFEFF' + reportCsv(value));
    } else error('Choose CSV or PDF.');
  }
  async function api(req, res, url) {
    const path = url.pathname, method = req.method, ip = req.socket.remoteAddress ?? 'unknown';
    limit('api:' + ip, 12000);
    let m;
    if (method === 'GET' && path === '/api/config')
      return json(res, 200, { aiEnabled: Boolean(env.OPENAI_API_KEY && env.CREATOR_ACCESS_KEY), accessRequired: Boolean(env.CREATOR_ACCESS_KEY) });
    if (method === 'POST' && path === '/api/creator') {
      limit('register:' + ip, 30);
      if (env.CREATOR_ACCESS_KEY && !matches(req.headers['x-creator-key'], hash(env.CREATOR_ACCESS_KEY)))
        error('A valid creator access key is required.', 403);
      await body(req);
      const secret = token();
      store.run('INSERT INTO creators VALUES (?,?)', hash(secret), now());
      return json(res, 201, { secret });
    }
    if (method === 'GET' && path === '/api/quizzes')
      return json(res, 200, { quizzes: store.listQuizzes(creator(req, false)) });
    if ((m = path.match(/^\/api\/quizzes\/([a-zA-Z0-9_-]+)$/)) && method === 'GET') {
      const owner = creator(req), q = quizFor(m[1], owner);
      return json(res, 200, { quiz: { id: q.id, title: q.title, questions: q.questions } });
    }
    if (method === 'POST' && path === '/api/quizzes') {
      const owner = creator(req), quiz = checkedQuiz(await body(req)), id = token().slice(0, 24);
      store.saveQuiz(id, owner, quiz);
      return json(res, 201, { id });
    }
    if ((m = path.match(/^\/api\/quizzes\/([a-zA-Z0-9_-]+)$/)) && method === 'PUT') {
      const owner = creator(req), quiz = checkedQuiz(await body(req));
      if (!store.updateQuiz(m[1], owner, quiz)) error('Editable quiz not found.', 404);
      return json(res, 200, { id: m[1] });
    }
    if (method === 'POST' && path === '/api/creator/import-pdf') {
      creator(req); limit('pdf:' + ip, 10);
      if (work.pdf >= 2) error('PDF processing is busy. Try again.', 503);
      const input = await body(req); work.pdf++;
      try { return json(res, 200, { text: await extractPdf(input.base64) }); } finally { work.pdf--; }
    }
    if (method === 'POST' && path === '/api/creator/generate') {
      const owner = creator(req); limit('ai:' + owner, 5); limit('ai-total', 30);
      if (work.ai >= 4) error('Generation is busy. Try again.', 503);
      const input = await body(req); work.ai++;
      try { return json(res, 200, { quiz: await generateQuiz(input.notes, env) }); } finally { work.ai--; }
    }
    if (method === 'POST' && path === '/api/games') {
      limit('games:' + ip, 30);
      const input = await body(req), owner = creator(req, Boolean(env.CREATOR_ACCESS_KEY)), q = quizFor(String(input.quizId ?? ''), owner);
      const { game, secret } = createGame(q, input.mode ?? 'classic', new Set(games.keys()), now());
      games.set(game.pin, game); changed(game);
      return json(res, 201, { pin: game.pin, secret, state: getView(game, secret) });
    }
    if ((m = path.match(/^\/api\/games\/(\d{6})(?:\/(join|actions|report))?$/))) {
      const g = gameByPin(m[1]); sync(g);
      if (method === 'POST' && m[2] === 'join') {
        limit('join:' + ip, 1200);
        const input = await body(req), { secret } = joinGame(g, input, now());
        changed(g); return json(res, 201, { pin: g.pin, secret, state: getView(g, secret) });
      }
      if (method === 'GET' && !m[2]) return json(res, 200, { state: getView(g, bearer(req)) });
      if (method === 'POST' && m[2] === 'actions') {
        const secret = bearer(req), input = await body(req);
        const who = identity(g, secret);
        limit('action:' + hash(secret), 180);
        sync(g);
        const result = action(g, secret, input, now());
        const audience = input.type === 'answer' ? s => !s.playerId || s.playerId === who.player?.id :
          ['react', 'visibility'].includes(input.type) ? () => false : undefined;
        changed(g, audience);
        if (result.reaction) for (const s of subscribers) if (s.pin === g.pin) send(s.ws, { type: 'reaction', ...result.reaction });
        return json(res, 200, { state: getView(g, secret) });
      }
      if (method === 'GET' && m[2] === 'report') {
        if (!identity(g, bearer(req)).host) error('Only the host can download reports.', 403);
        return report(res, gameReport(g), url.searchParams.get('format'));
      }
    }
    if (method === 'POST' && path === '/api/homework') {
      const owner = creator(req), input = await body(req), q = quizFor(String(input.quizId ?? ''), owner);
      const code = createHomework(store, owner, q, Number(input.deadline), now());
      return json(res, 201, { code });
    }
    if (method === 'GET' && path === '/api/creator/homework') {
      const owner = creator(req);
      return json(res, 200, { homework: store.all('SELECT code,title,deadline FROM homework WHERE owner_hash=? ORDER BY created_at DESC', owner) });
    }
    if ((m = path.match(/^\/api\/homework\/([A-Za-z0-9_-]{24})(?:\/(start|answer|attempt|report))?$/))) {
      const code = m[1], hw = readHomework(store, code);
      if (method === 'GET' && !m[2]) return json(res, 200, { title: hw.title, deadline: hw.deadline, closed: now() >= hw.deadline });
      if (method === 'POST' && m[2] === 'start') {
        limit('homework-start:' + ip, 60);
        const input = await body(req), result = startHomework(store, code, input.name, now());
        return json(res, 201, result);
      }
      if (method === 'GET' && m[2] === 'attempt')
        return json(res, 200, { view: homeworkView(store, code, bearer(req), now()) });
      if (method === 'POST' && m[2] === 'answer')
        return json(res, 200, { view: answerHomework(store, code, bearer(req), await body(req), now()) });
      if (method === 'GET' && m[2] === 'report')
        return report(res, homeworkReport(store, code, creator(req), now()), url.searchParams.get('format'));
    }
    error('Endpoint not found.', 404);
  }
  async function staticFile(req, res, path) {
    if (!['GET', 'HEAD'].includes(req.method)) error('Method not allowed.', 405);
    let file;
    if (path === '/') file = 'index.html';
    else if (path === '/play' || path === '/play/' || /^\/homework\/[A-Za-z0-9_-]{24}\/?$/.test(path)) file = 'multiplayer/index.html';
    else if (/^\/play\/[a-zA-Z0-9._-]+$/.test(path)) file = 'multiplayer/' + path.slice(6);
    else if (path === '/styles.css' || /^\/(src|content)\/[a-zA-Z0-9_./-]+$/.test(path)) file = path.slice(1);
    else error('Page not found.', 404);
    const full = resolve(root, file);
    if (!full.startsWith(resolve(root) + sep) || !mime[extname(full)] || file.split('/').some(p => p.startsWith('.')))
      error('Page not found.', 404);
    try {
      if (!(await stat(full)).isFile()) error('Page not found.', 404);
      let content = await readFile(full);
      if (file === 'index.html') content = Buffer.from(content.toString().replace('</head>', '  <meta name="science-play-live" content="/play/">\n</head>'));
      res.writeHead(200, { 'Content-Type': mime[extname(full)], 'Cache-Control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : content);
    } catch (e) { if (e instanceof GameError) throw e; error('Page not found.', 404); }
  }
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/healthz' && req.method === 'GET') return json(res, 200, { ok: true });
      if (url.pathname.startsWith('/api/')) {
        if (!allowedOrigin(req)) error('Cross-origin requests are not allowed.', 403);
        return await api(req, res, url);
      }
      await staticFile(req, res, url.pathname);
    } catch (e) {
      if (res.headersSent) { res.end(); return; }
      if (!(e instanceof GameError)) console.error('Request failed:', e);
      json(res, e instanceof GameError ? e.status : 500, { error: e instanceof GameError ? e.message : 'Internal server error.' });
    }
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.alive === false) { ws.terminate(); continue; }
      ws.alive = false; ws.ping();
    }
  }, 30000);
  heartbeat.unref();
  server.on('upgrade', (req, socket, head) => {
    try {
      if (new URL(req.url, 'http://localhost').pathname !== '/live' || !allowedOrigin(req)) throw new Error();
      limit('ws:' + req.socket.remoteAddress, 300);
      wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
    } catch { socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); socket.destroy(); }
  });
  wss.on('connection', ws => {
    let sub;
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    const authTimer = setTimeout(() => ws.close(1008, 'Authentication required'), 5000);
    ws.on('error', () => {});
    ws.on('message', (data, binary) => {
      if (sub || binary) return ws.close(1008, 'Unexpected message');
      try {
        const msg = JSON.parse(data.toString()), g = gameByPin(String(msg.pin)), who = identity(g, msg.secret);
        sync(g); clearTimeout(authTimer);
        sub = { ws, pin: g.pin, secret: msg.secret, playerId: who.player?.id ?? null };
        subscribers.add(sub); publish(g);
      } catch { ws.close(1008, 'Invalid credential'); }
    });
    ws.on('close', () => {
      clearTimeout(authTimer);
      if (sub) { subscribers.delete(sub); const g = games.get(sub.pin); if (g) publish(g); }
    });
  });
  for (const g of games.values()) { sync(g); schedule(g); }
  return {
    server, store,
    async close() {
      closing = true;
      clearInterval(heartbeat);
      for (const timer of timers.values()) clearTimeout(timer);
      for (const ws of wss.clients) ws.terminate();
      await new Promise(resolve => wss.close(resolve));
      await new Promise(resolve => server.close(resolve));
      store.close();
    }
  };
}
