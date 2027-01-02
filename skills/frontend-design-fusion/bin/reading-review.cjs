'use strict'
// Passive, browser-local readout. Coverage is a geometric estimate, never a pixel judgement.
function inspect(registry){
 const roots=[...document.querySelectorAll('article, main section, main [role=region]')].filter(e=>e.getClientRects().length&&e.querySelector('h1,h2,h3')&&e.getBoundingClientRect().height>innerHeight*.28).slice(0,12)
 const W=innerWidth,H=innerHeight,rect=e=>e.getBoundingClientRect(),cache=new Map(),style=e=>{if(!cache.has(e))cache.set(e,getComputedStyle(e));return cache.get(e)}
 const round=x=>Math.round(x*100)/100
 let top=0
 for(const bar of document.querySelectorAll('header,nav,[role=banner]')){
  let b=rect(bar)
  if(['sticky','fixed'].includes(style(bar).position)&&b.top<=1&&b.width>W*.5&&b.bottom<H*.3)top=Math.max(top,b.bottom)
 }
 const cuts=new Map()
 // Test sample points against later solid SVG fills in this viewport.
 function cover(e,r){
  const svg=e.ownerSVGElement
  if(!svg||!(e instanceof SVGGeometryElement))return null
  if(!cuts.has(svg)){
   let t=[]
   for(const n of svg.querySelectorAll('path,rect,polygon,circle,ellipse')){
    const css=style(n),b=rect(n)
    if(n.closest('defs,mask,clipPath,symbol')||css.fill==='none'||!css.fill.startsWith('rgb(')||css.visibility!=='visible'||+css.fillOpacity<.98||b.width*b.height<400)continue
    let solid=true
    for(let p=n;p&&p!==svg;p=p.parentElement){let a=style(p);if(+a.opacity<.98||a.maskImage!=='none'||a.clipPath!=='none')solid=false}
    if(!solid)continue
    const matrix=n.getScreenCTM();if(matrix)t.push([n,b,matrix.inverse()])
   }
   cuts.set(svg,t.slice(-32))
  }
  const after=cuts.get(svg).filter(([n,b])=>n!==e&&(e.compareDocumentPosition(n)&4)&&b.right>=r.left&&b.left<=r.right&&b.bottom>=r.top&&b.top<=r.bottom)
  const stroke=style(e).fill==='none'||Math.min(r.width,r.height)<=5
  const mat=e.getScreenCTM()
  if(!mat)return null
  let sum=0,seen=0
  try{
   const len=stroke?e.getTotalLength():0
   for(let i=0;i<9;i++){
    let pt=stroke?e.getPointAtLength((i+.5)*len/9).matrixTransform(mat):new DOMPoint(r.left+r.width*((i%3+.5)/3),r.top+r.height*((Math.floor(i/3)+.5)/3))
    if(!stroke&&!e.isPointInFill(pt.matrixTransform(mat.inverse())))continue
    sum++
    if(pt.x>=0&&pt.x<W&&pt.y>=top&&pt.y<=H&&!after.some(([n,b,m])=>n.isPointInFill(pt.matrixTransform(m))))seen++
   }
  }catch{return null}
  return sum?round(seen/sum):null
 }
 const surroundings=[document.documentElement,document.body,document.querySelector('main'),...document.querySelectorAll('body > header, body > [aria-hidden=true], body > [role=img]')].filter(Boolean).slice(0,10)
 const surround=surroundings.map((e,i)=>{
  const c=style(e)
  return [e.localName+'@'+i,c.display==='none'?null:[c.backgroundColor,c.backgroundImage.slice(0,140),c.backgroundPosition,c.opacity,c.transform,c.filter,c.color].join('|')]
 })
 // Identity lives only in this isolated measurement context, never on a site node.
 const subjects=[]
 if(registry?.ids){
  for(const el of [...document.querySelectorAll('img,canvas,video,svg,[role=img],[data-motion-subject]')].slice(0,160)){
   if(el.closest('nav,button,dialog,[role=navigation]'))continue
   const r=rect(el)
   if(r.width*r.height<.025*W*H||r.bottom<=top||r.top>=H)continue
   let L=r.left,T=r.top,R=r.right,B=r.bottom, movingClip=false
   let l=Math.max(0,r.left),u=Math.max(top,r.top),b=Math.min(H,r.bottom),v=Math.min(W,r.right),alpha=1,uncertain=false
   for(let n=el;n;n=n.parentElement){
    const s=style(n)
    if(s.visibility!=='visible'){alpha=0;break}
    alpha*=Number(s.opacity)
    if(s.clipPath!=='none'||s.maskImage!=='none'||s.filter!=='none'||s.mixBlendMode!=='normal')uncertain=true
    // Resolve a rectangular inset through the painted ancestors. Rounded/calc/mask cases remain uncertain.
    if(s.clipPath.startsWith('inset(')){
     const spec=s.clipPath.slice(6,-1).split(' round ')[0].trim().split(/\s+/),q=rect(n)
     if(spec.length<=4&&spec.every(x=>/^-?[\d.]+(px|%)?$/.test(x))&&s.transform==='none'){
      const [a,e=a,c=a,d=e]=spec
      const px=(x,h)=>parseFloat(x)*(x.endsWith('%')?h/100:1)
      T=Math.max(T,q.top+px(a,q.height));R=Math.min(R,q.right-px(e,q.width))
      B=Math.min(B,q.bottom-px(c,q.height));L=Math.max(L,q.left+px(d,q.width))
      movingClip=true
     }
    }
    if(n===el||n===document.body||n===document.documentElement)continue
    const k=rect(n)
    if(s.overflowX!=='visible'){l=Math.max(l,k.left);v=Math.min(v,k.right)}
    if(s.overflowY!=='visible'){u=Math.max(u,k.top);b=Math.min(b,k.bottom)}
   }
   const reveal=movingClip?round(Math.max(0,Math.min(R,r.right)-Math.max(L,r.left))*Math.max(0,Math.min(B,r.bottom)-Math.max(T,r.top))/(r.width*r.height)):1
   const exposure=Math.max(0,Math.min(v,R)-Math.max(l,L))*Math.max(0,Math.min(b,B)-Math.max(u,T))*alpha/(W*H)
   const interior=r.top+r.height*.5>top&&r.top+r.height*.5<H&&r.left+r.width*.5>0&&r.left+r.width*.5<W
   const area=Math.max(0,v-l)*Math.max(0,b-u)*alpha/(W*H)
   if(area<.025||alpha<.08)continue
   const hit=document.elementFromPoint((l+v)/2,(b+u)/2)
   if(!hit||(!el.contains(hit)&&!hit.contains(el)))uncertain=true
   if(!registry.ids.has(el))registry.ids.set(el,++registry.n)
   const id=registry.ids.get(el),s=style(el)
   const label=(el.getAttribute('alt')||el.getAttribute('aria-label')||el.closest('figure')?.querySelector('figcaption')?.innerText||el.localName).trim().slice(0,22)
   subjects.push({id,reveal,exposure:Math.round(exposure*10000)/10000,interior,label:label+'·'+id,cx:round(r.left+r.width/2),cy:round(scrollY+r.top+r.height/2),w:round(r.width),h:round(r.height),opacity:round(alpha),area:round(area),uncertain,style:[s.clipPath,s.objectPosition,s.transform,s.filter].join('/').slice(0,180)})
  }
  subjects.sort((a,b)=>b.area-a.area)
 }
 return {y:scrollY,t:performance.now(),top,surround,subjects:subjects.slice(0,10),parts:roots.map((root,i)=>{
  const b=rect(root)
  if(b.bottom<=top||b.top>=H)return null
  const options=[...root.querySelectorAll('figure,picture,video,canvas,[role=img],img,svg,[data-motion-subject]')]
  const fg=options.sort((a,b)=>rect(b).width*rect(b).height-rect(a).width*rect(a).height)[0]||root,box=rect(fg)
  let vis=1
  for(let up=fg;up;up=up.parentElement){vis*=+style(up).opacity;if(style(up).visibility!=='visible')vis=0}
  const art=round(Math.max(0,Math.min(box.bottom,H)-Math.max(box.top,top))/Math.max(1,box.height))
  const nodes=[root,...root.querySelectorAll('*')].filter(e=>!e.closest('defs,mask,clipPath,symbol,script,style')&&!['BR','META'].includes(e.tagName))
  const stride=Math.max(1,Math.ceil(nodes.length/460)),a=[]
  for(let j=0;j<nodes.length;j++){
   const e=nodes[j]
   if(j%stride&&!e.matches('[role],[aria-label],figure,img,canvas,video,g,svg,[data-motion-subject]')||a.length>=690)continue
   const r=rect(e),s=style(e)
   if(!r.width&&!r.height||r.right<0||r.left>=W||r.bottom<top||r.top>=H||s.visibility!=='visible')continue
   let alpha=1,left=0,right=W,upper=top,lower=H,unknown=false
   for(let p=e;p;p=p.parentElement){
    const st=style(p);alpha*=+st.opacity
    if(st.clipPath!=='none'||st.maskImage!=='none'||st.filter!=='none')unknown=true
    if(p!==e&&p!==document.body&&p!==document.documentElement&&(st.overflowX!=='visible'||st.overflowY!=='visible')){
     const z=rect(p)
     if(st.overflowX!=='visible'){left=Math.max(left,z.left);right=Math.min(right,z.right)}
     if(st.overflowY!=='visible'){upper=Math.max(upper,z.top);lower=Math.min(lower,z.bottom)}
    }
   }
   if(right<r.left||left>r.right||upper>r.bottom||lower<r.top)continue
   const shade=cover(e,r)
   const tag=e.localName+(e.id?'#'+e.id:'')+(e.classList.length?'.'+e.classList[0]:'')
   const stroke=e.ownerSVGElement&&s.stroke!=='none'?parseFloat(s.strokeWidth)||1:0
   const area=Math.min(W,Math.max(stroke,r.width))*Math.min(H,Math.max(stroke,r.height))
   const vector=e instanceof SVGGeometryElement
   let ink=Math.max(0,Math.min(r.bottom,lower)-Math.max(r.top,upper))*Math.max(0,Math.min(r.right,right)-Math.max(r.left,left))
   if(vector&&stroke&&s.fill==='none')ink=Math.min(area,stroke*Math.hypot(r.width,r.height))
   const custom=s.fill.startsWith('url(')||e.localName==='canvas'||e.localName==='video'
   a.push({j,media:e===fg||fg.contains(e),ink:Math.round(ink),vector,custom,tag:tag.slice(0,44),x:round(r.x+r.width/2),doc:round(r.y+scrollY+r.height/2),w:round(r.width),h:round(r.height),alpha:round(alpha),shade,area:Math.round(area),unknown,group:e.localName==='g',paint:[s.fill,s.color,s.backgroundColor,s.clipPath,s.strokeDashoffset,s.backgroundPosition].join('|').slice(0,185)})
  }
  const bounds=a.find(o=>o.j===nodes.indexOf(fg))
  const exposed=bounds?Math.min(art,bounds.ink/Math.max(1,box.width*box.height)):art
  return {i,art,frame:[round(box.x),round(box.y+scrollY),round(box.width),round(box.height),round(vis)],visibleMedia:round(exposed*vis),items:a,count:nodes.length,stride,top:round(b.top)}
 })}
}
async function book(p,state,save,out){
 const frames=[]
 const registry=await p.evaluateHandle(()=>({ids:new WeakMap(),n:0}))
 const step=Math.max(12,Math.round(state.height*.06),Math.ceil(state.range/70))
 const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 const tick=async delta=>{
  if(delta){await p.mouse.wheel(0,delta);await settle()}
  frames.push(await p.evaluate(inspect,registry))
 }
 await tick(0)
 for(let i=0;i<75&&frames.at(-1).y<state.range-1;i++){
  await tick(step)
  if(i>1&&frames.at(-1).y===frames.at(-3).y)break
 }
 const cut=frames.length
 const timing=require('./timing.cjs')
 const forward=frames.slice()
 const rows=timing.observe(forward,state)
 out.timing={rows,step,bounds:[forward[0].y,forward.at(-1).y]}
 out.whole=require('./whole.cjs').view(rows,forward,state)
 save('整站观看顺序','观察',out.whole.brief)
 timing.emit(rows,state,save)
 await p.waitForTimeout(230);await tick(0)
 // Revisit actual forward positions so a comparison doesn't depend on matching two different strides.
 const stride=Math.max(1,Math.ceil((cut-1)/20))
 for(let j=cut-1-stride;j>0&&frames.at(-1).y>1;j-=stride)await tick(forward[j].y-frames.at(-1).y)
 if(frames.at(-1).y>1)await tick(-frames.at(-1).y)
 out.sequence=require('./sequence.cjs').sequence(frames,cut,state)
 out.sequence.frames=frames.map(f=>({y:f.y,subjects:f.subjects}))
 save('全程取景与折返','观察',out.sequence.brief)
 // A second real pass on the highest risk interval. No forced DOM position or animation clock.
 const risk=rows.filter(r=>r.peak&&(r.flags.length||r.join)).sort((a,b)=>b.flags.length-a.flags.length||b.peak.share-a.peak.share)[0]
 if(risk&&frames.at(-1).y<=1){
  const small=Math.max(3,Math.round(step/5)),pivot=risk.join?(risk.from??risk.peak.at):risk.peak.at,target=Math.max(0,pivot-small*7)
  const extra=[]
  const take=async delta=>{
   if(delta){await p.mouse.wheel(0,Math.round(delta));await settle()}
   extra.push(await p.evaluate(inspect))
  }
  await take(target)
  for(let j=0;j<17&&extra.at(-1).y<state.range-1;j++)await take(small)
  const detail=timing.observe(extra,state)[risk.index]
  const last=extra.at(-1).y
  await p.waitForTimeout(150)
  await take(0)
  const held=extra.at(-1).y
  const back=Math.min(.6*state.height,held)
  if(back>1){await take(-back);await take(back)}
  const seam=extra.map(e=>[e.y,...[risk.index-1,risk.index].map(k=>e.parts[k]?.visibleMedia??0)])
  out.timing.detail={seam,index:risk.index,step:small,local:detail,stops:extra.map(e=>e.y),holdDrift:held-last,returnDelta:extra.at(-1).y-held}
  save('小步复查 '+risk.title,'观察',{交接样本_位置出入:seam.filter((s,j)=>j%5===0),局部范围:[extra[0].y,last],细步:small,局部重音:detail.focus,停驻漂移:held-last,大步回转差:extra.at(-1).y-held,提示:'复核同一对象在快慢两种阅读下是否可辨，停点相同不保证过程相同'})
 }
 // Keep the inherited local second pass. Also examine a shared image even when it is outside any chapter.
 try{
  const take=async dy=>{
   if(dy){await p.mouse.wheel(0,dy);await settle()}
   return await p.evaluate(inspect,registry)
  }
  const y=await p.evaluate(()=>scrollY)
  if(y>1)await take(-y)
  out.pace=await require('./rhythm.cjs').replayPace(p,frames,cut,state,rows,take)
  save('近看与全程','观察',out.pace.brief)
 }catch(e){save('近看与全程','未测',String(e.message).slice(0,140))}
 finally{await registry.dispose()}
 let stats=state.layout.map(e=>({title:e.title,form:e.form,full:null,down:[],up:[],weak:0,occluded:0,unknown:0,high:0,peak:0,examples:[],keys:new Set(),partial:false}))
 for(let k=0;k<frames.length;k++){
  const f=frames[k],prev=frames[k-1]
  for(const section of f.parts.filter(Boolean)){
   const z=stats[section.i],old=prev?.parts[section.i];if(!z)continue
   if(section.stride>1)z.partial=true
   if(k<cut&&section.art>=.98&&z.full===null)z.full=f.y
   if(!old)continue
   const index=new Map(old.items.map(v=>[v.j,v]));let moved=false
   for(const q of section.items){
    const a=index.get(q.j);if(!a||a.tag!==q.tag)continue
    const delta=Math.max(Math.hypot(q.doc-a.doc,q.x-a.x),Math.abs(q.w-a.w),Math.abs(q.h-a.h))
    const fade=Math.abs(q.alpha-a.alpha)
    if(delta<.02&&fade<.01&&a.paint===q.paint)continue
    if(q.group)continue
    if(Math.max(q.alpha,a.alpha)<.04||q.shade===0&&a.shade===0){z.occluded++;continue}
    if(q.unknown)z.unknown++
    if(delta<.75&&fade<.045&&a.paint===q.paint){z.weak++;continue}
    if(q.area<10)continue
    moved=true;z.keys.add(q.j)
    z.high=Math.max(z.high,Math.round(delta*10)/10)
    z.peak=Math.max(z.peak,Math.round(q.area*Math.max(q.alpha,a.alpha)*(q.shade??1)*1000/(state.width*state.height))/10)
    if(z.examples.length<4&&!z.examples.some(v=>v[0]===q.tag))z.examples.push([q.tag,f.y,Math.round(delta*10)/10,q.alpha,q.shade])
   }
   if(moved)(k<cut?z.down:z.up).push(f.y)
  }
 }
 let previous
 for(const [i,z] of stats.entries()){
  let first=z.down[0],end=z.down.at(-1),before=z.full!=null&&end<z.full
  const gap=first==null||previous==null?null:first-previous
  let flags=[]
  if(!z.down.length)flags.push('未捕获到明确运动')
  if(before)flags.push('接近全画前结束')
  if(z.peak>0&&z.peak<.3)flags.push('运动集中于细部')
  if(z.occluded)flags.push('有遮挡或透明样本')
  if(gap>state.height*.45)flags.push('两段间隔较长')
  if(z.partial)flags.push('分层抽样')
  save('阅读 '+(i+1)+' '+z.title,flags.some(f=>!['未捕获到明确运动','有遮挡或透明样本','分层抽样'].includes(f))?'复看':'观察',{提示:flags,入画:z.full,变化区间:[first,end],与前段间距:gap,正反取样:[z.down.length,z.up.length],最大相邻位移:z.high,最大单体框占屏估计:z.peak,弱变化:z.weak,遮挡:z.occluded,复杂合成:z.unknown,举例:z.examples.slice(0,2)})
  previous=end
  z.motion=z.keys.size;delete z.keys
 }
 out.structure=stats
 out.reading=frames.map(f=>({y:f.y,t:f.t,parts:f.parts.map(s=>s&&[s.art,s.items.length,s.count])}))
 const forms=stats.map(t=>t.form)
 save('章节关系',forms.some(f=>forms.filter(v=>v===f).length>=3)?'复看':'观察',forms)
 save('段内变化','观察','几何估计与曝光区间只提示复核。纯滚动、细微变换与透明遮挡分开。特殊合成及画布须另证。')
}
module.exports={book}
