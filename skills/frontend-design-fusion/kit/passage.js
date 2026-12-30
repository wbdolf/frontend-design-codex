/* Inspect authored landmarks in projected view coordinates. A diagnostic list,
   not a quality score. Caller supplies identity, visibility and frame times. */
;(function(root){
'use strict'
function ids(t){return Object.keys(t).sort()}
function point(seq,label){
 if(!seq||typeof seq!=='object'||Array.isArray(seq)||![seq.x,seq.y,seq.span].every(Number.isFinite)||seq.span<0||typeof seq.visible!=='boolean')throw TypeError('Invalid location '+label)
}
const ranges=(rows,predicate)=>{
 const out=[]
 let open=null
 rows.forEach((r,j)=>{
  if(predicate(r,j)){
   if(!open){open={from:r.ms,to:r.ms,count:0};out.push(open)}
   open.to=r.ms;open.count++
  }else open=null
 })
 return out
}
function read(rows,{minSpan=2,travelEpsilon=.5,gapMs=50}={}){
 if(![minSpan,travelEpsilon,gapMs].every(n=>Number.isFinite(n)&&n>=0)||gapMs===0)throw RangeError('positive gap and nonnegative distances')
 if(!Array.isArray(rows)||rows.length<2)throw TypeError('Provide adjacent observations')
 let names
 rows.forEach((row,i)=>{
  if(!row||!Number.isFinite(row.ms)||i&&row.ms<=rows[i-1].ms||!row.marks||typeof row.marks!=='object'||Array.isArray(row.marks))throw TypeError('Timeline or mark map')
  const a=ids(row.marks)
  if(!a.length||names&&JSON.stringify(names)!==JSON.stringify(a))throw TypeError('Keep all material ids. Mark a hidden one as invisible.')
  names=a
  names.forEach(k=>point(row.marks[k],k))
 })
 const present=p=>p.visible&&p.span>minSpan
 const tracks=Object.fromEntries(names.map(name=>{
  const mark=i=>rows[i].marks[name]
  let movement=0,visibleTravel=0,count=0,maxStep=null,maxRatio=null
  const concealed=r=>!present(r.marks[name])
  for(let j=0;j<rows.length;j++){
   const b=mark(j)
   if(present(b))count++
   if(!j)continue
   const a=mark(j-1),distance=Math.hypot(b.x-a.x,b.y-a.y)
   movement+=distance
   if(present(a)&&present(b)){
    visibleTravel+=distance
    const from=rows[j-1].ms,to=rows[j].ms
    const ratio=distance/Math.min(a.span,b.span)
    if(!maxStep||distance>maxStep.distance)maxStep={from,to,distance}
    if(!maxRatio||ratio>maxRatio.ratio)maxRatio={from,to,ratio}
   }
  }
  return [name,{samples:rows.length,usable:count,gaps:ranges(rows,concealed),movement,visibleTravel,maxStep,maxRatio,
   fewVisible:count<2,still:count>=2&&visibleTravel<=travelEpsilon,hiddenOnly:movement>travelEpsilon&&visibleTravel<=travelEpsilon}]
 }))
 const empty=r=>!names.some(k=>present(r.marks[k]))
 const gaps=rows.slice(1).flatMap((r,i)=>r.ms-rows[i].ms>gapMs?[{from:rows[i].ms,to:r.ms}]:[])
 return {tracks,empty:ranges(rows,empty),sampling:gaps}
}
function observe(probe,ms=1200,raf=root.requestAnimationFrame?.bind(root)){
 if(typeof probe!=='function'||typeof raf!=='function'||!Number.isFinite(ms)||ms<=0)throw TypeError('Provide a probe, duration, requestAnimationFrame')
 return new Promise((resolve,reject)=>{
  let start=null
  const rows=[]
  function frame(time){
   try{
    if(!Number.isFinite(time))throw TypeError('Frame timestamp')
    if(start===null)start=time
    if(!rows.length||time-start>rows.at(-1).ms){
     const marks=probe()
     if(!marks||Array.isArray(marks)||typeof marks!=='object')throw TypeError('Mark map')
     const copy=Object.fromEntries(ids(marks).map(id=>{point(marks[id],id);const {x,y,span,visible}=marks[id];return [id,{x,y,span,visible}]}))
     rows.push({ms:time-start,marks:copy})
    }
    if(time-start>=ms){read(rows);resolve(rows)}else raf(frame)
   }catch(e){reject(e)}
  }
  raf(frame)
 })
}
const api=Object.freeze({read,observe})
if(typeof module==='object'&&module.exports)module.exports=api
else root.OmegaPassage=api
})(globalThis)
