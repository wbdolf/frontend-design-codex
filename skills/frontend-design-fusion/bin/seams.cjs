// Rows [milliseconds, state, ...numeric observations]. Preserve units and gaps.
'use strict'
module.exports=function seams(rows){
  if(!Array.isArray(rows)||rows.length<2)throw Error('need adjacent samples')
  const edges=[],peaks=[]
  rows.forEach((r,i)=>{
    if(!Array.isArray(r)||r.length<3||r.length!==rows[0].length||
       !['string','boolean','number'].includes(typeof r[1])||
       !Number.isFinite(r[0])||!r.slice(2).every(Number.isFinite))throw Error('bad sample '+i)
    if(!i)return
    const a=rows[i-1],dt=r[0]-a[0]
    if(dt<0)throw Error('out of order')
    const delta=r.slice(2).map((n,k)=>n-a[k+2])
    if(a[1]!==r[1])edges.push({index:i,dt,delta,around:rows.slice(Math.max(0,i-2),i+2)})
    delta.forEach((v,k)=>{
      if(!peaks[k]||Math.abs(v)>Math.abs(peaks[k].delta))peaks[k]={index:i,dt,delta:v}
    })
  })
  return {edges,peaks}
}
