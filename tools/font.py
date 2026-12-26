"""Trims the pixel font to the characters the game uses. Run it again after any text change.
python3 -I tools/font.py <folder with the full font's .woff2 files> <project folder>     (pip install fonttools brotli)"""
import glob,os,sys
from fontTools.ttLib import TTFont
from fontTools import subset
src,D=sys.argv[1:3]
txt=''.join(open(f,encoding='utf8').read() for f in glob.glob(D+'/*.js')+[D+'/index.html'])
want={ord(c) for c in txt if ord(c)>126}|set(range(32,127))|{ord(c) for c in 'áéíóúüñçàèòïÁÉÍÓÚÜÑÇÀÈÒÏ¿¡ºª€·«»–—’“”…'}
have={f:set(TTFont(f).getBestCmap())&want for f in glob.glob(src+'/*.woff2')}
f=max(have,key=lambda f:len(have[f]));print('using',os.path.basename(f),'| missing:',''.join(chr(c) for c in sorted(want-have[f])) or 'none')
o=subset.Options();o.flavor='woff2';o.layout_features=['kern'];t=TTFont(f);s=subset.Subsetter(o);s.populate(unicodes=want);s.subset(t);t.flavor='woff2'
for n in t['name'].names:
    if n.nameID in(1,3,4,6,16): n.string='GamePixel'
t.save(D+'/pixel.woff2');print(os.path.getsize(D+'/pixel.woff2'),'bytes')
