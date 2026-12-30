'use strict';
const $=id=>document.getElementById(id),TAU=Math.PI*2,W=3000,R=16,TOTAL=20,MAXP=8;
const GUNS={
 pistol:{n:'Pistol',dmg:16,gap:.34,mag:12,rel:1.1,spd:800,spr:.04,pel:1,range:460,col:0xcfd6da},
 rifle:{n:'Rifle',dmg:15,gap:.11,mag:30,rel:1.8,spd:1000,spr:.05,pel:1,range:620,col:0xffb02e},
 shotgun:{n:'Shotgun',dmg:11,gap:.8,mag:5,rel:2,spd:750,spr:.2,pel:7,range:270,col:0xff5a4f},
 sniper:{n:'Sniper',dmg:75,gap:1.3,mag:5,rel:2.3,spd:1500,spr:.008,pel:1,range:1000,col:0x6fd0ff}};
const DIFF={easy:{spr:.2,react:.8,dmg:.5},normal:{spr:.11,react:.45,dmg:.75},hard:{spr:.05,react:.2,dmg:1}};
const opt={gfx:'med',diff:'normal',name:''};
try{Object.assign(opt,JSON.parse(localStorage.getItem('blz')||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem('blz',JSON.stringify(opt))}catch(e){}};
const rnd=(a,b)=>a+Math.random()*(b-a),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const num=(v,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):0;

/* ---------- world state (host simulates, guests mirror) ---------- */
let walls=[],floors=[],props=[],bushes=[],loot=[],ents=[],shots=[],zone=null,myId=0,role='solo',state='menu',yaw=0,nextId=1,lootVer=0;
const me=()=>ents[myId];
function blocked(x,y,r){
 for(const w of walls){const cx=Math.max(w.x,Math.min(x,w.x+w.w)),cy=Math.max(w.y,Math.min(y,w.y+w.h));if((x-cx)**2+(y-cy)**2<r*r)return true}
 for(const p of props)if((x-p.x)**2+(y-p.y)**2<(r+p.r)**2)return true;
 return x<r||y<r||x>W-r||y>W-r}
function spot(r){let x,y,i=0;do{x=rnd(80,W-80);y=rnd(80,W-80)}while(blocked(x,y,r)&&++i<60);return{x,y}}
const drop=(x,y,o)=>{loot.push({i:nextId++,x,y,...o});lootVer++};
const gunItem=()=>{const r=Math.random();return{t:'gun',g:r<.45?'rifle':r<.7?'shotgun':r<.85?'sniper':'pistol'}};
function house(x,y,w,h){const t=14,d=80,hw=(w-d)/2,hh=(h-d)/2;floors.push({x,y,w,h});
 walls.push({x,y,w:hw,h:t},{x:x+w-hw,y,w:hw,h:t},{x,y:y+h-t,w:hw,h:t},{x:x+w-hw,y:y+h-t,w:hw,h:t},
 {x,y,w:t,h:hh},{x,y:y+h-hh,w:t,h:hh},{x:x+w-t,y,w:t,h:hh},{x:x+w-t,y:y+h-hh,w:t,h:hh});
 drop(x+w/2-30,y+h/2,gunItem());drop(x+w/2+30,y+h/2,Math.random()<.5?{t:'med'}:{t:'ammo'})}
const weapon=k=>({k,ammo:GUNS[k].mag});
const fighter=(p,bot,name)=>({x:p.x,y:p.y,bot,name,hp:100,a:rnd(0,TAU),guns:[weapon('pistol')],cur:0,res:60,med:1,cool:0,rel:0,heal:0,flash:0,dead:false,kills:0,
 input:{mx:0,my:0,a:0,fire:false},tx:p.x,ty:p.y,think:0,see:null,seeT:0,stuck:0,side:1});

function buildMatch(names){
 walls=[];floors=[];props=[];bushes=[];loot=[];shots=[];ents=[];nextId=1;
 for(let i=0;i<4;i++)for(let j=0;j<4;j++)if(Math.random()<.7)house(180+i*730+rnd(0,180),180+j*730+rnd(0,180),rnd(210,300),rnd(190,270));
 for(let i=0;i<150;i++){const p=spot(50),tree=i<110;props.push({x:p.x,y:p.y,r:tree?rnd(16,24):rnd(20,34),tree})}
 for(let i=0;i<80;i++){const p=spot(20);bushes.push({x:p.x,y:p.y,r:rnd(30,46)})}
 for(let i=0;i<60;i++){const p=spot(20),r=Math.random();drop(p.x,p.y,r<.4?gunItem():r<.7?{t:'ammo'}:{t:'med'})}
 for(let i=0;i<TOTAL;i++){let p,n=0;do{p=spot(30)}while(ents.some(e=>dist(e,p)<300)&&++n<40);
  ents.push(fighter(p,i>=names.length,i<names.length?names[i]:'Bot '+i))}
 zone={x:W/2,y:W/2,r:2150,nx:W/2,ny:W/2,nr:2150,wait:30,sp:0,mx:0,my:0,dps:3};nextZone()}
function nextZone(){zone.nr=zone.r*.6;const a=rnd(0,TAU),d=rnd(0,(zone.r-zone.nr)*.7);zone.nx=zone.x+Math.cos(a)*d;zone.ny=zone.y+Math.sin(a)*d;zone.wait=28;zone.sp=0}

/* ---------- simulation ---------- */
function reload(e){const w=e.guns[e.cur];if(!e.rel&&w.ammo<GUNS[w.k].mag&&(e.bot||e.res>0)){e.rel=GUNS[w.k].rel;e.heal=0}}
function heal(e){if(!e.heal&&e.med>0&&e.hp<100){e.heal=2.2;e.rel=0}}
function swap(e){if(e.guns.length>1){e.cur^=1;e.rel=0;e.cool=.25}}
const gunNear=e=>loot.find(l=>l.t==='gun'&&dist(e,l)<R+20&&!e.guns.some(w=>w.k===l.g));
function take(e){const l=gunNear(e);if(!l)return;const old=e.guns[e.cur].k;e.guns[e.cur]=weapon(l.g);l.g=old;e.rel=0;lootVer++}
const ACT={reload,heal,swap,take};
function fire(e){const w=e.guns[e.cur],G=GUNS[w.k];if(e.cool>0||e.rel)return;if(!w.ammo){reload(e);return}
 w.ammo--;e.cool=G.gap*(e.bot?1.6:1);e.heal=0;e.flash=.08;const D=DIFF[opt.diff];
 for(let i=0;i<G.pel;i++){const a=e.a+rnd(-G.spr,G.spr)+(e.bot?rnd(-D.spr,D.spr):0);
  shots.push({x:e.x,y:e.y,vx:Math.cos(a)*G.spd,vy:Math.sin(a)*G.spd,life:G.range/G.spd,dmg:G.dmg*(e.bot?D.dmg:1),by:e})}
 if(!w.ammo)reload(e)}
function walk(e,dx,dy,dt){const s=(e.bot?150:185)*(e.heal?.45:1)*dt,nx=e.x+dx*s,ny=e.y+dy*s;if(!blocked(nx,e.y,R))e.x=nx;if(!blocked(e.x,ny,R))e.y=ny}
function hurt(e,n,by){if(e.dead)return;e.hp-=n;if(e.hp>0)return;e.hp=0;e.dead=true;
 const w=e.guns[e.cur];if(w.k!=='pistol')drop(e.x,e.y,{t:'gun',g:w.k});drop(e.x+20,e.y,{t:'ammo'});if(Math.random()<.5)drop(e.x-20,e.y,{t:'med'});
 if(by)by.kills++}
function sight(a,b){const n=Math.ceil(dist(a,b)/24);for(let i=1;i<n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,2))return false;return true}
const hidden=(o,from)=>dist(o,from)>90&&o.flash<=0&&bushes.some(b=>dist(o,b)<b.r);
function bot(e,dt){const D=DIFF[opt.diff];
 if((e.think-=dt)<=0){e.think=rnd(.2,.35);let best=null,bd=430;
  for(const o of ents){if(o===e||o.dead)continue;const d=dist(e,o);if(d<bd&&!hidden(o,e)&&sight(e,o)){best=o;bd=d}}
  if(best!==e.see){e.see=best;e.seeT=0}
  if(Math.random()<.2)e.side*=-1;
  if(Math.hypot(e.x-zone.nx,e.y-zone.ny)>zone.nr*.85){e.tx=zone.nx+rnd(-80,80);e.ty=zone.ny+rnd(-80,80)}
  else if(!best){let item=null,id=350;for(const l of loot){const d=dist(e,l);if(d<id&&(l.t!=='gun'||e.guns[0].k==='pistol'&&l.g!=='pistol')){item=l;id=d}}
   if(item){e.tx=item.x;e.ty=item.y}else if(Math.hypot(e.x-e.tx,e.y-e.ty)<40||e.stuck>.5){const a=rnd(0,TAU);e.tx=e.x+Math.cos(a)*300;e.ty=e.y+Math.sin(a)*300;e.stuck=0}}}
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
 walk(e,dx,dy,dt);e.a=i.a;
 if(i.fire){const G=GUNS[e.guns[e.cur].k];let bd=.12;const base=i.a; // small aim assist
  for(const o of ents){if(o===e||o.dead||dist(e,o)>G.range||hidden(o,e)||!sight(e,o))continue;
   const t=Math.atan2(o.y-e.y,o.x-e.x),df=Math.abs(Math.atan2(Math.sin(t-base),Math.cos(t-base)));if(df<bd){bd=df;e.a=t}}
  fire(e)}}
