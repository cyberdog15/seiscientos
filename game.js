const Crowd={share(){},say(){},line:()=>'',report:async()=>false}; // player counts need a shared store, which the website does not have
{
const $=id=>document.getElementById(id), SECS=25;
const TIERS=[[1,10,'Everyone says it','Pedrea'],[3,30,'Well known','Fifth prize'],[8,60,'Rare','Third prize'],[9,85,'Deep cut','Second prize'],[10,100,'The one hidden jewel','El Gordo']];
const PRIZE=n=>TIERS.find(t=>t[0]===n)?.[3]||'No prize';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';'), num=n=>Math.round(n).toLocaleString('en');
const BY=new Map(PROMPTS.map(p=>[p.id,p]));

/* ---------- storage ---------- */
let store={best:0,dives:0,streak:0,last:0,done:{},run:null,calm:false,snd:true,seen:{},tick:0,hist:[],pearls:{},hats:{},hat:'',longest:0,mute:false,share:true};
try{Object.assign(store,JSON.parse(localStorage.getItem('seiscientos')||'{}'))}catch{}
const save=()=>{try{localStorage.setItem('seiscientos',JSON.stringify(store))}catch{}};
if(store.run&&store.run.r.length<7&&!store.run.set.every(i=>BY.has(i)))store.run=null;

if(store.mus===undefined)store.mus=store.snd; // anyone who had turned the effects off gets no music either
if(store.streak>store.longest)store.longest=store.streak;

/* ---------- the prizes, as the wooden balls of the Christmas lottery ---------- */
const BALL={};for(const n of[0,1,3,8,9,10])BALL[n]=Ride.ball(n).toDataURL();
const sig=n=>`<span class="sig"><img src="${BALL[n]}" alt="${PRIZE(n)}"></span>`;

/* ---------- choosing prompts ---------- */
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const mix=(a,r)=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const all=PROMPTS.map(p=>p.id);
// Everyone shares one trip per day on the mainland's calendar, summer time included.
const madrid=(d=new Date())=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}).formatToParts(d).map(x=>[x.type,+x.value]));return{y:p.year,m:p.month,d:p.day,left:86400-p.hour*3600-p.minute*60-p.second}};
const LAUNCH=Date.UTC(2026,11,26); // the day of trip 1
const today=()=>{const t=madrid();return Math.max(1,Math.round((Date.UTC(t.y,t.m-1,t.d)-LAUNCH)/864e5)+1)};
const isoDay=()=>{const t=madrid();return[t.y,t.m,t.d].map(n=>String(n).padStart(2,'0')).join('-')};
const DAYS=Math.floor(all.length/7);
const dailySet=n=>{const c=Math.floor((n-1)/DAYS),k=(n-1)%DAYS;return mix(all,rng(c*7919+852)).slice(k*7,k*7+7)};
// Free rides reach for the prompts this player has gone longest without
const freeSet=t=>mix(all.filter(i=>t==='all'||BY.get(i).t===t),Math.random).sort((a,b)=>(store.seen[a]||0)-(store.seen[b]||0)).slice(0,7);

