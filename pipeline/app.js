{
const D=JSON.parse(document.getElementById('data').textContent);
const M=D.map,K=M.k,SC=1000/((M.E-M.W)*K),H=M.h;
const px=(lat,lon)=>[(lon-M.W)*K*SC,(M.N-lat)*SC];
const $=i=>document.getElementById(i);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stops=[[0,[58,76,160]],[25,[64,130,190]],[50,[70,175,160]],[75,[196,214,72]],[100,[255,206,58]]];
function col(s){for(let i=1;i<stops.length;i++)if(s<=stops[i][0]){const[a,ca]=stops[i-1],[b,cb]=stops[i],f=(s-a)/(b-a);return ca.map((v,j)=>Math.round(v+(cb[j]-v)*f))}return stops.at(-1)[1]}
const rgb=s=>`rgb(${col(s).join(',')})`;
/* temperature: 100 at 3 °C or colder (colder only gets a ❄ warning); -1.5/°C to 20 °C, -2.5/°C to 30 °C, -4/°C above */
const tS=t=>Math.max(0,Math.min(100,t<=3?100:t<=20?100-1.5*(t-3):t<=30?74.5-2.5*(t-20):49.5-4*(t-30)));
/* humidity: 100 at 40% or less, easing to 80 at 80%, then -6 per % (0 at ~93%) */
const hS=h=>h<=40?100:h<=80?100-0.5*(h-40):Math.max(0,80-6*(h-80));
/* friction: dew point (Magnus) above 20 °C costs 3% per degree, at most 40% */
const dewPt=(t,h)=>{const a=17.62,b=243.12,g=Math.log(Math.max(1,h)/100)+a*t/(b+t);return b*g/(a-g)};
const fric=d=>d<=20?1:Math.max(0.6,1-0.03*(d-20));
function score(sp,i){
  const T=sp.T[i],RH=sp.RH[i],P=sp.P;
  let since=0,j=i;while(j>=0&&P[j]<0.2){since++;j--}
  const rain72=P.slice(Math.max(0,i-71),i+1).reduce((a,b)=>a+b,0);
  const rain24=P.slice(Math.max(0,i-23),i+1).reduce((a,b)=>a+b,0);
  const need=Math.min(72,24+4*rain72)/(sp.dm||1);
  const dry=P[i]>=0.2?0:Math.min(1,since/need);
  const ts=tS(T),hs=hS(RH),dp=dewPt(T,RH),fr=fric(dp),base=(0.55*ts+0.45*hs)*fr,tideHigh=sp.tMax!=null&&sp.W&&sp.W[i]!=null&&sp.W[i]>sp.tMax;
  return{T,RH,ts,hs,dp,fr,cold:T<3,dry,since:j<0?null:since,need,rain24,rain72,left:Math.max(0,Math.ceil(need-since)),raining:P[i]>=0.2,tideHigh,s:tideHigh?0:Math.round(dry*base),base:Math.round(base)};
}
const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const when=i=>fmt.format(new Date(D.hours[i]));
let last=D.obsEnd,end=D.hours.length-1;
let idx=last,sel=(k=>k<0?null:k)(D.spots.findIndex(s=>s.n==='Cyberia'));  /* Cyberia is shown first */
const svg=$('map');svg.setAttribute('viewBox',`0 0 1000 ${H}`);
svg.innerHTML=`<defs><clipPath id="lc"><path d="${M.land}"/></clipPath><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8L8 0" stroke="var(--hatch)" stroke-width="1"/></pattern></defs>
<rect width="1000" height="${H}" fill="url(#hatch)"/><path d="${M.land}" fill="var(--land)"/>
<image id="heat" x="0" y="0" width="1000" height="${H}" preserveAspectRatio="none" clip-path="url(#lc)" opacity=".55"/>
<image href="relief.webp" x="0" y="0" width="1000" height="${H}" preserveAspectRatio="none" clip-path="url(#lc)"/>
<path d="${M.land}" fill="none" stroke="var(--edge)" stroke-width="1.2"/>
${M.water.map(([n,la,lo])=>{const[x,y]=px(la,lo);return`<g class="zs" style="transform:translate(${x}px,${y}px) scale(var(--pz))"><text text-anchor="middle" class="wl">${esc(n)}</text></g>`}).join('')}
${M.places.map(([n,la,lo,b])=>{const[x,y]=px(la,lo);return`<g class="pl zs" style="transform:translate(${x}px,${y}px) scale(var(--pz))"><circle r="3" fill="var(--ink)"/><text x="6" y="-5"${b?' class="big"':''}>${esc(n)}</text></g>`}).join('')}
<g id="st"></g><g id="pts"></g><g id="lb"></g>
`;
$('st').innerHTML=D.stations.map(s=>{const[x,y]=px(s.lat,s.lon);return x>0&&x<1000&&y>0&&y<H?`<circle class="zs" style="transform:translate(${x}px,${y}px) scale(var(--pz))" r="3" fill="var(--mute)"><title>${esc(s.n)} station</title></circle>`:''}).join('');
const vb={x:0,y:0,w:1000,h:H};let moved=false;
function applyVB(){vb.w=Math.min(1000,Math.max(120,vb.w));vb.h=vb.w*H/1000;vb.x=Math.min(1000-vb.w,Math.max(0,vb.x));vb.y=Math.min(H-vb.h,Math.max(0,vb.y));
  svg.setAttribute('viewBox',`${vb.x} ${vb.y} ${vb.w} ${vb.h}`);svg.style.setProperty('--pz',Math.pow(vb.w/1000,matchMedia('(max-width:600px)').matches?0.55:1));
  const pxPerUnit=(svg.getScreenCTM&&svg.getScreenCTM()?.a)||svg.clientWidth/vb.w||1;
  clearTimeout(applyVB.t);applyVB.t=setTimeout(labels,60);}
function toUser(cx,cy){const m=svg.getScreenCTM&&svg.getScreenCTM();if(!m)return{x:vb.x+vb.w/2,y:vb.y+vb.h/2};const p=svg.createSVGPoint();p.x=cx;p.y=cy;return p.matrixTransform(m.inverse())}
function zoomAt(f,cx,cy){const u=toUser(cx,cy),ux=u.x,uy=u.y;const nw=Math.min(1000,Math.max(120,vb.w*f));vb.x=ux-(ux-vb.x)*nw/vb.w;vb.y=uy-(uy-vb.y)*nw/vb.w;vb.w=nw;applyVB()}
svg.addEventListener('wheel',e=>{e.preventDefault();zoomAt(Math.exp(e.deltaY*0.0015),e.clientX,e.clientY)},{passive:false});
const ptrs=new Map();let start=null;
svg.addEventListener('pointerdown',e=>{ptrs.set(e.pointerId,[e.clientX,e.clientY]);moved=false;start={vb:{...vb},p:[e.clientX,e.clientY],d:null};if(ptrs.size===2){const[a,b]=[...ptrs.values()];start.d=Math.hypot(a[0]-b[0],a[1]-b[1]);start.c=[(a[0]+b[0])/2,(a[1]+b[1])/2]}});
svg.addEventListener('pointermove',e=>{if(!ptrs.has(e.pointerId)||!start)return;ptrs.set(e.pointerId,[e.clientX,e.clientY]);const r=svg.getBoundingClientRect();
  if(ptrs.size===2&&start.d){const[a,b]=[...ptrs.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);moved=true;Object.assign(vb,start.vb);zoomAt(start.d/d,start.c[0],start.c[1]);return}
  const dx=e.clientX-start.p[0],dy=e.clientY-start.p[1];if(Math.abs(dx)+Math.abs(dy)>5){moved=true;svg.setPointerCapture(e.pointerId)}
  if(moved){const sc=(svg.getScreenCTM&&svg.getScreenCTM()?.a)||r.width/vb.w;vb.x=start.vb.x-dx/sc;vb.y=start.vb.y-dy/sc;applyVB()}});
const up=e=>{ptrs.delete(e.pointerId);if(!ptrs.size)setTimeout(()=>moved=false,0)};
svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
$('zin').addEventListener('click',()=>{const r=svg.getBoundingClientRect();zoomAt(0.6,r.left+r.width/2,r.top+r.height/2)});
$('zout').addEventListener('click',()=>{const r=svg.getBoundingClientRect();zoomAt(1/0.6,r.left+r.width/2,r.top+r.height/2)});
$('zrs').addEventListener('click',()=>{vb.x=0;vb.y=0;vb.w=1000;applyVB()});
new ResizeObserver(()=>applyVB()).observe(svg);
const cv=document.createElement('canvas'),GW=250,GH=Math.round(H/4);cv.width=GW;cv.height=GH;const cx=cv.getContext('2d');
const pos=D.spots.map(s=>px(s.lat,s.lon));
function heat(sc){
  const img=cx.createImageData(GW,GH),km=1000/((M.E-M.W)*K*111);
  for(let gy=0;gy<GH;gy++)for(let gx=0;gx<GW;gx++){
    const x=(gx+.5)*1000/GW,y=(gy+.5)*H/GH;let n=0,d=0,mn=1e9;
    for(let k=0;k<pos.length;k++){const dx=x-pos[k][0],dy=y-pos[k][1],r=dx*dx+dy*dy+4;mn=Math.min(mn,r);const w=1/(r*r);n+=w*sc[k];d+=w}
    const dist=Math.sqrt(mn)/km,a=Math.max(0,Math.min(1,1-(dist-3)/9)),c=col(n/d),o=(gy*GW+gx)*4;
    img.data[o]=c[0];img.data[o+1]=c[1];img.data[o+2]=c[2];img.data[o+3]=Math.round(a*255);
  }
  cx.putImageData(img,0,0);$('heat').setAttribute('href',cv.toDataURL());
}
function render(){
  const R=D.spots.map((sp,k)=>({sp,k,...score(sp,idx)}));
  heat(R.map(r=>r.s));
  const order=[...R].sort((a,b)=>b.s-a.s||b.base-a.base||a.left-b.left);
  $('pts').innerHTML=[...R].sort((a,b)=>(a.k===sel)-(b.k===sel)||a.s-b.s).map(r=>{const[x,y]=pos[r.k],s=sel===r.k;return`<g class="spot pin" data-k="${r.k}" style="transform:translate(${x}px,${y}px) scale(calc(var(--pz) * ${s?1.25:1}))"><title>${esc(r.sp.n)}: ${r.s}/100</title><path d="M0 0 L-9 -16 A13 13 0 1 1 9 -16Z" fill="${rgb(r.s)}" stroke="#000" stroke-width="${s?3:1.5}"/><text y="-21" text-anchor="middle">${r.s}</text></g>`}).join('');
  lastOrder=order;labels();
  const G=[['Highlands',['Cyberia','Head Cut Off Cliff','Hundred Acre Wood','Body Boulder','Francis King Wall','Lone Boulder','Pike Lake Boulder','Mt Work','Scafe Hill','Millstream Boulders','Feisty Rock']],['Saanich and Peninsula',['Cordova Bay (Timber Lane)','Mt Doug','Utgaard Boulder','Mt Newton','Petropolis','Beach Bum Boulder']],['In town',['Fleming Beach','Government House Bluffs','Gonzales Hill','Saxe Point']],['West Shore',['Mt Wells','Wasteland Boulder','Happy Valley Boulders','Boulder City','Mill Hill','Juan de Fuca Cliff','Devonian Park']],['Sooke and Juan de Fuca',['Sooke Potholes','The Bakery (under development)','Otter Point',"Gordon's Beach",'Muir Creek (Lost World)','Flea Beach','Green Cave','Jordan River (Babylon)','Chin Beach','Sombrio']]];
  const row=r=>`<li data-k="${r.k}" aria-selected="${sel===r.k}" tabindex="0"><span class="sc" style="background:${rgb(r.s)}">${r.s}</span><span><span class="nm">${esc(r.sp.n)}</span><br><span class="ar">${esc(r.sp.a)}</span></span><span class="tag">${r.raining?'raining':r.tideHigh?'tide in':r.dry<1?r.left+' h to dry':r.T.toFixed(0)+'° · '+r.RH+'%'}${r.cold?' ❄':''}</span></li>`;
  const groups=G.map(([g,ns])=>{const rs=ns.map(n=>R.find(r=>r.sp.n===n)).filter(Boolean).sort((a,b)=>b.s-a.s||a.left-b.left);return{g,rs,best:rs[0].s}}).sort((a,b)=>b.best-a.best);
  $('rank').innerHTML=groups.map(({g,rs,best})=>`<li class="gh"><span>${g}</span><span class="gb" style="background:${rgb(best)}">best ${best}</span></li>${rs.map(row).join('')}`).join('');
  filterRank();
  setWhen();
  const b=order[0];
  if(b.s>=85){$('headline').textContent=`Sending Temps: ${b.sp.n} leads at ${b.s}/100`;$('subline').textContent=`${b.T.toFixed(1)} °C and ${b.RH}% humidity there, and the rock is fully dry. Time to try your project.`}
  else if(b.s>=43){$('headline').textContent=`Climb: ${b.sp.n} leads at ${b.s}/100`;$('subline').textContent=`${b.T.toFixed(1)} °C and ${b.RH}% humidity there, and the rock has had time to dry.`}
  else if(b.s>=20){$('headline').textContent=`Marginal: ${b.sp.n} tops out at ${b.s}/100`;$('subline').textContent=`${b.T.toFixed(1)} °C, ${b.RH}% humidity. ${b.dry<1?`Rock needs about ${b.left} more dry hours.`:'Humidity is the main problem.'}`}
  else{const soon=[...R].filter(r=>!r.raining).sort((a,c)=>a.left-c.left)[0];const avg=R.reduce((a,r)=>a+r.RH,0)/R.length;$('headline').textContent=R.some(r=>r.raining)?'Too wet to climb anywhere right now':'Rock is still wet everywhere';
    $('subline').textContent=`It's ${R[0].T.toFixed(0)} °C with about ${Math.round(avg)}% humidity across the region and ${Math.round(Math.max(...R.map(r=>r.rain72)))} mm of rain in the last 3 days. `+(soon?`Closest to dry: ${soon.sp.n}, roughly ${soon.left} dry hours away.`:'Rain was falling in the latest hour at every area.')}
  if(idx===last){let w=null;for(const sp of D.spots){const k=D.spots.indexOf(sp);for(let i=last+1;i<=end;i++){const v=score(sp,i).s;if(v>=50&&(!w||v>w.v))w={k,i,v}}}
    $('subline').textContent+=w?` Next good window: ${D.spots[w.k].n}, ${when(w.i)} (${w.v}/100).`:' No window scores 50 or better in the forecast yet.'}
  if(sel==null)sel=b.k;
  detail(R[sel]);
}
function detail(r){
  const sp=r.sp,bar=(l,v,t)=>`<div class="bar"><span>${l}</span><div class="t"><i style="width:${v}%"></i></div><b>${t}</b></div>`;
  const ser=D.hours.map((_,i)=>score(sp,i).s);
  $('detail').innerHTML=`<div style="display:flex;gap:14px;align-items:center"><span class="sc big" style="background:${rgb(r.s)}">${r.s}<small>/100</small></span><div><h2><span class="cn">${esc(sp.n)}</span>${sp.doc?` <button type="button" class="doclink" title="Show this area's page from the Greater Victoria Bouldering guide">Guide</button>`:''}</h2><span class="ar">${esc(sp.a)} · ${sp.el} m</span></div></div><p class="adj">${Math.abs(sp.corr)>=0.3?`Observed temps adjusted ${sp.corr>0?'+':''}${sp.corr} °C for height · `:''}${sp.acc==='approx'?'Location estimated from the guide\'s directions':'Coordinates from the guide'}</p>
  <div class="bars">${bar('Temperature',r.ts,r.T.toFixed(1)+' °C')}${bar('Humidity',r.hs,r.RH+'%')}${bar('Friction',r.fr*100,r.fr<1?'sticky (dew pt '+r.dp.toFixed(0)+' °C)':'good')}${bar('Dry rock',r.dry*100,r.raining?'raining':r.dry>=1?'dry':r.left+' h left')}</div>
  ${r.cold?`<p class="note cold">❄ Below 3 °C: fine for friction, but cold fingers. Bring layers and a warm-up.</p>`:''}
  <div class="facts">${fact('Last rain',lastRain(sp,idx))}${fact('Rain, last 48 h',sum(sp.P,idx-47,idx).toFixed(1)+' mm')}${fact(idx>last?'Humidity (forecast)':'Humidity now',r.RH+'%')}${fact('Temperature',r.T.toFixed(1)+' °C')}</div>
  <h3 class="h3">Weather: 2 days back to 4 days ahead</h3>
  ${days(sp)}
  ${tideChart(sp)}
  <h3 class="h3">Humidity over the next 6 hours</h3>
  <div class="hum">${nextH(sp,idx)}</div>
  <p class="note">${r.raining?'Rain in this hour, so the score is 0.':r.dry>=1?'Rock has had enough drying time.':`About ${r.left} more dry hours needed (this rock needs ~${Math.round(r.need)} h after ${r.rain72.toFixed(1)} mm in 3 days${sp.dm&&sp.dm!==1?`, drying ×${sp.dm} for its rock`:''}).`}</p>
  <p class="note" style="margin:6px 0 2px">Score over the last 4 days and the next day (right of the dashed line is forecast).</p>
  <svg id="spark" viewBox="0 0 400 70" preserveAspectRatio="none" aria-label="Score over the last four days">${ser.map((v,i)=>`<rect x="${i*400/ser.length}" y="${66-v*0.6}" width="${400/ser.length+.3}" height="${v*0.6+1}" fill="${rgb(v)}"/>`).join('')}<line x1="${(last+1)*400/ser.length}" x2="${(last+1)*400/ser.length}" y1="0" y2="70" stroke="var(--mute)" stroke-dasharray="3 3"/><line x1="${(idx+.5)*400/ser.length}" x2="${(idx+.5)*400/ser.length}" y1="0" y2="70" stroke="var(--acc)" stroke-width="2"/></svg>
  <p>${esc(sp.d)}</p>
  ${sp.c.length?`<p class="note"><b>Top 50 classics here:</b> ${sp.c.map(esc).join(', ')}</p>`:''}
  ${sp.tide?'<p class="warn">Tide-dependent beach spot: check the tide table before going.</p>':''}${sp.river?'<p class="warn">River spot: water level rises after rain.</p>':''}`;if(guideOn)showGuide(sp);
  {const dz=$('detail').querySelector('.days'),dn=dz&&dz.querySelector('.day.on');if(dn)dz.scrollLeft=Math.max(0,dn.offsetLeft-dz.offsetLeft-160)}
  {const hz=$('detail').querySelector('.hours'),nw=hz&&(hz.querySelector('.now')||hz.children[1]);if(nw)hz.scrollLeft=Math.max(0,nw.offsetLeft-hz.offsetLeft-140)}
}
function sum(a,i,j){let t=0;for(let k=Math.max(0,i);k<=j;k++)t+=a[k];return t}
function fact(l,v){return`<div><span>${l}</span><b>${v}</b></div>`}
function lastRain(sp,i){for(let k=i;k>=0;k--)if(sp.P[k]>=0.1){const h=i-k;return h===0?'Raining now':`${h} h ago<small>${when(k)}</small>`}return'Over 4 days ago'}
function nextH(sp,i){let o='';for(let k=i+1;k<=Math.min(end,i+6);k++){const v=sp.RH[k],ok=v<=80;o+=`<div><span>${new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver',hour:'numeric'}).format(new Date(D.hours[k]))}</span><i style="height:${Math.max(4,v)}%;background:${ok?'#c4d648':'#4082be'}"></i><b>${v}%</b>${sp.P[k]>=0.1?`<small>${sp.P[k].toFixed(1)} mm</small>`:'<small>&nbsp;</small>'}</div>`}return o||'<p class="note">No forecast past this point.</p>'}
const dfmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver',year:'numeric',month:'2-digit',day:'2-digit'});
const dkey=i=>dfmt.format(new Date(D.hours[i]));
let nowKey=dkey(D.obsEnd);
let selDay=null;
function days(sp){
  const keys=[...new Set(D.hours.map((_,i)=>dkey(i)))];const ki=keys.indexOf(nowKey);const want=keys.slice(Math.max(0,ki-2),ki+5);
  if(!want.includes(selDay))selDay=nowKey;
  const wd=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver',weekday:'long'}),off=2-Math.min(2,ki);
  const lab=want.map((k,j)=>{const d=j-Math.min(2,ki);return d===-2?'2 days ago':d===-1?'Yesterday':d===0?'Today':d===1?'Tomorrow':wd.format(new Date(D.hours[D.hours.findIndex((_,i)=>dkey(i)===k)]))});lab.unshift(...Array(off).fill(''));
  const idxOf=k=>D.hours.map((_,i)=>i).filter(i=>dkey(i)===k);
  const hf=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver',hour:'numeric'});
  const cards=want.map((k,j)=>{const ix=idxOf(k);const T=ix.map(i=>sp.T[i]),RH=ix.map(i=>sp.RH[i]);
    const rain=ix.reduce((a,i)=>a+sp.P[i],0),best=Math.max(...ix.map(i=>score(sp,i).s)),dry=ix.filter(i=>sp.RH[i]<=80).length;
    const kind=ix.every(i=>i<=last)?'observed':ix.every(i=>i>last)?'forecast':'observed + forecast';
    const nm=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver',weekday:'short',month:'short',day:'numeric'}).format(new Date(D.hours[ix[0]]));
    return`<button type="button" class="day${k===selDay?' on':''}" data-day="${k}" aria-pressed="${k===selDay}"><span class="dl">${lab[j+off]||''}</span><b>${nm}</b><small>${kind}</small>
    <dl><dt>Temp</dt><dd>${Math.min(...T).toFixed(0)}° to ${Math.max(...T).toFixed(0)}°</dd><dt>Humidity</dt><dd>${Math.min(...RH)}–${Math.max(...RH)}%</dd><dt>Rain</dt><dd>${rain.toFixed(1)} mm</dd><dt>Hours ≤80%</dt><dd>${dry} of ${ix.length}</dd><dt>Best score</dt><dd>${best}/100</dd></dl></button>`}).join('');
  const all=want.flatMap(idxOf),i0=all[0],i1=all.at(-1),n=i1-i0+1,W=800,Hh=170,x=i=>(i-i0+.5)*W/n,cw=W/n;
  const sd=idxOf(selDay),s0=sd[0],s1=sd.at(-1);
  const frame=(y)=>{let g=`<rect x="${x(s0)-cw/2}" y="0" width="${(s1-s0+1)*cw}" height="${Hh-20}" fill="var(--acc)" opacity=".08"/>`;
    for(let i=i0+1;i<=i1;i++)if(dkey(i)!==dkey(i-1))g+=`<line x1="${x(i)-cw/2}" x2="${x(i)-cw/2}" y1="0" y2="${Hh-20}" stroke="var(--line)"/>`;
    want.forEach((k,j)=>{const ix=idxOf(k);g+=`<text x="${(x(ix[0])+x(ix.at(-1)))/2}" y="${Hh-4}" font-size="12" text-anchor="middle" fill="var(--mute)">${lab[j+off]||''}</text>`});
    g+=`<line x1="${x(last)}" x2="${x(last)}" y1="0" y2="${Hh-20}" stroke="var(--ink)" stroke-width="1.5"/><text x="${x(last)+4}" y="12" font-size="12" fill="var(--ink)">now</text>`;return g};
  const pl=(f,y)=>sp[f].slice(i0,i1+1).map((v,k)=>`${x(i0+k).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  // humidity chart
  const lo=Math.min(50,...sp.RH.slice(i0,i1+1)),yR=h=>Hh-24-(h-lo)*(Hh-40)/(100-lo);
  let g1=frame();
  for(let i=i0;i<=i1;i++)if(sp.P[i]>0){const hh=Math.min(50,sp.P[i]*15);g1+=`<rect x="${x(i)-cw/2}" y="${Hh-20-hh}" width="${cw}" height="${hh}" fill="#4082be" opacity=".35"/>`}
  g1+=`<line x1="0" x2="${W}" y1="${yR(80)}" y2="${yR(80)}" stroke="#4082be" stroke-dasharray="4 4"/><text x="4" y="${yR(80)-4}" font-size="12" fill="#4082be">80% humidity</text><polyline points="${pl('RH',yR)}" fill="none" stroke="#4082be" stroke-width="2"/>`;
  // temp chart
  const tv=sp.T.slice(i0,i1+1),tl=Math.floor(Math.min(0,...tv)),th=Math.ceil(Math.max(12,...tv)),yT=t=>Hh-24-(t-tl)*(Hh-40)/(th-tl);
  let g2=frame();
  for(let t=Math.ceil(tl/5)*5;t<=th;t+=5)g2+=`<text x="${W-4}" y="${yT(t)-3}" font-size="11" text-anchor="end" fill="var(--mute)">${t}°</text><line x1="0" x2="${W}" y1="${yT(t)}" y2="${yT(t)}" stroke="var(--line)" stroke-width=".5"/>`;
  g2+=`<line x1="0" x2="${W}" y1="${yT(3)}" y2="${yT(3)}" stroke="#d9462b" stroke-dasharray="4 4"/><text x="4" y="${yT(3)-4}" font-size="12" fill="#d9462b">3 °C ideal</text><polyline points="${pl('T',yT)}" fill="none" stroke="#d9462b" stroke-width="2"/>`;
  const hrs=sd.map(i=>{const v=score(sp,i).s,c=col(v),dark=(c[0]*.3+c[1]*.59+c[2]*.11)<140;return`<div class="hc${i===last?' now':''}${i>last?' fc':''}" style="background:${rgb(v)};color:${dark?'#fff':'#111'}"><span>${hf.format(new Date(D.hours[i]))}</span><b class="hs">${v}</b><b>${sp.T[i].toFixed(0)}°</b><b class="${sp.RH[i]<=80?'ok':''}">${sp.RH[i]}%</b><small>${sp.P[i]>=0.1?sp.P[i].toFixed(1):''}</small></div>`}).join('');
  return`<div class="hwrap"><button type="button" data-ds="-1" aria-label="Earlier days">‹</button><div class="days">${cards}</div><button type="button" data-ds="1" aria-label="Later days">›</button></div>
  <h3 class="h3">Humidity</h3><svg class="wx" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Hourly humidity and rain">${g1}</svg>
  <h3 class="h3">Temperature</h3><svg class="wx" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Hourly temperature">${g2}</svg>
  ${sp.model?`<p class="note"><b>${sp.src==='model'?'Past weather here is a weather-model estimate for this exact spot':'Past weather here is blended from stations 18+ km away (model estimate unavailable right now)'}</b>, because no weather station reports near this crag.</p>`:''}
  <p class="note">Shaded bars are rain per hour. Left of "now" is measured, right is forecast. The highlighted band is the day you picked above.</p>
  <h3 class="h3">Hour by hour: ${lab[want.indexOf(selDay)+off]||selDay}</h3>
  <div class="hwrap"><button type="button" data-hs="-1" aria-label="Earlier hours">‹</button><div class="hours"><div class="hl"><span>Time</span><b>Score</b><b>Temp</b><b>Humidity</b><small>Rain mm</small></div>${hrs}</div><button type="button" data-hs="1" aria-label="Later hours">›</button></div>`;
}
let lastOrder=[];
function labels(){const z=1000/vb.w,placed=[],gz=(parseFloat(svg.style.getPropertyValue('--pz'))||vb.w/1000)*z;let lb='';
  for(const r of lastOrder){const[x,y]=pos[r.k];if(x<vb.x||x>vb.x+vb.w||y<vb.y||y>vb.y+vb.h)continue;if(placed.some(([a,b])=>Math.abs(a-x)*z<110*gz&&Math.abs(b-y)*z<18*gz))continue;placed.push([x,y]);lb+=`<g class="zs" style="transform:translate(${x}px,${y}px) scale(var(--pz))"><text class="lbl" x="14" y="-16">${esc(r.sp.n)}</text></g>`}
  $('lb').innerHTML=lb;}
function tideChart(sp){if(!sp.W)return'';const keys=[...new Set(D.hours.map((_,i)=>dkey(i)))],ki=keys.indexOf(nowKey),want=keys.slice(Math.max(0,ki-2),ki+5);
  const ix=D.hours.map((_,i)=>i).filter(i=>want.includes(dkey(i))),i0=ix[0],i1=ix.at(-1),n=i1-i0+1,W=800,Hh=150,x=i=>(i-i0+.5)*W/n;
  const v=sp.W.slice(i0,i1+1).filter(a=>a!=null),mx=Math.max(3.5,...v),y=h=>Hh-20-h*(Hh-36)/mx;
  let g='';if(sp.tMax!=null){g+=`<rect x="0" y="0" width="${W}" height="${y(sp.tMax)}" fill="#4082be" opacity=".1"/><line x1="0" x2="${W}" y1="${y(sp.tMax)}" y2="${y(sp.tMax)}" stroke="#4082be" stroke-dasharray="4 4"/><text x="4" y="${y(sp.tMax)-4}" font-size="12" fill="#4082be">${sp.tMax} m: climbable below this line</text>`}
  for(let i=i0+1;i<=i1;i++)if(dkey(i)!==dkey(i-1))g+=`<line x1="${x(i)}" x2="${x(i)}" y1="0" y2="${Hh-20}" stroke="var(--line)"/>`;
  g+=`<polyline points="${sp.W.slice(i0,i1+1).map((w,k)=>w==null?'':`${x(i0+k).toFixed(1)},${y(w).toFixed(1)}`).join(' ')}" fill="none" stroke="#1d6a8c" stroke-width="2"/><line x1="${x(last)}" x2="${x(last)}" y1="0" y2="${Hh-20}" stroke="var(--ink)" stroke-width="1.5"/><text x="${x(last)+4}" y="12" font-size="12" fill="var(--ink)">now</text>`;
  if(idx>=i0&&idx<=i1&&sp.W[idx]!=null)g+=`<circle cx="${x(idx)}" cy="${y(sp.W[idx])}" r="4" fill="#1d6a8c"/>`;
  const cur=sp.W[idx];
  return`<h3 class="h3">Tide at ${esc(sp.tSt)}: ${cur==null?'n/a':cur.toFixed(1)+' m'}${sp.tMax!=null&&cur!=null?(cur>sp.tMax?' (too high to climb)':' (low enough)'):''}</h3><svg class="wx" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Tide height">${g}</svg>${sp.tMax==null?'<p class="note">The guide gives no tide cut-off here, so the tide is shown but not scored.</p>':''}`}
function pick(e){if(moved)return;const db=e.target.closest('[data-ds]');if(db){const dz=$('detail').querySelector('.days');dz.scrollBy({left:+db.dataset.ds*dz.clientWidth*0.8,behavior:'smooth'});return}const hb=e.target.closest('[data-hs]');if(hb){const hz=$('detail').querySelector('.hours');hz.scrollBy({left:+hb.dataset.hs*hz.clientWidth*0.8,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return}const dy=e.target.closest('[data-day]');if(dy){selDay=dy.dataset.day;render();return}const t=e.target.closest('[data-k]');if(t){sel=+t.dataset.k;render();if(e.currentTarget===$('rank'))$('detail').scrollIntoView({block:'start'})}}
svg.addEventListener('click',pick);$('detail').addEventListener('click',pick);$('rank').addEventListener('click',pick);
$('rank').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(e)}});
const sl=$('t');sl.max=end;sl.value=idx;
sl.addEventListener('input',()=>{idx=+sl.value;render()});
function live(){return location.hostname.endsWith('github.io')}function stale(){return Date.now()-Date.parse(D.hours[last])>75*60e3}
var refreshing=null;const autoRefresh=()=>refreshing||(refreshing=(refreshing=refreshData(t=>{const r=$('rstat');if(r)r.textContent=t}),setWhen(),refreshing).then(()=>{const r=$('rstat');if(r)r.textContent=''}).catch(()=>{const r=$('rstat');if(r)r.textContent='Could not reach a weather service. Showing the last saved reading.'}).finally(()=>{refreshing=null;setWhen()}));
$('now').addEventListener('click',async()=>{const b=$('now');if(live()&&stale()){b.disabled=true;await autoRefresh();b.disabled=false}idx=last;sl.value=idx;render()});
const rc=$('ramp').getContext('2d');for(let i=0;i<200;i++){rc.fillStyle=rgb(i/2);rc.fillRect(i,0,1,12)}
function setFoot(){$('foot').textContent=`Updated ${when(last)} · Observed weather: Environment Canada stations (${D.stations.length}), hourly from ${when(0)} to ${when(last)} Pacific. Forecast to ${when(end)}: MET Norway Locationforecast. Areas: Greater Victoria Bouldering guide. Map: OpenStreetMap coastline, AWS Terrain Tiles relief.`;}
setFoot();
applyVB();render();

// ---- live refresh (works where the page may fetch: e.g. GitHub Pages) ----
const HR=3600e3,iso=t=>new Date(t).toISOString().slice(0,13)+':00:00Z';
async function jget(u){const r=await fetch(u,AbortSignal.timeout?{signal:AbortSignal.timeout(15000)}:{});if(!r.ok)throw new Error(r.status+' '+u.split('?')[0]);return r.json()}
async function pool(items,n,fn,tick){const out=new Array(items.length);let i=0,done=0;await Promise.all(Array.from({length:n},async()=>{while(i<items.length){const k=i++;out[k]=await fn(items[k]);tick&&tick(++done,items.length)}}));return out}
function idwAt(stns,lat,lon,f){let n=0,d=0;for(const s of stns){const v=s[f];if(v==null)continue;const dx=(lat-s.lat)*111,dy=(lon-s.lon)*111*Math.cos(48.5*Math.PI/180),w=1/Math.max(Math.hypot(dx,dy),1)**2;n+=w*v;d+=w}return d?n/d:null}
async function refreshData(stat){
  const lastObs=Date.parse(D.hours[last]),nowH=Math.floor(Date.now()/HR)*HR,want=[];
  // catch up to now however old the saved data is; only the last 96 hours are kept, so never ask for more
  for(let t=Math.max(lastObs+HR,nowH-95*HR);t<=nowH;t+=HR)want.push(t);
  stat('Fetching new observations…');
  const obs=await pool(want,8,async t=>{const q=new URLSearchParams({f:'json',bbox:'-124.45,48.25,-123.2,48.75',datetime:iso(t),limit:300});try{const d=await jget('https://api.weather.gc.ca/collections/swob-realtime/items?'+q);const by={};
      for(const f of d.features){const p=f.properties,n=p['stn_nam-value'];if(!n||/MALAHAT|KELP/.test(n))continue;const m=p.id.includes('minute'),o=by[n]||(by[n]={lat:f.geometry.coordinates[1],lon:f.geometry.coordinates[0]});
        for(const[k,src]of[['T','air_temp'],['RH','rel_hum'],['P',p.pcpn_amt_pst1hr!=null?'pcpn_amt_pst1hr':'rnfl_amt_pst1hr']]){const v=p[src];if(v==null||(k==='P'&&v<0))continue;if(o[k]==null||!m)o[k]=v}}
      return Object.values(by).filter(s=>s.T!=null)}catch(e){return[]}},(a,b)=>stat(`Observations ${a}/${b}`));
  let nObs=obs.length;while(nObs&&!obs[nObs-1].length)nObs--; // drop only hours not reported yet; a gap in the middle carries the previous hour
  if(!nObs&&want.length>6)throw new Error('no observations');
  const obsT=want.slice(0,nObs);
  stat('Fetching forecasts…');
  const tz='America/Vancouver',dk=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'});
  const newLast=obsT.length?obsT.at(-1):lastObs;
  const today=dk.format(new Date(newLast));let lim=newLast;while(true){const k=dk.format(new Date(lim+HR));const days=(Date.parse(k)-Date.parse(today))/864e5;if(days>=5)break;lim+=HR}
  const fcs=await pool(D.spots,6,async sp=>{let d;try{d=await jget(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${sp.lat.toFixed(4)}&lon=${sp.lon.toFixed(4)}&altitude=${Math.max(0,Math.round(sp.el||0))}`);}catch(e){return null}
    const inst=new Map(),rain=new Map();for(const ts of d.properties.timeseries){const t=Date.parse(ts.time),x=ts.data.instant.details;inst.set(t,[x.air_temperature,x.relative_humidity]);
      if(ts.data.next_1_hours)rain.set(t,ts.data.next_1_hours.details.precipitation_amount||0);else if(ts.data.next_6_hours){const a=(ts.data.next_6_hours.details.precipitation_amount||0)/6;for(let k=0;k<6;k++)if(!rain.has(t+k*HR))rain.set(t+k*HR,a)}}
    const ks=[...inst.keys()].sort((a,b)=>a-b),out=new Map();
    for(let t=ks[0];t<=ks.at(-1);t+=HR){let v=inst.get(t);if(!v){const lo=ks.filter(k=>k<t).at(-1),hi=ks.find(k=>k>t),f=(t-lo)/(hi-lo);v=inst.get(lo).map((a,j)=>a+(inst.get(hi)[j]-a)*f)}out.set(t,[v[0],v[1],rain.get(t)||0])}
    return out},(a,b)=>stat(`Forecasts ${a}/${b}`));
  if(fcs.every(m=>!m))throw new Error('no forecasts');
  fcs.forEach((m,k)=>{if(m)return;let bd=1e9,bj=-1;fcs.forEach((o,j)=>{if(!o)return;const d=(D.spots[j].lat-D.spots[k].lat)**2+(D.spots[j].lon-D.spots[k].lon)**2;if(d<bd){bd=d;bj=j}});fcs[k]=fcs[bj]});
  const fT=[];for(let t=newLast+HR;t<=lim;t+=HR)if(fcs.every(m=>m.has(t)))fT.push(t);
  // rebuild series: keep the last 96 observed hours
  const keepObs=D.hours.slice(0,last+1).map(Date.parse).concat(obsT),drop=Math.max(0,keepObs.length-96);
  D.spots.forEach((sp,k)=>{const O=['T','RH','P'].map(f=>sp[f].slice(0,last+1));
    obsT.forEach((t,j)=>{const st=obs[j];let T=idwAt(st,sp.lat,sp.lon,'T'),RH=idwAt(st,sp.lat,sp.lon,'RH'),P=idwAt(st,sp.lat,sp.lon,'P');
      O[0].push(T==null?O[0].at(-1):Math.round((T+(sp.corr||0))*10)/10);O[1].push(RH==null?O[1].at(-1):Math.min(100,Math.round(RH)));O[2].push(P==null?0:Math.round(P*100)/100)});
    fT.forEach(t=>{const v=fcs[k].get(t);O[0].push(Math.round(v[0]*10)/10);O[1].push(Math.round(v[1]));O[2].push(Math.round(v[2]*100)/100)});
    sp.T=O[0].slice(drop);sp.RH=O[1].slice(drop);sp.P=O[2].slice(drop)});
  const oldH=D.hours;D.hours=keepObs.concat(fT).slice(drop).map(iso);D.obsEnd=keepObs.length-1-drop;
  // move saved tide heights to their new hours, so a failed tide fetch can't show another day's tide
  D.spots.forEach(sp=>{if(sp.W){const m=new Map(oldH.map((h,i)=>[Date.parse(h),sp.W[i]]));sp.W=D.hours.map(h=>m.get(Date.parse(h))??null)}});
  // tides
  const codes=[...new Set(D.spots.filter(s=>s.tideSt).map(s=>s.tideSt[0]))];
  if(codes.length){stat('Fetching tides…');try{const all=await jget('https://api-iwls.dfo-mpo.gc.ca/api/v1/stations');const ids=Object.fromEntries(all.filter(s=>codes.includes(s.code)).map(s=>[s.code,s.id]));
    const tm={};await pool(codes,3,async c=>{if(!ids[c])return;const q=new URLSearchParams({'time-series-code':'wlp',from:D.hours[0],to:D.hours.at(-1),resolution:'SIXTY_MINUTES'});try{const d=await jget(`https://api-iwls.dfo-mpo.gc.ca/api/v1/stations/${ids[c]}/data?`+q);tm[c]=Object.fromEntries(d.map(x=>[x.eventDate.slice(0,13),x.value]))}catch(e){}});
    for(const sp of D.spots)if(sp.tideSt&&tm[sp.tideSt[0]])sp.W=D.hours.map(h=>{const v=tm[sp.tideSt[0]][h.slice(0,13)];return v==null?null:Math.round(v*100)/100})}catch(e){}}
  await applyModel();
  last=D.obsEnd;end=D.hours.length-1;nowKey=dkey(last);idx=last;selDay=null;sl.max=end;sl.value=idx;setFoot();render();
  return{obs:obsT.length,fc:fT.length};
}
$('refresh').addEventListener('click',async()=>{const b=$('refresh'),st=$('rstat'),say=t=>st.textContent=t;b.disabled=true;
  try{const r=await refreshData(say);say(`Updated just now: ${r.obs} new observed hours, forecast to ${when(end)}`)}
  catch(e){say(location.hostname.endsWith('github.io')?'Could not reach a weather service. Try again in a minute.':'Live refresh only works on the web version: noelrivet.github.io/victoria-bouldering-conditions')}
  finally{b.disabled=false}});
/* crag search: filters the region list by crag name or area */
function filterRank(){const q=($('crq')?.value||'').trim().toLowerCase();let any=false,head=null,shown=0;
  for(const li of $('rank').children){if(li.classList.contains('gh')){if(head)head.hidden=!shown;head=li;shown=0;continue}
    const sp=D.spots[+li.dataset.k],ok=!q||(sp.n+' '+sp.a).toLowerCase().includes(q);li.hidden=!ok;if(ok){shown++;any=true}}
  if(head)head.hidden=!shown;$('crnone').hidden=any}
$('crq')?.addEventListener('input',filterRank);
var guideOn=false;
var nowFmt; // set on first use: the first render runs before this line
function setWhen(){const w=$('when');if(!w)return;nowFmt=nowFmt||new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});if(idx!==last){w.textContent=when(idx)+(idx>last?' (forecast)':' (observed)');return}
 if(typeof live==='function'&&live()){if(refreshing){w.textContent='Updating to the current time…';return}if(!stale()){w.textContent=nowFmt.format(new Date())+' (now)';return}}
 w.textContent=when(idx)+' (latest reading)'}
setInterval(()=>{if(idx===last)setWhen()},30000);
function fitH(){const h=$('headline');if(!matchMedia('(max-width:600px)').matches){h.style.removeProperty('font-size');return}let f=24;h.style.setProperty('font-size',f+'px','important');while(h.scrollWidth>h.clientWidth+1&&f>12){f-=0.5;h.style.setProperty('font-size',f+'px','important')}}
new MutationObserver(fitH).observe($('headline'),{childList:true,characterData:true,subtree:true});addEventListener('resize',fitH);fitH();document.fonts&&document.fonts.ready.then(fitH);
if(matchMedia('(max-width:600px)').matches){const hb=document.querySelector('.hact'),nw=$('now');if(hb&&nw){const w=document.createElement('div');w.className='btns';nw.parentNode.insertBefore(w,nw);w.appendChild(nw);w.appendChild(hb)}}
if(matchMedia('(max-width:600px)').matches){const sec=document.querySelector('main section'),h=sec&&sec.querySelector('h2');if(h){const d=document.createElement('details');d.className='howto';d.innerHTML='<summary>Show how scores are worked out</summary>';while(h.nextSibling)d.appendChild(h.nextSibling);sec.appendChild(d)}}
function showGuide(sp,jump){if(!sp||!sp.doc){hideGuide();return}guideOn=true;const a=sp.doc.split('heading=h.')[1],g=$('gdoc');$('gtitle').textContent='Guide: '+sp.n;$('gext').href=sp.doc;$('guidepane').hidden=false;$('rcol').classList.add('g');
 const go=()=>{g.scrollTop=0;const w=sp.n.replace(/\s*\(.*\)/,'').toLowerCase();if(g.dataset.a!=='b4hndqdwggcv')return;const ps=[...g.querySelectorAll('p,li')].filter(e=>e.textContent.toLowerCase().includes(w));const el=ps.find(e=>e.textContent.length<120)||ps[0];if(el)g.scrollTop+=el.getBoundingClientRect().top-g.getBoundingClientRect().top-8};
 if(g.dataset.a===a)go();else{g.dataset.a=a;g.innerHTML='<p>Loading the guide…</p>';fetch('guide/'+a+'.html').then(r=>{if(!r.ok)throw 0;return r.text()}).then(t=>{if(g.dataset.a!==a)return;g.innerHTML=t;go()}).catch(()=>{g.innerHTML='<p>Could not load this part of the guide. Use “Open in Google Docs”.</p>'})}
 if(jump&&innerWidth<=900)$('rcol').scrollIntoView({behavior:'smooth'})}
function hideGuide(){guideOn=false;$('guidepane').hidden=true;$('rcol').classList.remove('g')}
$('gback').addEventListener('click',hideGuide);
$('detail').addEventListener('click',e=>{const a=e.target.closest('.doclink');if(!a)return;e.preventDefault();showGuide(D.spots[sel],true)});
/* spots with no station nearby (sp.model): replace past hours with a weather-model estimate for the exact spot (Open-Meteo) */
async function applyModel(){const ms=D.spots.filter(s=>s.model);if(!ms.length)return 0;let n=0;
  await Promise.all(ms.map(async sp=>{try{const q=new URLSearchParams({latitude:sp.lat,longitude:sp.lon,elevation:sp.el,past_days:5,forecast_days:1,hourly:'temperature_2m,relative_humidity_2m,precipitation',timezone:'UTC'});
    const h=(await jget('https://api.open-meteo.com/v1/forecast?'+q)).hourly,mm=new Map(h.time.map((t,i)=>[t.slice(0,13),[h.temperature_2m[i],h.relative_humidity_2m[i],h.precipitation[i]]]));let c=0;
    for(let i=0;i<=D.obsEnd;i++){const v=mm.get(D.hours[i].slice(0,13));if(v&&!v.includes(null)){sp.T[i]=Math.round(v[0]*10)/10;sp.RH[i]=Math.round(v[1]);sp.P[i]=Math.round(v[2]*100)/100;c++}}
    if(c>D.obsEnd/2){sp.src='model';n++}}catch(e){}}));return n}
if(live()){if(stale())autoRefresh();else applyModel().then(n=>{if(n)render()})}
}

/* cat easter egg: nug appears where the lasers end. Click it and a cop car comes. Half the time it chases the cat off the map;
   half the time the cat lasers it, it explodes, and the cat stays on the couch with snacks and TV. Clicking the nug again restarts everything. */
(()=>{const m=document.getElementById('mascot'),img=document.getElementById('catimg'),nug=document.getElementById('nug'),cop=document.getElementById('cop'),zap=document.getElementById('zap'),boom=document.getElementById('boom');
if(!m||!img||!nug||!cop||!zap||!boom||!m.animate)return;const box=m.parentElement;let state='idle',busy=false,tn;
const blobs={};['catcouch.gif','boom.gif'].forEach(s=>{fetch(s).then(r=>r.ok?r.blob():null).then(b=>{if(b)blobs[s]=b}).catch(()=>{const i=new Image();i.src=s})});
const fresh=s=>blobs[s]?URL.createObjectURL(blobs[s]):s+'?r='+Date.now();
const loadInto=(el,s)=>new Promise(r=>{el.onload=el.onerror=()=>r();setTimeout(r,2000);el.src=fresh(s)});
const arm=()=>{clearTimeout(tn);nug.hidden=true;tn=setTimeout(()=>{nug.hidden=false},5150)};arm();
const rel=el=>{const r=el.getBoundingClientRect(),b=box.getBoundingClientRect();return{x:r.left-b.left,y:r.top-b.top,w:r.width,h:r.height}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function chase(W,mw,cw){const D=3400;
  const car=cop.animate([{transform:`translateX(${cw+10}px)`},{transform:`translateX(${-(W+cw+40)}px)`}],{duration:D,easing:'linear',fill:'forwards'});
  m.animate([{transform:'translate(0,0)'},{transform:'translate(0,-6px)',offset:.15},{transform:'translate(0,0)',offset:.3},{transform:`translate(${-(mw+30)}px,0)`}],{duration:1300,delay:D*0.42,easing:'ease-in',fill:'forwards'});
  await car.finished;m.style.visibility='hidden';m.getAnimations().forEach(a=>a.cancel());car.cancel();cop.hidden=true;state='gone'}
async function blast(W,mw,cw){
  const stop=mw+(W-mw)*0.3+cw/2-(W-cw/2);
  const car=cop.animate([{transform:`translateX(${cw+10}px)`},{transform:`translateX(${stop}px)`}],{duration:1700,easing:'cubic-bezier(.2,.7,.3,1)',fill:'forwards'});
  await car.finished;await wait(250);
  const M=rel(m),C=rel(cop),ex=M.x+M.w*(14+38.75)/220,ey=M.y+M.h*40.5/96,tx=C.x+C.w*0.5,ty=C.y+C.h*0.55;
  zap.style.left=ex+'px';zap.style.top=ey+'px';zap.style.width=Math.hypot(tx-ex,ty-ey)+'px';zap.style.transform=`rotate(${Math.atan2(ty-ey,tx-ex)}rad)`;zap.hidden=false;
  zap.animate([{opacity:1,transform:zap.style.transform+' scaleX(0)'},{opacity:1,transform:zap.style.transform+' scaleX(1)',offset:.3},{opacity:.4,offset:.5},{opacity:1,offset:.7},{opacity:1}],{duration:650});
  await wait(560);const s=C.w*1.5;boom.style.left=(tx-s/2)+'px';boom.style.top=(ty-s*0.6)+'px';boom.style.width=s+'px';await loadInto(boom,'boom.gif');boom.hidden=false;
  await wait(120);zap.hidden=true;cop.hidden=true;car.cancel();
  box.animate([{transform:'translate(0,0)'},{transform:'translate(3px,-2px)'},{transform:'translate(-3px,2px)'},{transform:'translate(0,0)'}],{duration:260,iterations:2});
  await wait(900);boom.hidden=true;
  await m.animate([{opacity:1},{opacity:0}],{duration:300,fill:'forwards'}).finished;
  await loadInto(img,'catcouch.gif');
  await m.animate([{opacity:0},{opacity:1}],{duration:400}).finished;m.getAnimations().forEach(a=>a.cancel());state='couch'}
nug.addEventListener('click',async()=>{if(busy)return;busy=true;
 try{const W=box.clientWidth,mw=m.offsetWidth;
  if(state==='idle'){cop.hidden=false;const cw=cop.offsetWidth;if(Math.random()<0.5)await blast(W,mw,cw);else await chase(W,mw,cw)}
  else{img.src='catbong.gif?r='+Date.now();m.style.visibility='';m.style.opacity='';arm();state='idle'}}
 finally{busy=false}});
})();

