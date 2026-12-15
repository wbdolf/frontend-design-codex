// Optional classic script. A borderless vertical section and its sticky stage.
// Read the scrollport, never wheel deltas. Render only into non-sizing descendants.
function watchSection({section,stage,root=window,inset=0,render}){
  if(!section?.contains(stage)||stage===section||typeof render!=='function'||
    !Number.isFinite(inset)||(root!==window&&!root?.contains(section)))throw TypeError('Invalid section')
  const signal=new AbortController(),opt={passive:true,signal:signal.signal}
  const media=matchMedia('(prefers-reduced-motion: reduce)')
  let frame=0,closed=false
  function update(){
    frame=0
    if(closed||document.hidden||!section.isConnected)return
    const origin=root===window?0:root.getBoundingClientRect().top+root.clientTop
    const s=section.getBoundingClientRect()
    const range=Math.max(0,s.height-stage.getBoundingClientRect().height)
    const travel=origin+inset-s.top
    const progress=range?Math.max(0,Math.min(1,travel/range)):1
    render({progress,range,reduced:media.matches,active:range>0&&travel>=0&&travel<=range})
  }
  function refresh(){
    if(!closed&&!frame&&!document.hidden)frame=requestAnimationFrame(update)
  }
  function stop(){cancelAnimationFrame(frame);frame=0}
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(refresh):null
  for(const el of [section,stage,root===window?document.documentElement:root])ro?.observe(el)
  root.addEventListener('scroll',refresh,opt)
  window.addEventListener('resize',refresh,opt)
  window.addEventListener('pageshow',refresh,opt)
  document.addEventListener('visibilitychange',()=>document.hidden?stop():refresh(),opt)
  media.addEventListener('change',refresh,opt)
  document.fonts?.ready.then(refresh)
  refresh()
  return {refresh,dispose(){closed=true;stop();ro?.disconnect();signal.abort()}}
}
