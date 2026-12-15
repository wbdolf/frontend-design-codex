// Inspect a same-document transition on a disposable local fixture. Synthetic
// click only. Read DOM geometry at paint opportunities, never infer frame rate,
// z order, contrast or beauty. Verify findings against real captured frames.
module.exports=async function visibleFacts(page,{trigger,fact,actor='',ms=480,fixture=false}={}){
 if(fixture!==true||!trigger||!fact)throw TypeError('Disposable fixture, trigger and fact required')
 if(!Number.isFinite(ms)||ms<50||ms>5000)throw RangeError('Expected 50–5000 ms')
 return page.evaluate(async({trigger,fact,actor,ms})=>{
  const nodes=sel=>[...document.querySelectorAll(sel)]
  const controls=nodes(trigger),el=controls[0]
  if(controls.length!==1||el.matches(':disabled,[aria-disabled=true]')||el.closest('[hidden],[inert]')||!el.getClientRects().length)throw Error('Expected one ready trigger')
  const intersect=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))
  const viewport={left:0,top:0,right:innerWidth,bottom:innerHeight}
  function box(n){
   const r=n.getBoundingClientRect()
   if(!r.width||!r.height||getComputedStyle(n).visibility!=='visible')return
   let alpha=1
   for(let m=n;m;m=m.parentElement)alpha*=Number(getComputedStyle(m).opacity)
   const round=n=>Math.round(n*1000)/1000
   return {n,r,alpha:round(alpha),inView:round(intersect(r,viewport)/(r.width*r.height))}
  }
  function sample(){
   const actors=actor?nodes(actor).map(box).filter(x=>x&&x.alpha>0):[]
   return nodes(fact).map(box).filter(Boolean).map(({n,r,alpha,inView})=>({
    name:n.id||n.className?.baseVal||String(n.className),alpha,inView,
    rect:[r.left,r.top,r.width,r.height].map(Math.round),
    overlap:Math.round(1000*Math.max(0,...actors.filter(a=>!a.n.contains(n)&&!n.contains(a.n)).map(a=>intersect(r,a.r)/(r.width*r.height))))/1000
   }))
  }
  const before=sample(),frames=[],start=performance.now()
  el.click()
  await new Promise((resolve,reject)=>{
   let token
   const stop=setTimeout(()=>{cancelAnimationFrame(token);reject(Error('No frame within budget'))},ms+2000)
   function frame(){
    try{
     const t=Math.round(performance.now()-start)
     frames.push({t,items:sample()})
     if(t<ms)token=requestAnimationFrame(frame)
     else{clearTimeout(stop);resolve()}
    }catch(e){clearTimeout(stop);reject(e)}
   }
   token=requestAnimationFrame(frame)
  })
  return {trigger,fact,actor,ms,before,frames}
 },{trigger,fact,actor,ms})
}
