import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, joinGame, identity, action, tick, view, GameError } from '../server/game.js';

const quiz = { title:'Science test', questions:Array.from({ length:8 }, (_,i) => ({
  prompt:'Question ' + i, options:['A','B','C','D'], answer:1, timeLimit:10, points:1000, explanation:'B is correct.'
})) };
const status = n => error => error instanceof GameError && error.status === n;

test('room permissions, private answers, timing and reconnection', () => {
  const { game, secret:host } = createGame(quiz,'team',new Set(),100000);
  assert.match(game.pin,/^\d{6}$/);
  const { secret:one } = joinGame(game,{ name:'Ada', avatar:'Owl' },100000);
  const { secret:two } = joinGame(game,{ name:'Ben', avatar:'Fox' },100000);
  assert.throws(() => joinGame(game,{ name:'ada',avatar:'Fox' }),status(409));
  assert.throws(() => identity(game,'bad'),status(401));
  assert.throws(() => action(game,one,{ type:'start' },100000),status(403));
  action(game,host,{ type:'start' },100000);
  const visible = view(game,one,new Set(),100100);
  assert.equal(visible.phase,'QUESTION_ACTIVE');
  assert.equal(visible.question.answer,undefined);
  assert.equal(visible.question.explanation,undefined);
  assert.equal(visible.me.tokenHash,undefined);
  assert.equal(visible.players.some(p => p.tokenHash),false);
  assert.deepEqual(visible.teams.map(t => t.score),[0,0]);
  action(game,one,{ type:'answer',index:0,option:1 },101000);
  assert.equal(view(game,one,new Set(),101000).me.answered,true);
  assert.equal(view(game,one,new Set(),101000).me.score,0);
  assert.throws(() => action(game,one,{ type:'answer',index:0,option:1 },101001),status(409));
  assert.throws(() => action(game,two,{ type:'answer',index:0,option:1 },110000),status(409));
  assert.equal(tick(game,109999),false);
  assert.equal(tick(game,110000),true);
  assert.equal(view(game,one).me.result.points,950);
  assert.equal(view(game,two).me.result.option,null);
  assert.equal(view(game,host).reveal.answer,1);
  assert.equal(game.players[0].score,950);
  assert.equal(tick(game,120000),false);
  action(game,host,{ type:'next' },120000);
  assert.equal(view(game,one).index,1);
  assert.throws(() => action(game,one,{ type:'answer',index:0,option:1 },120001),status(409));
});

test('streak powers, personal deadlines and redemption', () => {
  const { game, secret:host } = createGame(quiz,'classic',new Set(),100000);
  const { secret } = joinGame(game,{ name:'Ada',avatar:'Owl' },100000);
  action(game,host,{ type:'start' },100000);
  let time = 100000;
  for (let i = 0; i < 3; i++) {
    action(game,secret,{ type:'answer',index:i,option:1 },time+1000);
    tick(game,time+10000);
    if (i < 2) { time += 10000; action(game,host,{ type:'next' },time); }
  }
  assert.deepEqual(game.players[0].inventory,['double']);
  time += 10000; action(game,host,{ type:'next' },time);
  action(game,secret,{ type:'power',index:3,kind:'double' },time+100);
  action(game,secret,{ type:'answer',index:3,option:1 },time+1000);
  tick(game,time+10000);
  assert.equal(game.players[0].answers[3].points,1900);
  time += 10000; action(game,host,{ type:'next' },time);
  game.players[0].inventory = ['fifty'];
  action(game,secret,{ type:'power',index:4,kind:'fifty' },time+100);
  const removed = view(game,secret).me.removed;
  assert.equal(removed.length,2); assert.ok(!removed.includes(1));
  assert.throws(() => action(game,secret,{ type:'answer',index:4,option:removed[0] },time+200),status(400));
  action(game,secret,{ type:'answer',index:4,option:[0,2,3].find(i => !removed.includes(i)) },time+300);
  tick(game,time+10000);
  assert.equal(game.players[0].streak,0);
  time += 10000; action(game,host,{ type:'next' },time);
  game.players[0].inventory = ['freeze'];
  action(game,secret,{ type:'power',index:5,kind:'freeze' },time+100);
  assert.equal(game.endsAt,time+15000);
  assert.equal(tick(game,time+10000),false);
  action(game,secret,{ type:'answer',index:5,option:1 },time+12000);
  tick(game,time+15000);
  time += 15000; action(game,host,{ type:'next' },time);
  game.players[0].inventory = ['shield']; game.players[0].streak = 2;
  action(game,secret,{ type:'power',index:6,kind:'shield' },time+100);
  tick(game,time+10000);
  assert.equal(game.players[0].streak,2); assert.equal(game.players[0].shield,false);
  time += 10000; action(game,host,{ type:'next' },time); tick(game,time+10000);
  action(game,host,{ type:'redemption' },time+10000);
  const before = game.players[0].score;
  action(game,secret,{ type:'redeem',index:4 },time+10001);
  assert.equal(view(game,secret,new Set(),time+10001).me.redemption.question.answer,undefined);
  action(game,secret,{ type:'redeem-answer',option:1 },time+10002);
  assert.equal(game.players[0].score,before+500);
  assert.throws(() => action(game,secret,{ type:'redeem-answer',option:1 },time+10003),status(409));
  tick(game,time+55000);
  assert.equal(game.phase,'PODIUM');
});

test('reactions and visibility have bounded effects', () => {
  const { game, secret:host } = createGame(quiz,'classic',new Set(),100000);
  const { secret } = joinGame(game,{ name:'Ada',avatar:'Owl' },100000);
  assert.equal(action(game,secret,{ type:'react',emoji:'🎉' },100000).reaction.emoji,'🎉');
  assert.throws(() => action(game,secret,{ type:'react',emoji:'🎉' },100001),status(429));
  action(game,host,{ type:'start' },100000);
  action(game,secret,{ type:'visibility' },100001);
  action(game,secret,{ type:'visibility' },100002);
  assert.equal(game.players[0].visibilityCount,1);
  assert.throws(() => action(game,host,{ type:'visibility' },100002),status(403));
});
