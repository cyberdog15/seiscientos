// node tools/test_match.js : every accepted spelling must be found and must land on its own answer; typos must be caught, not waved through
const fs=require('fs');const{P,M}=new Function(fs.readFileSync('data.js','utf8')+fs.readFileSync('match.js','utf8')+';return{P:PROMPTS,M:Match}')();
let n=0,bad=[],other=[];for(const p of P){M.prep(p);for(const e of p.list){const raw=p.a[e.t].split(';').find(x=>x.split('|')[0]===e.name)||'';for(const k of raw.split('|').filter(k=>k&&k[0]!=='~')){n++;const m=M.find(p,k);if(!m.hit||m.guess)bad.push(p.id+': '+k);else if(m.hit!==e)other.push(`${p.id}: ${k} -> ${m.hit.name}`)}}}
console.log(n,'spellings | not found',bad.length,bad.slice(0,15),'| landed on another answer',other.length,other.slice(0,25));
let s=7,c=0,ok=0,ask=0,wrong=0,miss=0,w=[];const R=()=>(s=s*16807%2147483647)/2147483647;
for(const p of P)for(const e of p.list){if(e.name.length<6||R()>.3)continue;const j=1+Math.floor(R()*(e.name.length-2)),k=R(),q=k<.33?e.name.slice(0,j)+e.name.slice(j+1):k<.66?e.name.slice(0,j)+e.name[j+1]+e.name[j]+e.name.slice(j+2):e.name.slice(0,j)+'aeiourt'[R()*7|0]+e.name.slice(j+1);const m=M.find(p,q);c++;if(m.hit===e)m.guess?ask++:ok++;else if(m.hit){wrong++;w.push(q+' -> '+m.hit.name)}else miss++}
console.log({typos:c,accepted_outright:ok,asks_to_confirm:ask,other_answer:wrong,not_accepted:miss},w.slice(0,10));
