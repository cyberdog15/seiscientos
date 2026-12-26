"""python3 tools/release.py [https://owner.github.io/repo/] : stamps the scripts so browsers never run old ones, sets the link-preview address, lists leftovers"""
import glob,hashlib,re,sys
h=open('index.html',encoding='utf8').read()
h=re.sub(r'src="([\w-]+\.js)(\?v=\w+)?"',lambda m:f'src="{m[1]}?v={hashlib.sha256(open(m[1],"rb").read()).hexdigest()[:8]}"',h)
if len(sys.argv)>1:
    u=sys.argv[1].rstrip('/')+'/'
    h=re.sub(r'(property="og:image" content=")[^"]*',r'\g<1>'+u+'thumb.png',h);h=re.sub(r'(property="og:url" content=")[^"]*',r'\g<1>'+u,h)
open('index.html','w',encoding='utf8').write(h)
bad=re.compile(r"[\u3400-\u9fff]|zh-HK|hargow|HarGow|Hong ?Kong|\bHK\b|\bding\b|Cantonese|\bMTR\b|dumplings? (?!\()|Kennedy|Shau Kei|North Point|Wan Chai|\btrams?\b|288e5|Signals? [\d$']|Signal 10",re.I);n=0
for f in sorted(glob.glob('*.js')+['index.html','manifest.webmanifest']):
    if f=='data.js': continue
    for i,l in enumerate(open(f,encoding='utf8'),1):
        for m in bad.finditer(l):
            n+=1
            if n<60: print(f'{f}:{i}: ...{l[max(0,m.start()-25):m.end()+25].strip()}')
print(n,'leftovers from the Hong Kong version (comments count too: aim for 0)')
