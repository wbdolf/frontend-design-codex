// Evaluate in a rendered page. The host supplies semantic selectors per site.
// Only normalized rectangles and flags leave the page, never text or input.
module.exports=async function layoutTrace(selectors){
 const roles=['heading','subject','options','action']
 await document.fonts.ready
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 const root=document.documentElement
 const width=innerWidth,height=Math.max(innerHeight,root.scrollHeight)
 const regions={},issues=[]
 if(scrollX||scrollY)issues.push('scroll')
 if(root.scrollWidth>width+1)issues.push('overflow')
 for(const role of roles){
  const selector=selectors[role]
  if(typeof selector!=='string'||!selector)throw Error('Missing selector for '+role)
  const nodes=Array.from(document.querySelectorAll(selector))
  if(nodes.length!==1){issues.push(role+':count');continue}
  const el=nodes[0],box=el.getBoundingClientRect()
  let hidden=false
  for(let node=el;node;node=node.parentElement){
   const s=getComputedStyle(node)
   if(s.visibility==='hidden'||s.display==='none'||+s.opacity===0)hidden=true
  }
  if(hidden||box.width<2||box.height<2){issues.push(role+':hidden');continue}
  if(box.left< -1||box.right>width+1||box.top< -1||box.bottom>height+1)issues.push(role+':edge')
  const round=x=>+Math.max(0,Math.min(1,x)).toFixed(6)
  regions[role]=[round(box.left/width),round(box.top/height),round(box.right/width),round(box.bottom/height)]
 }
 return {width,viewport:innerHeight,height,regions,issues}
}
