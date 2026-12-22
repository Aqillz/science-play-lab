import { icon } from './art.js';
import { numericValue } from './quiz.js';

export const games = {
  circuit: { title: 'Circuit Builder', year: 2, unit: 7, description: 'Build a virtual circuit and test what makes a bulb light.' },
  shadow: { title: 'Shadow Lab', year: 4, unit: 5, description: 'Move an object through a beam and explore its shadow.' },
  speed: { title: 'Speed Track', year: 6, unit: 7, description: 'Compare journeys and calculate speed, distance and time.' }
};
export function newGame(id) {
  return { stage: 0, selected: '', placed: '', closed: false, prediction: '', tested: false, position: 250, value: '', feedback: '', complete: false };
}
const btn = (label, action, value = '', extra = '') => '<button class="btn '+extra+'" data-action="game" data-game-action="'+action+'" data-value="'+value+'"'+(['select','predict'].includes(action)?' aria-pressed="'+(extra==='selected')+'"':'')+'>'+label+'</button>';
const choices = (list, selected, action) => '<div class="game-choices">'+list.map(([v,l]) => btn(l,action,v,selected===v?'selected':'outline')).join('')+'</div>';
function circuitDiagram(s) {
  const on = s.tested && s.closed && ((s.stage === 0 && s.placed === 'wire') || (s.stage === 2 && s.placed === 'metal'));
  const bridge = s.stage===2 ? (s.placed==='metal'?'Metal clip':s.placed==='plastic'?'Plastic ruler':'Material gap') : (s.placed==='wire'?'Wire':s.stage===0 && s.placed?'Wrong part':'Gap');
  return `<svg viewBox="0 0 480 230" role="img" aria-label="Virtual circuit. Bulb ${on?'lit':'off'}, switch ${s.closed?'closed':'open'}, ${bridge}.">
  <g fill="none" stroke="#30665c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
  <path d="M85 110V45h100m65 0h145v65m0 40v45H85v-45"/>
  <path d="M185 45h10m45 0h10M195 45l45 ${s.closed?'0':'-22'}"/>
  <rect x="65" y="110" width="40" height="40" rx="5" fill="#d7e8df"/>
  <path d="M75 130h10m-5-5v10m12-5h7" stroke-width="2"/>
  <circle cx="395" cy="130" r="21" fill="${on?'#ffd178':'#e4eae5'}"/>
  <path d="m382 118 26 24m0-24-26 24" stroke-width="2"/>
  ${s.placed==='wire' || s.placed==='metal' ? '<path d="M205 195h70" stroke="#258464" stroke-width="6"/>' : '<path d="M205 195h70" stroke="#82968c" stroke-dasharray="5 7"/>'}
  </g><g fill="#233332" font-size="14" font-weight="600" text-anchor="middle">
  <text x="218" y="16">Switch</text><text x="85" y="102">Cell</text><text x="395" y="99">Bulb</text><text x="240" y="219">${bridge}</text></g>
  ${on?'<g stroke="#d9901b" stroke-width="3"><path d="M425 130h13m-18-19 9-9m-9 47 9 9"/></g>':''}</svg>`;
}
function shadowDiagram(s) {
  const x = s.position, h = 25 * 390 / (x-50);
  return `<svg viewBox="0 0 480 225" role="img" aria-label="Model: object at position ${x}. Shadow height about ${Math.round(2*h)} model units.">
  <path d="M50 110 440 ${110-h}v${2*h}z" fill="#ffdfa0" opacity=".65"/>
  <g stroke="#d89736" stroke-width="2" stroke-dasharray="5 5"><path d="M50 110 440 ${110-h}M50 110 440 ${110+h}"/></g>
  <path d="M20 98h20l10 12-10 12H20z" fill="#91b6a7" stroke="#30665c" stroke-width="3"/>
  <rect x="${x-5}" y="85" width="10" height="50" rx="2" fill="#30665c"/>
  <path d="M440 26v168" stroke="#30665c" stroke-width="5"/>
  <path d="M440 ${110-h}v${2*h}" stroke="#17665b" stroke-width="9"/>
  <g fill="#233332" font-size="13" text-anchor="middle" font-weight="600"><text x="32" y="82">Torch</text><text x="${x}" y="77">Object</text><text x="437" y="211">Screen</text></g></svg>`;
}
const journeys = [
  { a: [60, 12], b: [60, 15], correct: 'A', type: 'speed', value: 5, unit: 'm/s', work: 'A: 60 ÷ 12 = 5 m/s. B: 60 ÷ 15 = 4 m/s.' },
  { a: [50, 10], b: [70, 10], correct: 'B', type: 'speed', value: 7, unit: 'm/s', work: 'A: 50 ÷ 10 = 5 m/s. B: 70 ÷ 10 = 7 m/s.' },
  { a: [120, 30], b: [90, 30], correct: 'A', type: 'speed', value: 4, unit: 'm/s', work: '120 m ÷ 30 s = 4 m/s.' },
  { a: [120, 20], b: [100, 20], correct: '', type: 'distance', value: 120, unit: 'm', work: 'Distance = 6 m/s × 20 s = 120 m.' },
  { a: [90, 30], b: [80, 20], correct: '', type: 'time', value: 30, unit: 's', work: 'Time = 90 m ÷ 3 m/s = 30 s.' }
];
export function gameView(id,s) {
  let body = '';
  if (s.complete) return '<div class="notice success"><strong>Activity complete</strong><p>You have finished all the challenges.</p></div>'+btn('Play again','reset','','primary');
  if (id==='circuit') {
    body = '<p class="muted">Safe virtual circuit · Challenge '+(s.stage+1)+' of 3</p>'+circuitDiagram(s);
    if (s.stage===0) body += '<h3>Complete the path</h3><p>Choose the missing component, then place it in the gap. Close the switch when ready.</p>'+choices([['wire','Wire'],['cell','Cell'],['bulb','Bulb']],s.selected,'select')+btn('Place component','place','','outline');
    if (s.stage===1) body += '<h3>Find the open gap</h3><p>The bottom wire has a gap. Even with the switch closed, the path is incomplete.</p>';
    if (s.stage===2) body += '<h3>Bridge the gap</h3><p>Choose a material and place it in the circuit.</p>'+choices([['metal','Metal paper clip'],['plastic','Plastic ruler']],s.selected,'select')+btn('Place material','place','','outline');
    body += '<div class="game-row">'+btn(s.closed?'Open switch':'Close switch','toggle','','outline')+'</div><h3>Predict before testing</h3>'+choices([['yes','Bulb lights'],['no','Bulb stays off']],s.prediction,'predict');
  } else if (id==='shadow') {
    body = '<p class="muted">Simplified ray model · Challenge '+(s.stage+1)+' of 3</p>'+shadowDiagram(s)+'<p class="model-state">Torch and screen fixed. Object position '+s.position+' of 480 model units.</p>';
    if (s.stage===0) body += '<h3>Move the object</h3><label for="position">Object position</label><input id="position" type="range" min="170" max="350" step="30" value="'+s.position+'" data-game-input="position">'+ '<div class="game-row">'+btn('Towards torch','near','','outline')+btn('Towards screen','far','','outline')+'</div><h3>Compare with the middle position</h3>'+choices([['larger','Larger shadow'],['smaller','Smaller shadow'],['same','Same size']],s.prediction,'predict');
    if (s.stage===1) body += '<h3>Which position makes the larger shadow?</h3>'+choices([['near','Near the torch'],['far','Near the screen']],s.prediction,'predict');
    if (s.stage===2) body += '<h3>Why does the object form a shadow?</h3>'+choices([['block','It blocks light'],['make','It makes light'],['bend','It makes the screen darker by itself']],s.prediction,'predict');
  } else {
    const j=journeys[s.stage];
    body = '<p class="muted">Journey '+(s.stage+1)+' of '+journeys.length+'</p>'+
      (j.type==='speed' ? '<div class="journey-grid">'+[j.a,j.b].map((a,i)=>'<div class="journey"><strong>Journey '+(i?'B':'A')+'</strong><div class="track"><span style="width:'+(a[0]/140*100)+'%"></span></div><p>'+a[0]+' m in '+a[1]+' s</p></div>').join('')+'</div>' :
      '<p class="model-state">'+(j.type==='distance'?'Speed 6 m/s · Time 20 s':'Distance 90 m · Speed 3 m/s')+'</p>');
    if (j.correct) body += '<h3>Which journey is faster?</h3>'+choices([['A','Journey A'],['B','Journey B'],['same','Same speed']],s.prediction,'predict');
    const value=String(s.value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    body += '<label for="game-value">'+(j.type==='speed'?'Calculate '+(s.stage<2?'the faster speed':'A’s speed'):j.type==='distance'?'Find the distance':'Find the time')+' ('+j.unit+')</label><input id="game-value" type="text" inputmode="decimal" data-game-input="value" value="'+value+'">';
  }
  if (s.tested) body='<fieldset class="game-lock" disabled>'+body+'</fieldset>';
  body += '<div class="game-row">'+(s.tested?btn('Next challenge','next','','primary'):btn('Test prediction','test','','primary'))+btn('Reset','reset','','outline')+'</div>';
  if(s.feedback) body += '<div class="notice" role="status">'+s.feedback+'</div>';
  return body;
}
export function gameAction(id,s,action,value) {
  if(action==='reset') { Object.assign(s,newGame(id)); return; }
  if(s.tested && action!=='next') return;
  if(action==='select') s.selected=value;
  if(action==='place' && s.selected) s.placed=s.selected;
  if(action==='toggle') s.closed=!s.closed;
  if(action==='predict') s.prediction=value;
  if(action==='near' || action==='far') s.position=Math.max(170,Math.min(350,s.position+(action==='near'?-30:30)));
  if(action==='next' && s.tested) {
    const max=id==='speed'?journeys.length:3;
    if(s.stage+1>=max) s.complete=true;
    else { const n=s.stage+1; Object.assign(s,newGame(id),{stage:n,closed:id==='circuit'}); }
    return;
  }
  if(action!=='test') return;
  if(id==='circuit') {
    if(!s.prediction || (s.stage!==1 && !s.placed)) { s.feedback='Place a component where needed and make a prediction first.'; return; }
    const on=s.closed && ((s.stage===0 && s.placed==='wire') || (s.stage===2 && s.placed==='metal'));
    s.feedback=(s.prediction===(on?'yes':'no')?'Your prediction matches. ':'Compare your prediction. ')+(on?'The complete conducting path lets current flow, so the bulb lights.':'The bulb stays off because the switch or gap breaks the conducting path.');
  } else if(id==='shadow') {
    if(!s.prediction) { s.feedback='Choose a prediction first.'; return; }
    const expected=s.stage===0?(s.position<250?'larger':s.position>250?'smaller':'same'):s.stage===1?'near':'block';
    s.feedback=(s.prediction===expected?'Your answer matches. ':'Compare your answer. ')+(s.stage===0?'With torch and screen fixed, the shadow grows as the object moves towards the torch.':s.stage===1?'Near the torch, the object blocks a wider part of the spreading beam on the screen.':'An opaque object blocks light, creating a shadow behind it.');
  } else {
    const j=journeys[s.stage];
    if((j.correct && !s.prediction) || !s.value.trim()) { s.feedback='Choose a prediction where needed and enter a number first.'; return; }
    const right=(!j.correct || s.prediction===j.correct) && numericValue(s.value,j.unit)===j.value;
    s.feedback=(right?'Your answer matches. ':'Check your prediction and calculation. ')+j.work;
  }
  s.tested=true;
}
