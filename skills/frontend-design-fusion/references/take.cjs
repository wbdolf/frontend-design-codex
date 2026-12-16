// await require('./take.cjs')(page, {lamp:'#lamp'}, () => page.click('#go'), 900)
module.exports=async(page,selectors,action,ms=900)=>{
 if(!(ms>0&&ms<=60000))throw Error('duration')
 await page.evaluate(({selectors,ms})=>{
  const rows=[],start=performance.now()
  window.__fusionTake=new Promise(done=>{
   function frame(t){
    const row={t:t-start,y:scrollY,focus:document.activeElement?.id}
    for(const [key,s] of Object.entries(selectors)){
     const el=document.querySelector(s)
     if(!el){row[key]=null;continue}
     const {x,y,width,height}=el.getBoundingClientRect(),c=getComputedStyle(el)
     row[key]=[x,y,width,height,c.opacity,c.transform,c.backgroundColor]
    }
    rows.push(row)
    if(t-start<ms)requestAnimationFrame(frame);else done(rows)
   }
   requestAnimationFrame(frame)
  })
 },{selectors,ms})
 await action()
 return page.evaluate(()=>window.__fusionTake)
}
