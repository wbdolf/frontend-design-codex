// Inspect fonts used on existing nodes in a local, disposable Chromium test page.
// The return value never includes a user's input or document text.
module.exports = async function inspectType(page,selectors) {
 const cdp=await page.context().newCDPSession(page)
 try{
  await cdp.send('DOM.enable');await cdp.send('CSS.enable')
  await page.evaluate(()=>document.fonts.ready.then(()=>true))
  const {root}=await cdp.send('DOM.getDocument')
  const report=[]
  for(const selector of selectors){
   if(await page.locator(selector).count()!==1)throw Error('Expected one node: '+selector)
   const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector})
   const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId})
   const shape=await page.locator(selector).evaluate(el=>{
    const s=getComputedStyle(el)
    return {size:s.fontSize,lineHeight:s.lineHeight,weight:s.fontWeight,
     overflow:el.scrollWidth>el.clientWidth+1,hidden:el.getClientRects().length===0}
   })
   report.push({selector,fonts:fonts.map(({familyName,isCustomFont,glyphCount})=>({familyName,isCustomFont,glyphCount})),...shape})
  }
  return report
 }finally{await cdp.detach()}
}
