// Pass a Playwright page with a range input. The caller supplies paths via capture.
module.exports=async function sample(page,capture,selector='input[type=range]'){
 const input=page.locator(selector)
 if(await input.count()!==1)throw Error('Expected one timeline')
 const rows=[]
 for(const [i,t] of [0,.25,.5,.75,1,.5,0].entries()){
  const progress=await input.evaluate((e,t)=>{
   const a=Number(e.min||0),b=Number(e.max||100)
   e.value=String(a+(b-a)*t)
   e.dispatchEvent(new Event('input',{bubbles:true}))
   e.dispatchEvent(new Event('change',{bubbles:true}))
   return (Number(e.value)-a)/(b-a)
  },t)
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  await capture(page,i,progress)
  rows.push({i,t,progress})
 }
 return rows
}
