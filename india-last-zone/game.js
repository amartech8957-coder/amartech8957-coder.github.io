'use strict';
const $=id=>document.getElementById(id),TAU=Math.PI*2,W=9000,R=16,TOTAL=30,MAXP=12,SQUAD=6;
const GUNS={
 pistol:{n:'Pistol',dmg:16,gap:.34,mag:12,rel:1.1,spd:800,spr:.04,pel:1,range:460,col:0xcfd6da},
 rifle:{n:'Rifle',dmg:15,gap:.11,mag:30,rel:1.8,spd:1000,spr:.05,pel:1,range:620,col:0xffb02e},
 shotgun:{n:'Shotgun',dmg:11,gap:.8,mag:5,rel:2,spd:750,spr:.2,pel:7,range:270,col:0xff5a4f},
 sniper:{n:'Sniper',dmg:75,gap:1.3,mag:5,rel:2.3,spd:1500,spr:.008,pel:1,range:1000,col:0x6fd0ff}};
const DIFF={easy:{spr:.2,react:.8,dmg:.5},normal:{spr:.11,react:.45,dmg:.75},hard:{spr:.05,react:.2,dmg:1}};
const opt={gfx:'med',diff:'normal',name:'',look:'soldier',sens:100,size:100,assist:'on'};
try{Object.assign(opt,JSON.parse(localStorage.getItem('blz')||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem('blz',JSON.stringify(opt))}catch(e){}};
const rnd=(a,b)=>a+Math.random()*(b-a),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const num=(v,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):0;

/* ---------- world state (host simulates, guests mirror) ---------- */
let walls=[],floors=[],props=[],bushes=[],loot=[],ents=[],shots=[],zone=null,myId=0,role='solo',state='menu',yaw=0,nextId=1,lootVer=0;
const me=()=>ents[myId];
const LC=20,LN=W/LC,land=new Uint8Array(LN*LN);
for(let j=0;j<LN;j++){const y=(j+.5)*LC,xs=[];
 for(let i=0;i<INDIA.length;i++){const[ax,ay]=INDIA[i],[bx,by]=INDIA[(i+1)%INDIA.length];if((ay>y)!==(by>y))xs.push(ax+(y-ay)/(by-ay)*(bx-ax))}
 xs.sort((p,q)=>p-q);for(let k=0;k+1<xs.length;k+=2)for(let i=Math.ceil(xs[k]/LC-.5);i<=Math.floor(xs[k+1]/LC-.5);i++)land[j*LN+i]=1}
const onLand=(x,y)=>x>=0&&y>=0&&x<W&&y<W&&land[(y/LC|0)*LN+(x/LC|0)]===1;
const CS=200,CN=Math.ceil(W/CS);let cells=[];
function index(o,x0,y0,x1,y1){for(let j=Math.max(0,(y0-40)/CS|0);j<=Math.min(CN-1,(y1+40)/CS|0);j++)for(let i=Math.max(0,(x0-40)/CS|0);i<=Math.min(CN-1,(x1+40)/CS|0);i++)(cells[j*CN+i]||(cells[j*CN+i]=[])).push(o)}
function buildGrid(){cells=[];for(const w of walls)index(w,w.x,w.y,w.x+w.w,w.y+w.h);for(const p of props)index(p,p.x-p.r,p.y-p.r,p.x+p.r,p.y+p.r)}
function solid(x,y,r){const c=cells[(y/CS|0)*CN+(x/CS|0)];if(!c)return false;
 for(const o of c){if(o.w){const cx=Math.max(o.x,Math.min(x,o.x+o.w)),cy=Math.max(o.y,Math.min(y,o.y+o.h));if((x-cx)**2+(y-cy)**2<r*r)return true}
  else if((x-o.x)**2+(y-o.y)**2<(r+o.r)**2)return true}
 return false}
// waiting lobby: a deck in the Arabian Sea, walkable only before the plane leaves
const ARENA={x:1100,y:7000,r:380},PLANE_H=900;
const inArena=(x,y,r)=>zone!==null&&zone.ph==='wait'&&Math.hypot(x-ARENA.x,y-ARENA.y)<ARENA.r-r;
// water is open for swimming; only walls, trees, rocks and the edge of the world stop you
const blocked=(x,y,r)=>zone!==null&&zone.ph==='wait'?!inArena(x,y,r):x<r||y<r||x>W-r||y>W-r||solid(x,y,r);
const swimming=e=>e.st==='ground'&&zone.ph!=='wait'&&!onLand(e.x,e.y);
function spot(r){let x,y,i=0;do{x=rnd(80,W-80);y=rnd(80,W-80)}while((!onLand(x,y)||solid(x,y,r))&&++i<300);return{x,y}}
const drop=(x,y,o)=>{if(blocked(x,y,8)){const q={x,y};unstick(q);x=q.x;y=q.y}loot.push({i:nextId++,x,y,...o});lootVer++};
const gunItem=()=>{const r=Math.random();return{t:'gun',g:r<.45?'rifle':r<.7?'shotgun':r<.85?'sniper':'pistol'}};
function house(x,y,w,h){const t=14,d=80,hw=(w-d)/2,hh=(h-d)/2;floors.push({x,y,w,h});
 walls.push({x,y,w:hw,h:t},{x:x+w-hw,y,w:hw,h:t},{x,y:y+h-t,w:hw,h:t},{x:x+w-hw,y:y+h-t,w:hw,h:t},
 {x,y,w:t,h:hh},{x,y:y+h-hh,w:t,h:hh},{x:x+w-t,y,w:t,h:hh},{x:x+w-t,y:y+h-hh,w:t,h:hh});
 drop(x+w/2-30,y+h/2,gunItem());drop(x+w/2+30,y+h/2,Math.random()<.5?{t:'med'}:{t:'ammo'})}
const weapon=k=>({k,ammo:GUNS[k].mag});
const ally=(a,b)=>a.team===b.team;
const fighter=(p,bot,name,look)=>({team:'',st:'ground',h:0,drop:0,look,x:p.x,y:p.y,bot,name,hp:100,a:rnd(0,TAU),guns:[weapon('pistol')],cur:0,res:60,med:1,cool:0,rel:0,heal:0,flash:0,dead:false,kills:0,
 input:{mx:0,my:0,a:0,fire:false},tx:p.x,ty:p.y,think:0,see:null,seeT:0,stuck:0,side:1});

function buildMatch(names,looks=[]){
 walls=[];floors=[];props=[];bushes=[];loot=[];shots=[];ents=[];nextId=1;cells=[];
 const tryHouse=(x,y)=>{const w=rnd(210,300),h=rnd(190,270);
  let dry=true;for(let a=-40;a<=w+60&&dry;a+=LC)for(let b=-40;b<=h+60&&dry;b+=LC)dry=onLand(x+a,y+b);
  if(dry&&!floors.some(f=>x<f.x+f.w+60&&f.x<x+w+60&&y<f.y+f.h+60&&f.y<y+h+60))house(x,y,w,h)};
 for(const[,cx,cy]of CITIES)for(let i=0;i<10;i++)tryHouse(cx+rnd(-450,250),cy+rnd(-450,250));
 for(let i=0;i<1100;i++)tryHouse(rnd(0,W),rnd(0,W));
 const clear=r=>{let p,n=0;do{p=spot(50)}while(floors.some(f=>p.x>f.x-r&&p.x<f.x+f.w+r&&p.y>f.y-r&&p.y<f.y+f.h+r)&&++n<20);return p};
 const G=R*2+10,fits=p=>onLand(p.x,p.y)&&[0,1,2,3,4,5,6,7].every(k=>onLand(p.x+Math.cos(k*TAU/8)*(p.r+G),p.y+Math.sin(k*TAU/8)*(p.r+G)))&&
  !walls.some(w=>Math.hypot(p.x-Math.max(w.x,Math.min(p.x,w.x+w.w)),p.y-Math.max(w.y,Math.min(p.y,w.y+w.h)))<p.r+G)&&!props.some(q=>dist(p,q)<p.r+q.r+G);
 for(let i=0;i<900;i++){const tree=i<660,r=tree?rnd(16,24):rnd(20,34);for(let n=0;n<20;n++){const p=clear(40);p.r=r;if(fits(p)){props.push({x:p.x,y:p.y,r,tree});break}}}
 buildGrid();
 for(let i=0;i<450;i++){const p=spot(20);bushes.push({x:p.x,y:p.y,r:rnd(30,46)})}
 for(let i=0;i<300;i++){const p=spot(20),r=Math.random();drop(p.x,p.y,r<.4?gunItem():r<.7?{t:'ammo'}:{t:'med'})}
 for(let i=0;i<TOTAL;i++){let p,n=0;do{p=spot(30)}while(ents.some(e=>dist(e,p)<300)&&++n<40);
  ents.push(fighter(p,i>=names.length,i<names.length?names[i]:'Bot '+i,looks[i]==='hero'?'hero':'soldier'));
  ents[i].team=i<names.length?'A':'bot'+i}
 zone={x:W/2,y:W/2,r:6500,nx:W/2,ny:W/2,nr:6500,wait:45,sp:0,mx:0,my:0,dps:3};nextZone()}
function nextZone(){zone.nr=zone.r*.6;let x,y,n=0;do{const a=rnd(0,TAU),d=rnd(0,(zone.r-zone.nr)*.9);x=zone.x+Math.cos(a)*d;y=zone.y+Math.sin(a)*d}while(!onLand(x,y)&&++n<100);if(n>=100){x=zone.x;y=zone.y}zone.nx=x;zone.ny=y;zone.wait=28;zone.sp=0}

/* ---------- simulation ---------- */
function reload(e){const w=e.guns[e.cur];if(!e.rel&&w.ammo<GUNS[w.k].mag&&(e.bot||e.res>0)){e.rel=GUNS[w.k].rel;e.heal=0}}
function heal(e){if(!swimming(e)&&!e.heal&&e.med>0&&e.hp<100){e.heal=2.2;e.rel=0}}
function swap(e){if(e.guns.length>1){e.cur^=1;e.rel=0;e.cool=.25}}
const gunNear=e=>loot.find(l=>l.t==='gun'&&dist(e,l)<R+20&&!e.guns.some(w=>w.k===l.g));
function take(e){const l=gunNear(e);if(!l)return;const old=e.guns[e.cur].k;e.guns[e.cur]=weapon(l.g);l.g=old;e.rel=0;lootVer++}
const onGround=f=>e=>{if(e.st==='ground')f(e)};
const ACT={reload:onGround(reload),heal:onGround(heal),swap:onGround(swap),take:onGround(take),
 jump:e=>{if(e.st==='plane'&&onLand(e.x,e.y))e.st='chute'}};

/* ---------- lobby, plane and parachute ---------- */
function deploy(seconds){zone.ph='wait';zone.t=seconds;
 let a,b,n=0;do{a=CITIES[Math.random()*CITIES.length|0];b=CITIES[Math.random()*CITIES.length|0]}while(Math.hypot(a[1]-b[1],a[2]-b[2])<3800&&++n<200);
 zone.pl={ax:a[1],ay:a[2],bx:b[1],by:b[2],x:a[1],y:a[2],k:0,dur:Math.hypot(a[1]-b[1],a[2]-b[2])/230};
 ents.forEach((e,i)=>{const r=60+260*Math.sqrt((i+.5)/ents.length),q=i*2.4;e.x=ARENA.x+Math.cos(q)*r;e.y=ARENA.y+Math.sin(q)*r;e.a=rnd(0,TAU);
  e.drop=rnd(.05,.95);const l=loot[Math.random()*loot.length|0];e.tx=l.x;e.ty=l.y})}
function lobbyStep(dt){
 for(const e of ents){if(!e.bot){walk(e,e.input.mx,e.input.my,dt,e.input.run?1.55:1);e.a=e.input.a;continue}
  if((e.think-=dt)<=0){e.think=rnd(.8,3);e.side=Math.random()<.5?0:1;e.a=rnd(0,TAU)}
  if(e.side)walk(e,Math.cos(e.a)*.5,Math.sin(e.a)*.5,dt)}
 if((zone.t-=dt)<=0){zone.ph='air';for(const e of ents){e.st='plane';e.h=PLANE_H;e.x=zone.pl.x;e.y=zone.pl.y}}}
function planeStep(dt){const p=zone.pl;if(p.k<1){p.k=Math.min(1,p.k+dt/p.dur);p.x=p.ax+(p.bx-p.ax)*p.k;p.y=p.ay+(p.by-p.ay)*p.k}
 if(ents.every(e=>e.dead||e.st==='ground'))zone.ph='play'}
function airStep(e,dt){const p=zone.pl;
 if(e.st==='plane'){e.x=p.x;e.y=p.y;e.a=Math.atan2(p.by-p.ay,p.bx-p.ax);
  if(p.k>=1||(e.bot&&p.k>=e.drop&&onLand(p.x,p.y)))e.st='chute';return}
 let dx,dy;
 if(e.bot){const ox=e.tx-e.x,oy=e.ty-e.y,d=Math.hypot(ox,oy);dx=d>20?ox/d:0;dy=d>20?oy/d:0;e.a=Math.atan2(oy,ox)}
 else{dx=e.input.mx;dy=e.input.my;e.a=e.input.a;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}}
 e.x=num(e.x+dx*300*dt,80,W-80);e.y=num(e.y+dy*300*dt,80,W-80);e.h-=125*dt;
 if(e.h<=0){e.h=0;e.st='ground';land_(e)}}
