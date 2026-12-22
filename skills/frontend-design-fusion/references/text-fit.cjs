// Use only on a disposable local test page. No dependencies.
function enlarge(){
 if(window.__fitObserver)return window.__fitObserver.refresh()
 const saved=new WeakMap()
 function scale(){
  const nodes=[...document.querySelectorAll('body,body *:not(svg *)')]
  for(const e of nodes){
   if(!saved.has(e))saved.set(e,[e.style.fontSize,e.style.getPropertyPriority('font-size')])
   e.style.setProperty('font-size',...saved.get(e))
  }
  const size=nodes.map(e=>parseFloat(getComputedStyle(e).fontSize))
  nodes.forEach((e,i)=>e.style.setProperty('font-size',size[i]*2+'px','important'))
 }
 scale()
 window.__fitObserver=new MutationObserver(ms=>{if(ms.some(m=>[...m.addedNodes].some(n=>n.nodeType===1&&!n.closest('svg'))))scale()})
 window.__fitObserver.refresh=scale
 window.addEventListener('resize',scale)
 window.__fitObserver.observe(document.body,{childList:true,subtree:true})
}
function inspect(){
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),lines=[],issues=[]
 while(walker.nextNode()){
  const n=walker.currentNode,e=n.parentElement,t=n.textContent.trim().slice(0,64)
  if(!t||e.closest('svg,script,style,template,noscript'))continue
  let l=0,r=innerWidth,u=-Infinity,b=Infinity,skip=false
  for(let a=e;a;a=a.parentElement){
   const s=getComputedStyle(a)
   if(s.display==='none'||s.visibility==='hidden'||+s.opacity<.1){skip=true;break}
   const box=a.getBoundingClientRect()
   if(['clip','hidden'].includes(s.overflowX)){l=Math.max(l,box.left);r=Math.min(r,box.right)}
   if(['clip','hidden'].includes(s.overflowY)){u=Math.max(u,box.top);b=Math.min(b,box.bottom)}
  }
  if(skip)continue
  let range=new Range();range.selectNodeContents(n)
  for(const q of range.getClientRects()){
   if(!q.width||!q.height||q.bottom<=0||q.top>=innerHeight)continue
   const line={t,x:q.left,y:q.top,right:q.right,bottom:q.bottom}
   if(q.left<l-1||q.right>r+1||q.top<u-2||q.bottom>b+2)issues.push(['clip',line])
   lines.push(line)
  }
 }
 lines.sort((a,b)=>a.y-b.y)
 for(let i=0;i<lines.length;i++){
  const a=lines[i]
  for(let j=i+1;j<lines.length&&lines[j].y<a.bottom;j++){
   const c=lines[j]
   if(Math.min(a.right,c.right)-Math.max(a.x,c.x)>3&&Math.min(a.bottom,c.bottom)-c.y>.25*Math.min(a.bottom-a.y,c.bottom-c.y))issues.push(['overlap',a,c])
  }
 }
 return {width:innerWidth,lines,issues}
}
module.exports={enlarge,inspect}
