// The drive, painted as real pixel art on one small canvas that the browser enlarges with hard edges.
// The street is painted once into long strips that slide at different speeds; everything alive is drawn on top.
const Ride=(()=>{
const $=id=>document.getElementById(id),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+Math.random()*(b-a),I=Math.round;
const A=.9,END=7000*A,LEG=1000*A;             // art pixels per step along the road; 1,000 steps to a stop, 10 steps to a km shown
const STOPS=[['Cádiz','La Caleta'],['Sevilla','Triana'],['Granada','Albaicín'],['Valencia','Ciutat Vella'],['Barcelona','Eixample'],['Bilbao','Casco Viejo'],['Madrid','Gran Vía'],['Santiago','Obradoiro']];
const cv=$('scene'),g=cv.getContext('2d');
let S=3,W=0,H=0,G=0,FH=190,signs=[],flaps=[],steam=[],strips=[];
let seed=7;const R=()=>(seed=seed*16807%2147483647)/2147483647,pick=a=>a[Math.floor(R()*a.length)];

/* ---------- drawing kit ---------- */
function make(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');f&&f(x,(a,b,w,h,k)=>{x.fillStyle=k;x.fillRect(I(a),I(b),I(w),I(h))},c);return c}
const hex=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
function dither(x,w,y0,h,stops){ // bands of flat colour, mixed with a checker pattern as old consoles did
  const im=x.createImageData(w,h),d=im.data,s=stops.map(([p,c])=>[p,hex(c)]);
  for(let y=0,i=0,k=0;y<h;y++){while(i<s.length-2&&y/h>=s[i+1][0])i++;
    const t=clamp((y/h-s[i][0])/(s[i+1][0]-s[i][0]),0,1);
    for(let q=0;q<w;q++,k+=4){const c=t>(BAYER[(y%4)*4+q%4]+.5)/16?s[i+1][1]:s[i][1];d[k]=c[0];d[k+1]=c[1];d[k+2]=c[2];d[k+3]=255}}
  x.putImageData(im,0,y0);
}
const TX={};
function text(s,c,out,up=1){ // crisp pixel lettering, from the 12-pixel font
  const id=s+c+out+up;if(TX[id])return TX[id];
  const t=make(s.length*13+4,18),x=t.getContext('2d',{willReadFrequently:true});x.font='12px GamePixel,sans-serif';x.fillText(s,1,13);
  const n=Math.max(1,Math.ceil(x.measureText(s).width)+2),d=x.getImageData(0,0,n,18).data,r=make(n*up+2*!!out*up,18*up+2*!!out*up),y=r.getContext('2d');
  const put=(ox,oy,k)=>{y.fillStyle=k;for(let j=0;j<18;j++)for(let i=0;i<n;i++)if(d[(j*n+i)*4+3]>110)y.fillRect((i+ox)*up,(j+oy)*up,up,up)};
  if(out){for(const[a,b]of[[0,0],[1,0],[2,0],[0,1],[2,1],[0,2],[1,2],[2,2]])put(a,b,out);put(1,1,c)}else put(0,0,c);
  return document.fonts?.check('12px GamePixel')?TX[id]=r:r;
}
/* a neon sign, hung letter by letter: tube border, halo and all */
function neon(s,c,c2,flat){
  const n=[...s],w=flat?n.length*13+7:20,h=flat?20:n.length*13+7;
  const face=on=>make(w,h,(x,r)=>{r(0,0,w,h,'#2a0f26');r(1,1,w-2,h-2,on?c2:'#5b3246');r(2,2,w-4,h-4,on?'#3b1230':'#2f1429');
    n.forEach((k,i)=>x.drawImage(text(k,on?c:'#7a4a5c'),flat?4+i*13:3,flat?1:2+i*13-1))});
  const halo=make(w+20,h+20,(x,r)=>{x.globalAlpha=.1;for(let i=0;i<4;i++)r(i*2.5,i*2.5+2,w+20-i*5,h+16-i*5,c2)});
  return{on:face(1),off:face(0),halo,w,h};
}

const WARM=['#ffd88a','#ffb84f','#ffe9b0','#ff9d5c'];
function win(r,x,y,w,h,on,frame='#5a3340'){r(x-1,y-1,w+2,h+2,frame);r(x,y,w,h,on||'#2f3b56');if(on){r(x,y,w,2,'#fff3cf')}else r(x,y,w,1,'#4c5f80');r(x+(w>>1),y,1,h,frame);if(h>8)r(x,y+(h>>1),w,1,frame)}
function laundry(list,x,y,n){for(let i=0;i<n;i++)list.push({x:x+i*7,y,c:pick(['#ff6b5e','#ffd24a','#fff3dc','#6fc7d8','#f7a1c4','#7ec98b','#4d74c9']),k:Math.floor(R()*3),q:R()*6})}

/* ---------- shapes ---------- */
const O='#3a1a2c';
function arch(r,x,y,w,h,c){const R0=w/2;for(let i=0;i<w;i++){const t=R0-Math.sqrt(Math.max(0,R0*R0-(i+.5-R0)**2));r(x+i,y+t,1,h-t,c)}}
function dome(r,cx,by,R0,h0,c,l,d){for(let i=-R0;i<=R0;i++){const h=h0*Math.sqrt(1-(i/(R0+.5))**2);r(cx+i,by-h,1,h,i<-R0*.35?l:i>R0*.45?d:c)}}
function spire(r,cx,by,w,h,c,l,d,p=1){for(let y=0;y<h;y++){const k=w*Math.pow(1-y/h,p),a=I(cx-k/2);r(a,by-y-1,Math.max(1,I(k)),1,c);if(k>3){r(a,by-y-1,1,1,l);r(a+I(k)-1,by-y-1,1,1,d)}}}
function line(r,x0,y0,x1,y1,c,t=1){const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));for(let i=0;i<=n;i++)r(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n,t,t,c)}
function prof(r,P,b,c,top,tw=2){for(let i=1;i<P.length;i++)for(let k=P[i-1][0];k<P[i][0];k++){const u=(k-P[i-1][0])/(P[i][0]-P[i-1][0]),y=I(P[i-1][1]+(P[i][1]-P[i-1][1])*u);r(k,y,1,b-y,c);if(top)r(k,y,1,tw,top)}}
const hill=(r,x,b,w,h,c,top,q=1)=>{for(let k=0;k<w;k++){const y=Math.pow(Math.sin(k/w*3.1416),q)*h;r(x+k,b-y,1,y,c);r(x+k,b-y,1,2,top)}};

/* ---------- vehicles, each a sprite ---------- */
let SP={};
const tyre=(r,x,y,n=9)=>{r(x+1,y,n-2,n,'#2a1420');r(x,y+1,n,n-2,'#2a1420');r(x+3,y+3,n-6,n-6,'#cbbcae')};
function sprites(){
  SP.taxi=make(42,21,(x,r)=>{r(9,2,20,9,O);r(10,3,18,8,'#fffaf0');r(12,4,7,6,'#6fb6cf');r(20,4,7,6,'#8fd0e0');r(16,0,8,3,'#7ee08a');r(1,8,40,10,O);r(2,9,38,8,'#fffaf0');r(2,14,38,2,'#d8cdbf');line(r,20,9,27,16,'#d8322c',3);r(37,10,3,2,'#ffe27a');r(2,10,2,2,'#e8443a');tyre(r,6,12);tyre(r,28,12)});
  SP.van=make(50,31,(x,r)=>{r(6,0,34,3,'#c98a4c');r(3,1,36,1,'#ffe0a0');r(1,4,48,22,O);r(2,5,46,20,'#e8843a');r(2,5,46,8,'#fff3dc');for(let i=0;i<4;i++)r(5+i*9,8,7,6,'#6fb6cf');r(40,7,7,8,'#8fd0e0');r(2,14,46,1,'#b85a24');r(45,18,3,3,'#ffe27a');tyre(r,7,20,10);tyre(r,34,20,10)}); // the surfers' van
  SP.coach=make(92,36,(x,r)=>{r(1,1,90,30,O);r(2,2,88,28,'#f6ead2');r(2,20,88,6,'#1f64a8');r(2,26,88,3,'#f6bd3a');for(let i=0;i<9;i++){r(5+i*8.6,6,7,10,'#4a5a7c');r(5+i*8.6,6,7,2,'#7a90b4')}[[7,'#c8323c'],[24,'#7a3450'],[50,'#3c8a5a'],[67,'#e2a03a']].forEach(([a,c])=>{r(a,12,4,4,c);r(a+1,9,3,3,'#f0b98c')});r(82,5,8,13,'#8fd0e0');r(87,22,3,3,'#ffe27a');tyre(r,14,25,10);tyre(r,68,25,10)});
  SP.lorry=make(70,36,(x,r)=>{r(1,10,48,18,O);r(2,11,46,16,'#a8683a');for(let i=0;i<4;i++)r(2,14+i*4,46,1,'#7c4628');for(let i=0;i<34;i++){const a=3+(i*7)%42,b=10-((i*5)%9)*(1-Math.abs(a-24)/26);r(a,b,5,5,'#b85a1c');r(a,b,4,4,'#ff9a2e');r(a+1,b+1,1,1,'#ffd28a')}r(50,8,19,20,O);r(51,9,17,18,'#3a8a6a');r(57,11,10,8,'#8fd0e0');r(51,9,17,2,'#5fc09a');r(65,21,3,3,'#ffe27a');tyre(r,8,25,10);tyre(r,28,25,10);tyre(r,54,25,10)}); // oranges to market
  SP.vespa=make(26,28,(x,r)=>{r(3,14,10,8,O);r(4,15,8,6,'#e85d4a');r(11,19,8,3,'#e85d4a');line(r,20,8,17,22,'#e85d4a',2);r(17,7,5,2,O);r(21,9,2,2,'#ffe27a');r(7,4,6,9,'#3c5aa8');r(12,8,7,2,'#f0b98c');r(8,-1,6,6,'#fff3dc');r(11,1,3,3,'#f0b98c');r(8,12,8,3,'#2a2438');r(14,13,2,7,'#2a2438');tyre(r,3,19,8);tyre(r,16,19,8)});
  SP.plane=make(60,20,(x,r)=>{r(6,8,46,6,'#fff6e8');r(50,9,5,4,'#fff6e8');r(6,12,46,2,'#dcc8b8');for(let i=0;i<9;i++)r(13+i*4,9,2,2,'#5a6a88');for(let i=0;i<9;i++)r(2+i*.7,0+i,7-i*.4,1,'#e0662a');for(let i=0;i<6;i++)r(22-i*1.6,13+i,14,1,'#e2d2bc')});
  SP.boat=(c)=>make(40,18,(x,r)=>{for(let y=0;y<8;y++)r(2+y*1.1,6+y,36-y*2.2,1,y<2?'#fff8ea':c);r(1,4,3,4,'#fff8ea');r(36,3,3,5,'#fff8ea');r(8,8,8,1,'#fff8ea')});
  SP.sail=make(34,44,(x,r)=>{r(16,2,1,34,'#5a3a30');for(let y=0;y<28;y++)r(18,4+y,y*.5,1,'#fff8ea');for(let y=0;y<24;y++)r(15-y*.42,8+y,y*.42,1,'#f3dcb8');for(let y=0;y<6;y++)r(3+y,36+y,28-y*2,1,y<2?'#fff8ea':'#1f64a8')});
  SP.horse=make(76,42,(x,r)=>{ // the carriage of Seville, yellow wheels and all
    r(4,14,26,12,O);r(5,15,24,10,'#2a2230');r(5,20,24,2,'#f6bd3a');r(4,5,20,4,O);r(5,6,18,2,'#5a4a58');r(4,8,2,8,O);r(11,9,5,6,'#c8323c');r(12,5,4,4,'#f0b98c');r(26,10,6,6,O);r(30,4,5,8,'#fff8ea');r(30,0,5,4,'#f0b98c');r(29,-1,8,2,'#2a2230');
    for(const[a,q]of[[4,16],[24,13]]){for(let i=0;i<30;i++){const t=i/30*6.283;r(a+q/2+Math.cos(t)*q/2,40-q/2+Math.sin(t)*q/2-1,2,2,'#f6bd3a')}for(let i=0;i<4;i++)line(r,a+q/2,40-q/2,a+q/2+Math.cos(i*.785)*q/2,40-q/2+Math.sin(i*.785)*q/2,'#d8932a')}
    line(r,34,24,46,22,O);r(44,16,22,11,'#8a4a2c');r(44,16,22,2,'#b46a40');line(r,62,18,68,8,'#8a4a2c',5);r(66,5,9,5,'#8a4a2c');r(66,2,2,3,'#8a4a2c');r(64,5,2,11,'#3a1a1c');r(42,17,2,12,'#3a1a1c');for(const a of[45,49,60,64])r(a,26,2,13,'#6a3420');for(const a of[45,49,60,64])r(a,38,3,2,'#2a1420');for(let i=0;i<5;i++)r(48+i*3,14,2,2,['#c8323c','#f6bd3a'][i%2]);r(71,6,1,1,'#fff')});
  // the props that only stand in the street at certain times of year
  SP.navidad=make(44,84,(x,r)=>{for(let y=0;y<72;y++){const w=(y%18)*.55+y*.42+2;r(22-w/2,6+y,w,1,y%18>14?'#1c5a48':'#2f8a62')}for(let i=0;i<40;i++){const y=8+(i*17)%66,w=y*.42;r(22-w/2+(i*29%100)/100*w,6+y,2,2,['#ffd24a','#ff5a5e','#7fd0ff','#fff'][i%4])}r(20,0,5,7,'#ffe27a');r(18,2,9,3,'#ffe27a');r(19,78,7,6,'#6a4030')});
  SP.fallas=make(64,88,(x,r)=>{ // a falla waiting for its last night
    r(6,72,52,14,O);r(7,73,50,12,'#f6bd3a');r(7,78,50,2,'#d8322c');r(14,58,36,15,'#3a9ac0');r(14,58,36,2,'#8fd8ec');r(22,30,20,30,'#d8322c');r(18,38,28,14,'#e85d4a');r(22,34,20,3,'#fff3dc');r(20,8,24,24,O);r(21,9,22,22,'#f6c49a');r(24,15,6,7,'#fff');r(34,15,6,7,'#fff');r(27,17,3,4,O);r(35,17,3,4,O);r(30,20,5,5,'#ff8a7a');r(25,26,14,3,'#8a1622');r(18,2,28,8,'#3a5aa8');r(24,-1,16,4,'#3a5aa8');r(8,36,12,5,'#f6c49a');r(44,28,5,14,'#f6c49a');r(42,16,10,14,'#fff3dc');r(8,48,10,24,'#e88ab0');r(9,40,8,9,'#f6c49a');r(7,37,12,4,'#5a3020');r(46,52,10,20,'#6ab04a');r(47,44,8,8,'#f6c49a')});
  SP.verano=make(56,54,(x,r)=>{for(let y=0;y<16;y++){const w=Math.sqrt(1-((16-y)/16)**2)*52;for(let k=0;k<w;k++)r(28-w/2+k,4+y,1,1,Math.floor((k-w/2)/w*7+20)%2?'#fff8ea':'#e8583a')}r(27,2,2,50,'#7a4a34');r(4,44,22,4,'#1f9ac0');r(4,46,22,1,'#fff8ea');r(36,40,14,12,O);r(37,43,12,8,'#2f7ac0');r(37,41,12,3,'#fff8ea');r(12,38,7,6,'#ffd24a')});
}

/* ---------- the croqueta: golden, crumbed and delighted to be here ---------- */
const frames={},grain=(a,b)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v)};
function croqueta(mouth,shut,k){
  const id=mouth+shut+k;if(frames[id])return frames[id];
  return frames[id]=make(54,46,(x,r,c)=>{
    const cx=25,cy=23;
    for(let y=3;y<44;y++)for(let q=2;q<50;q++){
      const u=(q+.5-cx)/20,v=(y+.5-cy)/18,e=Math.pow(Math.abs(u),2.3)+Math.pow(Math.abs(v),2.3);
      if(e<1+(grain(q,y)-.5)*.09){const lo=v+Math.abs(u)*.35+u*.18,n=grain(q*3,y*7);
        r(q,y,1,1,n>.9&&lo<.5?'#ffe6a0':n<.1?'#b0601c':lo>.95?'#a8561c':lo>.62+.1*((q+y)%2)?'#c87426':lo<-.62&&n>.3?'#ffd07a':'#eba03e')}}
    const im=x.getImageData(0,0,c.width,c.height),d=im.data,w=c.width,o=[];
    for(let y=1;y<c.height-1;y++)for(let q=1;q<w-1;q++){const p=(y*w+q)*4;if(!d[p+3]&&(d[p-1]||d[p+7]||d[p-w*4+3]||d[p+w*4+3]))o.push([q,y])}
    o.forEach(([q,y])=>r(q,y,1,1,'#4e2214'));
    const up=mouth==='wow',t=[0,1,2,1][k];for(const[q,s]of[[1,-1],[45,1]]){const y=up?13+t:mouth==='sad'?29:26+(s>0?t:2-t);r(q,y,5,7,'#4e2214');r(q+1,y+1,3,5,'#eba03e');r(q+1,y+(up?1:4),3,2,'#ffd07a')}
    if(shut)for(const a of[15,29]){r(a,23,1,1,'#3a1016');r(a+1,22,4,1,'#3a1016');r(a+5,23,1,1,'#3a1016')}
    else for(const a of[15,29]){r(a+1,17,4,10,'#3a1016');r(a,18,6,8,'#3a1016');r(a+1,18,2,3,'#fff');r(a+4,23,1,2,'#fff');r(a+1,25,3,1,'#8a3a4a')}
    if(mouth==='sad'){r(15,15,3,1,'#7a3a1c');r(18,14,3,1,'#7a3a1c');r(29,14,3,1,'#7a3a1c');r(32,15,3,1,'#7a3a1c');r(35,27,2,4,'#7fd0ff');r(35,27,1,1,'#fff')}
    r(9,27,5,3,'#f0705a');r(36,27,5,3,'#f0705a');r(10,27,2,1,'#ffb09a');r(37,27,2,1,'#ffb09a');
    if(mouth==='glad'){r(21,27,1,2,'#4e2214');r(22,29,2,1,'#4e2214');r(24,28,2,1,'#4e2214');r(26,29,2,1,'#4e2214');r(28,27,1,2,'#4e2214')}
    if(mouth==='sad'){r(22,30,1,1,'#4e2214');r(23,29,4,1,'#4e2214');r(27,30,1,1,'#4e2214')}
    if(mouth==='wow'){r(21,26,8,1,'#4e2214');r(21,27,8,3,'#a8202c');r(22,30,6,1,'#a8202c');r(23,29,4,2,'#ff8a8a')}
  });
}