function simulate(dt){
 if(zone.wait>0)zone.wait-=dt;
 else if(zone.r>90){if(!zone.sp){zone.sp=(zone.r-zone.nr)/20;zone.mx=(zone.nx-zone.x)/20;zone.my=(zone.ny-zone.y)/20}
  zone.r-=zone.sp*dt;zone.x+=zone.mx*dt;zone.y+=zone.my*dt;if(zone.r<=zone.nr){zone.r=zone.nr;zone.dps+=3;if(zone.r>90)nextZone()}}
 else zone.r=Math.max(0,zone.r-6*dt);
 for(const e of ents){if(e.dead)continue;e.cool=Math.max(0,e.cool-dt);e.flash-=dt;
  if(e.rel&&(e.rel-=dt)<=0){e.rel=0;const w=e.guns[e.cur],need=GUNS[w.k].mag-w.ammo,n=e.bot?need:Math.min(need,e.res);w.ammo+=n;if(!e.bot)e.res-=n}
  if(e.heal&&(e.heal-=dt)<=0){e.heal=0;e.med--;e.hp=Math.min(100,e.hp+60)}
  e.bot?bot(e,dt):human(e,dt);
  if(Math.hypot(e.x-zone.x,e.y-zone.y)>zone.r)hurt(e,zone.dps*dt);
  if(e.dead)continue;
  for(let i=loot.length-1;i>=0;i--){const l=loot[i];if(dist(e,l)>R+16)continue;let got=true;
   if(l.t==='med'){if(e.med<5)e.med++;else got=false}
   else if(l.t==='ammo'){if(!e.bot)e.res+=30}
   else if(e.bot){if(e.guns[0].k==='pistol'&&l.g!=='pistol')e.guns=[weapon(l.g)];else got=false}
   else if(e.guns.some(w=>w.k===l.g))e.res+=GUNS[l.g].mag;
   else if(e.guns.length<2){e.guns.push(weapon(l.g));e.cur=1;e.rel=0}else got=false;
   if(got){loot.splice(i,1);lootVer++}}}
 for(let i=shots.length-1;i>=0;i--){const s=shots[i];s.life-=dt;let done=s.life<=0;const n=Math.ceil(Math.hypot(s.vx,s.vy)*dt/10);
  for(let k=0;k<n&&!done;k++){s.x+=s.vx*dt/n;s.y+=s.vy*dt/n;if(blocked(s.x,s.y,2)){done=true;break}
   for(const e of ents)if(e!==s.by&&!e.dead&&(e.x-s.x)**2+(e.y-s.y)**2<(R+2)**2){hurt(e,s.dmg,s.by);done=true;break}}
  if(done)shots.splice(i,1)}}

