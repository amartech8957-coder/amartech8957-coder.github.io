'use strict';
// Player profile, saved on this device. A backup code moves it to another phone.
const PKEY='ilz-profile',TIERS=[[0,'Recruit'],[500,'Soldier'],[1500,'Commando'],[3500,'Captain'],[7000,'Major'],[12000,'Legend']];
const int=(v,max=1e9)=>Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):0;
function clean(d){d=d&&typeof d==='object'?d:{};
 return{id:/^ILZ-\d{8}$/.test(d.id)?d.id:'ILZ-'+String(Math.floor(Math.random()*1e8)).padStart(8,'0'),
  since:int(d.since,4e12)||Date.now(),matches:int(d.matches),wins:int(d.wins),kills:int(d.kills),top10:int(d.top10),most:int(d.most,99),xp:int(d.xp),
  bio:String(d.bio||'').slice(0,60),photo:/^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,60000}$/.test(d.photo)?d.photo:'',
  history:(Array.isArray(d.history)?d.history:[]).slice(0,20).map(h=>({t:int(h&&h.t,4e12),rank:int(h&&h.rank,99),kills:int(h&&h.kills,99),won:!!(h&&h.won),mode:h&&h.mode==='online'?'online':'bots'}))}}
let profile;try{profile=clean(JSON.parse(localStorage.getItem(PKEY)))}catch(e){profile=clean()}
function saveProfile(){try{localStorage.setItem(PKEY,JSON.stringify(profile))}catch(e){}if(typeof cloudSync==='function')cloudSync()}
saveProfile();
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
const level=()=>Math.floor(Math.sqrt(profile.xp/100))+1;
const tier=()=>TIERS.filter(t=>profile.xp>=t[0]).pop()[1];
function recordMatch({rank,kills,won,online}){const p=profile,xp=20+kills*15+(won?100:0)+Math.max(0,30-rank)*2;
 p.matches++;p.kills+=kills;p.wins+=won?1:0;p.top10+=rank<=10?1:0;p.most=Math.max(p.most,kills);p.xp+=xp;
 p.history.unshift({t:Date.now(),rank,kills,won,mode:online?'online':'bots'});p.history.length=Math.min(20,p.history.length);saveProfile();paintBadge();return xp}
function paintBadge(){$('profileBtn').textContent='👤 '+(opt.name||'Player')+' · Lv.'+level()+' '+tier()}
function paintProfile(){const p=profile,l=level(),from=100*(l-1)**2,to=100*l**2;
 $('pName').value=opt.name;$('pBio').value=p.bio;$('pId').textContent=p.id+' · since '+new Date(p.since).toLocaleDateString('en-IN');
 $('pPic').src=p.photo||'icon-192.png';$('pHero').src=$('preview').src;
 $('pLevel').textContent='Lv.'+l+' · '+tier();$('pXp').style.width=(p.xp-from)/(to-from)*100+'%';$('pXpText').textContent=p.xp+' XP · '+(to-p.xp)+' to next level';
 const stats=[['Matches',p.matches],['Wins',p.wins],['Win rate',p.matches?Math.round(p.wins/p.matches*100)+'%':'0%'],['Kills',p.kills],['K/D',(p.kills/Math.max(1,p.matches-p.wins)).toFixed(2)],['Most kills',p.most],['Top 10',p.top10]];
 $('pStats').replaceChildren(...stats.map(([k,v])=>{const d=document.createElement('div'),b=document.createElement('b'),s=document.createElement('span');b.textContent=v;s.textContent=k;d.append(b,s);return d}));
 $('pHistory').replaceChildren(...(p.history.length?p.history.map(h=>{const d=document.createElement('div');d.className=h.won?'win':'';
   d.textContent=(h.won?'Winner':'Rank #'+h.rank)+' · '+h.kills+' kills · '+h.mode+' · '+new Date(h.t).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});return d}):[Object.assign(document.createElement('div'),{textContent:'Play a match and it will show here.'})]))}
$('profileBtn').onclick=()=>{paintProfile();$('profile').hidden=false};
$('pClose').onclick=()=>{$('profile').hidden=true;paintBadge()};
$('pName').oninput=()=>{opt.name=$('pName').value;$('name').value=opt.name;save()};
$('name').addEventListener('input',paintBadge);
$('pBio').oninput=()=>{profile.bio=$('pBio').value.slice(0,60);saveProfile()};
// profile picture: shrunk to a small square, stays on this device
$('pFile').onchange=()=>{const f=$('pFile').files[0];if(!f)return;const url=URL.createObjectURL(f),im=new Image();
 im.onload=()=>{const c=document.createElement('canvas'),s=Math.min(im.width,im.height);c.width=c.height=128;
  c.getContext('2d').drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,128,128);profile.photo=c.toDataURL('image/jpeg',.8);saveProfile();paintProfile();URL.revokeObjectURL(url)};
 im.onerror=()=>URL.revokeObjectURL(url);im.src=url};
$('pExport').onclick=()=>{const{photo,...d}=profile,code=btoa(unescape(encodeURIComponent(JSON.stringify({...d,name:opt.name}))));
 $('pCode').value=code;$('pCode').select();const done=t=>$('pNote').textContent=t;
 (navigator.clipboard?navigator.clipboard.writeText(code):Promise.reject()).then(()=>done('Code copied. Keep it somewhere safe.'),()=>done('Copy the code from the box.'))};
$('pImport').onclick=()=>{try{const d=JSON.parse(decodeURIComponent(escape(atob($('pCode').value.trim()))));
  if(!d||!/^ILZ-\d{8}$/.test(d.id))throw 0;
  if(profile.matches&&$('pImport').dataset.sure!=='1'){$('pImport').dataset.sure='1';$('pNote').textContent='This replaces the profile on this device. Tap Restore again to confirm.';return}
  profile=clean({...d,photo:profile.photo});if(typeof d.name==='string'){opt.name=d.name.slice(0,12);$('name').value=opt.name;save()}
  saveProfile();paintProfile();paintBadge();$('pNote').textContent='Profile restored.'}catch(e){$('pNote').textContent='That code is not valid.'}
 delete $('pImport').dataset.sure};
paintBadge();