// came down on water or a roof wall: move to the nearest free ground
function land_(e){if(!blocked(e.x,e.y,R))return;for(let d=20;d<=W;d+=20)for(let k=0;k<24;k++){const x=e.x+Math.cos(k*TAU/24)*d,y=e.y+Math.sin(k*TAU/24)*d;if(!blocked(x,y,R)){e.x=x;e.y=y;return}}}
function fire(e){const w=e.guns[e.cur],G=GUNS[w.k];if(e.st!=='ground'||zone.ph==='wait'||swimming(e)||e.cool>0||e.rel)return;if(!w.ammo){reload(e);return}
 w.ammo--;e.cool=G.gap*(e.bot?1.6:1);e.heal=0;e.flash=.08;const D=DIFF[opt.diff];
 for(let i=0;i<G.pel;i++){const a=e.a+rnd(-G.spr,G.spr)+(e.bot?rnd(-D.spr,D.spr):0);
  shots.push({x:e.x,y:e.y,vx:Math.cos(a)*G.spd,vy:Math.sin(a)*G.spd,life:G.range/G.spd,dmg:G.dmg*(e.bot?D.dmg:1),by:e})}
 if(!w.ammo)reload(e)}
// if the straight path is blocked, slide around the obstacle instead of stopping
const SLIDE=[0,.4,-.4,.8,-.8,1.2,-1.2,1.5,-1.5];
function unstick(e){for(let d=4;d<=200;d+=4)for(let k=0;k<16;k++){const x=e.x+Math.cos(k*TAU/16)*d,y=e.y+Math.sin(k*TAU/16)*d;if(!blocked(x,y,R)){e.x=x;e.y=y;return}}}
function walk(e,dx,dy,dt,boost=1){const len=Math.hypot(dx,dy);if(len<.05)return;
 if(blocked(e.x,e.y,R))unstick(e);
 const s=(e.bot?150:185)*(e.heal?.45:1)*(swimming(e)?.6:1)*boost*dt*len,a=Math.atan2(dy,dx);
 for(const t of SLIDE){const step=s*Math.max(.35,Math.cos(t)),nx=e.x+Math.cos(a+t)*step,ny=e.y+Math.sin(a+t)*step;
  if(!blocked(nx,ny,R)){e.x=nx;e.y=ny;return}}}
function hurt(e,n,by){if(e.dead)return;e.hp-=n;if(e.hp>0)return;e.hp=0;e.dead=true;e.rank=ents.filter(o=>!o.dead).length+1;
 const w=e.guns[e.cur];if(w.k!=='pistol')drop(e.x,e.y,{t:'gun',g:w.k});drop(e.x+20,e.y,{t:'ammo'});if(Math.random()<.5)drop(e.x-20,e.y,{t:'med'});
 if(by)by.kills++}
function sight(a,b){const n=Math.ceil(dist(a,b)/24);for(let i=1;i<n;i++)if(solid(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,2))return false;return true}
const hidden=(o,from)=>!ally(o,from)&&dist(o,from)>90&&o.flash<=0&&bushes.some(b=>dist(o,b)<b.r);
function bot(e,dt){const D=DIFF[opt.diff];
 if((e.think-=dt)<=0){e.think=rnd(.2,.35);let best=null,bd=430;
  for(const o of ents){if(o===e||o.dead||o.st!=='ground'||ally(o,e))continue;const d=dist(e,o);if(d<bd&&!hidden(o,e)&&sight(e,o)){best=o;bd=d}}
  if(best!==e.see){e.see=best;e.seeT=0}
  if(Math.random()<.2)e.side*=-1;
  if(Math.hypot(e.x-zone.nx,e.y-zone.ny)>zone.nr*.85){e.tx=zone.nx+rnd(-80,80);e.ty=zone.ny+rnd(-80,80)}
  else if(!best){let item=null,id=350;for(const l of loot){const d=dist(e,l);if(d<id&&(l.t!=='gun'||e.guns[0].k==='pistol'&&l.g!=='pistol')){item=l;id=d}}
   if(item){e.tx=item.x;e.ty=item.y}else if(Math.hypot(e.x-e.tx,e.y-e.ty)<40||e.stuck>.5){const a=rnd(0,TAU);e.tx=e.x+Math.cos(a)*300;e.ty=e.y+Math.sin(a)*300;if(!onLand(e.tx,e.ty)){e.tx=zone.nx;e.ty=zone.ny}e.stuck=0}}}
 const t=e.see&&!e.see.dead?e.see:null,ox=e.x,oy=e.y;let a;
 if(t){e.seeT+=dt;e.a=Math.atan2(t.y-e.y,t.x-e.x);const d=dist(e,t),G=GUNS[e.guns[0].k];
  if(e.seeT>D.react&&d<G.range)fire(e);
  a=d>G.range*.6?e.a:d<120?e.a+Math.PI:e.a+e.side*1.57}
 else e.a=a=Math.atan2(e.ty-e.y,e.tx-e.x);
 if(Math.hypot(e.x-zone.x,e.y-zone.y)>zone.r)a=Math.atan2(zone.y-e.y,zone.x-e.x);
 if(e.stuck>.25)a+=e.side*1.7;
 walk(e,Math.cos(a),Math.sin(a),dt);
 e.stuck=Math.hypot(e.x-ox,e.y-oy)<150*dt*.4?e.stuck+dt:Math.max(0,e.stuck-dt);
 if(e.hp<55&&!t)heal(e)}
function human(e,dt){const i=e.input;let dx=i.mx,dy=i.my;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}
 walk(e,dx,dy,dt,i.run&&!i.fire?1.55:1);e.a=i.a;
 if(i.fire){const G=GUNS[e.guns[e.cur].k];let bd=i.assist?.1:0;const base=i.a; // small aim assist
  for(const o of ents){if(o===e||o.dead||o.st!=='ground'||ally(o,e)||dist(e,o)>G.range||hidden(o,e)||!sight(e,o))continue;
   const t=Math.atan2(o.y-e.y,o.x-e.x),df=Math.abs(Math.atan2(Math.sin(t-base),Math.cos(t-base)));if(df<bd){bd=df;e.a=t}}
  fire(e)}}
