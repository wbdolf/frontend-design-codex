// Optional classic script. Dedicated handle only. No global gesture suppression.
function bindGesture(el, {begin,preview,commit,rollback}){
  const events=new AbortController(), opt={signal:events.signal}
  let active=null
  function finish(e,ok=false){
    const a=active
    if(!a)return
    active=null
    try{if(el.hasPointerCapture(a.id))el.releasePointerCapture(a.id)}
    finally{(ok?commit:rollback)(a.snapshot,e)}
  }
  const cancel=e=>finish(e,false)
  const same=e=>active&&active.id===e.pointerId
  window.addEventListener('pointerdown',e=>{
    if(active&&!same(e))cancel(e)
  },{...opt,capture:true})
  el.addEventListener('pointerdown',e=>{
    if(active||!e.isPrimary||e.button!==0)return
    const snapshot=begin(e)
    if(snapshot===undefined)return
    active={id:e.pointerId,snapshot}
    try{el.setPointerCapture(e.pointerId)}
    catch{cancel(e)}
  },opt)
  el.addEventListener('pointermove',e=>{if(same(e))preview(active.snapshot,e)},opt)
  el.addEventListener('pointerup',e=>{if(same(e))finish(e,true)},opt)
  for(const key of ['pointercancel','lostpointercapture'])
    el.addEventListener(key,e=>{if(same(e))cancel(e)},opt)
  window.addEventListener('blur',cancel,opt)
  window.addEventListener('keydown',e=>{if(e.key==='Escape')cancel(e)},opt)
  document.addEventListener('visibilitychange',e=>{if(document.hidden)cancel(e)},opt)
  function dispose(){events.abort();cancel()}
  dispose.cancel=cancel
  return dispose
}