/* ---------- the landmarks on the skyline: x is the left edge, b the ground ---------- */
const lights=(r,x,y,w,h,dark,sx=4,sy=6,p=.55)=>{for(let j=y;j<y+h-3;j+=sy)for(let q=x;q<x+w-1;q+=sx)r(q,j,2,3,R()<p?pick(WARM):dark)};
const mill=(r,x,b)=>{r(x-8,b-27,16,27,'#f6ead8');r(x-8,b-27,4,27,'#fffaf0');r(x+5,b-27,3,27,'#cbb4a6');spire(r,x,b-27,19,11,'#5a3a3c','#7a5450','#3a2430');r(x-2,b-9,5,9,'#5a3a3c');r(x-3,b-20,3,3,'#5a3a3c')};
const TOWER={
  cadiz(r,x,b){r(x,b-44,92,44,'#eddcbc');r(x,b-46,92,3,'#fff6e0');for(let q=5;q<88;q+=12){arch(r,x+q,b-36,6,16,'#7a5a5c')}r(x+28,b-62,36,18,'#e4cfa8');for(let q=31;q<62;q+=6)r(x+q,b-58,3,10,'#8a6a60');dome(r,x+46,b-61,20,25,'#f2b230','#ffdc6a','#c4802a');for(const q of[-10,0,10])for(let i=0;i<21;i++)r(x+46+q*(1-(i/21)**2.6),b-61-i,1,1,'#c4802a');r(x+43,b-94,7,9,'#fff6e0');r(x+45,b-101,2,7,'#8a6a60');
    for(const q of[2,72]){r(x+q,b-78,18,78,'#f8ecd2');r(x+q+14,b-78,4,78,'#cbb291');r(x+q-1,b-54,20,2,'#cbb291');r(x+q-1,b-80,20,3,'#fff6e0');arch(r,x+q+5,b-74,7,15,'#7a5a5c');r(x+q+3,b-92,12,12,'#f8ecd2');arch(r,x+q+6,b-90,6,9,'#7a5a5c');dome(r,x+q+9,b-91,6,7,'#f2b230','#ffdc6a','#c4802a');r(x+q+8,b-102,2,5,'#8a6a60')}},
  tavira(r,x,b){r(x,b-70,20,70,'#fff4e2');r(x+16,b-70,4,70,'#d2baa8');for(const y of[70,46,24])r(x-1,b-y,22,2,'#c8784a');for(const y of[62,38])r(x+7,b-y,6,10,'#7a5a6c');r(x+5,b-84,10,14,'#fff4e2');r(x+4,b-85,12,2,'#c8784a');r(x+8,b-80,4,7,'#7a5a6c');r(x+9,b-98,1,13,O);r(x+10,b-97,6,4,'#f2b230')},
  casas(r,x,b){[[0,20,34,'#fff2de'],[20,18,46,'#f4d8b0'],[38,16,30,'#cfe4e4'],[54,18,40,'#fff2de']].forEach(([q,w,h,c])=>{r(x+q,b-h,w,h,c);r(x+q+w-2,b-h,2,h,'#b89a94');r(x+q-1,b-h-2,w+1,2,'#c8784a');lights(r,x+q+3,b-h+5,w-5,h-8,'#7a6478',6,9,.45)});r(x+24,b-58,9,12,'#fff2de');r(x+26,b-55,4,6,'#7a6478');r(x+59,b-51,8,11,'#fff2de')},
  bull(r,x,b){hill(r,x,b,96,44,'#8a4a44','#d8845a',.8);const k='#1e1018',X=x+22,Y=b-84; // the black bull on its hill
    r(X+6,Y+12,38,17,k);r(X+3,Y+14,8,14,k);r(X+30,Y+8,16,18,k);r(X+34,Y+6,10,6,k);r(X+43,Y+9,9,10,k);r(X+49,Y+13,6,8,k);r(X+45,Y+4,2,6,k);r(X+46,Y+1,2,4,k);r(X+52,Y+5,2,6,k);r(X+53,Y+2,2,4,k);r(X+2,Y+14,2,18,k);r(X+1,Y+30,3,5,k);for(const[a,h]of[[5,19],[11,17],[33,19],[40,17]])r(X+a,Y+27,4,h,k);r(X+16,Y+28,10,3,k);for(const a of[14,28]){r(X+a,Y+29,1,20,'#5a3038')}},
  olivos(r,x,b){hill(r,x,b,92,34,'#a8623c','#e09a5a',.7);for(let j=0;j<4;j++)for(let i=0;i<9;i++){const u=(i+.5+(j%2)*.5)/9.5,h=Math.pow(Math.sin(u*3.1416),.7)*34-4-j*8;if(h>2){r(x+u*92-3,b-h-3,7,5,'#6a8a5a');r(x+u*92-3,b-h-4,5,2,'#a0b87a');r(x+u*92,b-h+2,1,2,'#5a3a2c')}}},
  giralda(r,x,b){r(x+22,b-42,74,42,'#e2bc88');r(x+22,b-44,74,2,'#f8dcae');for(let q=26;q<94;q+=9){arch(r,x+q,b-34,5,18,'#7a4a4c');spire(r,x+q+2,b-44,3,9,'#f0cc9a','#fff0c8','#b88a60')}dome(r,x+62,b-46,11,13,'#c8925a','#eab87c','#94643e');r(x+60,b-66,4,8,'#f0cc9a');
    r(x+1,b-96,24,96,'#d99a5c');r(x+1,b-96,4,96,'#f4c084');r(x+21,b-96,4,96,'#a8683e');for(const q of[5,16])for(let y=0;y<44;y++)for(let k=0;k<5;k++)if((k+y)%4===0||(k-y+400)%4===0)r(x+q+k,b-90+y,1,1,'#8a5034');for(const y of[88,70,52,32]){arch(r,x+11,b-y,4,10,'#5a2c34');r(x+10,b-y+11,6,1,'#fff0c8')}
    r(x-1,b-98,28,3,'#fff0c8');r(x+3,b-114,20,16,'#e8b47a');for(const q of[5,11,17])arch(r,x+q,b-112,4,13,'#5a2c34');r(x+1,b-116,24,2,'#fff0c8');r(x+7,b-126,12,10,'#e8b47a');arch(r,x+11,b-124,4,8,'#5a2c34');r(x+6,b-127,14,2,'#fff0c8');r(x+10,b-134,6,7,'#e8b47a');dome(r,x+13,b-133,3,4,'#c8925a','#eab87c','#94643e');r(x+12,b-143,2,7,'#ffd24a');r(x+14,b-142,3,4,'#ffd24a')},
  setas(r,x,b){for(const[q,w,h]of[[2,40,46],[30,44,60],[62,38,48]]){for(let y=0;y<h-8;y++){const t=6+Math.pow(y/(h-8),3)*16;r(x+q+w/2-t/2,b-y,t,1,y%3?'#d8b488':'#a87a58')}for(let k=0;k<w;k++){const u=(k-w/2)/(w/2),t=9*Math.sqrt(1-u*u)+2;for(let y=0;y<t;y++)r(x+q+k,b-h+Math.abs(u)*7-y+4,1,1,(k+y)%4&&(k-y+60)%4?'#f6dcac':'#9a6a50')}}},
  oro(r,x,b){r(x+2,b-50,32,50,'#e0b070');r(x+2,b-50,8,50,'#f8d294');r(x+26,b-50,8,50,'#a87848');for(let q=2;q<34;q+=5)r(x+q,b-54,3,4,'#e8bc80');r(x+1,b-44,34,1,'#a87848');for(const q of[7,17,27]){arch(r,x+q,b-38,3,7,'#5a3440');arch(r,x+q,b-22,3,7,'#5a3440')}r(x+11,b-70,14,20,'#e8bc80');r(x+11,b-70,4,20,'#fbdca0');for(let q=11;q<25;q+=4)r(x+q,b-73,2,3,'#e8bc80');arch(r,x+16,b-66,4,9,'#5a3440');r(x+15,b-80,6,8,'#f0c88c');dome(r,x+18,b-79,3,5,'#f6bd3a','#ffe27a','#c4802a')},
  alhambra(r,x,b){prof(r,[[x,b-8],[x+18,b-40],[x+46,b-56],[x+150,b-58],[x+176,b-36],[x+192,b-6]],b,'#4c6a4a','#7c9a5c');for(let i=0;i<60;i++){const q=6+R()*180,y=6+R()*46;r(x+q,b-y,5+R()*5,4,pick(['#3e5a44','#5a7a50','#6a8a58']))}for(const q of[60,72,128,140,166]){spire(r,x+q,b-26,6,24,'#2f4a40','#4a6a50','#24383a',.6)}
    const w='#cf7a4e',l='#f0a470',d='#96503c',tw=(q,y,W0,h)=>{r(x+q,b-y-h,W0,h,w);r(x+q,b-y-h,3,h,l);r(x+q+W0-3,b-y-h,3,h,d);for(let k=0;k<W0;k+=4)r(x+q+k,b-y-h-3,2,3,l)};
    tw(30,48,120,14);tw(26,44,14,30);tw(38,50,22,42);arch(r,x+44,b-84,4,8,'#5a2430');arch(r,x+52,b-84,4,8,'#5a2430');r(x+47,b-103,5,8,l);r(x+46,b-104,7,2,d);tw(66,54,14,18);
    r(x+118,b-82,34,26,'#ecc492');r(x+117,b-84,36,3,'#fbdcae');for(let q=121;q<150;q+=6){r(x+q,b-78,3,5,'#8a5a50');r(x+q,b-68,3,7,'#8a5a50')}
    tw(84,52,28,46);for(const q of[88,96,104])arch(r,x+q,b-88,5,11,'#ffd88a');r(x+83,b-72,30,1,d);prof(r,[[x+82,b-98],[x+98,b-106],[x+114,b-98]],b-97,'#a85a3c','#d8865a',1);tw(152,46,14,24);arch(r,x+157,b-62,4,7,'#5a2430')},
  molinos(r,x,b){prof(r,[[x,b-4],[x+20,b-22],[x+60,b-34],[x+100,b-24],[x+118,b-4]],b,'#b4763e','#eab468');mill(r,x+24,b-22);mill(r,x+60,b-33);mill(r,x+94,b-24);r(x+44,b-36,6,4,'#8a5a3c')},
  hemis(r,x,b){r(x,b-7,108,7,'#4fb4c4');r(x,b-7,108,1,'#bff0ee');for(let k=0;k<96;k++){const u=(k-48)/48,h=44*Math.sqrt(1-u*u);r(x+6+k,b-7-h,1,h,'#5a86a4');r(x+6+k,b-7-h,1,5,'#fffaf0');if(k%6===0)r(x+6+k,b-7-h,2,h*.62,'#fffaf0')}dome(r,x+54,b-7,24,25,'#cfe6ea','#fffaf0','#8fb4c4');dome(r,x+54,b-7,11,13,'#3a5a80','#5a86a4','#2a3a5c');r(x+2,b-9,104,2,'#fffaf0')},
  palau(r,x,b){r(x,b-6,88,6,'#4fb4c4');for(let k=0;k<76;k++){const u=(k-38)/38,h=60*Math.sqrt(1-u*u);r(x+6+k,b-6-h*.96,1,h*.96,u<-.3?'#fffaf0':u>.5?'#c4c8d0':'#ece6de')}for(let k=0;k<50;k++){const u=k/50;r(x+24+k,b-14-Math.sin(u*3.1)*24,1,Math.sin(u*3.1)*20,'#5a6a88')}for(const y of[20,28])for(let k=0;k<44;k+=5)r(x+27+k,b-y,3,3,'#ffd88a');for(let k=0;k<84;k++){const u=k/84;r(x+2+k,b-54-Math.sin(u*2.6+.2)*22,1,4,'#fffaf0');r(x+2+k,b-50-Math.sin(u*2.6+.2)*22,1,1,'#a8acb8')}},
  assut(r,x,b){for(let y=0;y<92;y++){const q=26-Math.pow(y/92,2)*24+Math.pow(y/92,6)*6;r(x+q,b-y,5-y*.03,1,'#fffaf0');r(x+q+4-y*.03,b-y,1,1,'#b8bcc8')}for(let i=0;i<9;i++)line(r,x+4+i*.6,b-88+i*7,x+42,b-14+i*.5,'#e8e4e0');r(x,b-12,46,3,'#fffaf0')},
  ciencies(r,x,b){r(x,b-6,92,6,'#4fb4c4');r(x+4,b-34,84,28,'#7a9ab4');for(let i=0;i<9;i++){line(r,x+4+i*10,b-6,x+10+i*10,b-40,'#fffaf0',2);line(r,x+10+i*10,b-40,x+14+i*10,b-6,'#e4ddd6',2);spire(r,x+10+i*10,b-38,5,11,'#fffaf0','#fffaf0','#c4c8d0')}r(x+2,b-36,88,2,'#fffaf0')},
  miguelete(r,x,b){r(x,b-88,24,88,'#dcae7c');r(x,b-88,6,88,'#f6d0a0');r(x+18,b-88,6,88,'#a87c5a');for(const y of[88,64,40,18])r(x-1,b-y,26,2,'#f8dcb4');for(const q of[2,10,18])arch(r,x+q,b-82,4,14,'#5a3440');r(x-1,b-92,26,3,'#f8dcb4');r(x+8,b-106,8,14,'#dcae7c');arch(r,x+10,b-103,4,8,'#5a3440');r(x+11,b-112,2,6,O)},
  sagrada(r,x,b){const s=(q,w,h,tip,c='#d8a474')=>{spire(r,x+q,b,w,h,c,'#f8d2a0','#9a6448',.42);for(let y=16;y<h-14;y+=5){const k=w*Math.pow(1-y/h,.42);for(let a=-k/2+2;a<k/2-1;a+=3)r(x+q+a,b-y,1,3,'#7a4438')}r(x+q-1,b-h-3,3,5,tip);r(x+q-2,b-h-2,5,2,tip)};
    s(47,20,158,'#fff6d8','#e4b482');r(x+46,b-174,3,16,'#fffdf0');r(x+42,b-170,11,3,'#fffdf0');s(30,13,128,'#ffe27a');s(64,13,128,'#ffe27a');s(78,14,120,'#cfe8ff','#e0ac7a');
    for(const[q,h]of[[9,96],[21,108],[34,108],[46,96]])s(q,12,h,['#ff6b4a','#ffd24a','#7ec98b','#ff6b4a'][q%4]);r(x+2,b-34,56,34,'#c08a60');for(let i=0;i<40;i++)r(x+3+R()*52,b-34+R()*30,2,3,pick(['#e8bc8a','#8a5440','#f8d2a0']));for(const q of[9,24,40])arch(r,x+q,b-20,9,20,'#5a2c34');spire(r,x+29,b-32,22,26,'#7aa06a','#a8c88a','#4a7050',.8);for(let i=0;i<8;i++)r(x+23+R()*12,b-50+R()*16,2,1,'#fffaf0');
    r(x+58,b-52,34,52,'#d09a6c');r(x+58,b-54,34,2,'#f8d2a0');for(const q of[61,72,83]){arch(r,x+q,b-46,7,30,'#5a2c34');r(x+q+1,b-40,2,10,'#5fc0d8');r(x+q+4,b-40,2,10,'#ffb04a');r(x+q+1,b-28,5,8,'#e8583a')}},
  glories(r,x,b){for(let k=0;k<30;k++){const u=(k-15)/15,h=122-46*(1-Math.sqrt(1-u*u*.98));r(x+k,b-h,1,h,k<8?'#7ab0d8':k>22?'#3a4a80':'#5a86bc')}for(let y=4;y<118;y+=3)for(let k=2;k<28;k+=3){const u=(k-15)/15;if(y<118-46*(1-Math.sqrt(1-u*u*.98)))r(x+k,b-y,2,2,R()<.75-y/200?pick(['#e8443a','#ff7a4a','#c8324a']):pick(['#8fd0f0','#5a86bc','#cfe8ff']))}},
  tibidabo(r,x,b){hill(r,x,b,116,66,'#5a7a4c','#8aa85c',.9);for(let i=0;i<34;i++){const k=14+R()*88,h=Math.sin(k/116*3.14)*54*R();r(x+k,b-h-4,6,4,pick(['#48664a','#6a8a54']))}r(x+44,b-84,28,20,'#ecd8b8');r(x+42,b-86,32,2,'#fff4dc');for(const q of[46,56,66])arch(r,x+q-1,b-80,5,12,'#6a4a54');for(const q of[44,68])spire(r,x+q+2,b-84,5,14,'#ecd8b8','#fff4dc','#b89a80',.6);r(x+52,b-100,12,16,'#ecd8b8');spire(r,x+58,b-99,12,14,'#ecd8b8','#fff4dc','#b89a80');r(x+57,b-120,2,8,'#ffe27a');r(x+54,b-118,8,2,'#ffe27a');
    for(let i=0;i<40;i++){const a=i/40*6.283;r(x+88+Math.cos(a)*13,b-60+Math.sin(a)*13,1,1,'#fff4dc')}for(let i=0;i<8;i++){const a=i/8*6.283;line(r,x+88,b-60,x+88+Math.cos(a)*12,b-60+Math.sin(a)*12,'#e8d0b8');r(x+87+Math.cos(a)*14,b-61+Math.sin(a)*14,3,3,['#e8443a','#ffd24a','#5fc0d8'][i%3])}line(r,x+88,b-60,x+82,b-40,'#fff4dc');line(r,x+88,b-60,x+94,b-40,'#fff4dc')},
  colon(r,x,b){r(x+1,b-10,14,10,'#b89a80');r(x+4,b-16,8,6,'#d8bc9c');r(x+6,b-64,4,48,'#a87c5a');r(x+6,b-64,1,48,'#e0b488');r(x+4,b-68,8,4,'#d8bc9c');dome(r,x+8,b-67,3,4,'#f6bd3a','#ffe27a','#c4802a');r(x+7,b-81,3,10,'#6a5a54');r(x+7,b-84,3,3,'#6a5a54');r(x+10,b-79,6,1,'#6a5a54')},
  vela(r,x,b){for(let y=0;y<92;y++){const w=8+Math.sin(Math.min(1,y/92)*1.9)*28*(y<60?1:1-(y-60)/60);r(x,b-y,w,1,y%5?'#8fb8d4':'#5a86a8');r(x+w-3,b-y,3,1,'#cfe8f4');r(x,b-y,2,1,'#4a6a8c')}},
  guggen(r,x,b){r(x,b-8,136,8,'#3f9a9a');r(x,b-8,136,1,'#bfe8dc');const P=(q,w,h,lean,c,l,d)=>{for(let y=0;y<h;y++){const u=y/h,o=lean*Math.sin(u*1.8),k=w*(1-.32*u*u);r(x+q+o,b-8-y,k,1,c);r(x+q+o,b-8-y,3,1,l);r(x+q+o+k*.72,b-8-y,k*.28,1,d);if(y%6===0)r(x+q+o+3,b-8-y,k-5,1,d)}};
    P(4,30,30,-6,'#c8bcae','#f4e8d0','#9a8e8c');r(x+26,b-38,30,30,'#e2c69a');for(let y=0;y<30;y+=6)r(x+26,b-38+y,30,1,'#b89a74');P(46,22,58,10,'#d8cdb8','#fff4d8','#a89a94');P(34,24,46,-12,'#b8b0ac','#ece0cc','#8a8088');r(x+66,b-52,10,44,'#8fd0e0');for(let y=0;y<44;y+=5)r(x+66,b-52+y,10,1,'#4a7a94');P(74,28,64,-9,'#dccfb4','#fff8e0','#a89a94');P(94,26,42,12,'#c4b8ac','#f4e8d0','#948890');P(108,24,24,8,'#d8cdb8','#fff4d8','#a89a94');
    for(let i=0;i<50;i++)r(x+8+R()*112,b-12-R()*30,3,1,'#fffaf0');r(x+120,b-12,16,4,'#e2c69a')},
  iberdrola(r,x,b){for(let y=0;y<148;y++){const w=40-y*.08;r(x+20-w/2,b-y,w,1,y%6?'#7aa4bc':'#4a7494');r(x+20-w/2,b-y,5,1,'#cfe8f0');r(x+20+w/2-9,b-y,9,1,y%6?'#54809c':'#3a5a78')}for(let y=8;y<140;y+=6)for(let q=8;q<28;q+=4)if(R()<.4)r(x+q,b-y,3,3,pick(WARM));r(x+6,b-151,28,3,'#cfe8f0')},
  montes(r,x,b){hill(r,x,b,104,56,'#5a8a50','#a0c46a',.8);hill(r,x+40,b,60,34,'#4a7848','#8ab45c');for(let i=0;i<30;i++){const k=8+R()*88;r(x+k,b-6-R()*28,6,4,pick(['#3e6844','#6a9a54']))}for(const[q,y]of[[24,26],[60,22],[78,14]]){r(x+q,b-y,14,9,'#fff6e4');prof(r,[[x+q-2,b-y],[x+q+7,b-y-6],[x+q+16,b-y]],b-y+1,'#b84a34','#e07a54',1);r(x+q+3,b-y+3,3,3,'#a83a30');r(x+q+9,b-y+3,3,3,'#a83a30')}},
  aeros(r,x,b){hill(r,x,b,100,36,'#7a7a48','#c4b45c',.8);for(const[q,y]of[[18,18],[50,34],[82,18]]){r(x+q,b-y-46,2,46,'#fffaf0')}},
  torres4(r,x,b){const G4=(q,w,h,c,l,d,f)=>{r(x+q,b-h,w,h,c);r(x+q,b-h,3,h,l);r(x+q+w-4,b-h,4,h,d);lights(r,x+q+5,b-h+8,w-10,h-10,d,4,5,.45);f&&f(x+q,b-h)};
    G4(0,26,158,'#8a94a8','#cfd8e4','#5a6480',(a,t)=>{for(const k of[0,23])r(a+k,t-10,3,168,'#e8ecf0');r(a,t-10,26,4,'#e8ecf0');r(a+5,t-4,16,6,'#3a3a58');r(a+3,t+50,20,4,'#e8ecf0');r(a+3,t+104,20,4,'#e8ecf0')});
    G4(34,24,150,'#5a8a94','#a8d0cc','#3a5f70',(a,t)=>{for(let k=0;k<24;k++)r(a+k,t-6*Math.sin(k/24*3.1),1,7,'#a8d0cc')});
    G4(64,26,164,'#8fc0d8','#e4f4fc','#5a88ac',(a,t)=>{for(let k=0;k<26;k++)r(a+k,t-10+Math.abs(k-9)*.6,1,12,'#c4e4f2');line(r,a+6,t,a+22,b,'#e4f4fc',2)});
    for(let y=0;y<150;y++){const w=28-Math.pow(y/150,2)*10;r(x+98+(28-w)/2,b-y,w,1,y%5?'#a8a0b4':'#6a6484');r(x+98+(28-w)/2,b-y,3,1,'#e4dcec')}lights(r,x+104,b-138,15,130,'#6a6484',4,5,.4)},
  tmadrid(r,x,b){r(x,b-92,42,92,'#ead8c4');r(x+36,b-92,6,92,'#b89c94');r(x+6,b-126,28,34,'#f4e6d2');r(x+29,b-126,5,34,'#b89c94');lights(r,x+4,b-88,32,84,'#8a7488',5,6,.55);lights(r,x+9,b-122,20,30,'#8a7488',5,6,.55);r(x-1,b-94,44,2,'#fff6e4');r(x+5,b-128,30,2,'#fff6e4')},
  almudena(r,x,b){r(x,b-44,104,44,'#dcd4cc');r(x,b-46,104,3,'#fff8ee');for(let q=4;q<100;q+=10)arch(r,x+q,b-36,6,18,'#6a6480');for(const q of[6,78]){r(x+q,b-84,20,84,'#ece6de');r(x+q+16,b-84,4,84,'#a8a0a8');r(x+q-1,b-58,22,2,'#fff8ee');arch(r,x+q+6,b-80,7,16,'#6a6480');spire(r,x+q+10,b-84,20,18,'#6a7a94','#9ab0c4','#4a5674',.8);r(x+q+9,b-108,2,7,O)}r(x+38,b-60,28,16,'#ece6de');for(let q=41;q<64;q+=6)r(x+q,b-57,3,10,'#6a6480');dome(r,x+52,b-59,15,20,'#6a7a94','#9ab0c4','#4a5674');r(x+49,b-86,7,8,'#ece6de');r(x+51,b-94,2,8,O)},
  acueducto(r,x,b){hill(r,x,b,104,10,'#a87848','#e0ac6a',.4);r(x,b-58,104,5,'#e0bc90');r(x,b-58,104,1,'#fff0cc');r(x,b-34,104,3,'#d0a87c');for(let q=0;q<104;q+=13){r(x+q,b-55,4,55,'#c89c70');r(x+q,b-55,1,55,'#f0d0a0');for(let k=0;k<9;k++){const t=Math.abs(k-4)>2?3:Math.abs(k-4)>1?1.5:0;r(x+q+4+k,b-54,1,2+t,'#d0a87c');r(x+q+4+k,b-32,1,2+t,'#d0a87c')}}},
  santiago(r,x,b){const s='#d8b078',l='#fbdca0',d='#94704c',k='#5a3c3c';r(x,b-40,140,40,'#c8a06c');r(x,b-42,140,2,l);lights(r,x+4,b-34,24,28,k,8,12,.6);lights(r,x+114,b-34,24,28,k,8,12,.6);
    for(const q of[30,86]){r(x+q,b-84,24,84,s);r(x+q,b-84,4,84,l);r(x+q+20,b-84,4,84,d);for(const y of[84,62,40])r(x+q-1,b-y,26,2,l);arch(r,x+q+9,b-56,6,13,k);for(const a of[5,14])arch(r,x+q+a,b-80,5,15,k);r(x+q+3,b-98,18,14,s);r(x+q+18,b-98,3,14,d);arch(r,x+q+9,b-96,6,11,k);r(x+q+2,b-99,20,2,l);for(const a of[1,21])spire(r,x+q+a+1,b-84,3,9,l,l,d);r(x+q+6,b-109,12,10,s);arch(r,x+q+10,b-108,4,8,k);dome(r,x+q+12,b-108,6,8,s,l,d);r(x+q+11,b-122,2,7,l)}
    r(x+54,b-76,32,76,s);r(x+54,b-76,3,76,l);r(x+83,b-76,3,76,d);arch(r,x+61,b-70,18,30,'#ffcf74');for(let a=62;a<78;a+=4)r(x+a,b-66,1,26,k);for(let y=60;y>42;y-=6)r(x+61,b-y,18,1,k);r(x+52,b-78,36,2,l);r(x+58,b-90,24,12,s);r(x+66,b-88,8,10,k);r(x+68,b-87,4,8,'#f8e4b8');for(let y=0;y<10;y++)r(x+60+y,b-91-y,20-y*2,1,y<2?l:s);r(x+69,b-107,2,7,l);
    for(let y=0;y<18;y++)r(x+50-y*.6,b-y,40+y*1.2-18*(y>12?1:0)*.2,1,y%3?'#b48c5c':'#e8c48c');arch(r,x+66,b-13,8,13,k)}
};
const TW={cadiz:92,tavira:21,casas:74,bull:98,olivos:92,giralda:98,setas:102,oro:36,alhambra:192,molinos:118,hemis:108,palau:88,assut:46,ciencies:92,miguelete:26,sagrada:94,glories:30,tibidabo:116,colon:17,vela:38,guggen:136,iberdrola:40,montes:104,aeros:100,torres4:128,tmadrid:43,almudena:104,acueducto:104,santiago:140};
// what stands behind each stop, left to right
const SKYLINE=['cadiz tavira casas bull','giralda oro setas olivos','alhambra molinos olivos','hemis palau miguelete assut ciencies','sagrada glories tibidabo colon vela','guggen iberdrola montes aeros','almudena torres4 tmadrid acueducto','santiago montes montes montes'].map(v=>v.split(' '));

