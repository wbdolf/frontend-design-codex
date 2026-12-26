// project(event, rect, anchor, start) => draft. read returns immutable committed state.
// paint(draft, phase) must not write history. Avoid replacing the capture node.
function surface(node,{read,project,paint,commit}) {
 const ac=new AbortController(), bind=(n,k,f)=>n.addEventListener(k,f,{signal:ac.signal})
 let id=null, anchor, start, preview=false
 function stop(){
   const i=id;id=null;preview=false
   if(i!==null&&node.hasPointerCapture(i))node.releasePointerCapture(i)
   paint(read(),'idle')
 }
 const control=e=>e.target.closest('input,button,a,textarea,select,[data-control],[contenteditable]:not([contenteditable=false])')
 const point=e=>project(e,node.getBoundingClientRect(),id===null?null:anchor,id===null?read():start)
 bind(node,'pointerdown',e=>{
   if(id!==null||!e.isPrimary){stop();return}
   if(e.button||control(e)){if(preview)stop();return}
   start=read();anchor={x:e.clientX,y:e.clientY};id=e.pointerId
   node.setPointerCapture(id);paint(point(e),'drag')
 })
 bind(node,'pointermove',e=>{
   if(e.pointerId===id)paint(point(e),'drag')
   else if(id===null&&e.pointerType==='mouse'){
     if(e.buttons||control(e)){if(preview)stop();return}
     preview=true;paint(point(e),'preview')
   }
 })
 bind(node,'pointerover',e=>{if(id===null&&preview&&control(e))stop()})
 bind(node,'pointerleave',()=>{if(id===null&&preview)stop()})
 bind(node,'pointerup',e=>{
   if(e.pointerId!==id)return
   const next=point(e);id=null;preview=false
   try {commit(next,start)} finally {paint(read(),'idle')}
 })
 for(const k of ['pointercancel','lostpointercapture'])bind(node,k,e=>{if(id===e.pointerId)stop()})
 bind(window,'keydown',e=>{if(e.key==='Escape'&&(id!==null||preview))stop()})
 bind(window,'blur',stop);bind(window,'resize',stop)
 return {cancel:stop,destroy(){ac.abort();stop()}}
}
