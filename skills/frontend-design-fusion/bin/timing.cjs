'use strict'
// Estimate intervals and direction, not aesthetic quality. Never require motion.
const n=x=>Math.round(x*1000)/1000
function observe(frames,state){
 const H=state.height,W=state.width
 return state.layout.map((meta,i)=>{
  const history=[],minor=[],shared=[],internal=[],outside=[],tracks=new Map()
  let prior,first=null,full=null,stationary=0,uncertain=0,trimmed=false
  for(const f of frames){
   const v=f.parts[i];if(!v){prior=null;continue}
   const a=v.visibleMedia??v.art
   if(a>.01&&first===null)first=f.y
   if(a>=.98&&full===null)full=f.y
   if(prior&&f.y>prior.y){
    const old=new Map(prior.section.items.map(o=>[o.j,o]))
    const changed=[]
    for(const q of v.items){
     const p=old.get(q.j)
     if(!p||p.tag!==q.tag||q.group||Math.max(p.alpha,q.alpha)<.04)continue
     const visible=Math.max((q.shade??1)*q.alpha,(p.shade??1)*p.alpha)
     if(visible<.025)continue
     const move=Math.hypot(q.doc-p.doc,q.x-p.x)
     const size=Math.max(Math.abs(q.w-p.w),Math.abs(q.h-p.h))
     const fade=Math.abs(p.alpha-q.alpha)
     const paint=q.paint!==p.paint
     if(Math.max(move,size)<.04&&fade<.003&&!paint)continue
     const uncertainPaint=q.unknown||p.unknown||q.custom||q.shade===null&&q.vector
     const mass=Math.min(1,Math.max(q.ink??q.area,p.ink??p.area)/(H*W))*visible
     if(mass<=0)continue
     // A moving boundary can affect much less than the full bounding box.
     const span=Math.max(10,Math.min(q.w,q.h))
     const d=Math.min(1,(move+size*.5)/span+fade+(paint?.04:0))
     if(uncertainPaint)uncertain++
     const value=Math.sqrt(mass)*d*(uncertainPaint?.55:1)
     if(!paint&&move<.5&&size<.5&&fade<.02){minor.push(q.j);continue}
     if(q.media&&prior.section.frame&&v.frame){
      const [x,y,w,h,opacity]=v.frame,[u,t,r,b,oldAlpha]=prior.section.frame
      const residual=Math.hypot(q.x-x-(p.x-u)*w/Math.max(1,r),q.doc-y-(p.doc-t)*h/Math.max(1,b))
      const alphaDelta=Math.abs(q.alpha/Math.max(.01,opacity)-p.alpha/Math.max(.01,oldAlpha))
      if(residual<.8&&alphaDelta<.04&&!paint)shared.push(f.y)
      else internal.push(f.y)
     }else outside.push(f.y)
     const o={id:q.tag+'@'+q.j,y:f.y,before:prior.y,at:a,from:prior.visible,
      x:n(q.x/W),yNorm:n((q.doc-f.y)/H),weight:value,area:n(mass),paint:!!paint,
      change:n(Math.max(move,size)),fade:n(fade),estimate:!!uncertainPaint}
     if(!tracks.has(o.id))tracks.set(o.id,[])
     tracks.get(o.id).push(o);changed.push(o)
    }
    changed.sort((x,y)=>y.weight-x.weight)
    if(changed.length)history.push(changed[0]);else if(a>=.5)stationary+=f.y-prior.y
   }
   trimmed ||= v.stride>1
   prior={y:f.y,section:v,visible:a}
  }
  const rank=[...tracks.entries()].map(([id,x])=>({id,volume:x.reduce((s,k)=>s+k.weight,0),first:x[0].before,last:x.at(-1).y,count:x.length})).sort((a,b)=>b.volume-a.volume)
  const sum=history.reduce((s,k)=>s+k.weight,0)
  function quantile(frac){
   let s=0;for(const o of history){s+=o.weight;if(s>=sum*frac)return o}
   return null
  }
  const lo=quantile(.10),hi=quantile(.90),peak=history.reduce((a,b)=>a&&a.weight>b.weight?a:b,null)
  const lead=history[0],tail=history.at(-1),early=first==null||first<=0
  const start=lo?.before??null,stop=hi?.y??null
  const flags=[]
  if(lead){
   if(!early&&lead.from>=.68&&lead.before-first>=H*.11)flags.push('画面先到，变化后到')
   if(full!==null&&tail.y<=full)flags.push('完整可看时动作已收')
   if(full!==null&&hi.y<=full&&tail.y>full)flags.push('全画之后仅余尾段')
   if(stop-start<H*.26||peak.weight/sum>.55)flags.push('变化集中，快读可能略过')
   if(history.every(k=>k.area<.004))flags.push('变化偏局部')
  }
  const scope=shared.length&&!internal.length?'仅能确认整体变化，画内变化未证':internal.length?'有相对画框或外观变化':outside.length?'观察到画框外变化':'画内未测得'
  return {scope,wholeSteps:new Set(shared).size,relativeSteps:new Set(internal).size,exit:tail?.id,enter:lead?.id,index:i,title:meta.title,first,full,from:lead?.before??null,to:tail?.y??null,mediaBefore:lead?.from??null,mediaAfter:lead?.at??null,
   focus:[start,stop],peak:peak&&{at:peak.y,subject:peak.id,share:n(peak.weight/sum),x:peak.x,y:peak.yNorm},
   names:rank.slice(0,2).map(q=>q.id),quiet:stationary,flags,uncertain,trimmed,minor:minor.length,
   note:lead?'几何代理，非感知结论':'静读、未命中或不支持，先判意图',
   path:history.map(x=>[x.before,x.y,x.id,n(x.weight),x.from,x.at,x.estimate])}
 })
}
function emit(rows,state,save){
 let previous
 for(const r of rows){
  const hint={范围:r.scope,提示:r.flags.length?r.flags:r.note,初露:r.first,全幅:r.full,起动前可见比例:r.mediaBefore,变化:[r.from,r.to],主要区间:r.focus,峰:r.peak,估算不确定:r.uncertain}
  if(previous){
   const span=previous.focus[1]!==null&&r.focus[0]!==null?r.focus[0]-previous.focus[1]:null
   const dx=previous.peak&&r.peak?n(Math.abs(previous.peak.x-r.peak.x)):null
   r.join={previous:previous.title,distance:span,dx}
   hint.前段交接=[previous.exit,r.enter,span,dx]
   if(span!==null&&span>state.height*.38)r.flags.push('两次重音间请核对静读目的')
   if(dx!==null&&dx>.4)r.flags.push('落点横移较远')
   if(r.flags.length)hint.提示=r.flags
  }
  save('时序 '+(r.index+1)+' '+r.title,r.flags.length?'复看':'观察',hint)
  previous=r
 }
}
module.exports={observe,emit}