/* ---------- hats, drawn to sit on the croqueta: same sprite origin, 16 pixels taller ---------- */
const HAT={
  cap(r){r(12,13,27,9,O);r(13,14,25,7,'#5a6a78');r(13,14,25,2,'#8a9aa8');for(let q=15;q<37;q+=4)r(q,14,1,7,'#48566a');r(10,21,31,3,O);r(11,21,29,2,'#48566a');r(34,22,12,3,O);r(34,22,11,2,'#5a6a78')},
  cone(r){for(let y=0;y<22;y++){const w=2+y*1.25;r(25-w/2-1,2+y,w+2,1,O);r(25-w/2,2+y,w,1,(y%6<1)?'#d8c8a8':'#fff6e0');if(y>5&&y<20)r(25+w*.14,2+y,w*.3,1,'#e8d8b8')}for(let i=0;i<5;i++)r(16+i*4,15+i%2*3,2,2,'#e0b870');r(10,23,30,2,O);r(11,23,28,1,'#1f64a8')},
  helmet(r){for(let y=0;y<13;y++){const w=Math.sqrt(1-((13-y)/13)**2)*17;r(25-w-1,10+y,w*2+2,1,O);r(25-w,10+y,w*2,1,y?'#f6bd3a':O)}r(18,12,4,9,'#fff0b0');r(23,9,5,13,'#e8932a');r(4,22,43,3,O);r(5,22,41,2,'#f6bd3a')},
  boina(r){for(let y=0;y<12;y++){const w=Math.sqrt(1-((8-y)/9)**2)*21||8;r(24-w,10+y,w*2,1,'#1a1a28');r(25-w,10+y,w*2-2,1,y<1?'#1a1a28':'#33334a')}for(let y=2;y<6;y++)r(12-y*.5,10+y,14,1,y%2?'#4c4c68':'#5c5c7a');r(24,5,3,6,'#1a1a28');r(12,20,27,4,'#1a1a28');r(13,20,25,2,'#24243a')},
  ball(r,x){const q=ball(10);x.drawImage(q,13,-2,24,24);r(12,21,27,3,O);r(13,21,25,2,'#c8923c')},
  crown(r){for(let i=0;i<52;i++){const a=i/52*6.283;r(25+Math.cos(a)*17-3,17+Math.sin(a)*5-2,7,7,O)}for(let i=0;i<52;i++){const a=i/52*6.283;r(25+Math.cos(a)*17-2,17+Math.sin(a)*5-1,5,5,i%2?'#d88a3a':'#e8a04a');r(25+Math.cos(a)*17-1,17+Math.sin(a)*5-1,3,1,'#ffd28a')}[[9,'#e8323c'],[15,'#4aa860'],[22,'#fff8ea'],[28,'#e8323c'],[34,'#ff9a2e'],[39,'#4aa860']].forEach(([q,c],i)=>r(q,20+[0,1,2,2,1,0][i],4,3,c));for(const q of[17,24,31])r(q,11,3,2,'#fff8ea')},
  santa(r){for(let y=0;y<15;y++){const w=3+y*.95;r(25-w-1,6+y,w*2+2,1,O);r(25-w,6+y,w*2,1,y%7===5?'#b01622':'#dc2430')}r(9,20,33,6,O);r(10,21,31,4,'#fff8ee');r(21,0,8,8,O);r(22,1,6,6,'#fff8ee')},
  mask(r){[[-20,'#e8443a'],[-13,'#f6bd3a'],[-6,'#2fa88a'],[0,'#1f8ac8'],[6,'#8a4ac0'],[13,'#e85a9a'],[20,'#e8443a']].forEach(([d,c])=>{for(let y=0;y<20;y++){const q=25+d*(.55+y/20*.6);r(q-3,22-y,7,1,O)}});[[-20,'#e8443a'],[-13,'#f6bd3a'],[-6,'#2fa88a'],[0,'#1f8ac8'],[6,'#8a4ac0'],[13,'#e85a9a'],[20,'#e8443a']].forEach(([d,c])=>{for(let y=0;y<19;y++){const q=25+d*(.55+y/20*.6);r(q-2,22-y,5,1,c);r(q,22-y,1,1,'#fff3dc')}r(25+d*1.13-1,4,3,3,'#fff3dc')});r(9,22,33,7,O);r(10,23,31,5,'#f6bd3a');r(10,23,31,1,'#ffe9a0');for(let q=13;q<40;q+=6)r(q,25,2,2,'#e8443a')},
  fallera(r){for(const q of[2,38]){for(let i=0;i<30;i++){const a=i/30*6.283;r(q+5+Math.cos(a)*6,27+Math.sin(a)*6,2,2,O)}for(let y=-5;y<=5;y++){const w=Math.sqrt(30-y*y);r(q+6-w,27+y,w*2,1,'#5a2c1c')}r(q+3,24,6,6,'#7a4028');r(q+5,26,2,2,'#f6bd3a')}r(15,1,21,20,O);r(16,2,19,18,'#f6bd3a');r(16,2,19,2,'#fff0a8');for(let y=5;y<18;y+=4)for(let q=18;q<34;q+=4)r(q,y,2,2,'#b8782a');for(let q=16;q<35;q+=4)r(q,0,2,3,'#f6bd3a');r(12,18,27,5,O);r(13,19,25,3,'#5a2c1c');r(13,19,25,1,'#8a4a30')},
  straw(r){r(13,8,25,14,O);r(14,9,23,12,'#f0cc7a');for(let y=11;y<20;y+=3)r(14,y,23,1,'#d0a04c');r(14,17,23,4,'#d8432c');r(1,20,49,5,O);r(2,21,47,3,'#f0cc7a');r(2,21,47,1,'#ffe8a8');for(let q=4;q<48;q+=4)r(q,23,2,1,'#d0a04c')}
};
const hats={};const hatOf=id=>HAT[id]?hats[id]||(hats[id]=make(54,50,(x,r)=>HAT[id](r,x))):null;
let hat='';

/* ---------- the 600: 138 wide, wheels on the ground at 108 ---------- */
let car;const CW=138;
const SHAPE=[[2,86],[4,78],[9,72],[18,68],[30,64],[37,52],[43,47],[50,45],[92,44],[99,46],[105,53],[112,65],[122,69],[130,73],[134,79],[136,88]];
function seiscientos(){car=make(CW,112,(x,r,c)=>{
  // suitcases on the rack
  r(36,24,30,17,O);r(37,25,28,15,'#b8683a');r(37,25,28,2,'#e09a5c');r(42,24,3,17,'#7c4024');r(57,24,3,17,'#7c4024');r(48,22,8,3,O);r(49,23,6,1,'#f6bd3a');r(38,14,22,11,O);r(39,15,20,9,'#3a8a7a');r(39,15,20,2,'#6ac0a4');r(45,12,7,3,O);r(43,15,2,9,'#f6e0b0');r(53,15,2,9,'#f6e0b0');r(61,17,7,8,O);r(62,18,5,6,'#f6bd3a');r(62,20,5,1,'#e8583a');
  r(34,40,36,2,O);for(const q of[40,54,66])r(q,41,2,6,O);
  prof(r,SHAPE,102,'#86c6dc');
  for(let i=1;i<SHAPE.length;i++)for(let k=SHAPE[i-1][0];k<SHAPE[i][0];k++){const u=(k-SHAPE[i-1][0])/(SHAPE[i][0]-SHAPE[i-1][0]),y=SHAPE[i-1][1]+(SHAPE[i][1]-SHAPE[i-1][1])*u;r(k,y,1,3,'#c4ecf4');r(k,94,1,8,'#5a9ab8')}
  // glass
  const g0=(P,b)=>{prof(r,P.map(([a,y])=>[a,y-1]),b+1,O);prof(r,P.map(([a,y],i)=>[a+(i===0)-(i===P.length-1),y]),b,'#5a7a94')};
  g0([[37,64],[43,52],[49,50],[63,50]],65);g0([[67,50],[92,50],[98,54],[105,65]],65);line(r,44,62,52,53,'#a8d4e4',2);line(r,72,62,82,52,'#a8d4e4',2);line(r,77,62,87,52,'#8abcd4');r(88,57,8,8,'#c8323c');
  r(64,48,3,54,'#5a9ab8');r(65,48,1,52,O);r(104,66,1,34,'#5a9ab8');r(70,87,6,2,'#fff8ea');
  // engine lid slats at the back, lamps, bumpers
  for(let i=0;i<4;i++)r(8+i,76+i*3,8,1,'#4a86a4');r(2,82,3,6,'#e8323c');r(2,88,3,2,'#f6bd3a');r(126,74,8,9,O);r(127,75,7,7,'#fff6c8');r(128,76,3,3,'#ffffff');r(118,77,5,2,'#f69a3a');
  r(0,97,12,4,O);r(0,97,12,2,'#e8e4e0');r(127,97,11,4,O);r(127,97,11,2,'#e8e4e0');
  // arches for the wheels
  for(const q of[13,101])for(let i=0;i<24;i++){const t=12-Math.sqrt(Math.max(0,144-(i-11.5)**2));r(q+i,88+t,1,16-t,O)}
  // the board that carries the answer, bolted along the doors like an old number plate
  r(20,68,98,17,O);r(21,69,96,15,'#fff8ea');r(21,69,96,1,'#ffffff');r(21,83,96,1,'#d8c4a4');
  const im=x.getImageData(0,0,c.width,c.height),d=im.data,w=c.width,o=[];for(let y=1;y<c.height-1;y++)for(let q=1;q<w-1;q++){const p=(y*w+q)*4;if(!d[p+3]&&(d[p-1]||d[p+7]||d[p-w*4+3]||d[p+w*4+3]))o.push([q,y])}o.forEach(([q,y])=>r(q,y,1,1,O))})}
