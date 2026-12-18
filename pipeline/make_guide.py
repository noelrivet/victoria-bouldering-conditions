import re,json,os
from PIL import Image
h=open('g.html').read()
sp=json.load(open('/mnt/project-files/heatmap/pipeline/spots.json'))
want=sorted({s['doc'].split('heading=h.')[1] for s in sp if s.get('doc')})
anchors=[(m.start(),m.group(1)) for m in re.finditer(r'@@([a-z0-9]+)@@',h)]
# start of the <p> containing each anchor
def pstart(i):
  p=h.rfind('<p',0,i)
  q=h.rfind('<p',0,p)
  if q>=0 and re.fullmatch(r'<p><img[^>]*/>\s*</p>\s*',h[q:p],re.S): return q
  return p
toc=set(re.findall(r'href="#([^"]+)"',h))
starts=sorted((pstart(i),a) for i,a in anchors)
out='/mnt/project-files/heatmap/guide';os.makedirs(out+'/img',exist_ok=True)
done={};tot=0
for k,(st,a) in enumerate(starts):
  if a not in want: continue
  en=next((s for s,b in starts[k+1:] if s>st and b in toc),len(h))
  # stop at end-of-doc stuff
  frag=re.sub(r'@@[a-z0-9]+@@','',h[st:en])
  frag=re.sub(r'<span\s+id="[^"]*"\s+class="anchor"></span>','',frag)
  def img(m):
    global tot
    src=m.group(1);b=os.path.splitext(os.path.basename(src))[0]
    dst=f'{out}/img/{b}.webp'
    if not os.path.exists(dst):
      im=Image.open(src);im=im.convert('RGB');im.thumbnail((1100,1400));im.save(dst,'WEBP',quality=68)
    tot+=1
    return f'<img src="guide/img/{b}.webp" loading="lazy" alt="">'
  frag=re.sub(r'<img src="([^"]+)"[^>]*/>',img,frag,flags=re.S)
  frag=re.sub(r'<a\s+href="#[^"]*">(.*?)</a>',r'\1',frag,flags=re.S)
  frag=re.sub(r'\s*style="[^"]*"','',frag)
  open(f'{out}/{a}.html','w').write(frag);done[a]=len(frag)
print(len(done),'of',len(want),[w for w in want if w not in done]);print(done)
