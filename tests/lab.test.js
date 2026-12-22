import test from 'node:test';
import assert from 'node:assert/strict';
import y2 from '../content/year-2.js';
import y4 from '../content/year-4.js';
import y6 from '../content/year-6.js';
import { revisionQuestions } from '../content/revision.js';
import { newAttempt, checkAnswer, retryQuestion, submitAttempt, results, isCorrect, numericValue } from '../src/quiz.js';
import { newGame, gameAction } from '../src/games.js';
import { readProgress, saveProgress, clearProgress } from '../src/progress.js';

test('all units and question data are valid',()=>{
  const ids=new Set();
  for(const [year,units,count] of [[2,y2,10],[4,y4,10],[6,y6,13]]){
    assert.equal(units.length,count);
    units.forEach((u,i)=>{
      assert.equal(u.year,year);assert.equal(u.number,i+1);assert.ok(u.questions.length>=5);
      for(const q of u.questions){
        assert.ok(!ids.has(q.id));ids.add(q.id);
        assert.ok(q.prompt&&q.hint&&q.explanation);
        assert.ok(q.topics.length&&q.topics.every(t=>Number.isInteger(t)&&t>=0&&t<u.topics.length));
        assert.ok(q.type==='number'?Number.isFinite(q.answer):Number.isInteger(q.answer)&&q.answer>=0&&q.answer<q.options.length);
      }
    });
  }
});
test('flagging, unanswered and retry preserve first results',()=>{
  const qs=y2[0].questions, a=newAttempt(qs.slice(0,3));
  a.items[0].answer=qs[0].answer;a.items[0].flagged=true;checkAnswer(a);
  a.index=1;a.items[1].answer=(qs[1].answer+1)%qs[1].options.length;a.items[1].flagged=true;checkAnswer(a);
  retryQuestion(a);a.items[1].answer=qs[1].answer;checkAnswer(a);
  submitAttempt(a);const r=results(a);
  assert.equal(r.correct,1);assert.equal(r.unanswered,1);assert.deepEqual(r.review.map(x=>x.index),[0,1,2]);
});
test('speed formats and revision',()=>{
  const q=y6[6].questions[1];assert.ok(isCorrect(q,'4.0 m/s'));assert.ok(!isCorrect(q,'5 m/s'));
  assert.equal(numericValue('30 seconds','s'),30);
  assert.ok(revisionQuestions(y6).length>=10);
});
test('circuit requires closed path and conducting bridge',()=>{
  const s=newGame('circuit');s.selected='wire';gameAction('circuit',s,'place');s.prediction='no';gameAction('circuit',s,'test');assert.match(s.feedback,/stays off/);
  gameAction('circuit',s,'next');s.prediction='no';gameAction('circuit',s,'test');assert.match(s.feedback,/stays off/);
  gameAction('circuit',s,'next');s.selected='metal';gameAction('circuit',s,'place');s.prediction='yes';gameAction('circuit',s,'test');assert.match(s.feedback,/bulb lights/);
});
test('shadow and speed model',()=>{
  const s=newGame('shadow');gameAction('shadow',s,'near');s.prediction='larger';gameAction('shadow',s,'test');assert.match(s.feedback,/matches/);
  const v=newGame('speed');v.prediction='A';v.value='5.0 m/s';gameAction('speed',v,'test');assert.match(v.feedback,/matches/);
});
test('unavailable storage is safe',()=>{assert.deepEqual(readProgress(null),{});assert.equal(saveProgress(null,{}),false);assert.equal(clearProgress(null),false);});
