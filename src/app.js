import y2 from '../content/year-2.js';
import y4 from '../content/year-4.js';
import y6 from '../content/year-6.js';
import { revisionQuestions } from '../content/revision.js';
import { icon, circuitFigure } from './art.js';
import { newAttempt, setAnswer, checkAnswer, retryQuestion, submitAttempt, results, isAnswered, isCorrect, displayAnswer, questionUnit } from './quiz.js';
import { deviceStorage, readProgress, saveProgress, clearProgress } from './progress.js';
import { games, newGame, gameView, gameAction } from './games.js';

const years = { 2:y2, 4:y4, 6:y6 };
const units = [...y2,...y4,...y6];
const attempts = {}, gameStates = {};
const storage = deviceStorage();
let progress = readProgress(storage), currentRoute = '', dialogAction = null;
const app = document.querySelector('#app'), dialog = document.querySelector('#dialog');
const livePath = document.querySelector('meta[name="science-play-live"]')?.content;
const announce = message => { document.querySelector('#announcer').textContent = message; };
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link = (href,label,cls='btn primary',symbol='') => '<a class="'+cls+'" href="'+esc(href)+'">'+label+(symbol?icon(symbol):'')+'</a>';
const button = (action,label,cls='btn outline',extra='') => '<button type="button" class="'+cls+'" data-action="'+action+'" '+extra+'>'+label+'</button>';
const yearLink = n => '#/year/'+n;
const unitLink = u => '#/unit/'+u.id;
const quizLink = u => '#/quiz/'+u.id;
const gameFor = u => Object.entries(games).find(([,g])=>g.year===u.year && g.unit===u.number);
const crumbs = items => '<nav class="crumbs" aria-label="Breadcrumb">'+items.map(([label,href])=>href?'<a href="'+href+'">'+label+'</a>':'<span aria-current="page">'+label+'</span>').join(icon('chevron',15))+'</nav>';
const yearCrumb = n => [['Home','#/'],['Year '+n,yearLink(n)]];
function shell(body,route) {
  app.innerHTML = '<header class="site-header"><div class="header-inner"><a class="brand" href="#/" aria-label="Science Play Lab home"><span class="brand-mark">'+icon('flask',25)+'</span><span>Science Play Lab</span></a><nav aria-label="Main navigation"><a href="#/" aria-label="Home" class="nav-home '+(route==='/'?'active':'')+'">'+icon('home',19)+'<span>Home</span></a>'+(livePath?'<a class="nav-button" href="'+esc(livePath)+'">Live quizzes</a>':'')+button('help',icon('help',19)+'<span>How to play</span>','nav-button')+'</nav></div></header><main id="main" tabindex="-1">'+body+'</main><footer class="site-footer"><div><span class="footer-brand">'+icon('flask',18)+' Science Play Lab</span><span>Independent practice resource</span></div>'+button('reset-progress','Reset progress on this device','text-button')+'</footer>';
}
function home() {
  return `<section class="home-intro"><div><h1>Primary Science practice</h1><p>Practise Science by year and unit. Flag questions you’re unsure about, then review and try them again.</p></div><figure class="intro-figure">${circuitFigure()}<figcaption>A simple closed circuit</figcaption></figure></section>
  ${livePath?'<section class="feature-banner"><div><h2>Live classroom quizzes</h2><p>Host a timed game, join with a PIN or set homework.</p></div>'+link(livePath,'Open live quizzes','btn primary','arrow')+'</section>':''}
  <section id="years" class="year-section"><div class="section-heading"><h2>Choose a year</h2></div>
  <div class="year-grid">${[2,4,6].map(n=>{const done=years[n].filter(u=>progress[u.id]).length;const count=years[n].reduce((sum,u)=>sum+u.questions.length,0);return `<a class="year-card" href="${yearLink(n)}"><div class="year-card-body"><h3>Year ${n}</h3><p>${years[n].length} units · ${count} questions</p>${done?'<p class="completion">'+done+' units completed</p>':''}<span class="year-card-link">View units ${icon('arrow',18)}</span></div></a>`;}).join('')}</div></section>
  <section class="practice-guide"><h2>How practice works</h2><ol><li><strong>Choose a unit</strong><span>Read the learning goal and start the quiz.</span></li><li><strong>Flag uncertainty</strong><span>Use “I’m not sure” on any question.</span></li><li><strong>Review and retry</strong><span>Read hints and explanations, then try again.</span></li></ol></section>`;
}
function yearPage(n) {
  const featured=Object.entries(games).find(([,g])=>g.year===n);
  return crumbs([['Home','#/'],['Year '+n]])+'<div class="page-heading"><div class="eyebrow small">SCIENCE UNITS</div><h1>Year '+n+'</h1><p>Choose a unit to see its learning goals and practice questions.</p></div>'+
  (featured?'<section class="feature-banner"><span class="feature-icon">'+icon('game',25)+'</span><div><div class="eyebrow small">FEATURED GAME</div><h2>'+featured[1].title+'</h2><p>'+featured[1].description+' · Unit '+featured[1].unit+'</p></div>'+link('#/game/'+featured[0],'Play game','btn primary','arrow')+'</section>':'')+
  (n===6?'<section class="feature-banner revision-banner"><span class="feature-icon">'+icon('book',25)+'</span><div><div class="eyebrow small">MIXED PRACTICE</div><h2>Year 6 Revision Challenge</h2><p>Original practice across multiple units.</p></div>'+link('#/challenge','Start challenge','btn primary','arrow')+'</section>':'')+
  '<div class="section-heading"><h2>All units</h2><span class="muted">'+years[n].length+' units</span></div><div class="unit-grid">'+years[n].map(u=>'<a class="unit-card" href="'+unitLink(u)+'"><span class="unit-number">'+String(u.number).padStart(2,'0')+'</span><div><h3>'+u.title+'</h3><p lang="ms">'+u.malay+'</p><div class="unit-tags">'+(gameFor(u)?'<span>'+icon('game',14)+' Featured game</span>':'')+(progress[u.id]?'<span>'+icon('check',14)+' Completed</span>':'')+'</div></div><span class="unit-chevron">'+icon('chevron')+'</span></a>').join('')+'</div>';
}
function unitPage(u) {
  const game=gameFor(u);
  return crumbs([...yearCrumb(u.year),['Unit '+u.number]])+'<div class="page-heading"><div class="eyebrow small">YEAR '+u.year+' · UNIT '+u.number+'</div><h1>'+u.title+'</h1><p lang="ms" class="translation">'+u.malay+'</p></div><section class="panel"><h2>Learning goal</h2><p>'+u.goal+'</p><h3>Explore these subtopics</h3><ul class="topic-list">'+u.topics.map(t=>'<li>'+t+'</li>').join('')+'</ul><div class="actions">'+link(quizLink(u),'Start practice quiz','btn primary','arrow')+(game?link('#/game/'+game[0],'Play '+game[1].title,'btn outline','game'):'')+'</div><p class="muted">'+u.questions.length+' questions · Flag any question for review</p></section>';
}
function getAttempt(key) {
  if (!attempts[key]) {
    const u=units.find(x=>x.id===key);
    attempts[key]=newAttempt(key==='challenge'?revisionQuestions(y6):u.questions,key==='challenge'?'challenge':'practice');
  }
  return attempts[key];
}
function answerControls(q,value,group='answer') {
  if(q.type==='number') return '<label for="'+group+'-number">Your answer '+(questionUnit(q)?'('+questionUnit(q)+')':'')+'</label><input id="'+group+'-number" class="number-input" data-answer="'+group+'" type="text" inputmode="decimal" autocomplete="off" value="'+esc(value)+'">';
  return '<fieldset class="options"><legend class="sr-only">Choose one answer</legend>'+q.options.map((o,i)=>'<label class="option"><input type="radio" name="'+group+'" data-answer="'+group+'" value="'+i+'" '+(value!==null && Number(value)===i?'checked':'')+'><span>'+esc(o)+'</span></label>').join('')+'</fieldset>';
}
function quizPage(key) {
  const a=getAttempt(key), u=units.find(x=>x.id===key), challenge=key==='challenge';
  const base=challenge?[...yearCrumb(6),['Revision Challenge']]:[...yearCrumb(u.year),['Unit '+u.number,unitLink(u)],['Quiz']];
  if(a.submitted) return reviewPage(key);
  const q=a.questions[a.index], it=a.items[a.index], count=a.items.filter(i=>isAnswered(i.answer)||i.recorded).length;
  return crumbs(base)+'<div class="page-heading compact"><div class="eyebrow small">'+(challenge?'YEAR 6 · ORIGINAL PRACTICE':'PRACTICE QUIZ')+'</div><h1>'+(challenge?'Year 6 Revision Challenge':u.title)+'</h1></div>'+
  '<section class="panel quiz-panel"><div class="quiz-meta"><strong>Question '+(a.index+1)+' of '+a.questions.length+'</strong><span>'+count+' answered</span></div><progress max="'+a.questions.length+'" value="'+count+'" aria-label="Questions answered"></progress><h2 class="question">'+esc(q.prompt)+'</h2>'+
  (it.checked?'<div class="notice '+(isCorrect(q,it.answer)?'success':'try')+'"><strong>'+(isCorrect(q,it.answer)?'Correct':'Try again')+'</strong><p>'+esc(q.explanation)+'</p></div>'+button('retry-question','Try this question again','btn outline'):answerControls(q,it.answer))+
  '<div class="actions quiz-tools">'+button('flag',icon('flag',18)+' '+(it.flagged?'Flagged for review':'I’m not sure'),'btn '+(it.flagged?'selected':'outline'),'aria-pressed="'+it.flagged+'"')+(!challenge?button('hint',icon('bulb',18)+' '+(it.hint?'Hide hint':'Show hint'),'btn outline','aria-expanded="'+it.hint+'"'):'')+'</div>'+
  (!challenge&&it.hint?'<div class="notice"><strong>Hint</strong><p>'+esc(q.hint)+'</p></div>':'')+
  (!challenge&&!it.checked?button('check','Check answer','btn primary'):'')+
  '<div class="quiz-nav">'+button('previous','← Previous','btn outline',a.index===0?'disabled':'')+(a.index<a.questions.length-1?button('next','Next question '+icon('arrow',18),'btn primary'):button('submit','Finish and review '+icon('arrow',18),'btn primary'))+'</div>'+
  '<div class="bottom-actions">'+button('submit','Submit now','text-button')+button('restart','Restart quiz','text-button')+'</div></section>';
}
function reviewPage(key) {
  const a=getAttempt(key), u=units.find(x=>x.id===key), challenge=key==='challenge', r=results(a);
  const base=challenge?[...yearCrumb(6),['Review']]:[...yearCrumb(u.year),['Unit '+u.number,unitLink(u)],['Review']];
  return crumbs(base)+'<div class="page-heading compact"><div class="eyebrow small">FIRST-ATTEMPT RESULTS</div><h1>Review your practice</h1><p>Look back at flagged and incorrect questions, then try them again.</p></div>'+
  '<div class="result-stats"><div><strong>'+r.correct+'/'+a.questions.length+'</strong><span>Correct first time</span></div><div><strong>'+r.unanswered+'</strong><span>Unanswered</span></div><div><strong>'+r.review.length+'</strong><span>To review</span></div></div>'+
  (challenge?'<section class="panel"><h2>Unit breakdown</h2>'+Object.values(y6).filter(unit=>a.questions.some(q=>unit.questions.includes(q))).map(unit=>{const rows=r.rows.filter(row=>unit.questions.includes(row.q));return '<p>Unit '+unit.number+' · '+unit.title+' <strong>'+rows.filter(x=>x.correct).length+'/'+rows.length+'</strong></p>';}).join('')+'<h3>Worked explanations</h3>'+r.rows.map(row=>'<details><summary>'+esc(row.q.prompt)+'</summary><p>'+esc(row.q.explanation)+'</p></details>').join('')+'</section>':'')+
  '<h2 class="review-heading">Questions to revisit</h2>'+(r.review.length?r.review.map(row=>reviewItem(row)).join(''):'<div class="notice success">All correct and no questions flagged.</div>')+
  '<div class="actions">'+button('restart','Try again','btn primary')+link(challenge?yearLink(6):yearLink(u.year),'Back to units','btn outline','back')+'</div>';
}
function reviewItem({q,item,index,correct,answered}) {
  const state=item.retry||{}, revealed=!!state.revealed;
  return '<article class="panel review-item"><div class="eyebrow small">QUESTION '+(index+1)+' · '+(answered?(correct?'CORRECT':'INCORRECT'):'UNANSWERED')+(item.flagged?' · FLAGGED':'')+'</div><h3>'+esc(q.prompt)+'</h3><p>Original answer <strong>'+esc(displayAnswer(q,item.first))+'</strong></p>'+
  '<details><summary>Show hint</summary><p>'+esc(q.hint)+'</p></details><details><summary>Reveal explanation</summary><p>'+esc(q.explanation)+'</p></details>'+
  '<div class="retry-area"><h4>Try this question again</h4>'+answerControls(q,state.answer??null,'review-'+index)+button('review-check','Check retry','btn outline','data-index="'+index+'"')+
  (revealed?'<p class="notice '+(state.correct?'success':'try')+'">'+(state.correct?'Correct on retry.':'Try again after reading the hint.')+'</p>':'')+'</div></article>';
}
function gamePage(id) {
  const g=games[id]; if(!gameStates[id])gameStates[id]=newGame(id);
  const u=years[g.year].find(x=>x.number===g.unit);
  return crumbs([...yearCrumb(g.year),['Unit '+g.unit,unitLink(u)],['Game']])+'<div class="page-heading compact"><div class="eyebrow small">FEATURED GAME · YEAR '+g.year+'</div><h1>'+g.title+'</h1><p>'+g.description+'</p></div><section class="panel game-panel">'+gameView(id,gameStates[id])+'</section><div class="actions">'+link(unitLink(u),'Back to unit','btn outline','back')+'</div>';
}
function render(focus=false) {
  const route=location.hash.slice(1)||'/'; currentRoute=route;
  const parts=route.split('/').filter(Boolean), type=parts[0], id=parts[1];
  let body;
  if(!type) body=home();
  else if(type==='year' && years[id]) body=yearPage(Number(id));
  else if(type==='unit' && units.some(u=>u.id===id)) body=unitPage(units.find(u=>u.id===id));
  else if(type==='quiz' && units.some(u=>u.id===id)) body=quizPage(id);
  else if(type==='challenge') body=quizPage('challenge');
  else if(type==='game' && games[id]) body=gamePage(id);
  else body='<div class="panel"><h1>Page not found</h1>'+link('#/','Back home')+'</div>';
  shell(body,route);
  if(focus) { window.scrollTo(0,0); document.querySelector('#main').focus({preventScroll:true}); }
}
function openDialog(title,body,action=null) {
  dialogAction=action;
  dialog.innerHTML='<h2 id="dialog-title">'+title+'</h2><p>'+body+'</p><div class="actions">'+(action?button('dialog-confirm','Confirm','btn primary'):'')+button('dialog-close',action?'Cancel':'Close','btn outline')+'</div>';
  dialog.showModal();
}
function keyForRoute() { const p=currentRoute.split('/'); return p[1]==='challenge'?'challenge':p[2]; }
function refreshFocus(selector) { render(); const el=document.querySelector(selector); if(el)el.focus({preventScroll:true}); }
document.addEventListener('click',e=>{
  if(e.target.closest('.skip-link')) {e.preventDefault();document.querySelector('#main').focus();return;}
  const el=e.target.closest('[data-action]'); if(!el)return;
  const action=el.dataset.action;
  if(action==='choose-year'){e.preventDefault();document.querySelector('#years').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return;}
  if(action==='help'){openDialog('How to play','Choose a year and unit. Answer a question, or flag it with “I’m not sure”. Finish the quiz to review flagged and incorrect questions. Read a hint and retry.');return;}
  if(action==='dialog-close'){dialog.close();dialogAction=null;return;}
  if(action==='dialog-confirm'){const fn=dialogAction;dialog.close();dialogAction=null;if(fn)fn();return;}
  if(action==='reset-progress'){openDialog('Reset progress on this device?','This clears saved results and current practice sessions on this device.',()=>{progress={};clearProgress(storage);Object.keys(attempts).forEach(k=>delete attempts[k]);Object.keys(gameStates).forEach(k=>delete gameStates[k]);render();announce('Progress cleared.');});return;}
  if(currentRoute.startsWith('/game/')){
    const id=currentRoute.split('/')[2], s=gameStates[id];
    if(action==='game' && s){gameAction(id,s,el.dataset.gameAction,el.dataset.value);refreshFocus('[data-action="game"][data-game-action="'+el.dataset.gameAction+'"]');if(s.feedback)announce(s.feedback);return;}
  }
  if(!currentRoute.startsWith('/quiz/') && currentRoute!=='/challenge')return;
  const key=keyForRoute(), a=getAttempt(key), it=a.items[a.index];
  if(action==='restart'){openDialog('Restart this quiz?','The current attempt will be cleared. Saved completion remains until progress is reset.',()=>{delete attempts[key];render();announce('Quiz restarted.');});return;}
  if(action==='review-check'){const index=Number(el.dataset.index), item=a.items[index]; if(item.retry && isAnswered(item.retry.answer)){item.retry.revealed=true;item.retry.correct=isCorrect(a.questions[index],item.retry.answer);refreshFocus('[data-action="review-check"][data-index="'+index+'"]');announce(item.retry.correct?'Correct on retry.':'Try again.');}return;}
  if(action==='submit'){
    const finish=()=>{submitAttempt(a);const r=results(a);progress[key]={correct:r.correct,total:a.questions.length};saveProgress(storage,progress);render(true);announce('Results ready. '+r.correct+' correct first time.');};
    if(a.items.some(i=>!isAnswered(i.answer)&&!i.recorded))openDialog('Finish with unanswered questions?','Unanswered questions will appear in your review.',finish);else finish();return;
  }
  if(action==='flag')it.flagged=!it.flagged;
  else if(action==='hint')it.hint=!it.hint;
  else if(action==='next')a.index=Math.min(a.index+1,a.questions.length-1);
  else if(action==='previous')a.index=Math.max(a.index-1,0);
  else if(action==='check'){const correct=checkAnswer(a);if(correct===null){announce('Choose an answer first.');return;}announce(correct?'Correct.':'Try again.');}
  else if(action==='retry-question')retryQuestion(a);
  else return;
  render(); const focus=document.querySelector('[data-action="'+action+'"]')||document.querySelector('.question'); if(focus){if(!focus.matches('button'))focus.setAttribute('tabindex','-1');focus.focus({preventScroll:true});}
});
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.dataset.answer){const group=el.dataset.answer; if(group==='answer')setAnswer(getAttempt(keyForRoute()),el.value);else if(group.startsWith('review-')){const a=getAttempt(keyForRoute()), item=a.items[Number(group.slice(7))];item.retry={answer:el.value,revealed:false};}}
  if(el.dataset.gameInput){const s=gameStates[currentRoute.split('/')[2]];if(s)s[el.dataset.gameInput]=el.dataset.gameInput==='position'?Number(el.value):el.value;}
});
document.addEventListener('change',e=>{if(e.target.dataset.gameInput==='position'){const value=e.target.value;render();const slider=document.querySelector('#position');if(slider){slider.value=value;slider.focus();}}});
window.addEventListener('hashchange',()=>render(true));
render();
