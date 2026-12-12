'use strict';

const aqua = '#46ffe6', pink = '#ff4769', navy = '#060b1e';
function polygon(c,color,...points) {
  c.fillStyle=color;
  c.beginPath();
  c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  c.closePath(); c.fill();
}
function circle(c,color,x,y,r,width=0,from=0,to=TAU) {
  c.beginPath();c.arc(x,y,r,from,to);
  if(width) { c.lineWidth=width;c.strokeStyle=color;c.stroke(); }
  else { c.fillStyle=color;c.fill(); }
}
function rect(c,color,x,y,w,h) { c.fillStyle=color;c.fillRect(x,y,w,h); }
function halo(c,x,y,r,color) {
  const grad=c.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,color);grad.addColorStop(1,color.slice(0,7)+'00');
  rect(c,grad,x-r,y-r,r*2,r*2);
}
function surface(w,h) {
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  return canvas.getContext('2d');
}

function floorArt() {
  const c=surface(W*2,H*2);
  c.scale(2,2);
  rect(c,'#091024',0,0,W,H);
  halo(c,W/2,H/2,755,'#122c46');
  for(let i=0;i<1250;i++) {
    const x=Math.random()*W, y=Math.random()*H;
    rect(c,'#2233525c',x,y,Math.random()*4,.8);
  }
  for(let y=0;y<H;y+=40) {
    for(let x=0;x<W;x+=40) {
      if((x+y)%80) rect(c,'#0a12230c',x,y,40,40);
      rect(c,'#1d34526b',x,y,40,1);rect(c,'#1d34526b',x,y,1,40);
      if(x%160===0 && (y-40)%160===0) {
        rect(c,'#2b4864',x-3,y,7,1);rect(c,'#2b4864',x,y-3,1,7);
      }
    }
  }
  c.save();c.translate(W/2,H/2);
  circle(c,'#1c3b54',0,0,122,2);
  for(let i=0;i<60;i++) {
    rect(c,'#23435c',-1,-118,2,i%5?3:8);
    c.rotate(TAU/60);
  }
  for(let i=0;i<4;i++) {
    circle(c,'#1f4159',0,0,100,3,.06,1.5);
    polygon(c,'#1c3a54',-6,-131,0,-124,6,-131);
    c.rotate(TAU/4);
  }
  for(let i=-1;i<=1;i++)
    polygon(c,'#1b3951',-19+i*26,38,-2+i*26,38,19+i*26,-38,2+i*26,-38);
  c.restore();
  for(let side=0;side<4;side++) {
    const length=side%2 ? H : W;
    c.save();
    c.translate([0,W,W,0][side],[0,0,H,H][side]);c.rotate(side*TAU/4);
    rect(c,'#04081a',0,0,length,14);
    rect(c,'#1b3551',0,14,length,1);
    rect(c,'#1e3a54',0,27,length,1);
    for(let x=0;x<length;x+=80) {
      polygon(c,'#1c2d49',x+2,2,x+78,2,x+70,12,x+10,12);
      rect(c,'#364260',x+8,3,64,1);
      rect(c,navy,x+16,6,48,4);
      rect(c,'#344968',x+19,7,42,1);
      if((x/80)%3===1) {
        rect(c,'#20bcbc',x+19,7,42,2);
        halo(c,x+40,6,40,'#14f7ec30');
      }
      for(let k=0;k<8;k++) rect(c,'#263c59',x+k*10,17,2,k%4?2:5);
    }
    for(const x of [40,length-180]) {
      for(let j=x;j<x+100;j+=10) polygon(c,'#78415b',j,16,j+6,16,j+11,24,j+5,24);
      polygon(c,'#162740',x,28,x+96,28,x+82,42,x+12,42);
      for(let j=x+19;j<x+76;j+=8) rect(c,'#0a1227',j,32,6,5);
    }
    c.restore();
  }
  for(const x of [0,W]) for(const y of [0,H]) {
    c.save();c.translate(x,y);c.scale(x?-1:1,y?-1:1);
    polygon(c,'#070c20',0,0,66,0,0,66);
    polygon(c,'#24344e',2,2,58,2,2,58);
    polygon(c,'#0f1932',6,6,45,6,6,45);
    polygon(c,'#dc4760',10,10,28,10,10,28);
    halo(c,14,14,44,'#ff284044');
    c.restore();
  }
  return c.canvas;
}

