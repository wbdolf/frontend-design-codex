// Install once on the document that owns the form, before its key handlers.
// Restrict the rule to commit controls. Editing text and navigation retain repeat.
function guardCommitRepeat(root,selector){
 const suppress=e=>{
  if(e.repeat&&(e.key==='Enter'||e.key===' ')&&e.target.closest?.(selector)){
   e.preventDefault()
   e.stopImmediatePropagation()
  }
 }
 root.addEventListener('keydown',suppress,true)
 return ()=>root.removeEventListener('keydown',suppress,true)
}
