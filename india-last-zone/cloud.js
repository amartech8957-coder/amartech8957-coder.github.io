'use strict';
// Google sign-in, cloud save and leaderboard (Firebase). The game works without it.
// These web settings are meant to be public; the Firestore rules are what protect the data.
const FB_CONFIG={apiKey:'AIzaSyCj4ZP7sWlWvG2xB9_4HtsOXlsBBdeIEzM',authDomain:'indialastzone.firebaseapp.com',projectId:'indialastzone',storageBucket:'indialastzone.firebasestorage.app',messagingSenderId:'917819709751',appId:'1:917819709751:web:54fd889f24f167252ea2b2'};
const FB='https://www.gstatic.com/firebasejs/13.5.0/';
let fb=null,user=null,cloudReady=false,cloudTimer=0;
const say=t=>$('cNote').textContent=t;
async function loadCloud(){if(fb)return true;
 try{const[a,au,db]=await Promise.all([import(FB+'firebase-app.js'),import(FB+'firebase-auth.js'),import(FB+'firebase-firestore.js')]);
  const app=a.initializeApp(FB_CONFIG);fb={au,db,auth:au.getAuth(app),store:db.getFirestore(app)};
  au.onAuthStateChanged(fb.auth,onUser);return true}catch(e){say('Cloud save needs an internet connection.');return false}}
const explain=e=>({'auth/unauthorized-domain':'This website is not yet allowed in Firebase (Authorized domains).',
 'auth/operation-not-allowed':'Google sign-in is not switched on in Firebase yet.',
 'auth/configuration-not-found':'Authentication is not set up in Firebase yet.',
 'auth/popup-blocked':'Allow pop-ups for this site, then tap again.',
 'auth/popup-closed-by-user':'Sign-in was cancelled.',
 'permission-denied':'Firebase rules are blocking this. Publish the rules in Firestore.',
 'not-found':'The Firestore database is not created yet.'})[e&&e.code]||'Could not reach the cloud. ('+((e&&e.code)||'error')+')';
const ref=c=>fb.db.doc(fb.store,c,user.uid);
function owner(v){try{if(v===undefined)return localStorage.getItem('ilz-owner');localStorage.setItem('ilz-owner',v)}catch(e){return null}}
async function onUser(u){user=u;cloudReady=false;$('cLogin').hidden=!!u;$('cLogout').hidden=!u;
 if(!u){say('Sign in to keep your profile on any phone.');return}
 say('Signing in…');
 try{const snap=await fb.db.getDoc(ref('players'));if(user!==u)return;
  const cloud=snap.exists()?snap.data():null,mine=!owner()||owner()===u.uid;
  // keep whichever copy has more progress; never pour one account's progress into another
  if(cloud&&(!mine||(cloud.profile.xp||0)>=profile.xp)){profile=clean({...cloud.profile,photo:profile.photo});if(cloud.name){opt.name=String(cloud.name).slice(0,12);$('name').value=opt.name;save()}}
  else if(!mine){profile=clean();opt.name='';$('name').value='';save()}
  if(!opt.name){opt.name=String(u.displayName||'Player').split(' ')[0].slice(0,12);$('name').value=opt.name;save()}
  owner(u.uid);cloudReady=true;saveProfile();paintProfile();paintBadge();await upload();say('Signed in. Your profile is saved online.');board()}
 catch(e){say(explain(e))}}
async function upload(){if(!cloudReady||!user)return;const{photo,...data}=profile,name=(opt.name||'Player').slice(0,12);
 await fb.db.setDoc(ref('players'),{name,profile:data});
 await fb.db.setDoc(ref('board'),{name,xp:data.xp,wins:data.wins,kills:data.kills})}
function cloudSync(){if(!cloudReady)return;clearTimeout(cloudTimer);cloudTimer=setTimeout(()=>upload().catch(e=>say(explain(e))),1500)}
async function board(){if(!await loadCloud())return;const list=$('cBoard');
 try{const q=fb.db.query(fb.db.collection(fb.store,'board'),fb.db.orderBy('xp','desc'),fb.db.limit(20)),snap=await fb.db.getDocs(q);
  list.replaceChildren(...snap.docs.map((d,i)=>{const p=d.data(),row=document.createElement('div');if(user&&d.id===user.uid)row.className='win';
   row.textContent=(i+1)+'. '+String(p.name).slice(0,12)+' · '+int(p.xp)+' XP · '+int(p.wins)+' wins · '+int(p.kills)+' kills';return row}));
  if(!snap.docs.length)list.textContent='No players yet. Sign in to be the first.'}
 catch(e){list.textContent=explain(e)}}
// the pop-up must open straight from the tap, so the library is loaded beforehand
$('cLogin').onclick=()=>{if(!fb){say('Still loading. Tap again in a moment.');loadCloud();return}
 fb.au.signInWithPopup(fb.auth,new fb.au.GoogleAuthProvider()).catch(e=>say(explain(e)))};
$('cLogout').onclick=()=>{cloudReady=false;fb.au.signOut(fb.auth).then(board)};
$('profileBtn').addEventListener('click',()=>board());
$('pName').addEventListener('change',cloudSync);
loadCloud();