function simulate(dt){
 if(zone.ph==='wait'){lobbyStep(dt);return}
 if(zone.ph==='air')planeStep(dt);
 else if(zone.wait>0)zone.wait-=dt;
 else if(zone.r>90){if(!zone.sp){const T0=Math.max(20,(zone.r-zone.nr)/100);zone.sp=(zone.r-zone.nr)/T0;zone.mx=(zone.nx-zone.x)/T0;zone.my=(zone.ny-zone.y)/T0}
  zone.r-=zone.sp*dt;zone.x+=zone.mx*dt;zone.y+=zone.my*dt;if(zone.r<=zone.nr){zone.r=zone.nr;zone.dps+=3;if(zone.r>90)nextZone()}}
 else if(zone.ph!=='air')zone.r=Math.max(0,zone.r-6*dt);
 for(const e of ents){if(e.dead)continue;e.cool=Math.max(0,e.cool-dt);e.flash-=dt;
  if(e.st!=='ground'){airStep(e,dt);continue}
  if(e.rel&&(e.rel-=dt)<=0){e.rel=0;const w=e.guns[e.cur],need=GUNS[w.k].mag-w.ammo,n=e.bot?need:Math.min(need,e.res);w.ammo+=n;if(!e.bot)e.res-=n}
  if(e.heal&&(e.heal-=dt)<=0){e.heal=0;e.med--;e.hp=Math.min(100,e.hp+60)}
  if(swimming(e))e.heal=e.rel=0;
  e.bot?bot(e,dt):human(e,dt);
  if(zone.ph!=='air'&&Math.hypot(e.x-zone.x,e.y-zone.y)>zone.r)hurt(e,zone.dps*dt);
  if(e.dead)continue;
  for(let i=loot.length-1;i>=0;i--){const l=loot[i];if(dist(e,l)>R+16)continue;let got=true;
   if(l.t==='med'){if(e.med<5)e.med++;else got=false}
   else if(l.t==='ammo'){if(!e.bot)e.res+=30}
   else if(e.bot){if(e.guns[0].k==='pistol'&&l.g!=='pistol')e.guns=[weapon(l.g)];else got=false}
   else if(e.guns.some(w=>w.k===l.g))e.res+=GUNS[l.g].mag;
   else if(e.guns.length<2){e.guns.push(weapon(l.g));e.cur=1;e.rel=0}else got=false;
   if(got){loot.splice(i,1);lootVer++}}}
 for(let i=shots.length-1;i>=0;i--){const s=shots[i];s.life-=dt;let done=s.life<=0;const n=Math.ceil(Math.hypot(s.vx,s.vy)*dt/10);
  for(let k=0;k<n&&!done;k++){s.x+=s.vx*dt/n;s.y+=s.vy*dt/n;if(solid(s.x,s.y,2)){done=true;break}
   for(const e of ents)if(!ally(e,s.by)&&!e.dead&&e.st==='ground'&&(e.x-s.x)**2+(e.y-s.y)**2<(R+2)**2){hurt(e,s.dmg,s.by);done=true;break}}
  if(done)shots.splice(i,1)}}

/* ---------- 3D ---------- */
const T=THREE,scene=new T.Scene();scene.background=new T.Color(0x9fd0ee);
const renderer=new T.WebGLRenderer({canvas:$('c'),antialias:opt.gfx!=='low',powerPreference:'high-performance'});
const camera=new T.PerspectiveCamera(65,1,5,4000);
scene.add(new T.HemisphereLight(0xffffff,0x44553a,2.2));const sun=new T.DirectionalLight(0xffffff,1.4);sun.position.set(1,2,.6);scene.add(sun);
function resize(){const d=devicePixelRatio||1,r={low:Math.min(d,.7),med:Math.min(d,1.2),high:Math.min(d,2)}[opt.gfx];
 renderer.setPixelRatio(r);renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 haze='';const far={low:1100,med:1800,high:2800}[opt.gfx];camera.far=far+500;scene.fog=new T.Fog(0x9fd0ee,far*.55,far);camera.updateProjectionMatrix()}
addEventListener('resize',resize);
const mat=c=>new T.MeshLambertMaterial({color:c});
const geo={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(1,1,1,7),cone:new T.ConeGeometry(1,1,7),rock:new T.DodecahedronGeometry(1),ball:new T.IcosahedronGeometry(1,1)};
const M={ground:mat(0x5d8c46),floor:mat(0xa98c66),wall:mat(0xc9775a),trunk:mat(0x6b4a2c),leaf:mat(0x2b6a32),rock:mat(0x8b9089),bush:mat(0x3c7f3d),
 skin:mat(0xe8b98f),mine:mat(0x2f6fd6),foe:mat(0xc4472f),friend:mat(0x8a4fd0),dark:mat(0x333333),white:mat(0xffffff),red:mat(0xe0362c),ammo:mat(0xe6c24a)};
for(const k in GUNS)M[k]=mat(GUNS[k].col);
// merge coloured parts into one mesh, so a detailed body costs few draw calls
const vmat=new T.MeshStandardMaterial({vertexColors:true,roughness:.85});
function merge(parts){const pos=[],nor=[],col=[];
 for(const[g,c,p=[0,0,0],sc=[1,1,1],rz=0]of parts){const q=g.index?g.toNonIndexed():g.clone();q.scale(...sc);q.rotateZ(rz);q.translate(...p);
  const k=new T.Color(c);pos.push(...q.attributes.position.array);nor.push(...q.attributes.normal.array);for(let i=0;i<q.attributes.position.count;i++)col.push(k.r,k.g,k.b);q.dispose()}
 const o=new T.BufferGeometry();for(const[n,v]of[['position',pos],['normal',nor],['color',col]])o.setAttribute(n,new T.Float32BufferAttribute(v,3));return o}
const cap=(r,l)=>new T.CapsuleGeometry(r,l,3,8),ball=r=>new T.SphereGeometry(r,10,8),bx=(x,y,z)=>new T.BoxGeometry(x,y,z);
const bodies={};
function body(shirt){if(bodies[shirt])return bodies[shirt];const skin=0xc68a62,pant=0x4a4a3a,boot=0x2a2019,vest=0x2f3526;
 const torso=merge([[cap(6.5,9),shirt,[0,28,0],[.95,1,1.45]],[bx(12,11,19),vest,[.5,29,0]],[bx(2,4,5),0x222a1c,[7,26,-5]],[bx(2,4,5),0x222a1c,[7,26,5]],
  [bx(9,13,13),0x5a4a30,[-9,29,0]],[cap(5,4),pant,[0,19,0],[.95,.7,1.4]],
  [cap(2.6,3),skin,[0,39,0]],[ball(6),skin,[.5,45,0],[.95,1.08,.92]],[ball(1.2),skin,[6.2,44,0]],[ball(.8),0x1a120c,[5.8,46,-2.2]],[ball(.8),0x1a120c,[5.8,46,2.2]],
  [ball(6.4),0x1a120c,[-1.2,45.5,0],[.95,1.05,1]],[new T.SphereGeometry(7,12,6,0,TAU,0,Math.PI/2),0x4d5a32,[0,47,0],[1.05,.85,1]],
  // arms reach forward to the gun
  [cap(2.8,8),shirt,[1,31,11],[1,1,1],.5],[cap(2.3,8),skin,[8,27,9.5],[1,1,1],1.45],[ball(2.6),skin,[14,27.5,8]],
  [cap(2.8,8),shirt,[2,31,-10],[1,1,1],.9],[cap(2.3,11),skin,[12,28,-3],[1,1,1],1.45],[ball(2.6),skin,[20,28,3]]]);
 const leg=merge([[cap(3.6,5),pant,[0,-4,0]],[cap(2.9,6),pant,[0,-12,0]],[bx(10,4,6.5),boot,[2,-17,0]]]);
 return bodies[shirt]={torso,leg}}
// "My Hero": sculpted head with painted features, side-swept hair, blue shirt
const sm=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)};
const gs=(x,y,sx,sy)=>Math.exp(-((x/sx)**2+(y/sy)**2));
const noise=(a,b,c)=>{const n=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return n-Math.floor(n)};
function headPoint(x,y,z){ // unit direction -> skin surface; x forward, y up, z side
 let rx=4.6,ry=6,rz=4.35;const low=Math.max(0,-y);
 rz*=1-.3*low**1.8;if(x<0)rx*=1-.35*low**1.5;
 let px=x*rx,py=y*ry,pz=z*rz;const u=z,v=y;
 if(x>0){const f=sm(0,.35,x);
  px+=f*(.95*gs(u,0,.075,9)*sm(-.29,-.2,v)*(1-sm(-.18,.2,v))   // nose bridge
   +.55*gs(u,v+.19,.11,.07)+.3*gs(Math.abs(u)-.11,v+.22,.055,.05) // tip and nostrils
   -.5*gs(Math.abs(u)-.36,v-.07,.17,.11)                          // eye sockets
   +.3*gs(Math.abs(u)-.33,v-.23,.26,.07)                          // brow ridge
   +.3*gs(u,v+.43,.2,.045)+.28*gs(u,v+.52,.17,.045)-.2*gs(u,v+.475,.23,.018) // lips
   +.45*gs(u,v+.76,.22,.11)+.18*gs(Math.abs(u)-.55,v+.12,.18,.16)) } // chin, cheekbones
 return[px,py,pz]}
function faceColor(c,x,y,z){const u=z,v=y,au=Math.abs(u),mix=(hex,t)=>t>0&&c.lerp(new T.Color(hex),Math.min(1,t));
 c.setHex(0xbd7f55);c.offsetHSL(0,0,(noise(x*9,y*9,z*9)-.5)*.025);
 if(x<=0)return;
 mix(0xa8664a,.5*gs(au-.5,v+.14,.17,.13));mix(0x8a5238,.55*gs(au-.36,v-.1,.16,.09));mix(0x9a5b40,.6*gs(au-.12,v+.23,.04,.03));
 // stubble along jaw and chin
 const st=sm(-.55,-.68,v)*(1-sm(-.93,-.99,v))+.7*sm(.5,.72,au)*sm(-.3,-.55,v);
 mix(0x4a3528,st*(.3+.5*noise(x*40,y*40,z*40)));
 // lips and mouth line
 const lip=1-sm(.75,1.15,(u/.25)**2+((v+.475)/.085)**2);mix(0xa45a50,lip);mix(0x5a2a26,.85*gs(0,v+.475,9,.012)*(1-sm(.19,.25,au)));
 // moustache
 const mv=-.375-.9*u*u;mix(0x1c100a,(1-sm(.035,.065,Math.abs(v-mv)))*(1-sm(.24,.34,au))*(.82+.18*noise(x*60,y*60,z*60)));
 // eyes: white, iris, glint, lids
 const ex=au-.36,ey=v-.07,open=1-(ex/.155)**2;
 if(open>0){const top=.062*open**.6,bot=-.045*open**.6;
  if(ey<top&&ey>bot){c.setHex(0xece2da);const r=Math.hypot(ex+.008,ey-.008);if(r<.062)c.setHex(0x2a160c);if(r<.028)c.setHex(0x070403);if(Math.hypot(ex+.03,ey-.028)<.014)c.setHex(0xffffff)}
  mix(0x1a0d08,.95*(1-sm(.008,.022,Math.abs(ey-top))));mix(0x6a3d2a,.6*(1-sm(.005,.018,Math.abs(ey-bot))));mix(0x8a5238,.5*gs(0,ey-top-.035,9,.012))}
 // thick eyebrows
 const bv=.235+.045*Math.sin(sm(.12,.62,au)*2.4)-.03*sm(.45,.65,au),bw=.048*(1-.55*sm(.4,.65,au));
 mix(0x150c08,(1-sm(bw*.6,bw*1.3,Math.abs(v-bv)))*sm(.08,.15,au)*(1-sm(.58,.68,au))*(.8+.2*noise(x*50,y*50,z*50)))}
