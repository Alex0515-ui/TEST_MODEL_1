'use strict';

const W = 1280, H = 720, STEP = 1 / 120, TAU = Math.PI * 2;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const kinds = {
  hunter:  { hp: 40,  speed: 100, damage: 10, score: 100,  xp: 10,  r: 16, color: '#ff486f' },
  runner:  { hp: 20,  speed: 180, damage: 8,  score: 150,  xp: 15,  r: 12, color: '#ffad46' },
  tank:    { hp: 140, speed: 55,  damage: 25, score: 300,  xp: 30,  r: 26, color: '#ba83ff' },
  shooter: { hp: 60,  speed: 75,  damage: 12, score: 250,  xp: 25,  r: 18, color: '#ff69dd' },
  boss:    { hp: 800, speed: 65,  damage: 30, score: 2000, xp: 150, r: 50, color: '#ff414d' }
};
const upgrades = [
  ['Damage', '+20% shot damage', 'power', p => p.damage *= 1.2, p => p.damage < 500],
  ['Fire Rate', '+15% firing speed', 'rate', p => p.rate *= 1.15, p => p.rate < 18],
  ['Movement Speed', '+10% move speed', 'speed', p => p.speed *= 1.1, p => p.speed < 450],
  ['Max Health', '+20 max and current HP', 'heart', p => { p.max += 20; p.hp += 20; }],
  ['Healing', 'Restore up to 40 HP', 'heal', p => p.hp = Math.min(p.max, p.hp + 40), p => p.hp < p.max],
  ['Dash Cooldown', '15% shorter cooldown', 'dash', p => {
    p.cooldown *= .85; p.cd = Math.min(p.cooldown, p.cd);
  }, p => p.cooldown > .6],
  ['Bullet Speed', '+20% projectile speed', 'bullet', p => p.velocity *= 1.2, p => p.velocity < 1800],
  ['Multishot', '+1 projectile per shot', 'multi', p => p.shots++, p => p.shots < 5],
  ['Bounty', '+25% score per kill', 'cup', p => p.bonus += .25]
];

function confine(o) {
  o.x = clamp(o.x, o.r, W - o.r);
  o.y = clamp(o.y, o.r, H - o.r);
}

// First intersection along a bullet's path in the moving target's frame.
function hitTime(b, o) {
  const x = b.ox - o.ox, y = b.oy - o.oy;
  const dx = b.x - o.x - x, dy = b.y - o.y - y;
  const r = o.r + b.r, c = x*x + y*y - r*r;
  if (c <= 0) return 0;
  const approach = -(x*dx + y*dy);
  if (approach <= 0) return Infinity;
  const a = dx*dx + dy*dy, d = approach*approach - a*c;
  return d < 0 ? Infinity : (approach - Math.sqrt(d)) / a;
}

class Run {
  constructor(event = () => {}) {
    this.event = event;
    this.player = {
      x: W/2, y: H/2, r: 16, angle: 0, hp: 100, max: 100, speed: 230, damage: 20,
      rate: 4, velocity: 650, shots: 1, cooldown: 3, cd: 0, dash: 0, immune: 0,
      reload: 0, flash: 0, bonus: 1, level: 1, xp: 0, need: 100
    };
    this.time = this.wave = this.score = this.kills = this.rest = 0;
    this.enemies = [];
    this.bullets = [];
    this.options = [];
    this.state = 'play';
    this.nextWave();
  }
  get left() { return this.pending.length + this.enemies.length; }

  nextWave() {
    this.wave++;
    const n = 5 + 3 * this.wave;
    const pool = ['hunter','hunter','runner','hunter','runner','tank','shooter'];
    const size = [0, 2, 3, 6][this.wave] || pool.length;
    this.pending = [];
    for (let i = 0; i < n; i++) this.pending.push(pool[i % size]);
    if (this.wave % 5 === 0) this.pending.push('boss');
    this.spawnIn = .45;
    this.waveTime = 0;
    this.event('wave');
  }