/* ---------- 3D ---------- */
const T=THREE,scene=new T.Scene();scene.background=new T.Color(0x9fd0ee);
const renderer=new T.WebGLRenderer({canvas:$('c'),antialias:opt.gfx!=='low',powerPreference:'high-performance'});
const camera=new T.PerspectiveCamera(65,1,5,4000);
scene.add(new T.HemisphereLight(0xffffff,0x44553a,2.2));const sun=new T.DirectionalLight(0xffffff,1.4);sun.position.set(1,2,.6);scene.add(sun);
function resize(){const d=devicePixelRatio||1,r={low:Math.min(d,.7),med:Math.min(d,1.2),high:Math.min(d,2)}[opt.gfx];
 renderer.setPixelRatio(r);renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 const far={low:1100,med:1800,high:2800}[opt.gfx];camera.far=far+500;scene.fog=new T.Fog(0x9fd0ee,far*.55,far);camera.updateProjectionMatrix()}
addEventListener('resize',resize);
const mat=c=>new T.MeshLambertMaterial({color:c});
const geo={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(1,1,1,7),cone:new T.ConeGeometry(1,1,7),rock:new T.DodecahedronGeometry(1),ball:new T.IcosahedronGeometry(1,1)};
const M={ground:mat(0x5d8c46),floor:mat(0xa98c66),wall:mat(0xc9775a),trunk:mat(0x6b4a2c),leaf:mat(0x2b6a32),rock:mat(0x8b9089),bush:mat(0x3c7f3d),
 skin:mat(0xe8b98f),mine:mat(0x2f6fd6),foe:mat(0xc4472f),friend:mat(0x8a4fd0),dark:mat(0x333333),white:mat(0xffffff),red:mat(0xe0362c),ammo:mat(0xe6c24a)};