function shell(ws,hs,point,color,keep){const g=new T.SphereGeometry(1,ws,hs).toNonIndexed(),p=g.attributes.position,n=p.count,pos=[],col=[],c=new T.Color();
 for(let i=0;i<n;i+=3){const t=[0,1,2].map(k=>[p.getX(i+k),p.getY(i+k),p.getZ(i+k)]);
  if(keep&&!t.some(d=>keep(...d)))continue;
  for(const d of t){pos.push(...point(...d));color(c,...d);col.push(c.r,c.g,c.b)}}
 g.dispose();const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(pos,3));o.setAttribute('color',new T.Float32BufferAttribute(col,3));
 // smooth normals across the duplicated corners
 const sum=new Map(),key=i=>pos[i].toFixed(3)+','+pos[i+1].toFixed(3)+','+pos[i+2].toFixed(3),A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3();
 for(let i=0;i<pos.length;i+=9){A.fromArray(pos,i);B.fromArray(pos,i+3);C.fromArray(pos,i+6);const f=C.sub(B).cross(A.sub(B));
  for(let k=0;k<9;k+=3){const id=key(i+k);(sum.get(id)||sum.set(id,new T.Vector3()).get(id)).add(f)}}
 const nor=[];for(let i=0;i<pos.length;i+=3){const v=sum.get(key(i)).clone().normalize();nor.push(v.x,v.y,v.z)}
 o.setAttribute('normal',new T.Float32BufferAttribute(nor,3));return o}
// where hair grows: high forehead line, sideburns in front of the ears, low at the back
const hairline=(x,y,z)=>{if(x<0)return -.5+.95*sm(-.45,0,x);const a=Math.abs(z);return .6-.12*sm(.35,.7,a)-.55*sm(.86,.95,a)};
function hairPoint(x,y,z){const[px,py,pz]=headPoint(x,y,z),h=hairline(x,y,z),grow=sm(h,h+.2,y),top=sm(.5,.85,y);
 const strand=noise(Math.floor((z*1.6+x*.35)*16),3,1);
 const quiff=sm(.35,.9,y)*(.75+.8*gs(x-.55,z+.3,.55,.8))*(.9+.2*strand);
 const t=.12+grow*(.28+top*quiff*.42),k=1+t/5;
 return[px*k+top*quiff*.35*sm(0,.6,x),py*k+top*quiff*.5,pz*k*(1+.05*top)-top*quiff*.45]}
function hairColor(c,x,y,z){const strand=noise(Math.floor((z*1.6+x*.35+y*.2)*38),7,2),top=sm(.45,.8,y);
 c.setHex(0x0f0b0a);c.lerp(new T.Color(0x3b2c26),strand*strand*(.35+.5*top));
 const h=hairline(x,y,z);if(!(top>.5))c.lerp(new T.Color(0x8a5c44),.3*(1-sm(h,h+.16,y)))} // faded sides
// a tapered limb from a to b with rounded ends
function limb(a,b,r1,r2,c){const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),L=d.length(),g=new T.CylinderGeometry(r2,r1,L,14,1,true);
 g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));g.translate(...A.clone().add(B).multiplyScalar(.5).toArray());
 return[[g,c],[new T.SphereGeometry(r1,14,10),c,a],[new T.SphereGeometry(r2,14,10),c,b]]}
function heroBody(){if(bodies.hero)return bodies.hero;
 const skin=0xbd7f55,shirt=0x7aaee6,dark=0x5f93d0,collar=0x95c3f1,pant=0x2b3040,shoe=0x1c1612,ell=(c,p,sc)=>[new T.SphereGeometry(1,14,10),c,p,sc];
 const H=[.4,46.4,0],at=g=>{g.translate(...H);return g};
 const head=at(shell(150,120,headPoint,faceColor)),hair=at(shell(110,80,hairPoint,hairColor,(x,y,z)=>y>hairline(x,y,z)));
 // torso: waist, chest and shoulders turned on a lathe, then flattened front to back
 const prof=[[0,20.5],[4.6,21],[4.4,25],[5.2,30],[6.2,34],[6.3,36],[5,38],[2.6,39.2],[0,39.4]].map(([r,y])=>new T.Vector2(r,y));
 const chest=new T.LatheGeometry(prof,28);chest.scale(.72,1,1.22);
 const parts=[[chest,shirt],...limb([0,37.5,-5.6],[0,37.5,5.6],2.5,2.5,shirt),
  ...limb([.2,38,0],[.4,42.5,0],2.4,2.1,skin),
  [bx(.5,15,1.2),dark,[4.15,29,0]],...[24.5,28,31.5,35].map(y=>ell(0xf2f2f2,[4.55,y,0],[.25,.35,.35])),
  [bx(.7,2.4,4.2),collar,[3,38.6,-2.3],[1,1,1],.3],[bx(.7,2.4,4.2),collar,[3,38.6,2.3],[1,1,1],.3],
  [new T.CylinderGeometry(4.6,4.7,1.6,24),0x17130f,[0,21,0],[.74,1,1.2]],[bx(.6,1.5,2),0xb9b2a0,[3.5,21,0]],ell(pant,[0,19.6,0],[3.4,2.8,5.6]),
  ...[-1,1].flatMap(k=>[ell(skin,[.1,46,k*4.35],[1,1.55,.5]),ell(0x9c5f42,[.45,46,k*4.7],[.5,.9,.25])]),
  // arms: rolled sleeves, forearms and fingers around the gun
  ...limb([0,37,7],[3,30,9.5],2.4,1.9,shirt),...limb([3,30,9.5],[11.5,27.5,7.8],1.8,1.25,skin),ell(skin,[13,27.3,7.3],[1.9,1.7,1.4]),
  ...limb([0,37,-7],[7,31,-6.5],2.4,1.9,shirt),...limb([7,31,-6.5],[19,28,2.2],1.8,1.2,skin),ell(skin,[20,27.8,3.6],[1.8,1.5,1.6]),
  ...[0,1,2,3].flatMap(i=>[...limb([13.4+i*.2,28.4-i*.75,6.9],[14.8,28.3-i*.75,5],.42,.34,skin),...limb([20.4-i*.75,27,4.6],[20.4-i*.75,29.4,4.2],.42,.34,skin)])];
 const torso=merge(parts),other=[torso,head,hair],out=new T.BufferGeometry();
 for(const n of['position','normal','color']){const arr=[];for(const g of other){const v=g.attributes[n].array;for(let i=0;i<v.length;i++)arr.push(v[i])}out.setAttribute(n,new T.Float32BufferAttribute(arr,3))}
 other.forEach(g=>g.dispose());
 const leg=merge([...limb([0,0,0],[.15,-8.5,0],3.2,2.4,pant),...limb([.15,-8.5,0],[0,-16,0],2.4,1.8,pant),ell(shoe,[1.6,-17.2,0],[4.4,1.9,2.4]),[bx(8,.8,4.4),0x0c0a09,[1.7,-18.6,0]]]);
 return bodies.hero={torso:out,leg}}
function preview(){ // draw the chosen character into the menu card
 const sc=new T.Scene();sc.background=new T.Color(0x2c4034);const cam=new T.PerspectiveCamera(30,1,1,500);
 sc.add(new T.HemisphereLight(0xffffff,0x665544,1.9));const l=new T.DirectionalLight(0xfff2e0,1.3);l.position.set(2,1.4,1.2);sc.add(l);
 const b=opt.look==='hero'?heroBody():body(0x2f5f9e);
 renderer.setPixelRatio(1);renderer.setSize(600,300,false);cam.aspect=2;cam.updateProjectionMatrix();
 const g=new T.Group();g.add(new T.Mesh(b.torso,vmat));for(const z of[-5,5]){const leg=new T.Mesh(b.leg,vmat);leg.position.set(0,19,z);g.add(leg)}sc.add(g);
 // left: whole body, right: face close-up
 renderer.setScissorTest(true);
 for(const[x,pos,at,ry]of[[0,[128,40,0],[0,27,0],-.45],[300,[58,48,0],[0,46,0],-.28]]){g.rotation.y=ry;cam.aspect=1;cam.updateProjectionMatrix();cam.position.set(...pos);cam.lookAt(...at);renderer.setViewport(x,0,300,300);renderer.setScissor(x,0,300,300);renderer.render(sc,cam)}
 $('preview').src=renderer.domElement.toDataURL();
 renderer.setScissorTest(false);renderer.setViewport(0,0,600,300);resize()}
const gunGeo={};
function gunShape(k){const len={pistol:12,rifle:28,shotgun:26,sniper:36}[k],d=0x24262a;
 return gunGeo[k]||(gunGeo[k]=merge([[bx(len,4,3),d,[len/2,0,0]],[bx(len*.4,1.8,1.8),0x55585e,[len*1.15,.8,0]],[bx(3,7,2.5),d,[3,-4,0]],
  [bx(k==='pistol'?0:5,3,3.2),GUNS[k].col,[len*.55,-.5,0]],...(k==='pistol'?[]:[[bx(9,5,3),0x5b3a1e,[-4,-1,0]],[bx(3,7,2.5),d,[len*.45,-4.5,0],[1,1,1],.25]]),...(k==='sniper'?[[bx(12,3,3),d,[len*.4,3.5,0]]]:[])]))}
