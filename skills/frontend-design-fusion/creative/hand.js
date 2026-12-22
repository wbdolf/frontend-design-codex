// Place on a dedicated handle. preview is temporary, change owns the committed value.
export function bindHand(el,{read,preview,change,axis='x'}){
 const ac=new AbortController(),on=(t,f)=>el.addEventListener(t,f,{signal:ac.signal})
 let hold
 const pos=e=>{let r=el.getBoundingClientRect();return axis==='x'?(e.clientX-r.left)/r.width:(e.clientY-r.top)/r.height}
 const clamp=v=>Math.max(0,Math.min(1,v))
 const cancel=()=>{if(hold){let {id,v}=hold;hold=null;if(el.hasPointerCapture(id))el.releasePointerCapture(id);change(v)}preview(null)}
 on('pointerdown',e=>{if(hold||!e.isPrimary||e.button!==0)return;el.setPointerCapture(e.pointerId);hold={id:e.pointerId,p:pos(e),v:read()};preview(null)})
 on('pointermove',e=>{if(!hold){if(e.pointerType==='mouse')preview(clamp(pos(e)))}else if(hold.id===e.pointerId)change(clamp(hold.v+pos(e)-hold.p))})
 on('pointerleave',()=>{if(!hold)preview(null)})
 on('pointerup',e=>{if(hold?.id===e.pointerId)hold=null})
 for(let t of ['pointercancel','lostpointercapture'])on(t,e=>{if(hold?.id===e.pointerId)cancel()})
 on('keydown',e=>{if(e.key==='Escape')cancel();else if(/^Arrow/.test(e.key)){e.preventDefault();change(clamp(read()+(/Right|Down/.test(e.key)?.05:-.05)))}})
 return ()=>{cancel();ac.abort()}
}
