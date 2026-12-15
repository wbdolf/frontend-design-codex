// Same-document, disposable fixtures only. Conservatively detect actor bounds over
// actual text fragments at paint opportunities. Inspect samples for stacking and alpha.
module.exports=async function crossing(page,{fixture,trigger,actor,protect,ms=750}={}){
 if(fixture!==true||![trigger,actor,protect].every(s=>typeof s==='string'&&s.trim())||!Number.isFinite(ms)||ms<50||ms>5000)throw TypeError('Expected local fixture and selectors, 50–5000 ms')
 const control=page.locator(trigger)
 if(await control.count()!==1||!await control.isVisible()||!await control.isEnabled())throw Error('Expected one visible enabled control')
 const key='__crossing_'+Math.random().toString(36).slice(2)
 try{
  await page.evaluate(({trigger,actor,protect,ms,key})=>{
   const target=document.querySelector(trigger),all=s=>[...document.querySelectorAll(s)]
   if(!target||!all(protect).length)throw Error('No trigger or protected elements')
   all(actor)
   const rows=[]
   const shown=e=>{
    if(!e.getClientRects().length||getComputedStyle(e).visibility!=='visible')return false
    let alpha=1
    for(let n=e;n;n=n.parentElement)alpha*=+getComputedStyle(n).opacity
    return alpha>=.1
   }
   let id,resolve
   const done=new Promise(r=>resolve=r)
   const run=e=>{
    if(!e.composedPath().includes(target))return
    removeEventListener('click',run,true)
    const start=performance.now()
    function frame(){
     const bodies=all(actor).filter(shown).map(n=>n.getBoundingClientRect())
     const labels=[]
     for(const el of all(protect)){
      const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
      for(let node;node=walk.nextNode();){
       if(!node.nodeValue.trim()||!shown(node.parentElement))continue
       const range=document.createRange();range.selectNodeContents(node)
       for(const box of range.getClientRects())if(box.width&&box.height)labels.push(box)
      }
     }
     let area=0
     for(const b of bodies)for(const l of labels){
      const w=Math.min(b.right,l.right,innerWidth)-Math.max(b.left,l.left,0)
      const h=Math.min(b.bottom,l.bottom,innerHeight)-Math.max(b.top,l.top,0)
      if(w>0&&h>0)area=Math.max(area,w*h)
     }
     const t=performance.now()-start
     rows.push({t,actors:bodies.length,labels:labels.length,area})
     if(t<ms)id=requestAnimationFrame(frame)
     else resolve(rows)
    }
    id=requestAnimationFrame(frame)
   }
   addEventListener('click',run,true)
   const timer=setTimeout(()=>resolve(null),ms+4500)
   window[key]={done,dispose(){removeEventListener('click',run,true);clearTimeout(timer);cancelAnimationFrame(id)}}
  },{trigger,actor,protect,ms,key})
  await control.click({timeout:2500})
  const rows=await page.evaluate(key=>window[key]?.done,key)
  if(!rows)throw Error('Missing click trace')
  const sampled=rows.filter(r=>r.actors&&r.labels)
  return {tested:sampled.length,overlaps:sampled.filter(r=>r.area>0).length,peak:sampled.length?Math.max(...sampled.map(r=>r.area)):null,rows}
 }finally{await page.evaluate(k=>{window[k]?.dispose();delete window[k]},key).catch(()=>{})}
}