const mesh=(g,m,sx,sy,sz,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.scale.set(sx,sy,sz);o.position.set(x,y,z);return o};
let world=new T.Group(),people=[],lootMeshes=new Map(),shotPool=[],zoneMesh;
scene.add(world);
function instanced(g,m,list,fn){if(!list.length)return;const o=new T.InstancedMesh(g,m,list.length),d=new T.Object3D();
 list.forEach((p,i)=>{fn(d,p);d.updateMatrix();o.setMatrixAt(i,d.matrix)});o.computeBoundingSphere();world.add(o)}
function buildScene(){
 world.children.forEach(o=>o.isInstancedMesh&&o.dispose());scene.remove(world);world=new T.Group();scene.add(world);lootMeshes=new Map();shotPool=[];
 const sg=new T.ShapeGeometry(new T.Shape(INDIA.map(([x,y])=>new T.Vector2(x,y))));sg.rotateX(Math.PI/2);
 world.add(new T.Mesh(sg,new T.MeshLambertMaterial({color:0x5d8c46,side:T.DoubleSide})));
 world.add(new T.Line(new T.BufferGeometry().setFromPoints([...INDIA,INDIA[0]].map(([x,y])=>new T.Vector3(x,2,y))),new T.LineBasicMaterial({color:0xe8d9a8})));
 world.add(mesh(geo.box,mat(0x2a6788),W*3,2,W*3,W/2,-6,W/2));
 for(const f of floors)world.add(mesh(geo.box,M.floor,f.w,1,f.h,f.x+f.w/2,.5,f.y+f.h/2));
 instanced(geo.box,M.wall,walls,(d,w)=>{d.position.set(w.x+w.w/2,32,w.y+w.h/2);d.scale.set(w.w,64,w.h)});
 const trees=props.filter(p=>p.tree),rocks=props.filter(p=>!p.tree);
 instanced(geo.cyl,M.trunk,trees,(d,p)=>{d.position.set(p.x,30,p.y);d.scale.set(p.r*.45,60,p.r*.45)});
 instanced(geo.cone,M.leaf,trees,(d,p)=>{d.position.set(p.x,95,p.y);d.scale.set(p.r*2,90,p.r*2)});
 instanced(geo.rock,M.rock,rocks,(d,p)=>{d.position.set(p.x,p.r*.45,p.y);d.scale.set(p.r,p.r*.8,p.r)});
 instanced(geo.ball,M.bush,bushes,(d,p)=>{d.position.set(p.x,8,p.y);d.scale.set(p.r,26,p.r)});
 zoneMesh=new T.Mesh(new T.CylinderGeometry(1,1,1,64,1,true),new T.MeshBasicMaterial({color:0x8b5cf6,transparent:true,opacity:.3,side:T.DoubleSide,depthWrite:false}));world.add(zoneMesh);
 people=ents.map((e,i)=>{const g=new T.Group(),b=e.look==='hero'?heroBody():body(i===myId?0x2f5f9e:e.bot?0x8f3b2c:0x6b4a9a);
  const legL=new T.Mesh(b.leg,vmat),legR=new T.Mesh(b.leg,vmat),gun=new T.Mesh(gunShape('pistol'),vmat),flash=mesh(geo.ball,M.ammo,4,4,4);
  legL.position.set(0,19,-5);legR.position.set(0,19,5);gun.position.set(13,28,6);flash.visible=false;
  g.add(new T.Mesh(b.torso,vmat),legL,legR,gun,flash);world.add(g);
  const chute=makeChute(i===myId?0xff9933:0xf2f2f2);chute.visible=false;g.add(chute);
  if(i!==myId&&ally(e,me()))g.add(nameTag(e.name));
  const ripple=new T.Mesh(rippleGeo,rippleMat);ripple.rotation.x=-Math.PI/2;ripple.visible=false;world.add(ripple);
  return{g,legL,legR,gun,flash,chute,ripple,x:e.x,y:e.y,h:e.h,step:0}});
 buildLobby();plane=makePlane();world.add(plane)}
let plane,haze='';
const rippleGeo=new T.RingGeometry(14,19,20),rippleMat=new T.MeshBasicMaterial({color:0xd8f0ff,transparent:true,opacity:.75,side:T.DoubleSide});
function nameTag(t){const c=document.createElement('canvas');c.width=256;c.height=64;const d=c.getContext('2d');d.font='700 36px system-ui';d.textAlign='center';d.textBaseline='middle';d.lineWidth=6;d.strokeStyle='#000';d.strokeText(t,128,32);d.fillStyle='#62ff7a';d.fillText(t,128,32);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const o=new T.Sprite(new T.SpriteMaterial({map:tex,depthTest:false}));o.scale.set(56,14,1);o.position.y=68;return o}
function makeChute(c){const g=new T.Group(),top=new T.Mesh(new T.SphereGeometry(34,16,6,0,TAU,0,Math.PI*.36),new T.MeshLambertMaterial({color:c,side:T.DoubleSide}));
 top.position.y=62;g.add(top,new T.LineSegments(new T.BufferGeometry().setFromPoints([0,1,2,3,4,5].flatMap(k=>[new T.Vector3(0,38,0),new T.Vector3(Math.cos(k*TAU/6)*30,77,Math.sin(k*TAU/6)*30)])),new T.LineBasicMaterial({color:0x222222})));return g}
function makePlane(){const g=new T.Group(),hull=mat(0x6d7a5a),dark=mat(0x2c3238),body_=new T.Mesh(new T.CapsuleGeometry(34,190,6,14),hull);body_.rotation.z=Math.PI/2;
 g.add(body_,mesh(geo.box,hull,52,7,340,10,14,0),mesh(geo.box,hull,34,6,120,-118,8,0),mesh(geo.box,hull,40,60,6,-122,42,0),mesh(geo.box,dark,8,14,44,120,8,0));
 for(const z of[-110,-60,60,110])g.add(mesh(geo.box,dark,34,16,16,26,6,z),mesh(geo.box,M.white,3,54,5,45,6,z));
 for(const[i,c]of[0xff9933,0xffffff,0x138808].entries())g.add(mesh(geo.box,mat(c),12,8,7,-122,62-i*8,0));
 return g}
function buildLobby(){const{x,y,r}=ARENA,deck=new T.Mesh(new T.CylinderGeometry(r,r+20,10,48),mat(0x8d8f93));deck.position.set(x,-5,y);world.add(deck);
 const ring=new T.Mesh(new T.RingGeometry(r-34,r-22,48),new T.MeshBasicMaterial({color:0xffb02e}));ring.rotation.x=-Math.PI/2;ring.position.set(x,.6,y);world.add(ring);
 const c=document.createElement('canvas');c.width=1024;c.height=192;const d=c.getContext('2d');d.fillStyle='#14201a';d.fillRect(0,0,1024,192);d.fillStyle='#ffb02e';d.font='900 96px system-ui';d.textAlign='center';d.textBaseline='middle';d.fillText('INDIA LAST ZONE',512,100);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 for(let k=0;k<4;k++){const q=k*Math.PI/2,px=x+Math.cos(q)*(r-8),pz=y+Math.sin(q)*(r-8),b=new T.Mesh(new T.PlaneGeometry(260,49),new T.MeshBasicMaterial({map:tex}));b.position.set(px,95,pz);b.lookAt(x,95,y);
  world.add(b,mesh(geo.box,M.dark,5,95,5,px-Math.sin(q)*125,47,pz+Math.cos(q)*125),mesh(geo.box,M.dark,5,95,5,px+Math.sin(q)*125,47,pz-Math.cos(q)*125))}}
function lootMesh(l){const g=new T.Group();
 if(l.t==='med')g.add(mesh(geo.box,M.white,16,11,16),mesh(geo.box,M.red,12,2,4,0,6,0),mesh(geo.box,M.red,4,2,12,0,6,0));
 else if(l.t==='ammo')g.add(mesh(geo.box,M.ammo,14,9,10));
 else g.add(mesh(geo.box,M[l.g],28,5,5),mesh(geo.box,M.dark,5,10,4,-6,-6,0));
 g.position.set(l.x,14,l.y);g.userData.key=l.t+l.g;return g}
