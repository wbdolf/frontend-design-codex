module.exports=({selector,expected})=>{
 const items=[]
 for(const el of document.querySelectorAll(selector)){
  const b=el.getBoundingClientRect()
  if(!b.width||!b.height||b.right<=0||b.bottom<=0||b.left>=innerWidth||b.top>=innerHeight||getComputedStyle(el).visibility!=='visible')continue
  let hidden=false
  for(let p=el;p;p=p.parentElement)if(+getComputedStyle(p).opacity===0)hidden=true
  if(!hidden)items.push({name:el.textContent.trim(),x:b.x+b.width/2,y:b.y+b.height/2})
 }
 const mismatches=Object.entries(expected).filter(([k,n])=>items.filter(o=>o.name===k).length!==n)
 return {items,mismatches,review:!!mismatches.length}
}