for(const k in GUNS)M[k]=mat(GUNS[k].col);
const mesh=(g,m,sx,sy,sz,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.scale.set(sx,sy,sz);o.position.set(x,y,z);return o};
let world=new T.Group(),people=[],lootMeshes=new Map(),shotPool=[],zoneMesh;
scene.add(world);
function instanced(g,m,list,fn){if(!list.length)return;const o=new T.InstancedMesh(g,m,list.length),d=new T.Object3D();
 list.forEach((p,i)=>{fn(d,p);d.updateMatrix();o.setMatrixAt(i,d.matrix)});o.computeBoundingSphere();world.add(o)}
function buildScene(){
 world.children.forEach(o=>o.isInstancedMesh&&o.dispose());scene.remove(world);world=new T.Group();scene.add(world);lootMeshes=new Map();shotPool=[];
 world.add(mesh(geo.box,M.ground,W,2,W,W/2,-1,W/2));
 world.add(mesh(geo.box,mat(0x2a6788),W*4,2,W*4,W/2,-6,W/2));
 for(const f of floors)world.add(mesh(geo.box,M.floor,f.w,1,f.h,f.x+f.w/2,.5,f.y+f.h/2));
 for(const w of walls)world.add(mesh(geo.box,M.wall,w.w,48,w.h,w.x+w.w/2,24,w.y+w.h/2));
 const trees=props.filter(p=>p.tree),rocks=props.filter(p=>!p.tree);
 instanced(geo.cyl,M.trunk,trees,(d,p)=>{d.position.set(p.x,30,p.y);d.scale.set(p.r*.45,60,p.r*.45)});
 instanced(geo.cone,M.leaf,trees,(d,p)=>{d.position.set(p.x,95,p.y);d.scale.set(p.r*2,90,p.r*2)});
 instanced(geo.rock,M.rock,rocks,(d,p)=>{d.position.set(p.x,p.r*.45,p.y);d.scale.set(p.r,p.r*.8,p.r)});
 instanced(geo.ball,M.bush,bushes,(d,p)=>{d.position.set(p.x,8,p.y);d.scale.set(p.r,26,p.r)});
 zoneMesh=new T.Mesh(new T.CylinderGeometry(1,1,1,64,1,true),new T.MeshBasicMaterial({color:0x8b5cf6,transparent:true,opacity:.3,side:T.DoubleSide,depthWrite:false}));world.add(zoneMesh);
 people=ents.map((e,i)=>{const g=new T.Group(),skin=i===myId?M.mine:e.bot?M.foe:M.friend;
  const legL=mesh(geo.box,M.dark,7,16,7,0,8,-6),legR=mesh(geo.box,M.dark,7,16,7,0,8,6),gun=mesh(geo.box,M.pistol,26,4,4,15,28,8);
  g.add(legL,legR,mesh(geo.box,skin,12,20,22,0,26,0),mesh(geo.ball,M.skin,8,8,8,0,44,0),gun);world.add(g);
  return{g,legL,legR,gun,x:e.x,y:e.y,step:0}})}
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
  p.g.visible=!e.dead&&(e===view||!hidden(e,view));p.g.position.set(p.x,0,p.y);p.g.rotation.y=-(i===myId&&!e.dead?yaw:e.a);
  p.legL.position.x=moving?Math.sin(p.step)*7:0;p.legR.position.x=-p.legL.position.x;
  p.gun.material=e.flash>0?M.white:M[e.guns[e.cur].k]});
 while(shotPool.length<shots.length){const s=mesh(geo.box,M.ammo,18,2,2);shotPool.push(s);world.add(s)}
 shotPool.forEach((m,i)=>{const s=shots[i];m.visible=!!s;if(s){if(role==='guest'){s.x+=s.vx*dt;s.y+=s.vy*dt}m.position.set(s.x,28,s.y);m.rotation.y=-Math.atan2(s.vy,s.vx)}});
 zoneMesh.position.set(zone.x,150,zone.y);zoneMesh.scale.set(Math.max(1,zone.r),300,Math.max(1,zone.r));
 // camera: behind and above the player you are watching
 const i=ents.indexOf(view),p=people[i],a=me().dead?view.a:yaw,cx=Math.cos(a),cz=Math.sin(a);
 camera.position.set(p.x-cx*125-cz*24,105,p.y-cz*125+cx*24);camera.lookAt(p.x+cx*110-cz*24,20,p.y+cz*110+cx*24)}
