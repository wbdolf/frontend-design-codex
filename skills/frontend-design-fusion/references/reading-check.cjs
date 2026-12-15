// Read-only Playwright snapshots. No page text, values or identity data are returned.
// For ordinary vertical scroll containers, not reverse-flow, frames or transformed roots.
const fields = ['scroller','anchor','focus','expanded']
async function snapshot(page, options={}) {
  if (!options || typeof options!=='object' || Array.isArray(options) ||
    Object.keys(options).some(k=>!fields.includes(k) || typeof options[k]!=='string' || !options[k].trim()))
    throw TypeError('Pass unique CSS selectors for scroller, anchor, focus or expanded')
  return page.evaluate(o=>{
    const select = k=>{
      if(!o[k]) return null
      const nodes=document.querySelectorAll(o[k])
      if(nodes.length!==1) throw Error(k+' must resolve to exactly one element')
      return nodes[0]
    }
    const root=select('scroller')||document.scrollingElement
    const mark=select('anchor'), editor=select('focus'), section=select('expanded')
    const doc=root===document.scrollingElement
    if(!root?.clientHeight || (!doc&&!root.getClientRects().length))throw Error('Missing scrollport')
    if(mark && (root===mark || !root.contains(mark)))throw Error('Anchor must be a child of the scrollport')
    const viewport=window.visualViewport
    const top=doc?0:root.getBoundingClientRect().top+root.clientTop
    const rect=mark?.getBoundingClientRect()
    function visible(el) {
      const r=el.getBoundingClientRect()
      let l=Math.max(r.left,viewport?.offsetLeft||0), t=Math.max(r.top,viewport?.offsetTop||0)
      let b=Math.min(r.bottom,(viewport?.offsetTop||0)+(viewport?.height||innerHeight))
      let h=Math.min(r.right,(viewport?.offsetLeft||0)+(viewport?.width||innerWidth))
      if(!r.height||!r.width||getComputedStyle(el).visibility!=='visible')return false
      for(let a=el;a;a=a.parentElement) {
        const style=getComputedStyle(a)
        if(+style.opacity===0)return false
        if(a===el||a===document.documentElement)continue
        const box=a.getBoundingClientRect()
        if(style.overflowY!=='visible'){
          t=Math.max(t,box.top+a.clientTop);b=Math.min(b,box.top+a.clientTop+a.clientHeight)
        }
        if(style.overflowX!=='visible'){
          l=Math.max(l,box.left+a.clientLeft);h=Math.min(h,box.left+a.clientLeft+a.clientWidth)
        }
      }
      if(l>=h || t>=b)return false
      // A center-point hit is evidence only. Pointer-events:none needs manual review.
      return el.contains(document.elementFromPoint((l+h)/2,(t+b)/2))
    }
    let open=null
    if(section){
      const value=section.getAttribute('aria-expanded')
      if(!section.matches('details')&&!['true','false'].includes(value))throw Error('Expected details or aria-expanded')
      open=section.matches('details')?section.open:value==='true'
    }
    return {top:root.scrollTop, origin:top, width:root.clientWidth, height:root.clientHeight, extent:root.scrollHeight, gap:Math.max(0,root.scrollHeight-root.clientHeight-root.scrollTop),
      viewportY:rect?.top??null, relativeY:rect?rect.top-top:null, visible:mark?visible(mark):null,
      focused:editor?editor.contains(document.activeElement):null, open}
  },options)
}
function compare(before,after,{mode,tolerance,sameLayout=false}={}){
  if(!['keep','follow','offset'].includes(mode)||!Number.isFinite(tolerance)||tolerance<0)
    throw TypeError('Specify keep, follow or offset and a non-negative tolerance')
  const issues=[]
  for(const point of [before,after]){
    if(!point||!Number.isFinite(point.gap)||point.gap<0||
      !['visible','focused','open'].every(k=>point[k]===null||typeof point[k]==='boolean'))
      throw TypeError('Incomplete snapshot')
  }
  for(const key of ['focused','open','visible']){
    if((before[key]===null)!==(after[key]===null))throw TypeError('Mismatched probes')
  }
  if(mode==='keep'){
    if(![before,after].every(p=>Number.isFinite(p.viewportY)&&Number.isFinite(p.relativeY)))
      throw TypeError('keep requires a stable anchor')
    if(!before.visible)issues.push('unseen-start')
    if(!after.visible)issues.push('unseen-end')
    if(Math.abs(after.viewportY-before.viewportY)>tolerance)issues.push('viewport-shift')
    if(Math.abs(after.relativeY-before.relativeY)>tolerance)issues.push('anchor-shift')
  }else if(mode==='offset'){
    // For a single text run only. Matching sizes alone never prove the text is unchanged.
    if(sameLayout!==true)throw TypeError('Verify unchanged text and wrapping before using offset')
    const sizes=['width','height','extent']
    if(![before,after].every(p=>[...sizes,'top','origin'].every(k=>Number.isFinite(p[k]))))
      throw TypeError('Missing scroll metrics')
    if(sizes.some(k=>before[k]!==after[k]))issues.push('layout-changed')
    if(Math.abs(after.origin-before.origin)>tolerance)issues.push('viewport-shift')
    if(Math.abs(after.top-before.top)>tolerance)issues.push('offset-reset')
  }else{
    if(before.gap>tolerance)issues.push('not-at-end-initially')
    if(after.gap>tolerance)issues.push('tail-lost')
    if(after.visible===false)issues.push('unseen-end')
  }
  if(before.focused!==after.focused)issues.push('focus-changed')
  if(before.open!==after.open)issues.push('disclosure-changed')
  return {ok:!issues.length,issues}
}
module.exports={snapshot,compare}
