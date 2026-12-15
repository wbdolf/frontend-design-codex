// Playwright: await page.evaluate(require('./mobile-pair.cjs'),{action:'#change',feedback:'.reading'})
// Read only. Pick the smallest perceptible consequence, not its entire panel.
module.exports=function pair({action,feedback}={}){
 function read(sel){
  if(typeof sel!=='string'||!sel)throw TypeError('Two selectors required')
  const list=document.querySelectorAll(sel)
  if(list.length!==1)throw Error('Expected one '+sel)
  const el=list[0],r=el.getBoundingClientRect(),style=getComputedStyle(el)
  const rect=[r.left,r.top,r.width,r.height].map(Math.round)
  if(!r.width||!r.height||style.visibility!=='visible')return {sel,rect,shown:false}
  let t=Math.max(0,r.top),b=Math.min(innerHeight,r.bottom),l=Math.max(0,r.left),f=Math.min(innerWidth,r.right)
  let alpha=1
  for(let p=el;p;p=p.parentElement){
   const s=getComputedStyle(p),v=p.getBoundingClientRect()
   alpha*=+s.opacity
   if(p===el)continue
   if(s.overflowY!=='visible'){t=Math.max(t,v.top);b=Math.min(b,v.bottom)}
   if(s.overflowX!=='visible'){l=Math.max(l,v.left);f=Math.min(f,v.right)}
  }
  const area=Math.max(0,b-t)*Math.max(0,f-l)
  const center=el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
  return {sel,rect,shown:area>0&&alpha>0,inFrame:Math.round(1000*area/(r.width*r.height))/1000,alpha:+alpha.toFixed(3),center,font:style.fontSize,spill:[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]}
 }
 const a=read(action),b=read(feedback)
 const distance=(v,k)=>v.rect[k]+v.rect[k+2]
 return {viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY],a,b,together:!!(a.shown&&b.shown&&a.inFrame>=.995&&b.inFrame>=.995),span:Math.max(distance(a,1),distance(b,1))-Math.min(a.rect[1],b.rect[1])}
}