function wheel(x,y,t){for(let i=-9;i<=9;i++){const h=Math.sqrt(88-i*i)|0;box(x+9+i,y+9-h,1,h*2,'#2a1420')}for(let i=-5;i<=5;i++){const h=Math.sqrt(30-i*i)|0;box(x+9+i,y+9-h,1,h*2,'#fff3dc')}for(let i=-3;i<=3;i++){const h=Math.sqrt(12-i*i)|0;box(x+9+i,y+9-h,1,h*2,'#c4b4b0')}for(let k=0;k<4;k++){const a=t*.6+k*1.571;box(x+8.5+Math.cos(a)*4.4,y+8.5+Math.sin(a)*4.4,1,1,'#7a5a6a')}}

/* ---------- people of the pavement, two steps each ---------- */
let folk=[];
function people(){
  const P=(hair,skin,top,leg,extra)=>[0,1].map(k=>make(22,28,(x,r)=>{r(7,5,6,6,skin);r(6,4,8,3,hair);r(6,11,8,9,top);r(6,11,1,9,O);r(5,12,2,6,skin);r(13,12,2,6,skin);r(7,20,2,5-(k?1:0),leg);r(11,20,2,5-(k?0:1),leg);r(6+(k?1:0),25,3,1,O);r(11,25-(k?0:1),3,1,O);r(11,7,1,1,O);extra&&extra(r,k)}));
  const sit=[0,1].map(k=>make(22,28,(x,r)=>{r(3,10,2,17,'#a8683a');r(3,18,12,2,'#a8683a');r(13,19,2,8,'#a8683a');r(6,9,8,10,'#3a3448');r(6,17,11,4,'#3a3448');r(14,20,3,6,'#3a3448');r(14,25,5,2,O);r(7,3,7,7,'#f0c09a');r(5,2,8,4,'#e4dcdc');r(4,3,3,4,'#e4dcdc');r(12,6,1,1,O);r(13,12,3,2,'#f0c09a');if(k){r(16,8,5,6,'#e8443a');r(16,13,2,2,'#f6bd3a')}else{r(16,11,6,4,'#e8443a');r(15,13,2,2,'#f6bd3a')}})); // grandmother on her folding chair, with a fan
  folk=[sit,
    P('#3a2028','#d8a07a','#e8443a','#1f64a8',(r,k)=>{r(15,22-k*5,4,4,'#fff');r(16,23-k*5,2,2,O)}),            // child with a ball
    P('#2a1a24','#f0c09a','#ffffff','#2a2438',(r)=>{r(6,15,8,5,'#2a2438');r(12,9,9,1,'#c4c4cc');r(14,5,2,4,'#f6bd3a');r(18,6,2,3,'#c8323c')}), // waiter with a tray
    P('#8a7a78','#e0a88a','#3a7a5a','#4a3a4a',(r)=>{r(12,12,7,9,'#fff8ea');for(let i=0;i<3;i++)r(13,13+i*3,5,1,['#e8443a','#1f64a8','#f6bd3a'][i])}), // lottery seller, tickets on the chest
    P('#5a3a2c','#eab58e','#c86a3a','#6a7a4a',(r)=>{r(1,10,5,9,'#1f7a8a');r(2,14,3,3,'#fff8ea');r(17,3,1,23,'#8a5a34');r(4,3,12,2,'#8a6a4a');r(7,1,6,2,'#8a6a4a')}),   // pilgrim with staff, hat and shell
    P('#2a1a24','#d89a72','#d8323c','#d8323c',(r,k)=>{r(4,17,12,4,'#d8323c');r(3,21,14,4,'#d8323c');for(let i=0;i<4;i++){r(5+i*3,18,1,1,'#fff');r(4+i*3,23,1,1,'#fff')}r(3,20,14,1,'#fff3dc');r(3,25,14,1,'#fff3dc');r(6,1,3,3,'#ff5a5e');r(13,6-k,2,7,'#d89a72')}), // dressed for the feria
    P('#e8e0dc','#e0a07a','#8a9ab0','#5a4a4a',(r)=>{r(5,3,10,2,'#2a2a3c');r(15,14,1,12,'#6a4030')}) // grandfather with boina and stick
  ];
}

/* ---------- the prizes: wooden balls from the Christmas lottery drum ---------- */
const DIGIT={1:['.....','.##..','.##..','...##','##.##','##...','.....'],3:['#####','#....','####.','....#','....#','#...#','.###.'],8:['####.','....#','....#','.###.','....#','....#','####.'],9:['.###.','#...#','....#','...#.','..#..','.#...','#####'],10:['..#..','.##..','#.#..','..#..','..#..','..#..','#####'],0:['.....','.....','.....','#####','.....','.....','.....']};
function ball(n,off){return make(24,24,(x,r)=>{const[c,l,d,k]=off?['#8a7480','#a8929c','#66525e','#4a3844']:n===10?['#f6bd3a','#fff0a0','#c8822a','#7a1a1a']:n?['#d8a05c','#f6cf94','#a8683a','#4a2014']:['#9a8f94','#bdb3b6','#746a72','#4a4048'];
  for(let y=0;y<24;y++)for(let q=0;q<24;q++){const e=Math.hypot(q-11.5,y-11.5),h=Math.hypot(q-7.5,y-6.5);if(e<11.8)r(q,y,1,1,e>10.4?O:h<3.2?l:h<5&&(q+y)%2?l:h>14||h>12.4&&(q+y)%2?d:c)}
  DIGIT[n].forEach((s,j)=>[...s].forEach((v,i)=>{if(v==='#')r(7+i*2,5+j*2,2,2,k)}))})}

/* ---------- the street ---------- */
let far,mid,midLit,front,skies,towers=[],crowd=[];
const MID=.42,FAR=.28,SHIFT=[20,30,66,60,40,44,24,0];
const ST={
  cadiz:{a:'#fff4e0',l:'#ffffff',d:'#d8c0a8',t:'#d8944a',v:'mirador',m:'#fffaf0',roof:'flat'},cadiz2:{a:'#f4d08c',l:'#ffe6b0',d:'#c8964c',t:'#fff4e0',v:'balcon',roof:'flat'},cadiz3:{a:'#bfe0dc',l:'#dff4ee',d:'#86b0b0',t:'#fff4e0',v:'balcon',roof:'flat'},
  sev:{a:'#fff8ea',l:'#ffffff',d:'#dcc4ac',t:'#e0a030',v:'reja',roof:'teja'},sev2:{a:'#f0b848',l:'#ffd880',d:'#b87c2c',t:'#fff8ea',v:'reja',roof:'teja'},sev3:{a:'#d86a4a',l:'#f09070',d:'#983c30',t:'#fff0d0',v:'balcon',roof:'flat'},
  gra:{a:'#fffaf0',l:'#ffffff',d:'#ccc0c4',t:'#a8683a',v:'reja',roof:'teja'},gra2:{a:'#f6ead8',l:'#ffffff',d:'#c4b0a4',t:'#8a5034',v:'balcon',roof:'teja'},
  val:{a:'#f0c49a',l:'#ffe0bc',d:'#b88460',t:'#fff4e0',v:'balcon',roof:'flat'},val2:{a:'#a8d0c4',l:'#cdeae0',d:'#6f9c94',t:'#fff4e0',v:'balcon',roof:'flat'},val3:{a:'#f6e0a8',l:'#fff4cc',d:'#c0a064',t:'#c86a3a',v:'balcon',roof:'flat'},
  bcn:{a:'#dcc09c',l:'#f4e0c0',d:'#a08064',t:'#8a5a44',v:'balcon',roof:'flat'},bcn2:{a:'#c8a0a0',l:'#e4c4c0',d:'#8c6470',t:'#fff0d8',v:'balcon',roof:'flat'},
  bil:{a:'#e8c89c',l:'#fce4c0',d:'#ac8a68',t:'#8a5a44',v:'mirador',m:'#2f8a5a',roof:'teja'},bil2:{a:'#d8785a',l:'#f09c7c',d:'#984838',t:'#fff0d8',v:'mirador',m:'#fffaf0',roof:'teja'},bil3:{a:'#8fb4cc',l:'#bcd8e8',d:'#5c8098',t:'#fff0d8',v:'mirador',m:'#b83a30',roof:'teja'},
  mad:{a:'#f0dcb8',l:'#fff2d8',d:'#b89c7c',t:'#fff8ea',v:'balcon',roof:'slate'},mad2:{a:'#e0906a',l:'#f6b490',d:'#a05a44',t:'#fff0d8',v:'balcon',roof:'flat'},mad3:{a:'#f2c070',l:'#ffdc9c',d:'#b88444',t:'#fff8ea',v:'balcon',roof:'teja'},
  gal:{a:'#c0ac94',l:'#dccab0',d:'#8a7868',t:'#a08e7c',v:'galeria',roof:'teja'},gal2:{a:'#cfc0ac',l:'#e8dcc8',d:'#988878',t:'#a08e7c',v:'balcon',roof:'teja'}
};
const ROW=[['cadiz','cadiz2','cadiz','cadiz3'],['sev','sev2','sev','sev3'],['gra','gra2','gra'],['val','val2','val3'],['bcn','bcn2','bcn'],['bil','bil2','bil3'],['mad','mad2','mad3'],['gal','gal2','gal']];
const GERA=['#e8323c','#ff6b8a','#e8323c'];
function flowers(r,x,y,w){for(let q=0;q<w;q+=3){r(x+q,y+1,3,2,'#4f9b57');if(R()<.7)r(x+q+R()*2,y,2,2,pick(GERA))}}
function shopfront(r,x,b,w,c){
  r(x,b-26,w,26,'#5a2f34');for(let q=0;q<w;q+=8){r(x+q,b-27,Math.min(4,w-q),7,c);if(q+4<w)r(x+q+4,b-27,Math.min(4,w-q-4),7,'#fff6e4')}r(x,b-20,w,1,O);
  r(x+3,b-17,w-6,17,'#ffcf74');r(x+3,b-17,w-6,3,'#fff0b8');
  for(let q=x+5;q+6<x+w-14;q+=8){r(q,b-12,6,3,pick(['#d8432c','#1f64a8','#f69a3a','#fff']));r(q,b-6,6,5,pick(['#ffb04a','#c8323c','#4d8ac9','#8a4a34','#7ec98b']));r(q,b-6,6,1,'#fff3dc')}
  r(x+w-14,b-15,9,15,'#6a3f30');r(x+w-13,b-14,7,9,'#8fd0e0');
}
/* one house: how many floors, whose windows, what roof, and what it sells */
function casa(ctx,r,x,w,b,n,k,name,o={}){
  const s=ST[k],g0=name?41:26,h=g0+n*24;r(x,b-h,w,h,s.a);r(x,b-h,2,h,s.l);r(x+w-3,b-h,3,h,s.d);
  if(k.startsWith('gal'))for(let y=2;y<h;y+=6)for(let q=(y/6%2)*5;q<w-4;q+=11)r(x+q,b-h+y,9,1,s.d);
  for(let i=0;i<n;i++){const y=b-g0-(i+1)*24;r(x,y+23,w,1,s.t);
    if(s.v==='galeria'){r(x+3,y+2,w-6,20,'#a8b4b8');r(x+4,y+3,w-8,18,'#fffaf0');for(let q=x+6;q+5<x+w-4;q+=7){r(q,y+5,5,6,R()<.5?pick(WARM):'#6a8a9c');r(q,y+13,5,6,R()<.4?pick(WARM):'#6a8a9c')}continue}
    const c=Math.max(1,Math.floor((w-6)/19)),gap=(w-c*12)/(c+1);
    for(let j=0;j<c;j++){const q=I(x+gap+j*(12+gap)),on=R()<.5?pick(WARM):0;
      if(s.v==='mirador'&&(j+i*0)%2===0){r(q-2,y+1,16,21,O);r(q-1,y+2,14,19,s.m);for(const[a,e]of[[0,4],[0,12]])for(const z of[0,5,9])r(q+z,y+e,3,6,on||'#5a7a94');r(q-2,y+21,16,2,s.d)}
      else if(s.v==='reja'){r(q-1,y+3,14,16,s.t);win(r,q+1,y+5,10,12,on,O);for(let z=1;z<11;z+=3)r(q+z,y+5,1,12,O);r(q-1,y+18,14,2,s.d);flowers(r,q,y+16,12)}
      else{r(q-1,y+2,13,19,s.t);r(q,y+3,11,18,O);r(q+1,y+4,9,17,on||'#3a4a64');r(q+5,y+4,1,17,O);if(!on&&R()<.5){r(q+1,y+4,9,11,'#5a9a7a');for(let z=0;z<11;z+=2)r(q+1,y+4+z,9,1,'#3f7a5e')}r(q-3,y+13,17,1,O);for(let z=-3;z<14;z+=2)r(q+z,y+13,1,8,O);r(q-3,y+21,17,2,s.d);if(R()<.55)flowers(r,q-2,y+12,14)}}}
  const t=b-h;
  if(s.roof==='teja'){for(let y=0;y<8;y++)for(let q=-3+Math.max(0,3-y);q<w+3-Math.max(0,3-y);q++)r(x+q,t-7+y,1,1,(q+60)%4===0?'#8a3c28':y<2?'#ec9466':'#cc6440');r(x-3,t+1,w+6,1,'#8a3c28');if(R()<.6){r(x+8,t-16,8,10,s.a);r(x+7,t-17,10,2,'#cc6440')}}
  else if(s.roof==='slate'){for(let y=0;y<14;y++)r(x+y*.4,t-1-y,w-y*.8,1,y>11?'#8a94ac':'#5a6480');for(let q=x+8;q<x+w-10;q+=18){r(q,t-12,9,11,s.l);r(q+2,t-10,5,8,pick(WARM))}}
  else{r(x-1,t-5,w+2,5,s.a);r(x-1,t-6,w+2,2,s.t);if(R()<.45)laundry(flaps,x+6,t-14,Math.min(5,(w-12)/7|0)),r(x+4,t-15,w-10,1,O),r(x+4,t-15,1,9,O),r(x+w-7,t-15,1,9,O);else{const q=x+w-14;r(q,t-18,1,13,'#4a2438');for(const e of[0,4,8])r(q-4+e/3,t-17+e,9-e/1.5,1,'#4a2438')}}
  if(name){shopfront(r,x,b,w,o.awn||pick(['#1f64a8','#d8432c','#e0932a','#2f8a5a']));const im=text(name,o.ink||'#fff8ea');r(x+2,b-40,w-4,14,O);r(x+3,b-39,w-6,12,o.band||'#1f64a8');r(x+3,b-39,w-6,1,'#ffffff50');ctx.drawImage(im,I(x+(w-im.width)/2),b-42)}
  else{r(x,b-7,w,7,s.t);const q=I(x+w/2-6);arch(r,q-1,b-22,14,22,O);arch(r,q,b-21,12,21,'#6a3f30');r(q+6,b-19,1,19,O);r(q+9,b-10,1,2,'#f6bd3a');if(w>44){win(r,x+7,b-20,9,11,pick(WARM),O);win(r,x+w-16,b-20,9,11,pick(WARM),O)}}
  if(o.neon){const e=neon(o.neon,o.nc||'#ffffff',o.nc2||'#ff5a4e');signs.push({...e,x:I(x+w-9),y:-(h-2),q:R()*60,bad:R()<.2})}
  if(o.cross)strips.push({cross:1,x:x+w-4,up:h-6,q:R()*6});
}
const wide=(name,w)=>Math.max(w,name?text(name,'#fff8ea').width+10:0);
function palm(r,x,b,h){for(let y=0;y<h;y++)r(x+Math.sin(y/h*1.4)*5,b-y,3,1,y%3?'#9a6a44':'#6a4430');const X=x+6,Y=b-h;for(const[a,l]of[[-2.9,18],[-2.4,17],[-1.9,14],[-1.2,14],[-.7,17],[-.2,18],[.2,14],[2.9,14]])for(let i=0;i<l;i++){const q=X+Math.cos(a)*i,y=Y+Math.sin(a)*i*.8+i*i*.045;r(q,y,2,3,i%3?'#3f8a50':'#7ec26a')}r(X-3,Y,5,4,'#e8932a')}
function cypress(r,x,b,h){for(let y=0;y<h;y++){const w=Math.pow(Math.sin(Math.min(1,(y+3)/h)*2.7),.7)*9;r(x-w/2,b-y,w,1,'#2f5a44');r(x-w/2,b-y,2,1,'#4f7e54');if(y%4===0)r(x,b-y,2,2,'#4f7e54')}}
function tree(r,x,b,h,c1='#4f8b4e',c2='#86bc5e',c3='#38683f',fruit){r(x-2,b-h*.5,4,h*.5,'#7a4a34');for(let i=0;i<26;i++){const a=R()*6.3,d=R()*h*.34;r(x+Math.cos(a)*d-5,b-h*.7+Math.sin(a)*d*.75-4,11,8,i%3?c1:c3)}for(let i=0;i<9;i++)r(x-h*.25+R()*h*.4,b-h*.95+R()*h*.3,6,3,c2);if(fruit)for(let i=0;i<9;i++){const q=x-h*.3+R()*h*.56,y=b-h*.95+R()*h*.5;r(q,y,3,3,fruit)}}
const olive=(r,x,b,h=30)=>{r(x-3,b-h*.45,3,h*.45,'#6a5044');r(x+1,b-h*.4,2,h*.4,'#6a5044');for(let i=0;i<18;i++){const a=R()*6.3,d=R()*h*.4;r(x+Math.cos(a)*d-4,b-h*.68+Math.sin(a)*d*.6-3,9,6,i%3?'#8a9e74':'#64785a')}for(let i=0;i<7;i++)r(x-h*.3+R()*h*.5,b-h*.95+R()*h*.3,4,2,'#c0cc9c')};
const farola=(r,x,b)=>{r(x,b-46,2,46,O);r(x-2,b-3,6,3,O);r(x-3,b-54,8,8,O);r(x-2,b-53,6,6,'#ffe9a0');r(x-1,b-57,4,3,O);strips.push({lamp:1,x:x+1,up:50,q:R()*6})};
const wall=(r,x,b,w)=>{for(let y=0;y<9;y+=3)for(let q=(y%2)*3;q<w;q+=7)r(x+q,b-9+y,Math.min(6,w-q),2,pick(['#c8a884','#a88868','#dcc09c']))};
function sign(ctx,r,x,b,a,z){const A1=text(a,'#ffffff'),B=text(z,'#ffffff'),w=Math.max(A1.width,B.width)+20;r(x+8,b-50,3,50,'#8a8a94');r(x+w-11,b-50,3,50,'#8a8a94');r(x,b-76,w,36,O);r(x+1,b-75,w-2,34,'#ffffff');r(x+2,b-74,w-4,32,'#1f64a8');ctx.drawImage(A1,x+5,b-75);ctx.drawImage(B,x+5,b-60);for(let i=0;i<5;i++)r(x+w-11-i,b-69+i,i*2+2,1,'#fff');r(x+w-11,b-64,2,8,'#fff');return w}
/* the road between two cities: fields, a wall, a big blue sign, somewhere to stop */
function campo(ctx,r,x,w,b,k){
  const C=[['#d8a04a','#f0c878'],['#c88a48','#e8b46c'],['#c8743c','#e89c5c'],['#7aa04a','#acc86a'],['#a89a50','#d4c878'],['#c8a04a','#ecca78'],['#6a9a4a','#a0c868'],['#5a8a4a','#90bc64']][k];
  for(let q=0;q<w;q++){const h=9+Math.sin(q/31)*3+Math.sin(q/11);r(x+q,b-h,1,h,C[0]);r(x+q,b-h,1,1,C[1])}for(let i=0;i<w/5;i++)r(x+R()*w,b-1-R()*7,2,1,C[1]);
  if(k<2)for(let i=0;i<w/14;i++){const q=x+R()*w;r(q,b-11,1,5,'#5a8a4a');r(q-1,b-13,3,3,'#e8323c')}
  if(k===1||k===2)for(let q=14;q<w-8;q+=34)olive(r,x+q,b-6,30);
  if(k===0)for(let q=10;q<w-6;q+=15){r(x+q,b-26,1,18,'#5a8a4a');r(x+q-4,b-33,9,9,'#f6bd3a');r(x+q-2,b-31,5,5,'#6a3a24');r(x+q-3,b-17,3,2,'#5a8a4a')}
  if(k===3)for(let q=12;q<w-10;q+=32)tree(r,x+q,b-5,30,'#4f8b4e','#86bc5e','#38683f','#ff9a2e');
  if(k===4)for(let q=6;q<w-8;q+=13){r(x+q+3,b-15,2,8,'#6a4430');r(x+q,b-19,9,6,'#5a9a4a');r(x+q+2,b-14,4,4,'#6a3a7a')}
  if(k===5)for(let q=8;q<w-6;q+=26){r(x+q,b-16,17,10,'#e8c868');r(x+q,b-16,17,2,'#fff0a8');for(let y=0;y<10;y+=3)r(x+q+y,b-14+y*.6,3,1,'#c09a40')}
  if(k===6)for(let q=16;q<w-20;q+=52){r(x+q,b-19,20,10,'#fff8ea');r(x+q+4,b-19,6,5,O);r(x+q+14,b-15,5,4,O);r(x+q+18,b-23,7,7,'#fff8ea');r(x+q+23,b-20,3,4,'#f0b0a0');r(x+q+19,b-22,2,2,O);for(const a of[1,5,14,17])r(x+q+a,b-9,2,6,'#fff8ea')} // cows of the north
}
function venta(ctx,r,x,b,name){const w=96;r(x,b-36,w,36,'#fff8ea');r(x+w-3,b-36,3,36,'#dcc4ac');r(x,b-7,w,7,'#e0a030');for(let y=0;y<9;y++)for(let q=-4+Math.max(0,4-y);q<w+4-Math.max(0,4-y);q++)r(x+q,b-44+y,1,1,(q+60)%4===0?'#8a3c28':y<2?'#ec9466':'#cc6440');r(x+70,b-56,10,14,'#fff8ea');r(x+69,b-57,12,2,'#cc6440');steam.push({x:x+75,up:58});arch(r,x+40,b-26,16,26,O);arch(r,x+42,b-24,12,24,'#ffcf74');for(const q of[12,72]){r(x+q-1,b-25,14,13,'#1f64a8');r(x+q+1,b-23,10,9,'#ffcf74');r(x+q+6,b-23,1,9,O);flowers(r,x+q-1,b-14,14)}for(let i=0;i<34;i++)r(x-3+R()*26,b-38+R()*24*(1-i/50),3,3,pick(['#d83a8a','#f06ab0','#4f8b4e','#d83a8a']));const im=text(name,'#fff8ea');r(x+(w-im.width)/2-3,b-40,im.width+6,13,O);r(x+(w-im.width)/2-2,b-39,im.width+4,11,'#b8431a');ctx.drawImage(im,I(x+(w-im.width)/2),b-42);return w}
function gasolinera(ctx,r,x,b){const w=104;r(x+60,b-34,42,34,'#fff8ea');r(x+60,b-36,42,3,'#e8583a');r(x+66,b-24,16,16,'#8fd0e0');r(x+86,b-24,11,24,'#4a6a84');r(x,b-50,72,9,O);r(x+1,b-49,70,7,'#fff8ea');r(x+1,b-45,70,2,'#e8583a');r(x+8,b-41,3,41,'#c4c0c4');r(x+52,b-41,3,41,'#c4c0c4');for(const q of[20,36]){r(x+q,b-24,11,24,O);r(x+q+1,b-23,9,22,'#e8583a');r(x+q+2,b-21,7,6,'#fff8ea');r(x+q+10,b-18,2,12,O)}r(x+7,b-66,58,17,O);r(x+8,b-65,56,15,'#fff8ea');ctx.drawImage(text('GASOLINA','#d8432c'),x+10,b-66);return w}