function syncScene(dt,time){
 const live=new Set();
 for(const l of loot){live.add(l.i);let g=lootMeshes.get(l.i);if(g&&g.userData.key!==l.t+l.g){world.remove(g);g=null}
  if(!g){g=lootMesh(l);lootMeshes.set(l.i,g);world.add(g)}g.rotation.y=time*1.5}
 for(const[i,g]of lootMeshes)if(!live.has(i)){world.remove(g);lootMeshes.delete(i)}
 const view=viewer();
 ents.forEach((e,i)=>{const p=people[i],k=Math.min(1,dt*(role==='guest'?14:60)),ox=p.x,oy=p.y;
  if(Math.hypot(e.x-p.x,e.y-p.y)>200){p.x=e.x;p.y=e.y}else{p.x+=(e.x-p.x)*k;p.y+=(e.y-p.y)*k}
  const moving=Math.hypot(p.x-ox,p.y-oy)>.4;p.step+=moving?dt*12:0;
  p.h=Math.abs(e.h-p.h)>200?e.h:p.h+(e.h-p.h)*k;p.chute.visible=e.st==='chute';
  p.g.visible=!e.dead&&e.st!=='plane'&&(e===view||e.st!=='ground'||!hidden(e,view));const wet=!e.dead&&swimming(e);p.g.position.set(p.x,wet?-32+Math.sin(time*4+i)*1.8:p.h,p.y);
  p.ripple.visible=wet&&p.g.visible;p.ripple.position.set(p.x,-4,p.y);p.ripple.scale.setScalar(1+((time*.8+i)%1)*.8);p.g.rotation.y=-(i===myId&&!e.dead?yaw:e.a);
  p.legL.rotation.z=moving?Math.sin(p.step)*.65:0;p.legR.rotation.z=-p.legL.rotation.z;
  const k2=e.guns[e.cur].k;p.gun.geometry=gunShape(k2);p.gun.visible=!wet;p.flash.visible=e.flash>0;p.flash.position.set(13+{pistol:19,rifle:42,shotgun:40,sniper:52}[k2],29,6);
  if(e!==view&&Math.hypot(p.x-view.x,p.y-view.y)>camera.far)p.g.visible=false});
 while(shotPool.length<shots.length){const s=mesh(geo.box,M.ammo,18,2,2);shotPool.push(s);world.add(s)}
 shotPool.forEach((m,i)=>{const s=shots[i];m.visible=!!s;if(s){if(role==='guest'){s.x+=s.vx*dt;s.y+=s.vy*dt}m.position.set(s.x,28,s.y);m.rotation.y=-Math.atan2(s.vy,s.vx)}});
 zoneMesh.position.set(zone.x,150,zone.y);zoneMesh.scale.set(Math.max(1,zone.r),300,Math.max(1,zone.r));
 // camera: behind and above the player you are watching
 const i=ents.indexOf(view),p=people[i],a=me().dead?view.a:yaw,cx=Math.cos(a),cz=Math.sin(a);
 const pl=zone.pl;plane.visible=!!pl&&zone.ph==='air'&&pl.k<1;if(plane.visible){plane.position.set(pl.x,PLANE_H+20,pl.y);plane.rotation.y=-Math.atan2(pl.by-pl.ay,pl.bx-pl.ax)}
 // see far while in the air
 const high=view.st!=='ground',mode=high?'air':opt.gfx;
 if(mode!==haze){haze=mode;const far=high?7000:{low:1100,med:1800,high:2800}[opt.gfx];camera.far=far+600;scene.fog.near=far*.55;scene.fog.far=far;camera.updateProjectionMatrix()}
 if(high){const inPlane=view.st==='plane',back=inPlane?520:210,up=inPlane?300:170,y=inPlane?PLANE_H:p.h;
  camera.position.set(p.x-cx*back,y+up,p.y-cz*back);camera.lookAt(p.x+cx*(inPlane?260:90),y-(inPlane?220:70),p.y+cz*(inPlane?260:90));return}
 const zoom=aiming&&!me().dead,sniper=view.guns[view.cur].k==='sniper',fov=zoom?(sniper?22:40):65;
 if(Math.abs(camera.fov-fov)>.1){camera.fov+=(fov-camera.fov)*Math.min(1,dt*14);camera.updateProjectionMatrix()}
 const back=zoom?75:125,up=zoom?(sniper?70:80):105;
 camera.position.set(p.x-cx*back-cz*SIDE,up,p.y-cz*back+cx*SIDE);camera.lookAt(p.x+cx*110-cz*SIDE,20,p.y+cz*110+cx*SIDE);
 if(zoom&&sniper&&view===me())p.g.visible=false}
const viewer=()=>me().dead?ents.find(e=>!e.dead&&ally(e,me()))||ents.find(e=>!e.dead)||me():me();

/* ---------- HUD ---------- */
const mm=$('map').getContext('2d');
function hud(){const e=me(),w=e.guns[e.cur];
 $('alive').textContent=ents.filter(o=>!o.dead).length+' alive';$('kills').textContent='Kills: '+e.kills;
 $('hp').style.width=e.hp+'%';$('hp').style.background=e.hp<35?'#ff5a4f':'#62d27a';
 $('zoneT').textContent=zone.ph==='wait'?'Waiting lobby':zone.ph==='air'?'Drop into India':Math.hypot(e.x-zone.x,e.y-zone.y)>zone.r?'Outside the circle!':zone.wait>0&&zone.r>90?'Circle closes in '+Math.ceil(zone.wait)+'s':'Circle closing';
 $('msg').textContent=e.dead?'You are out. Watching '+viewer().name:swimming(e)?'Swimming · reach land to shoot':zone.ph==='wait'?'Plane leaves in '+Math.ceil(zone.t)+'s':e.st==='plane'?(onLand(e.x,e.y)?'Press JUMP to drop':'Wait until you are over land'):e.st==='chute'?'Steer with the joystick · height '+Math.ceil(e.h/10)+' m':'';
 $('bJump').hidden=e.dead||!(e.st==='plane'&&onLand(e.x,e.y));
 const fighting=e.st==='ground'&&zone.ph!=='wait'&&!swimming(e);for(const id of['fire','bAim','bReload','slots','extra','cross'])$(id).style.visibility=fighting&&!e.dead?'':'hidden';
 $('bRun').style.visibility=e.st==='ground'?'':'hidden';
 $('weapon').textContent=e.heal?'Healing…':e.rel?'Reloading…':'';
 [0,1].forEach(i=>{const g=e.guns[i],el=$('slot'+i);el.classList.toggle('on',i===e.cur);el.disabled=!g;
  el.textContent=g?GUNS[g.k].n+'\n'+g.ammo+(i===e.cur?' / '+e.res:''):'Empty'});
 $('bHeal').textContent='Heal ('+e.med+')';const near=!e.dead&&gunNear(e);$('bTake').hidden=!near;if(near)$('bTake').textContent='Take '+GUNS[near.g].n;
 const big=$('map').classList.contains('big'),N=$('map').width,k=N/W;
 mm.fillStyle='#1f4f6b';mm.fillRect(0,0,N,N);mm.fillStyle='#4f7d3b';mm.beginPath();for(const[x,y]of INDIA)mm.lineTo(x*k,y*k);mm.fill();
 mm.fillStyle='#d9c08f';for(const f of floors)mm.fillRect(f.x*k,f.y*k,Math.max(2,f.w*k),Math.max(2,f.h*k));
 if(big){mm.font='700 17px system-ui';mm.textAlign='center';mm.fillStyle='#fff';for(const[n,x,y]of CITIES)mm.fillText(n,x*k,y*k)}
 mm.lineWidth=3;mm.strokeStyle='#fff';mm.beginPath();mm.arc(zone.x*k,zone.y*k,zone.r*k,0,TAU);mm.stroke();
 if(zone.r>90){mm.strokeStyle='#ffb02e';mm.beginPath();mm.arc(zone.nx*k,zone.ny*k,zone.nr*k,0,TAU);mm.stroke()}
 if(zone.pl&&(zone.ph==='wait'||zone.ph==='air')){const p=zone.pl;mm.setLineDash([14,10]);mm.strokeStyle='#ff5a4f';mm.lineWidth=4;mm.beginPath();mm.moveTo(p.ax*k,p.ay*k);mm.lineTo(p.bx*k,p.by*k);mm.stroke();mm.setLineDash([]);
  if(zone.ph==='air'&&p.k<1){mm.fillStyle='#ff5a4f';mm.beginPath();mm.arc(p.x*k,p.y*k,10,0,TAU);mm.fill()}}
 mm.fillStyle='#4dff6a';for(const o of ents)if(o!==e&&!o.dead&&ally(o,e)){mm.beginPath();mm.arc(o.x*k,o.y*k,9,0,TAU);mm.fill()}
 mm.save();mm.translate(e.x*k,e.y*k);mm.rotate(yaw);mm.fillStyle='#6fe0ff';mm.beginPath();mm.moveTo(14,0);mm.lineTo(-9,9);mm.lineTo(-9,-9);mm.fill();mm.restore();
 const near2=CITIES.reduce((a,c)=>Math.hypot(c[1]-e.x,c[2]-e.y)<Math.hypot(a[1]-e.x,a[2]-e.y)?c:a);$('alive').textContent+=' · near '+near2[0]}
$('map').addEventListener('pointerdown',e=>{e.stopPropagation();$('map').classList.toggle('big')});
addEventListener('keydown',e=>{if(e.code==='KeyM'&&state==='play')$('map').classList.toggle('big')});

/* ---------- controls ---------- */
const keys={},stick={id:null,x:0,y:0},look={id:null},fireDrag={id:null};let mouseFire=false,aiming=false,running=false;
const cv=$('c'),SIDE=24;
function turn(px){yaw=(yaw+px*.0045*opt.sens/100*(aiming?.5:1))%TAU}
function knob(x,y){$('stick').firstElementChild.style.transform=`translate(${x*42}px,${y*42}px)`}
function moveStick(e){let x=(e.clientX-stick.ox)/55,y=(e.clientY-stick.oy)/55;const l=Math.hypot(x,y);
 if(l>1){x/=l;y/=l}const dead=l<.12;stick.x=dead?0:x;stick.y=dead?0:y;knob(x,y)}
function dropStick(){stick.id=null;stick.x=stick.y=0;const el=$('stick');el.style.left=el.style.top='';if(typeof place==='function')place('stick');knob(0,0)}
function setRun(v){running=v;$('bRun').classList.toggle('on',v)}
function setAim(v){aiming=v;$('bAim').classList.toggle('on',v)}
function resetControls(){for(const k in keys)keys[k]=false;mouseFire=false;look.id=fireDrag.id=null;dropStick();setRun(false);setAim(false)}
function grab(el,e){try{el.setPointerCapture(e.pointerId)}catch(x){}}
cv.addEventListener('pointerdown',e=>{if(state!=='play')return;$('settings').hidden=true;
 if(e.pointerType==='mouse'){if(e.button===2){setAim(true);return}mouseFire=true;look.id=e.pointerId;look.lx=e.clientX;
  if(!document.pointerLockElement&&cv.requestPointerLock){try{const r=cv.requestPointerLock();r&&r.catch(()=>{})}catch(x){}}return}
 grab(cv,e);
 if(e.clientX<innerWidth*.45&&e.clientY>innerHeight*.3){if(stick.id!==null)return;const el=$('stick');
  Object.assign(stick,{id:e.pointerId,ox:e.clientX,oy:e.clientY,x:0,y:0});el.style.left=e.clientX+'px';el.style.top=e.clientY+'px'}
 else if(look.id===null){look.id=e.pointerId;look.lx=e.clientX}});
