// Optional, dependency-free, for numeric motion channels only. Project valid state
// and render semantic UI before calling set. Keep numbers in the UI out of the spring.
// const fold = createResponse({angle:0,light:0}, ({angle,light})=>draw(angle,light))
// fold.set({angle:85,light:0.6}); fold.set({angle:0}); fold.dispose()
function createResponse(initial, paint, {seconds=.42}={}) {
  if(!Number.isFinite(seconds)||seconds<=0||typeof paint!=='function')throw TypeError('Invalid duration or renderer')
  const keys=Object.keys(initial)
  if(!keys.length||keys.some(k=>!Number.isFinite(initial[k])))throw TypeError('Expected finite channels')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const pos={...initial}, target={...initial}, velocity=Object.fromEntries(keys.map(k=>[k,0]))
  let last=0, end=0, frame=0, disposed=false
  const rate=9/seconds
  function present(){paint({...pos})}
  function stop(){
    if(frame)cancelAnimationFrame(frame)
    frame=0
  }
  function settle(){
    stop()
    for(const k of keys){pos[k]=target[k];velocity[k]=0}
    if(!disposed)present()
  }
  function interrupted(){
    if((document.hidden||reduced.matches)&&frame)settle()
  }
  function advance(t){
    frame=0
    if(disposed)return
    if(reduced.matches||document.hidden||t>=end){settle();return}
    // Analytic solution of a critically damped oscillator, retaining velocity on reversal.
    const dt=Math.max(0,t-last)/1000, decay=Math.exp(-rate*dt)
    last=Math.max(t,last)
    for(const k of keys){
      const delta=pos[k]-target[k], a=velocity[k]+rate*delta
      pos[k]=target[k]+(delta+a*dt)*decay
      velocity[k]=(velocity[k]-rate*a*dt)*decay
    }
    present()
    if(!disposed&&!frame)frame=requestAnimationFrame(advance)
  }
  function set(values,{immediate=false}={}){
    if(disposed)throw Error('Disposed response')
    for(const [k,v] of Object.entries(values))if(!keys.includes(k)||!Number.isFinite(v))throw TypeError('Invalid channel '+k)
    const changed=Object.keys(values).some(k=>values[k]!==target[k])
    Object.assign(target,values)
    if(immediate||reduced.matches||document.hidden||!window.requestAnimationFrame){settle();return}
    if(!changed)return
    const now=performance.now()
    end=now+seconds*1000
    if(!frame){last=now;frame=requestAnimationFrame(advance)}
  }
  function dispose(){
    disposed=true;stop()
    reduced.removeEventListener('change',interrupted)
    document.removeEventListener('visibilitychange',interrupted)
  }
  present()
  reduced.addEventListener('change',interrupted)
  document.addEventListener('visibilitychange',interrupted)
  return {set,dispose}
}
