'use strict';
// Custom control layout: drag any control, resize it, set transparency. Saved on this device.
const LKEY='ilz-layout',MOVABLE=['stick','fire','bAim','bRun','bReload','bJump','slots','extra'];
let layout={};try{layout=JSON.parse(localStorage.getItem(LKEY))||{}}catch(e){}
let editing=false,picked=null,drag=null;
const shape=()=>innerWidth>innerHeight?'land':'port';
const within=(v,a,b,d)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):d;
const spotOf=id=>(layout[shape()]||{})[id];
function setSpot(id,v){(layout[shape()]||(layout[shape()]={}))[id]=v}
function saveLayout(){try{localStorage.setItem(LKEY,JSON.stringify(layout))}catch(e){}}
function place(id){const el=$(id),p=spotOf(id),s=el.style;
 if(!p){for(const k of['left','top','right','bottom','transform','margin'])s[k]='';return}
 s.right=s.bottom='auto';s.margin='0';s.left=within(p.x,.03,.97,.5)*100+'%';s.top=within(p.y,.05,.95,.5)*100+'%';s.transform='translate(-50%,-50%) scale('+within(p.s,.5,2,1)+')'}
function applyLayout(){MOVABLE.forEach(place);document.documentElement.style.setProperty('--op',within(layout.op,.25,1,1));$('lOp').value=within(layout.op,.25,1,1)*100}
// read where a control is now, so it can be moved from there
function current(id){const p=spotOf(id);if(p)return{...p};const r=$(id).getBoundingClientRect();return{x:(r.left+r.width/2)/innerWidth,y:(r.top+r.height/2)/innerHeight,s:1}}
function pick(id){if(picked)$(picked).classList.remove('picked');picked=id;if(id)$(id).classList.add('picked');$('lName').textContent=id?'Size:':'Drag a button'}
function resizePicked(by){if(!picked)return;const p=current(picked);p.s=within(p.s+by,.5,2,1);setSpot(picked,p);place(picked);saveLayout()}
let back=null;
function editLayout(){if(editing)return;editing=true;back={menu:!$('menu').hidden,play:!$('play').hidden,profile:!$('profile').hidden};
 if(document.exitPointerLock)document.exitPointerLock();resetControls();$('settings').hidden=true;$('menu').hidden=true;$('play').hidden=false;$('layoutBar').hidden=false;document.body.classList.add('editing');applyLayout();pick(null)}
function doneLayout(){if(!editing)return;editing=false;drag=null;pick(null);document.body.classList.remove('editing');$('layoutBar').hidden=true;
 // if a match started or ended meanwhile, show what belongs to the current state
 $('play').hidden=state!=='play';$('menu').hidden=state==='play';saveLayout()}
// while editing, touches move controls and never reach the game
addEventListener('pointerdown',e=>{if(!editing||$('layoutBar').contains(e.target))return;e.stopPropagation();e.preventDefault();
 const id=MOVABLE.find(i=>$(i).contains(e.target));if(!id)return;pick(id);const p=current(id);drag={id,pid:e.pointerId,dx:p.x-e.clientX/innerWidth,dy:p.y-e.clientY/innerHeight,s:p.s}},true);
addEventListener('pointermove',e=>{if(!editing||!drag||e.pointerId!==drag.pid)return;e.stopPropagation();
 setSpot(drag.id,{x:within(e.clientX/innerWidth+drag.dx,.03,.97,.5),y:within(e.clientY/innerHeight+drag.dy,.05,.95,.5),s:drag.s});place(drag.id)},true);
for(const t of['pointerup','pointercancel'])addEventListener(t,e=>{if(drag&&e.pointerId===drag.pid){drag=null;saveLayout()}},true);
addEventListener('resize',applyLayout);
$('customBtn').onclick=$('customGame').onclick=()=>{goLandscape();editLayout()};
$('lDone').onclick=doneLayout;
$('lReset').onclick=()=>{delete layout[shape()];delete layout.op;saveLayout();pick(null);applyLayout()};
$('lSmall').onclick=()=>resizePicked(-.1);$('lBig').onclick=()=>resizePicked(.1);
$('lOp').oninput=()=>{layout.op=$('lOp').value/100;applyLayout();saveLayout()};
applyLayout();
