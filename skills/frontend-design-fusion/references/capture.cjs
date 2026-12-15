async function capture(page,selector,path){
 const el=page.locator(selector)
 await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(e=>e.loading!=='lazy').map(e=>e.decode()))})
 await el.waitFor({state:'visible'})
 const box=await el.boundingBox()
 if(!box||box.width<1||box.height<1)throw Error('empty region')
 const {width,height}=page.viewportSize()||await page.evaluate(()=>({width:innerWidth,height:innerHeight}))
 const clipped=box.x<-.5||box.y<-.5||box.x+box.width>width+.5||box.y+box.height>height+.5
 if(clipped)throw Error('region outside viewport')
 await page.screenshot({path,clip:box,animations:'disabled',scale:'css'})
 return box
}
function svgAudit(){
 const problems=[]
 for(const e of document.querySelectorAll('svg,svg *')){
  if(e.id&&(e.id.endsWith('/')||document.getElementById(e.id)!==e))problems.push('check id '+e.id)
  for(const a of e.attributes){
   const ids=Array.from(a.value.matchAll(/url\(\s*['"]?#([^'"\s)]+)/g),m=>m[1])
   if(a.localName==='href'&&a.value.startsWith('#'))ids.push(a.value.slice(1))
   for(const id of ids)if(!document.getElementById(id))problems.push('missing '+id)
  }
 }
 return [...new Set(problems)]
}
module.exports={capture,svgAudit}
