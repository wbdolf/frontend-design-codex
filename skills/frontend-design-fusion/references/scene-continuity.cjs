// For Playwright. Pass named steps whose actions wait for their actual end states.
module.exports=async function continuity(page, selector, steps){
 const original=await page.locator(selector).elementHandle()
 if(!original)throw Error('Missing scene')
 try{
  for(const [name,action] of steps){
   await action()
   if(!await page.locator(selector).evaluate((el,initial)=>el===initial&&el.isConnected,original))
    throw Error('Scene replaced during '+name)
  }
 }finally{await original.dispose()}
}
