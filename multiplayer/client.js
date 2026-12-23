const main = document.querySelector('#main');
const notice = document.querySelector('#notice');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const storeGet = (store, key) => { try { return store.getItem(key) || ''; } catch { return ''; } };
const storeSet = (store, key, value) => { try { store.setItem(key, value); } catch {} };
const storeRemove = (store, key) => { try { store.removeItem(key); } catch {} };
const avatars = { Fox:'🦊', Owl:'🦉', Panda:'🐼', Otter:'🦦', Tiger:'🐯', Koala:'🐨', Whale:'🐳', Rabbit:'🐰' };
const powerNames = { double:'2× points', fifty:'50/50', freeze:'Time freeze', shield:'Streak saver' };
const reactions = ['🔥','😱','🎉','👏','💡'];
let creatorSecret = storeGet(localStorage, 'science-creator');
let config = { aiEnabled:false, accessRequired:false, localPdf:false }, quizzes = [], homework = [];
let draft = null, editingId = '', notes = '', room = null, roomSecret = '', roomPin = '';
let socket = null, reconnect = null, reconnectDelay = 800, routeVersion = 0, offset = 0;
let hwView = null, hwSecret = '', hwCode = '', hwInfo = null, refreshing = false;
let sound = false, audio = null, lastSoundKey = '', lastTick = -1, musicNote = 0, lastMusic = 0;
let noticeTimer, busy = false;

