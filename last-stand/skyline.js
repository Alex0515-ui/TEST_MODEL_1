'use strict';

// Draw the title screen once per resize at a low logical resolution.
// Integer scanlines keep angled silhouettes as sharp as the one-pixel lights.
function skyline(canvas) {
  const aspect = innerWidth / innerHeight;
  const portrait = aspect < 1.1;
  const h = canvas.height = Math.round(Math.max(360, 600 / Math.max(1.1,aspect)));
  const w = canvas.width = Math.round(h*aspect);
  const g = canvas.getContext('2d');
  let seed = 87364;
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const roll = n => Math.floor(random()*n);
  const pick = a => a[roll(a.length)];
  const X = Math.round(w*(portrait ? .765 : .716)), Y = Math.round(h*(portrait ? .52 : .414));
  const scale = Math.min(1.24,Math.max(.82,w/600),h/360);
  const radius = Math.round(106*scale), ground = Math.round(h*.812);
  function box(c,x,y,a,b) {
    g.fillStyle = c;
    g.fillRect(Math.round(x),Math.round(y),Math.round(a),Math.round(b));
  }
  function poly(c,...pts) {
    g.fillStyle = c;
    let top = Infinity, bottom = -Infinity;
    for (let i=1;i<pts.length;i+=2) {
      top = Math.min(top,pts[i]); bottom = Math.max(bottom,pts[i]);
    }
    for (let y=top; y<bottom; y++) {
      const cuts = [];
      for (let i=0,j=pts.length-2;i<pts.length;j=i,i+=2) {
        const y1 = pts[i+1], y2 = pts[j+1];
        if ((y1>y) !== (y2>y))
          cuts.push(Math.round(pts[i]+(y+.5-y1)*(pts[j]-pts[i])/(y2-y1)));
      }
      cuts.sort((a,b)=>a-b);
      for (let i=0;i<cuts.length;i+=2) g.fillRect(cuts[i],y,cuts[i+1]-cuts[i],1);
    }
  }
  function line(c,x,y,u,v) {
    const n = Math.max(Math.abs(u-x),Math.abs(v-y),1);
    for (let i=0;i<=n;i++) box(c,x+(u-x)*i/n,y+(v-y)*i/n,1,1);
  }
  function gradient(y,end,stops) {
    const grad = g.createLinearGradient(0,y,0,end);
    stops.forEach(([t,c])=>grad.addColorStop(t,c));
    return grad;
  }
  function glow(x,y,r,c) {
    const grad = g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,c); grad.addColorStop(1,c.slice(0,7)+'00');
    box(grad,x-r,y-r,2*r,2*r);
  }
  box(gradient(0,h,[[0,'#050b20'],[.24,'#201c40'],[.45,'#9e3861'],[.64,'#ff635e'],[.85,'#401539'],[1,'#090d20']]),0,0,w,h);
  glow(X,Y,radius*2.2,'#ff4848bd');
  for (let i=0;i<w*.52;i++) {
    const x=roll(w),y=roll(Y);
    box(pick(['#5475a9','#bc9aba','#dc7299','#516091']),x,y,1,1);
    if (i%29===0) {
      box('#b9e4ff',x-1,y,3,1);box('#b9e4ff',x,y-1,1,3);glow(x,y,5,'#60bcff88');
    }
  }
  // Thin illuminated cloud banks.
  for (let i=0;i<65;i++) {
    const x=roll(w),y=roll(Y+20)+20;
    const color= y<Y*.56 ? '#47264b70' : '#e14b6b76';
    for(let j=0;j<12;j++) box(color,x+roll(64)-32,y+roll(5),3+roll(50),1+roll(2));
    box('#fb6b8250',x+14,y+5,roll(45),1);
  }
  glow(X,Y,radius*1.36,'#ff5d4b');
  const sun = gradient(Y-radius,Y+radius,[[0,'#ffdb92'],[.32,'#ff9264'],[.57,'#ff6055'],[.86,'#ff2858'],[1,'#ff185c']]);
  for(let i=-radius;i<=radius;i++) {
    const span = Math.round(Math.sqrt(radius*radius-i*i)), t=(i+radius)/(2*radius);
    if (t>.38 && (i+radius)%Math.round(11*scale)<(t-.38)*14*scale) continue;
    box(sun,X-span,Y+i,span*2,1);
  }
  for(let i=0;i<42;i++) {
    const x=X+(roll(2)?1:-1)*(radius-18+roll(76)), y=Y+roll(96)-48;
    box('#ff766b77',x-25,y,roll(66),1);
  }
  // Distant aircraft and their engine trails.
  for(const [x,y,len] of [[X-152,Y-79,33],[X-115,Y-92,17],[X+117,Y-119,35],[X-202,Y-45,12]]) {
    for(let i=0;i<len;i++) box('rgba(255,133,136,'+(1-i/len)*.75+')',x+i,y-i*.43,2,1);
    box('#fff5ca',x-1,y,3,1); glow(x,y,6,'#ff734a96');
  }
  const dark = '#080d20', rim = '#fa5159', blue = '#28dce7';
  function beacon(x,y,c) {
    box(c,x-1,y,2,2);
    glow(x,y,7,c+'99');
    box('#fff9df',x,y,1,1);
  }
  function tower(x,y,b,layer) {
    const colors = ['#a43b61','#61254e','#321c3f','#13142f','#090e23'];
    const wall = colors[layer], side = ['#c64963','#843056','#482149','#241a39','#181633'][layer];
    const light = x < X ? x+b-1 : x;
    const antenna = 5+roll(31), ax=x+roll(b-4)+2;
    box(wall,x,y,b,ground-y+4);
    box(side,x<X ? x+b*.72 : x,y,b*.28,ground-y+4);
    box(wall,x+2,y-3,b-4,3);
    box(wall,ax-1,y-antenna*.48,3,antenna*.48);
    box(wall,ax,y-antenna,1,antenna);
    if (layer>1 && roll(3)) beacon(ax,y-antenna,rim);
    if (layer>1) {
      box(side,x,y,b,2);
      box('#f05c68',light,y,1,6+roll(17));
      for(let j=0;j<4;j++) box(wall,x+roll(b-3),y-1-roll(6),3,8);
    }
    const tint = layer<3 ? ['#eb5069','#fc8169','#f0476e'] : [blue,'#427da3','#ff566e','#ff976e','#ec3763'];
    for (let u=x+2;u<x+b-2;u+=4) {
      const c = pick(tint);
      for(let v=y+5;v<ground;v+=5) {
        if (roll(5)===0) box(c,u,v,roll(2)+1,1+roll(2));
        else if (roll(4)===0) box(side,u,v,2,2);
      }
    }
    if (layer>=3 && b>=15) {
      const neon = pick(tint);
      const a=x+3+roll(b-7);
      box(wall,a-1,y+6,4,50);
      box(neon,a,y+7,1,10+roll(36));
      box(neon,a+2,y+7,1,roll(20));
      glow(a,y+10,9,neon+'4f');
      for(let k=0;k<3;k++) {
        const top = y+roll(65)+9;
        box(wall,x-2,top,b+4,4);
        box(side,x-2,top,b+4,1);
      }
    }
  }
  for (let layer=0;layer<=3;layer++) {
    for (let x=-5;x<w;) {
      const width=6+roll(10+layer*5);
      const offset=Math.min(1,Math.abs(x-X)/160);
      tower(x, Math.round(ground-87+layer*14-roll(35)-offset*(27+layer*9)),width,layer);
      x+=width+roll(3);
    }
    glow(X,ground-38,155, ['#ff614c77','#ff493577','#ff344966','#ff314c48'][layer]);
  }
  // Communications spires framing the skyline.
  function spire(x,y,b) {
    tower(x+3,y-16,b-6,3);
    tower(x,y,b,4);
    box(dark,x+5,y-56,2,47);
    box(dark,x+5,y-72,1,21);
    box(dark,x+10,y-33,4,28);
    beacon(x+5,y-72,rim);
    box('#ff425e',x+4,y-12,2,57);
    box('#ff8880',x+7,y-9,1,42);
    for (let i=0;i<6;i++) box(dark,x+3,y+i*6,6,2);
    glow(x+4,y+9,20,'#ff315552');
    for(let i=1;i<=3;i++) box('#33c4db',x+b-7,y+31+i*5,4,2);
  }
  spire(X-151,ground-113,24);
  spire(X+Math.round(radius*1.18),ground-148,28);
  spire(X+Math.round(radius*1.6),ground-100,40);
  for(let i=0;i<3;i++) {
    const x=X+Math.round(radius*1.25);
    for(let u=0;u<w-x;u++) box(dark,x+u,ground-106+i*3+Math.sin(u/40)*24,1,1);
  }
  for(let i=0;i<11;i++) {
    const x=roll(w);
    tower(x,ground-roll(36)-8,15+roll(25),4);
  }

  // Rooftop, broken slabs, hanging conduits and reflected city light.
  box('#060a19',0,ground+11,w,h);
  for(let x=-10;x<w;x+=8) {
    const y=ground+5+roll(14);
    box('#111329',x,y,24,h-y);
    box('#4c2342',x,y,22,1);
    for(let i=0;i<4;i++) box('#070c1c',x,y+4+roll(55),roll(36),2+roll(8));
  }
  for(let i=0;i<58;i++) {
    const x=roll(w),y=ground+roll(37);
    poly(dark,x-16,y+10,x,y-5,x+20,y,x+30,y+17);
    line(pick(['#442440','#904056','#25203b']),x,y-5,x+15,y-1);
  }
  g.save();
  g.translate(X,ground);
  poly('#070b1a',-141,24,-110,9,-60,-1,57,-3,125,13,160,28,160,90,-141,90);
  poly('#35223c',-123,13,-67,-1,58,-3,111,8,20,5,-20,10);
  poly('#a83750',-98,7,-62,-2,50,-3,87,3,35,1,-15,3,-62,1);
  box('#ff835f',-62,-2,114,1);
  for(let i=0;i<90;i++) {
    const x=roll(207)-108,y=roll(13)+Math.round(Math.max(0,Math.abs(x)-54)*.19);
    box(pick(['#080b1c','#080b1c','#532845','#201633','#f55458']),x,y,roll(28)+1,1+roll(2));
  }
  for(let i=0;i<40;i++) {
    const x=roll(285)-141;
    if(Math.abs(x)<53) continue;
    const y=Math.round((Math.abs(x)-55)*.19+roll(11)),a=3+roll(10);
    poly('#090c1c',x-a,y+6,x-1,y-a,x+5,y-a+2,x+a,y+9);
    line('#6a2b48',x-1,y-a,x+5,y-a+2);
  }
  poly('#15142a',-100,30,-54,14,90,15,68,29,-67,33);
  line('#512445',-54,14,90,15);
  for(let i=0;i<6;i++) poly('#302039',15+i*7,24,21+i*7,17,25+i*7,17,19+i*7,24);
  for(let i=0;i<4;i++) box('#13c1d2',-42+i*5,21,3,1);
  glow(-33,21,14,'#0ec2f342');
  g.restore();

  // Paint the operator in local pixel coordinates.
  const s = Math.min(1.25,scale);
  g.save();
  g.translate(X,ground-1-Math.round(169*s));
  g.scale(s,s);
  const ink='#050a19',deep='#10152c',metal='#212544',edge='#434368',teal='#116382',
    ice='#51fbff', hot='#ff945c',red='#ff344d',wine='#981637',shade='#50132e';
  const P=poly,B=box,L=line;
  // Far leg and boot
  P(ink,-8,81,19,79,26,101,28,115,32,120,31,132,37,153,46,159,48,166,42,169,16,169,14,160,15,151,8,133,7,119,-5,101);
  P(metal,5,93,18,86,24,105,24,113,15,116);
  P(deep,8,98,13,100,18,115,12,112);
  P(edge,17,90,21,96,24,109,21,105);
  P(wine,20,86,26,104,27,114,24,110);
  P(hot,23,94,28,107,28,114,26,110);
  P(metal,12,121,23,117,30,120,29,128,21,133,15,129);
  P(deep,14,125,21,128,28,124,25,130,19,132);
  L(red,22,117,29,120);B(hot,30,120,1,7);
  P(metal,17,136,27,131,31,142,30,153,24,153);
  P(deep,20,138,25,136,27,148,25,152);
  L(red,30,131,36,153);L(hot,32,135,36,151);
  P(metal,19,157,30,154,35,155,41,160,25,160);
  L(red,35,154,44,159);B(hot,43,160,3,1);B(edge,18,164,25,1);
  // Near leg
  P(ink,-21,79,7,88,-3,109,-14,126,-15,136,-24,156,-23,166,-26,170,-52,170,-52,164,-41,155,-35,134,-34,120,-29,114,-29,99);
  P(deep,-22,88,-3,98,-15,117,-29,112);
  P(metal,-24,90,-13,94,-18,104,-28,102);
  P(edge,-24,91,-17,93,-23,94,-27,100);
  P(teal,-24,87,-19,89,-26,96,-28,109,-30,103);
  L(blue,-25,89,-29,101);
  P(ink,-27,104,-14,106,-13,111,-27,109);
  P(metal,-27,113,-16,118,-20,123,-32,119);
  P(edge,-28,113,-22,115,-30,116,-33,121);
  P(deep,-33,123,-22,127,-21,134,-26,147,-36,145);
  P(metal,-34,123,-29,126,-28,132,-36,146,-38,143);
  L(teal,-33,122,-39,146);L(blue,-34,125,-36,135);
  L(wine,-13,119,-17,135);L(red,-19,138,-24,153);
  P(metal,-38,151,-26,154,-28,158,-42,157);
  P(deep,-41,158,-32,160,-35,164,-50,165);
  L(teal,-44,158,-51,164); B(metal,-49,166,22,1);B(red,-25,161,1,5);
  // Torso, belt and armored back
  P(ink,-14,29,9,24,25,38,24,58,17,67,20,86,9,96,-17,95,-25,85,-21,63,-31,43);
  P(deep,-21,36,4,30,20,40,14,68,-9,79,-20,65);
  P(metal,-6,37,6,34,18,41,13,48,2,50);
  P(edge,3,35,11,36,17,41,12,40);
  P(ink,-19,51,9,54,16,49,13,66,-10,74,-18,68);
  for(let i=0;i<3;i++) P(metal,-7,60+i*6,12,54+i*6,10,58+i*6,-7,64+i*6);
  P(metal,-19,73,-8,79,15,73,17,78,-6,85,-19,80);
  B(ink,-21,81,40,8);B(edge,-16,81,16,1);B(wine,12,80,4,5);
  for(let i=0;i<3;i++) {
    B(deep,-19+i*10,83,8,8);B(metal,-19+i*10,83,8,3);B(edge,-18+i*10,83,5,1);
  }
  // Compact power pack
  P(ink,-28,32,-8,31,1,38,2,60,-8,70,-26,65,-32,53);
  P(metal,-26,34,-10,33,-3,39,-4,56,-11,63,-26,57);
  P(deep,-24,39,-13,36,-7,41,-9,59,-24,54);
  P(edge,-26,35,-13,33,-19,38,-26,40);
  B(ink,-23,41,14,10);B(teal,-21,42,10,6);B(ice,-20,42,8,3);
  B(blue,-20,47,5,1);glow(-16,44,13,'#00faff66');
  for(let j=0;j<3;j++) B(ink,-22+j*4,54,2,5);
  L(teal,-27,35,-30,50);
  // Left arm and glove
  P(ink,-26,37,-39,44,-41,55,-37,66,-43,83,-41,96,-33,101,-26,94,-28,85,-21,68,-23,49);
  P(metal,-28,39,-37,45,-40,54,-30,59,-25,56,-23,44);
  P(edge,-28,39,-36,45,-39,53,-35,52,-31,45,-24,42);
  L(ice,-29,39,-37,45);L(blue,-37,46,-40,54);
  P(deep,-32,47,-26,45,-28,55,-35,53);
  L(blue,-37,55,-32,57);B(teal,-31,57,3,1);
  P(metal,-36,60,-28,63,-31,69,-38,67);
  P(metal,-38,68,-30,72,-34,85,-41,82);
  P(teal,-39,68,-36,70,-41,82,-42,79);
  L(ice,-39,69,-42,79);L(red,-29,78,-31,86);
  B(deep,-40,86,9,7);B(edge,-40,86,8,2);B(teal,-41,90,2,4);
  for(let i=0;i<3;i++) B(metal,-39+i*3,94,2,3);
  // Angled sidearm
  g.save(); g.translate(33,88);g.rotate(.91);
  P(ink,-12,-12,-5,-16,5,-16,10,-13,38,-13,42,-10,50,-10,50,-2,41,-2,36,3,17,3,14,8,8,8,5,4,0,13,-7,12,-6,0,-12,-3);
  B(metal,-4,-12,41,6);B(edge,11,-12,23,2);B(wine,14,-13,24,1);
  B(hot,17,-13,19,1);B(ink,3,-10,16,3);B(red,6,-10,9,1);
  for(let i=0;i<4;i++) B(ink,22+i*4,-9,2,3);
  B(metal,41,-9,7,3);B(hot,43,-10,6,1);B(edge,34,-4,5,2);
  B(deep,14,0,18,2);B(blue,14,-4,8,1);
  g.restore();
  // Right arm
  P(ink,13,36,23,34,30,39,34,51,31,60,34,68,39,81,36,93,28,96,22,90,21,81,15,68,13,55);
  P(metal,16,38,22,36,29,40,32,51,24,56,16,54,13,44);
  P(edge,17,38,22,36,28,40,30,46,23,42,15,44);
  P(deep,18,46,26,44,30,50,24,53,18,52);
  L(hot,23,36,29,40);L(hot,29,40,33,51);L(red,32,52,26,56);
  P(metal,20,59,29,57,32,65,22,68);
  P(metal,24,70,32,68,37,80,28,84);
  P(edge,29,70,32,69,35,79,32,79);
  L(hot,32,68,38,80);L(red,30,58,33,65);
  P(deep,26,86,35,84,35,91,30,94,25,91);B(edge,27,86,7,2);B(red,35,85,1,5);
  // Helmet silhouette and visor
  P(ink,-10,26,-16,17,-14,7,-8,1,4,0,13,4,17,11,16,17,18,20,14,27,6,30,4,34,-9,31);
  P(metal,-14,14,-13,7,-6,2,5,2,12,6,14,11,1,10,-5,16);
  P(edge,-11,8,-6,3,4,2,10,5,2,5,-4,8);
  P(teal,-15,14,-13,7,-7,2,-3,2,-10,8,-11,16);
  L(ice,-13,7,-7,2);B(ice,-7,1,7,1);B(hot,4,1,4,1);
  L(hot,8,2,13,5);L(hot,13,5,16,11);
  P(deep,-11,16,-4,13,0,16,-2,24,-9,25);
  B(metal,-9,15,6,7); B(teal,-8,16,3,4);B(blue,-8,16,2,2);
  P(teal,1,14,16,11,15,17,9,20,4,19);
  P(ice,2,14,16,12,15,15,7,17);
  B('#ffffff',10,13,6,1);glow(12,15,11,'#30f6ff65');
  P(metal,5,21,14,18,16,21,13,26,9,27);
  L(hot,16,19,13,26);B(red,11,26,3,1);
  B(ink,10,21,1,4);B(ink,12,20,1,4);
  // Wind-torn scarf
  P(shade,-5,33,-25,28,-48,32,-73,30,-96,21,-120,23,-140,31,-119,27,-97,29,-74,42,-53,45,-30,35);
  P(red,-4,31,-24,26,-49,30,-69,27,-94,18,-118,21,-140,31,-117,24,-99,24,-75,35,-52,38,-30,33);
  P('#ff7253',-28,27,-50,31,-71,28,-94,20,-112,21,-94,18,-66,27,-49,29);
  P(wine,-19,32,-45,40,-62,55,-90,61,-109,57,-93,65,-62,63,-39,47,-22,42);
  P(red,-20,32,-49,41,-69,56,-86,60,-111,56,-92,62,-65,60,-43,44);
  P(red,-63,29,-87,29,-103,34,-117,34,-104,36,-85,32);
  P(wine,-16,22,-5,26,10,27,14,32,5,37,-13,35,-21,30);
  P(red,-15,22,0,26,12,26,14,30,3,32,-10,30,-19,27);
  P('#ff815d',-15,22,1,26,12,26,8,28,-6,26);
  L(red,-17,31,-5,35);
  g.restore();

  // Leave a quiet region for the menu typography.
  const fade = g.createLinearGradient(0,0,w,0);
  [[0,'#050b1afc'],[.24,'#070d20f2'],[.4,'#080d20cf'],[.53,'#090e214a'],[.65,'#0b0d2000']].forEach(a=>fade.addColorStop(...a));
  box(fade,0,0,w,h);
  box(gradient(h*.85,h,[[0,'#05081800'],[1,'#040815dd']]),0,h*.85,w,h);
  for (let i=0;i<165;i++) {
    const x=roll(w), y=roll(h);
    if(x>X-44 && x<X+42 && y>ground-175 && y<ground) continue;
    if (x<w*.46 && y>h*.16 && y<h*.86) continue;
    box(pick(['#ff6558','#79354c','#354568','#9b4352']),x,y,roll(2)+1,1);
    if (i%7===0) glow(x,y,4,'#ff304582');
  }
}

