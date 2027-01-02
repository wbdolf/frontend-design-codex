'use strict'
// Local change, dwell and reversal in screen space. No ranking of works or recommendation to edit.
const round=x=>Math.round(x*1000)/1000
const amount=m=>m?m.exposure??m.area:0
const main=f=>f.subjects?.filter(m=>amount(m)>.007).sort((a,b)=>amount(b)-amount(a))[0]
const key=f=>main(f)?.label||null
const mass=f=>round((f.subjects||[]).reduce((a,b)=>a+amount(b),0))
function contrast(a,b,state){
 const prev=new Map((a.subjects||[]).map(m=>[m.id,m])),next=new Map((b.subjects||[]).map(m=>[m.id,m]))
 const changes=[]
 for(const id of new Set([...prev.keys(),...next.keys()])){
  const x=prev.get(id),y=next.get(id)
  const v=Math.max(amount(x),amount(y))
  if(v<.008)continue
  // A static object entering the viewport, or one simply pinned in place, is not animation.
  if(!x||!y){
   const visible=x||y
   if(visible.interior)changes.push({id,reason:'出现或离开',weight:v,uncertain:true})
   continue
  }
  const dy=b.y-a.y,doc=y.cy-x.cy
  const delta=Math.min(Math.abs(doc),Math.abs(doc-dy))
  const d=Math.max(Math.abs(x.cx-y.cx),Math.abs(x.w-y.w),Math.abs(x.h-y.h),delta)
  const alpha=Math.abs(x.opacity-y.opacity),clip=Math.abs((x.reveal??1)-(y.reveal??1))
  const paint=x.style!==y.style
  if(d<1&&alpha<.016&&clip<.012&&!paint)continue
  changes.push({id,reason:clip>.012?'裁切':alpha>.016?'透明':d>=1?'几何':'样式',weight:round(v*Math.max(clip,alpha,Math.min(1,d/Math.max(1,state.height*.2)),paint ? .025 : 0)),uncertain:x.uncertain||y.uncertain})
 }
 return changes.sort((a,b)=>b.weight-a.weight)
}
function inspectPace(frames,state,rows=[]){
 const height=state.height,steps=[],spans=[]
 for(let i=1;i<frames.length;i++){
  const a=frames[i-1],b=frames[i]
  if(b.y<=a.y)continue
  const changes=contrast(a,b,state)
  const s={from:a.y,to:b.y,prior:key(a),next:key(b),amount:[mass(a),mass(b)],changes,energy:round(changes.reduce((sum,e)=>sum+e.weight,0))}
  steps.push(s)
  if(!changes.length)continue
  let run=spans.at(-1)
  if(!run||run.end!==a.y){run={begin:a.y,end:b.y,first:s.prior,last:s.next,peak:s,phases:[],uncertain:false};spans.push(run)}
  run.end=b.y;run.last=s.next
  if(s.energy>run.peak.energy)run.peak=s
  run.phases.push(s)
  run.uncertain ||= changes.some(e=>e.uncertain)
 }
 const episodes=spans.map((r,i)=>{
  const sum=r.phases.reduce((a,v)=>a+v.energy,0)
  const last=i?spans[i-1].end:frames[0].y
  return {range:[r.begin,r.end],gap:r.begin-last,after:(spans[i+1]?.begin??frames.at(-1).y)-r.end,
   actors:[r.first,r.last],peak:r.peak.to,kind:r.peak.changes[0]?.reason,share:sum?round(r.peak.energy/sum):null,
   count:r.phases.length,uncertain:r.uncertain}
 })
 // Compare an interior loss against its own shoulders, not an absolute brightness threshold.
 const dips=[]
 let lastLow=-2
 for(let i=1;i<frames.length-1;i++){
  const f=frames[i],m=mass(f)
  if(m>mass(frames[i-1])||m>mass(frames[i+1]))continue
  const window=frames.filter(g=>Math.abs(g.y-f.y)<=height*.48)
  const l=Math.max(0,...window.filter(g=>g.y<f.y).map(mass))
  const r=Math.max(0,...window.filter(g=>g.y>f.y).map(mass))
  if(Math.min(l,r)>.06&&m<Math.min(l,r)*.32){
   // Adjacent samples in one continuous trough describe a single event.
   if(i!==lastLow+1)dips.push([f.y,l,m,r])
   else{
    const d=dips.at(-1)
    if(m<d[2]){d[0]=f.y;d[2]=m}
    d[3]=Math.max(d[3],r)
   }
   lastLow=i
  }
 }
 const ordered=[...episodes].sort((a,b)=>Number(b.actors[0]!==b.actors[1])-Number(a.actors[0]!==a.actors[1])||(b.share||0)-(a.share||0))
 const local=rows.find(r=>r.peak&&r.flags?.length)
 const pivot=dips[0]?.[0]??local?.peak.at??ordered[0]?.peak
 const brief={滚动范围:[frames[0].y,frames.at(-1).y,state.range],
  局部_全幅_主要区间_收势:rows.slice(0,7).map(r=>[r.title.slice(0,14),r.full,r.focus,r.to]),
  可见变化_起止_前后静程_重音点_估计集中度_主图起止:episodes.slice(0,7).map(r=>[r.range,[r.gap,r.after],r.peak,r.share,r.actors]),
  面积低谷_位置和前中后:dips.slice(0,3),边界:'滚动像素。静程仅指未测得主体属性变化。面积为裁切和透明几何估算，不含像素合成。留白、硬切、静读均可合理。'}
 return {steps,episodes,dips,pivot,brief}
}
async function replayPace(p,frames,cut,state,rows,sample){
 const data=inspectPace(frames.slice(0,cut),state,rows)
 const {pivot}=data
 if(!Number.isFinite(pivot)||frames.at(-1).y>2)return data
 const step=Math.max(4,Math.round(state.height*.015)),micro=[]
 const take=async delta=>{micro.push(await sample(delta))}
 await take(Math.max(0,Math.round(pivot-step*8)))
 for(let j=0;j<11&&micro.at(-1).y<state.range-1;j++)await take(step)
 const stop=micro.at(-1)
 await p.waitForTimeout(190);await take(0)
 const held=micro.at(-1),shift=Math.min(held.y,step*7)
 if(shift>0){await take(-shift);await take(held.y-micro.at(-1).y)}
 const back=micro.at(-1)
 const check=(a,b)=>Math.abs(a.y-b.y)>2?null:contrast(a,b,state).map(x=>[x.id,x.reason])
 data.detail={request:pivot,frames:micro.map(f=>({y:f.y,top:key(f),area:mass(f),subjects:f.subjects})),hold:check(stop,held),return:check(held,back)}
 data.brief.细走_位置主图面积= data.detail.frames.filter((_,i)=>i%3===0||i>=micro.length-4).map(x=>[x.y,x.top,x.area])
 data.brief.停住和折返后属性差异_空值为位置不符=[data.detail.hold,data.detail.return]
 return data
}
module.exports={contrast,inspectPace,replayPace}
