// Run with page.evaluate(sampleFrames, { durationMs: 30000 }). Interact separately.
module.exports = async function sampleFrames({durationMs=30000,thresholdMs=33.5}={}){
 if(!Number.isFinite(durationMs)||durationMs<=0||!Number.isFinite(thresholdMs)||thresholdMs<=0)throw Error('Invalid sample settings')
 const intervals=[],tasks=[],start=performance.now()
 let previous,raf,watchdog,finish
 const hasLongTasks=window.PerformanceObserver?.supportedEntryTypes?.includes('longtask')
 const observer=hasLongTasks?new PerformanceObserver(entries=>tasks.push(...entries.getEntries())):null
 observer?.observe({type:'longtask'})
 const hidden=()=>{if(document.hidden)finish('hidden')}
 const outcome=await new Promise(resolve=>{
  finish=resolve
  if(document.hidden)return resolve('hidden')
  document.addEventListener('visibilitychange',hidden)
  watchdog=setTimeout(()=>resolve('timeout'),durationMs+3000)
  function frame(t){
   if(previous!==undefined)intervals.push(t-previous)
   previous=t
   if(t-start>=durationMs)return resolve('complete')
   raf=requestAnimationFrame(frame)
  }
  raf=requestAnimationFrame(frame)
 })
 document.removeEventListener('visibilitychange',hidden)
 clearTimeout(watchdog);cancelAnimationFrame(raf)
 if(observer){tasks.push(...observer.takeRecords());observer.disconnect()}
 const sorted=intervals.slice().sort((a,b)=>a-b)
 const q=p=>sorted.length?+sorted[Math.ceil(p*sorted.length)-1].toFixed(2):null
 return {outcome,durationMs,elapsedMs:Math.round(performance.now()-start),intervals:intervals.length,
  p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),thresholdMs,over:intervals.filter(t=>t>thresholdMs).length,
  longTasks:observer?tasks.map(e=>+e.duration.toFixed(2)):null}
}
