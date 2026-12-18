"""Refresh the climbing conditions map data. Stdlib only.
Usage: python3 -I refresh.py   (writes ../index.html and summary.json next to this file)"""
import json,urllib.request,urllib.parse,ssl,os,math,datetime as dt,collections,concurrent.futures as cf,time,sys
HERE=os.path.dirname(os.path.abspath(__file__));OUT=os.path.dirname(HERE)
ca=os.path.expanduser('~/.ccr/ca-bundle.crt');ctx=ssl.create_default_context(cafile=ca) if os.path.exists(ca) else ssl.create_default_context()
def get(u,hdr=None,tries=3):
    for i in range(tries):
        try:return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=hdr or {}),timeout=90,context=ctx))
        except Exception as e:
            err=e;time.sleep(2)
    raise err
L=lambda f:json.load(open(os.path.join(HERE,f)))
spots=L('spots.json');bm=L('basemap.json');selev=L('station_elev.json')
now=dt.datetime.now(dt.timezone.utc).replace(minute=0,second=0,microsecond=0)
# 1. observations, last 96 h
def obs(h):
    t=(now-dt.timedelta(hours=h)).strftime('%Y-%m-%dT%H:00:00Z')
    q=urllib.parse.urlencode({'f':'json','bbox':'-124.45,48.25,-123.2,48.75','datetime':t,'limit':300})
    try:d=get('https://api.weather.gc.ca/collections/swob-realtime/items?'+q)
    except Exception:return []
    return [dict(t=t,stn=f['properties'].get('stn_nam-value'),lat=f['geometry']['coordinates'][1],lon=f['geometry']['coordinates'][0],minute='minute' in f['properties']['id'],T=f['properties'].get('air_temp'),RH=f['properties'].get('rel_hum'),P=f['properties'].get('pcpn_amt_pst1hr',f['properties'].get('rnfl_amt_pst1hr'))) for f in d['features']]
rows=[]
with cf.ThreadPoolExecutor(8) as ex:
    for r in ex.map(obs,range(0,97)):rows+=r
st=collections.defaultdict(dict);loc={}
for r in rows:
    if not r['stn']:continue
    h=st[r['stn']].setdefault(r['t'],{})
    for f in 'T','RH','P':
        v=r[f]
        if v is None or (f=='P' and v<0):continue
        if f not in h or not r['minute']:h[f]=v
    loc[r['stn']]=(r['lat'],r['lon'])
# drop stations with no recent data (stale)
lasthour=max(t for s in st.values() for t in s)
for s in list(st):
    if max(st[s])<(now-dt.timedelta(hours=6)).strftime('%Y-%m-%dT%H:00:00Z') or not any('T' in v for v in st[s].values()):del st[s]
hours=sorted({t for s in st.values() for t in s if t<=lasthour})[-96:]
def dist(a,b):return math.hypot((a[0]-b[0])*111,(a[1]-b[1])*111*math.cos(math.radians(48.5)))
def idw(lat,lon,t,f,elev=False):
    num=den=0
    for s,v in st.items():
        x=v.get(t,{}).get(f)
        if x is None:continue
        w=1/max(dist((lat,lon),loc[s]),1)**2
        num+=w*(selev.get(s.title(),20) if elev else x);den+=w
    return num/den if den else None
def fill(a):
    out=list(a)
    for i,v in enumerate(out):
        if v is None:out[i]=out[i-1] if i else next((x for x in out if x is not None),0)
    return out
