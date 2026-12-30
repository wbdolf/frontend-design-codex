// project(event, rect, anchor, start) => draft. read returns immutable committed state.
// paint(draft, phase) must not write history. Avoid replacing the capture node.
function surface(node,{read,project,paint,commit,relative=false,slop=0,equal=Object.is}) {
 if(relative&&(!Number.isFinite(slop)||slop<0))throw Error('slop must be nonnegative CSS pixels')
 const ac=new AbortController(), bind=(n,k,f)=>n.addEventListener(k,f,{signal:ac.signal})
 let id=null, anchor, start, preview, rest, moved
 const xy=e=>({x:e.clientX,y:e.clientY})
 const near=(e,p)=>Math.hypot(e.clientX-p.x,e.clientY-p.y)<=slop
 function stop(){
   const i=id;id=null;preview=rest=null
   if(i!==null&&node.hasPointerCapture(i))node.releasePointerCapture(i)
   paint(read(),'idle')
 }
 const control=e=>e.target.closest('input,button,a,textarea,select,[data-control],[contenteditable]:not([contenteditable=false])')
 function point(e){
   if(relative&&!moved){
     if(near(e,anchor))return anchor.base
     moved=true
   }
   return project(e,node.getBoundingClientRect(),anchor,start)
 }
 bind(node,'pointerdown',e=>{
   if(id!==null||!e.isPrimary){stop();return}
   if(e.button||control(e)){if(preview||rest)stop();return}
   start=read();anchor=xy(e);moved=false
   if(relative)anchor.base=preview&&preview.id===e.pointerId&&equal(start,preview.start)&&near(e,preview)
     ?preview.value:start
   preview=rest=null;id=e.pointerId
   try {node.setPointerCapture(id)} catch {stop();return}
   paint(point(e),'drag')
 })
 bind(node,'pointermove',e=>{
   if(e.pointerId===id)paint(point(e),'drag')
   else if(id===null&&e.pointerType==='mouse'){
     if(e.buttons||control(e)){if(preview||rest)stop();return}
     const state=read()
     if(rest&&near(e,rest)){
       if(preview){preview=null;paint(state,'idle')}
       return
     }
     // After release, measure new previews from the accepted position.
     const from=rest?{...rest,base:state,hover:true}:null
     const value=project(e,node.getBoundingClientRect(),from,state)
     preview={...xy(e),id:e.pointerId,start:state,value}
     paint(value,'preview')
   }
 })
 bind(node,'pointerover',e=>{if(id===null&&(preview||rest)&&control(e))stop()})
 bind(node,'pointerleave',()=>{if(id===null&&(preview||rest))stop()})
 bind(node,'pointerup',e=>{
   if(e.pointerId!==id)return
   if(relative&&!equal(read(),start)){stop();return}
   const next=point(e);id=null
   if(relative&&e.pointerType==='mouse')rest=xy(e)
   try {if(!relative||!equal(next,start))commit(next,start)} finally {paint(read(),'idle')}
 })
 for(const k of ['pointercancel','lostpointercapture'])bind(node,k,e=>{if(id===e.pointerId)stop()})
 bind(window,'keydown',e=>{if(e.key==='Escape'&&(id!==null||preview||rest))stop()})
 bind(window,'pointerdown',e=>{if(id!==null&&e.pointerId!==id)stop()})
 for(const k of ['blur','resize','pagehide'])bind(window,k,stop)
 return {cancel:stop,destroy(){ac.abort();stop()}}
}