// the joystick ring itself is also a handle
$('stick').addEventListener('pointerdown',e=>{e.preventDefault();if(stick.id!==null)return;const r=$('stick').getBoundingClientRect();
 stick.id=e.pointerId;stick.ox=r.left+r.width/2;stick.oy=r.top+r.height/2;grab($('stick'),e);moveStick(e)});
$('fire').addEventListener('pointerdown',e=>{e.preventDefault();fireDrag.id=e.pointerId;fireDrag.lx=e.clientX;grab($('fire'),e);$('fire').classList.add('on')});
addEventListener('pointermove',e=>{
 if(e.pointerType==='mouse'){if(document.pointerLockElement)turn(e.movementX*.7);else if(look.id!==null){turn(e.clientX-look.lx);look.lx=e.clientX}return}
 if(e.pointerId===stick.id){moveStick(e);return}
 const d=e.pointerId===look.id?look:e.pointerId===fireDrag.id?fireDrag:null;if(d){turn((e.clientX-d.lx)*1.6);d.lx=e.clientX}});
function release(e){if(e.pointerType==='mouse'){mouseFire=false;if(e.button===2)setAim(false)}
 if(e.pointerId===stick.id)dropStick();if(e.pointerId===look.id)look.id=null;if(e.pointerId===fireDrag.id){fireDrag.id=null;$('fire').classList.remove('on')}}
addEventListener('pointerup',release);addEventListener('pointercancel',release);
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('blur',resetControls);
function act(n){if(state!=='play'||me().dead)return;if(role==='guest')hostConn.send({t:'act',n});else ACT[n](me())}
// buttons answer on touch-down, so they work while another finger is on the joystick
function press(id,fn){$(id).addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();fn()})}
press('bJump',()=>act('jump'));press('bHeal',()=>act('heal'));press('bReload',()=>act('reload'));press('bTake',()=>act('take'));
press('bRun',()=>setRun(!running));press('bAim',()=>setAim(!aiming));
for(const i of[0,1])press('slot'+i,()=>{if(me().cur!==i)act('swap')});
press('bSet',()=>$('settings').hidden=!$('settings').hidden);
press('map',()=>$('map').classList.toggle('big'));
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||state!=='play')return;
 if(e.code==='Enter'&&role!=='solo'){e.preventDefault();$('chat').hidden=false;document.exitPointerLock&&document.exitPointerLock();$('chattext').focus();return}keys[e.code]=true;if(e.repeat)return;
 const n={KeyR:'reload',KeyQ:'swap',KeyH:'heal',KeyE:'take'}[e.code];if(n)act(n);
 if((e.code==='Digit1'&&me().cur!==0)||(e.code==='Digit2'&&me().cur!==1))act('swap');
 if(e.code==='KeyM')$('map').classList.toggle('big');if(e.code==='KeyF'||e.code==='Space')act('jump')});
addEventListener('keyup',e=>keys[e.code]=false);
addEventListener('wheel',()=>act('swap'),{passive:true});
function applyUI(){document.documentElement.style.setProperty('--k',opt.size/100);$('sens').value=opt.sens;$('size').value=opt.size;$('assist').checked=opt.assist==='on'}
$('sens').oninput=()=>{opt.sens=+$('sens').value;save()};
$('size').oninput=()=>{opt.size=+$('size').value;save();applyUI()};
$('assist').onchange=()=>{opt.assist=$('assist').checked?'on':'off';save()};
function myInput(){const f=(keys.KeyW?1:0)-(keys.KeyS?1:0)-stick.y,side=(keys.KeyD?1:0)-(keys.KeyA?1:0)+stick.x,c=Math.cos(yaw),n=Math.sin(yaw);
 // the camera sits over the right shoulder: angle the shot so it meets the crosshair
 let d=300,best=.12;const e=me();for(const o of ents){if(o===e||o.dead||ally(o,e))continue;const ox=o.x-e.x,oy=o.y-e.y,along=ox*c+oy*n,off=Math.abs(-ox*n+oy*c-SIDE);
  if(along>30&&off/along<best){best=off/along;d=along}}
 return{mx:c*f-n*side,my:n*f+c*side,a:yaw+Math.atan2(SIDE,d),fire:mouseFire||fireDrag.id!==null||!!keys.Space,run:running||!!keys.ShiftLeft,assist:opt.assist==='on'}}

/* ---------- online: the room creator's device is the server ---------- */
let peer=null,hostConn=null,guests=[],netT=0,sentLoot=-1;
const PREFIX='india-lastzone-v8-';
const myName=()=>($('name').value.trim()||'Player').slice(0,12);
const status=t=>$('result').textContent=t;
function disconnect(){stopVoice();roster=[];$('chatlog').textContent='';$('social').hidden=true;$('chat').hidden=true;const p=peer;peer=null;hostConn=null;guests=[];if(p)p.destroy()}
function showHome(msg){if(state==='play'&&me()&&me().dead)record(false);disconnect();state='menu';role='solo';document.exitPointerLock&&document.exitPointerLock();
 $('menu').hidden=false;$('home').hidden=false;$('lobby').hidden=true;$('play').hidden=true;$('create').disabled=$('join').disabled=false;if(msg)status(msg)}
function showLobby(code,players,isHost){state='lobby';$('menu').hidden=false;$('home').hidden=true;$('lobby').hidden=false;$('play').hidden=true;
 $('room').textContent=code;const line=t=>players.filter(p=>p.team===t).map(p=>p.name).join(', ')||'empty';
 $('who').textContent='Squad A ('+players.filter(p=>p.team==='A').length+'/'+SQUAD+'): '+line('A')+'\nSquad B ('+players.filter(p=>p.team==='B').length+'/'+SQUAD+'): '+line('B')+(isHost?'':'\nWaiting for the host to start.');
 for(const t of['A','B'])$('team'+t).classList.toggle('on',myTeam===t);$('startBtn').hidden=!isHost}
let roomCode='',myTeam='A',roster=[],micStream=null,speaker=true,lastHost=0;
const outCalls=new Map(),voices=new Map();
const lobbyList=()=>[{name:myName(),team:myTeam,pid:peer.id},...guests.map(g=>({name:g.name,team:g.team,pid:g.conn.peer}))];
const count=t=>lobbyList().filter(p=>p.team===t).length;
function setRoster(list){roster=list;const mine=roster.find(p=>p.pid===peer.id);if(mine)myTeam=mine.team;$('social').hidden=false;syncVoice()}
function refreshLobby(show=true){const p=lobbyList();guests.forEach(g=>g.conn.open&&g.conn.send({t:'lobby',code:roomCode,players:p}));setRoster(p);if(show)showLobby(roomCode,p,true)}
function pickTeam(t){if(state!=='lobby')return;
 if(role==='host'){if(myTeam!==t&&count(t)<SQUAD){myTeam=t;refreshLobby()}}else if(hostConn&&hostConn.open)hostConn.send({t:'team',team:t})}
function dropGuest(g){if(!guests.includes(g))return;guests=guests.filter(x=>x!==g);g.conn.close();
 if(state!=='lobby'&&g.id>=0&&ents[g.id])ents[g.id].bot=true;refreshLobby(state==='lobby')}

/* ---------- squad chat ---------- */
function addChat(name,text){const d=document.createElement('div'),b=document.createElement('b');b.textContent=name+': ';d.append(b,String(text));$('chatlog').append(d);
 while($('chatlog').children.length>30)$('chatlog').firstChild.remove();$('chatlog').scrollTop=1e6;
 if($('chat').hidden){$('toast').textContent=name+': '+text;clearTimeout(addChat.t);addChat.t=setTimeout(()=>$('toast').textContent='',4000)}}
function relayChat(team,name,text){if(team===myTeam)addChat(name,text);for(const g of guests)if(g.team===team&&g.conn.open)g.conn.send({t:'chat',name,text})}
function sendChat(text){text=String(text).trim().slice(0,100);if(!text)return;
 if(role==='host')relayChat(myTeam,myName(),text);else if(role==='guest'&&hostConn&&hostConn.open)hostConn.send({t:'chat',text})}

/* ---------- squad voice: whoever has the mic on calls each squadmate ---------- */
const mates=()=>peer?roster.filter(p=>p.team===myTeam&&p.pid!==peer.id):[];
function syncVoice(){for(const c of outCalls.values())c.close();outCalls.clear();
 const ids=mates().map(p=>p.pid);for(const[id,v]of voices)if(!ids.includes(id)){v.call.close();v.el.srcObject=null;voices.delete(id)}
 if(micStream&&peer)for(const id of ids){const c=peer.call(id,micStream);if(c)outCalls.set(id,c)}}
function hearCalls(p){p.on('call',call=>{if(peer!==p||!mates().some(m=>m.pid===call.peer)){call.close();return}
 call.answer();call.on('stream',st=>{const old=voices.get(call.peer),el=old?old.el:new Audio();if(old&&old.call!==call)old.call.close();el.srcObject=st;el.muted=!speaker;el.play().catch(()=>{});voices.set(call.peer,{call,el})})})}
function stopVoice(){if(micStream)micStream.getTracks().forEach(t=>t.stop());micStream=null;for(const c of outCalls.values())c.close();outCalls.clear();
 for(const v of voices.values()){v.call.close();v.el.srcObject=null}voices.clear();$('bMic').classList.remove('on')}
async function toggleMic(){for(const v of voices.values())v.el.play().catch(()=>{});
 if(micStream){micStream.getTracks().forEach(t=>t.stop());micStream=null}
 else{const p=peer;try{const st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   if(peer!==p||!p){st.getTracks().forEach(t=>t.stop());return}micStream=st}catch(e){addChat('Game','Mic not allowed. Turn on microphone permission for this site.');return}}
 $('bMic').classList.toggle('on',!!micStream);syncVoice()}
// drop players whose phone went silent (closed app, lost network)
setInterval(()=>{if(!peer)return;const now=Date.now();
 if(role==='host')for(const g of[...guests]){if(now-g.seen>12000)dropGuest(g);else if(g.conn.open)g.conn.send({t:'ping'})}
 else if(role==='guest'&&hostConn&&hostConn.open){hostConn.send({t:'ping'});if(lastHost&&now-lastHost>20000)showHome('Lost connection to the host.')}},2000);
