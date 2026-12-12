// Optional offline smoke test. Uses installed Chrome and Node 22+ built-ins.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {spawn} = require('node:child_process');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'last-stand-test-'));
console.log('Test directory',dir);
const chrome = spawn(process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking',
  '--disable-extensions','--disable-sync','--disable-component-update','--disable-default-apps',
  '--remote-debugging-port=0','--user-data-dir='+dir, 'about:blank'
],{windowsHide:true,stdio:['ignore','ignore','pipe']});
const sleep = ms=>new Promise(resolve=>setTimeout(resolve,ms));
let socket,session,seq=0;
const pending = new Map(), errors=[];
function send(method,params={}) {
  if (process.env.DEBUG && method!=='Runtime.evaluate') console.log(method);
  return new Promise((resolve,reject)=>{
    const id=++seq;
    pending.set(id,{resolve,reject});
    socket.send(JSON.stringify({id,method,params,sessionId:session}));
  });
}
async function evaluate(expression) {
  const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || expression);
  return r.result.value;
}
async function ready(condition) {
  for(let i=0;i<120;i++) {
    if(await evaluate(condition)) return;
    await sleep(50);
  }
  throw Error('Timeout: '+condition);
}
async function capture(name) {
  await sleep(300);
  const {data}=await send('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from(data,'base64'));
}
async function resize(width,height,deviceScaleFactor=1) {
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false});
  await sleep(100);
}
async function mouse(type,x,y) {
  return send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
}
async function click(id) {
  const [x,y]=await evaluate("(()=>{const b=document.querySelector('"+id+"').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()");
  await mouse('mouseMoved',x,y);await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);
}
async function key(code,down=true) {
  await send('Input.dispatchKeyEvent',{type:down?'keyDown':'keyUp',code,key:code});
}
async function tap(code) { await key(code);await key(code,false); }
async function test() {
  const url=await new Promise((resolve,reject)=>{
    chrome.once('error',reject);
    chrome.once('exit',code=>reject(Error('Chrome exit '+code)));
    chrome.stderr.on('data',data=>{
      if (process.env.DEBUG) console.log(String(data).slice(0,300));
      const match=String(data).match(/DevTools listening on (ws:\/\/\S+)/);
      if(match) resolve(match[1]);
    });
  });
  socket=new WebSocket(url);
  await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
  socket.onmessage=({data})=>{
    const m=JSON.parse(data);
    if(m.method==='Runtime.exceptionThrown') {
      errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      console.error(errors.at(-1));
    }
    if(!m.id) return;
    const req=pending.get(m.id);pending.delete(m.id);
    if(m.error) req.reject(Error(m.error.message)); else req.resolve(m.result);
  };
  const {targetId}=await send('Target.createTarget',{url:'about:blank'});
  session=(await send('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  await send('Runtime.enable');
  await send('Page.enable');
  await resize(1440,900);
  await send('Page.navigate',{url:pathToFileURL(path.join(__dirname,'index.html')).href});
  await ready('document.readyState==="complete" && !!document.getElementById("start")?.onclick');
  await capture('home');
  await resize(390,844);
  await capture('portrait');
  await resize(1024,768);
  await capture('compact');
  await resize(1280,720);
  await capture('wide');
  await click('#guide');await capture('controls');
  assert.equal(await evaluate('shown'),'controls');
  await tap('Escape');
  await tap('KeyM');assert.equal(await evaluate('sound'),false);
  await click('header .sound');assert.equal(await evaluate('sound'),true);
  await click('#start');await ready('run?.time>.75');
  await capture('game');
  console.log(await evaluate('[run.time,run.enemies.length,document.hasFocus(),audio?.state]'));
  await tap('Escape');await capture('pause');
  assert.equal(await evaluate('run.state'),'paused');
  const t=await evaluate('run.time');
  await sleep(150);
  assert.equal(await evaluate('run.time'),t);
  await resize(960,680,1.5);
  assert.equal(await evaluate('Math.abs(view.canvas.width - view.canvas.getBoundingClientRect().width*1.5)<1'),true);
  await click('#resume');
  await ready('run.state==="play"');
  await mouse('mouseMoved',720,374);
  assert.equal(await evaluate('Math.abs(input.mx-960)<2 && Math.abs(input.my-360)<2'),true);
  await key('KeyD');await ready('run.player.x>670');await key('KeyD',false);
  await tap('Space');await ready('run.player.cd>0 && run.player.x>780');
  console.log('OK controls, pause, resize, aim, movement and dash');
  // Stage an isolated target and use actual pointer events to shoot it.
  await evaluate(`run.enemies.length=0;run.spawnIn=999;run.bullets.length=0;
    Object.assign(run.player,{x:640,y:360,dash:0});
    Object.assign(run.spawn("hunter"),{x:905,y:360});true`);
  await mouse('mousePressed',720,374);
  await ready('run.kills===1');
  await mouse('mouseReleased',720,374);
  assert.equal(await evaluate('run.score'),100);
  await evaluate('window.dispatchEvent(new Event("blur"))');
  assert.equal(await evaluate('run.state'),'paused');
  await click('#paused [data-restart]');
  assert.equal(await evaluate('run.score===0 && run.player.hp===100 && run.player.cd===0 && run.wave===1'),true);
  await resize(1366,768);
  await key('KeyW');
  await evaluate('run.player.xp=100');
  await ready('shown==="upgrade"');
  await capture('cards');
  assert.equal(await evaluate('document.querySelectorAll(".card").length'),3);
  const frozenY=await evaluate('run.player.y');
  await click('.card');await ready('run.state==="play" && run.player.level===2 && run.player.y<'+frozenY);
  await key('KeyW',false);
  console.log('OK shooting, kill, focus loss, restart and upgrade');
  await evaluate(`run.wave=4;run.enemies.length=0;run.nextWave();
    run.player.hp=73;run.player.xp=40;run.player.y=360;
    run.spawnIn=0;run.waveTime=3;run.score=6100;run.kills=48;true`);
  await ready('!document.getElementById("boss").hidden');
  await evaluate(`Object.assign(run.enemies[0],{x:966,y:210,charge:.15,fire:.01});
    for(let i=0;i<12;i++) {const a=i*TAU/12;
      Object.assign(run.spawn(['hunter','runner','shooter','tank'][i%4]),{x:640+430*Math.cos(a),y:360+260*Math.sin(a)})};
    true`);
  await mouse('mouseMoved',970,265);
  await mouse('mousePressed',970,265);
  await ready('run.enemies[0].warn>0 && run.bullets.length>=16');
  await capture('boss');await mouse('mouseReleased',970,265);
  await ready('run.enemies[0].rush>0');
  await evaluate(`Object.assign(run.player,{hp:1,immune:0});Object.assign(run.spawn("hunter"),{x:640,y:360});true`);
  await ready('shown==="over"');
  await capture('over');
  const record=await evaluate('run.score');
  assert.ok(record>=6100);
  await click('#over [data-restart]');await ready('run?.state==="play"');
  assert.equal(await evaluate('run.score===0 && run.player.level===1 && run.kills===0 && run.left===8'),true);
  await click('#pause');await click('#paused [data-home]');
  await ready('run===null');
  await send('Page.reload');
  await sleep(400);
  await ready('!!document.getElementById("start")?.onclick');
  assert.equal(await evaluate('best'),record);
  console.log('OK boss, game over, replay, main menu and record on reload');
  await resize(1280,720);
  await click('#start');
  const fps=await evaluate(`new Promise(resolve=>{
    run.spawnIn=999;run.player.immune=100;
    for(let i=0;i<200;i++) {
      const e=run.spawn(['tank','hunter','runner','shooter'][i%4]);
      e.hp=e.max=1e6;
    }
    let n=0,start,sum=0,bullets=0;
    function count(t) {
      if(n===10)start=t;
      if(n>=10) {
        sum+=run.enemies.length;
        bullets+=run.bullets.length;
      }
      while(run.bullets.length<330) {
        const enemy=Math.random()<.5;
        const source=enemy?run.enemies[Math.floor(Math.random()*200)]:run.player;
        run.shoot(source,Math.random()*TAU,enemy?260:650,enemy,enemy?6:4);
      }
      if(++n===130)resolve([Math.round(sum/120),Math.round(bullets/120),Math.round(119000/(t-start))]);
      else requestAnimationFrame(count);
    }
    requestAnimationFrame(count);
  })`);
  console.log('Headless 1280x720, enemies / bullets / FPS',fps);
  assert.ok(fps[0]>=200 && fps[1]>=250);
  await capture('stress');
  assert.deepEqual(errors,[]);
}
const timer=setTimeout(()=>{ console.error('Browser timeout');chrome.kill();process.exit(1); },120000);
test().then(()=>console.log('Browser checks passed')).catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{
  clearTimeout(timer);
  if(socket?.readyState===1) {
    session=undefined;
    socket.send(JSON.stringify({id:++seq,method:'Browser.close'}));
    socket.close();
    const stop=setTimeout(()=>chrome.kill(),5000);
    chrome.once('exit',()=>clearTimeout(stop));
  } else chrome.kill();
});