function message(text) {
  notice.textContent = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, 4200);
}
async function api(path, method = 'GET', data, secret = '') {
  const headers = {};
  if (secret) headers.Authorization = 'Bearer ' + secret;
  if (data !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || 'Request failed (' + response.status + ').');
    error.status = response.status; throw error;
  }
  return result;
}
function button(action, text, extra = '', secondary = false) {
  return '<button type="button" data-action="' + action + '" ' + extra + (secondary ? ' class="secondary"' : '') + '>' + text + '</button>';
}
function avatar(name) { return '<span class="avatar" aria-hidden="true">' + (avatars[name] || '●') + '</span>'; }
function field(label, id, value = '', attrs = '') {
  return '<label for="' + id + '">' + label + '</label><input id="' + id + '" name="' + id + '" value="' + esc(value) + '" ' + attrs + '>';
}
function options(list, selected) {
  return list.map(q => '<option value="' + esc(q.id) + '"' + (q.id === selected ? ' selected' : '') + '>' + esc(q.title) + '</option>').join('');
}
function currentRoute() {
  if (location.pathname.startsWith('/homework/')) return 'homework/' + location.pathname.split('/')[2];
  return location.hash.slice(1) || 'home';
}
function go(route) {
  if (currentRoute() === route) { routePage().catch(fail); return; }
  location.hash = route;
}
function fail(error) { message(error.message || 'Something went wrong.'); }
function freshQuestion() { return { prompt:'', options:['','','',''], answer:0, explanation:'', timeLimit:20, points:1000 }; }
function freshDraft() { return { title:'', questions:[freshQuestion(), freshQuestion()] }; }
function closeSocket() {
  clearTimeout(reconnect); reconnect = null;
  if (socket) { const old = socket; socket = null; old.onclose = null; old.close(); }
}
function saveRoom(pin, secret) { storeSet(sessionStorage, 'science-room:' + pin, secret); }
function applyRoom(next) {
  if (!next || next.pin !== roomPin || (room && next.revision < room.revision)) return;
  const previous = room;
  room = next; offset = next.serverNow - Date.now();
  const key = next.phase + ':' + next.index;
  if (key !== lastSoundKey) {
    lastSoundKey = key; lastTick = -1;
    if (sound && previous) chime(next.phase === 'LEADERBOARD' || next.phase === 'PODIUM' ? 660 : 440);
  }
  if (currentRoute() === 'room/' + roomPin) renderRoom();
}
function connect() {
  if (!roomSecret || currentRoute() !== 'room/' + roomPin) return;
  closeSocket();
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/live');
  socket = ws;
  ws.onopen = () => { reconnectDelay = 800; ws.send(JSON.stringify({ pin:roomPin, secret:roomSecret })); };
  ws.onmessage = event => {
    try {
      const data = JSON.parse(event.data);
      if (data.type === 'state') applyRoom(data.state);
      if (data.type === 'reaction') message(data.name + ' ' + data.emoji);
    } catch {}
  };
  ws.onclose = event => {
    if (socket !== ws || currentRoute() !== 'room/' + roomPin) return;
    socket = null;
    if (event.code === 1008) { message('Room access has expired. Join again.'); return; }
    reconnect = setTimeout(connect, reconnectDelay);
    reconnectDelay = Math.min(15000, reconnectDelay * 2);
  };
}
async function loadLists() {
  let data;
  try { data = await api('/api/quizzes', 'GET', undefined, creatorSecret); }
  catch (error) {
    if (error.status !== 401 || !creatorSecret) throw error;
    creatorSecret = ''; storeRemove(localStorage,'science-creator'); draft = null; editingId = '';
    message('The saved creator key is no longer recognised by this server.');
    data = await api('/api/quizzes');
  }
  quizzes = data.quizzes;
  if (creatorSecret) {
    const h = await api('/api/creator/homework', 'GET', undefined, creatorSecret);
    homework = h.homework;
  } else homework = [];
}
function homePage() {
  const rooms = [];
  try {
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (/^science-room:\d{6}$/.test(key)) rooms.push(key.slice(-6));
    }
  } catch {}
  main.innerHTML = '<h1>Live Science quizzes</h1><p>Join a class game, host a timed quiz or set homework for later.</p>' +
    '<div class="grid"><section class="card"><h2>Join a game</h2><p>Enter the six-digit PIN from your host.</p><a class="button" href="#join">Join</a></section>' +
    '<section class="card"><h2>Host a game</h2><p>Choose a Science quiz and open a lobby.</p><a class="button" href="#host">Host</a></section>' +
    '<section class="card"><h2>Create a quiz</h2><p>Write questions, review generated drafts or publish homework.</p><a class="button secondary" href="#creator">Creator tools</a></section></div>' +
    (rooms.length ? '<section class="panel"><h2>Rooms on this tab</h2><div class="actions">' + rooms.map(pin => '<a class="button secondary" href="#room/' + pin + '">' + pin + '</a>').join('') + '</div></section>' : '');
}
function joinPage() {
  const pin = new URLSearchParams(location.search).get('pin') || '';
  main.innerHTML = '<h1>Join a game</h1><p>No account is needed. Choose a nickname your host will recognise.</p>' +
    '<form id="join-form" class="panel">' + field('Game PIN','pin',pin,'inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="off"') +
    field('Nickname','name','','maxlength="24" minlength="2" required autocomplete="nickname"') +
    '<label for="avatar">Avatar</label><select id="avatar" name="avatar">' + Object.entries(avatars).map(([n,e]) => '<option value="' + n + '">' + e + ' ' + n + '</option>').join('') +
    '</select><div class="actions"><button>Join lobby</button></div></form>';
}
function hostPage() {
  if (config.accessRequired && !creatorSecret) {
    main.innerHTML = '<h1>Host a game</h1><p>Create or restore a teacher workspace to host on this server.</p><a class="button" href="#creator">Open creator tools</a>';
    return;
  }
  main.innerHTML = '<h1>Host a game</h1><p>Choose a quiz and a game mode. You can share the PIN after opening the lobby.</p>' +
    '<form id="host-form" class="panel"><label for="quizId">Quiz</label><select id="quizId" name="quizId" required>' + options(quizzes) +
    '</select><label for="mode">Mode</label><select id="mode" name="mode"><option value="classic">Individual</option><option value="team">Two teams</option></select>' +
    '<div class="actions"><button>Open lobby</button><a href="#creator">Create a quiz</a></div></form>';
}
function creatorPage() {
  if (!creatorSecret) {
    main.innerHTML = '<h1>Creator tools</h1><p>Create a private creator key for this browser to save quizzes and manage homework.</p>' +
      '<form id="register-form" class="panel">' + (config.accessRequired ? field('Creator access key','accessKey','','type="password" required autocomplete="off"') : '') +
      '<p class="muted">Keep this browser’s creator key private. Clearing browser storage removes access to your saved work.</p>' +
      '<button>Create creator workspace</button></form>' +
      '<form id="restore-form" class="panel"><h2>Restore a workspace</h2>' + field('Private creator key','restoreKey','','type="password" required autocomplete="off"') + '<button>Restore workspace</button></form>';
    return;
  }
  if (!draft) draft = freshDraft();
  const own = quizzes.filter(q => !q.public);
  main.innerHTML = '<h1>Creator tools</h1><p>Write and review questions before saving. A saved quiz can be hosted or assigned.</p>' +
    '<section class="panel"><div class="row"><h2>Saved quizzes</h2>' + button('new-draft','New draft','',true) + '</div>' +
    (own.length ? '<ul class="clean">' + own.map(q => '<li class="row"><span>' + esc(q.title) + '</span>' + button('edit-quiz','Edit','data-id="' + esc(q.id) + '"',true) + '</li>').join('') + '</ul>' : '<p class="muted">No custom quizzes saved yet.</p>') +
    '<p class="muted">Keep a private copy of your creator key to restore this workspace on another device.</p>' +
    '<div class="actions">' + button('copy-creator','Copy private creator key','',true) + button('forget-creator','Forget creator on this device','',true) + '</div></section>' +
    '<section class="panel"><h2>Question generator</h2><p>' + (config.aiEnabled ? 'Enter a topic or notes. Generating sends the text to OpenAI for a draft you can edit.' : 'AI generation is disabled until the server has an API key and creator access key.') +
    '</p><label for="notes">Topic or notes</label><textarea id="notes" maxlength="12000">' + esc(notes) +
    '</textarea><label for="pdf">Or import text from a PDF</label><input id="pdf" type="file" accept="application/pdf,.pdf">' +
    '<div class="actions">' + button('import-pdf','Read PDF','',true) + button('generate','Generate draft',config.aiEnabled ? '' : 'disabled') + '</div></section>' +
    '<section class="panel"><h2>' + (editingId ? 'Edit quiz' : 'Quiz draft') + '</h2>' +
    field('Quiz title','draft-title',draft.title,'maxlength="100" data-field="title"') +
    draft.questions.map((q,i) => '<article class="card"><div class="row"><h3>Question ' + (i + 1) + '</h3>' +
      button('remove-question','Remove','data-q="' + i + '"' + (draft.questions.length <= 2 ? ' disabled' : ''),true) + '</div>' +
      '<label for="prompt-' + i + '">Prompt</label><textarea id="prompt-' + i + '" data-field="prompt" data-q="' + i + '" maxlength="500">' + esc(q.prompt) + '</textarea>' +
      q.options.map((o,j) => '<div class="row"><label for="opt-' + i + '-' + j + '">Choice ' + (j + 1) + '</label>' +
        button('remove-option','Remove','data-q="' + i + '" data-o="' + j + '"' + (q.options.length <= 3 ? ' disabled' : ''),true) +
        '</div><input id="opt-' + i + '-' + j + '" data-field="option" data-q="' + i + '" data-o="' + j + '" maxlength="200" value="' + esc(o) + '">').join('') +
      '<div class="actions">' + button('add-option','Add choice','data-q="' + i + '"' + (q.options.length >= 6 ? ' disabled' : ''),true) + '</div>' +
      '<label for="answer-' + i + '">Correct choice</label><select id="answer-' + i + '" data-field="answer" data-q="' + i + '">' +
      q.options.map((_,j) => '<option value="' + j + '"' + (q.answer === j ? ' selected' : '') + '>Choice ' + (j + 1) + '</option>').join('') + '</select>' +
      '<div class="grid"><div><label for="time-' + i + '">Seconds</label><input id="time-' + i + '" type="number" min="5" max="120" data-field="timeLimit" data-q="' + i + '" value="' + q.timeLimit + '"></div>' +
      '<div><label for="points-' + i + '">Points</label><input id="points-' + i + '" type="number" min="100" max="5000" data-field="points" data-q="' + i + '" value="' + q.points + '"></div></div>' +
      '<label for="explanation-' + i + '">Explanation</label><textarea id="explanation-' + i + '" data-field="explanation" data-q="' + i + '" maxlength="700">' + esc(q.explanation) + '</textarea></article>').join('') +
    '<div class="actions">' + button('add-question','Add question',draft.questions.length >= 30 ? 'disabled' : '',true) +
    button('save-quiz','Save quiz') + '</div></section>' + assignmentPanel();
}
function assignmentPanel() {
  return '<section class="panel"><h2>Homework</h2><p>Create a link with a deadline. Students work through questions at their own pace.</p>' +
    '<form id="homework-form"><label for="hw-quiz">Quiz</label><select id="hw-quiz" name="quizId">' + options(quizzes) +
    '</select><label for="deadline">Deadline in your local time</label><input id="deadline" name="deadline" type="datetime-local" required>' +
    '<div class="actions"><button>Publish homework</button></div></form>' +
    (homework.length ? '<h3>Published homework</h3><ul class="clean">' + homework.map(h => '<li><strong>' + esc(h.title) + '</strong><p class="muted">Due ' + esc(new Date(h.deadline).toLocaleString()) +
      '</p><div class="actions"><a href="/homework/' + esc(h.code) + '">Student link</a>' +
      button('copy-homework','Copy link','data-id="' + esc(h.code) + '"',true) +
      button('hw-csv','CSV','data-id="' + esc(h.code) + '"',true) + button('hw-pdf','PDF','data-id="' + esc(h.code) + '"',true) + '</div></li>').join('') + '</ul>' : '') + '</section>';
}
function boardList(players, limit = 100) {
  return '<ol class="clean">' + players.slice(0, limit).map((p,i) => '<li class="row"><span>' + (i + 1) + '. ' + avatar(p.avatar) + ' ' + esc(p.name) +
    (p.team ? ' <span class="pill">Team ' + esc(p.team) + '</span>' : '') + '</span><strong>' + p.score + '</strong></li>').join('') + '</ol>';
}
function teamScores(state) {
  return state.teams.length ? '<div class="actions">' + state.teams.map(t => '<span class="pill">Team ' + esc(t.team) + ' · ' + t.score + '</span>').join('') + '</div>' : '';
}
function reactionButtons() {
  return '<div class="actions" aria-label="Send a reaction">' + reactions.map(e => button('react',e,'data-emoji="' + e + '"',true)).join('') + '</div>';
}
function clockMarkup(end) {
  return '<div class="row"><strong data-clock="' + end + '"></strong><span class="muted">Time left</span></div><div class="timer"><span data-bar="' + end + '"></span></div>';
}
function choices(question, actionName, removed = [], correct = -1) {
  return '<div class="options">' + question.options.map((o,i) => removed.includes(i) ? '' :
    '<button type="button" data-action="' + actionName + '" data-option="' + i + '"' + (i === correct ? ' class="correct"' : '') + '>' + String.fromCharCode(65 + i) + '. ' + esc(o) + '</button>').join('') + '</div>';
}
function soundButton() { return button('sound',sound ? 'Sound on' : 'Sound off','',true); }
function renderRoom() {
  if (!room) return;
  const s = room, me = s.me;
  let content = '';
  const heading = '<div class="row"><div><span class="pill">' + (s.host ? 'Host' : 'Player') + '</span> <span class="pill">' + esc(s.mode === 'team' ? 'Team mode' : 'Individual') +
    '</span></div>' + soundButton() + '</div><h1>' + esc(s.title) + '</h1>';
  if (s.phase === 'LOBBY') {
    content = '<section class="panel"><h2>Lobby</h2><p>Game PIN</p><div class="pin">' + s.pin + '</div>' +
      (s.host ? '<div class="actions">' + button('copy-pin','Copy join link','',true) + '</div><p class="muted">Share the PIN or join link with your players.</p>' : '<p>Wait for the host to start.</p>') +
      '<h3>Players · ' + s.players.length + '</h3><ul class="clean">' + s.players.map(p => '<li>' + avatar(p.avatar) + ' ' + esc(p.name) +
        (p.team ? ' <span class="pill">Team ' + esc(p.team) + '</span>' : '') + (p.connected ? '' : ' <span class="muted">Connecting</span>') + '</li>').join('') + '</ul>' +
      (s.host ? '<div class="actions">' + button('start','Start game',s.players.length ? '' : 'disabled') + '</div>' : reactionButtons()) + '</section>';
  } else if (s.phase === 'QUESTION_ACTIVE') {
    const q = s.question, end = s.host ? s.endsAt : q.endsAt;
    content = '<section class="panel"><p class="muted">Question ' + (s.index + 1) + ' of ' + s.total + '</p>' + clockMarkup(end) +
      '<h2>' + esc(q.prompt) + '</h2>' +
      (s.host ? '<ul class="clean">' + q.options.map((o,i) => '<li>' + String.fromCharCode(65+i) + '. ' + esc(o) + '</li>').join('') +
        '</ul><p><strong>' + s.answered + ' / ' + s.players.length + '</strong> answers received</p>' :
        me.answered ? '<p class="pill">Answer submitted</p><p>Wait for the results.</p>' :
        '<div class="actions">' + me.inventory.map(p => button('power',esc(powerNames[p]),'data-kind="' + p + '"' + (me.power ? ' disabled' : ''),true)).join('') +
        (me.power ? '<span class="pill">' + esc(powerNames[me.power]) + ' active</span>' : '') + '</div>' +
        choices(q,'answer',me.removed || [])) + '</section>';
  } else if (s.phase === 'LEADERBOARD') {
    content = '<section class="panel"><p class="muted">Question ' + (s.index + 1) + ' of ' + s.total + '</p><h2>Answer review</h2><p>' + esc(s.reveal.prompt) +
      '</p><p><strong>Correct answer</strong> ' + esc(s.reveal.options[s.reveal.answer]) + '</p><p>' + esc(s.reveal.explanation) + '</p>' +
      (me?.result ? '<p class="pill">' + (me.result.correct ? 'Correct' : 'Missed') + ' · ' + me.result.points + ' points</p>' : '') + '</section>' +
      '<section class="panel"><h2>Leaderboard</h2>' + teamScores(s) + boardList(s.players,5) +
      (s.host ? '<div class="actions">' + button('next',s.index + 1 === s.total ? 'Show podium' : 'Next question') +
        (s.index + 1 === s.total ? button('redemption','Start redemption','',true) : '') + '</div>' : reactionButtons()) + '</section>';
  } else if (s.phase === 'REDEMPTION') {
    content = '<section class="panel"><h2>Redemption</h2>' + clockMarkup(s.endsAt);
    if (s.host) content += '<p>Players can retry one missed question.</p>' + button('finish','Show podium');
    else if (me.redemption?.done) content += '<p>' + (me.redemption.correct ? 'Correct' : 'Missed') + ' · ' + me.redemption.points + ' points</p>';
    else if (me.redemption?.question) content += '<h3>' + esc(me.redemption.question.prompt) + '</h3>' + clockMarkup(me.redemption.endsAt) + choices(me.redemption.question,'redeem-answer');
    else if (me.redemption) content += '<p>Your redemption window has closed.</p>';
    else content += me.missed.length ? '<p>Choose one missed question.</p><ul class="clean">' + me.missed.map(q => '<li class="row"><span>' + esc(q.prompt) +
      '</span>' + button('redeem','Retry','data-index="' + q.index + '"',true) + '</li>').join('') + '</ul>' : '<p>No missed questions to retry.</p>';
    content += '</section>';
  } else if (s.phase === 'PODIUM') {
    const top = s.players.slice(0,3);
    content = '<section class="panel"><h2>Podium</h2><div class="podium">' +
      [1,0,2].map(i => top[i] ? '<div class="place ' + ['first','second','third'][i] + '"><strong>' + (i+1) + '</strong><p>' + avatar(top[i].avatar) +
        ' ' + esc(top[i].name) + '</p><strong>' + top[i].score + '</strong></div>' : '<div></div>').join('') + '</div>' +
      teamScores(s) + '<h3>All players</h3>' + boardList(s.players) + (s.host ? reportButtons() : reactionButtons()) + '</section>';
  }
  main.innerHTML = heading + content + '<div class="actions"><a href="/play/">Live quiz home</a></div>';
  updateClocks();
}
function reportButtons() {
  return '<div class="actions">' + button('game-csv','Download CSV','',true) + button('game-pdf','Download PDF','',true) + '</div>';
}
function renderHomework() {
  if (!hwView) {
    main.innerHTML = '<h1>' + esc(hwInfo?.title || 'Homework') + '</h1><p>' + (hwInfo ? 'Due ' + esc(new Date(hwInfo.deadline).toLocaleString()) : '') + '</p>' +
      (hwInfo?.closed ? '<p>This assignment has closed.</p>' : '<form id="hw-start" class="panel">' + field('Nickname','hw-name','','minlength="2" maxlength="24" required') + '<button>Start homework</button></form>');
    return;
  }
  main.innerHTML = '<h1>' + esc(hwView.title) + '</h1><section class="panel">' +
    (hwView.done ? '<h2>Homework complete</h2><p>' + hwView.correct + ' correct · ' + hwView.score + ' points</p>' :
      '<p class="muted">Question ' + (hwView.index + 1) + ' of ' + hwView.total + '</p>' + clockMarkup(hwView.question.endsAt) +
      '<h2>' + esc(hwView.question.prompt) + '</h2>' + choices(hwView.question,'hw-answer')) + '</section>';
  updateClocks();
}
function updateClocks() {
  const t = Date.now() + offset;
  document.querySelectorAll('[data-clock]').forEach(el => {
    const left = Math.max(0, Math.ceil((Number(el.dataset.clock) - t) / 1000));
    el.textContent = left + 's';
    if (sound && room?.phase === 'QUESTION_ACTIVE' && left > 0 && left <= 5 && left !== lastTick) { lastTick = left; chime(350); }
  });
  document.querySelectorAll('[data-bar]').forEach(el => {
    const end = Number(el.dataset.bar);
    const start = room?.question?.startedAt || (hwView?.question ? end - 20000 : end - 45000);
    const fraction = Math.max(0, Math.min(1, (end - t) / Math.max(1, end - start)));
    el.style.width = (fraction * 100) + '%';
  });
  if (hwView?.question && currentRoute().startsWith('homework/') && t >= hwView.question.endsAt && !refreshing) {
    refreshing = true;
    api('/api/homework/' + hwCode + '/attempt','GET',undefined,hwSecret).then(r => {
      hwView = r.view; offset = hwView.serverNow - Date.now(); renderHomework();
    }).catch(fail).finally(() => { refreshing = false; });
  }
}
function chime(frequency) {
  if (!sound || !audio) return;
  try {
    const oscillator = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
    oscillator.type = 'sine'; oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(.0001,t); gain.gain.exponentialRampToValueAtTime(.025,t+.025);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.18);
    oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(t); oscillator.stop(t+.2);
  } catch {}
}
function music() {
  if (sound && room?.phase === 'LOBBY' && !document.hidden && Date.now() - lastMusic > 2000) {
    chime([262,330,392,330][musicNote++ % 4]); lastMusic = Date.now();
  }
}
async function roomAction(type, extra = {}) {
  if (busy) return;
  busy = true;
  try {
    const r = await api('/api/games/' + roomPin + '/actions','POST',{ type, index:room?.index, ...extra },roomSecret);
    applyRoom(r.state);
  } finally { busy = false; }
}
async function download(path, secret, name) {
  const response = await fetch(path, { headers:{ Authorization:'Bearer ' + secret } });
  if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error || 'Download failed.'); }
  const url = URL.createObjectURL(await response.blob()), a = document.createElement('a');
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url),1000);
}
async function copy(text) {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); message('Link copied.'); return; } catch {}
  }
  const input = document.createElement('input'); input.value = text; input.readOnly = true;
  const container = document.createElement('div'); container.className = 'panel';
  container.append('Copy this link',input); main.prepend(container); input.focus(); input.select();
}
async function routePage() {
  const version = ++routeVersion, route = currentRoute();
  closeSocket();
  if (route.startsWith('room/')) {
    const pin = route.split('/')[1], secret = storeGet(sessionStorage,'science-room:' + pin);
    if (!/^\d{6}$/.test(pin) || !secret) { room = null; main.innerHTML = '<h1>Room access unavailable</h1><p>Join the game again using its PIN.</p><a class="button" href="#join">Join</a>'; return; }
    if (roomPin !== pin) room = null;
    roomPin = pin; roomSecret = secret;
    const result = await api('/api/games/' + pin,'GET',undefined,secret);
    if (version !== routeVersion) return;
    applyRoom(result.state); connect(); return;
  }
  room = null; roomSecret = ''; roomPin = ''; lastSoundKey = '';
  if (route.startsWith('homework/')) {
    hwCode = route.split('/')[1]; hwSecret = storeGet(sessionStorage,'science-hw:' + hwCode); hwView = null; hwInfo = null;
    hwInfo = await api('/api/homework/' + hwCode);
    if (version !== routeVersion) return;
    if (hwSecret) {
      hwView = (await api('/api/homework/' + hwCode + '/attempt','GET',undefined,hwSecret)).view;
      offset = hwView.serverNow - Date.now();
    }
    renderHomework(); return;
  }
  if (route === 'host' || route === 'creator') {
    await loadLists();
    if (version !== routeVersion) return;
  }
  if (route === 'join') joinPage();
  else if (route === 'host') hostPage();
  else if (route === 'creator') creatorPage();
  else homePage();
}
document.addEventListener('input', event => {
  const el = event.target;
  if (el.id === 'notes') { notes = el.value; return; }
  if (!draft || !el.dataset.field) return;
  const f = el.dataset.field, i = Number(el.dataset.q), j = Number(el.dataset.o);
  if (f === 'title') draft.title = el.value;
  else if (f === 'option') draft.questions[i].options[j] = el.value;
  else if (['answer','timeLimit','points'].includes(f)) draft.questions[i][f] = Number(el.value);
  else draft.questions[i][f] = el.value;
});
document.addEventListener('change', event => {
  if (event.target.dataset.field === 'answer' && draft) draft.questions[Number(event.target.dataset.q)].answer = Number(event.target.value);
});
document.addEventListener('submit', async event => {
  const form = event.target;
  if (!['join-form','host-form','register-form','restore-form','homework-form','hw-start'].includes(form.id)) return;
  event.preventDefault();
  const submit = form.querySelector('button'); if (submit.disabled) return;
  submit.disabled = true;
  const data = Object.fromEntries(new FormData(form));
  try {
    if (form.id === 'join-form') {
      const r = await api('/api/games/' + encodeURIComponent(data.pin) + '/join','POST',{ name:data.name, avatar:data.avatar });
      saveRoom(r.pin,r.secret); go('room/' + r.pin);
    } else if (form.id === 'host-form') {
      const r = await api('/api/games','POST',data,creatorSecret);
      saveRoom(r.pin,r.secret); go('room/' + r.pin);
    } else if (form.id === 'register-form') {
      const response = await fetch('/api/creator',{ method:'POST', headers:{ 'Content-Type':'application/json', 'X-Creator-Key':data.accessKey || '' }, body:'{}' });
      const r = await response.json(); if (!response.ok) throw new Error(r.error);
      creatorSecret = r.secret; storeSet(localStorage,'science-creator',creatorSecret);
      await loadLists(); creatorPage(); message('Creator workspace ready.');
    } else if (form.id === 'restore-form') {
      await api('/api/quizzes','GET',undefined,data.restoreKey);
      creatorSecret = data.restoreKey; storeSet(localStorage,'science-creator',creatorSecret);
      await loadLists(); creatorPage(); message('Creator workspace restored.');
    } else if (form.id === 'homework-form') {
      const deadline = new Date(data.deadline).getTime();
      const r = await api('/api/homework','POST',{ quizId:data.quizId, deadline },creatorSecret);
      await loadLists(); creatorPage(); message('Homework published.');
      await copy(location.origin + '/homework/' + r.code);
    } else if (form.id === 'hw-start') {
      const r = await api('/api/homework/' + hwCode + '/start','POST',{ name:data['hw-name'] });
      hwSecret = r.secret; storeSet(sessionStorage,'science-hw:' + hwCode,hwSecret);
      hwView = r.view; offset = hwView.serverNow - Date.now(); renderHomework();
    }
  } catch (e) { fail(e); } finally { submit.disabled = false; }
});
document.addEventListener('click', async event => {
  const el = event.target.closest('[data-action]'); if (!el || el.disabled) return;
  const a = el.dataset.action, i = Number(el.dataset.q), j = Number(el.dataset.o);
  try {
    if (['start','next','redemption','finish'].includes(a)) await roomAction(a);
    else if (a === 'answer') await roomAction('answer',{ option:Number(el.dataset.option) });
    else if (a === 'power') await roomAction('power',{ kind:el.dataset.kind });
    else if (a === 'react') await roomAction('react',{ emoji:el.dataset.emoji });
    else if (a === 'redeem') await roomAction('redeem',{ index:Number(el.dataset.index) });
    else if (a === 'redeem-answer') await roomAction('redeem-answer',{ option:Number(el.dataset.option) });
    else if (a === 'copy-pin') await copy(location.origin + '/play/?pin=' + roomPin + '#join');
    else if (a === 'sound') {
      sound = !sound;
      if (sound) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) { sound = false; throw new Error('Audio is unavailable in this browser.'); }
        audio ||= new Audio(); await audio.resume(); chime(440);
      }
      renderRoom();
    } else if (a === 'game-csv' || a === 'game-pdf') {
      const format = a.slice(5);
      await download('/api/games/' + roomPin + '/report?format=' + format,roomSecret,'science-report.' + format);
    } else if (a === 'hw-csv' || a === 'hw-pdf') {
      const format = a.slice(3);
      await download('/api/homework/' + el.dataset.id + '/report?format=' + format,creatorSecret,'homework-report.' + format);
    } else if (a === 'copy-homework') await copy(location.origin + '/homework/' + el.dataset.id);
    else if (a === 'copy-creator') {
      if (confirm('Copy your private creator key to the clipboard? Anyone with it can access your workspace.')) await copy(creatorSecret);
    } else if (a === 'forget-creator') {
      if (!confirm('Forget the creator key on this device? You will lose access here to saved quizzes.')) return;
      creatorSecret = ''; storeRemove(localStorage,'science-creator'); draft = null; editingId = ''; creatorPage();
    } else if (a === 'new-draft') { draft = freshDraft(); editingId = ''; creatorPage(); }
    else if (a === 'edit-quiz') {
      const r = await api('/api/quizzes/' + el.dataset.id,'GET',undefined,creatorSecret);
      draft = r.quiz; editingId = r.quiz.id; creatorPage(); main.querySelector('#draft-title')?.focus();
    } else if (a === 'add-question') { draft.questions.push(freshQuestion()); creatorPage(); }
    else if (a === 'remove-question') { if (draft.questions.length > 2) draft.questions.splice(i,1); creatorPage(); }
    else if (a === 'add-option') { if (draft.questions[i].options.length < 6) draft.questions[i].options.push(''); creatorPage(); }
    else if (a === 'remove-option') {
      const q = draft.questions[i]; if (q.options.length <= 3) return;
      q.options.splice(j,1); if (q.answer === j) q.answer = 0; else if (q.answer > j) q.answer--;
      creatorPage();
    } else if (a === 'save-quiz') {
      const r = await api('/api/quizzes' + (editingId ? '/' + editingId : ''),editingId ? 'PUT' : 'POST',draft,creatorSecret);
      editingId = r.id; await loadLists(); creatorPage(); message('Quiz saved.');
    } else if (a === 'generate') {
      el.disabled = true;
      try {
        const r = await api('/api/creator/generate','POST',{ notes },creatorSecret);
        draft = r.quiz; editingId = ''; creatorPage(); message('Draft generated. Review every question before saving.');
      } finally { el.disabled = false; }
    } else if (a === 'import-pdf') {
      const file = document.querySelector('#pdf').files[0];
      if (!file || file.size > 5 * 1024 * 1024) throw new Error('Choose a PDF of at most 5 MB.');
      el.disabled = true;
      try {
        if (config.localPdf) {
          const { readPdf } = await import('/play/pdf-import.js');
          notes = await readPdf(file); creatorPage(); message('PDF text imported into notes.');
          return;
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        let binary = ''; for (let k = 0; k < bytes.length; k += 8192) binary += String.fromCharCode(...bytes.subarray(k,k+8192));
        const r = await api('/api/creator/import-pdf','POST',{ base64:btoa(binary) },creatorSecret);
        notes = r.text; creatorPage(); message('PDF text imported into notes.');
      } finally { el.disabled = false; }
    } else if (a === 'hw-answer' && !busy) {
      busy = true;
      try {
        const r = await api('/api/homework/' + hwCode + '/answer','POST',{ index:hwView.index, option:Number(el.dataset.option) },hwSecret);
        hwView = r.view; offset = hwView.serverNow - Date.now(); renderHomework();
      } finally { busy = false; }
    }
  } catch (e) { fail(e); }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && room?.phase === 'QUESTION_ACTIVE' && !room.host) roomAction('visibility').catch(() => {});
});
window.addEventListener('hashchange', () => routePage().catch(fail));
setInterval(() => { updateClocks(); music(); },100);
api('/api/config').then(c => { config = c; return routePage(); }).catch(fail);
