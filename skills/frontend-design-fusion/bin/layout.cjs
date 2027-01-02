#!/usr/bin/env node
'use strict'
// Probe layout by semantic region, breakpoint and reading position. No pixel or visual-quality verdicts.
function discover(){
 const media=new Set(),blocked=[],edges=[]
 function visit(rules){
  for(const r of rules){
   if(r.media?.mediaText)media.add(r.media.mediaText)
   if(r.cssRules)visit(r.cssRules)
   else if(r.styleSheet)try{visit(r.styleSheet.cssRules)}catch{blocked.push('import')}
  }
 }
 for(const s of document.styleSheets)try{visit(s.cssRules)}catch{blocked.push('sheet')}
 for(const s of document.scripts)if(!s.src)for(const m of s.textContent.matchAll(/matchMedia\(\s*['"`]([^'"`]+)['"`]/g))media.add(m[1])
 for(const query of media){
  for(const part of query.matchAll(/\(([^()]+)\)/g)){
   const axis=part[1].match(/\b(width|height)\b/i)?.[1]?.toLowerCase()
   if(!axis)continue
   for(const v of part[1].matchAll(/([\d.]+)(px|r?em)\b/gi)){
    // Assume a 16px initial font for relative units. Save actual query matches on each view.
    const value=+v[1]*(v[2].toLowerCase()==='px'?1:16)
    const n=Math.floor(value)
    if(n<240||n>2200)continue
    const less=part[1].toLowerCase().includes('max-')||/\w\s*<=|>=\s*(width|height)/i.test(part[1])
    const greater=/\w\s*>\s*\d|\d\w*\s*<\s*(width|height)/i.test(part[1])
    const cut=(n!==value||less||greater)?n+1:n
    edges.push({axis,cut,query,unit:v[2]})
   }
  }
 }
 return {edges,blocked,queries:[...media]}
}
function samples({edges},base){
 const list=[],groups=new Set()
 function add(w,h){if(w>=240&&h>=240&&!list.some(x=>x[0]===w&&x[1]===h))list.push([w,h])}
 const [w,h]=base
 add(w,h);add(w,Math.round(h*.62));add(390,830);add(830,390)
 for(const edge of [...edges].sort((a,b)=>Number(a.axis==='width')-Number(b.axis==='width'))){
  const {axis,cut}=edge,key=axis+cut
  if(groups.has(key)||list.length>=18)continue
  groups.add(key)
  for(const d of [cut-1,cut])axis==='height'?add(w,d):add(d,cut<650?830:h)
 }
 return list
}
function anchors(){
 const H=innerHeight,max=Math.max(0,document.documentElement.scrollHeight-H)
 const points=[0,max], tags=[...document.querySelectorAll('main h1, h2,h3,section,article,[role=region]')]
 for(const el of tags.slice(0,100)){
  const r=el.getBoundingClientRect()
  if(!r.height||!r.width)continue
  const y=r.top+scrollY
  if(el.matches('h1,h2,h3'))points.push(y-H*.23)
  else if(r.height>H*.55)points.push(y+(r.height-H)*.5)
 }
 if(max>H)points.push(.25*max,.5*max,.75*max)
 const ys=[]
 for(const y of points.map(x=>Math.round(Math.min(max,Math.max(0,x)))).sort((a,b)=>a-b))
  if(!ys.length||y-ys.at(-1)>.14*H)ys.push(y)
 if(ys.length>1)ys[ys.length-1]=max
 return {max,ys:ys.length<=11?ys:Array.from({length:11},(_,i)=>ys[Math.round(i*(ys.length-1)/10)])}
}
function field(){
 const W=innerWidth,H=innerHeight,all=[...document.body.querySelectorAll('*')].slice(0,2250)
 const rectsByNode=new Map()
 const bounds=e=>{if(!rectsByNode.has(e))rectsByNode.set(e,e.getBoundingClientRect());return rectsByNode.get(e)}
 const ids=new Map(all.map((e,i)=>[e,i])),key=e=>e.id?'#'+e.id:e.localName+(e.classList[0]?'.'+e.classList[0]:'')+'@'+ids.get(e)
 const cache=new Map(),style=e=>{if(!cache.has(e))cache.set(e,getComputedStyle(e));return cache.get(e)}
 const crop=(a,b,x=true,y=true)=>({left:x?Math.max(a.left,b.left):a.left,top:y?Math.max(a.top,b.top):a.top,right:x?Math.min(a.right,b.right):a.right,bottom:y?Math.min(a.bottom,b.bottom):a.bottom})
 const area=q=>Math.max(0,q.right-q.left)*Math.max(0,q.bottom-q.top)
 const frame={left:0,top:0,right:W,bottom:H},box=q=>[q.left,q.top,q.right-q.left,q.bottom-q.top].map(Math.round)
 const seen=[],absent=[],hits=[],rows=Array.from({length:8},()=>Array(12).fill('.')),pairs=[]
 for(const e of all){
  if(e.matches('script,style,template,svg *,noscript,option'))continue
  const r=bounds(e),id=key(e)
  if(!area(r))continue
  const st=style(e),inter=crop(frame,r)
  if(e.children.length>=2&&e.children.length<=8&&r.width>W*.55&&area(inter)>.18*W*H&&/(grid|flex)/.test(st.display)){
   const children=[...e.children].filter(c=>{const b=bounds(c);return b.width>W*.18&&b.height>H*.24})
   for(let i=1;i<children.length;i++){
    const a=children[i-1],b=children[i],ra=bounds(a),rb=bounds(b)
    if(Math.min(ra.right,rb.right)-Math.max(ra.left,rb.left)<.03*W&&Math.min(ra.bottom,rb.bottom)-Math.max(ra.top,rb.top)>.16*H)pairs.push([e,a,b])
   }
  }
  const media=e.matches('img,video,svg,canvas,object,picture>img')||st.backgroundImage.includes('url(')
  const role=media?'M':e.matches('h1,h2,h3,[role=heading]')?'H':e.matches('input,button,select,textarea,a[href]')?'C':'T'
  const text=role==='T'?[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()):[]
  if(role==='T'&&!text.length)continue
  if(!area(inter))continue
  let q=inter,alpha=1,why=''
  for(let x=e;x;x=x.parentElement){
   const s=style(x);alpha*=Number(s.opacity)
   if(x!==e&&x!==document.documentElement&&(s.overflowX!=='visible'||s.overflowY!=='visible')){
    q=crop(q,bounds(x),s.overflowX!=='visible',s.overflowY!=='visible')
    if(!area(q))why='clip '+key(x)
   }
  }
  if(alpha<.04||st.visibility!=='visible')why='hidden'
  if(e.matches('img')&&e.complete&&!e.naturalWidth)why='image'
  if(why){absent.push([id,why,box(inter)]);continue}
  const xx=(q.left+q.right)/2,yy=(q.top+q.bottom)/2,top=document.elementFromPoint(xx,yy)
  if(top&&!e.contains(top)&&!top.contains(e)&&st.pointerEvents!=='none')hits.push([id,key(top)])
  let rects=[q]
  if(role==='T')rects=text.flatMap(t=>{const a=new Range();a.selectNodeContents(t);return [...a.getClientRects()].map(r=>crop(r,q))}).filter(r=>area(r)>0)
  if(!rects.length)continue
  seen.push({e,id,role,q,alpha})
  for(const b of rects)for(let y=Math.floor(8*b.top/H);y<8*b.bottom/H;y++)for(let x=Math.floor(12*b.left/W);x<12*b.right/W;x++)rows[y][x]=role
 }
 const columns=[]
 for(const [parent,a,b] of pairs)for(const [c,other] of [[a,b],[b,a]]){
  const rect=bounds(c),band=crop(frame,bounds(parent)),members=seen.filter(o=>c.contains(o.e)&&area(o.q)>100)
  const adjacent=seen.filter(o=>other.contains(o.e)&&area(o.q)>100)
  if(!adjacent.length||band.bottom-band.top<H*.39)continue
  columns.push({at:key(parent),column:key(c),rect:box(rect),mode:style(c).position,band:box(band),
   next:adjacent.map(o=>o.id).slice(0,5),on:members.map(o=>o.id).slice(0,6),media:members.some(o=>o.role==='M')})
 }
 return {w:W,h:H,y:Math.round(scrollY),at:Math.round(performance.now()),overflow:document.documentElement.scrollWidth-W,columns,
  map:rows.map(x=>x.join('')),hits:hits.slice(0,10),absent:absent.slice(0,10),truncated:all.length===2250,
  visible:seen.slice(0,100).map(o=>[o.id,o.role,box(o.q),Math.round(o.alpha*100)/100])}
}
const settle=p=>p.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res()))))
async function inspect(p){
 await p.waitForLoadState('load',{timeout:2200}).catch(()=>{})
 const css=await p.evaluate(discover),base=p.viewportSize(),views=[]
 for(const [w,h] of samples(css,[base.width,base.height])){
  await p.setViewportSize({width:w,height:h})
  await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await settle(p)
  const {max,ys}=await p.evaluate(anchors),stops=[]
  await p.mouse.move(w*.49,h*.64)
  for(const target of ys){
   const old=await p.evaluate(()=>scrollY)
   if(Math.abs(old-target)>2){
    await p.mouse.wheel(0,target-old);await settle(p)
   }
   let s=await p.evaluate(field)
   if(Math.abs(s.y-target)>h*.18){
    await p.waitForTimeout(82);s=await p.evaluate(field)
   }
   stops.push({...s,target})
  }
  const active=await p.evaluate(queries=>queries.filter(q=>matchMedia(q).matches),css.queries)
  views.push({w,h,max,active,stops})
 }
 return {css,views}
}
function classify(views){
 const flags=[],states=[]
 for(const {w,h,stops} of views){
  const cols=new Map(),seen=new Map(),hidden=new Map()
  for(const s of stops){
   for(const [id,role,r,a] of s.visible){
    if(a>.45&&(['H','M'].includes(role))&&r[2]*r[3]>w*h*(role==='H'?.009:.055))seen.set(id,[role,s.y])
   }
   for(const [id,why] of s.absent)hidden.set(id,[s.y,why])
   for(const c of s.columns){
    const id=c.at+' > '+c.column
    if(!cols.has(id))cols.set(id,{on:[],off:[],media:[],mode:c.mode})
    const a=cols.get(id)
    if(c.on.length)a.on.push(s.y);else a.off.push(s.y)
    if(c.media)a.media.push(s.y)
   }
  }
  states.push({w,h,cols,seen,hidden})
  const overflow=Math.max(...stops.map(s=>s.overflow))
  if(overflow>2)flags.push({type:'overflow',w,h,overflow})
  const drift=stops.filter(s=>Math.abs(s.target-s.y)>.2*h).length
  if(drift)flags.push({type:'missed',w,h,drift})
  for(const [id,c] of cols)if(c.off.length)flags.push({type:'gap',w,h,id,...c})
 }
 for(const {w,h,cols} of states)for(const [id,c] of cols)if(c.off.length){
  const ref=states.filter(v=>v.cols.get(id)?.on.length&&(v.w===w||v.h===h)).sort((x,y)=>Math.abs(x.h-h)+Math.abs(x.w-w)-Math.abs(y.h-h)-Math.abs(y.w-w))
   .find(v=>{const b=v.cols.get(id);return !b.off.length||!c.on.length||b.mode!==c.mode})
  if(ref){
   const b=ref.cols.get(id)
   flags.push({type:!c.on.length?'loss':'intermittent',w,h,id,...c,compare:[ref.w,ref.h,b.mode,b.on,b.off]})
  }
 }
 for(const {w,h,seen,hidden} of states)for(const v of states){
  if(Math.abs(v.w-w)+Math.abs(v.h-h)!==1)continue
  for(const [id,[role,y]] of v.seen)if(!seen.has(id)){
   flags.push({type:'unseen',w,h,id,role,compare:[v.w,v.h,y],cause:hidden.get(id)||'sample or layout'})
  }
 }
 return flags
}
async function survey(plan,b,dir,replay){
 const probe=process.env.FUSION_SIMULATION==='1'?replay(b,dir,plan,[1100,460],'state').catch(e=>({error:e.message})) : null
 const d=await replay(b,dir,plan,plan.devices[0],'layout'),{views,css}=d.session,flags=classify(views)
 const summary=['窗口与纵向阅读实测，异常候选需原尺寸复走。on/off 为相邻栏可读时本栏有/无内容的滚动位置。','窗口 '+views.map(v=>v.w+'×'+v.h+'('+v.stops.length+')').join(' '),'媒体条件 '+JSON.stringify(css.queries).slice(0,420)]
 const done=new Set()
 for(const type of ['loss','intermittent','overflow','gap','unseen','missed']){
  for(const f of flags.filter(f=>f.type===type).sort((a,b)=>(b.off?.length||0)-(a.off?.length||0))){
   const key=(['loss','intermittent','gap'].includes(type)?'band':type)+f.id
   if(done.has(key)||done.size>=10)continue
   done.add(key);summary.push(JSON.stringify(f))
  }
 }
 if(flags.length)summary.push('unseen 是相邻尺寸中标题或媒体未采到，可能是采样偏差、替换或缩小，并非诊断。')
 if(!flags.length)summary.push('无明显分栏信号。仍须按任务复核可见性。')
 if(d.errors.length)summary.push(JSON.stringify(d.errors).slice(0,260))
 const state=await probe
 if(state)summary.unshift('离线探索，需独立复现。changes 为相同图形变换比例或媒体框比例变化，裁切、视角与主动变形可能合理。layers 列出背景与局部滚动量和中心可点动作。空集表示未覆盖。'+require('./state.cjs').brief(state))
 return {log:{flags},summary:summary.join('\n'),report:{engine:b.version(),plan,result:[d],state,flags,paths:[]}}
}
module.exports={inspect,survey,classify,samples}
if(require.main===module){
 const {fs,path}=require('./local.cjs'),tag=process.argv[2]
 if(!/^[A-Za-z0-9_-]{1,36}$/.test(tag||''))throw Error('node skill/bin/layout.cjs <freshTag>')
 const req='layout-'+tag+'.json'
 fs.writeFileSync(req,JSON.stringify({layout:true,steps:[],devices:[[1200,760]]}),{flag:'wx'})
 const proc=require('child_process').spawnSync(process.execPath,[path.join(__dirname,'walk.cjs'),req,tag],{stdio:'inherit'})
 process.exitCode=proc.status??1
}
