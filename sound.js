// All sound is made here, live, with no audio files: effects, the car, the street outside and a short tune.
const Sound=(()=>{
let ac,out,fxG,musG,rumble,street,noiseBuf,on={snd:true,mus:true,mute:false},tense=false,timer=0,step=0,next=0,nextPut=0,nextStreet=0;
const hz=m=>440*2**((m-69)/12);
function boot(){
  if(ac){if(ac.state==='suspended'&&!document.hidden)ac.resume().catch(()=>{});return}
  try{ac=new(window.AudioContext||window.webkitAudioContext)()}catch{return}
  const c=ac.createDynamicsCompressor();c.threshold.value=-14;c.ratio.value=5;out=ac.createGain();out.connect(c).connect(ac.destination);
  fxG=ac.createGain();fxG.connect(out);musG=ac.createGain();musG.connect(out);
  noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noiseBuf.getChannelData(0);let b=0;for(let i=0;i<d.length;i++){b=b*.96+(Math.random()*2-1)*.2;d[i]=b*1.6+(Math.random()*2-1)*.12}
  const loop=(type,f,q)=>{const s=ac.createBufferSource(),l=ac.createBiquadFilter(),v=ac.createGain();s.buffer=noiseBuf;s.loop=true;l.type=type;l.frequency.value=f;l.Q.value=q;v.gain.value=0;s.connect(l).connect(v).connect(fxG);s.start();return{f:l.frequency,g:v.gain}};
  rumble=loop('lowpass',150,.8);street=loop('bandpass',620,.5);
  apply();next=ac.currentTime+.15;timer=setInterval(tick,60);
}
function apply(){if(!ac)return;const t=ac.currentTime;out.gain.setTargetAtTime(on.mute?0:.9,t,.03);fxG.gain.setTargetAtTime(on.snd?1:0,t,.03);musG.gain.setTargetAtTime(on.mus?1.7:0,t,.12)}
function tone(f,at,len,g=.12,type='sine',to,bus){if(!ac)return;const o=ac.createOscillator(),v=ac.createGain(),t=Math.max(ac.currentTime,ac.currentTime+at);v.gain.value=0;o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+len);v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(g,t+.004);v.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(v).connect(bus||fxG);o.start(t);o.stop(t+len+.02)}
function hiss(at,len,f,g=.1,type='bandpass',q=1,bus){if(!ac)return;const s=ac.createBufferSource(),l=ac.createBiquadFilter(),v=ac.createGain(),t=Math.max(ac.currentTime,ac.currentTime+at);v.gain.value=0;s.buffer=noiseBuf;l.type=type;l.frequency.value=f;l.Q.value=q;v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(g,t+.002);v.gain.exponentialRampToValueAtTime(.0001,t+len);s.connect(l).connect(v).connect(bus||fxG);s.start(t,Math.random());s.stop(t+len+.02)}
// the 600's horn: two friendly notes, a little out of tune with each other
const horn=(at,g=.1)=>[[392,0],[494,.004],[330,.16],[415,.164]].forEach(([f,d])=>{tone(f,at+d,.15,g*.6,'square');tone(f*1.006,at+d,.15,g*.35,'sawtooth')});
const fx={
  bell(n){if(!n){tone(196,0,.4,.14,'triangle',98);return hiss(0,.25,300,.12,'lowpass')}for(let i=0;i<(n>4?2:1);i++)horn(i*.6);const run=[72,76,79,84,88,91];for(let i=0;i<=n;i++)tone(hz(run[i]),.12+i*.085,.4,.07,'triangle');if(n>4)[84,88,91,96].forEach((m,i)=>tone(hz(m),1.25+i*.1,.8,.06,'triangle'))}, // toot toot, then a rising flourish
  start(){for(let i=0;i<5;i++)tone(70+i*4,i*.075,.07,.09,'sawtooth',55);horn(.42);hiss(.4,.4,500,.08,'lowpass')},
  pass(n){tone(hz(67+n),0,.1,.06,'square');hiss(0,.08,2400,.09)},
  fix(){tone(660,0,.08,.05,'square');tone(990,.09,.12,.05,'square')},
  nope(){tone(150,0,.13,.09,'square',110);tone(120,.12,.16,.08,'square',85)},
  tick(){tone(1320,0,.04,.05,'square')},
  key(){hiss(0,.02,3200,.035)},
  click(){tone(520,0,.05,.05,'square');tone(780,.04,.06,.04,'square')},
  unlock(){[79,84,88,91].forEach((m,i)=>tone(hz(m),i*.09,.35,.07,'square'))},
  brake(){hiss(0,.7,1900,.05,'bandpass',6);tone(2100,.05,.5,.012,'sawtooth',1300)}
};
/* what you hear out of the window, by district */
const STREET=[
  ()=>{hiss(0,1.6,700,.07,'bandpass',.6);for(let i=0;i<3;i++)tone(1500+i*110,.3+i*.24,.17,.022,'triangle',2050)},           // gulls and waves
  ()=>{for(let i=0;i<8;i++)tone(i%2?620:760,i*.17,.05,.05,'triangle',300);for(const t of[1.5,1.68,1.86,2.13,2.31])hiss(t,.05,1700,.12,'bandpass',2)}, // hooves, then palmas
  ()=>{for(let i=0;i<26;i++)tone(900+Math.random()*1500,i*.06+Math.random()*.04,.05,.014,'sine',700+Math.random()*900);hiss(0,1.7,2600,.025,'bandpass',.7)}, // a fountain in a patio
  ()=>{for(let i=0;i<18;i++)hiss(i*(.11-i*.003),.06,900+Math.random()*900,.09,'lowpass');hiss(1.75,.5,220,.24,'lowpass')},   // a string of firecrackers
  ()=>{for(let i=0;i<14;i++)tone(i%2?1500:1900,i*(i<7?.2:.1)+(i<7?0:.7),.05,.02,'square')},                                // the crossing chirps, then hurries you
  ()=>{[79,81,83,86,83,81,79].forEach((m,i)=>tone(hz(m),i*.15,.17,.03,'sine'));for(let i=0;i<5;i++)hiss(i*.22,.05,420,.08,'lowpass')}, // a whistle and a small drum
  ()=>{hiss(0,.9,4200,.035,'bandpass',2);for(const t of[1,1.12,1.4])tone(2300+t*300,t,.09,.025,'triangle');hiss(1.7,.05,500,.13,'lowpass');hiss(1.85,.05,500,.13,'lowpass')}, // coffee machine, cups, the knock-out drawer
  ()=>{[[196,1,3.2],[196*2.4,.35,1.8],[196*3.9,.14,1]].forEach(([f,k,l])=>tone(f,0,l,.1*k))}                               // the cathedral bell
];
/* the tune: a sixteen-bar rumba in A minor, written for this game. One number is a note, 0 is a rest, each bar is eight half-beats */
const LEAD=[69,0,72,71,69,0,76,0, 74,0,72,74,71,0,0,0, 72,0,69,72,77,0,76,74, 76,0,0,75,76,0,0,0, 69,0,72,71,69,0,76,0, 79,0,77,76,74,0,71,0, 72,71,69,0,65,0,69,0, 68,0,0,71,68,0,64,0,
 81,0,0,79,77,0,76,0, 79,0,77,0,74,0,71,0, 77,0,0,76,74,0,72,0, 76,77,76,74,76,0,0,0, 81,0,79,77,76,0,72,0, 74,0,76,74,71,0,67,0, 69,0,72,69,65,0,69,72, 71,0,68,0,64,0,0,0];
const CH=[[45,60,64,69],[43,59,62,67],[41,57,60,65],[40,56,59,64],[45,60,64,69],[43,59,62,67],[41,57,60,65],[40,56,59,64],[45,60,64,69],[43,59,62,67],[41,57,60,65],[40,56,59,62],[45,60,64,69],[43,59,62,65],[41,57,60,65],[40,56,59,64]];
function note(t){
  const at=t-ac.currentTime,s=step%128,bar=s>>3,k=s%8,c=CH[bar],m=LEAD[s],rest=(step>>7)%3===2; // every third time round the lead sits out
  if(m&&!rest){tone(hz(m),at,.42,.085,'triangle',0,musG);tone(hz(m+12),at,.16,.014,'square',0,musG)}
  if(k===0||k===5)tone(hz(c[0]),at,k?.22:.42,.13,'triangle',0,musG);if(k===4)tone(hz(c[0]+7),at,.3,.1,'triangle',0,musG);
  if(k===0||k===3||k===6)for(let i=1;i<4;i++)tone(hz(c[i]),at+i*.014,k===6?.12:.2,.022,'square',0,musG);
  if(k%2)hiss(at,.035,6500,.026,'highpass',1,musG);if(k===2||k===5||k===7)hiss(at,.05,1800,.045,'bandpass',2,musG);
}
function tick(){
  if(!ac||ac.state!=='running')return;const t=ac.currentTime,beat=60/(tense?126:104)/2;
  if(next<t-.3)next=t+.05;while(next<t+.16){if(on.mus)note(next);step++;next+=beat*(step%2?1.05:.95)}
  const v=Math.min(1,Ride.speed()/900);
  rumble.g.setTargetAtTime(.015+v*.14,t,.12);rumble.f.setTargetAtTime(120+v*260,t,.12);street.g.setTargetAtTime(.035,t,.5);
  if(t>nextPut){const slow=.13-v*.075;nextPut=t+slow;tone(62+v*70,0,.05,.018+v*.05,'sawtooth',46+v*40)} // the little engine, busier with speed
  if(t>nextStreet){if(nextStreet&&on.snd)STREET[Ride.district()]();nextStreet=t+6+Math.random()*8}
}
for(const e of['pointerdown','keydown'])addEventListener(e,boot,true);
document.addEventListener('visibilitychange',()=>{if(ac)document.hidden?ac.suspend():ac.resume().catch(()=>{})});
return{fx,set(o){Object.assign(on,o);apply()},tense(v){tense=v},get ctx(){return ac},get out(){return out}};
})();
