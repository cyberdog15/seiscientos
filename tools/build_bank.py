"""bank/*.txt -> data.js and facts.js. Run from the project folder: python3 tools/build_bank.py
@id|topic|question|fact about the G answer      then lines  1: 3: 8: 9: G:   answers split by ; and spellings by |
+Name: short fact shown for that answer in this prompt      +*Name: the same, wherever the answer appears"""
import glob,json,re,sys,unicodedata
TOPICS=json.load(open('bank/topics.json',encoding='utf8'))
key=lambda s:re.sub(r'[^\w]','',''.join(c for c in unicodedata.normalize('NFKD',s.lower()) if not unicodedata.combining(c)))
T={'1':0,'3':1,'8':2,'9':3,'G':4};P=[];ids=set();warn=[];FACTS={};wide={};names={}
for f in sorted(glob.glob('bank/*.txt')):
    for b in re.split(r'\n(?=@)','\n'+open(f,encoding='utf8').read()):
        if not b.strip().startswith('@'): continue
        ls=b.strip().split('\n');i,t,q,fact=ls[0][1:].split('|',3)
        assert t in TOPICS,(i,t); assert i not in ids,('duplicate id',i); ids.add(i)
        rows=[[],[],[],[],[]];facts=[]
        for l in ls[1:]:
            if not l.strip() or l[0]=='#': continue
            if l[0]=='+': facts.append(l[1:].split(': ',1));continue
            h,x=l.split(':',1);rows[T[h.strip()]]+=[[v.strip() for v in e.split('|') if v.strip()] for e in x.split(';') if e.strip()]
        assert len(rows[4])==1,(i,'needs exactly one G answer')
        seen={};out=[[] for _ in rows]
        for k in (4,0,1,2,3):                      # best answer first, then common to rare: a repeat merges into the first one
            for e in rows[k]:
                hit=next((seen[key(v)] for v in e if key(v) in seen),None)
                if hit is None: hit=[];out[k].append(hit)
                else: warn.append(f'{i}: "{e[0]}" repeats "{hit[0]}"')
                for v in e:
                    if key(v) not in seen: hit.append(v);seen[key(v)]=hit
        n=sum(map(len,out));names[i]={e[0] for r in out for e in r}
        if n<100: warn.append(f'{i}: only {n} answers')
        for name,x in facts:
            if name[0]=='*': name=name[1:];wide[name]=x.strip()
            else: FACTS[i+'/'+name]=x.strip()
            if name not in names[i]: warn.append(f'{i}: fact for unknown answer "{name}"')
            if len(x)>160: warn.append(f'{i}: fact for "{name}" is {len(x)} letters')
        bare=[e[0] for r in out[:2] for e in r if i+'/'+e[0] not in FACTS and e[0] not in wide]
        P.append(dict(id=i,t=t,q=q.strip(),f=fact.strip(),a=[';'.join('|'.join(e) for e in r) for r in out]))
        print(f'{i:12}{t:8}{n:5}  '+'/'.join(str(len(r)) for r in out)+(f'   no fact yet: {len(bare)}' if bare else ''))
        if '-v' in sys.argv and bare: print('      '+'; '.join(bare))
js='// Built by tools/build_bank.py. Edit the lists in bank/, not this file.\nconst TOPICS='+json.dumps(TOPICS,ensure_ascii=False)+';\nconst PROMPTS=[\n'+',\n'.join(json.dumps(p,ensure_ascii=False) for p in P)+'];\n'
open('data.js','w',encoding='utf8').write(js)
FACTS.update(wide)
open('facts.js','w',encoding='utf8').write('// Built by tools/build_bank.py from the + lines in bank/. A key like "tapa/Croquetas" applies to one prompt, a plain key wherever the answer appears.\nconst FACTS='+json.dumps(FACTS,ensure_ascii=False,indent=0)+';\n')
print(len(P),'prompts,',sum(len(r.split(';')) for p in P for r in p['a'] if r),'answers,',len(FACTS),'facts');print('\n'.join(warn),f'\n{len(warn)} warnings')
