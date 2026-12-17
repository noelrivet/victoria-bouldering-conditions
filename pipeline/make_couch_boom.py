from PIL import Image,ImageDraw,ImageFilter
import random,math
random.seed(7);S=4
src=Image.open('/mnt/user-data/uploads/4f3e9c1a-image.png').convert('RGBA')
W,H=src.size;px=src.load();bg=src.getpixel((2,2))
m=Image.new('L',(W,H));mp=m.load()
for y in range(H):
  for x in range(W):
    r,g,b,_=px[x,y]
    if x>=50 and ((g>r+25 and g>60) or (r>170 and 60<g<160 and b<90)):mp[x,y]=255
m=m.filter(ImageFilter.MaxFilter(3))
for y in range(H):
  for x in range(W):
    r,g,b,a=px[x,y]
    if abs(r-bg[0])+abs(g-bg[1])+abs(b-bg[2])<28:px[x,y]=(0,0,0,0)
cat=src.copy();cat.paste((0,0,0,0),mask=m)
def save(frames,durs,path):
  out=[]
  for fr in frames:
    a=fr.getchannel('A').point(lambda v:255 if v>90 else 0);f2=fr.copy();f2.putalpha(a);out.append(f2)
  out[0].save(path,save_all=True,append_images=out[1:],duration=durs,loop=0,disposal=2)
