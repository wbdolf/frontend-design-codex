// Pass a native dialog with a real button [data-dismiss] and a scroll pane [data-body].
export function reader(dialog,{positions}={}) {
 const button = dialog.querySelector('[data-dismiss]')
 const body = dialog.querySelector('[data-body]')
 if (!button || !body || body.contains(button)) throw new Error('Keep close outside scrolling content')
 let previous, restore, key
 const signal = new AbortController()
 const on = (target,type,fn) => target.addEventListener(type,fn,{signal:signal.signal})
 // Native close steps can hide the scroll pane before the close event fires.
 function save(){if(dialog.open&&key!=null)positions?.set(key,body.scrollTop)}
 on(body,'scroll',save)
 on(dialog,'cancel',save)
 function close(){ if(dialog.open){save();dialog.close();release()} }
 function release(){
   if(!restore)return
   restore()
   restore = null
   if(previous?.isConnected) previous.focus({preventScroll:true})
   previous = null
 }
 on(button,'click',e=>{e.preventDefault();close()})
 on(dialog,'close',()=>{if(!dialog.open)release()})
 function open(origin=document.activeElement,recordKey){
   if(dialog.open)return
   release()
   previous=origin
   key=recordKey
   const root=document.documentElement
   const old=root.style.overflow
   dialog.showModal()
   root.style.overflow='hidden'
   restore=()=>{root.style.overflow=old}
   body.scrollTop=key==null?0:(positions?.get(key)??0)
   button.focus({preventScroll:true})
 }
 return {open,close,destroy(){close();release();signal.abort()}}
}
