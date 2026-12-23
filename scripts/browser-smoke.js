import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { createLabServer } from '../server/app.js';

const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
const exec = promisify(execFile);
async function until(fn, label, timeout = 12000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { const result = await fn(); if (result) return result; } catch {}
    await sleep(100);
  }
  throw new Error('Timed out: ' + label);
}
const candidates = [process.env.BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome'].filter(Boolean);
let binary;
for (const candidate of candidates) { try { await access(candidate); binary = candidate; break; } catch {} }
if (!binary) throw new Error('Set BROWSER_PATH to a Chromium-based browser executable.');
const profile = await mkdtemp(join(tmpdir(),'science-browser-'));
let delta = 0;
const lab = createLabServer({ dbPath:':memory:', env:{}, now:() => Date.now()+delta });
await new Promise(resolve => lab.server.listen(0,'127.0.0.1',resolve));
const base = 'http://127.0.0.1:' + lab.server.address().port;
const browser = spawn(binary,['--headless=new','--disable-gpu','--disable-extensions','--disable-background-networking',
  '--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir=' + profile,'about:blank'],
  { windowsHide:true, stdio:'ignore' });
browser.on('error', error => console.error('Browser launch failed:',error.message));
const tabs = [];
async function tab(debug, url) {
  const target = await (await fetch(debug + '/json/new?about:blank',{ method:'PUT',signal:AbortSignal.timeout(5000) })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject) => {
    const timer = setTimeout(() => reject(new Error('Browser debugging socket timed out.')),5000);
    ws.once('open',() => { clearTimeout(timer); resolve(); }); ws.once('error',e => { clearTimeout(timer); reject(e); });
  });
  let id = 0;
  const pending = new Map(), exceptions = [];
  ws.on('message',raw => {
    const msg = JSON.parse(raw.toString());
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id); pending.delete(msg.id); clearTimeout(p.timer);
      if (msg.error) p.reject(new Error(msg.error.message)); else p.resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown') exceptions.push(msg.params.exceptionDetails.text);
  });
  const command = (method,params) => new Promise((resolve,reject) => {
    const n = ++id, timer = setTimeout(() => { pending.delete(n); reject(new Error('Debug command timed out: ' + method)); },5000);
    pending.set(n,{ resolve,reject,timer }); ws.send(JSON.stringify({ id:n,method,params }));
  });
  await command('Runtime.enable');
  const evaluate = async expression => {
    const result = await command('Runtime.evaluate',{ expression,awaitPromise:true,returnByValue:true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  };
  const t = { ws, evaluate, exceptions }; tabs.push(t);
  await evaluate('setTimeout(()=>{location.href=' + JSON.stringify(url) + '},100); true');
  return t;
}
const present = (t,selector) => until(() => t.evaluate('Boolean(document.querySelector(' + JSON.stringify(selector) + '))'),selector);
const click = (t,selector) => t.evaluate('document.querySelector(' + JSON.stringify(selector) + ').click()');
const fill = (t,selector,value) => t.evaluate('(()=>{const e=document.querySelector(' + JSON.stringify(selector) + ');e.value=' +
  JSON.stringify(value) + ';e.dispatchEvent(new Event("input",{bubbles:true}));})()');
const submit = (t,selector) => t.evaluate('document.querySelector(' + JSON.stringify(selector) + ').requestSubmit()');
try {
  const portFile = await until(async () => {
    const value = await readFile(join(profile,'DevToolsActivePort'),'utf8'); return value.split(/\r?\n/)[0];
  },'browser debugging port');
  const debug = 'http://127.0.0.1:' + portFile;
  console.log('Browser debugging ready.');
  const host = await tab(debug,base + '/play/#host');
  await present(host,'#host-form'); await submit(host,'#host-form');
  await present(host,'[data-action="start"]');
  console.log('Host lobby ready.');
  const pin = await host.evaluate('document.querySelector(".pin").textContent');
  const hostSecret = await host.evaluate('sessionStorage.getItem("science-room:' + pin + '")');
  const player = await tab(debug,base + '/play/?pin=' + pin + '#join');
  await present(player,'#join-form'); await fill(player,'#name','Ada'); await submit(player,'#join-form');
  await present(player,'[data-action="react"]');
  await until(() => host.evaluate('document.querySelector("main").textContent.includes("Ada")'),'live lobby update');
  console.log('Player joined.');
  await click(host,'[data-action="start"]');
  await present(player,'[data-action="answer"]');
  await click(player,'[data-action="answer"]');
  await until(() => player.evaluate('document.querySelector("main").textContent.includes("Answer submitted")'),'answer acknowledgement');
  async function advance() {
    delta += 130000;
    await fetch(base + '/api/games/' + pin,{ headers:{ Authorization:'Bearer ' + hostSecret } });
  }
  await advance(); await present(host,'[data-action="next"]');
  let state = await (await fetch(base + '/api/games/' + pin,{ headers:{ Authorization:'Bearer ' + hostSecret } })).json();
  const count = state.state.total;
  for (let i = 1; i < count; i++) {
    await click(host,'[data-action="next"]');
    await until(() => host.evaluate('document.querySelector("main").textContent.includes("Question ' + (i+1) + ' of")'),'next question');
    await advance(); await present(host,'[data-action="next"]');
  }
  await click(host,'[data-action="next"]'); await present(host,'[data-action="game-csv"]');
  await present(player,'.podium');
  console.log('Live game completed.');
  const creator = await tab(debug,base + '/play/#creator');
  await present(creator,'#register-form'); await submit(creator,'#register-form'); await present(creator,'#draft-title');
  await fill(creator,'#draft-title','Browser test quiz');
  for (let i = 0; i < 2; i++) {
    await fill(creator,'#prompt-' + i,'What does a plant need?');
    for (let j = 0; j < 4; j++) await fill(creator,'#opt-' + i + '-' + j,['Light','Sand','Glass','Metal'][j]);
  }
  await click(creator,'[data-action="save-quiz"]');
  await until(() => creator.evaluate('document.querySelector("main").textContent.includes("Edit quiz")'),'save quiz');
  await present(creator,'#homework-form');
  await creator.evaluate('(()=>{const s=document.querySelector("#hw-quiz");s.value=[...s.options].find(o=>o.textContent==="Browser test quiz").value;s.dispatchEvent(new Event("change",{bubbles:true}));})()');
  await fill(creator,'#deadline',new Date(Date.now()+86400000).toISOString().slice(0,16));
  await submit(creator,'#homework-form');
  await present(creator,'[data-action="copy-homework"]');
  const code = await creator.evaluate('document.querySelector("[data-action=copy-homework]").dataset.id');
  const student = await tab(debug,base + '/homework/' + code);
  await present(student,'#hw-start'); await fill(student,'#hw-name','Ben'); await submit(student,'#hw-start');
  await present(student,'[data-action="hw-answer"]'); await click(student,'[data-action="hw-answer"]');
  await until(() => student.evaluate('document.querySelector("main").textContent.includes("Question 2 of")'),'homework next question');
  await click(student,'[data-action="hw-answer"]');
  await until(() => student.evaluate('document.querySelector("main").textContent.includes("Homework complete")'),'homework completion');
  if (tabs.some(t => t.exceptions.length)) throw new Error('Browser exceptions: ' + JSON.stringify(tabs.map(t => t.exceptions)));
  console.log('Browser smoke passed: host, lobby, live questions, podium, creator and homework.');
} catch (error) {
  for (const t of tabs) {
    const details = await t.evaluate('({url:location.href, title:document.title, text:document.body?.innerText.slice(0,500), ready:document.readyState})').catch(() => ({}));
    console.error('Browser details:',JSON.stringify(details),'exceptions:',JSON.stringify(t.exceptions));
  }
  throw error;
} finally {
  for (const t of tabs) t.ws.close();
  if (browser.pid) {
    if (process.platform === 'win32') await exec('taskkill.exe',['/PID',String(browser.pid),'/T','/F'],{ timeout:5000,windowsHide:true }).catch(() => {});
    else browser.kill();
  }
  await lab.close();
  await rm(profile,{ recursive:true,force:true,maxRetries:5,retryDelay:300 }).catch(() => {});
}
