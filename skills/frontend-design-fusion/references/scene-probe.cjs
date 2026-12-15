// Playwright Page + selector for the set of visible, distinct action targets.
// Call immediately after switching a scene, then again after transitions settle.
module.exports = async function probe(page,selector,expected,min=44){
 const result=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>{
  const {left,top,width,height,right,bottom}=n.getBoundingClientRect()
  return {label:n.getAttribute('aria-label')||n.innerText, width,height,left,top,right,bottom,
    inView:left>=0&&top>=0&&right<=innerWidth&&bottom<=innerHeight,
    hit:n.contains(document.elementFromPoint(left+width/2,top+height/2))}
 }))
 const problems=[]
 if(result.length!==expected)problems.push('unexpected number of controls')
 result.forEach((a,i)=>{
  if(!a.hit||!a.inView||Math.min(a.width,a.height)<min)problems.push('inspect target '+i)
  result.slice(0,i).forEach((b,j)=>{
   if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)problems.push('inspect overlap '+i+' '+j)
  })
 })
 return {result,problems}
}
