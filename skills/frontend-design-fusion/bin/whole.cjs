'use strict'
// Join the measured local events along a single scroll axis. Retain unknown coverage.
function view(rows,frames,state){
 const H=state.height
 const cover=(f,i)=>f.parts[i]?.visibleMedia??f.parts[i]?.art??0
 const active=rows.map(row=>new Map(row.path.map(x=>[x[1],x])))
 const transitions=[]
 const trajectory=rows.map((r,i)=>{
  const seen=frames.filter(f=>cover(f,i)>.08)
  const marks=r.path.filter(x=>x[5]>.08||x[4]>.08)
  const peak=r.peak
  const phase=peak&&seen.length>1?Math.round((peak.at-seen[0].y)*100/(seen.at(-1).y-seen[0].y||1)):null
  if(i){
   const shared=frames.filter(f=>Math.min(cover(f,i-1),cover(f,i))>.08)
   const prev=rows[i-1],from=prev.path.filter(x=>x[5]>.08||x[4]>.08).at(-1),to=marks[0]
   const region=from&&to?frames.filter(f=>f.y>=Math.min(from[1],to[0])&&f.y<=Math.max(from[1],to[0])):[]
   const gap=from&&to?to[0]-from[1]:null
   const ambient=region.filter(f=>f.surround?.some(v=>v[1]!==null)).length
   transitions.push({from:prev.title,to:r.title,out:from?.[2],in:to?.[2],distance:gap,viewports:gap===null?null:Math.round(gap/H*100)/100,
    shared:shared.length?[shared[0].y,shared.at(-1).y]:null,cochange:shared.filter(f=>active[i-1].has(f.y)&&active[i].has(f.y)).length,
    uncertain:!!(from?.[6]||to?.[6]||prev.trimmed||r.trimmed),sampleCount:region.length,ambient})
  }
  return {section:r.title,peakAt:peak?.at,peakFractionPct:phase,subject:peak?.subject,screen:peak?[peak.x,peak.y]:null,range:marks.length?[marks[0][0],marks.at(-1)[1]]:null,scope:r.scope}
 })
 const global=[]
 for(let i=1;i<frames.length;i++){
  const last=new Map(frames[i-1].surround||[])
  const delta=(frames[i].surround||[]).filter(([k,v])=>v!==null&&last.has(k)&&last.get(k)!==v).map(([k])=>k)
  if(delta.length)global.push([frames[i].y,delta])
 }
 const globalRange=global.length?[global[0][0],global.at(-1)[0]]:null
 const span=[frames[0]?.y,frames.at(-1)?.y,state.range]
 const changes=transitions.map(z=>[z.out??null,z.in??null,z.distance,z.shared,z.cochange])
 const brief={已走与总长:span,章节与峰值位置:trajectory.map(z=>[z.section,z.peakAt??null,z.screen,z.peakFractionPct]),衔接_出入对象_间隔_共视_同变次数:changes,全局样式变动范围:globalRange,提示:'空值为未测得。峰值是几何候选。正间距可能是阅读时间，重叠也可能竞争。'}
 return {span,trajectory,transitions,global,brief}
}
module.exports={view}