const viewer=()=>me().dead?ents.find(e=>!e.dead)||me():me();

/* ---------- HUD ---------- */
const mm=$('map').getContext('2d');
function hud(){const e=me(),w=e.guns[e.cur];
 $('alive').textContent=ents.filter(o=>!o.dead).length+' alive';$('kills').textContent='Kills: '+e.kills;
 $('hp').style.width=e.hp+'%';$('hp').style.background=e.hp<35?'#ff5a4f':'#62d27a';
 $('zoneT').textContent=Math.hypot(e.x-zone.x,e.y-zone.y)>zone.r?'Outside the circle!':zone.wait>0&&zone.r>90?'Circle closes in '+Math.ceil(zone.wait)+'s':'Circle closing';
 $('msg').textContent=e.dead?'You are out. Watching '+viewer().name:'';
 $('weapon').textContent=e.heal?'Healing…':e.rel?'Reloading…':GUNS[w.k].n+'  '+w.ammo+' / '+e.res;
 $('bHeal').textContent='Heal ('+e.med+')';const near=!e.dead&&gunNear(e);$('bTake').hidden=!near;if(near)$('bTake').textContent='Take '+GUNS[near.g].n;
 const k=208/W;mm.fillStyle='#33552a';mm.fillRect(0,0,208,208);mm.fillStyle='#a98c66';for(const f of floors)mm.fillRect(f.x*k,f.y*k,f.w*k,f.h*k);
 mm.lineWidth=3;mm.strokeStyle='#fff';mm.beginPath();mm.arc(zone.x*k,zone.y*k,zone.r*k,0,TAU);mm.stroke();
 mm.save();mm.translate(e.x*k,e.y*k);mm.rotate(yaw);mm.fillStyle='#6fd0ff';mm.beginPath();mm.moveTo(9,0);mm.lineTo(-6,6);mm.lineTo(-6,-6);mm.fill();mm.restore()}

