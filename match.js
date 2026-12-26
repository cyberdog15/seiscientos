// Understands what a player meant to type: exact spellings, missing words, plurals, typos and Spanish letters that sound alike. Answers may be in Spanish or English.
const Match=(()=>{
const han=/\p{Script=Han}/u;
const flat=s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’.`]/g,'').replace(/&/g,' and ').replace(/[^\p{L}\p{N}+*]+/gu,' ').trim();
const tight=s=>s.replace(/ /g,'');
// words that can be left out or added: "la Giralda", "Museo del Prado", "Prado"
const FILLER=/\b(el|la|los|las|lo|un|una|unos|unas|de|del|al|a|en|y|e|o|con|por|para|the|calle|avenida|avda|plaza|paseo|barrio|playa|cala|isla|islas|sierra|pico|monte|rio|lago|parque|nacional|natural|museo|catedral|castillo|palacio|monasterio|iglesia|puente|torre|estacion|aeropuerto|mercado|estadio|universidad|colegio|instituto|hospital|fiesta|fiestas|feria|festival|dia|queso|vino|sopa|salsa|bar|restaurante|tienda|supermercado|equipo|club|pelicula|serie|programa|concurso|cancion|grupo|juego|of|an|in|on|and|with|street|avenue|square|beach|island|islands|mountain|river|lake|park|national|museum|cathedral|castle|palace|monastery|church|bridge|tower|station|airport|market|stadium|university|school|festival|day|cheese|wine|soup|sauce|restaurant|shop|supermarket|team|film|movie|series|show|song|band|game)\b/g;
const bare=s=>tight(flat(s).replace(FILLER,' '));
// one key for singular and plural: tomate and tomates, jamon and jamones, luz and luces, berry and berries
const one=s=>{if(s.length>4)s=s.replace(/s$/,'');if(s.length>3)s=s.replace(/e$/,'');return s.replace(/z$/,'c').replace(/y$/,'i')};
// Spanish spelling slips that sound the same: b/v, ll/y, silent h, c/z/s, g/j, qu/k, x/s
function sound(s){
  return s.replace(/ch|tx/g,'0').replace(/ph/g,'f').replace(/tz/g,'s').replace(/ck/g,'k').replace(/h/g,'').replace(/ll/g,'y').replace(/y/g,'i').replace(/v/g,'b').replace(/w/g,'gu').replace(/qu(?=[ei])/g,'k').replace(/c(?=[ei])/g,'s').replace(/[cq]/g,'k').replace(/g(?=[ei])/g,'j').replace(/gu(?=[ei])/g,'g').replace(/[zx]/g,'s').replace(/n(?=[bp])/g,'m').replace(/(.)\1+/g,'$1');
}
function lev(a,b,m){ // edit distance with swapped neighbours, abandoned once it passes m
  const n=b.length;if(Math.abs(a.length-n)>m)return 99;
  let p2,p=Array.from({length:n+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const c=[i];let lo=i;for(let j=1;j<=n;j++){let v=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,p2[j-2]+1);c[j]=v;if(v<lo)lo=v}if(lo>m)return 99;p2=p;p=c}
  return p[n];
}
function prep(p){
  if(p.list)return p;
  p.list=[];p.exact=new Map();p.same=new Map();p.short=new Map();p.keys=[];
  const put=(m,k,e)=>{if(!k)return;const s=m.get(k);if(!s)m.set(k,[e]);else if(!s.includes(e))s.push(e)};
  p.a.forEach((s,t)=>s&&s.split(';').forEach(x=>{
    const all=x.split('|'),note=all.find(v=>v[0]==='~'),k=all.filter(v=>v[0]!=='~'),e={name:k[0],zh:k.find(v=>han.test(v))||'',alt:k.slice(1).filter(v=>!han.test(v)&&v.length>2),t,note:note?note.slice(1):''};
    p.list.push(e);
    for(const v of k){
      const f=flat(v),d=tight(f);put(p.exact,d,e);if(!p.n)put(p.same,one(d),e);
      if(p.n)continue;
      put(p.short,bare(v),e);
      if(!han.test(v))p.keys.push({d,s:sound(d),e,l:d.length});
    }
  }));
  return p;
}
// Typos allowed by length: none in short words, one from 5 letters, two from 10
const slack=n=>n<5?0:n<10?1:2;
/* {hit}: accepted. {hit,guess:true}: one slip-fixed reading, for the player to confirm. {close:true}: near several answers, so the player must spell it */
function find(p,text){
  prep(p);const f=flat(text),a=tight(f);if(!a)return{};
  const direct=p.exact.get(a)||(p.n?null:p.same.get(one(a)));
  if(direct)return{hit:direct[0]};
  if(p.n)return{};
  const b=bare(text),sh=b.length>3&&(p.short.get(b)||(b===a?null:p.exact.get(b)));
  if(sh)return sh.length===1?{hit:sh[0]}:{close:true}; // "Prado" for Museo del Prado, but not when it fits several
  if(a.length<5)return{};
  const m=slack(a.length),sa=sound(a),by=new Map(),put=(e,d)=>{if(d<(by.get(e)??9))by.set(e,d)};
  for(const k of p.keys){
    put(k.e,lev(a,k.d,Math.min(m,slack(k.l))+1));
    if(sa.length>3&&sa===k.s&&Math.abs(a.length-k.l)<4)put(k.e,1); // sounds the same, spelt another way
  }
  let best=9;for(const d of by.values())if(d<best)best=d;
  if(best>m+1)return{};
  const top=[...by].filter(x=>x[1]===best);
  if(top.length>1)return{close:true};
  return best<=m?{hit:top[0][0],guess:true}:{close:true};
}
return{prep,find};
})();
