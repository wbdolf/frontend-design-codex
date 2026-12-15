// Evaluate once per settled view, with the same input viewport and scroll.
// Compare in Node. Read-only DOM checks. Use an img for asset swaps.
function sample({art,controls}={}) {
  if(!art||!Array.isArray(controls)||!controls.length||new Set(controls).size!==controls.length)throw TypeError('One image selector and unique controls required')
  const one=s=>{const m=document.querySelectorAll(s);if(m.length!==1)throw Error('Expected one '+s);return m[0]}
  const image=one(art)
  if(!(image instanceof HTMLImageElement))throw TypeError('Expected an image')
  const state=(e,sel)=>{
    const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
    const on=x>=0&&y>=0&&x<innerWidth&&y<innerHeight
    const visible=!!(r.width&&r.height)&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})
    return {sel,box:[r.x,r.y,r.width,r.height],visible,on,hit:visible&&on&&e.contains(document.elementFromPoint(x,y)),
      text:(e.innerText||e.alt||'').replace(/\s+/g,' ').trim(),label:e.getAttribute('aria-label'),
      pressed:e.getAttribute('aria-pressed'),checked:e.getAttribute('aria-checked'),disabled:e.matches(':disabled,[aria-disabled=true]'),
      focus:document.activeElement===e}
  }
  return {viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY],ready:image.complete&&image.naturalWidth>0,
    art:state(image,art),controls:controls.map(s=>state(one(s),s))}
}
module.exports=sample
module.exports.compare=function compare(a,b,tolerance=1) {
  if(!Number.isFinite(tolerance)||tolerance<0)throw TypeError('Expected pixel tolerance')
  const issues=[],warnings=[]
  if(!a.ready||!b.ready)issues.push('asset not ready')
  if(String(a.viewport)!==String(b.viewport)||String(a.scroll)!==String(b.scroll))issues.push('different view')
  if(!a.controls.length||a.controls.length!==b.controls.length)issues.push('control count')
  let max=0
  for(const [i,left] of [a.art,...a.controls].entries()){
    const right=i?b.controls[i-1]:b.art
    if(!right||left.sel!==right.sel){issues.push('selector order');continue}
    if(!left.visible||!right.visible)warnings.push(left.sel+' hidden')
    if(i&&(!left.hit||!right.hit))warnings.push(left.sel+' center missed or outside')
    for(let key of ['visible','on','hit','text','label','pressed','checked','disabled','focus'])if(left[key]!==right[key])issues.push(left.sel+' '+key)
    const delta=Math.max(...left.box.map((n,k)=>Math.abs(n-right.box[k])))
    if(!Number.isFinite(delta)||delta>tolerance)issues.push(left.sel+' bounds')
    max=Math.max(max,delta)
  }
  return {max,issues,warnings}
}