/* ---------- controls ---------- */
const keys={},stick={id:null,x:0,y:0},look={id:null};let mouseFire=false,touchFire=null;
const cv=$('c');
function turn(px){yaw=(yaw+px*.005)%TAU}
cv.addEventListener('pointerdown',e=>{if(state!=='play')return;
 if(e.pointerType==='mouse'){look.id=e.pointerId;look.lx=e.clientX;if(e.button===0){mouseFire=true}
  if(!document.pointerLockElement&&cv.requestPointerLock){try{const r=cv.requestPointerLock();r&&r.catch(()=>{})}catch(x){}}return}
 try{cv.setPointerCapture(e.pointerId)}catch(x){}
 if(e.clientX<innerWidth/2){if(stick.id!==null)return;Object.assign(stick,{id:e.pointerId,ox:e.clientX,oy:e.clientY,x:0,y:0});$('stick').style.left=e.clientX+'px';$('stick').style.top=e.clientY+'px';$('stick').hidden=false}
 else if(look.id===null){look.id=e.pointerId;look.lx=e.clientX}});
addEventListener('pointermove',e=>{
 if(e.pointerType==='mouse'){if(document.pointerLockElement)turn(e.movementX*.6);else if(look.id!==null){turn(e.clientX-look.lx);look.lx=e.clientX}return}
 if(e.pointerId===stick.id){let x=(e.clientX-stick.ox)/50,y=(e.clientY-stick.oy)/50;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}stick.x=x;stick.y=y;$('stick').firstElementChild.style.transform=`translate(${x*35}px,${y*35}px)`}
 else if(e.pointerId===look.id||e.pointerId===touchFire){const s=e.pointerId===look.id?look:fireDrag;turn((e.clientX-s.lx)*1.4);s.lx=e.clientX}});
const fireDrag={lx:0};
$('fire').addEventListener('pointerdown',e=>{e.preventDefault();touchFire=e.pointerId;fireDrag.lx=e.clientX});
function release(e){if(e.pointerType==='mouse')mouseFire=false;if(e.pointerId===stick.id){stick.id=null;stick.x=stick.y=0;$('stick').hidden=true;$('stick').firstElementChild.style.transform=''}
 if(e.pointerId===look.id)look.id=null;if(e.pointerId===touchFire)touchFire=null}
addEventListener('pointerup',release);addEventListener('pointercancel',release);
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;mouseFire=false;touchFire=stick.id=look.id=null;stick.x=stick.y=0});
function act(n){if(state!=='play'||me().dead)return;if(role==='guest')hostConn.send({t:'act',n});else ACT[n](me())}
addEventListener('keydown',e=>{if(state!=='play')return;keys[e.code]=true;const n={KeyR:'reload',KeyQ:'swap',KeyH:'heal',KeyE:'take'}[e.code];if(n&&!e.repeat)act(n)});
addEventListener('keyup',e=>keys[e.code]=false);
for(const[id,n]of[['bHeal','heal'],['bReload','reload'],['bSwap','swap'],['bTake','take']])$(id).onclick=()=>act(n);
function myInput(){const f=(keys.KeyW?1:0)-(keys.KeyS?1:0)-stick.y,s=(keys.KeyD?1:0)-(keys.KeyA?1:0)+stick.x,c=Math.cos(yaw),n=Math.sin(yaw);
 return{mx:c*f-n*s,my:n*f+c*s,a:yaw,fire:mouseFire||touchFire!==null}}

