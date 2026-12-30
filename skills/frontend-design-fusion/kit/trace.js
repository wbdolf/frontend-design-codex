/* Track actual presented states. One window = one intentional movement. */
;(function(root){
'use strict'
function inspect(rows,{tolerance=.001,maxShare=.45,gap=80,reduce=false}={}){
 if(!Array.isArray(rows)||rows.length<2)throw Error('Need a before and an after sample')
 const width=rows[0].length
 if(width<2||rows.some((r,i)=>!Array.isArray(r)||r.length!==width||!r.every(Number.isFinite)||i&&r[0]<=rows[i-1][0]))throw TypeError('Use [timeMs,...coordinates] with increasing time')
 const deltas=rows.slice(1).map(([t,...x],i)=>({dt:t-rows[i][0],step:Math.hypot(...x.map((v,j)=>v-rows[i][j+1])),index:i+1}))
 const travel=deltas.reduce((n,r)=>n+r.step,0),peak=deltas.reduce((a,b)=>a.step>=b.step?a:b)
 const maxGap=deltas.reduce((n,r)=>Math.max(n,r.dt),0)
 const share=travel?peak.step/travel:0,flags=[]
 if(!reduce){
  if(travel<=tolerance)flags.push('no-motion')
  if(share>maxShare)flags.push('concentrated-step')
  if(maxGap>gap)flags.push('sampling-gap')
 }else if(deltas.filter(x=>x.step>tolerance).length>1)flags.push('motion-under-reduce')
 return {samples:rows.length,travel,maxGap,share,peak,flags}
}
function capture(read,ms=1000){
 if(!(Number.isFinite(ms)&&ms>0))throw RangeError('duration')
 const rows=[],start=performance.now()
 return new Promise((resolve,reject)=>{
  function tick(){
   try{
    const now=performance.now()-start
    if(!rows.length||now>rows.at(-1)[0])rows.push([now,...read()])
    if(now>=ms)resolve(rows)
    else requestAnimationFrame(tick)
   }catch(e){reject(e)}
  }
  tick()
 })
}
const api={inspect,capture}
if(typeof module==='object'&&module.exports)module.exports=api
else root.OmegaTrace=api
})(globalThis)
