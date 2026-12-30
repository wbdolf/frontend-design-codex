/* Registered image passes for material, lighting or process studies.
   Supplies no UI or style. Use identical camera + framing within a continuous strip.
   Mix is an optical cross-fade, never a numerical or physics simulation. */
;(function(api){
  if(typeof module==='object'&&module.exports)module.exports=api
  else (globalThis.Fusion ||= {}).takes=api
})((()=>{
  'use strict'
  const clamp=(x,max=1)=>Math.min(max,Math.max(0,x))
  function mix(length,t){
    if(!Number.isFinite(t)||!Number.isInteger(length)||length<1)throw Error('Use at least one frame and finite time')
    const f=clamp(t)*(length-1),a=Math.floor(f)
    return {a,b:Math.min(a+1,length-1),amount:f-a}
  }
  // First pass remains opaque. Never multiply the alpha of both passes by complementary weights.
  function apply(nodes,t){
    const {a,b,amount}=mix(nodes.length,t)
    for(let i=0;i<nodes.length;i++){
      const opacity=i===a?'1':i===b?String(amount):'0'
      if(nodes[i].style.opacity!==opacity)nodes[i].style.opacity=opacity
    }
  }
  function travel(write,{initial=0,quiet=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches}={}){
    if(!Number.isFinite(initial))throw TypeError('Invalid starting position')
    let at=clamp(initial),job=null,velocity=0,target=at
    const stop=()=>{
      if(job!=null)cancelAnimationFrame(job)
      job=null;velocity=0;target=at
      return at
    }
    const finish=()=>{
      if(job==null)return at
      at=target;stop();write(at,true)
      return at
    }
    // Same-direction input can inherit speed. A bounded Hermite segment
    // lands without overshooting. A reversal starts from the actual image.
    const to=(v,ms=0)=>{
      if(!Number.isFinite(v)||!Number.isFinite(ms))throw Error('Invalid time')
      const end=clamp(v),start=at,incoming=velocity,dist=end-start
      if(job!=null&&end===target&&ms>0&&!quiet())return
      stop();target=end
      if(ms<=0||!dist||quiet()){at=end;write(at,true);return}
      const origin=performance.now(),slope=clamp(incoming*ms/dist,3)
      function tick(now){
        job=null
        const u=quiet()?1:clamp((now-origin)/ms),v=1-u
        const ratio=u*u*(3-2*u)+slope*u*v*v
        at=u===1?end:start+dist*clamp(ratio)
        velocity=dist/ms*v*(6*u+slope*(1-3*u))
        if(u<1)job=requestAnimationFrame(tick)
        write(at,u===1)
      }
      job=requestAnimationFrame(tick)
    }
    return {read:()=>at,to,stop,finish}
  }
  async function plates(urls,{signal,position='50% 50%',fit='cover',priority=0,alt='',decode}={}){
    if(!Array.isArray(urls)||!urls.length||urls.some(url=>typeof url!=='string'||!url))throw Error('Expected image sources')
    const nodes=urls.map((url,i)=>{
      const el=new Image()
      el.alt='';el.draggable=false;el.decoding='async'
      el.fetchPriority=i===priority?'high':'auto'
      Object.assign(el.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:fit,objectPosition:position,pointerEvents:'none',opacity:'0'})
      return el
    })
    if(signal?.aborted)throw new DOMException('Superseded','AbortError')
    const halt=()=>{for(const el of nodes)el.removeAttribute('src')}
    signal?.addEventListener('abort',halt,{once:true})
    try{
      await Promise.all(nodes.map(async(el,i)=>{
        el.src=urls[i]
        await (decode?decode(el,i):el.decode())
        if(!el.naturalWidth)throw Error('Could not read frame '+i)
      }))
      if(signal?.aborted)throw new DOMException('Superseded','AbortError')
      const aspect=el=>el.naturalWidth/el.naturalHeight
      if(nodes.some(el=>Math.abs(aspect(el)/aspect(nodes[0])-1)>.004))throw Error('Unregistered aspect ratios')
      const group=document.createElement('div')
      if(alt){group.setAttribute('role','img');group.setAttribute('aria-label',alt)}
      else group.setAttribute('aria-hidden','true')
      Object.assign(group.style,{position:'absolute',inset:'0',overflow:'hidden',pointerEvents:'none'})
      group.append(...nodes)
      return {group,paint:t=>apply(nodes,t),place:pos=>{for(const el of nodes)el.style.objectPosition=pos},release:()=>{group.remove();halt()}}
    }catch(e){halt();throw e}
    finally{signal?.removeEventListener('abort',halt)}
  }
  // A relative scrub recogniser. Apply touch-action:pan-y pinch-zoom on the handle's parent.
  // It never treats a tap, diagonal scroll or cancellation as confirmation.
  function scrub(el,{read,show,finish,begin=()=>{},cancel=show,threshold=6,distance=()=>el.clientWidth,ignore=t=>t.closest('a,button,select,input,textarea,summary,label,[contenteditable],[data-no-scrub]')}){
    const events=new AbortController(),listen=(target,name,fn,opt)=>target.addEventListener(name,fn,{...opt,signal:events.signal})
    let s=null,suppressUntil=0
    const matches=e=>s&&e.pointerId===s.id
    function clear(restore){
      if(!s)return
      const old=s;s=null
      if(el.hasPointerCapture(old.id))el.releasePointerCapture(old.id)
      if(old.active){suppressUntil=performance.now()+340;if(restore)cancel(old.value)}
    }
    listen(el,'pointerdown',e=>{
      if(s){if(!matches(e))clear(true);return}
      suppressUntil=0
      if(!e.isPrimary||e.button!==0||ignore(e.target))return
      s={id:e.pointerId,x:e.clientX,y:e.clientY,active:false}
    })
    listen(window,'pointerdown',e=>{if(s&&!matches(e))clear(true)},{capture:true})
    listen(window,'pointermove',e=>{
      if(!matches(e))return
      const dx=e.clientX-s.x,dy=e.clientY-s.y
      if(!s.active){
        if(Math.max(Math.abs(dx),Math.abs(dy))<threshold)return
        if(Math.abs(dy)*1.14>=Math.abs(dx)){clear(false);return}
        s.active=true;s.value=read();s.width=Math.max(1,distance())
        try{el.setPointerCapture(s.id)}catch{}
        begin(s.value)
      }
      s.last=clamp(s.value+Math.sign(dx)*Math.max(0,Math.abs(dx)-threshold)/s.width);show(s.last)
    })
    listen(window,'pointerup',e=>{
      if(!matches(e))return
      const old=s;clear(false)
      if(old.active)finish(old.last)
    })
    listen(window,'pointercancel',e=>{if(matches(e))clear(true)})
    listen(el,'lostpointercapture',e=>{if(matches(e))clear(true)})
    listen(window,'blur',()=>clear(true))
    listen(el,'click',e=>{if(e.detail>0&&performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation()}},{capture:true})
    return ()=>{events.abort();clear(true)}
  }
  // A fixed action bar can hide a tab stop without changing document flow.
  // Reveal only an actual keyboard focus. Keep normal pointer scrolling and modal
  // scroll containers in the host app. The host supplies its current safe interval.
  function keepFocus(root,{band=()=>[0,innerHeight],include=()=>true,margin=6,move=dy=>window.scrollBy({top:dy,behavior:'instant'})}={}){
    const ctl=new AbortController()
    let id
    root.addEventListener('focusin',e=>{
      cancelAnimationFrame(id)
      const target=e.target
      if(!target?.matches?.(':focus-visible')||!include(target))return
      id=requestAnimationFrame(()=>{
        if(!target.isConnected||target.ownerDocument.activeElement!==target||!include(target))return
        const rect=target.getBoundingClientRect()
        const [a,b]=band(target)
        if(![a,b,margin].every(Number.isFinite)||b<=a+2*margin||!rect.width||!rect.height)return
        if(rect.height>b-a-2*margin&&rect.top<=a+margin&&rect.bottom>=b-margin)return
        const dy=rect.top<a+margin?rect.top-a-margin:rect.bottom>b-margin?rect.bottom-b+margin:0
        if(Math.abs(dy)>.5)move(dy,target)
      })
    },{signal:ctl.signal})
    return ()=>{cancelAnimationFrame(id);ctl.abort()}
  }
  return Object.freeze({keepFocus,mix,apply,travel,plates,scrub})
})())