/* ---------- what everyone would photograph ---------- */
const PIECE={
  caleta(ctx,r,x,b){const w=190;r(x-30,b-22,w+60,22,'#2f9ab4');for(let i=0;i<26;i++)r(x-30+R()*(w+40),b-21+R()*10,11,1,pick(['#a8e4e4','#ffd8a0','#5fc0cc']));r(x-30,b-9,w+60,9,'#f0cc8c');r(x-30,b-9,w+60,1,'#fff0c4');for(let q=8;q<w-4;q+=11)r(x+q,b-22,2,14,'#e8dccc');
    r(x,b-40,w,18,'#fffaf0');r(x,b-41,w,2,'#8fc4d0');for(let q=5;q<w-6;q+=10)arch(r,x+q,b-37,6,14,'#5a7a94');for(const q of[0,w-26]){r(x+q,b-54,26,32,'#fffaf0');for(const a of[4,15])arch(r,x+q+a,b-49,7,16,'#5a7a94');r(x+q-1,b-55,28,2,'#8fc4d0');dome(r,x+q+13,b-55,12,11,'#5fa8b8','#a8dce0','#3a7a8c');r(x+q+12,b-72,2,6,O)}
    r(x+w/2-20,b-58,40,36,'#fffaf0');r(x+w/2-21,b-59,42,2,'#8fc4d0');for(const a of[-15,-4,7])arch(r,x+w/2+a,b-52,8,24,'#5a7a94');dome(r,x+w/2,b-59,14,14,'#5fa8b8','#a8dce0','#3a7a8c');r(x+w/2,b-80,1,8,O);
    ctx.drawImage(SP.boat('#d8432c'),I(x-24),b-21);ctx.drawImage(SP.boat('#1f64a8'),I(x+46),b-19);ctx.drawImage(SP.boat('#2f8a5a'),I(x+112),b-20);return w+30},
  espana(ctx,r,x,b){const w=226;r(x,b-9,w,9,'#1f8aa4');r(x,b-9,w,1,'#a8e4e4');r(x,b-14,w,5,'#e8c49a');for(let q=0;q<w;q+=18){r(x+q,b-24,17,11,'#f6e4c0');r(x+q+1,b-23,15,9,['#1f64a8','#2f7ac0'][q/18%2]);r(x+q+3,b-21,4,4,'#f6bd3a');r(x+q+9,b-21,4,4,'#fff8ea');r(x+q+6,b-18,5,3,'#5aa86a')}
    r(x,b-64,w,40,'#c8683c');for(let y=0;y<40;y+=4)r(x,b-64+y,w,1,'#a84e2e');for(let q=4;q<w-10;q+=14){arch(r,x+q,b-49,11,25,'#fff0d0');arch(r,x+q+1,b-47,9,23,'#5a2c34');r(x+q+2,b-61,7,8,'#fff0d0');r(x+q+3,b-60,5,6,pick(WARM))}r(x,b-66,w,3,'#fff0d0');for(let q=0;q<w;q+=7)r(x+q,b-70,3,4,'#fff0d0');
    for(const q of[2,w-30]){r(x+q,b-104,28,90,'#d0744a');r(x+q,b-104,4,90,'#eca070');r(x+q+24,b-104,4,90,'#904028');for(const y of[104,82,64])r(x+q-1,b-y,30,2,'#fff0d0');for(const y of[98,78])for(const a of[6,16])arch(r,x+q+a,b-y,7,13,'#5a2c34');r(x+q+4,b-116,20,12,'#d0744a');r(x+q+3,b-117,22,2,'#fff0d0');arch(r,x+q+10,b-114,8,10,'#5a2c34');spire(r,x+q+14,b-117,18,17,'#3a7ac0','#8ac0e8','#1f4a80',.8);r(x+q+13,b-139,2,7,'#f6bd3a')}
    for(let k=0;k<50;k++){const y=Math.sin(k/50*3.14)*11;r(x+88+k,b-10-y,1,5,'#fff0d0');if(k%4===0)r(x+88+k,b-16-y,2,7,'#3a8ac0')}return w},
  leones(ctx,r,x,b){const w=150;r(x,b-62,w,18,'#f0d4a4');for(let y=0;y<8;y++)for(let q=-3;q<w+3;q++)r(x+q,b-70+y,1,1,(q+60)%4===0?'#8a3c28':y<2?'#ec9466':'#cc6440');for(let i=0;i<150;i++)r(x+R()*w,b-61+R()*15,1,2,pick(['#fff4d8','#c09a68','#c09a68']));r(x,b-44,w,44,'#5a3444');for(let q=6;q<w;q+=22)arch(r,x+q+4,b-34,9,34,'#ffb85a');
    for(let q=0;q<=w-4;q+=18){r(x+q+1,b-30,2,28,'#fff8ea');r(x+q,b-33,4,3,'#fff4d8');r(x+q,b-3,4,3,'#fff4d8');if(q<w-18)for(let k=0;k<14;k++){const t=7-Math.sqrt(Math.max(0,49-(k-6.5)**2));r(x+q+4+k,b-46,1,3+t+(k%2),'#f0d4a4')}}
    r(x+46,b-14,58,2,'#fff8ea');r(x+52,b-20,46,6,'#fff8ea');r(x+52,b-15,46,2,'#c8b8b0');r(x+73,b-26,4,6,'#fff8ea');for(const q of[46,58,82,94]){r(x+q,b-10,9,7,'#fff8ea');r(x+q+(q<75?-2:6),b-14,6,7,'#fff8ea');r(x+q+(q<75?-1:9),b-12,1,1,O);r(x+q+1,b-4,2,4,'#e4d8cc');r(x+q+6,b-4,2,4,'#e4d8cc')}strips.push({jet:1,x:x+75,up:27});return w},
  mercado(ctx,r,x,b){const w=184;r(x,b-46,w,46,'#e8bc8c');r(x,b-46,w,2,'#fff0cc');for(let q=6;q<w-16;q+=22){if(q>62&&q<110)continue;arch(r,x+q,b-40,17,34,'#a85a34');arch(r,x+q+2,b-38,13,30,'#7ab8c4');for(let k=0;k<13;k+=4)r(x+q+2+k,b-36,1,28,'#fff0cc');r(x+q+2,b-24,13,2,'#fff0cc');for(let i=0;i<4;i++)r(x+q+3+i*3,b-22,2,3,['#e8583a','#f6bd3a','#2f8a5a','#1f64a8'][i])}
    r(x+60,b-58,64,58,'#f0c898');r(x+59,b-60,66,3,'#fff0cc');arch(r,x+70,b-52,44,52,'#a85a34');arch(r,x+73,b-49,38,49,'#ffd88a');for(let i=0;i<7;i++)line(r,x+92,b-28,x+92+Math.cos(-3.14+i*.523)*18,b-28+Math.sin(-3.14+i*.523)*18,'#a85a34');for(let i=0;i<16;i++){const a=-3.1+i*.2;r(x+92+Math.cos(a)*13-1,b-28+Math.sin(a)*13-1,3,3,['#e8583a','#1f64a8','#2f8a5a'][i%3])}r(x+73,b-28,38,2,'#a85a34');
    r(x+66,b-70,52,11,'#e8bc8c');for(let q=68;q<116;q+=6)r(x+q,b-68,4,7,'#7ab8c4');dome(r,x+92,b-70,26,28,'#7a94a4','#b4ccd4','#4f6878');for(const q of[-16,-8,0,8,16])for(let i=0;i<26;i++)r(x+92+q*Math.sqrt(1-(i/28)**2),b-70-i,1,1,'#e8d0a0');r(x+88,b-106,9,8,'#e8bc8c');dome(r,x+92,b-105,5,6,'#7a94a4','#b4ccd4','#4f6878');r(x+92,b-120,1,10,O);r(x+89,b-122,7,3,'#2f8a5a');r(x+95,b-121,2,1,'#f6bd3a'); // the parrot on the weather vane
    const im=text('MERCADO CENTRAL','#fff8ea');r(x+92-im.width/2-3,b-62,im.width+6,13,'#1f64a8');ctx.drawImage(im,I(x+92-im.width/2),b-64);return w},
  barraca(ctx,r,x,b){for(let y=0;y<50;y++){const w=y*1.12+4;r(x+32-w/2,b-60+y,w,1,y%5===4?'#a8803c':'#d8b060')}r(x+8,b-26,48,26,'#fffaf0');for(let y=0;y<24;y++)r(x+32-y*.95,b-50+y,y*1.9,1,'#fffaf0');r(x+27,b-20,11,20,'#1f64a8');r(x+28,b-37,8,8,'#1f64a8');r(x+31,b-72,2,12,O);r(x+28,b-68,8,2,O);return 68},
  paella(ctx,r,x,b){for(let i=0;i<9;i++)r(x+8+i*7,b-8-R()*8,5,8,pick(['#ff9a2e','#ffd24a','#e8443a']));r(x+4,b-20,70,5,O);r(x+6,b-21,66,4,'#f0b030');for(let i=0;i<16;i++)r(x+8+R()*60,b-23+R()*2,4,2,pick(['#e8443a','#5a9a4a','#ffe27a','#3a2a34']));r(x-1,b-19,6,2,O);r(x+73,b-19,6,2,O);line(r,x+12,b-15,x+6,b,O,2);line(r,x+66,b-15,x+72,b,O,2);steam.push({x:x+24,up:24},{x:x+50,up:24});return 82},
  batllo(ctx,r,x,b){const w=66;r(x,b-96,w,96,'#8fb8b4');for(let i=0;i<260;i++)r(x+R()*w,b-96+R()*68,2,2,pick(['#5f98b0','#bfe0c8','#e8b46a','#7ac0b0','#d88a9a','#fff3dc']));
    for(let k=0;k<w;k++){const h=16+Math.sin(k/w*3.14)*13+Math.sin(k/5);r(x+k,b-96-h,1,h,k%6<2?'#4f8a6a':k<w*.4?'#7ac08a':k<w*.7?'#4fa0a0':'#c86a5a');r(x+k,b-97-h,1,3,k%5<3?'#f09a5a':'#7ac08a')}r(x+10,b-132,8,30,'#f4e4c0');dome(r,x+14,b-131,5,8,'#7ac0b0','#cfe8d8','#4f8a7a');r(x+13,b-150,2,12,'#fff8ea');r(x+10,b-146,8,2,'#fff8ea');
    for(const y of[88,66])for(const q of[6,27,48]){r(x+q,y>80?b-y:b-y,12,15,'#4a3a5c');r(x+q+1,b-y+1,10,13,pick(WARM));r(x+q-2,b-y+9,16,8,'#fff3dc');r(x+q-1,b-y+17,14,2,'#d8c4a4');r(x+q+1,b-y+11,4,3,O);r(x+q+7,b-y+11,4,3,O)} // the masks
    r(x,b-46,w,46,'#e8d4b0');r(x+4,b-42,w-8,20,'#4a3a5c');r(x+6,b-40,w-12,16,'#ffd88a');for(let q=0;q<w;q+=13){r(x+q+2,b-46,3,46,'#fff3dc');r(x+q+1,b-32,5,3,'#fff3dc');r(x+q+1,b-46,5,3,'#fff3dc')}for(let q=8;q<w-8;q+=13)arch(r,x+q,b-20,7,20,'#5a3a3c');return w},
  boqueria(ctx,r,x,b){const w=118;r(x,b-62,4,62,'#4a6a5a');r(x+w-4,b-62,4,62,'#4a6a5a');r(x+4,b-34,w-8,34,'#5a2f34');for(let k=0;k<w;k++){const h=10+Math.sin(k/w*3.14)*14;r(x+k,b-60-h,1,h,k%3?['#e8583a','#f6bd3a','#1f8ac8','#2f8a5a'][(k/9|0)%4]:'#4a6a5a');r(x+k,b-62-h,1,2,'#4a6a5a')}r(x,b-61,w,3,'#4a6a5a');r(x+w/2-10,b-100,20,17,O);r(x+w/2-9,b-99,18,15,'#f6bd3a');for(const q of[-6,-2,2,6])r(x+w/2+q,b-98,2,13,'#d8322c');const im=text('LA BOQUERIA','#fff8ea');r(x+w/2-im.width/2-4,b-58,im.width+8,14,O);r(x+w/2-im.width/2-3,b-57,im.width+6,12,'#2f8a5a');ctx.drawImage(im,I(x+w/2-im.width/2),b-59);
    for(let s=0;s<3;s++){const q=x+8+s*36;for(let k=0;k<30;k+=6)r(q+k,b-37,3,5,'#fff8ea'),r(q+k+3,b-37,3,5,'#e8583a');r(q,b-14,31,14,'#8a5a34');for(let j=0;j<3;j++)for(let i=0;i<8;i++)r(q+1+i*4-j%2,b-26+j*4,3,3,[['#e8323c','#ff9a2e'],['#6ab04a','#f6e04a'],['#8a3a7a','#ffb0a0']][s][(i+j)%2])}for(let i=0;i<5;i++){r(x+80+i*6,b-34,3,9,'#a8402c')}return w},
  drac(ctx,r,x,b){const M=['#1f8ac8','#f6bd3a','#5fc09a','#e8932a','#fff8ea','#1f64a8'];for(let k=0;k<4;k++)r(x-4+k*4,b-4-k*4,78-k*8,4,k%2?'#fff8ea':'#ecdcc0');for(let i=0;i<46;i++){const t=i/45,h=Math.sin(Math.pow(t,.8)*3)*9+3;for(let j=0;j<h;j+=2)r(x+10+i,b-18-h+j+Math.sin(t*4)*2,2,2,j>h*.7?'#ffe9b0':pick(M))}r(x+52,b-31,13,9,'#1f8ac8');r(x+54,b-33,9,3,'#f6bd3a');r(x+62,b-29,5,5,'#5fc09a');r(x+60,b-31,2,2,O);r(x+14,b-18,4,6,'#5fc09a');r(x+44,b-18,4,6,'#5fc09a');return 80},
  puppy(ctx,r,x,b){const F=['#e8443a','#f6bd3a','#ff8ab0','#fff8ea','#8a4ac0','#5aa84a','#3f8a44','#5aa84a','#ff9a2e'],E=(cx,cy,a,h)=>{for(let y=-h;y<=h;y+=2)for(let q=-a;q<=a;q+=2)if((q/a)**2+(y/h)**2<1)r(x+cx+q,b-cy+y,2,2,pick(F))};r(x-2,b-6,56,6,'#c8b49c');r(x-2,b-6,56,1,'#fff3dc');E(26,24,17,20);E(16,10,7,8);E(37,10,7,8);E(27,52,14,13);E(33,46,10,7);E(14,54,5,10);E(40,56,5,9);r(x+33,b-57,3,3,O);r(x+23,b-57,3,3,O);r(x+28,b-50,6,4,O);r(x+27,b-43,9,2,'#d8323c');return 60},
  vizcaya(ctx,r,x,b){const w=170;r(x-6,b-16,w+12,16,'#2f7a94');for(let i=0;i<22;i++)r(x+R()*(w-10),b-15+R()*12,10,1,pick(['#8fd0dc','#ffc98a','#4f9ab0']));const c='#a83c34',l='#d8685a';for(const q of[10,w-24]){for(const a of[0,11]){r(x+q+a,b-122,3,112,c);r(x+q+a,b-122,1,112,l)}for(let y=12;y<118;y+=13){line(r,x+q+1,b-y,x+q+12,b-y-11,l);line(r,x+q+12,b-y,x+q+1,b-y-11,l);r(x+q,b-y,14,1,c)}}r(x,b-104,w,6,c);r(x,b-104,w,1,l);for(let q=0;q<w;q+=6)line(r,x+q,b-99,x+q+3,b-103,l);line(r,x+16,b-122,x-20,b-90,c);line(r,x+w-16,b-122,x+w+20,b-90,c);for(let k=0;k<w-34;k++){const y=122-Math.sin(k/(w-34)*3.14)*16;r(x+17+k,b-y,1,1,l)}strips.push({gondola:1,x:x+30,w:w-86,up:98});return w},
  metropolis(ctx,r,x,b){const w=72;r(x,b-84,w,84,'#f4e6cc');r(x,b-84,4,84,'#fffaf0');r(x+w-6,b-84,6,84,'#c0a88c');for(const y of[84,60,36])r(x-1,b-y,w+2,2,'#fffaf0');for(const y of[79,55])for(let q=6;q<w-8;q+=11){arch(r,x+q,b-y,7,16,'#5a4a5c');r(x+q+1,b-y+5,5,10,R()<.6?pick(WARM):'#5a7a94')}for(let q=2;q<w;q+=11){r(x+q,b-82,2,46,'#fffaf0');r(x+q+3,b-82,1,46,'#c0a88c')}for(let q=5;q<w-10;q+=15)arch(r,x+q,b-30,11,30,'#ffcf74');
    r(x+14,b-98,44,15,'#f4e6cc');r(x+13,b-99,46,2,'#fffaf0');for(let q=18;q<56;q+=9)arch(r,x+q,b-96,6,12,'#5a4a5c');dome(r,x+36,b-99,21,23,'#4a5470','#7a8aa8','#2f3850');for(const q of[-14,-7,0,7,14])for(let i=0;i<21;i++)r(x+36+q*Math.sqrt(1-(i/23)**2),b-99-i,1,1,'#f6bd3a');for(const q of[-12,0,12])r(x+34+q,b-108,4,5,'#f6bd3a');r(x+32,b-127,9,6,'#f6bd3a');r(x+35,b-139,3,13,'#e8d8b8');r(x+35,b-142,3,3,'#e8d8b8');line(r,x+37,b-136,x+45,b-144,'#e8d8b8',2);line(r,x+35,b-136,x+27,b-144,'#e8d8b8',2);return w},
  alcala(ctx,r,x,b){const w=132;r(x,b-10,w,10,'#6aa04a');r(x,b-52,w,46,'#ddd0c0');r(x,b-52,w,3,'#fffaf0');r(x+w-3,b-52,3,46,'#a89a90');r(x+40,b-66,52,16,'#ddd0c0');r(x+39,b-67,54,3,'#fffaf0');for(let y=0;y<9;y++)r(x+48+y*2,b-68-y,36-y*4,1,'#ddd0c0');r(x+52,b-62,28,8,'#b8a898');for(const q of[10,30,100,118])r(x+q,b-59,5,7,'#f4ecdc');for(const q of[42,57,72])arch(r,x+q,b-42,12,36,'#5a4454');for(const q of[8,108]){arch(r,x+q,b-34,14,28,'#5a4454')}for(const q of[3,25,37,54,69,86,96,125]){r(x+q,b-46,3,40,'#fffaf0');r(x+q+3,b-46,1,40,'#a89a90')}for(let q=0;q<w;q+=8)r(x+q+R()*3,b-8,4,3,pick(['#e8443a','#f6bd3a','#ff8ab0']));return w},
  tio(ctx,r,x,b){casa(ctx,r,x,104,b,2,'mad','CAFÉ',{band:'#7a2a2c',awn:'#7a2a2c'});strips.push({tio:1,x:x+6,up:148});r(x+14,b-116,2,14,O);r(x+86,b-116,2,14,O);return 104}, // the invented rooftop neon
  oso(ctx,r,x,b){r(x,b-9,38,9,'#c8b8a8');r(x,b-9,38,2,'#f0e4d4');r(x+24,b-36,4,27,'#5a4a44');for(let i=0;i<22;i++){const a=R()*6.3,d=R()*11;r(x+26+Math.cos(a)*d-3,b-42+Math.sin(a)*d*.8-3,6,5,i%3?'#5a8a5a':'#3f6a48')}for(let i=0;i<6;i++)r(x+18+R()*16,b-50+R()*14,3,3,'#d8432c');r(x+7,b-30,10,22,'#5a4038');r(x+7,b-30,3,22,'#7a5a4c');r(x+9,b-38,9,9,'#5a4038');r(x+16,b-35,5,4,'#5a4038');r(x+9,b-40,3,3,'#5a4038');r(x+15,b-27,9,3,'#5a4038');return 44},
  metro(ctx,r,x,b){const im=text('METRO','#ffffff');r(x+26,b-46,3,46,O);for(let y=-13;y<=13;y++){const h=(13-Math.abs(y))*2.3;r(x+27.5-h,b-58+y,h*2,1,'#d8322c')}for(let y=-9;y<=9;y++){const h=(9-Math.abs(y))*2.3;r(x+27.5-h,b-58+y,h*2,1,'#fff8ea')}r(x+27-im.width/2-2,b-64,im.width+4,13,'#1f64a8');ctx.drawImage(im,I(x+27-im.width/2),b-66);r(x+4,b-14,48,2,O);for(let q=4;q<52;q+=5)r(x+q,b-14,1,14,O);return 58},
  churreria(ctx,r,x,b){const w=62;r(x,b-34,w,34,O);r(x+1,b-33,w-2,32,'#fff8ea');for(let q=1;q<w-1;q+=8)r(x+q,b-33,4,32,'#f0a8a0');r(x+5,b-28,w-10,14,'#5a2f34');r(x+6,b-27,w-12,12,'#ffd88a');for(let i=0;i<6;i++){r(x+9+i*7,b-24,2,8,'#c8843a');r(x+12+i*7,b-24,2,8,'#e0a050')}r(x+3,b-14,w-6,3,O);r(x-3,b-47,w+6,14,O);r(x-2,b-46,w+4,12,'#e8583a');const im=text('CHURROS','#fff8ea');ctx.drawImage(im,I(x+w/2-im.width/2),b-48);steam.push({x:x+16,up:48},{x:x+44,up:48});return w+4},
  horreo(ctx,r,x,b){const w=66;for(const q of[6,30,54]){r(x+q,b-16,6,16,'#a89a8a');r(x+q,b-16,2,16,'#cfc4b4');r(x+q-3,b-19,12,3,'#cfc4b4')}r(x,b-23,w,4,'#a89a8a');r(x+2,b-40,w-4,17,'#9a5a3a');for(let q=3;q<w-4;q+=3)r(x+q,b-40,1,17,'#5a3228');for(const q of[2,31,60])r(x+q,b-40,4,17,'#cfc4b4');for(let y=0;y<9;y++)r(x-3+y*.6,b-41-y,w+6-y*1.2,1,y%3?'#c86440':'#8a3c28');r(x+1,b-56,3,7,'#cfc4b4');r(x-1,b-54,7,2,'#cfc4b4');spire(r,x+w-3,b-49,5,8,'#cfc4b4','#fff','#8a7868');return w+4},
  mojon(ctx,r,x,b){r(x,b-24,16,24,O);r(x+1,b-23,14,22,'#c8bcac');r(x+3,b-21,10,8,'#1f64a8');for(const a of[-3,-1,1,3])line(r,x+8,b-15,x+8+a,b-20,'#f6bd3a');r(x+4,b-10,8,2,'#f6bd3a');r(x+9,b-12,2,6,'#f6bd3a');return 24},
  cruceiro(ctx,r,x,b){r(x,b-5,20,5,'#b0a090');r(x+3,b-9,14,4,'#c8bcac');r(x+8,b-52,4,43,'#b0a090');r(x+8,b-52,1,43,'#dcd0c0');r(x+5,b-55,10,4,'#c8bcac');r(x+8,b-72,4,17,'#c8bcac');r(x+3,b-67,14,4,'#c8bcac');return 26},
  hostal(ctx,r,x,b){const w=178;r(x,b-58,w,58,'#d0b88c');for(let y=0;y<58;y+=7)r(x,b-58+y,w,1,'#b89c74');r(x,b-60,w,3,'#f8e4b8');for(let q=8;q<w-12;q+=20){if(q>66&&q<104)continue;win(r,x+q,b-48,10,12,pick(WARM),'#7a5a4c');win(r,x+q,b-24,10,12,R()<.6?pick(WARM):0,'#7a5a4c')}r(x+4,b-30,w-8,2,O);for(let q=4;q<w-4;q+=3)r(x+q,b-34,1,5,O);r(x+70,b-72,38,72,'#e0c898');r(x+69,b-73,40,2,'#f8e4b8');for(const q of[73,101])for(let y=66;y>4;y-=8)r(x+q,b-y,4,6,'#b08c5c');arch(r,x+80,b-30,18,30,'#6a3f30');arch(r,x+84,b-26,10,26,'#ffcf74');win(r,x+84,b-58,10,14,pick(WARM),'#7a5a4c');spire(r,x+72,b-73,5,12,'#e0c898','#f8e4b8','#a08058');spire(r,x+106,b-73,5,12,'#e0c898','#f8e4b8','#a08058');return w}
};
function town(){
  seed=31;const L=I(END+W+260);
  front=make(L,FH,(ctx,r)=>{
    const b=FH;let x=0,k=0,n=0;const gap=w=>{x+=w};
    const C=(name,w=52,fl=1,o={},st)=>{w=wide(name,w);const row=ROW[k];casa(ctx,r,I(x),w,b,fl,st||row[n++%row.length],name,o);x+=w+1};
    const P=(id,a=4)=>{x+=PIECE[id](ctx,r,I(x),b)+a};
    const open=(to,name,km,...bits)=>{const s=I(x),w=I(to*LEG)-46-s;campo(ctx,r,s,w,b,k);let q=s+16;q+=sign(ctx,r,q,b,name,km)+18;for(const f of bits)q+=f(ctx,r,I(q),b,name)+16;x=I(to*LEG)-46};
    // 1 Cádiz
    x=60;P('caleta');C('FREIDURÍA',60,1,{band:'#1f64a8',awn:'#1f64a8'});C('',46,2);palm(r,x+8,b,58);gap(24);C('ULTRAMARINOS',60,1,{band:'#2f8a5a'});C('BAR MANOLO',50,2,{neon:'TAPAS'});C('',40,1);farola(r,x+8,b);gap(18);C('ESTANCO',50,1,{band:'#7a2a2c',ink:'#ffd24a'});palm(r,x+6,b,48);gap(26);open(1,'SEVILLA','120 km',(c,r,x,b)=>venta(c,r,x,b,'VENTA PACO'));
    // 2 Sevilla
    k=1;n=0;x=I(LEG)-20;P('espana');tree(r,x+16,b,40,'#4f8b4e','#86bc5e','#38683f','#ff9a2e');gap(34);C('AZULEJOS',52,1,{band:'#1f64a8'});C('',44,2);C('FERRETERÍA',56,1,{band:'#b8431a'});tree(r,x+16,b,38,'#4f8b4e','#86bc5e','#38683f','#ff9a2e');ctx.drawImage(SP.horse,I(x+28),b-41);gap(110);C('CASA TRIANA',56,1,{band:'#7a2a2c',neon:'BAR'});C('ABANICOS',52,2,{band:'#d83a7a'});farola(r,x+8,b);gap(18);open(2,'GRANADA','250 km',(c,r,x,b)=>gasolinera(c,r,x,b));
    // 3 Granada
    k=2;n=0;x=I(2*LEG)-14;campo(ctx,r,I(x),124,b,2);wall(r,I(x),b,124);cypress(r,x+20,b,46);cypress(r,x+112,b,56);gap(124);C('TETERÍA',50,1,{band:'#6a2a6a',awn:'#6a2a6a',ink:'#ffd24a'});C('',44,2);cypress(r,x+7,b,58);gap(14);P('leones');C('CERÁMICA',54,1,{band:'#2f7a94'});C('GUITARRAS',54,1,{band:'#8a4a24'});cypress(r,x+7,b,60);cypress(r,x+20,b,44);gap(30);C('TAPAS GRATIS',54,2,{band:'#b8431a',neon:'BAR'});farola(r,x+8,b);gap(18);open(3,'VALENCIA','480 km',(c,r,x,b)=>venta(c,r,x,b,'MESÓN'));
    // 4 Valencia
    k=3;n=0;x=I(3*LEG)-26;P('paella',6);P('barraca',10);P('mercado');C('HORCHATERÍA',56,1,{band:'#fff8ea',ink:'#b8431a',awn:'#e0932a'});C('',46,2);tree(r,x+16,b,38,'#4f8b4e','#86bc5e','#38683f','#ff9a2e');gap(34);C('PETARDOS',52,1,{band:'#d8322c',ink:'#ffe27a'});C('FARMACIA',56,2,{band:'#2f8a5a',cross:1});farola(r,x+8,b);gap(18);open(4,'BARCELONA','350 km',(c,r,x,b)=>gasolinera(c,r,x,b));
    // 5 Barcelona
    k=4;n=0;x=I(4*LEG)-20;P('batllo',1);C('',48,2);farola(r,x+8,b);gap(18);P('boqueria',8);C('XARCUTERIA',56,1,{band:'#7a2a2c'});P('drac',8);C('FARMÀCIA',56,2,{band:'#2f8a5a',cross:1});C('LLIBRERIA',54,1,{band:'#1f64a8'});tree(r,x+16,b,46);gap(34);C('VERMUTERIA',56,2,{band:'#b8431a',neon:'CINE'});open(5,'BILBAO','610 km',(c,r,x,b)=>venta(c,r,x,b,'MASÍA'));
    // 6 Bilbao
    k=5;n=0;x=I(5*LEG)-24;P('puppy',6);r(I(x),b-20,96,20,'#2f7a94');for(let i=0;i<14;i++)r(x+R()*84,b-19+R()*12,10,1,pick(['#8fd0dc','#ffc98a','#4f9ab0']));r(I(x),b-6,96,6,'#c8b49c');for(let q=0;q<96;q+=12)r(x+q,b-14,1,9,O);r(I(x),b-15,96,1,O);farola(r,x+60,b);gap(98);C('PINTXOS',52,1,{band:'#2f8a5a',neon:'BAR'});C('',50,2);C('BACALAO',52,1,{band:'#1f64a8'});gap(12);P('vizcaya',12);C('BOINAS',50,1,{band:'#2a2a3c'});C('',46,2);C('SIDRERÍA',54,1,{band:'#7a5a1c'});tree(r,x+16,b,44);gap(34);open(6,'MADRID','400 km',(c,r,x,b)=>gasolinera(c,r,x,b));
    // 7 Madrid
    k=6;n=0;x=I(6*LEG)-28;P('metropolis',1);P('tio',4);P('metro',4);P('churreria',6);P('alcala',6);C('LOTERÍA',50,1,{band:'#f6bd3a',ink:'#7a1a1a',awn:'#d8322c'});P('oso',6);C('BOCADILLOS',56,2,{band:'#b8431a',neon:'HOTEL'});farola(r,x+8,b);gap(16);open(7,'SANTIAGO','600 km',(c,r,x,b)=>PIECE.horreo(c,r,x,b),(c,r,x,b)=>PIECE.mojon(c,r,x,b));
    // 8 Santiago: the end of the road
    k=7;n=0;x=I(7*LEG)-34;r(x,b-3,L-x,3,'#c8b48c');P('cruceiro',14);gap(12);for(let q=I(7*LEG)+24;q<7*LEG+70;q+=30)r(q,b-10,22,3,'#cfc4b4'),r(q+2,b-7,3,7,'#a89a8a'),r(q+17,b-7,3,7,'#a89a8a');gap(74);P('hostal',4);farola(r,x+8,b);gap(18);C('TARTAS',50,1,{band:'#7a2a2c'});C('PULPERÍA',54,1,{band:'#6a2a6a'});C('',50,1);C('CONCHAS',52,1,{band:'#1f64a8'});while(x<L)C('',54,1);
  });
  flaps.forEach(f=>f.up=FH-f.y);flaps.sort((a,b)=>a.x-b.x);
  const LM=[];SKYLINE.forEach((v,k)=>{let x=I(k*LEG*MID)+4+SHIFT[k];const end=k<7?I((k+1)*LEG*MID)+SHIFT[k+1]:1e9;for(const n of v){if(x+TW[n]>end+6)continue;LM.push({n,w:TW[n],x});x+=TW[n]+4+I(R()*4)}});towers=LM;
  mid=make(I(END*MID+W+20),190,(x,r)=>{
    // low roofs and trees join one landmark to the next
    for(let a=-4;a<END*MID+W+20;){const w=16+R()*22|0,h=8+R()*10|0;r(a,190-h,w,h,'#8a4a4c');r(a,190-h,w,2,'#d8845a');for(let q=a+3;q<a+w-3;q+=5)if(R()<.6)r(q,190-h+4,2,3,pick(WARM));a+=w+(R()*5|0)}
    for(const t of LM)TOWER[t.n](r,t.x,190)});
  // the same skyline with only its lights on, laid over the dusk so windows and floodlit stone stay bright
  midLit=make(mid.width,mid.height,x=>{const d=mid.getContext('2d').getImageData(0,0,mid.width,mid.height),p=d.data;for(let i=0;i<p.length;i+=4)if(!(p[i+3]&&Math.max(p[i],p[i+1],p[i+2])>222&&(Math.min(p[i],p[i+1],p[i+2])<190||p[i]>240)))p[i+3]=0;
    const t=make(mid.width,mid.height,q=>q.putImageData(d,0,0));x.globalAlpha=.8;x.drawImage(t,0,0)});
  far=make(I(END*FAR+W+20),150,(x,r,c)=>{const n=c.width,at=k=>k*LEG*FAR;for(let a=0;a<n;a++){const h=46+Math.sin(a/70)*14+Math.sin(a/23)*6+Math.sin(a/9)*2;r(a,150-h,1,h,'#a84a5c');r(a,150-h,1,2,'#dc7864')}
    prof(r,[[0,118],[at(.7),118]],150,'#c86a5c','#ffd08a',1); // the sea off Cádiz
    // Sierra Nevada, white above the Alhambra
    {const p=at(2)+30,Q=[[-90,112],[-60,88],[-40,74],[-22,58],[-12,62],[4,40],[16,48],[30,34],[42,46],[60,44],[78,62],[100,72],[130,96],[160,116]];for(let i=1;i<Q.length;i++)for(let k=Q[i-1][0];k<Q[i][0];k++){const u=(k-Q[i-1][0])/(Q[i][0]-Q[i-1][0]),y=Q[i-1][1]+(Q[i][1]-Q[i-1][1])*u,s=Math.max(0,86-y)*.62+Math.sin(k*1.3)*4;r(p+k,y,1,150-y,'#8a4a74');if(s>0){r(p+k,y,1,s,'#fff0e4');if((k+100)%9<3)r(p+k,y+s*.3,1,s*.7,'#d8a8b4')}}}
    // the saw teeth of Montserrat
    {const p=at(4)+90;for(let k=0;k<110;k++){const h=66+Math.sin(k/110*3.14)*26+Math.abs(Math.sin(k*.42))*9;r(p+k,150-h,1,h,'#93456a');r(p+k,150-h,1,3,'#e89078')}}
    // green ridges of the north
    for(const s of[5,5.7,7,7.8])for(let k=-70;k<90;k++){const h=78*Math.cos(k/100)+Math.sin(k/9)*3;r(at(s)+60+k,150-h,1,h,'#6a5a70');r(at(s)+60+k,150-h,1,2,'#a8987c')}
    for(let a=0;a<n;a+=9+R()*9){if(a<at(.7))continue;const h=10+R()*14;r(a,150-h,8,h,'#8c4460');for(let y=150-h+3;y<148;y+=5)if(R()<.4)r(a+2+(R()*2|0)*3,y,1,2,'#ffc878')}});
  skies=[[[0,'#4b1d4a'],[.25,'#a83a54'],[.5,'#e8683e'],[.75,'#ffa84e'],[1,'#ffe298']],[[0,'#33184c'],[.35,'#6e2c60'],[.65,'#c0505c'],[1,'#ff9a58']],[[0,'#1f1740'],[.4,'#40235c'],[.75,'#7c3464'],[1,'#d06050']],[[0,'#4a4a8a'],[.3,'#b06a94'],[.6,'#ffa878'],[1,'#fff0b8']]].map((s,i)=>make(W,G,(x,r)=>{dither(x,W,0,G,s);
    if(i===0||i===3){const sx=I(W*(i?.62:.74)),sy=G-(i?96:112);for(let y=-22;y<=22;y++){const q=Math.sqrt(500-y*y)|0;if(y<4||y%5)r(sx-q,sy+y,q*2,1,y<-6?'#fff6d0':'#ffe58a')}}else{for(let j=0;j<46;j++)r(R()*W,R()*G*.6,1,1,j%4?'#ffd8a8':'#fff');if(i===2){const m=I(W*.78);for(let y=-11;y<=11;y++){const q=Math.sqrt(125-y*y)|0;r(m-q,34+y,q*2,1,'#fff0c0')}r(m-5,30,4,3,'#ffd890');r(m+2,36,3,3,'#ffd890')}}
    for(let j=0;j<8;j++){const a=R()*W,b=G*.1+R()*G*.4,l=18+R()*40;r(a,b,l,2,i===3?'#ffd0b0':i===0?'#ff9d6e':'#8a3a68');r(a+6,b-2,l*.6,2,i===3?'#fff0d0':i===0?'#ffbf8c':'#a84a70')}}));
  crowd=[];for(let i=0;i<78;i++){const x=R()*(END+W),t=x>5.8*LEG&&R()<.5?4:pick([0,1,2,3,5,6]);crowd.push({x,v:t?(R()<.5?-1:1)*(4+R()*8):0,t,q:R()*9})}
}

