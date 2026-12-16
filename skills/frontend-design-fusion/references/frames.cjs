const {audit}=require('./visible.cjs')
exports.inspect=async page=>{
 const range=page.locator('input[type=range]').first()
 const readings=[]
 const meta=await page.evaluate(()=>({shapes:document.querySelectorAll('[data-shape]').length,subjects:[...document.querySelectorAll('[data-plan]')].map(e=>e.dataset.subject)}))
 let old=await range.inputValue()
 try{for(let p of [0,.25,.5,.75,1,.5]){
 await range.evaluate((e,p)=>{e.value=Number(e.min||0)+p*(Number(e.max||100)-Number(e.min||0));e.dispatchEvent(new Event('input',{bubbles:true}))},p)
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 readings.push({p,...await audit(page)})
 }}finally{await range.evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},old)}
 let n=meta.subjects.length
 return {meta,readings,review:meta.shapes>=3&&n>=3&&!!meta.subjects[0]&&new Set(meta.subjects).size===1&&readings.every(a=>a.readyForReview&&a.repeats.length<n*(n-1)/2)}
}
