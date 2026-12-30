// Local disposable page only. Rendering evidence, never an automatic aesthetic verdict.
'use strict'
module.exports=function press(page){
  async function proof(selector){
    const target=page.locator(selector)
    const box=await target.evaluate(async e=>{
      await document.fonts.ready
      const c=getComputedStyle(e),r=e.getBoundingClientRect()
      const lines=new Set(),walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT)
      for(let n;(n=walker.nextNode());){
        const range=document.createRange();range.selectNodeContents(n)
        for(const b of range.getClientRects())if(b.width)lines.add(Math.round(b.top-r.top))
      }
      return {family:c.fontFamily,size:c.fontSize,weight:c.fontWeight,spacing:c.letterSpacing,
        width:r.width,height:r.height,lineTops:[...lines],extraX:e.scrollWidth-e.clientWidth,
        extraY:e.scrollHeight-e.clientHeight,lang:e.closest('[lang]')?.lang}
    })
    let client
    try{
      client=await page.context().newCDPSession(page)
      await client.send('DOM.enable');await client.send('CSS.enable')
      const {root}=await client.send('DOM.getDocument')
      const {nodeId}=await client.send('DOM.querySelector',{nodeId:root.nodeId,selector})
      const {fonts}=await client.send('CSS.getPlatformFontsForNode',{nodeId})
      box.rendered=fonts.length?fonts:null
    }catch{box.rendered=null}finally{if(client)await client.detach().catch(()=>{})}
    return box
  }
  // Temporary CSS applied to a clone tab, with the same evidence before/during/after.
  async function variant(css,observe){
    const before=await observe('before')
    const tag=await page.addStyleTag({content:css})
    let changed
    const wait=()=>page.evaluate(async()=>{await new Promise(requestAnimationFrame);await document.fonts.ready;await new Promise(requestAnimationFrame)})
    try{await wait();changed=await observe('variant')}
    finally{await tag.evaluate(e=>e.remove());await wait()}
    return {before,changed,restored:await observe('restored')}
  }
  // Hold the original screen coordinate; also verify the current business identity.
  async function anchor(selector,attr='data-key'){
    const p=await page.locator(selector).evaluate((e,a)=>{
      const r=e.getBoundingClientRect()
      return {x:r.left+r.width/2,y:r.top+r.height/2,key:e.getAttribute(a)}
    },attr)
    if(!p.key)throw Error('Supply a stable object/action identifier')
    const inspect=()=>page.evaluate(({selector,attr,p})=>{
      const all=document.querySelectorAll(selector),e=all.length===1?all[0]:null
      const top=document.elementFromPoint(p.x,p.y),r=e?.getBoundingClientRect()
      return {scroll:[scrollX,scrollY],dx:r?r.left+r.width/2-p.x:null,dy:r?r.top+r.height/2-p.y:null,
        top:top?.tagName,actual:e?.getAttribute(attr),matches:!!(e&&top&&e.contains(top)&&
        e.getAttribute(attr)===p.key&&!e.closest('[inert],[aria-disabled=true],:disabled'))}
    },{selector,attr,p})
    if(!(await inspect()).matches)throw Error('Original point unavailable')
    return Object.freeze({...p,inspect})
  }
  return {proof,variant,anchor,seams:require('./seams.cjs')}
}
