import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLabServer } from '../server/app.js';

test('saved workspaces, room credentials and homework survive a restart', async () => {
  const directory = await mkdtemp(join(tmpdir(),'science-store-'));
  const dbPath = join(directory,'lab.sqlite');
  let lab;
  async function open() {
    lab = createLabServer({ dbPath, env:{} });
    await new Promise(resolve => lab.server.listen(0,'127.0.0.1',resolve));
    return 'http://127.0.0.1:' + lab.server.address().port;
  }
  async function request(base,path,method = 'GET',data,secret = '') {
    const headers = {};
    if (secret) headers.Authorization = 'Bearer ' + secret;
    if (data !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(base + path,{ method,headers,body:data === undefined ? undefined : JSON.stringify(data) });
    const value = await res.json();
    assert.ok(res.ok,JSON.stringify(value));
    return value;
  }
  const quiz = { title:'Original quiz', questions:[0,1].map(() => ({
    prompt:'Which material is a liquid?', options:['Water','Wood','Stone'], answer:0, timeLimit:20, points:1000
  })) };
  try {
    let base = await open();
    const { secret:creator } = await request(base,'/api/creator','POST',{});
    const { id } = await request(base,'/api/quizzes','POST',quiz,creator);
    const { pin, secret:host } = await request(base,'/api/games','POST',{ quizId:id },creator);
    const { secret:player } = await request(base,'/api/games/' + pin + '/join','POST',{ name:'Ada',avatar:'Owl' });
    await request(base,'/api/games/' + pin + '/actions','POST',{ type:'start' },host);
    await request(base,'/api/games/' + pin + '/actions','POST',{ type:'answer',index:0,option:0 },player);
    const { code } = await request(base,'/api/homework','POST',{ quizId:id,deadline:Date.now()+600000 },creator);
    const { secret:attempt } = await request(base,'/api/homework/' + code + '/start','POST',{ name:'Ben' });
    await request(base,'/api/quizzes/' + id,'PUT',{ ...quiz,title:'Updated quiz' },creator);
    await lab.close(); lab = null;
    base = await open();
    const state = (await request(base,'/api/games/' + pin,'GET',undefined,player)).state;
    assert.equal(state.title,'Original quiz');
    assert.equal(state.phase,'QUESTION_ACTIVE');
    assert.equal(state.me.answered,true);
    assert.equal((await request(base,'/api/games/' + pin,'GET',undefined,host)).state.host,true);
    assert.equal((await request(base,'/api/quizzes/' + id,'GET',undefined,creator)).quiz.title,'Updated quiz');
    assert.equal((await request(base,'/api/homework/' + code + '/attempt','GET',undefined,attempt)).view.title,'Original quiz');
  } finally {
    if (lab) await lab.close();
    await rm(directory,{ recursive:true,force:true,maxRetries:5,retryDelay:200 });
  }
});