# 2. forecast (MET Norway), next ~60 h
def fc(sp):
    u=f"https://api.met.no/weatherapi/locationforecast/2.0/compact?lat={sp['lat']:.4f}&lon={sp['lon']:.4f}&altitude={max(0,int(sp['el']))}"
    d=get(u,{'User-Agent':'climbing-conditions-map/1.0 github.com'})
    inst={};rain={}
    for ts in d['properties']['timeseries']:
        t=dt.datetime.fromisoformat(ts['time'].replace('Z','+00:00'));det=ts['data']['instant']['details']
        inst[t]=(det.get('air_temperature'),det.get('relative_humidity'))
        if 'next_1_hours' in ts['data']:rain[t]=ts['data']['next_1_hours']['details'].get('precipitation_amount',0)
        elif 'next_6_hours' in ts['data']:
            a=ts['data']['next_6_hours']['details'].get('precipitation_amount',0)/6
            for k in range(6):rain.setdefault(t+dt.timedelta(hours=k),a)
    ks=sorted(inst);out={}
    t=ks[0]
    while t<=ks[-1]:
        if t in inst:T,RH=inst[t]
        else:
            lo=max(k for k in ks if k<t);hi=min(k for k in ks if k>t);f=(t-lo)/(hi-lo)
            T=inst[lo][0]+(inst[hi][0]-inst[lo][0])*f;RH=inst[lo][1]+(inst[hi][1]-inst[lo][1])*f
        out[t.strftime('%Y-%m-%dT%H:00:00Z')]=(T,RH,rain.get(t,0))
        t+=dt.timedelta(hours=1)
    return out
with cf.ThreadPoolExecutor(4) as ex:fcs=list(ex.map(fc,spots))
# forecast through the end of the 4th day after today (Pacific time)
try:
    from zoneinfo import ZoneInfo;tz=ZoneInfo('America/Vancouver')
except Exception:tz=dt.timezone(dt.timedelta(hours=-8))
loc_today=now.astimezone(tz).date()
limit=dt.datetime.combine(loc_today+dt.timedelta(days=5),dt.time(0),tz).astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:00:00Z')
fh=sorted(t for t in fcs[0] if hours[-1]<t<limit)
fh=[t for t in fh if all(t in f for f in fcs)]
# 3. tides (DFO predictions)
tides={}
codes={s['tideSt'][0] for s in spots if s.get('tideSt')}
if codes:
    allst=get('https://api-iwls.dfo-mpo.gc.ca/api/v1/stations')
    ids={s['code']:s['id'] for s in allst if s['code'] in codes}
    frm=hours[0].replace(':00Z',':00.000Z') if False else hours[0];to=fh[-1] if fh else hours[-1]
    for c,i in ids.items():
        q=urllib.parse.urlencode({'time-series-code':'wlp','from':frm,'to':to,'resolution':'SIXTY_MINUTES'})
        try:d=get(f'https://api-iwls.dfo-mpo.gc.ca/api/v1/stations/{i}/data?'+q)
        except Exception:continue
        tides[c]={x['eventDate'][:13]:x['value'] for x in d}
allh=hours+fh
out=[]
for sp,f in zip(spots,fcs):
    lat,lon=sp['lat'],sp['lon']
    T=fill([idw(lat,lon,t,'T') for t in hours]);RH=fill([idw(lat,lon,t,'RH') for t in hours]);P=[idw(lat,lon,t,'P') or 0 for t in hours]
    se=idw(lat,lon,hours[-1],'T',elev=True) or 20
    corr=-0.0065*(sp['el']-se)
    T=[round(x+corr,1) for x in T];RH=[round(min(100,x)) for x in RH];P=[round(x,2) for x in P]
    T+=[round(f[t][0],1) for t in fh];RH+=[round(f[t][1]) for t in fh];P+=[round(f[t][2] or 0,2) for t in fh]
    o=dict(sp);o.update(T=T,RH=RH,P=P,corr=round(corr,1))
    if sp.get('model'):  # no station nearby: use a weather-model estimate for this exact spot for past hours
        try:
            q=urllib.parse.urlencode({'latitude':lat,'longitude':lon,'elevation':sp['el'],'past_days':5,'forecast_days':1,'hourly':'temperature_2m,relative_humidity_2m,precipitation','timezone':'UTC'})
            m=get('https://api.open-meteo.com/v1/forecast?'+q,tries=1)['hourly'];mm={t[:13]:(a,b,c) for t,a,b,c in zip(m['time'],m['temperature_2m'],m['relative_humidity_2m'],m['precipitation'])}
            n=0
            for k,t in enumerate(hours):
                v=mm.get(t[:13])
                if v and None not in v:o['T'][k]=round(v[0],1);o['RH'][k]=round(v[1]);o['P'][k]=round(v[2],2);n+=1
            o['src']='model' if n>=len(hours)//2 else 'stations'
        except Exception:o['src']='stations'
    ts=sp.get('tideSt')
    if ts and ts[0] in tides:
        W=[tides[ts[0]].get(t[:13]) for t in allh];o['W']=[None if v is None else round(v,2) for v in W];o['tSt']=ts[1];o['tMax']=ts[2]
    out.append(o)
