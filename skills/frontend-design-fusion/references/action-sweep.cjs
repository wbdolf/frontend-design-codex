// Inspect an existing state. No clicks, scrolling or storage changes.
module.exports=async function sweep(page,selectors,{widths=[320,360,390,600,768,960,1147,1280,1440],height=745,full=[],settle=60}={}){
 const start=page.viewportSize(), rows=[]
 if(!start||!selectors.length||full.some(s=>!selectors.includes(s)))throw Error('Use an emulated viewport and named targets')
 try {
 for(const width of widths){
  await page.setViewportSize({width,height})
  await page.waitForTimeout(settle)
  rows.push(await page.evaluate(async({selectors,full})=>{
   await document.fonts.ready
   const issues=[],boxes={},W=document.documentElement.clientWidth,H=innerHeight
   if(document.documentElement.scrollWidth>W+1)issues.push('page overflow')
   for(const s of selectors){
    const nodes=document.querySelectorAll(s)
    if(nodes.length!==1){issues.push(s+' count '+nodes.length);continue}
    const e=nodes[0],r=e.getBoundingClientRect()
    boxes[s]=[r.x,r.y,r.width,r.height].map(Math.round)
    if(!r.width||!r.height||!e.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true})&&e.checkVisibility)issues.push(s+' hidden')
    if(r.left<-.5||r.right>W+.5||e.scrollWidth>e.clientWidth+1&&e.clientWidth)issues.push(s+' width')
    if(full.includes(s)&&(r.top<0||r.bottom>H))issues.push(s+' outside')
    for(const [a,b] of [[.5,.5],[.15,.5],[.85,.5],[.5,.2],[.5,.8]]){
     const x=r.left+a*r.width,y=r.top+b*r.height
     if(y>=0&&y<H&&!e.contains(document.elementFromPoint(x,y))){issues.push(s+' hit');break}
    }
   }
   return {width:innerWidth,height:H,boxes,issues}
  },{selectors,full}))
 }
 return rows
 }finally{await page.setViewportSize(start)}
}
