function inspect({scope,label=':scope',text,control=':scope',full=false}){
 const err=reason=>({found:false,visible:false,focused:false,reason})
 const roots=document.querySelectorAll(scope)
 if(roots.length!==1)return err('scope count '+roots.length)
 const root=roots[0]
 function one(q){const list=q===':scope'?[root]:root.querySelectorAll(q);return list.length===1?list[0]:null}
 const el=one(label),button=one(control)
 if(!el||!button)return err('missing or ambiguous selector')
 let walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),s='',nodes=[]
 while(walk.nextNode()){
  let n=walk.currentNode
  if(!n.parentElement.getClientRects().length||n.parentElement.closest('script,style'))continue
  for(let i=0;i<n.length;i++)if(!/\s/.test(n.data[i])){nodes.push([n,i]);s+=n.data[i]}
 }
 let key=(text||s).replace(/\s/g,''),i=s.indexOf(key)
 if(!key||i<0||i!==s.lastIndexOf(key))return err('missing or repeated text')
 let r=document.createRange(),[end,j]=nodes[i+key.length-1]
 r.setStart(...nodes[i]);r.setEnd(end,j+1)
 function rect(b,node){
  let {left,top,right,bottom,width,height}=b
  let bounds=width>0&&height>0&&left>=0&&top>=0&&right<=innerWidth&&bottom<=innerHeight
  let hit=bounds&&[.08,.5,.92].every(u=>[.15,.5,.85].every(v=>node.contains(document.elementFromPoint(left+width*u,top+height*v))))
  return {left,top,right,bottom,bounds,hit}
 }
 let boxes=Array.from(r.getClientRects()).filter(b=>b.width&&b.height).map(b=>rect(b,el))
 let active=button.contains(document.activeElement),box=rect(button.getBoundingClientRect(),button)
 let enabled=!button.matches(':disabled,[aria-disabled="true"]')&&!button.closest('[inert]')&&!!button.getClientRects().length
 const painted=e=>!e.checkVisibility||e.checkVisibility({opacityProperty:true,visibilityProperty:true})
 let visible=!!boxes.length&&boxes.every(b=>b.hit)&&painted(el)&&Array.from(new Set(nodes.slice(i,i+key.length).map(a=>a[0].parentElement))).every(painted)
 return {found:true,visible,focused:active,enabled,box,boxes,ready:visible&&enabled&&painted(button)&&(!full||box.hit)}
}
module.exports={inspect}
