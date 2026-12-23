import assert from 'node:assert/strict';
import { WebSocket } from 'ws';

const base = process.env.CLOUD_SMOKE_URL?.replace(/\/$/,'');
const key = process.env.CLOUD_SMOKE_KEY;
if (!base || !key) throw new Error('Set CLOUD_SMOKE_URL and CLOUD_SMOKE_KEY.');
async function api(path, method = 'GET', data, secret = '', extra = {}) {
  const headers = { ...extra };
  if (data !== undefined) headers['Content-Type'] = 'application/json';
  if (secret) headers.Authorization = 'Bearer ' + secret;
  const response = await fetch(base + path,{ method,headers,body:data === undefined ? undefined : JSON.stringify(data) });
  const result = await response.json();
  assert.ok(response.ok,method + ' ' + path + ' ' + response.status + ' ' + JSON.stringify(result));
  return result;
}
function wait(ws,predicate) {
  return new Promise((resolve,reject) => {
    const timer = setTimeout(() => { ws.off('message',onMessage); reject(new Error('WebSocket timed out.')); },18000);
    function onMessage(raw) {
      const data = JSON.parse(raw.toString());
      if (data.type === 'state' && predicate(data.state)) {
        clearTimeout(timer); ws.off('message',onMessage); resolve(data.state);
      }
    }
    ws.on('message',onMessage);
  });
}
function connect(pin,secret) {
  const ws = new WebSocket(base.replace(/^http/,'ws') + '/live');
  const ready = wait(ws,() => true);
  ws.on('open',() => ws.send(JSON.stringify({ pin,secret })));
  return { ws,ready };
}
const quiz = { title:'Deployment smoke test', questions:[1,2].map(n => ({
  prompt:'Question ' + n + ' about plants?', options:['Light','Glass','Metal'], answer:0, timeLimit:5, points:1000
})) };
const sockets = [];
try {
  const { secret:creator } = await api('/api/creator','POST',{},'',{ 'X-Creator-Key':key });
  const { id } = await api('/api/quizzes','POST',quiz,creator);
  const { pin,secret:host } = await api('/api/games','POST',{ quizId:id,mode:'team' },creator);
  const { secret:player } = await api('/api/games/' + pin + '/join','POST',{ name:'Smoke tester',avatar:'Owl' });
  const hs = connect(pin,host), ps = connect(pin,player); sockets.push(hs.ws,ps.ws);
  await Promise.all([hs.ready,ps.ready]);
  const start = wait(ps.ws,s => s.phase === 'QUESTION_ACTIVE');
  await api('/api/games/' + pin + '/actions','POST',{ type:'start' },host);
  const active = await start;
  assert.equal(active.question.answer,undefined);
  const board = wait(ps.ws,s => s.phase === 'LEADERBOARD');
  await api('/api/games/' + pin + '/actions','POST',{ type:'answer',index:0,option:0 },player);
  assert.equal((await board).me.result.correct,true);
  await api('/api/games/' + pin + '/actions','POST',{ type:'next' },host);
  const finalBoard = await wait(ps.ws,s => s.phase === 'LEADERBOARD' && s.index === 1);
  assert.equal(finalBoard.index,1);
  await api('/api/games/' + pin + '/actions','POST',{ type:'next' },host);
  const pdf = await fetch(base + '/api/games/' + pin + '/report?format=pdf',{ headers:{ Authorization:'Bearer ' + host } });
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0,5).toString(),'%PDF-');
  const { code } = await api('/api/homework','POST',{ quizId:id,deadline:Date.now()+600000 },creator);
  const attempt = await api('/api/homework/' + code + '/start','POST',{ name:'Student' });
  const answer = await api('/api/homework/' + code + '/answer','POST',{ index:0,option:0 },attempt.secret);
  assert.equal(answer.view.index,1);
  const page = await fetch(base + '/homework/' + code);
  assert.equal(page.status,200);
  console.log('Cloud smoke passed: WebSockets, alarms, scoring, PDF reports and homework.');
} finally { sockets.forEach(ws => ws.terminate()); }