# ---------- couch scene, 220x96 logical px ----------
CW,CH=220,96;sc=0.8
cs=cat.resize((round(W*sc),round(H*sc)),Image.NEAREST);ox,oy=24,CH-cs.size[1]-2
mouth=(ox+41*sc,oy+46*sc)
def R(d,x0,y0,x1,y1,c):d.rectangle([round(x0),round(y0),max(round(x0),round(x1)-1),max(round(y0),round(y1)-1)],fill=c)
chans=[]
def tvscreen(d,f,x0,y0,x1,y1):
  ch=(f//8)%3
  if ch==0:  # landscape w/ sun
    R(d,x0,y0,x1,y1,(110,170,230));R(d,x0,y0+(y1-y0)*0.6,x1,y1,(80,160,70));d.ellipse([x1-12,y0+3,x1-5,y0+10],fill=(255,220,80))
    bx=x0+((f*2)%(x1-x0));R(d,bx,y0+12,bx+5,y0+14,(250,250,250))
  elif ch==1:  # colour bars
    cols=[(240,240,240),(240,230,60),(60,220,230),(70,210,70),(220,60,200),(220,50,50),(50,60,220)]
    w=(x1-x0)/len(cols)
    for i,c in enumerate(cols):R(d,x0+i*w,y0,x0+(i+1)*w+1,y1,c)
  else:  # cartoon mouse running
    R(d,x0,y0,x1,y1,(250,200,120));mx=x0+4+((f*3)%(x1-x0-10))
    d.ellipse([mx,y1-12,mx+8,y1-5],fill=(120,120,130));d.ellipse([mx+6,y1-14,mx+10,y1-10],fill=(120,120,130))
  if f%5==0:  # flicker line
    R(d,x0,y0+((f*7)%(y1-y0)),x1,y0+((f*7)%(y1-y0))+1,(255,255,255,120))
frames=[];durs=[];crumbs=[]
N=48
for f in range(N):
  im=Image.new('RGBA',(CW,CH),(0,0,0,0));d=ImageDraw.Draw(im)
  # TV on stand
  R(d,148,84,196,94,(110,72,45));R(d,152,94,156,96,(80,50,30));R(d,188,94,192,96,(80,50,30))
  R(d,146,40,198,84,(45,45,50));R(d,150,44,188,80,(20,20,25));tvscreen(d,f,151,45,187,79)
  R(d,190,48,195,52,(160,160,160));R(d,190,56,195,60,(160,160,160));R(d,191,70,194,73,(220,60,60) if f%10<5 else (90,30,30))
  d.line([164,40,156,28],fill=(60,60,60),width=1);d.line([172,40,182,26],fill=(60,60,60),width=1)
  # TV glow
  glow=Image.new('RGBA',(CW,CH),(0,0,0,0));dg=ImageDraw.Draw(glow);dg.polygon([(150,46),(150,80),(105,96),(105,30)],fill=(180,210,255,22+(f%3)*6));im=Image.alpha_composite(glow,im);d=ImageDraw.Draw(im)
  # couch back
  R(d,8,50,112,76,(150,52,48));R(d,8,50,112,53,(175,70,62))
  for x in (42,76):R(d,x,54,x+1,74,(125,40,38))
  # cat (bob while chewing)
  t=f%16;chew=t>=10;bob=1 if chew and t%2 else 0
  im.alpha_composite(cs,(ox,oy+bob));d=ImageDraw.Draw(im)
  # snack bag on seat (right of cat)
  R(d,88,58,101,80,(230,60,50));R(d,88,58,101,61,(250,210,60));R(d,90,64,99,72,(255,235,120));d.polygon([(92,70),(97,70),(94.5,66)],fill=(230,140,40))
  # couch seat + arms (in front)
  R(d,8,76,112,90,(165,60,54));R(d,8,76,112,78,(190,80,70));R(d,2,62,14,92,(140,48,44));R(d,106,62,118,92,(140,48,44))
  R(d,2,62,14,65,(170,64,58));R(d,106,62,118,65,(170,64,58));R(d,6,90,10,96,(70,45,30));R(d,110,90,114,96,(70,45,30))
  # chip travelling bag -> mouth
  if t<10:
    k=t/9;e=k*k*(3-2*k);cx=95+(mouth[0]+3-95)*e;cy=64+(mouth[1]+2-64)*e-10*math.sin(math.pi*e)
    d.polygon([(cx-3,cy+2),(cx+3,cy+2),(cx,cy-3)],fill=(240,160,40),outline=(200,110,20))
  if t==10:
    for i in range(6):crumbs.append([mouth[0]+random.uniform(-2,4),mouth[1]+random.uniform(0,3),random.uniform(-0.6,0.6),random.uniform(0.3,1.2)])
  for c in crumbs:c[0]+=c[2];c[1]+=c[3];c[3]+=0.25;R(d,c[0],c[1],c[0]+1,c[1]+1,(240,170,50))
  crumbs=[c for c in crumbs if c[1]<77]
  if chew:  # crunch marks
    for (a,b,c2,d2) in ((mouth[0]-9,mouth[1]-3,mouth[0]-6,mouth[1]-1),(mouth[0]-9,mouth[1]+3,mouth[0]-6,mouth[1]+2)):
      if t%2==0:d.line([a,b,c2,d2],fill=(255,255,255),width=1)
  frames.append(im.resize((CW*S,CH*S),Image.NEAREST));durs.append(110)
save(frames,durs,'/mnt/project-files/heatmap/catcouch.gif')
# ---------- explosion, 48x48 ----------
EW=48;fr=[];du=[];deb=[[24,26,math.cos(a)*random.uniform(1.5,3.5),math.sin(a)*random.uniform(1.5,3.5)-1.5] for a in [i*0.52 for i in range(12)]]
for f in range(12):
  im=Image.new('RGBA',(EW,EW),(0,0,0,0));d=ImageDraw.Draw(im)
  r=4+f*2.6 if f<7 else 20;fade=max(0,1-(f-6)/6) if f>=6 else 1
  if f<9:
    d.ellipse([24-r,26-r,24+r,26+r],fill=(255,120,20,int(255*fade)))
    r2=r*0.7;d.ellipse([24-r2,26-r2,24+r2,26+r2],fill=(255,200,40,int(255*fade)))
    r3=r*0.35;d.ellipse([24-r3,26-r3,24+r3,26+r3],fill=(255,255,220,int(255*fade)))
  if f>=4:
    for k in range(5):
      sr=6+f*0.8;sx=24+math.cos(k*1.3)*(f-3)*1.6;sy=26-(f-3)*1.8+math.sin(k*1.3)*3
      d.ellipse([sx-sr/2,sy-sr/2,sx+sr/2,sy+sr/2],fill=(70,70,75,int(230*max(0,1-(f-4)/8))))
  for p in deb:
    p[0]+=p[2];p[1]+=p[3];p[3]+=0.35;R(d,p[0],p[1],p[0]+2,p[1]+2,(30,30,30) if f%2 else (230,60,40))
  fr.append(im.resize((EW*S,EW*S),Image.NEAREST));du.append(80)
fr.append(Image.new('RGBA',(EW*S,EW*S),(0,0,0,0)));du.append(2000)
save(fr,du,'/mnt/project-files/heatmap/boom.gif')
# preview sheet
sh=Image.new('RGBA',(CW*S*2,CH*S*2),(200,220,225,255))
for i,k in enumerate([0,6,11,14]):sh.alpha_composite(frames[k],((i%2)*CW*S,(i//2)*CH*S))
sh.resize((CW*S,CH*S)).save('/tmp/gif/couch_prev.png')
bs=Image.new('RGBA',(EW*S*6,EW*S),(200,220,225,255))
for i,k in enumerate([0,2,4,6,8,10]):bs.alpha_composite(fr[k],(i*EW*S,0))
bs.resize((EW*S*3,EW*S//2)).save('/tmp/gif/boom_prev.png')
