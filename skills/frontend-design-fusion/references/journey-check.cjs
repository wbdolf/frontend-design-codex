// Pass a Playwright Page and ordered steps with act(page), check(page), name.
// Only use in isolated fixtures. Caller owns browser, cleanup and screenshots.
module.exports=async function journey(page,steps,onResult=()=>{}){
 if(!Array.isArray(steps)||!steps.length)throw Error('missing journey')
 const seen=new Set(),out=[]
 for(const step of steps){
  if(!step.name||seen.has(step.name)||typeof step.check!=='function')throw Error('each step needs a unique name and check')
  seen.add(step.name)
  const row={step:step.name,viewport:page.viewportSize(),pass:false}
  try{
   if(step.act)await step.act(page)
   const ok=await step.check(page)
   if(ok!==true)throw Error('check must return true after assertions')
   row.pass=true
  }finally{
   out.push(row)
   await onResult(row,page)
  }
 }
 return out
}
