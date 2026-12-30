/* A single bounded progress coordinate. No implicit clock or DOM ownership. */
;(function(root){
'use strict'
const node=typeof module==='object'&&module.exports
const dynamics=node?require('./dynamics.js'):root.OmegaDynamics
if(!dynamics?.follow)throw Error('Load dynamics.js before director.js')
function create(initial=0,{min=0,max=1,omega=16,epsilon=1e-5}={}){
  if(![min,max,epsilon,max-min].every(Number.isFinite)||min>=max||epsilon<=0)
    throw RangeError('Ordered finite bounds and positive tolerance required')
  function bound(x){
    if(!Number.isFinite(x))throw RangeError('Finite value required')
    return Math.max(min,Math.min(max,x))
  }
  const track=x=>dynamics.follow(x,{omega})
  let motion=track(bound(initial)),owner=null,paused=false,reduced=false
  function sample(){
    const s=motion.sample()
    const resting=s.target===s.x&&s.v===0&&s.a===0
    return {...s,held:owner!==null,paused,reduced,resting}
  }
  function aim(value){
    const to=bound(value)
    owner=null // An explicit command supersedes a gesture, including its late up.
    motion.aim(to)
    if(reduced)motion.settle()
    return sample()
  }
  function advance(seconds){
    if(!Number.isFinite(seconds)||seconds<0)throw RangeError('Elapsed seconds required')
    if(seconds&&!paused&&owner===null&&!sample().resting){
      motion.advance(seconds)
      if(motion.resting(epsilon))motion.settle()
    }
    return sample()
  }
  function hold(id){
    if(!Number.isSafeInteger(id))throw TypeError('Integer pointer id required')
    if(owner===null)owner=id
    return sample()
  }
  function drag(id,value){
    if(owner!==null&&id===owner){
      const {target}=motion.sample()
      motion=track(bound(value)) // direct manipulation discards automatic momentum
      motion.aim(target)
    }
    return sample()
  }
  function release(id,to){
    if(owner===null||id!==owner)return sample()
    if(to===undefined){motion=track(motion.sample().x);owner=null;return sample()}
    return aim(to)
  }
  function cancel(id){
    if(owner===null||id!==owner)return sample()
    return aim(motion.sample().target)
  }
  function settle(){
    owner=null
    motion.settle()
    return sample()
  }
  return Object.freeze({sample,aim,advance,hold,drag,release,cancel,settle,
    pause(){paused=true;return sample()},
    resume(){paused=false;return sample()},
    reduce(on){reduced=!!on;return reduced&&owner===null?settle():sample()}
  })
}
// Optional browser adapter. Keep the surface mounted. Use external native
// buttons for discrete commands. The adapter never changes focus or layout.
function mount(d,surface,paint,{value=(e,start)=>start.x+(e.clientX-start.left)/start.width,
                                snap=s=>s.x}={}){
  const doc=surface.ownerDocument,win=doc.defaultView
  const media=win.matchMedia('(prefers-reduced-motion: reduce)')
  let start=null,frame=null,last=null,closed=false
  const off=[]
  function on(node,type,fn){
    node.addEventListener(type,fn)
    off.push(()=>node.removeEventListener(type,fn))
  }
  function stop(){
    if(frame!==null)win.cancelAnimationFrame(frame)
    frame=last=null
  }
  function tick(now){
    frame=null
    if(closed||doc.hidden)return
    const dt=last===null?0:Math.max(0,(now-last)/1000)
    last=now
    d.advance(dt)
    refresh()
  }
  function drop(){
    if(!start)return
    const {id}=start
    start=null
    if(surface.hasPointerCapture(id))surface.releasePointerCapture(id)
  }
  function refresh(){
    if(closed)return
    const s=d.sample()
    if(!s.held)drop()
    if(doc.hidden||s.paused||s.held||s.resting)stop()
    else if(frame===null)frame=win.requestAnimationFrame(tick)
    if(!doc.hidden)paint(s)
  }
  function abort(){
    if(start)d.cancel(start.id)
    drop()
    refresh()
  }
  on(surface,'pointerdown',e=>{
    if(start||e.button!==0||e.isPrimary===false||d.sample().held)return
    const {width}=surface.getBoundingClientRect()
    if(!(width>0))return
    surface.setPointerCapture(e.pointerId)
    start={id:e.pointerId,x:d.hold(e.pointerId).x,left:e.clientX,width}
    refresh()
  })
  on(surface,'pointermove',e=>{
    if(e.pointerId!==start?.id)return
    d.drag(e.pointerId,value(e,start))
    refresh()
  })
  on(surface,'pointerup',e=>{
    if(e.pointerId!==start?.id)return
    const s=d.drag(e.pointerId,value(e,start))
    d.release(e.pointerId,snap(s))
    drop()
    refresh()
  })
  for(const type of ['pointercancel','lostpointercapture'])
    on(surface,type,e=>{if(e.pointerId===start?.id)abort()})
  on(win,'blur',abort)
  on(doc,'visibilitychange',()=>{stop();abort()})
  function preference(){d.reduce(media.matches);refresh()}
  on(media,'change',preference)
  preference()
  return Object.freeze({refresh,aim(to){if(!closed){d.aim(to);refresh()}},
    close(){
      closed=true
      stop()
      for(const remove of off.splice(0))remove()
      if(start)d.cancel(start.id)
      drop()
    }
  })
}
// Smoothly speed up an existing trajectory without resetting its phase.
// x(q(t)) has velocity x' q' and acceleration x'' q'^2 + x' q''.
function responsive(initial=0,options={}){
  const {min=0,max=1,omega=21.1,spanPx=320}=options
  if(!Number.isFinite(spanPx)||spanPx<=0)throw RangeError('positive spanPx')
  const base=create(initial,{...options,omega})
  let rate=1,slope=0,goal=1,age=Infinity
  function sample(){
    const s=base.sample()
    return {...s,v:s.v*rate,a:s.a*rate*rate+s.v*slope,rate}
  }
  function plan(to){
    const old=sample()
    base.aim(to)
    const dist=Math.abs(base.sample().target-old.x)*spanPx/(max-min)
    goal=1+.12*Math.max(0,1-dist/180)+(age<.26?.16:0)
    age=0
    return sample()
  }
  function advance(dt){
    if(!Number.isFinite(dt)||dt<0)throw RangeError('elapsed seconds')
    const b=base.sample()
    if(!dt||b.paused||b.held)return sample()
    age+=dt
    const k=38,d=rate-goal,c=slope+k*d,u=k*dt,e=Math.exp(-u)
    const q=goal*dt+d*(1-e)/k+c*(e===0?1:1-(1+u)*e)/(k*k)
    rate=goal+(e===0?0:(d+c*dt)*e)
    slope=e===0?0:(slope-k*c*dt)*e
    base.advance(Math.max(0,q))
    if(base.sample().resting){rate=goal=1;slope=0;age=Infinity}
    return sample()
  }
  const api={sample,advance,aim:to=>plan(to)}
  for(const name of ['hold','drag','release','cancel','pause','resume','reduce','settle']){
    api[name]=(...args)=>{
      const old=base.sample(),now=base[name](...args)
      if((now.held&&!old.held)||now.resting||now.reduced){rate=goal=1;slope=0;age=Infinity}
      return sample()
    }
  }
  return Object.freeze(api)
}
const api=Object.freeze({create,mount,responsive})
if(node)module.exports=api
else root.OmegaDirector=api
})(globalThis)