function sprite(type,flash=false) {
  const size=type==='boss'?160:96;
  const c=surface(size*2,size*2);
  c.scale(2,2);c.translate(size/2,size/2);
  const color=kinds[type]?.color || aqua;
  const P=(...args)=>polygon(c,...args), B=(...args)=>rect(c,...args), O=(...args)=>circle(c,...args);
  halo(c,0,0,size/2,color+'40');
  O('#04071890',-2,4,(kinds[type]?.r || 17)+2);
  if(type==='player') {
    P('#ed3454',-9,-7,-29,-12,-22,-4,-31,0,-13,2);
    for(const sign of [-1,1]) {
      c.save();c.scale(1,sign);
      P(navy,-13,7,-6,13,8,14,19,7,15,2,-8,1);
      P('#5489aa',-9,9,0,16,8,16,14,10,10,5,-7,3);
      P('#ebf6ff',-10,8,-5,15,4,16,8,10,3,6);
      B(aqua,-6,10,7,2);B(navy,9,6,6,4);
      c.restore();
    }
    B(navy,8,-5,25,10);B('#76a5b9',10,-4,19,8);
    B('#e3ffff',12,-3,14,2);B('#17263b',16,-1,15,3);
    B(aqua,26,-3,3,6);B('#eaffff',31,-3,2,6);
    O(navy,-3,0,14);O('#7faec6',-3,0,12);
    P('#efffff',-14,-4,-9,-11,0,-11,6,-7,7,6,0,10,-7,9,-14,4);
    P('#13253e',-2,-10,6,-9,11,-4,11,4,5,10,-2,9,1,3,1,-4);
    P(aqua,3,-8,8,-5,9,4,3,8,5,2,5,-3);
    B('#6789a8',-12,-3,6,6);B(navy,-10,-2,4,4);
    halo(c,7,0,12,'#18fffb77');
  } else if(type==='hunter') {
    P('#681f42',-17,-5,-9,-14,8,-14,16,0,7,13,-10,13);
    for (const s of [1,-1]) {
      c.save();c.scale(1,s);
      P(color,-17,2,-11,13,2,17,16,9,1,10,-9,4);
      P('#ff9a93',-7,13,3,14,16,9,3,16);
      P('#b72b53',-11,2,-6,8,6,9,11,5,9,1);
      P(navy,-7,1,0,8,11,6,15,0);
      P('#ff415d',0,0,3,5,10,4,12,0);
      c.restore();
    }
    O('#fff9cb',7,0,3); B('#ff8d83',-12,-2,5,4);
  } else if(type==='runner') {
    P('#743144',-14,-11,16,0,-14,11,-6,0);
    P(color,-14,-12,16,0,-14,12,-4,0);
    P(navy,-9,-8,9,0,-9,8,-3,0);
    P('#fffac2',0,-4,11,0,0,4,4,0);
    P('#ff7c39',-21,-8,-9,0,-21,8,-16,0);
  } else if(type==='tank') {
    P('#3a2657',-21,-17,-13,-24,15,-24,24,-15,24,15,15,24,-13,24,-21,17);
    for(let i=0;i<4;i++) {
      P(color,-22,-13,-14,-22,-8,-22,-8,-15,-15,-8,-22,-8);
      P('#7145ae',-22,-7,-16,-7,-16,7,-22,7);
      B('#e9afff',-22,-5,2,10);B(navy,-17,-6,3,12);
      c.rotate(TAU/4);
    }
    O(navy,0,0,14);O(color,0,0,10,2);
    P('#7e39da',-8,0,0,-8,8,0,0,8);B('#faeeff',0,-5,4,10);
  } else if(type==='shooter') {
    O('#581849',0,0,15);O(navy,0,0,12);
    for(let i=0;i<3;i++) {
      P(color,21,0,10,-8,13,0,10,8);
      P('#ab397e',14,0,11,7,15,4);
      O(color,0,0,14,2,.32,1.74);
      c.rotate(TAU/3);
    }
    O('#b5226b',0,0,8);O('#fff',2,0,5);O(color,3,0,3);
  } else {
    O('#451331',0,0,50);O(navy,0,0,43);O('#ff844f',0,0,32,3);
    for(let i=0;i<8;i++) {
      P('#901b45',26,-8,45,-17,56,-11,61,0,48,13,35,11);
      P(color,31,-6,45,-16,56,-10,60,0,51,-5,38,0);
      P('#301734',34,2,49,-9,55,-3,48,8,39,10);
      B('#ffad64',39,1,11,3);
      P(color,16,0,27,-8,32,0,27,8);
      c.rotate(TAU/8);
    }
    O(navy,0,0,21);O(color,0,0,17,2);O(color,0,0,12);O('#fff898',3,0,7);
    halo(c,2,0,30,'#ff8b3dbd');
  }
  if(flash) {
    c.globalCompositeOperation='source-atop';
    rect(c,'#ffffffbb',-size/2,-size/2,size,size);
  }
  return c.canvas;
}

