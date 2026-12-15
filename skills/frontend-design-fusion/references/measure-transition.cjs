// A caller supplies an action returning a ViewTransition. Run from the browser context.
// Do not await the action before measuring. An interrupted transition may reject ready.
async function sampleTransition(action){
 const start=performance.now(),vt=action()
 if(!vt?.ready)return {status:'unavailable'}
 try{await vt.ready}catch{return {status:'interrupted'}}
 let raf;const frames=[],ready=performance.now()
 function tick(t){frames.push(t);raf=requestAnimationFrame(tick)}
 raf=requestAnimationFrame(tick)
 try{await vt.finished}finally{cancelAnimationFrame(raf)}
 return {status:'finished',readyMs:ready-start,totalMs:performance.now()-start,frames:frames.length,
 maxGapMs:frames.length>1?Math.max(...frames.slice(1).map((x,i)=>x-frames[i])):null}
}
module.exports=sampleTransition
