// Playwright: await page.locator('button svg path').first().evaluate(require('./icon-paint.cjs'))
// Inspects computed paint, not a pixel sample. Opaque sRGB only.
function iconPaint(el){
 const rgb=s=>/^rgb\(\d+, \d+, \d+\)$/.test(s)?s.match(/\d+/g).map(Number):null
 const s=getComputedStyle(el),paint=s.stroke!=='none'?s.stroke:s.fill
 let background=null,complex=false
 for(let n=el;n;n=n.parentElement){
  const style=getComputedStyle(n)
  if(+style.opacity<1||style.filter!=='none'||style.mixBlendMode!=='normal')complex=true
  if(!background){
   if(style.backgroundImage!=='none')complex=true
   if(style.backgroundColor!=='rgba(0, 0, 0, 0)')background=style.backgroundColor
  }
 }
 const a=rgb(paint),b=rgb(background||'')
 const lum=c=>c.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0)
 const ratio=a&&b&&!complex?+((Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05)).toFixed(2):null
 const r=el.getBoundingClientRect()
 return {paint,background,complex,ratio,review:!r.width&&!r.height?'no box':ratio===null?'inspect pixels':ratio===1?'identical paint':'inspect screenshot'}
}
module.exports=iconPaint