// Custom cut lettering, with a reproducible chipped paint texture.
function titleArt(canvas) {
  const ctx = canvas.getContext('2d');
  const letters = {
    L:'M0 0H24V68H70V88H0Z',
    A:'M0 88V12L12 0H58L70 12V88H47V59H23V88Z M23 19V41H47V19Z',
    S:'M0 12L12 0H70V20H24V34H60L70 44V76L58 88H0V68H46V54H10L0 44Z',
    T:'M0 0H70V20H47V88H23V20H0Z',
    N:'M0 88V0H24L48 45V0H70V88H47L22 42V88Z',
    D:'M0 88V0H55L70 15V73L55 88Z M23 20V68H43L47 64V24L43 20Z'
  };
  ctx.scale(2,2);
  ctx.transform(1,0,-.15,1,32,3);
  function row(str, y, c, edge) {
    for(let i=0;i<str.length;i++) {
      ctx.save();
      ctx.translate(i*77,y);
      const path = new Path2D(letters[str[i]]);
      ctx.fillStyle = edge;
      ctx.translate(0,5);ctx.fill(path,'evenodd');ctx.translate(0,-5);
      ctx.fillStyle = c;
      ctx.fill(path,'evenodd');
      ctx.restore();
    }
  }
  row('LAST',0,'#f6f7f2','#8e9bae');
  for(let i=0;i<3;i++) {
    ctx.save();
    ctx.translate(318+i*23,0);
    ctx.transform(1,0,-.23,1,0,0);
    ctx.fillStyle = ['#ff4259','#fe3954','#fa2b50'][i];
    ctx.fillRect(0,0,15,88);
    ctx.restore();
  }
  row('STAND',100,'#44f8df','#0a909c');
  let seed = 93;
  const rand = () => (seed = seed*16807%2147483647)/2147483647;
  for (let i=0;i<1550;i++) {
    const x = rand()*380, y = rand()*194;
    const size = rand()**5*1.6+.17;
    ctx.clearRect(x,y,size*(i%19===0?7:1.5),size*.73);
    if (i%4===0) ctx.clearRect(x+1.7,y-1,.55,.5);
  }
  for(const [x,y,len] of [[-2,61,32],[69,79,21],[223,13,27],[343,124,42],[4,135,29],[146,169,23]])
    ctx.clearRect(x,y,len,1.55);
}
