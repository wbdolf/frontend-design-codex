// Optional. Call once per document. Only animate descendants of the stable measured root.
// paint(root, progress, still) supplies a complete reversible pose. No input interception.
export function followReading(nodes,paint){
 const roots=Array.from(nodes),media=matchMedia('(prefers-reduced-motion: reduce)')
 const poses=new Float64Array(roots.length)
 let ticket=0,done=false
 const refresh=()=>{if(!ticket&&!done)ticket=requestAnimationFrame(render)}
 function render(){
  ticket=0
  const h=innerHeight,still=media.matches
  roots.forEach((root,i)=>{
   const {top,height}=root.getBoundingClientRect()
   const p=Math.min(1,Math.max(0,(h-top)/Math.max(1,h+height)))
   poses[i]=still?.5:p
  })
  roots.forEach((root,i)=>paint(root,poses[i],still))
 }
 const ro=new ResizeObserver(refresh);roots.forEach(r=>ro.observe(r))
 const events=['resize','scroll','pageshow','hashchange']
 events.forEach(k=>addEventListener(k,refresh,{passive:true}));media.addEventListener('change',refresh)
 refresh()
 return ()=>{done=true;cancelAnimationFrame(ticket);ro.disconnect();media.removeEventListener('change',refresh);events.forEach(k=>removeEventListener(k,refresh))}
}
