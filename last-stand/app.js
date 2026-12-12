'use strict';

const $ = id => document.getElementById(id);
const icons = {
  cup:'M6 3h12v5c0 4-2 7-6 7s-6-3-6-7ZM6 5H2v2q0 5 5 5m11-7h4v2q0 5-5 5M12 15v4m-5 2h10M9 19h6',
  play:'M5 3L21 12 5 21Z',
  pad:'M7 6h10c3 0 4 3 5 10q0 5-4 2l-3-3H9l-3 3q-4 3-4-2C3 9 4 6 7 6ZM6 11h4m-2-2v4m7-1h.1m2.9-2h.1',
  sound:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q6 7 0 14',
  mute:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
  heart:'M12 21 3 12C-2 4 8 1 12 7c4-6 14-3 9 5Z',
  dash:'M3 5l7 7-7 7m10-14 7 7-7 7',
  pause:'M7 5h3v14H7Zm7 0h3v14h-3Z',
  power:'M13 2 4 14h7l-1 8 10-13h-8Z',
  rate:'M3 6h10M3 12h8m-8 6h10m2-12 6 6-6 6',
  speed:'M3 17h14l4-4-9-3-2-5H4m-2 8h4m-3-4h3',
  heal:'M8 3h8v5h5v8h-5v5H8v-5H3V8h5Z',
  bullet:'M6 13 15 4l6-1-1 6-9 9ZM3 16l5 5M12 7l5 5',
  multi:'M12 21V3M9 6l3-3 3 3M7 17 3 9m0 4V9h4m10 8 4-8m-4 0h4v4'
};
function icon(name) {
  const solid = ['play','heart','pause'].includes(name);
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="'+(solid?'currentColor':'none')+'" d="'+icons[name]+'"/></svg>';
}
for(const el of document.querySelectorAll('[data-icon]')) el.innerHTML=icon(el.dataset.icon);

function read(key, fallback) {
  try { return localStorage.getItem('lastStand.'+key) ?? fallback; }
  catch { return fallback; }
}
function storeValue(key,value) {
  try { localStorage.setItem('lastStand.'+key,value); }
  catch { /* The in-memory record remains available for this session. */ }
}
let best=Number(read('record',0)) || 0;
let sound=read('sound','on')==='on';
let audio, master, toastTimer;
function unlock() {
  if(!sound || !window.AudioContext) return;
  if(!audio) {
    audio=new AudioContext();
    master=audio.createGain();master.gain.value=.24;
    master.connect(audio.destination);
  }
  if(audio.state==='suspended') audio.resume().catch(()=>{});
}
function tone(start,end,len,shape='sine',volume=.22,delay=0) {
  if(!sound || !audio) return;
  const t=audio.currentTime+delay;
  const osc=audio.createOscillator(), envelope=audio.createGain();
  osc.type=shape;
  osc.frequency.setValueAtTime(start,t);
  osc.frequency.exponentialRampToValueAtTime(end,t+len);
  envelope.gain.setValueAtTime(.001,t);
  envelope.gain.linearRampToValueAtTime(volume,t+.006);
  envelope.gain.exponentialRampToValueAtTime(.001,t+len);
  osc.connect(envelope).connect(master);
  osc.start(t);osc.stop(t+len+.01);
}
function sfx(name) {
  switch(name) {
    case 'shot': tone(1050,90,.12,'triangle',.34);tone(190,42,.09);break;
    case 'hit': tone(245,80,.065,'square',.09);break;
    case 'kill': tone(180,33,.25,'sawtooth',.16);tone(560,90,.13);break;
    case 'hurt': tone(139,58,.32,'sawtooth');tone(210,53,.27,'triangle');break;
    case 'dash': tone(170,1280,.22,'triangle',.3);break;
    case 'hostile': tone(420,165,.21,'triangle',.2);break;
    case 'alert': tone(160,530,.65,'sawtooth',.13);break;
    case 'wave': tone(220,330,.32);tone(440,660,.32,'sine',.2,.15);break;
    case 'clear': tone(392,523,.3);tone(523,784,.3,'sine',.2,.13);break;
    case 'level': [440,554,659,880].forEach((n,i)=>tone(n,n,.3,'triangle',.36,i*.09));break;
    case 'over': [392,294,220,147].forEach((n,i)=>tone(n,n*.81,.62,'triangle',.42,i*.2));break;
  }
}
function soundLabel() {
  for(const el of document.querySelectorAll('.sound')) {
    el.innerHTML=icon(sound?'sound':'mute')+'Sound '+(sound?'on':'off')+'<kbd>M</kbd>';
    el.setAttribute('aria-pressed',sound);
  }
}
function toggleSound() {
  sound=!sound;storeValue('sound',sound?'on':'off');soundLabel();
  unlock();
  if(master) master.gain.value=sound?.24:0;
  tone(500,740,.16);
  if(run?.state==='play') {
    $('toast').textContent='Sound '+(sound?'on':'off');
    $('toast').hidden=false;
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('toast').hidden=true,1000);
  }
}

