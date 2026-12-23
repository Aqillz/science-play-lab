import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createLabServer } from '../server/app.js';
import { generateQuiz, extractPdf } from '../server/creator.js';
import PDFDocument from 'pdfkit';

const quiz = { title:'Private Science quiz', questions:[0,1].map(i => ({
  prompt:'Question ' + (i+1) + ' about science?', options:['Water','Light','Air','Soil'],
  answer:1, timeLimit:5, points:1000, explanation:'Light is the answer.'
})) };
function waitState(ws, predicate) {
  return new Promise((resolve,reject) => {
    const timer = setTimeout(() => { ws.off('message',onMessage); reject(new Error('WebSocket state timed out')); },4000);
    function onMessage(raw) {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'state' && predicate(msg.state)) {
        clearTimeout(timer); ws.off('message',onMessage); resolve(msg.state);
      }
    }
    ws.on('message',onMessage);
  });
}
function connect(url,pin,secret) {
  const ws = new WebSocket(url.replace('http:','ws:') + '/live');
  const ready = waitState(ws,() => true);
  ws.on('open',() => ws.send(JSON.stringify({ pin,secret })));
  return { ws, ready };
}

test('HTTP, WebSockets, host controls, reports and homework work together', async () => {
  let time = Date.now();
  const lab = createLabServer({ dbPath:':memory:', env:{ CREATOR_ACCESS_KEY:'teacher-key' }, now:() => time });
  await new Promise(resolve => lab.server.listen(0,'127.0.0.1',resolve));
  const base = 'http://127.0.0.1:' + lab.server.address().port;
  const sockets = [];
  async function request(path, method = 'GET', value, secret = '', extra = {}) {
    const headers = { ...extra };
    if (secret) headers.Authorization = 'Bearer ' + secret;
    if (value !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(base + path,{ method,headers,body:value === undefined ? undefined : JSON.stringify(value) });
    const data = await res.json().catch(() => null);
    return { status:res.status, data };
  }
  try {
    assert.equal((await request('/healthz')).status,200);
    const html = await (await fetch(base + '/')).text();
    assert.match(html,/science-play-live/);
    assert.equal((await fetch(base + '/server/store.js')).status,404);
    assert.equal((await fetch(base + '/play/client.js')).status,200);
    assert.equal((await request('/api/creator','POST',{})).status,403);
    assert.equal((await request('/api/games','POST',{ quizId:'y2-u01' })).status,401);
    assert.equal((await request('/api/config','GET',undefined,'',{ Origin:'https://evil.example' })).status,403);
    const creator = (await request('/api/creator','POST',{},'',{ 'X-Creator-Key':'teacher-key' })).data.secret;
    const other = (await request('/api/creator','POST',{},'',{ 'X-Creator-Key':'teacher-key' })).data.secret;
    const saved = await request('/api/quizzes','POST',quiz,creator);
    assert.equal(saved.status,201);
    const id = saved.data.id;
    assert.equal((await request('/api/quizzes/' + id,'GET',undefined,other)).status,404);
    assert.equal((await request('/api/quizzes/' + id,'PUT',quiz,other)).status,404);
    assert.equal((await request('/api/quizzes/' + id,'PUT',quiz,creator)).status,200);
    assert.equal((await request('/api/games','POST',{ quizId:id },other)).status,404);
    const created = await request('/api/games','POST',{ quizId:id,mode:'team' },creator);
    assert.equal(created.status,201);
    const { pin, secret:host } = created.data;
    const joined = await request('/api/games/' + pin + '/join','POST',{ name:'Ada',avatar:'Owl' });
    const player = joined.data.secret;
    const hs = connect(base,pin,host), ps = connect(base,pin,player);
    sockets.push(hs.ws,ps.ws);
    await Promise.all([hs.ready,ps.ready]);
    assert.equal((await request('/api/games/' + pin + '/actions','POST',{ type:'start' },player)).status,403);
    const started = waitState(ps.ws,s => s.phase === 'QUESTION_ACTIVE');
    assert.equal((await request('/api/games/' + pin + '/actions','POST',{ type:'start' },host)).status,200);
    const active = await started;
    assert.equal(active.question.answer,undefined);
    assert.equal(active.question.explanation,undefined);
    assert.equal((await request('/api/games/' + pin + '/actions','POST',{ type:'answer',index:0,option:1 },player)).status,200);
    assert.equal((await request('/api/games/' + pin + '/actions','POST',{ type:'answer',index:0,option:1 },player)).status,409);
    const board = waitState(ps.ws,s => s.phase === 'LEADERBOARD');
    time += 5000;
    await request('/api/games/' + pin,'GET',undefined,host);
    assert.equal((await board).reveal.answer,1);
    await request('/api/games/' + pin + '/actions','POST',{ type:'next' },host);
    time += 5000;
    await request('/api/games/' + pin,'GET',undefined,host);
    await request('/api/games/' + pin + '/actions','POST',{ type:'next' },host);
    assert.equal((await request('/api/games/' + pin,'GET',undefined,player)).data.state.phase,'PODIUM');
    assert.equal((await request('/api/games/' + pin + '/report?format=csv','GET',undefined,player)).status,403);
    const csv = await fetch(base + '/api/games/' + pin + '/report?format=csv',{ headers:{ Authorization:'Bearer ' + host } });
    assert.match(await csv.text(),/Accuracy/);
    const pdf = await fetch(base + '/api/games/' + pin + '/report?format=pdf',{ headers:{ Authorization:'Bearer ' + host } });
    assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0,5).toString(),'%PDF-');
    const hw = await request('/api/homework','POST',{ quizId:id,deadline:time+60000 },creator);
    assert.equal(hw.status,201);
    const code = hw.data.code;
    assert.equal((await fetch(base + '/homework/' + code)).status,200);
    const attempt = await request('/api/homework/' + code + '/start','POST',{ name:'Ben' });
    assert.equal(attempt.data.view.question.answer,undefined);
    const key = attempt.data.secret;
    assert.equal((await request('/api/homework/' + code + '/answer','POST',{ index:0,option:1 },key)).data.view.index,1);
    assert.equal((await request('/api/homework/' + code + '/answer','POST',{ index:1,option:1 },key)).data.view.done,true);
    assert.equal((await request('/api/homework/' + code + '/report?format=csv','GET',undefined,other)).status,403);
    const hwCsv = await fetch(base + '/api/homework/' + code + '/report?format=csv',{ headers:{ Authorization:'Bearer ' + creator } });
    assert.match(await hwCsv.text(),/Ben/);
    time += 60000;
    assert.equal((await request('/api/homework/' + code + '/start','POST',{ name:'Cal' })).status,409);
  } finally {
    sockets.forEach(s => s.terminate());
    await lab.close();
  }
});

test('PDF import and generated drafts are validated', async () => {
  const chunks = [], doc = new PDFDocument();
  const complete = new Promise(resolve => { doc.on('data',c => chunks.push(c)); doc.on('end',resolve); });
  doc.text('Plants use light to make food.'); doc.end(); await complete;
  const text = await extractPdf(Buffer.concat(chunks).toString('base64'));
  assert.match(text,/Plants use light/);
  await assert.rejects(() => extractPdf('bm90IGEgcGRm'));
  const generated = { title:'Generated science', questions:Array.from({ length:10 },() => ({
    prompt:'What do plants need?', options:['Light','Metal','Sand','Glass'], answer:0, explanation:'Plants need light.'
  })) };
  let sent;
  const result = await generateQuiz('Year 4 plants and light',{ OPENAI_API_KEY:'test', CREATOR_ACCESS_KEY:'key' },async (_,request) => {
    sent = JSON.parse(request.body);
    return { ok:true, json:async () => ({ output:[{ content:[{ type:'output_text',text:JSON.stringify(generated) }] }] }) };
  });
  assert.equal(result.questions.length,10);
  assert.equal(sent.text.format.strict,true);
  await assert.rejects(() => generateQuiz('Year 4 plants and light',{}),/not configured/);
});