/* ---------- view ---------- */
let view='home';
Ride.onMove(d=>$('metre').textContent=num(d/10)+' km');
const art=(c,alt)=>{const i=new Image();i.src=c.toDataURL();i.alt=alt;return i};
Ride.onPass((n,last)=>{if(!last)sound.pass(n)});
function show(v){ // home, play, end, or a ride with the card out of the way
  view=v;for(const s of['home','play','end'])$(s).hidden=s!==v;
  $('metre').hidden=$('gauge').hidden=v==='home';$('skip').hidden=v!=='replay';document.body.dataset.view=v;$('ui').scrollTop=0;Ride.mode(v==='home');
}
const pop=e=>{e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop')};

const sound=Sound.fx,voice=()=>{Sound.set({snd:store.snd,mus:store.mus,mute:store.mute});$('mute').textContent=store.mute?'Unmute':'Mute';$('mute').setAttribute('aria-pressed',store.mute)};

/* ---------- game ---------- */
let run=null,left=SECS,last=0,timer=0,open=false,secs=0,found=null;
const total=()=>run.r.reduce((s,x)=>s+x.pts,0), prompt=()=>BY.get(run.set[run.r.length]);
/* The first ride ever starts with one practice prompt: no clock, no score, nothing saved */
const PRACTICE={id:'practice',q:'A way to get around Spain',f:'Near Bilbao a gondola hangs on cables from a tall iron bridge and carries cars and people over the river. It has run since 1893.',a:[
 'Car|Coche|Driving|Auto;Train|Tren|Renfe;Bus|Autobús|Autobus|Bus urbano;Metro|Underground|Subway|Tube;Walking|Walk|Andando|A pie|Caminando|On foot',
 'AVE|High-speed train|High speed train|Tren de alta velocidad|Alta velocidad;Plane|Avión|Aeroplane|Airplane|Flying|Vueling|Iberia;Taxi|Cab;Bicycle|Bike|Bici|Bicicleta|Cycling;Motorbike|Moto|Motorcycle|Motocicleta;Ferry|Boat|Barco|Ship;Coach|Autocar|Alsa;Tram|Tranvía|Tranvia;Cercanías|Local train|Rodalies|Commuter train;Hitchhiking|Autostop|Hitch-hiking|A dedo;Scooter|Patinete|Electric scooter|Patinete eléctrico;Caravan|Caravana|Motorhome|Autocaravana|Camper van|Camper|Furgoneta|Van',
 'Seat 600|600|Seiscientos;BlaBlaCar|Car sharing|Carpool|Coche compartido;Uber|Cabify|Bolt;Vespa|Vespino|Moped|Ciclomotor;Funicular;Cable car|Teleférico|Teleferico;Horse|Caballo|Horse riding|A caballo;Donkey|Burro|Burro taxi;Tractor;Lorry|Camión|Truck;Running|Correr|Run;Helicopter|Helicóptero;Night bus|Búho|Buho;Ouigo|Iryo|Avlo;Talgo;FEVE|Narrow-gauge train;Hire car|Rental car|Coche de alquiler;BiciMAD|Bicing|Sevici|Hire bike;Ambulance|Ambulancia;School bus|Autobús escolar|Autocar escolar;Skateboard|Monopatín;Roller skates|Patines|Rollerblades|Skates;Wheelchair|Silla de ruedas;Escalator|Escalera mecánica|Escaleras mecánicas;Lift|Ascensor|Elevator;Kayak|Canoe|Canoa|Piragua;Yacht|Yate|Sailing boat|Velero;Swimming|Swim|Nadando|Nadar;Skiing|Skis|Ski|Esquí|Esquís;Chairlift|Telesilla|Ski lift;Hot-air balloon|Hot air balloon|Balloon|Globo;Horse carriage|Coche de caballos|Calesa;Tourist train|Trenecito|Tren turístico;Open-top bus|Tour bus|Bus turístico;Overnight train|Trenhotel|Night train|Sleeper train;Minibus|Microbús',
 'Golondrinas|Las Golondrinas|Barcelona harbour boat;Rack railway|Cremallera|Cremallera de Montserrat|Vall de Núria;Barca de Pedreña|Pedreñera;El Transcantábrico|Transcantábrico|Transcantabrico;Al Andalus train|Al Ándalus|Al Andalus;Strawberry train|Tren de la Fresa;Sóller train|Tren de Sóller|Tren de Soller;Tramvia Blau|Blue tram;Gua-gua|Guagua;Llaüt|Llaut;Dorna;Trainera;Camel|Camello|Dromedary|Dromedario;Mule|Mula;Ox cart|Carro de bueyes|Carreta;Segway;Paramotor|Paraglider|Parapente;Hovercraft;Jet foil|Hidroala|Hydrofoil;Zip line|Tirolina;Tandem|Tándem;Sidecar;Isetta|Biscúter|Biscuter;Tuk-tuk|Tuk tuk;Sledge|Trineo|Sled;Snowmobile|Moto de nieve;Quad|Quad bike;Unicycle|Monociclo;Pedalo|Pedal boat|Patín|Hidropedal;Paddleboard|Paddle surf;Seaplane|Hidroavión;Hearse|Coche fúnebre;Shopping trolley|Carrito;Moving walkway|Travelator|Cinta mecánica;Ría boat|Botero;Alfa cart|Cart|Carro',
 'Hanging ferry|Puente Colgante|Vizcaya Bridge|Puente de Vizcaya|Bizkaiko zubia|Transbordador|Transporter bridge|Puente transbordador|Portugalete bridge']};
BY.set('practice',PRACTICE);let after=null;
const training=()=>run&&run.kind==='practice';
function start(kind,id,set){
  const go=()=>{after=null;run={kind,id,set,r:[]};store.run=run;save();Ride.reset();ask(true)};
  if(store.dives||store.tut)return go();
  store.tut=1;save();after=go;run={kind:'practice',id:0,set:['practice'],r:[]};Ride.reset();ask(true);
}
function ask(first){
  const p=Match.prep(prompt());if(!training()){store.seen[p.id]=++store.tick;save()}
  $('count').textContent=training()?'Practice':`Prompt ${run.r.length+1} of 7`;$('coach').hidden=!training();$('pass').textContent=training()?'Skip practice':'Pass';$('odd').hidden=true;$('q').textContent=p.q;
  $('asking').hidden=false;$('told').hidden=true;$('ans').value='';$('msg').textContent='';$('ans').inputMode='text';hint(null);
  left=SECS;open=true;found=null;last=performance.now();
  show('play');pop($('play'));if(first&&!run.r.length)Ride.hopOn();
  $('ans').focus({preventScroll:true});
  clearInterval(timer);timer=setInterval(clock,100);clock();
}
function clock(){
  const n=performance.now(),calm=store.calm||training();
  if(!calm&&!$('rules').open)left-=Math.min(1,(n-last)/1000);
  last=n;
  const s=Math.max(0,Math.ceil(left));
  $('bar').hidden=calm;$('secs').textContent=training()?'No clock':calm?'No timer':s+' s';
  $('bar').firstElementChild.style.transform=`scaleX(${Math.max(0,Math.min(1,left/SECS))})`;$('bar').className=left<7?'low':'';
  const low=!calm&&left<7&&left>0;Ride.panic(low);Sound.tense(low);if(low&&s!==secs)sound.tick();secs=s;
  if(left<=0){const v=$('ans').value,m=Match.find(prompt(),v);settle(m.hit&&(!m.guess||near&&near.v===v.trim())?m.hit:null,m.guess&&v)} // a right answer left in the box still counts
}
/* A slip is never fixed behind the player's back: the one reading is shown, and sending it again confirms it */
let near=null;
function hint(v,e){near=e?{v,e}:null;$('hints').innerHTML=e?`<span>"${esc(v)}" corrects to</span><strong>${esc(e.name)}</strong><span>Press Go again to confirm, or keep typing.</span>`:''}
$('ans').oninput=()=>{Ride.type();sound.key();$('odd').hidden=true;$('msg').textContent='';hint()};
$('form').onsubmit=e=>{
  e.preventDefault();const v=$('ans').value.trim();if(!v||!open)return;
  if(near&&near.v===v)return settle(near.e,v);
  const m=Match.find(prompt(),v);
  if(m.hit&&!m.guess)return settle(m.hit);
  $('msg').textContent=m.guess?'':m.close?'So close. Check your spelling.':`"${v}" isn't on the list. Try another.`;
  hint(v,m.guess&&m.hit);$('odd').hidden=true;if(m.guess)return sound.fix();
  Ride.nope();sound.nope();$('odd').textContent='This should count';$('odd').disabled=false;$('odd').onclick=async()=>{$('odd').disabled=true;const ok=await Crowd.report(prompt().id,v);if(!ok){(store.ideas=store.ideas||[]).push({q:prompt().id,text:v});store.ideas=store.ideas.slice(-100);save()}$('odd').textContent=ok?'Sent for review':'Noted on this device'};$('ans').select();
  $('form').classList.remove('shake');void $('form').offsetWidth;$('form').classList.add('shake');
};
/* what we can say about the answer itself */
function about(p,e){
  const f=FACTS[p.id+'/'+e.name]||FACTS[e.name];if(f)return esc(f);
  return e.alt.length?`Also known as ${e.alt.slice(0,2).map(esc).join(' or ')}.`:'';
}
/* every accepted answer to a prompt, rarest first, with the player's own marked; filled in when opened */
const board=(d,p,name)=>{d.ontoggle=()=>{const b=d.lastElementChild;if(!b.innerHTML)b.innerHTML=TIERS.map((T,i)=>`<div>${sig(T[0])}<span>${Match.prep(p).list.filter(x=>x.t===i).map(x=>x.name===name?`<mark>${esc(x.name)}</mark>`:esc(x.name)).join(', ')}</span></div>`).reverse().join('')}};
async function settle(e,typed){
  if(!open)return;open=false;clearInterval(timer);Ride.panic(false);Sound.tense(false);
  if(training()&&!e)return after();
  const p=prompt(),t=e?TIERS[e.t]:[0,0],me=run;
  run.r.push({name:e?e.name:'',sig:t[0],pts:t[1],q:p.q});const crowd=e&&!training()?Crowd.line(p.id,e.name):'';
  if(!training()){if(e&&e.t===4)store.pearls[p.id]=1;if(e)Crowd.say(p.id,e.name);save()}
  $('secs').textContent='';
  $('asking').hidden=true;$('coach').hidden=true;$('told').hidden=false;
  hint();const gem=p.list.find(x=>x.t===4),mine=e&&e!==gem?about(p,e):'';
  $('told').innerHTML=`<div class="got">${sig(t[0])}<div><div class="big">${e?esc(e.name):'No answer'}</div>
   <p>${e?`${t[3]}: ${t[2].toLowerCase()}. ${t[1]} km further.`:'No prize. The 600 stays put.'}</p></div></div>
   ${mine?`<p class="fact">${mine}</p>`:''}${crowd?`<p class="fact riders">${esc(crowd)}</p>`:''}
   ${training()?`<p class="coach">That's the whole game: the rarer the answer, the further the 600 goes. Next come seven prompts, 25 seconds each.</p>`:''}
   <div class="best"><b>${e===gem?'You found the best answer':'Best answer: '+esc(gem.name)}</b><p>${esc(p.f)}</p></div>
   <button class="go" id="next">${training()?'Start the real trip':run.r.length<7?'Next prompt':'End of the line'}</button>
   <details><summary>All ${p.list.length} accepted answers</summary><div class="board" tabindex="0"></div></details>`;
  $('next').onclick=()=>training()?after():run.r.length<7?ask():finish();
  board($('told').querySelector('details'),p,e?.name);
  if(!e){Ride.sad();sound.bell(0);$('next').focus({preventScroll:true});return}
  // the card steps aside, the answer goes up on the car, and it drives past each stop until its own
  Ride.board(e.name);show('ride');sound.start();await new Promise(r=>setTimeout(r,Ride.calm?0:420));
  if(run!==me||view!=='ride')return;
  await Ride.go(total()*10);sound.brake();
  if(run!==me||view!=='ride')return;
  Ride.score(e.t,t[1]);sound.bell(e.t+1);await new Promise(r=>setTimeout(r,Ride.calm?0:e.t>3?2300:1050));
  if(run!==me||view!=='ride')return;
  show('play');pop($('play'));$('next').focus({preventScroll:true});
}
const RANK=[[600,'Legend of the 600'],[480,'King of the old road'],[360,'No map needed'],[240,'Seasoned Sunday driver'],[120,'Still at the roadside venta'],[0,'Never left the garage']];
const label=r=>r.kind==='daily'||r.kind==='past'?'Daily trip '+r.id:r.id==='season'?(SEASONS[r.season]?.name||'Seasonal')+' trip':r.id==='all'?'Free trip':(TOPICS[r.id]||'Topic')+' trip';
async function finish(){
  clearInterval(timer);
  if(store.run){ // count each ride once
    const pts=total(),h=store.hist,had=new Set(HATS.filter(owns).map(x=>x[0]));
    run.prev={best:store.best,n:store.dives,avg:h.length?Math.round(h.reduce((x,y)=>x+y.p,0)/h.length):0};
    store.dives++;store.best=Math.max(store.best,pts);h.push({d:today(),p:pts,s:run.r.map(x=>x.sig)});if(h.length>400)h.shift();
    if(run.kind==='daily'){store.streak=store.last===run.id-1?store.streak+1:1;store.longest=Math.max(store.longest,store.streak);store.last=run.id}
    if(run.kind==='daily'||run.kind==='past')store.done[run.id]=run;
    if(SEASON)store.hats[SEASON]=1;
    run.won=HATS.filter(x=>owns(x)&&!had.has(x[0])).map(x=>x[0]);
    store.run=null;save();
  }
  // run the whole trip again, end to end, before the results
  if(!Ride.calm&&total()){
    const me=run,big=total()>=480?4:total()>=300?3:2;Ride.reset();Ride.board(total()+' km');show('replay');sound.start();
    await Promise.race([new Promise(r=>setTimeout(r,500)).then(()=>Ride.go(total()*10,1700+total()*5,{express:true})),new Promise(r=>$('skip').onclick=r)]);
    if(run!==me||view!=='replay')return;
    Ride.reset(total()*10);Ride.score(big,total());sound.bell(big+1);
    await Promise.race([new Promise(r=>setTimeout(r,1900)),new Promise(r=>$('skip').onclick=r)]);
    if(run!==me||view!=='replay')return;
  }
  results();
}
let ticking=0;
function toNext(){const t=madrid().left,p=n=>String(Math.floor(n)).padStart(2,'0');return`${p(t/3600)}:${p(t/60%60)}:${p(t%60)}`}
/* one honest sentence on how this ride compares with this player's own past */
function compare(m){
  const v=run.prev;if(!v)return'';if(!m)return'No distance this time. The 600 will start on the next push.';if(!v.n)return'Your first finished trip. This is the one to beat.';
  if(m>v.best)return`A new best, ${num(m-v.best)} km further than before.`;if(m===v.best)return'Level with your best trip.';
  return v.avg?(m>=v.avg?`${num(m-v.avg)} km above your average, ${num(v.best-m)} km short of your best.`:`${num(v.avg-m)} km below your average of ${num(v.avg)} km.`):`${num(v.best-m)} km short of your best.`;
}
function results(){
  const m=total(),rank=RANK.find(r=>m>=r[0])[1];Ride.reset(m*10);
  const gem=i=>{const p=BY.get(run.set[i]);return p?Match.prep(p).list.find(x=>x.t===4):null};
  const top=run.r.reduce((a,x,i)=>x.pts>(a?.x.pts||0)?{x,i}:a,null),low=run.r.reduce((a,x,i)=>gem(i)&&x.sig<10&&(!a||x.pts<a.x.pts)?{x,i}:a,null);
  const won=(run.won||[]).map(k=>HATS.find(h=>h[0]===k)).filter(Boolean);
  $('end').innerHTML=`<div class="top"><span>${label(run)}</span><span>Best ${num(store.best)} km</span></div>
  <div class="big depth">${num(m)} km</div><h2 style="margin:4px 0 0">${rank}</h2><p class="cmp">${compare(m)}</p>
  ${won.length?`<div class="won"><span id="wonart"></span><p><b>New hat${won.length>1?'s':''}: ${won.map(h=>h[1]).join(', ')}</b><br>${won.length>1?'Try them':'Try it'} on under My trips.</p></div>`:''}
  <figure id="tick"></figure>
  <div class="row"><button class="go" id="copy">Copy result</button><button class="ghost" id="keep" hidden>Save ticket</button><button class="link" id="again">Free trip</button><button class="link" id="back">Home</button></div>
  ${top?`<div class="pair2"><div class="best"><b>Your best stop</b><p>${esc(top.x.name)}. ${esc(top.x.q||'')}.</p></div>${low?`<div class="best"><b>The one that got away</b><p>${esc(gem(low.i).name)}. ${esc(low.x.q||'')}.</p></div>`:''}</div>`:''}
  <h3 class="all">Your seven answers</h3><p class="tip">Tap a question to see every answer it accepts.</p>
  <ol>${run.r.map((x,i)=>{const p=BY.get(run.set[i]),row=`${sig(x.sig)}<span><b>${esc(x.name||'No answer')}</b><small>${esc(x.q||'')}</small>${x.sig<10&&gem(i)?`<small>Best answer: ${esc(gem(i).name)}</small>`:''}${p?`<small class="see">All ${Match.prep(p).list.length} answers</small>`:''}</span><b>${x.pts} km</b>`;return`<li style="--n:${i}">${p?`<details name="answers" data-i="${i}"><summary>${row}</summary><div class="board" tabindex="0" role="region" aria-label="Accepted answers: ${esc(p.q)}"></div></details>`:`<div class="line">${row}</div>`}</li>`}).join('')}</ol>
  ${run.kind==='daily'?`<p class="next">Next daily trip in <b id="count2">${toNext()}</b>, at midnight in mainland Spain.</p>`:''}`;
  $('end').querySelectorAll('details').forEach(d=>board(d,BY.get(run.set[d.dataset.i]),run.r[d.dataset.i].name));
  clearInterval(ticking);if(run.kind==='daily')ticking=setInterval(()=>{const e=$('count2');if(!e||view!=='end')return clearInterval(ticking);e.textContent=toNext()},1000);
  const c=Ride.ticket({title:label(run),date:isoDay(),km:m,rank,sigs:run.r.map(x=>x.sig)});
  $('tick').append(art(c,`Souvenir ticket: ${label(run)}, ${num(m)} km, ${rank}`));
  if(won.length)$('wonart').append(art(Ride.portrait(won[0][0]),''));
  // save the ticket: the share sheet on phones, a download everywhere else
  {const k=$('keep'),name=`seiscientos-${label(run).toLowerCase().replace(/\W+/g,'-')}.png`;k.hidden=false;let pic=null;c.toBlob(b=>pic=b);
  const phone=matchMedia('(pointer:coarse)').matches;if(phone&&navigator.canShare?.({files:[new File([''],name,{type:'image/png'})]}))k.textContent='Share ticket';
  k.onclick=async()=>{if(!pic)return;const f=new File([pic],name,{type:'image/png'});
    if(phone&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]})}catch{}return}
    const l=document.createElement('a');l.href=URL.createObjectURL(pic);l.download=name;l.click();setTimeout(()=>URL.revokeObjectURL(l.href),9000);k.textContent='Saved'}}
  $('copy').onclick=async()=>{
    const s=`Seiscientos\n${label(run)}: ${num(m)} km\n${run.r.map(x=>({1:'Pedrea',3:'5th',8:'3rd',9:'2nd',10:'EL GORDO'})[x.sig]||'–').join(' · ')}\n${location.href.split(/[?#]/)[0]}`;
    try{await navigator.clipboard.writeText(s);$('copy').textContent='Copied'}
    catch{const t=document.createElement('textarea');t.value=s;t.readOnly=true;t.rows=4;t.style.cssText='width:100%;font:inherit;margin-top:10px';t.setAttribute('aria-label','Result to copy');$('copy').parentNode.after(t);t.select();$('copy').disabled=true}};
  $('again').onclick=()=>free('all');$('back').onclick=home;
  if(won.length)sound.unlock();
  show('end');pop($('end'));
}
/* ---------- my trips: past days, numbers, best answers found, hats ---------- */
const HATS=[['','No hat','Yours from the start',()=>1],['cap','Driver\'s cap','Finish a trip',()=>store.dives>0],['cone','Paper fryer\'s cone','Finish 5 trips',()=>store.dives>4],['helmet','Builder\'s helmet','Reach 300 km',()=>store.best>=300],['boina','Boina','A 3-day daily streak',()=>store.longest>2],['ball','Lottery ball','Find 3 El Gordo answers',()=>Object.keys(store.pearls).length>2],['crown','Roscón crown','Reach 500 km',()=>store.best>=500],['santa','Santa hat','Drive at Christmas',()=>store.hats.navidad],['mask','Carnival mask','Drive at Carnival',()=>store.hats.carnaval],['fallera','Fallera combs','Drive during Fallas',()=>store.hats.fallas],['straw','Straw hat','Drive in summer',()=>store.hats.verano]];
const owns=h=>!!h[3]();
const TABS={past:'Past days',stats:'Stats',finds:'Gordos',hats:'Hats'};
function mine(tab='past'){
  $('tabs').innerHTML=Object.entries(TABS).map(([k,v])=>`<button role="tab" id="tab-${k}" aria-selected="${k===tab}" aria-controls="panel" data-k="${k}">${v}</button>`).join('');
  const box=$('panel');box.setAttribute('aria-labelledby','tab-'+tab);
  if(tab==='past'){
    const n=today();box.innerHTML='<p>Every daily trip so far. Past days don\'t change your streak.</p><div class="days">'+Array.from({length:Math.min(n,400)},(_,i)=>n-i).map(d=>{const r=store.done[d],m=r?r.r.reduce((s,x)=>s+x.pts,0):0;return`<button class="day${r?' has':''}" data-d="${d}"><span>${d===n?'Today':'Trip '+d}</span><b>${r?num(m)+' km':'Play'}</b></button>`}).join('')+'</div>';
  }else if(tab==='stats'){
    const h=store.hist,c=[10,9,8,3,1,0].map(s=>[s,h.reduce((a,x)=>a+x.s.filter(v=>v===s).length,0)]),mx=Math.max(1,...c.map(x=>x[1])),avg=h.length?h.reduce((a,x)=>a+x.p,0)/h.length:0;
    box.innerHTML=`<dl>${[['Trips',store.dives],['Best',num(store.best)+' km'],['Average',h.length?num(avg)+' km':'–'],['Longest streak',store.longest]].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><h3>Answers by prize</h3>${c.map(([s,n])=>`<div class="bar">${sig(s)}<i style="width:${n/mx*70}%"></i><span>${n}</span></div>`).join('')}`;
  }else if(tab==='finds'){
    const got=PROMPTS.filter(p=>store.pearls[p.id]);
    box.innerHTML=`<p>Each prompt hides one El Gordo answer. You have found ${got.length} of ${PROMPTS.length}.</p>`+[...got,...PROMPTS.filter(p=>!store.pearls[p.id])].map(p=>{const g=store.pearls[p.id]?Match.prep(p).list.find(x=>x.t===4):null;return`<div class="find${g?' has':''}">${sig(g?10:0)}<div><b>${g?esc(g.name):'Not found yet'}</b><small>${esc(p.q)}</small>${g?`<p>${esc(p.f)}</p>`:''}</div></div>`}).join('');
  }else{
    box.innerHTML='<div class="hats">'+HATS.map(h=>`<button class="hatb" data-h="${h[0]}" ${owns(h)?'':'disabled'} aria-pressed="${store.hat===h[0]}"><i></i><b>${h[1]}</b><small>${store.hat===h[0]?'Wearing it':owns(h)?'Put it on':h[2]}</small></button>`).join('')+'</div>';
    box.querySelectorAll('.hatb').forEach((b,i)=>b.firstElementChild.append(art(Ride.portrait(HATS[i][0]),'')));
  }
  if(!$('mybox').open)$('mybox').showModal();box.scrollTop=0;
}
$('tabs').onclick=e=>{const b=e.target.closest('[data-k]');if(b){sound.click();mine(b.dataset.k);$('tab-'+b.dataset.k).focus()}};
$('tabs').onkeydown=e=>{const k=Object.keys(TABS),i=k.indexOf(document.activeElement.dataset.k),j=e.key==='ArrowRight'?i+1:e.key==='ArrowLeft'?i-1:-9;if(j>-9){const t=k[(j+k.length)%k.length];mine(t);$('tab-'+t).focus()}};
$('panel').onclick=e=>{
  const d=e.target.closest('[data-d]'),h=e.target.closest('[data-h]');
  if(h){store.hat=h.dataset.h;save();Ride.wear(store.hat);sound.click();mine('hats');$('panel').querySelector(`[data-h="${store.hat}"]`).focus()}
  if(d){const n=+d.dataset.d,r=store.done[n];$('mybox').close();if(r){run=r;results()}else start(n===today()?'daily':'past',n,dailySet(n))}
};
$('mine').onclick=()=>{sound.click();mine()};$('shut2').onclick=()=>$('mybox').close();
const free=t=>{start('free',t,t==='season'?mix(SEASONS[SEASON].ids,Math.random).slice(0,7):freeSet(t));if(t==='season'){const f=()=>{if(run.kind==='free')run.season=SEASON};f();const a=after;if(a)after=()=>{a();f();save()};else save()}};
function home(){
  clearInterval(timer);clearInterval(ticking);open=false;after=null;Ride.panic(false);Sound.tense(false);
  const n=today(),done=store.done[n],r=store.run;
  $('daily').textContent=r?`Continue ${label(r).toLowerCase()}, prompt ${Math.min(7,r.r.length+1)}`:done?'See today\'s result':'Play daily trip '+n;
  $('daily').onclick=()=>{if(r){run=r;Ride.reset(total()*10);run.r.length<7?ask(true):finish()}else if(done){run=done;results()}else start('daily',n,dailySet(n))};
  $('chips').innerHTML=[...(SEASON?[['season',SEASONS[SEASON].name+' trip']]:[]),['all','Free trip'],...Object.entries(TOPICS)].map(([k,v])=>`<button class="ghost" data-t="${k}">${v}</button>`).join('');$('chips').className=SEASON?'chips four':'chips';
  $('stats').textContent=store.dives?`Best ${num(store.best)} km, ${store.dives} ${store.dives===1?'trip':'trips'}, daily streak ${store.last>=n-1?store.streak:0}`:`${PROMPTS.length} prompts, over 100 answers to each`;
  Ride.reset();show('home');Ride.board(SEASON?SEASONS[SEASON].plate:'¡VÁMONOS!');
}
$('chips').onclick=e=>{const b=e.target.closest('[data-t]');if(b)free(b.dataset.t)};
$('more').onclick=()=>{const m=$('more');m.setAttribute('aria-expanded',m.getAttribute('aria-expanded')!=='true')};
$('pass').onclick=()=>settle(null);
$('home2').onclick=()=>{if(view!=='home')home()};
$('tiers').innerHTML=TIERS.map(t=>`<li>${sig(t[0])}<span><b>${t[3]}</b>, ${t[1]} km. ${t[2]}${t[0]===10?', one per prompt':''}.</span></li>`).join('');
$('how').onclick=()=>$('rules').showModal();$('shut').onclick=()=>$('rules').close();
$('calm').checked=store.calm;$('snd').checked=store.snd;
$('calm').onchange=e=>{store.calm=e.target.checked;save()};$('snd').onchange=e=>{store.snd=e.target.checked;save();voice()};$('mus').checked=store.mus;$('mus').onchange=e=>{store.mus=e.target.checked;save();voice()};
$('share').checked=store.share;Crowd.share(store.share);$('share').onchange=e=>{store.share=e.target.checked;Crowd.share(store.share);save()};
$('mute').onclick=()=>{store.mute=!store.mute;save();voice()};voice();
if(!owns(HATS.find(h=>h[0]===store.hat)||HATS[0]))store.hat='';Ride.wear(store.hat);
home();
}
