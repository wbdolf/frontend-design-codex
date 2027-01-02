// Local visual channel. Leave navigation, focus, scroll and text to the browser.
// measure() returns an array of progress values from stable document geometry.
// paint(progress, still) writes only decorative layers. Call dispose on teardown.
(function (scope) {
  function sceneTime(measure,paint,options={}){
    const pref=matchMedia('(prefers-reduced-motion: reduce)')
    const tau=Math.max(0,Math.min(145,options.followMs??74))
    let last,raf=0,dirty=true,jump=true,target=[],actual=[],dead=false
    function render(now){
      raf=0
      if(dead)return
      if(dirty){target=Array.from(measure(),v=>Math.max(0,Math.min(1,Number(v)||0)));dirty=false}
      const dt=last===undefined?0:Math.max(0,now-last)
      last=now
      const k=jump||pref.matches||!tau||dt>180?1:-Math.expm1(-dt/tau)
      jump=false
      let next=false
      actual.length=target.length
      for(let i=0;i<target.length;i++){
        const v=target[i]
        const prev=actual[i]??v
        if(k===1||Math.abs(v-prev)<.001||Math.abs(v-prev)>.66){actual[i]=v;continue}
        next=true
        actual[i]=prev+(v-prev)*k
      }
      paint(actual.slice(),pref.matches)
      if(next&&!raf)raf=requestAnimationFrame(render)
    }
    function schedule(){if(dead)return;dirty=true;if(!raf)raf=requestAnimationFrame(render)}
    function reset(){jump=true;schedule()}
    addEventListener('scroll',schedule,{passive:true})
    const events=['resize','pageshow','hashchange']
    for(const e of events)addEventListener(e,reset)
    pref.addEventListener('change',reset)
    const ro=new ResizeObserver(reset)
    for(const root of options.roots||[])ro.observe(root)
    schedule()
    return {reset,dispose(){dead=true;ro.disconnect();cancelAnimationFrame(raf);for(const e of events)removeEventListener(e,reset);removeEventListener('scroll',schedule);pref.removeEventListener('change',reset)}}
  }
  scope.sceneTime=sceneTime
})(window)