/* ---------- online: the room creator's device is the server ---------- */
let peer=null,hostConn=null,guests=[],netT=0,sentLoot=-1;
const PREFIX='india-lastzone-v1-';
const myName=()=>($('name').value.trim()||'Player').slice(0,12);
const status=t=>$('result').textContent=t;
function disconnect(){const p=peer;peer=null;hostConn=null;guests=[];if(p)p.destroy()}
function showHome(msg){disconnect();state='menu';role='solo';document.exitPointerLock&&document.exitPointerLock();
 $('menu').hidden=false;$('home').hidden=false;$('lobby').hidden=true;$('play').hidden=true;$('create').disabled=$('join').disabled=false;if(msg)status(msg)}
function showLobby(code,players,isHost){state='lobby';$('menu').hidden=false;$('home').hidden=true;$('lobby').hidden=false;$('play').hidden=true;
 $('room').textContent=code;$('who').textContent='Players ('+players.length+'/'+MAXP+'): '+players.join(', ')+(isHost?'':'. Waiting for the host to start.');$('startBtn').hidden=!isHost}
let roomCode='';
const lobbyNames=()=>[myName(),...guests.map(g=>g.name)];
function refreshLobby(){const p=lobbyNames();guests.forEach(g=>g.conn.send({t:'lobby',code:roomCode,players:p}));showLobby(roomCode,p,true)}
function createRoom(){disconnect();role='host';$('create').disabled=$('join').disabled=true;status('Creating room…');
 roomCode=Array.from({length:5},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random()*32|0]).join('');
 const p=peer=new Peer(PREFIX+roomCode,window.PEER_OPTS||{});
 p.on('open',()=>{status('Share this code with friends.');refreshLobby()});
 p.on('error',e=>{if(peer===p&&!p.open)showHome('Could not create a room. Check your internet and try again.')});
 p.on('disconnected',()=>{if(peer===p&&!p.destroyed)p.reconnect()});
 p.on('connection',conn=>{let g=null;
  conn.on('data',d=>{if(peer!==p||!d)return;
   if(d.t==='hello'&&!g){if(state!=='lobby'||guests.length>=MAXP-1){conn.send({t:'no',why:state!=='lobby'?'That match already started.':'Room is full.'});return}
    g={conn,name:String(d.name||'Player').slice(0,12),id:-1};guests.push(g);refreshLobby()}
   else if(g&&g.id>=0&&ents[g.id]&&!ents[g.id].bot){const e=ents[g.id];
    if(d.t==='in')e.input={mx:num(d.mx,-1,1),my:num(d.my,-1,1),a:num(d.a,-10,10),fire:!!d.fire};
    else if(d.t==='act'&&Object.hasOwn(ACT,d.n)&&!e.dead)ACT[d.n](e)}});
  conn.on('close',()=>{if(peer!==p||!g)return;guests=guests.filter(x=>x!==g);
   if(state==='lobby')refreshLobby();else if(g.id>=0&&ents[g.id])ents[g.id].bot=true})})}
function joinRoom(){const code=$('code').value.trim().toUpperCase();if(code.length!==5){status('Enter the 5-letter room code.');return}
 disconnect();role='guest';$('create').disabled=$('join').disabled=true;status('Joining…');
 const p=peer=new Peer(window.PEER_OPTS||{});
 const timer=setTimeout(()=>{if(peer===p&&state==='menu')showHome('Could not connect. Check the code, or put both devices on the same Wi-Fi.')},15000);
 p.on('error',e=>{if(peer!==p)return;clearTimeout(timer);showHome(e.type==='peer-unavailable'?'No room with that code.':'Connection problem. Try again.')});
 p.on('open',()=>{const c=hostConn=p.connect(PREFIX+code,{reliable:true});
  c.on('open',()=>c.send({t:'hello',name:myName()}));
  c.on('close',()=>{if(peer===p)showHome('The host left the game.')});
  c.on('data',d=>{if(peer!==p)return;clearTimeout(timer);
   if(d.t==='no')showHome(d.why);
   else if(d.t==='lobby'){status('Joined the room.');showLobby(d.code,d.players,false)}
   else if(d.t==='start'){({walls,floors,props,bushes,loot,ents,zone}=d);shots=[];myId=d.you;begin()}
   else if(d.t==='snap'&&state!=='lobby'){d.e.forEach((o,i)=>Object.assign(ents[i],o));shots=d.s;zone=d.z;if(d.l)loot=d.l}
   else if(d.t==='over')finish(d.winner)})})}
