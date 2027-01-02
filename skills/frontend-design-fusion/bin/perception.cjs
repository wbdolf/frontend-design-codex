'use strict'
// Computed box intersection and hit sampling are evidence, not pixel measurements.
function sample(watch=[]){
 const layer=[...document.querySelectorAll('dialog[open],[aria-modal=true],[role=dialog],:popover-open')].reverse().find(e=>e.getClientRects().length)
 const set=new Set()
 for(const q of watch){try{const e=document.querySelector(q);if(e)set.add(e)}catch{}}
 for(const e of (layer||document).querySelectorAll('button,a[href],[role=button],input,select,textarea')){
  if(set.size>=28)break
  const r=e.getBoundingClientRect()
  if(r.width&&r.height&&(layer||r.bottom>=0&&r.y<=innerHeight))set.add(e)
 }
 const rows=[]
 for(const e of set){
  const b=e.getBoundingClientRect()
  if(!b.width||!b.height)continue
  let x=Math.max(0,b.x),y=Math.max(0,b.y),r=Math.min(innerWidth,b.right),d=Math.min(innerHeight,b.bottom),alpha=1
  for(let a=e;a;a=a.parentElement){
   const s=getComputedStyle(a)
   alpha*=s.visibility==='visible'?+s.opacity:0
   if(a!==e){
    const q=a.getBoundingClientRect()
    if(s.overflowX!=='visible'){x=Math.max(x,q.left);r=Math.min(r,q.right)}
    if(s.overflowY!=='visible'){y=Math.max(y,q.top);d=Math.min(d,q.bottom)}
   }
   if(a===layer)break
  }
  let hit=0
  for(const dx of [.15,.5,.85])for(const dy of [.15,.5,.85])hit+=Number(e.contains(document.elementFromPoint(b.x+b.width*dx,b.y+b.height*dy)))
  const name=(e.getAttribute('aria-label')||e.innerText||e.id||e.tagName).trim().replace(/\s+/g,' ').slice(0,30)
  rows.push({name,key:[e.tagName,e.id,e.getAttribute('name'),name].join('|'),visible:Math.round(100*Math.max(0,r-x)*Math.max(0,d-y)/(b.width*b.height)),hit,alpha:+alpha.toFixed(2),y:Math.round(b.y),h:Math.round(b.height),layer:!!layer?.contains(e),focus:e===document.activeElement})
 }
 return {t:Math.round(performance.now()),page:location.pathname,y:Math.round(scrollY),rows}
}
function flags(frames){
 const seen=new Map(),out=[]
 for(const [i,f] of frames.entries()){
  if(!f)continue
  for(const a of f.rows){
   const key=f.page+'|'+a.key,old=seen.get(key)
   if((a.layer||a.focus||old?.layer)&&(((old?.visible>=95&&a.visible<95)||(old?.visible>0&&a.visible===0))||(a.visible>0&&a.visible<95&&!old)||(old?.hit>=8&&a.hit<=4))){
    out.push([i,a.name,old?.visible,a.visible,a.hit,a.alpha])
   }
   seen.set(key,a)
  }
 }
 return out
}
module.exports={sample,flags}