/* ---------- state ---------- */
let home=true,at=0,vel=0,move=null,rock=0,rockV=0,shake=0,nod=0,panic=false,sadT=0,joyT=0,blink=2,last=0,ready=false,wipe=0,turn=0,flip=0,plate='',plateIm=null,nextPlate='',hop=0,hopV=0,marks=[],onMove=()=>{},onPass=()=>{};
const parts=[];
function size(){
  S=innerWidth<700||innerHeight<520?2:innerWidth>1500?4:3;W=Math.ceil(innerWidth/S);H=Math.ceil(innerHeight/S);G=H-(W<260?44:42);cv.width=W;cv.height=H;cv.style.width=W*S+'px';cv.style.height=H*S+'px';g.imageSmoothingEnabled=false;
  signs=[];strips=[];flaps=[];steam=[];for(const k in frames)delete frames[k];for(const k in hats)delete hats[k];sprites();seiscientos();people();town();setPlate(plate||'¡VÁMONOS!',true);ready=true;
}
function setPlate(s,now){if(now){plate=s;plateIm=text(s,'#3b1a34');flip=0}else{nextPlate=s;flip=1}}
/* The ride: pull away, ease past each stop sign, brake at the last. Each stretch slows near its sign, so nobody knows which one is theirs. */
const TIER=[[100,1],[300,3],[600,8],[850,9],[1000,10]];
function path(from,to,signs){
  const legs=signs?TIER.map(t=>from+t[0]).filter(m=>m<to-1).concat(to):[to],out=[];let a=from;
  legs.forEach((b,i)=>{const s0=i?.72:1,s1=i<legs.length-1?.72:1,t=[0];for(let k=1;k<=40;k++){const u=(k-.5)/40;t.push(t[k-1]+1-((1-u)*s0+u*s1)*Math.cos(u*6.283))}out.push({a,b,t:t.map(v=>v/t[40]),ms:signs?620+(b-a)*1.7+(i===legs.length-1?260:0):0});a=b});return out;
}
function go(to,ms,opt={}){return new Promise(done=>{if(calm){at=to;onMove(at);return done()}
  const p=path(at,to,!opt.express);if(opt.express)p[0].ms=ms;marks=opt.express?[]:TIER.map(([d,n])=>({m:at+d,n,on:0}));move={p,i:0,t:opt.express?0:-420,done,stop:Math.floor(at/1000)};rockV-=3})}