  spawn(type) {
    const base = kinds[type], k = this.wave - 1, r = base.r, p = this.player;
    // Fallback in case all sampled positions are unsafe or crowded.
    let x = p.x < W/2 ? W-r : r, y = p.y < H/2 ? H-r : r;
    for (let i = 0; i < 16; i++) {
      const side = Math.floor(Math.random()*4);
      const u = side < 2 ? (side ? r : W-r) : r + Math.random()*(W-2*r);
      const v = side >= 2 ? (side === 2 ? r : H-r) : r + Math.random()*(H-2*r);
      if (Math.hypot(u-p.x, v-p.y) <= 320+r) continue;
      x = u; y = v;
      if (!this.enemies.some(e => (x-e.x)**2 + (y-e.y)**2 < (e.r + r + 8)**2)) break;
    }
    const hp = Math.round(base.hp * (1 + .1*k));
    const e = { ...base, type, x, y, ox:x, oy:y, hp, max:hp, angle:0, flash:0,
      speed:base.speed * Math.min(1.9, 1 + .03*k), damage:base.damage * (1 + .05*k),
      fire:2, charge:4, warn:0, rush:0, age:0 };
    this.enemies.push(e);
    return e;
  }

  shoot(o, angle, speed, enemy, radius) {
    const vx = Math.cos(angle), vy = Math.sin(angle);
    const x = o.x + vx * (o.r-4), y = o.y + vy * (o.r-4);
    this.bullets.push({ x, y, ox:x, oy:y, vx:vx*speed, vy:vy*speed, angle,
      damage:o.damage, r:radius, enemy });
  }

  movePlayer(dt, input) {
    const p = this.player;
    p.ox = p.x; p.oy = p.y;
    for (const key of ['cd','immune','flash']) p[key] = Math.max(0, p[key]-dt);
    p.reload = p.reload > 0 ? p.reload - dt : 0;
    const len = Math.hypot(input.x,input.y);
    const dx = input.x/(len || 1), dy = input.y/(len || 1);
    p.angle = Math.atan2(input.my-p.y, input.mx-p.x);
    if (input.dash && p.cd < 1e-8) {
      p.dash = .12; p.cd = p.cooldown;
      p.dx = len ? dx : Math.cos(p.angle);
      p.dy = len ? dy : Math.sin(p.angle);
      this.event('dash',p);
    }
    input.dash = false;
    if (p.dash > 0) {
      const distance = Math.min(dt,p.dash)*1000;
      p.x += p.dx*distance; p.y += p.dy*distance;
      this.event('trail',p);
    } else {
      p.x += dx*p.speed*dt; p.y += dy*p.speed*dt;
    }
    confine(p);
    p.angle = Math.atan2(input.my-p.y, input.mx-p.x);
    if ((input.fire || input.tap) && p.reload <= 1e-8) {
      p.reload = Math.max(-dt, p.reload) + 1/p.rate;
      p.flash = .07;
      for (let i = 0; i < p.shots; i++) {
        const offset = Math.ceil(i/2) * (i%2 ? 1 : -1);
        this.shoot(p, p.angle + offset*.105, p.velocity, false, 4);
      }
      this.event('shot',p);
    } else if (p.reload < 0) p.reload = 0;
    input.tap = false;
  }

  moveEnemy(e, dt) {
    const p = this.player, x = p.x-e.x, y = p.y-e.y, d = Math.hypot(x,y) || 1;
    e.ox = e.x; e.oy = e.y;
    e.age += dt;
    e.flash = Math.max(0,e.flash-dt);
    e.angle = Math.atan2(y,x);
    let distance = e.speed*dt;
    if (e.type === 'shooter') {
      distance *= clamp((d-250)/24,-1,1);
      e.fire -= dt;
      if (e.fire <= 1e-8) {
        this.shoot(e,e.angle,260,true,6);
        e.fire += 2;
        this.event('hostile',e);
      }
    } else if (e.type === 'boss') {
      if (e.warn > 0) {
        e.warn = Math.max(0,e.warn-dt);
        if (!e.warn) e.rush = e.range / 850;
        return;
      }
      if (e.rush > 0) {
        const step = Math.min(e.rush,dt)*850;
        e.x += step*Math.cos(e.lock); e.y += step*Math.sin(e.lock);
        e.rush = Math.max(0,e.rush-dt);
        confine(e);
        return;
      }
      e.fire -= dt;
      e.charge -= dt;
      if (e.fire <= 0) {
        for (let i = 0; i < 16; i++) this.shoot(e, e.age + i*TAU/16, 215, true, 7);
        this.event('hostile',e);
        e.fire = 3.2;
      }
      if (e.charge <= 0) {
        e.warn = .95; e.lock = e.angle; e.charge = 5;
        // Stop at the first wall. Sliding along it would leave the warning lane.
        const endX = x > 0 ? W-e.r : e.r, endY = y > 0 ? H-e.r : e.r;
        e.range = Math.min(391, x ? (endX-e.x)*d/x : Infinity,
          y ? (endY-e.y)*d/y : Infinity);
        this.event('alert',e);
        return;
      }
    }
    e.x += x/d*distance; e.y += y/d*distance;
    confine(e);
  }