stations=[dict(n=s.title(),lat=loc[s][0],lon=loc[s][1]) for s in st]
data=dict(hours=allh,obsEnd=len(hours)-1,spots=out,stations=stations,map=bm,built=now.strftime('%Y-%m-%dT%H:%M:%SZ'))
# 4. scores + best windows (same formula as the page)
tS=lambda t:max(0,min(100,100 if t<=3 else 100-1.5*(t-3) if t<=20 else 74.5-2.5*(t-20) if t<=30 else 49.5-4*(t-30)))
def muSkin(t,h):
    vpd=0.6112*math.exp(17.62*t/(243.12+t))*(1-h/100);ev=vpd/(vpd+0.4);so=max(0,(h-60)/40)**2
    w=(1-0.5*ev)/(1+math.exp(-(t-17)/4))+0.5*so;return 1-0.4*min(1,max(0,(w-0.1)/0.7))
def dewPt(t,h):
    g=math.log(max(1,h)/100)+17.62*t/(243.12+t);return 243.12*g/(17.62-g)
def rockT(T,i):
    r=T[max(0,i-36)]
    for j in range(max(0,i-35),i+1):r+=(T[j]-r)*0.1535
    return r
muRock=lambda m:1-0.5*min(1,max(0,(2-m)/3))
def score(sp,i):
    P=sp['P'];since=0;j=i
    while j>=0 and P[j]<0.2:since+=1;j-=1
    r72=sum(P[max(0,i-71):i+1]);need=min(72,24+4*r72)/sp.get('dm',1);dry=0 if P[i]>=0.2 else min(1,since/need)
    T,RH=sp['T'][i],sp['RH'][i];s=dry*(0.55*tS(T)+45*muSkin(T,RH))*muRock(rockT(sp['T'],i)-dewPt(T,RH))
    if sp.get('tMax') is not None and sp['W'][i] is not None and sp['W'][i]>sp['tMax']:s=0
    return round(s)
wins=[]
for sp in out:
    sc=[score(sp,i) for i in range(len(allh))];i=data['obsEnd']+1
    while i<len(allh):
        if sc[i]>=50:
            j=i
            while j+1<len(allh) and sc[j+1]>=50:j+=1
            wins.append(dict(spot=sp['n'],start=allh[i],end=allh[j],peak=max(sc[i:j+1]),hours=j-i+1));i=j+1
        else:i+=1
wins.sort(key=lambda w:(-w['peak'],-w['hours']))
best_now=max(out,key=lambda sp:score(sp,data['obsEnd']))
summary=dict(built=data['built'],windows=wins[:8],now=dict(spot=best_now['n'],score=score(best_now,data['obsEnd'])),stations=len(stations),forecast_hours=len(fh),tide_stations=list(tides))
json.dump(summary,open(os.path.join(HERE,'summary.json'),'w'),indent=1)
html=open(os.path.join(HERE,'head.html')).read()+'<script type="application/json" id="data">'+json.dumps(data,separators=(',',':')).replace('</','<\\/')+'</script>\n<script>\n'+open(os.path.join(HERE,'app.js')).read()+'</script>\n</body>\n</html>\n'
open(os.path.join(OUT,'index.html'),'w').write(html)
print(json.dumps(summary,indent=1))