const pad=n=>String(n).padStart(2,'0');
const scoreText=n=>String(n).padStart(6,'0');
const clockText=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60));
const input={x:0,y:0,mx:900,my:360,fire:false,tap:false,dash:false};
const keys=new Set();
let run=null, view=null, shown='', last=0, debt=0, dpr=0, pointer=null;
function resetInput(keepMovement=false) {
  if(!keepMovement) keys.clear();
  input.fire=input.tap=input.dash=false;
  input.x=input.y=0;
  debt=0;
}
function aim() {
  if(!run || !pointer) return;
  const b=$('screen').getBoundingClientRect();
  if(b.width && b.height) {
    input.mx=(pointer.x-b.left)*W/b.width;
    input.my=(pointer.y-b.top)*H/b.height;
  }
}
function resize() {
  dpr=window.devicePixelRatio || 1;
  if(!run) {
    skyline($('city'));
    $('embers').width=$('city').width;
    $('embers').height=$('city').height;
  } else {
    const arena=$('arena'),bar=Math.min(innerHeight*.105,innerWidth*.07);
    arena.style.setProperty('--width',Math.min(innerWidth,(innerHeight-bar)*W/H)+'px');
    arena.style.setProperty('--bar',bar+'px');
    view.resize(dpr);
    aim();view.draw(run,input);
  }
}
function panel(id='') {
  shown=id;
  $('overlay').hidden=!id;
  $('home').inert=$('arena').inert=Boolean(id);
  for(const child of $('overlay').children) child.hidden=child.id!==id;
  $('toast').hidden=true;
  if(document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
function saveRecord() {
  if(run && run.score>best) {
    best=run.score;
    storeValue('record',best);
  }
}
function home() {
  saveRecord();
  run=null;view?.reset();resetInput();panel();
  $('home').hidden=false;$('arena').hidden=true;
  $('record').textContent=scoreText(best);
  resize();
}
function start() {
  saveRecord();
  unlock();resetInput();panel();
  $('home').hidden=true;$('arena').hidden=false;
  view ??=new Renderer($('screen'));
  view.reset();
  run=new Run((name,o,points)=>{ view.event(name,o,points);sfx(name); });
  last=performance.now();
  resize();hud();
}
function pause() {
  if(run?.state!=='play') return;
  run.state='paused';resetInput();panel('paused');
}
function resume() {
  if(run?.state!=='paused') return;
  resetInput();run.state='play';panel();last=performance.now();
}
function choose(i) {
  if(run?.state!=='upgrade') return;
  run.choose(i);resetInput(true);panel();hud();last=performance.now();
  if(run.state==='upgrade') displayCards();
  else if(!document.hasFocus()) pause();
}
function displayCards() {
  resetInput(true);
  $('cards').replaceChildren();
  run.options.forEach(([title,description,symbol],i)=>{
    const card=document.createElement('button');
    card.className='card';
    card.innerHTML=icon(symbol)+'<b>'+title+'</b><small>'+description+'</small><kbd>'+(i+1)+'</kbd>';
    card.onclick=()=>choose(i);
    $('cards').append(card);
  });
  panel('upgrade');
}
function gameOver() {
  resetInput();
  const isRecord=run.score>best;
  saveRecord();
  $('result').textContent=scoreText(run.score);
  $('high').textContent=(isRecord?'New best score!  ':'Best score  ')+scoreText(best);
  const stats=[['Wave reached',run.wave],['Time survived',clockText(run.time)],['Enemies destroyed',run.kills],['Level reached',run.player.level]];
  $('stats').innerHTML=stats.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('');
  panel('over');
}
function label(id,value) {
  const el=$(id);
  if(el.textContent!==String(value)) el.textContent=value;
}
function meter(id,value,max) {
  const el=$(id);
  if(el.max!==max) el.max=max;
  if(el.value!==value) el.value=value;
}
function hud() {
  const p=run.player;
  label('hp',Math.ceil(p.hp)+' / '+p.max);
  label('level',pad(p.level));label('xp',p.xp+' / '+p.need+' XP');
  label('number',pad(run.wave));label('left',run.left+' left');
  label('points',scoreText(run.score));label('clock',clockText(run.time));
  label('ready',p.cd>1e-8?p.cd.toFixed(1)+'s':'ready');
  meter('life',p.hp,p.max);meter('experience',p.xp,p.need);
  meter('charge',p.cooldown-p.cd,p.cooldown);
  const boss=run.enemies.find(e=>e.type==='boss');
  $('boss').hidden=!boss;
  if(boss) meter('bossHp',boss.hp,boss.max);
  $('notice').style.opacity=run.rest || run.waveTime<1.6?'1':'0';
  label('notice',run.rest?'Wave clear • Next in '+Math.ceil(run.rest):'Wave '+pad(run.wave));
}

$('start').onclick=start;
$('guide').onclick=()=>panel('controls');
$('pause').onclick=pause;
$('resume').onclick=resume;
for(const el of document.querySelectorAll('[data-home]')) el.onclick=home;
for(const el of document.querySelectorAll('[data-restart]')) el.onclick=start;
for(const el of document.querySelectorAll('.sound')) el.onclick=toggleSound;
window.addEventListener('keydown',e=>{
  if(e.ctrlKey || e.altKey || e.metaKey) return;
  const code=e.code;
  if(code==='Space' && run?.state==='play' || code.startsWith('Arrow')) e.preventDefault();
  if(e.repeat) return;
  if(code==='KeyM') { toggleSound();return; }
  if(code==='Escape') {
    if(shown==='controls') home();
    else if(shown==='paused') resume();
    else pause();
    return;
  }
  if(run?.state==='upgrade' && /^Digit[123]$/.test(code)) return choose(+code.slice(-1)-1);
  if(run?.state!=='play' && run?.state!=='upgrade') return;
  keys.add(code);
  if(code==='Space' && run.state==='play') input.dash=true;
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('pointermove',e=>{pointer={x:e.clientX,y:e.clientY};aim();});
$('screen').addEventListener('pointerdown',e=>{
  if(e.button!==0 || run?.state!=='play') return;
  e.preventDefault();
  pointer={x:e.clientX,y:e.clientY};aim();
  input.fire=input.tap=true;
});
function release() { input.fire=false; }
window.addEventListener('pointerup',release);
window.addEventListener('pointercancel',release);
function loseFocus() { resetInput();pause(); }
window.addEventListener('blur',loseFocus);
window.addEventListener('pagehide',saveRecord);
document.addEventListener('visibilitychange',()=>{if(document.hidden) loseFocus();});
window.addEventListener('resize',resize);

function embers(t) {
  const c=$('embers').getContext('2d'),w=c.canvas.width,h=c.canvas.height;
  c.clearRect(0,0,w,h);
  for(let i=0;i<95;i++) {
    const f=(i*.38197+t*(.04+i%6*.009))%1;
    const x=(i*171+w-t*3%w+Math.sin(i+t*.7)*6)%w;
    const y=h*(1-f);
    c.fillStyle=i%4?'#ff704f':'#55faff';
    c.globalAlpha=Math.sin(f*Math.PI)*(.45+.35*Math.sin(i*13+t*3));
    if(x<w*.46 && y>h*.14 && y<h*.9) continue;
    c.fillRect(Math.round(x),Math.round(y),1,i%5?1:2);
  }
  c.globalAlpha=1;
}
function held(a,b) { return Number(keys.has(a)||keys.has(b)); }
function frame(now) {
  const dt=clamp((now-last)/1000,0,.1);
  last=now;
  if(dpr!==(window.devicePixelRatio||1)) resize();
  if(!run) embers(now*.001);
  else if(run.state==='play') {
    input.x=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
    input.y=held('KeyS','ArrowDown')-held('KeyW','ArrowUp');
    debt+=dt;
    while(debt>=STEP && run.state==='play') {
      run.update(STEP,input);view.tick(STEP);
      debt-=STEP;
    }
    view.draw(run,input);hud();
    if(run.state==='upgrade') displayCards();
    else if(run.state==='over') gameOver();
  }
  requestAnimationFrame(frame);
}
titleArt($('logo'));
soundLabel();
home();
requestAnimationFrame(frame);