const pub=e=>({x:e.x,y:e.y,a:e.a,hp:e.hp,guns:e.guns,cur:e.cur,res:e.res,med:e.med,rel:e.rel,heal:e.heal,flash:e.flash,dead:e.dead,kills:e.kills,bot:e.bot,name:e.name});
function broadcast(){const s=shots.map(({x,y,vx,vy})=>({x,y,vx,vy})),m={t:'snap',e:ents.map(pub),s,z:zone};
 if(sentLoot!==lootVer){m.l=loot;sentLoot=lootVer}
 for(const g of guests)if(g.conn.open)g.conn.send(m)}
function startMatch(){
 const names=role==='host'?lobbyNames():[myName()];buildMatch(names);myId=0;sentLoot=lootVer;
 guests.forEach((g,i)=>{g.id=i+1;g.conn.send({t:'start',you:g.id,walls,floors,props,bushes,loot,zone,ents:ents.map(pub)})});begin()}
function begin(){state='play';yaw=Math.atan2(W/2-me().y,W/2-me().x);resize();buildScene();$('menu').hidden=true;$('play').hidden=false;for(const k in keys)keys[k]=false}
function finish(winner){state='over';document.exitPointerLock&&document.exitPointerLock();
 const e=me(),won=winner===myId;$('menu').hidden=false;$('play').hidden=true;
 status((won?'Winner! You are the last one standing.':(winner>=0?ents[winner].name:'Nobody')+' won the match.')+' Your kills: '+e.kills+'.');
 if(role==='host'){$('home').hidden=true;$('lobby').hidden=false;state='lobby';refreshLobby()}
 else if(role==='guest'){$('home').hidden=true;$('lobby').hidden=false;$('startBtn').hidden=true}
 else{$('home').hidden=false;$('lobby').hidden=true}}
function checkEnd(){const alive=ents.filter(e=>!e.dead);
 if(alive.length>1&&ents.some(e=>!e.bot&&!e.dead))return;
 const w=alive.length===1?ents.indexOf(alive[0]):alive.length?ents.indexOf(alive.sort((a,b)=>b.hp-a.hp)[0]):-1;
 if(role==='host'){broadcast();guests.forEach(g=>g.conn.send({t:'over',winner:w}))}
 finish(w)}

/* ---------- menu + loop ---------- */
$('name').value=opt.name;$('name').oninput=()=>{opt.name=$('name').value;save()};
document.querySelectorAll('[data-k]').forEach(row=>{const k=row.dataset.k,paint=()=>[...row.children].forEach(b=>b.classList.toggle('on',b.dataset.v===opt[k]));
 row.onclick=e=>{const v=e.target.dataset.v;if(v){opt[k]=v;paint();save();resize()}};paint()});
$('solo').onclick=()=>{disconnect();role='solo';startMatch()};
$('create').onclick=createRoom;$('join').onclick=joinRoom;
$('startBtn').onclick=()=>{if(role==='host')startMatch()};
$('leave').onclick=()=>showHome('You left the room.');
let last=performance.now(),hudT=0;
function tick(t){const dt=Math.min(.05,(t-last)/1000);last=t;
 if(state==='play'){
  const inp=myInput();
  if(role==='guest'){netT+=dt;if(netT>.033&&hostConn&&hostConn.open){netT=0;hostConn.send({t:'in',...inp})}}
  else{me().input=inp;simulate(dt);if(role==='host'&&(netT+=dt)>.066){netT=0;broadcast()}checkEnd()}
 }
 if(state==='play'){syncScene(dt,t/1000);if((hudT-=dt)<=0){hud();hudT=.1}renderer.render(scene,camera)}
 requestAnimationFrame(tick)}
resize();requestAnimationFrame(tick);
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
