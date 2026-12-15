// Optional classic script for in-document navigation. Call commit once, synchronously.
// The caller owns model state, focus, scroll and stable CSS view-transition-name values.
function createPassage(){
  const media=matchMedia('(prefers-reduced-motion: reduce)')
  const root=document.documentElement
  let token=0, active=null, fallback=null
  const skip=()=>{active?.skipTransition();fallback?.cancel()}
  const reduce=()=>{if(media.matches)skip()}
  media.addEventListener('change',reduce)
  function move(commit,{back=false,panel}={}){
    const ticket=++token
    skip()
    let done=false
    const change=()=>{
      if(done||ticket!==token)return
      done=true
      commit()
    }
    function local(){
      change()
      if(ticket!==token||media.matches)return Promise.resolve()
      const el=typeof panel==='function'?panel():panel
      if(!el?.isConnected||!el.animate)return Promise.resolve()
      fallback=el.animate([{opacity:.28,translate:back?'0 -9px':'0 9px'},{opacity:1,translate:'0 0'}],
        {duration:220,easing:'cubic-bezier(.18,.75,.25,1)'})
      return fallback.finished.catch(e=>{if(e.name!=='AbortError')throw e})
    }
    if(media.matches||!document.startViewTransition)return local()
    root.dataset.passage=back?'back':'forward'
    let view
    try{view=document.startViewTransition(change)}
    catch(err){if(done)throw err;return local()}
    active=view
    view.ready.catch(()=>{}) // An interrupted snapshot may reject. Never repeat a commit.
    return view.finished.finally(()=>{if(active===view)active=null})
  }
  move.dispose=()=>{++token;skip();media.removeEventListener('change',reduce);delete root.dataset.passage}
  return move
}