class Renderer {
  constructor(canvas) {
    this.canvas=canvas;
    this.c=canvas.getContext('2d',{alpha:false});
    this.floor=floorArt();
    this.sprites={player:sprite('player')};
    for(const type of Object.keys(kinds)) {
      this.sprites[type]=sprite(type);
      this.sprites[type+'Lit']=sprite(type,true);
    }
    this.reset();
  }
  reset() {
    this.effects=[];
    this.shake=0;
  }
  resize(dpr) {
    const bounds=this.canvas.getBoundingClientRect();
    this.canvas.width=Math.round(bounds.width*dpr);
    this.canvas.height=Math.round(bounds.height*dpr);
  }
  event(name,o,points) {
    const fx=this.effects;
    if(name==='trail') {
      fx.push({kind:'ghost',x:o.x,y:o.y,angle:o.angle,t:.16,max:.16});
      return;
    }
    if(!['kill','hurt','hit','dash','hostile'].includes(name)) return;
    const boss=name==='kill' && o.type==='boss';
    const color=o.color || (name==='hurt'?pink:aqua);
    if(name==='hurt' || boss) this.shake=boss?.5:.22;
    if(name==='kill') {
      fx.push({kind:'points',x:clamp(o.x,34,W-34),y:Math.max(58,o.y-12),
        text:'+'+points,color:boss?'#ffcc67':'#b2ffef',t:.62,max:.62});
    }
    const n=boss?90:name==='kill'?18:name==='hostile'?0:6;
    if(name==='kill' || name==='dash' || name==='hostile')
      fx.push({kind:'ring',x:o.x,y:o.y,t:.32,max:.32,color,r:o.r});
    for(let i=0;i<n && fx.length<650;i++) {
      const a=Math.random()*TAU,v=(boss?430:210)*Math.random()+30;
      const t=.12+Math.random()*.28;
      fx.push({kind:'spark',x:o.x,y:o.y,t,max:t,color:i%4?color:'#ffffff',
        dx:v*Math.cos(a),dy:v*Math.sin(a)});
    }
  }
  tick(dt) {
    this.shake=Math.max(0,this.shake-dt);
    let count=0;
    for(const f of this.effects) {
      f.t-=dt;
      if(f.t<=0) continue;
      if(f.kind==='spark') {
        f.x+=f.dx*dt;f.y+=f.dy*dt;
        f.dx*=1-dt*4;f.dy*=1-dt*4;
      }
      this.effects[count++]=f;
    }
    this.effects.length=count;
  }
  stamp(type,x,y,angle) {
    const c=this.c, img=this.sprites[type],size=img.width/2;
    c.save();c.translate(x,y);c.rotate(angle);
    c.drawImage(img,-size/2,-size/2,size,size);c.restore();
  }
  draw(game,input) {
    const c=this.c,p=game.player;
    c.setTransform(c.canvas.width/W,0,0,c.canvas.height/H,0,0);
    c.save();
    if(this.shake) {
      rect(c,navy,0,0,W,H);
      c.translate((Math.random()-.5)*this.shake*37,(Math.random()-.5)*this.shake*37);
    }
    c.drawImage(this.floor,0,0,W,H);
    for(const e of game.enemies) {
      if(e.warn) {
        c.save();c.translate(e.x,e.y);c.rotate(e.lock);
        rect(c,'#ff375438',0,-50,e.range,100);
        rect(c,'#ff6176',0,-50,e.range,2);rect(c,'#ff6176',0,48,e.range,2);
        rect(c,'#ff617678',0,-2,e.range,4);
        for(let x=60;x<e.range;x+=54) polygon(c,'#ff9a8377',x,-21,x+14,0,x,21,x+6,0);
        circle(c,pink,e.range,0,50,2);
        c.restore();
      } else if(e.type==='shooter' && e.fire<.45) {
        c.save();c.translate(e.x,e.y);c.rotate(e.angle);
        rect(c,'#ff66cb55',0,-1,360,2);c.restore();
      }
    }
    for(const f of this.effects) {
      c.globalAlpha=f.t/f.max;
      if(f.kind==='ring') circle(c,f.color,f.x,f.y,f.r*(2.8-1.8*c.globalAlpha),2);
      else if(f.kind==='ghost') this.stamp('player',f.x,f.y,f.angle);
      else if(f.kind==='points') {
        c.fillStyle=f.color;c.font='bold 15px Consolas,monospace';c.textAlign='center';
        c.fillText(f.text,f.x,f.y-34*(1-c.globalAlpha));
      } else rect(c,f.color,f.x,f.y,3,3);
    }
    c.globalAlpha=1;
    for(const e of game.enemies) {
      this.stamp(e.type+(e.flash?'Lit':''),e.x,e.y,e.warn||e.rush?e.lock:e.angle);
      if(e.type==='boss') {
        if(e.fire<.7) circle(c,'#ffad73',e.x,e.y,57+18*e.fire,3);
        if(e.warn) circle(c,pink,e.x,e.y,54+e.warn*42,4);
      } else if(e.hp<e.max) {
        rect(c,navy,e.x-e.r,e.y-e.r-10,e.r*2,4);
        rect(c,e.color,e.x-e.r,e.y-e.r-10,e.r*2*e.hp/e.max,3);
      }
    }
    for(const b of game.bullets) {
      c.save();c.translate(b.x,b.y);c.rotate(b.angle);
      const col=b.enemy?'#ff3859':aqua;
      polygon(c,col+'68',b.enemy?-22:-32,0,0,-b.r,0,b.r);
      if(b.enemy) {
        circle(c,'#ff335443',0,0,b.r+5);
        circle(c,col,0,0,b.r+1);circle(c,'#fff3b1',0,0,b.r-2);
      } else {
        rect(c,'#23e4ff99',-14,-3,18,6);rect(c,'#efffff',-11,-1.6,15,3.2);
      }
      c.restore();
    }
    if(p.immune>0 || p.dash) circle(c,p.dash?aqua:'#ffa6bd',p.x,p.y,24+Math.sin(game.time*50)*2,2);
    this.stamp('player',p.x,p.y,p.angle);
    if(p.flash>0) {
      c.save();c.translate(p.x,p.y);c.rotate(p.angle);
      c.globalAlpha=p.flash/.07;
      halo(c,34,0,30,'#22ffffba');
      polygon(c,'#edfff3',32,0,43,-8,39,-2,58,0,39,3,43,8);
      c.restore();
    }
    if(p.cd>0) circle(c,aqua,p.x,p.y,28,2,Math.PI/2,Math.PI/2+TAU*(1-p.cd/p.cooldown));
    c.restore();
    if(p.immune>.18) {
      c.globalAlpha=(p.immune-.18)*1.8;
      c.strokeStyle=pink;c.lineWidth=13;c.strokeRect(0,0,W,H);
      rect(c,'#ff174736',0,0,W,H);c.globalAlpha=1;
    }
    if(game.state==='play') {
      c.save();c.translate(input.mx,input.my);
      circle(c,navy,0,0,10,3);circle(c,'#dcfff6',0,0,10,1.4);
      for(let j=0;j<4;j++) { rect(c,aqua,6,-1,10,2);c.rotate(Math.PI/2); }
      circle(c,'#ffffff',0,0,1.7);c.restore();
    }
  }
}
