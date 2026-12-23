import { cloudStore } from './store.js';
import { reportPdf } from './pdf.js';
import { validateQuiz } from '../server/quiz-data.js';
import { GameError, token, hash, matches, createGame, joinGame, identity, action, tick, view } from '../server/game.js';
import { createHomework, readHomework, startHomework, homeworkView, answerHomework, homeworkReport } from '../server/homework.js';
import { gameReport, reportCsv } from '../server/report-data.js';
import { generateQuiz } from '../server/generator.js';

const DAY = 86400000;
const headers = { 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'same-origin' };
const json = (value, status = 200) => Response.json(value,{ status,headers });
const fail = (message,status = 400) => { throw new GameError(message,status); };
function bearer(req) {
  const value = req.headers.get('Authorization') || '';
  return value.startsWith('Bearer ') && value.length <= 210 ? value.slice(7) : '';
}
async function body(req) {
  if (!(req.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) fail('Use application/json.',415);
  if (Number(req.headers.get('Content-Length') || 0) > 150000) fail('Request is too large.',413);
  const reader = req.body?.getReader();
  let text = '', size = 0;
  const decoder = new TextDecoder();
  if (reader) for (;;) {
    const { value,done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 150000) { await reader.cancel(); fail('Request is too large.',413); }
    text += decoder.decode(value,{ stream:true });
  }
  text += decoder.decode();
  try {
    const value = JSON.parse(text || '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch { fail('Invalid JSON.'); }
}
function checked(value) {
  try { return validateQuiz(value); } catch (e) { fail(e.message); }
}
function report(value, format) {
  if (format !== 'csv' && format !== 'pdf') fail('Choose CSV or PDF.');
  return new Response(format === 'csv' ? '\uFEFF' + reportCsv(value) : reportPdf(value), { headers:{
    ...headers, 'Content-Type':format === 'csv' ? 'text/csv; charset=utf-8' : 'application/pdf',
    'Content-Disposition':'attachment; filename="science-report.' + format + '"'
  } });
}

export class Lab {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env;
    this.store = cloudStore(ctx.storage);
  }
  limit(key, max, duration = 60000) {
    const now = Date.now();
    const row = this.store.get(
      'INSERT INTO limits VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN until_at<=? THEN 1 ELSE count+1 END, until_at=CASE WHEN until_at<=? THEN excluded.until_at ELSE until_at END RETURNING count',
      hash(key), now + duration, now, now
    );
    if (row.count > max) fail('Too many requests. Try again later.',429);
  }
  creator(req, required = true) {
    const secret = bearer(req), owner = secret ? hash(secret) : '';
    if (owner && this.store.get('SELECT token_hash FROM creators WHERE token_hash=?',owner)) return owner;
    if (required || secret) fail('A valid creator credential is required.',401);
    return '';
  }
  quiz(id,owner) {
    const q = this.store.readQuiz(id);
    if (!q || (!q.public && q.owner_hash !== owner)) fail('Quiz not found.',404);
    return q;
  }
  game(pin) {
    const g = this.store.game(pin);
    if (!g) fail('Room not found.',404);
    if (tick(g)) { g.revision++; this.store.saveGame(g); this.publish(g); }
    return g;
  }
  sockets() {
    return this.ctx.getWebSockets().filter(ws => ws.readyState === 1);
  }
  state(g,secret) {
    const connected = new Set(this.sockets().map(ws => ws.deserializeAttachment())
      .filter(a => a?.pin === g.pin && a.playerId).map(a => a.playerId));
    return view(g,secret,connected);
  }
  publish(g, audience = () => true) {
    const sockets = this.sockets();
    const connected = new Set(sockets.map(ws => ws.deserializeAttachment())
      .filter(a => a?.pin === g.pin && a.playerId).map(a => a.playerId));
    for (const ws of sockets) {
      const a = ws.deserializeAttachment();
      if (a?.pin !== g.pin || !a.secret || !audience(a)) continue;
      try { ws.send(JSON.stringify({ type:'state',state:view(g,a.secret,connected) })); } catch {}
    }
  }
  save(g, audience) {
    g.revision = (g.revision || 0) + 1;
    this.store.saveGame(g); this.publish(g,audience);
  }
  async schedule() {
    const now = Date.now();
    const row = this.store.get('SELECT (SELECT MIN(ends_at) FROM game_sessions) AS due, (SELECT MIN(created_at) FROM game_sessions) AS oldest, (SELECT MIN(until_at) FROM limits) AS expiry');
    let due = row?.due ?? null;
    if (row?.oldest != null) due = Math.min(due ?? Infinity,row.oldest + 30 * DAY);
    if (row?.expiry != null) due = Math.min(due ?? Infinity,row.expiry);
    for (const ws of this.sockets()) {
      const a = ws.deserializeAttachment();
      if (!a?.secret && a?.until) due = Math.min(due ?? Infinity,a.until);
    }
    const existing = await this.ctx.storage.getAlarm();
    if (due === null) { if (existing !== null) await this.ctx.storage.deleteAlarm(); }
    else {
      due = Math.max(now + 100, due);
      if (existing !== due) await this.ctx.storage.setAlarm(due);
    }
  }
  async alarm() {
    const now = Date.now();
    for (const row of this.store.all('SELECT pin FROM game_sessions WHERE ends_at IS NOT NULL AND ends_at<=?',now)) this.game(row.pin);
    for (const row of this.store.all('SELECT pin FROM game_sessions WHERE created_at<=?',now - 30 * DAY)) {
      for (const ws of this.sockets()) if (ws.deserializeAttachment()?.pin === row.pin) {
        try { ws.close(1008,'Room expired'); } catch {}
      }
      this.store.run('DELETE FROM game_sessions WHERE pin=?',row.pin);
    }
    this.store.run('DELETE FROM limits WHERE until_at<=?',now);
    for (const ws of this.sockets()) if (!ws.deserializeAttachment()?.secret && ws.deserializeAttachment()?.until <= now) {
      try { ws.close(1008,'Authentication required'); } catch {}
    }
    await this.schedule();
  }
  async fetch(req) {
    try {
      const response = await this.route(req);
      await this.schedule();
      return response;
    } catch (e) {
      if (!(e instanceof GameError)) console.error('Request failed',e);
      return json({ error:e instanceof GameError ? e.message : 'Internal server error.' },e instanceof GameError ? e.status : 500);
    }
  }
  async route(req) {
    const url = new URL(req.url), path = url.pathname, method = req.method;
    const ip = req.headers.get('CF-Connecting-IP') || 'local';
    if (path === '/live') {
      if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') fail('WebSocket required.',426);
      this.limit('ws:' + ip,1200);
      const pair = new WebSocketPair(), client = pair[0], server = pair[1];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ until:Date.now()+5000 });
      return new Response(null,{ status:101,webSocket:client });
    }
    if (method === 'GET' && path === '/api/config')
      return json({ aiEnabled:Boolean(this.env.OPENAI_API_KEY && this.env.CREATOR_ACCESS_KEY), accessRequired:true, localPdf:true });
    if (method === 'POST' && path === '/api/creator') {
      this.limit('register:' + ip,30);
      if (!this.env.CREATOR_ACCESS_KEY) fail('Teacher access is not configured.',503);
      if (!matches(req.headers.get('X-Creator-Key'),hash(this.env.CREATOR_ACCESS_KEY))) fail('A valid creator access key is required.',403);
      await body(req);
      const secret = token();
      this.store.run('INSERT INTO creators VALUES (?,?)',hash(secret),Date.now());
      return json({ secret },201);
    }
    if (method === 'GET' && path === '/api/quizzes') return json({ quizzes:this.store.listQuizzes(this.creator(req,false)) });
    let m;
    if ((m = path.match(/^\/api\/quizzes\/([A-Za-z0-9_-]+)$/))) {
      if (method === 'GET') {
        const q = this.quiz(m[1],this.creator(req));
        return json({ quiz:{ id:q.id,title:q.title,questions:q.questions } });
      }
      if (method === 'PUT') {
        const owner = this.creator(req), q = checked(await body(req));
        if (!this.store.updateQuiz(m[1],owner,q)) fail('Editable quiz not found.',404);
        return json({ id:m[1] });
      }
    }
    if (method === 'POST' && path === '/api/quizzes') {
      const owner = this.creator(req), quiz = checked(await body(req)), id = token().slice(0,24);
      this.store.saveQuiz(id,owner,quiz);
      return json({ id },201);
    }
    if (method === 'POST' && path === '/api/creator/generate') {
      const owner = this.creator(req);
      this.limit('ai:' + owner,5); this.limit('ai-total',30);
      return json({ quiz:await generateQuiz((await body(req)).notes,this.env) });
    }
    if (method === 'POST' && path === '/api/games') {
      this.limit('games:' + ip,30);
      const owner = this.creator(req), input = await body(req), q = this.quiz(String(input.quizId ?? ''),owner);
      const { game,secret } = createGame(q,input.mode ?? 'classic',this.store.pins());
      this.save(game);
      return json({ pin:game.pin,secret,state:this.state(game,secret) },201);
    }
    if ((m = path.match(/^\/api\/games\/(\d{6})(?:\/(join|actions|report))?$/))) {
      const pin = m[1];
      if (method === 'POST' && m[2] === 'join') {
        this.limit('join:' + ip,1200);
        const input = await body(req), g = this.game(pin), { secret } = joinGame(g,input);
        this.save(g); return json({ pin,secret,state:this.state(g,secret) },201);
      }
      if (method === 'GET' && !m[2]) {
        const g = this.game(pin), secret = bearer(req);
        return json({ state:this.state(g,secret) });
      }
      if (method === 'POST' && m[2] === 'actions') {
        const input = await body(req), secret = bearer(req), g = this.game(pin), who = identity(g,secret);
        this.limit('action:' + secret,180);
        const result = action(g,secret,input);
        const audience = input.type === 'answer' ? a => !a.playerId || a.playerId === who.player?.id :
          ['react','visibility'].includes(input.type) ? () => false : undefined;
        this.save(g,audience);
        if (result.reaction) for (const ws of this.sockets()) if (ws.deserializeAttachment()?.pin === pin) {
          try { ws.send(JSON.stringify({ type:'reaction',...result.reaction })); } catch {}
        }
        return json({ state:this.state(g,secret) });
      }
      if (method === 'GET' && m[2] === 'report') {
        const g = this.game(pin);
        if (!identity(g,bearer(req)).host) fail('Only the host can download reports.',403);
        return report(gameReport(g),url.searchParams.get('format'));
      }
    }
    if (method === 'POST' && path === '/api/homework') {
      const owner = this.creator(req), input = await body(req), q = this.quiz(String(input.quizId ?? ''),owner);
      return json({ code:createHomework(this.store,owner,q,Number(input.deadline)) },201);
    }
    if (method === 'GET' && path === '/api/creator/homework') {
      const owner = this.creator(req);
      return json({ homework:this.store.all('SELECT code,title,deadline FROM homework WHERE owner_hash=? ORDER BY created_at DESC',owner) });
    }
    if ((m = path.match(/^\/api\/homework\/([A-Za-z0-9_-]{24})(?:\/(start|answer|attempt|report))?$/))) {
      const code = m[1], hw = readHomework(this.store,code);
      if (method === 'GET' && !m[2]) return json({ title:hw.title,deadline:hw.deadline,closed:Date.now() >= hw.deadline });
      if (method === 'POST' && m[2] === 'start') {
        this.limit('homework:' + ip,600);
        return json(startHomework(this.store,code,(await body(req)).name),201);
      }
      if (method === 'GET' && m[2] === 'attempt') return json({ view:homeworkView(this.store,code,bearer(req)) });
      if (method === 'POST' && m[2] === 'answer') {
        const input = await body(req);
        return json({ view:answerHomework(this.store,code,bearer(req),input) });
      }
      if (method === 'GET' && m[2] === 'report')
        return report(homeworkReport(this.store,code,this.creator(req)),url.searchParams.get('format'));
    }
    fail('Endpoint not found.',404);
  }
  webSocketMessage(ws, message) {
    try {
      if (ws.deserializeAttachment()?.secret || typeof message !== 'string' || message.length > 4096) throw new Error();
      const data = JSON.parse(message), g = this.game(String(data.pin)), who = identity(g,data.secret);
      ws.serializeAttachment({ pin:g.pin,secret:data.secret,playerId:who.player?.id ?? null });
      this.publish(g);
    } catch { try { ws.close(1008,'Invalid credential'); } catch {} }
  }
  webSocketClose(ws) {
    const a = ws.deserializeAttachment();
    try { ws.close(1000); } catch {}
    if (a?.pin) { const g = this.store.game(a.pin); if (g) this.publish(g); }
  }
  webSocketError(ws) { try { ws.close(1011,'Connection error'); } catch {} }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname;
    if (path === '/healthz') return json({ ok:true });
    if (path.startsWith('/api/') || path === '/live') {
      const origin = req.headers.get('Origin');
      if ((origin && origin !== url.origin) || (!origin && req.headers.get('Sec-Fetch-Site') === 'cross-site'))
        return json({ error:'Cross-origin requests are not allowed.' },403);
      return env.LAB.get(env.LAB.idFromName('science-play-lab-v1')).fetch(req);
    }
    if (/^\/homework\/[A-Za-z0-9_-]{24}\/?$/.test(path)) {
      url.pathname = '/play/';
      return env.ASSETS.fetch(new Request(url,req));
    }
    return env.ASSETS.fetch(req);
  }
};