function createRoom(){disconnect();role='host';$('create').disabled=$('join').disabled=true;status('Creating room…');
 roomCode=Array.from({length:5},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random()*32|0]).join('');
 myTeam='A';const p=peer=new Peer(PREFIX+roomCode,window.PEER_OPTS||{});hearCalls(p);
 p.on('open',()=>{status('Share this code with friends.');refreshLobby()});
 p.on('error',e=>{if(peer===p&&!p.open)showHome('Could not create a room. Check your internet and try again.')});
 p.on('disconnected',()=>{if(peer===p&&!p.destroyed)p.reconnect()});
 p.on('connection',conn=>{let g=null;
  conn.on('data',d=>{if(peer!==p||!d)return;if(g)g.seen=Date.now();
   if(d.t==='hello'&&!g){if(state!=='lobby'||guests.length>=MAXP-1){conn.send({t:'no',why:state!=='lobby'?'That match already started.':'Room is full.'});return}
    g={conn,name:String(d.name||'Player').slice(0,12),look:d.look,id:-1,team:count('A')<SQUAD?'A':'B',seen:Date.now(),said:0};guests.push(g);refreshLobby()}
   else if(g&&d.t==='team'){if(state==='lobby'&&(d.team==='A'||d.team==='B')&&g.team!==d.team&&count(d.team)<SQUAD){g.team=d.team;refreshLobby()}}
   else if(g&&d.t==='chat'){if(Date.now()-g.said>500){g.said=Date.now();const text=String(d.text||'').trim().slice(0,100);if(text)relayChat(g.team,g.name,text)}}
   else if(g&&g.id>=0&&ents[g.id]&&!ents[g.id].bot){const e=ents[g.id];
    if(d.t==='in')e.input={mx:num(d.mx,-1,1),my:num(d.my,-1,1),a:num(d.a,-10,10),fire:!!d.fire,run:!!d.run,assist:!!d.assist};
    else if(d.t==='act'&&Object.hasOwn(ACT,d.n)&&!e.dead)ACT[d.n](e)}});
  conn.on('close',()=>{if(peer===p&&g)dropGuest(g)})})}
function joinRoom(){const code=$('code').value.trim().toUpperCase();if(code.length!==5){status('Enter the 5-letter room code.');return}
 disconnect();role='guest';$('create').disabled=$('join').disabled=true;status('Joining…');
 lastHost=0;const p=peer=new Peer(window.PEER_OPTS||{});hearCalls(p);
 const timer=setTimeout(()=>{if(peer===p&&state==='menu')showHome('Could not connect. Check the code, or put both devices on the same Wi-Fi.')},15000);
 p.on('error',e=>{if(peer!==p)return;clearTimeout(timer);showHome(e.type==='peer-unavailable'?'No room with that code.':'Connection problem. Try again.')});
 p.on('open',()=>{const c=hostConn=p.connect(PREFIX+code,{reliable:true});
  c.on('open',()=>c.send({t:'hello',name:myName(),look:opt.look}));
  c.on('close',()=>{if(peer===p)showHome('The host left the game.')});
  c.on('data',d=>{if(peer!==p)return;clearTimeout(timer);lastHost=Date.now();
   if(d.t==='no')showHome(d.why);
   else if(d.t==='lobby'){if(state==='menu')status('Joined the room.');setRoster(d.players);if(state!=='play')showLobby(d.code,d.players,false)}
   else if(d.t==='chat')addChat(d.name,d.text);
   else if(d.t==='start'){({walls,floors,props,bushes,loot,ents,zone}=d);shots=[];myId=d.you;begin()}
   else if(d.t==='snap'&&state!=='lobby'){d.e.forEach((o,i)=>Object.assign(ents[i],o));shots=d.s;zone=d.z;if(d.l)loot=d.l}
   else if(d.t==='over')finish(d.winner)})})}
const pub=e=>({x:e.x,y:e.y,a:e.a,hp:e.hp,guns:e.guns,cur:e.cur,res:e.res,med:e.med,rel:e.rel,heal:e.heal,flash:e.flash,dead:e.dead,kills:e.kills,bot:e.bot,name:e.name,look:e.look,st:e.st,h:e.h,team:e.team,rank:e.rank});
function broadcast(){const s=shots.map(({x,y,vx,vy})=>({x,y,vx,vy})),m={t:'snap',e:ents.map(pub),s,z:zone};
 if(sentLoot!==lootVer){m.l=loot;sentLoot=lootVer}
 for(const g of guests)if(g.conn.open)g.conn.send(m)}
function startMatch(){
 const names=role==='host'?lobbyList().map(p=>p.name):[myName()];buildMatch(names,[opt.look,...guests.map(g=>g.look)]);ents[0].team=role==='host'?myTeam:'A';guests.forEach((g,i)=>ents[i+1].team=g.team);deploy(role==='host'?20:12);myId=0;sentLoot=lootVer;
 guests.forEach((g,i)=>{g.id=i+1;g.conn.send({t:'start',you:g.id,walls,floors,props,bushes,loot,zone,ents:ents.map(pub)})});begin()}
function begin(){recorded=false;state='play';yaw=zone.pl?Math.atan2(zone.pl.by-zone.pl.ay,zone.pl.bx-zone.pl.ax):0;resize();buildScene();$('menu').hidden=true;$('play').hidden=false;resetControls();$('settings').hidden=true}
let recorded=true;
function record(won){if(recorded||typeof recordMatch!=='function')return 0;recorded=true;const e=me();
 return recordMatch({rank:won?1:e.rank||ents.filter(o=>!o.dead).length||1,kills:e.kills,won,online:role!=='solo'})}
function finish(winner){state='over';document.exitPointerLock&&document.exitPointerLock();
 const e=me(),won=winner>=0&&ally(ents[winner],e);const gained=record(won);$('menu').hidden=false;$('play').hidden=true;
 status((won?'Winner! Your squad is the last one standing.':(winner<0?'Nobody':ents[winner].bot?ents[winner].name:'Squad '+ents[winner].team)+' won the match.')+' Your kills: '+e.kills+'.'+(gained?' +'+gained+' XP.':''));
 if(role==='host'){$('home').hidden=true;$('lobby').hidden=false;state='lobby';refreshLobby()}
 else if(role==='guest'){$('home').hidden=true;$('lobby').hidden=false;$('startBtn').hidden=true}
 else{$('home').hidden=false;$('lobby').hidden=true}}
function checkEnd(){const alive=ents.filter(e=>!e.dead);
 if(new Set(alive.map(e=>e.team)).size>1&&ents.some(e=>!e.bot&&!e.dead))return;
 const w=alive.length?ents.indexOf(alive.sort((a,b)=>b.hp-a.hp)[0]):-1;
 if(role==='host'){broadcast();guests.forEach(g=>g.conn.send({t:'over',winner:w}))}
 finish(w)}

/* ---------- menu + loop ---------- */
$('name').value=opt.name;$('name').oninput=()=>{opt.name=$('name').value;save()};
document.querySelectorAll('[data-k]').forEach(row=>{const k=row.dataset.k,paint=()=>[...row.children].forEach(b=>b.classList.toggle('on',b.dataset.v===opt[k]));
 row.onclick=e=>{const v=e.target.dataset.v;if(v){opt[k]=v;paint();save();resize();if(k==='look')preview()}};paint()});
// phones: go full screen and hold the screen sideways (needs a tap, so ask on the menu buttons)
async function goLandscape(){if(!matchMedia('(pointer:coarse)').matches)return;
 try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen({navigationUI:'hide'});await screen.orientation.lock('landscape')}catch(e){}}
for(const id of['solo','create','join','startBtn'])$(id).addEventListener('click',goLandscape);
// install button: use the browser's own prompt where there is one, otherwise explain
let installPrompt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
addEventListener('appinstalled',()=>$('install').hidden=true);
if(matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches&&!document.fullscreenElement)$('install').hidden=true;
$('install').onclick=async()=>{if(installPrompt){installPrompt.prompt();installPrompt=null;return}
 $('howto').hidden=false;$('howto').textContent=/iphone|ipad/i.test(navigator.userAgent)?'iPhone: open in Safari, tap Share, then Add to Home Screen.':'Open in Chrome or Edge, then choose Install app or Add to Home screen from the browser menu.'};
$('solo').onclick=()=>{disconnect();role='solo';startMatch()};
$('create').onclick=createRoom;$('join').onclick=joinRoom;
$('startBtn').onclick=()=>{if(role==='host')startMatch()};
$('leave').onclick=()=>showHome('You left the room.');
for(const t of['A','B'])$('team'+t).onclick=()=>pickTeam(t);
$('bChat').onclick=()=>{$('chat').hidden=!$('chat').hidden;$('toast').textContent=''};
$('chatform').onsubmit=e=>{e.preventDefault();sendChat($('chattext').value);$('chattext').value=''};
$('quick').onclick=e=>{if(e.target.tagName==='BUTTON'){sendChat(e.target.textContent);if(state==='play')$('chat').hidden=true}};
$('bMic').onclick=toggleMic;
$('bSpk').onclick=()=>{speaker=!speaker;for(const v of voices.values()){v.el.muted=!speaker;v.el.play().catch(()=>{})}$('bSpk').textContent=speaker?'🔊':'🔇'};
let last=performance.now(),hudT=0;
function tick(t){const dt=Math.min(.05,(t-last)/1000);last=t;
 if(state==='play'){
  const inp=myInput();
  if(role==='guest'){netT+=dt;if(netT>.033&&hostConn&&hostConn.open){netT=0;hostConn.send({t:'in',...inp})}}
  else if(!(role==='solo'&&typeof editing!=='undefined'&&editing)){me().input=inp;simulate(dt);if(role==='host'&&(netT+=dt)>.066){netT=0;broadcast()}checkEnd()}
 }
 if(state==='play'){syncScene(dt,t/1000);if((hudT-=dt)<=0){hud();hudT=.1}renderer.render(scene,camera)}
 requestAnimationFrame(tick)}
applyUI();resize();preview();requestAnimationFrame(tick);
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