  separate() {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i+1; j < list.length; j++) {
        const b = list[j], dx = b.x-a.x, dy = b.y-a.y, r = a.r+b.r;
        const dd = dx*dx+dy*dy;
        if (dd >= r*r) continue;
        const d = Math.sqrt(dd), push = (r-d)*.85;
        const x = d ? dx/d*push : push, y = d ? dy/d*push : 0;
        const share = a.type === 'boss' ? 0 : b.type === 'boss' ? 1 : b.r/r;
        a.x -= x*share; a.y -= y*share;
        b.x += x*(1-share); b.y += y*(1-share);
      }
      confine(a);
    }
  }

  hurt(amount) {
    const p = this.player;
    if (p.dash > 0 || p.immune > 1e-8 || p.hp <= 0) return;
    p.hp = Math.max(0, p.hp-amount);
    p.immune = .5;
    this.event('hurt',p);
  }

  strike(e, damage) {
    if (e.hp <= 0) return;
    e.hp -= damage;
    e.flash = .09;
    if (e.hp > 0) return this.event('hit',e);
    this.kills++;
    const points = Math.round(e.score * this.player.bonus);
    this.score += points;
    this.player.xp += e.xp;
    this.event('kill',e,points);
  }

  projectiles(dt) {
    const list = this.bullets;
    let count = 0;
    for (const b of list) {
      b.ox = b.x; b.oy = b.y;
      b.x += b.vx*dt; b.y += b.vy*dt;
      if (b.enemy) {
        if (hitTime(b,this.player) <= 1) {
          this.hurt(b.damage);
          continue;
        }
      } else {
        let first = null, time = Infinity;
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          const t = hitTime(b,e);
          if (t <= 1 && t < time) { time = t; first = e; }
        }
        if (first) { this.strike(first,b.damage); continue; }
      }
      if (b.x >= 0 && b.x <= W && b.y >= 0 && b.y <= H) list[count++] = b;
    }
    list.length = count;
  }

  levelUp() {
    const p = this.player;
    if (p.xp < p.need) return;
    p.xp -= p.need;
    p.need = Math.ceil(100 * 1.25 ** p.level++);
    const pool = upgrades.filter(u => !u[4] || u[4](p));
    if (pool.length < 3) pool.push(['Windfall', '+1,000 points', 'cup', () => this.score += 1000]);
    this.options = [];
    while (this.options.length < 3)
      this.options.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
    this.state = 'upgrade';
    this.event('level');
  }

  choose(index) {
    if (this.state !== 'upgrade' || !this.options[index]) return;
    this.options[index][3](this.player);
    this.options = [];
    this.state = 'play';
    this.levelUp();
  }

  update(dt, input) {
    if (this.state !== 'play') return;
    this.time += dt;
    this.waveTime += dt;
    if (this.rest > 0) {
      this.rest = Math.max(0,this.rest-dt);
      if (this.rest < 1e-8) { this.rest = 0; this.nextWave(); }
    }
    if (this.pending.length && (this.spawnIn -= dt) < 1e-8) {
      this.spawn(this.pending.pop());
      this.spawnIn = Math.max(.19, .84 - this.wave*.045);
    }
    this.movePlayer(dt,input);
    for (const e of this.enemies) this.moveEnemy(e,dt);
    this.separate();
    this.projectiles(dt);
    const p = this.player;
    let alive = 0;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      this.enemies[alive++] = e;
      if (e.type !== 'shooter' && (p.x-e.x)**2+(p.y-e.y)**2 <= (p.r+e.r)**2)
        this.hurt(e.damage);
    }
    this.enemies.length = alive;
    p.dash = Math.max(0,p.dash-dt);
    if (p.hp <= 0) {
      this.state = 'over';
      this.event('over');
      return;
    }
    if (!this.left && !this.rest) {
      this.rest = 5;
      this.bullets.length = 0;
      this.event('clear');
    }
    this.levelUp();
  }
}
