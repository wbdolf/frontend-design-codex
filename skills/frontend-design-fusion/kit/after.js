/* For small forms with a single primary action. Keep labels, live region,
   describedby and actual input. Run once before any user interaction.
   Prefer direct markup. Check flex/grid order and actual viewport fit. */
;(function(root){
 'use strict'
 function place(message,submit){
  if(!message?.parentElement||!submit?.isConnected||message.ownerDocument!==submit.ownerDocument||
     message.contains(submit)||submit.contains(message))throw TypeError('unrelated')
  const doc=message.ownerDocument
  let scope=message.parentElement
  while(scope&&!scope.contains(submit))scope=scope.parentElement
  if(!scope||scope===doc.body||scope===doc.documentElement)throw Error('needs a common local form')
  let row=submit
  while(row.parentElement!==scope)row=row.parentElement
  if(row.compareDocumentPosition(message)&4)return ()=>{}
  let origin=doc.createComment('feedback here')
  message.before(origin);row.after(message)
  return ()=>{if(origin.parentNode)origin.replaceWith(message)}
 }
 root.OmegaAfter={place}
})(globalThis)
