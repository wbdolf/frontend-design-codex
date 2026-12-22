// A continuous, cancellable preview on a stable working surface.
// render(value, state) draws the active mark, a separate reference and the decision.
// Domain conversion belongs in project(event, rect, original). No remote writes here.
export function linkedSurface(el,{read,project,render,choose,step}) {
 const ac=new AbortController()
 let p=null
 const on=(node,event,fn)=>node.addEventListener(event,fn,{signal:ac.signal})
 const draw=(v=read(),mode='rest')=>render(v,{mode,base:p?p.base:read()})
 function abort(){
  const old=p;p=null
  if(old&&el.hasPointerCapture(old.id))el.releasePointerCapture(old.id)
  draw()
 }
 on(el,'pointerdown',e=>{
  if(!e.isPrimary){abort();return}
  if(e.button!==0||p||e.target.closest('button,input,select,textarea,a,[contenteditable=true]'))return
  p={id:e.pointerId,x:e.clientX,y:e.clientY,base:read(),rect:el.getBoundingClientRect()}
  el.setPointerCapture(p.id);draw(project(e,p.rect,p),'drag')
 })
 on(el,'pointermove',e=>{
  if(p){if(p.id===e.pointerId)draw(project(e,p.rect,p),'drag')}
  else if(e.pointerType!=='touch'&&!e.buttons)draw(project(e,el.getBoundingClientRect(),null),'preview')
 })
 on(el,'pointerleave',()=>{if(!p)draw()})
 on(el,'pointerup',e=>{
  if(!p||e.pointerId!==p.id)return
  const v=project(e,p.rect,p);p=null
  choose(v);draw()
 })
 for(const t of ['pointercancel','lostpointercapture'])on(el,t,e=>{if(p?.id===e.pointerId)abort()})
 on(window,'blur',abort);on(window,'resize',abort)
 on(window,'keydown',e=>{
  if(e.key==='Escape'&&p)abort()
  else if(e.target===el&&!p&&step&&/^Arrow/.test(e.key)){
   e.preventDefault();choose(step(read(),e.key,e.shiftKey));draw()
  }
 })
 on(el,'focus',()=>{if(!p)draw(read(),'focus')})
 on(el,'blur',()=>{if(!p)draw()})
 draw()
 return ()=>{ac.abort();abort()}
}
