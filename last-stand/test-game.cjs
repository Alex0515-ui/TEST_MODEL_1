// Run with node test-game.cjs. No DOM, packages or server required.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname,'game.js'),'utf8');
const {Run,STEP,W,H,upgrades} = vm.runInThisContext(code+'\n;({Run,STEP,W,H,upgrades})');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
function tick(g,count=1,overrides={}) {
  const input={x:0,y:0,mx:W,my:H/2,...overrides};
  for(let i=0;i<count;i++) g.update(STEP,input);
}
function quiet(event) {
  const g=new Run(event);
  g.spawnIn=1e6;
  return g;
}
function at(e,x,y) {
  return Object.assign(e,{x,y,ox:x,oy:y});
}
let passed=0;
function check(title,test) { test();passed++;console.log('OK',title); }

check('movement, diagonal speed, aim and walls',()=>{
  const g=quiet(),p=g.player;
  tick(g,120,{x:1,y:-1});
  near(Math.hypot(p.x-W/2,p.y-H/2),230);
  tick(g,1,{mx:p.x,my:H});
  near(p.angle,Math.PI/2);
  tick(g,600,{x:-1,y:1});
  near(p.x,p.r);near(p.y,H-p.r);
  tick(g,1000,{x:1,y:-1});
  near(p.x,W-p.r);near(p.y,p.r);
});
check('automatic fire rate, velocity and cleanup',()=>{
  let shots=0;
  const g=quiet(event=>{if(event==='shot') shots++;});
  tick(g,120,{fire:true});
  assert.equal(shots,4);near(g.bullets[0].vx,650);
  tick(g,480);
  assert.equal(g.bullets.length,0);
});
check('contact, invulnerability and lethal damage',()=>{
  const g=quiet(),p=g.player;
  at(g.spawn('hunter'),p.x,p.y);
  at(g.spawn('hunter'),p.x,p.y);
  tick(g);near(p.hp,90);tick(g,59);near(p.hp,90);tick(g);near(p.hp,80);
  tick(g,600);assert.equal(g.state,'over');near(p.hp,0);
  const t=g.time;tick(g,500);near(g.time,t);
});
check('dash length, immunity, cooldown and aim fallback',()=>{
  const g=quiet(),p=g.player,x=p.x;
  at(g.spawn('tank'),x+55,p.y);
  tick(g,15,{dash:true});
  near(p.x,x+120);near(p.hp,100);
  g.enemies.length=0;
  tick(g,345,{dash:true});near(p.x,x+120);
  tick(g,15,{dash:true,x:-1,y:0});near(p.x,x);
});
check('swept collision, nearest target, one reward, no postmortem contact',()=>{
  const g=quiet(),p=g.player;
  const far=at(g.spawn('hunter'),p.x+140,p.y),nearby=at(g.spawn('runner'),p.x+60,p.y);
  p.velocity=30000;
  tick(g,1,{tap:true});
  assert.equal(g.bullets.length,0);
  assert.equal(g.enemies.length,1);near(far.hp,40);
  g.strike(nearby,30);near(g.kills,1);near(g.score,150);near(p.xp,15);
  at(far,p.x+16,p.y);far.hp=20;p.reload=0;
  tick(g,1,{tap:true});near(p.hp,100);near(g.kills,2);
});
check('enemy spacing, safe spawns, scaling and speed cap',()=>{
  const g=quiet(),p=g.player;
  g.wave=5;
  for(let i=0;i<150;i++) {
    const e=g.spawn('hunter');
    assert.ok(Math.hypot(e.x-p.x,e.y-p.y)>320);
    near(e.hp,56);near(e.speed,112);near(e.damage,12);
  }
  g.enemies.length=0;
  const a=at(g.spawn('runner'),150,100),b=at(g.spawn('runner'),150,100);
  g.separate();assert.ok(b.x-a.x>15);
  g.wave=100;assert.ok(g.spawn('runner').speed<=342);
});
check('shooter distance, 2 s cadence, hostile hit and projectile speed',()=>{
  const g=quiet(),p=g.player;
  const s=at(g.spawn('shooter'),p.x+250,p.y);
  tick(g,239);near(g.bullets.length,0);tick(g);
  near(s.x-p.x,250);near(g.bullets[0].vx,-260);
  tick(g,120);near(p.hp,88);near(g.bullets.length,0);
  tick(g,120);near(g.bullets.length,1);
  s.x=p.x+150;tick(g,60);assert.ok(s.x>p.x+150);
});
check('gradual spawn, wave composition, final kill and full five-second break',()=>{
  const g=new Run();
  const types=['hunter','runner','tank','shooter'];
  for(let wave=1;wave<=10;wave++) {
    assert.equal(g.wave,wave);
    assert.equal(g.left,5+wave*3+Number(wave%5===0));
    types.forEach((t,i)=>assert.equal(g.pending.includes(t),i<wave));
    assert.equal(g.pending.filter(t=>t==='boss').length,Number(wave%5===0));
    tick(g,54);near(g.enemies.length,1);
    while(g.pending.length) { g.spawnIn=0;tick(g); }
    const last=g.enemies.at(-1);
    for(const e of g.enemies.slice(0,-1)) e.hp=0;
    tick(g);near(g.left,1);near(g.rest,0);
    g.strike(last,99999);tick(g);near(g.rest,5);
    while(g.state==='upgrade') g.choose(0);
    tick(g,599);near(g.wave,wave);tick(g);near(g.wave,wave+1);
  }
});
check('boss radial volley, locked warning, rush, XP and score',()=>{
  const g=quiet(),p=g.player;
  const boss=at(g.spawn('boss'),p.x-580,p.y);
  near(boss.hp,800);near(boss.speed,65);near(boss.damage,30);
  tick(g,241);near(g.bullets.length,16);
  tick(g,240);assert.ok(boss.warn>0);
  const x=boss.x,y=boss.y;
  tick(g,100,{y:-1});near(boss.x,x);near(boss.y,y);
  for(let i=0;i<75 && (boss.warn || boss.rush);i++) tick(g);
  near(boss.x-x,391);near(boss.y,y);
  g.strike(boss,9999);near(g.score,2000);near(p.xp,150);
});
check('a diagonal rush stops at the marked point on the first wall',()=>{
  const g=quiet(),p=g.player;
  const boss=at(g.spawn('boss'),W-150,300);
  at(p,W-20,430);
  boss.charge=0;
  tick(g);
  near(boss.range,100*Math.SQRT2);
  tick(g,115);
  while(boss.rush) tick(g);
  near(boss.x,W-boss.r);near(boss.y,400);
});
check('XP carryover, distinct cards, one choice and paused simulation',()=>{
  const g=quiet(),p=g.player;
  p.xp=420;tick(g);
  for(const cost of [125,157,196]) {
    assert.equal(g.state,'upgrade');near(p.need,cost);
    near(new Set(g.options).size,3);
    const t=g.time;tick(g,200);near(g.time,t);g.choose(0);
  }
  assert.equal(g.state,'play');near(p.xp,38);near(p.level,4);
  const before=JSON.stringify(g);g.choose(0);assert.equal(JSON.stringify(g),before);
  g.state='paused';const frozen=JSON.stringify(g);
  tick(g,300,{x:1,fire:true,dash:true});assert.equal(JSON.stringify(g),frozen);
});
check('all upgrade effects and limits',()=>{
  const g=quiet(),p=g.player;
  function apply(name) {
    const u=upgrades.find(x=>x[0]===name);
    g.options=[u];g.state='upgrade';g.choose(0);
  }
  p.hp=45;
  for(const u of upgrades) apply(u[0]);
  near(p.damage,24);near(p.rate,4.6);near(p.speed,253);near(p.max,120);near(p.hp,105);
  near(p.cooldown,2.55);near(p.velocity,780);near(p.shots,2);near(p.bonus,1.25);
  apply('Healing');near(p.hp,120);
  tick(g,1,{fire:true});near(g.bullets.length,2);
  assert.notEqual(g.bullets[0].angle,g.bullets[1].angle);
  for(const u of upgrades) if(u[4]) while(u[4](p)) apply(u[0]);
  assert.ok(p.cooldown>.45 && p.rate<21 && p.shots===5);
  p.xp=100;g.levelUp();near(new Set(g.options).size,3);
});
check('stress: 200 enemies plus 300 projectiles over 600 updates',()=>{
  const g=quiet(),p=g.player;
  p.immune=999;
  for(let i=0;i<200;i++) g.spawn(['hunter','tank','shooter','runner'][i%4]);
  const t=performance.now();
  for(let i=0;i<600;i++) {
    while(g.bullets.length<300) g.shoot(p,Math.random()*6.28,650,false,4);
    tick(g);
    if(g.state==='upgrade') g.choose(0);
    while(g.enemies.length<200) g.spawn('hunter');
  }
  for(const obj of [...g.enemies,...g.bullets]) assert.ok(Number.isFinite(obj.x+obj.y));
  console.log('Simulation time per step:',((performance.now()-t)/600).toFixed(3),'ms');
});
console.log(passed+' groups passed');