const COL=['#ffd24a','#ff5a5e','#fff3dc','#ff9a3d','#4fe0c0','#ff8fc7'];
let side=0;const tx=()=>I((W*.5-CW/2)*(1-side)+W*.06*side),hx=()=>tx()+88,hy=()=>G-86;
const add=(n,f)=>{if(!calm)for(let i=0;i<n;i++)parts.push(f(i))};
const spark=(x,y,p,c=COL)=>i=>{const a=rnd(0,6.28),s=rnd(p*.3,p);return{k:'s',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,r:i%4?2:3,l:rnd(.5,1.4),a:0,c:c[i%c.length],gr:60}};
const word=(t,c,up=1)=>()=>({k:'t',x:hx(),y:hy()-30,vx:0,vy:-9,l:1.9,a:0,im:text(t,c,'#3a0f26',up)});
const ring=c=>i=>({k:'r',x:hx(),y:hy(),r:12,l:.7+i*.15,a:-i*.12,c});
function firework(d){setTimeout(()=>{const x=rnd(W*.1,W*.9),y=rnd(H*.08,H*.5),c=[pick(COL),'#fff3dc'];add(54,i=>{const a=i/54*6.283,s=(i%3+2)*24;return{k:'s',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,r:2,l:rnd(.9,1.7),a:0,c:c[i%2],gr:26}})},d)}

