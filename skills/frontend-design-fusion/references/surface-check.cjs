// Read-only DOM snapshot for explicitly selected local fixtures. No interaction or text.
module.exports=function probe({fixture,targets}={}){
  if(fixture!==true||!targets||typeof targets!=='object'||Array.isArray(targets)||!Object.keys(targets).length)throw Error('Missing fixture or targets')
  const viewport=document.compatMode==='BackCompat'&&document.body?document.body:document.documentElement
  const width=viewport.clientWidth,height=viewport.clientHeight
  const records=Object.entries(targets).map(([key,selector])=>{
    if(typeof selector!=='string'||!selector.trim())throw Error('Missing selector')
    const nodes=document.querySelectorAll(selector)
    if(nodes.length!==1)throw Error('Expected one target: '+key)
    const el=nodes[0],rect=el.getBoundingClientRect()
    const x=Math.max(0,rect.left),y=Math.max(0,rect.top),w=Math.max(0,Math.min(width,rect.right)-x),h=Math.max(0,Math.min(height,rect.bottom)-y)
    let displayed=!!el.getClientRects().length&&getComputedStyle(el).visibility==='visible'
    for(let p=el;p;p=p.parentElement)if(Number(getComputedStyle(p).opacity)===0)displayed=false
    const hits=w&&h?[.2,.5,.8].map(n=>el.contains(document.elementFromPoint(x+n*w,y+.5*h))):[]
    return [key,{box:[rect.left,rect.top,rect.width,rect.height],displayed,viewportIntersection:w*h/Math.max(1,width*height),hits}]
  })
  return {width,height,items:Object.fromEntries(records)}
}