function flap(f,x,y,T){const k=Math.sin(T*3+f.q)>0?1:0;g.fillStyle=f.c;if(f.k===0){g.fillRect(x-1,y,7,3);g.fillRect(x+k,y+3,5,5)}else if(f.k===1){g.fillRect(x,y,2,8+k);g.fillRect(x+3,y,2,8);g.fillRect(x,y,5,2)}else g.fillRect(x,y,5,6+k)}
function hang(s,x,y,T){const b=(T*3+s.q)%23,on=!s.bad||!(b<.5||b>1&&b<1.3||b>2&&b<2.2);if(on)g.drawImage(s.halo,x-10,y-10);g.fillStyle='#3a1a2c';g.fillRect(x-7,y+3,s.w+7,1);g.fillRect(x-7,y+s.h-4,s.w+7,1);g.drawImage(on?s.on:s.off,x,y)}
const put=(im,x,y,f)=>{x=I(x);y=I(y);if(x>W||x+im.width<0)return;if(f){g.save();g.translate(x+im.width,y);g.scale(-1,1);g.drawImage(im,0,0);g.restore()}else g.drawImage(im,x,y)};
const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(I(x),I(y),I(w),I(h))};
const loop=(v,span)=>((v%span)+span)%span;
function frame(now){
  requestAnimationFrame(frame);if(!ready)return;
  const dt=Math.min(.05,(now-last)/1000||0);last=now;const T=calm?3:now/1000,old=at;
  if(home&&!calm){at+=dt*46;if(at>6900)at=0,wipe=1}
  if(move){move.t+=dt*1000;if(move.t>0){const q=move.p[move.i],k=clamp(move.t/q.ms,0,1),u=k*40,j=Math.min(39,u|0);at=q.a+(q.b-q.a)*(q.t[j]+(q.t[j+1]-q.t[j])*(u-j));onMove(at);
      const s=Math.floor(at/1000+.0001);if(s>move.stop){move.stop=s;arrive(s)}
      if(k===1){const m=marks.find(m=>Math.abs(m.m-q.b)<2);if(m&&!m.on){m.on=1;onPass(m.n,move.i===move.p.length-1)}
        if(++move.i>=move.p.length){const d=move.done;move=null;rockV+=7;add(26,i=>({k:'s',x:tx()+(i%2?22:98),y:G+1,vx:rnd(20,130),vy:rnd(-60,-5),r:i%3?1:2,l:rnd(.2,.6),a:0,c:i%2?'#ffd24a':'#fff3dc',gr:200}));setTimeout(()=>{marks=[]},900);d()}else move.t=0}}}
  const v=(at-old)/Math.max(dt,.001);const acc=v-vel;vel+=(v-vel)*Math.min(1,dt*10);const fast=clamp(vel/900,0,1);turn+=(at-old)*A/6;
  rockV+=(-rock*120-rockV*8-clamp(acc,-500,500)*.02)*dt;rock+=rockV*dt;hopV+=700*dt;hop+=hopV*dt;if(hop>0){hop=0;hopV=hopV>60?-hopV*.4:0}
  if(vel>250&&hop===0&&Math.random()<dt*7)hopV=-rnd(45,90);
  shake=Math.max(0,shake-dt*9);nod=Math.max(0,nod-dt);sadT=Math.max(0,sadT-dt);joyT=Math.max(0,joyT-dt);wipe=Math.max(0,wipe-dt*2.2);
  if(flip>0){flip-=dt*3.2;if(flip<=.5&&nextPlate){plate=nextPlate;plateIm=text(plate,'#3b1a34');nextPlate=''}}
  $('fill').style.width=$('pin').style.left=clamp(at/70,0,100)+'%';
  const want=home&&W>=300?1:0;side=calm||last<900?want:side+(want-side)*Math.min(1,dt*5);const cam=at*A,X0=-cam+tx()+CW,off=x=>x+X0; // the car's nose stands at the distance shown
  g.setTransform(1,0,0,1,shake?I(rnd(-shake,shake)):0,shake?I(rnd(-shake,shake)):0);
  // sky, from sunset through a neon night to sunrise
  const z=clamp(at<2500?at/2500*1.6:at<5600?1.6+(at-2500)/3100*.4:2+(at-5600)/1300,0,3),si=Math.min(2,z|0);g.drawImage(skies[si],0,0);if(z>si){g.globalAlpha=Math.min(1,z-si);g.drawImage(skies[si+1],0,0);g.globalAlpha=1}
  const p=loop(T*15,W+240)-100;put(SP.plane,p,G*.16+p*.08);
  g.drawImage(far,-I(cam*FAR),G-190);box(0,G-41,W,10,'#8c4460');
  g.drawImage(mid,-I(cam*MID),G-218);
  for(const t of towers){const x=t.x-I(cam*MID),y=G-28;if(x>W+20||x<-140)continue; // sails and blades turn
    if(t.n==='molinos')for(const[q,h]of[[24,40],[60,51],[94,42]])for(let k=0;k<4;k++){const a=T*.7+q+k*1.571,c=Math.cos(a),s=Math.sin(a);for(let i=2;i<19;i++){box(x+q+c*i,y-h+s*i,1,1,'#5a3a3c');if(i>5)for(let j=1;j<4;j++)box(x+q+c*i-s*j,y-h+s*i+c*j,1,1,i%4?'#fff3dc':'#c8a890')}}
    if(t.n==='aeros')for(const[q,h]of[[19,64],[51,80],[83,64]])for(let k=0;k<3;k++){const a=T*1.1+q+k*2.094;for(let i=0;i<20;i++)box(x+q+Math.cos(a)*i,y-h+Math.sin(a)*i,i<8?2:1,i<8?2:1,'#fffaf0')}}
  // swifts over the rooftops
  for(let i=0;i<4;i++){const a=T*(.22+i*.04)+i*1.9,x=I(W*(.2+i*.2)+Math.cos(a)*34-cam*.05%W*.1),y=I(H*.1+i*9+Math.sin(a)*9+26),f=Math.sin(T*2.2+i*2)>.75?2:0;box(x-5,y-f,4,1,'#3a1230');box(x-1,y,3,2,'#3a1230');box(x+2,y-f,4,1,'#3a1230');box(x-6,y+1-f,2,1,'#3a1230');box(x+5,y+1-f,2,1,'#3a1230')}
  const night=clamp(1-Math.abs(z-1.9)/1.1,0,1);if(night){g.globalAlpha=.3*night;box(-9,0,W+18,G,'#2a1040');g.globalAlpha=night;g.drawImage(midLit,-I(cam*MID),G-218);g.globalAlpha=1}
  const base=G-19,sx0=Math.max(0,I(-X0)),dx=Math.max(0,I(X0));g.drawImage(front,sx0,0,W,FH,dx,base-FH,W,FH);if(dx>0){box(-9,base-26,dx+9,26,'#2f9ab4');for(let i=0;i<12;i++)box(loop(i*37+T*3,dx+12)-12,base-24+i*1.1,11,1,i%2?'#a8e4e4':'#ffd8a0');box(-9,base-9,dx+9,9,'#f0cc8c');box(-9,base-9,dx+9,1,'#fff0c4');put(SP.sail,dx-90+Math.sin(T*.4)*4,base-58)}
  if(night){g.globalAlpha=.15*night;box(-9,base-FH,W+18,FH,'#2a1040');g.globalAlpha=1}
  for(const f of flaps){const x=off(f.x);if(x>-10&&x<W+10)flap(f,I(x),base-f.up,T)}
  for(const s of strips){const x=off(s.x);if(x<-190||x>W+30)continue;const y=base-s.up;
    if(s.lamp){if(night>.1){g.globalAlpha=.16*night;box(x-13,y-13,26,26,'#ffe27a');box(x-8,y-8,16,16,'#ffe27a');g.globalAlpha=1}}
    else if(s.cross){const c=Math.floor(T*2+s.q)%4,k=c?'#3aff8a':'#1f7a4a';box(x-1,y-2,14,14,O);box(x+4,y-1,4,12,k);box(x,y+3,12,4,k)}
    else if(s.jet)for(let i=0;i<14;i++){const k=(T*.9+i/14)%1,d=i%2?1:-1;box(x+d*k*16,y-Math.sin(k*3.14)*13+k*10,2,2,i%3?'#bfeef4':'#fff')}
    else if(s.gondola){const q=x+(Math.sin(T*.22)*.5+.5)*s.w;for(const a of[2,12,28,38])box(q+a,y,1,72,'#e89a88');box(q-2,y+70,44,14,O);box(q-1,y+71,42,12,'#fff8ea');box(q-1,y+79,42,2,'#d8322c');for(let i=0;i<5;i++)box(q+2+i*8,y+73,5,4,'#6fb6cf')}
    else if(s.tio){const f=Math.floor(T*1.4)%6,on=f!==5,c=on?'#ff5a4e':'#6a3440',im=text('TÍO LOLO',on?'#ffe27a':'#7a5a4c');box(x,y,92,34,'#2a1230');box(x+1,y+1,90,1,c);box(x+1,y+32,90,1,c);box(x+1,y+1,1,32,c);box(x+90,y+1,1,32,c);g.drawImage(im,I(x+30),y+3);g.drawImage(text('ACEITUNAS',on&&f%2?'#ffffff':'#c86a5a'),I(x+27),y+15);
      box(x+10,y+13,11,15,'#6ab04a');box(x+12,y+15,3,5,'#a8dc7a');box(x+13,y+18,5,5,'#e8443a');box(x+7,y+9,17,3,c);box(x+11,y+3,9,7,c);box(x+6,y+18+(f%2),4,2,'#6ab04a');box(x+21,y+16-(f%2)*2,4,2,'#6ab04a')}} // an olive in a hat; the firm does not exist
  for(const s of steam){const x=off(s.x);if(x<-10||x>W+10)continue;for(let i=0;i<5;i++){const k=(T*.5+i*.2)%1;g.globalAlpha=(1-k)*.7;box(x+Math.sin(k*7+i)*3,base-s.up-k*30,2+k*3,2,'#fff3dc')}g.globalAlpha=1}
  for(const s of signs){const x=off(s.x);if(x>-50&&x<W+20)hang(s,I(x),base+s.y,T)}
  // pavement and road
  box(-9,base,W+18,7,'#c98a78');box(-9,base,W+18,1,'#ffd0a8');for(let a=-loop(cam,14);a<W;a+=14)box(a,base+1,1,6,'#a86a64');box(-9,base+7,W+18,2,'#7a4450');box(-9,base+9,W+18,H,'#5a3448');box(-9,base+9,W+18,1,'#8a5260');
  for(let a=-loop(cam,46);a<W;a+=46)box(a,G+22,22,2,'#e8c88a');
  for(let i=0;i<8;i++){const x=off(i*LEG)+150;if(x<-80||x>W+10)continue;for(let q=0;q<6;q++)box(x+q*9,G-9,5,H,'#efe4d4')}
  for(const c of crowd){c.x+=c.v*dt;const x=off(c.x);if(x<-24||x>W+4)continue;const near=joyT&&Math.abs(x-W/2)<90;put(folk[c.t][Math.floor(T*4+c.q)%2],x,base-21-(near?Math.abs(Math.sin(T*9+c.q))*6:0),c.v<0)}
  for(let i=0;i<8;i++){const x=off(i*LEG)+12;if(x<-90||x>W+90)continue;const im=text(STOPS[i][0].toUpperCase(),'#3b1a34'),w=im.width+10; // the town sign, as you drive in
    box(x-w/2+5,base-28,2,32,'#8a8a94');box(x+w/2-7,base-28,2,32,'#8a8a94');box(x-w/2,base-46,w,20,O);box(x-w/2+1,base-45,w-2,18,'#d8322c');box(x-w/2+3,base-43,w-6,14,'#fff8ea');g.drawImage(im,I(x-im.width/2),base-45);
    if(SEASON&&SP[SEASON]){const s=SP[SEASON];put(s,x+w/2+12,base-s.height+3);if(SEASON==='fallas')for(let j=0;j<16;j++){const k=(T*.8+j/16)%1;box(x+w/2+16+j*3.4+Math.sin(T*5+j)*2,base-k*34,3,4,k<.3?'#fff0a0':k<.65?'#ffb02e':'#e8443a')}}}
  // other traffic keeps to the far lane
  put(SP.taxi,W+40-loop(T*30+cam*1.15+60,W+520),G-21,true);put(SP.vespa,loop(T*34-cam*.75,W+620)-60,G-27);put(SP.coach,W+100-loop(T*17+cam*1.06+300,W+1300),G-35,true);
  put(Math.floor(cam/LEG)%2?SP.van:SP.lorry,loop(T*26-cam*.6+240,W+900)-90,G-(Math.floor(cam/LEG)%2?30:35));
  // one post for each prize, to drive past
  for(const m of marks){const x=off(m.m*A);if(x<-20||x>W+20)continue;const y=G-152;if(m.on){g.globalAlpha=.25;box(x-19,y-8,38,38,'#ffe27a');g.globalAlpha=1}box(x-1,y+22,3,G-y-18,O);box(x,y+22,1,G-y-20,m.on?'#ffd24a':'#8a6a74');const im=balls[m.n+(m.on?'':'x')]||(balls[m.n+(m.on?'':'x')]=ball(m.n,!m.on));g.drawImage(im,I(x-11),y)}
  // the time of year, strung across the street
  if(SEASON)for(let a=-loop(cam,150)+20;a<W+20;a+=150){box(a,G-131,2,127,'#4a2438');box(a-2,G-133,6,3,'#4a2438');for(let i=0;i<150;i+=3)box(a+i,G-128+Math.sin(i/150*3.1416)*11,3,1,O);
    for(let i=9,n=0;i<148;i+=SEASON==='verano'?27:SEASON==='navidad'?9:10,n++){const x=a+i,y=G-127+Math.sin(i/150*3.1416)*11;
      if(SEASON==='navidad')box(x,y,3,4,['#ff5a5e','#ffd24a','#5affb0','#7fd0ff'][(n+Math.floor(T*2))%4]);
      else if(SEASON==='verano'){const c=['#e8583a','#f6bd3a','#2fa88a','#1f8ac8'][n%4],s=Math.sin(T*1.6+i);box(x-3+s,y,7,2,O);for(let j=0;j<9;j++)box(x-6+s+Math.abs(4-j)*.6,y+2+j,13-Math.abs(4-j)*1.2,1,j%3===2?'#fff3dc':c);box(x-2+s,y+11,5,2,O)}
      else{const c=SEASON==='fallas'?['#d8322c','#f6bd3a','#d8322c','#1f64a8']:['#e85a9a','#f6bd3a','#2fa88a','#8a4ac0'];for(let j=0;j<7;j++)box(x+j*.6,y+j,8-j*1.2,1,c[n%4])}}}
  if(SEASON==='carnaval')for(let i=0;i<46;i++)box(loop(i*83-cam*.5+Math.sin(T+i)*8,W+20)-10,loop(i*47+T*(26+i%5*6),H),2,i%2?2:1,COL[i%6]);
  if(SEASON==='navidad')for(let i=0;i<30;i++)box(loop(i*83-cam*.5+Math.sin(T*.7+i)*10,W+20)-10,loop(i*47+T*(12+i%4*4),G),i%3?1:2,i%3?1:2,'#fff8ee');

  /* the 600 */
  const cx=tx(),jig=fast?I(Math.sin(turn*1.1)*fast*1.4):calm?0:Math.sin(T*22)>.9?1:0,y=G-60+jig,tilt=clamp(rock*.012,-.07,.07);
  g.save();g.translate(cx+CW/2,G);g.rotate(I(tilt/.012)*.012);g.translate(-cx-CW/2,-G);
  g.fillStyle='#00000038';g.fillRect(cx+4,G+2,CW-8,5);
  if(!calm&&vel>30&&Math.random()<dt*(6+fast*16))parts.push({k:'p',x:cx+1,y:G-8,vx:rnd(-16,-4),vy:rnd(-13,-4),l:rnd(.5,1),a:0,r:rnd(2,4)});
  blink-=dt;if(blink<0)blink=rnd(1.6,4.6);const k=calm?0:Math.floor(T*(4+fast*12))%4,dx2=nod?Math.sin(nod*26)*4:0;
  const im=croqueta(sadT?'sad':joyT||fast>.55?'wow':'glad',blink<.13||joyT>2.4&&k%2,k);
  g.save();g.translate(I(cx+88+dx2-rock*.45+(panic?Math.sin(T*38):0)),I(y-16+hop+(calm?0:Math.sin(T*2.2)*1)));g.rotate(I(clamp(-fast*.16-rock*.03,-.4,.4)/.08)*.08);const st=1+clamp(hop*-.006,0,.12);g.scale(1/st,st);g.drawImage(im,-25,-23);{const h=hatOf(hat);h&&g.drawImage(h,-25,-39)}g.restore();
  g.drawImage(car,cx,y-46);wheel(cx+15,G-16,turn);wheel(cx+103,G-16,turn);
  // the board with the answer on it
  if(plateIm){const q=flip>0?Math.abs(flip-.5)*2:1,iw=plateIm.width,w=92,X=cx+23,Y=y+21,slide=iw>w?I(loop(T*22,iw+30)):0;g.save();g.beginPath();g.rect(X,Y+2+(1-q)*7,w,15*q);g.clip();if(iw<=w)g.drawImage(plateIm,I(X+(w-iw)/2),Y);else{g.drawImage(plateIm,X+2-slide,Y);g.drawImage(plateIm,X+2-slide+iw+30,Y)}g.restore()}
  if(night>.2){g.globalAlpha=.16*night;for(let i=0;i<5;i++)box(cx+136,G-28+i*2-i,14+i*13,10+i*2,'#ffe27a');g.globalAlpha=1}
  g.restore();
  // things that whip past in front
  const dn=I((1-clamp(fast*2.2,0,1))*230);if(dn<230)for(let a=-loop(cam*1.55,420);a<W+30;a+=420){box(a+200,G-150+dn,3,190,'#3a1a2c');box(a+184,G-150+dn,20,3,'#3a1a2c');box(a+180,G-148+dn,9,3,'#ffe9b0')}
  if(fast>.3){g.globalAlpha=(fast-.3)*.7;for(let i=0;i<14;i++){const yy=loop(i*37,G-20),l=20+fast*60;box(W-loop(T*900+i*131,W+260)+100,yy,l,1,i%3?'#ffe9c0':'#fff')}g.globalAlpha=1}
  for(let i=parts.length;i--;){const p=parts[i];p.a+=dt;if(p.a>=p.l){parts.splice(i,1);continue}if(p.a<0)continue;const k=1-p.a/p.l;
    if(p.k==='s'){p.vx*=1-1.6*dt;p.vy=p.vy*(1-1.6*dt)+p.gr*dt;p.x+=(p.vx-vel*.25)*dt;p.y+=p.vy*dt;const s=k<.35?1:p.r;box(p.x,p.y,s,s,p.c)}
    else if(p.k==='p'){p.x+=(p.vx-vel*.2)*dt;p.y+=p.vy*dt;const s=p.r+(1-k)*5;g.globalAlpha=k*.55;box(p.x-s/2,p.y-s/2,s,s,'#e8dcd8');g.globalAlpha=1}
    else if(p.k==='r'){const q=p.r+(1-k*k)*Math.min(120,W*.4),n=I(q*1.6);for(let j=0;j<n;j++)if(k>.4||j%2)box(p.x+Math.cos(j/n*6.283)*q,p.y+Math.sin(j/n*6.283)*q,2,2,p.c)}
    else{p.y+=p.vy*dt;if(k>.2||(p.a*14|0)%2){const o=p.a<.12?-6:0;g.drawImage(p.im,I(p.x-p.im.width/2),Math.max(22,I(p.y-p.im.height/2+o)))}}}
  if(wipe>0){g.fillStyle='#3a1230';for(let a=0;a<W;a+=12)for(let b=0;b<H;b+=12){const s=clamp(wipe*2.4-(a/W+b/H)*.7,0,1)*12;if(s>0)g.fillRect(I(a+6-s/2),I(b+6-s/2),Math.ceil(s),Math.ceil(s))}}
}
function arrive(s){const z=$('zone');z.innerHTML=`<b>${STOPS[s][0]}</b>${STOPS[s][1]}`;z.classList.remove('on');void z.offsetWidth;z.classList.add('on')}
$('gauge').innerHTML='<i id="fill"></i>'+STOPS.map((s,k)=>`<u style="left:${k/7*100}%"><span>${s[0]}</span></u>`).join('')+'<b id="pin"></b>';
/* ---------- the souvenir ticket: route, prizes and distance, but never the answers ---------- */
const balls={};
function ticket({title,date,km,rank,sigs}){
  const w=250,h=150,small=make(w,h,(x,r)=>{
    r(0,0,w,h,'#4b1d4a');r(6,6,w-12,h-12,O);r(8,8,w-16,h-16,'#fff8ea');
    for(let y=12;y<h-12;y+=8){r(5,y,5,4,'#4b1d4a');r(w-10,y,5,4,'#4b1d4a')}
    r(14,12,w-28,25,'#1f64a8');r(16,14,w-32,1,'#ffffff');r(16,34,w-32,1,'#ffffff');r(16,14,1,21,'#ffffff');r(w-17,14,1,21,'#ffffff');x.drawImage(text('SEISCIENTOS','#ffffff'),21,15);
    const d=text(date,'#ffd24a');x.drawImage(d,w-21-d.width,15);
    x.drawImage(text(title,'#1b568f'),18,38);const m=text(km+' km','#b8431a',0,2);x.drawImage(m,17,50);x.drawImage(text(rank,'#3b1a34'),18,84);
    for(let i=0;i<7;i++)x.drawImage(ball(sigs[i]??0),18+i*25,103);
    const k=croqueta('glad',0,0),q=hatOf(hat);x.drawImage(k,w-68,56);q&&x.drawImage(q,w-68,40);
    r(18,134,w-36,3,'#e6cd9e');const p=clamp(km/700,0,1);r(18,134,(w-36)*p,3,'#e0662a');for(let i=0;i<8;i++)r(18+i*(w-39)/7,132,3,7,'#3b1a34');r(16+(w-39)*p,130,7,11,'#b8431a')});
  const c=make(w*4,h*4),x=c.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(small,0,0,w*4,h*4);return c;
}
let rs;addEventListener('resize',()=>{clearTimeout(rs);rs=setTimeout(size,140)});size();
document.fonts?.load('12px GamePixel','ñA').then(size,()=>{});requestAnimationFrame(frame);

return{
  speed:()=>vel,at:()=>at,district:()=>clamp(Math.floor(at/1000),0,7),ticket,ball,stop:()=>STOPS[clamp(Math.floor(at/1000),0,7)][0],
  wear(h){hat=h},
  portrait(h){return make(54,64,x=>{x.drawImage(croqueta('glad',0,0),0,18);const q=hatOf(h);q&&x.drawImage(q,0,2)})},
  onMove(f){onMove=f},onPass(f){onPass=f},calm,go,
  mode(isHome){if(home!==isHome&&!calm)wipe=1;home=isHome},
  reset(d=0){if(Math.abs(d-at)>60&&!calm)wipe=1;move=null;marks=[];at=d;vel=0;onMove(d);$('zone').classList.remove('on')},
  board(s){setPlate(s)},
  hopOn(){if(calm)return;hop=-150;hopV=0;setTimeout(()=>{shake=2;rockV+=6;add(12,spark(hx(),G-62,60,['#fff3dc','#ffd24a']))},640)},
  type(){if(!calm)hopV-=26},
  nope(){nod=.55;add(1,word('?','#ffd24a',2))},
  panic(v){panic=v;$('alarm').classList.toggle('on',v)},
  sad(){sadT=2.8;rockV-=4;add(1,word('0 km','#fff3dc',2))},
  score(n,m){const c=['#c9fff0','#7fd0ff','#ff9a3d','#ff5a5e','#ffd24a'][n];add(1,word('+'+m+' km',n>3?'#ffe27a':'#ffffff',2));add([14,24,44,70,120][n],spark(hx(),hy(),[90,120,160,210,280][n]));add(1+(n>1)+(n>2),ring(c));shake=[0,0,2,3,5][n];joyT=n>3?4:n>1?1.6:.7;hopV-=[90,120,170,210,260][n];if(n>2)for(let i=0;i<(n>3?11:3);i++)firework(i*300)}
};
})();
