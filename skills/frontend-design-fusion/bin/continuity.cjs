'use strict'
// Evidence from layout, text fragments and browser hit stacks. No bitmap or style injection.
function sample(){
 const ids=window.__flowIDs||(window.__flowIDs=new WeakMap());window.__flowNumber||=0
 const uid=e=>{if(!ids.has(e))ids.set(e,++window.__flowNumber);return ids.get(e)}
 const label=e=>e.localName+(e.id?'#'+e.id:e.classList.length?'.'+[...e.classList].slice(0,2).join('.'):'')
 const rnd=x=>Math.round(x*100)/100, style=e=>getComputedStyle(e)
 const colors=s=>s.match(/rgba?\([^)]*\)/g)||[]
 const alpha=s=>{let c=colors(s)[0];if(!c)return null;let n=c.slice(c.indexOf('(')+1,-1).split(',').map(Number);return n.length===3?1:(n[3]??null)}
 const combined=(a,b)=>a===1||b===1?1:a===null||b===null?null:a+(1-a)*b
 function profile(e,r){
  const s=style(e),base=alpha(s.backgroundColor),g=s.backgroundImage
  let opacity=1,fx=false,mask=false,blur=0
  for(let t=e;t&&t!==document.body;t=t.parentElement){
   let a=style(t);opacity*=Number(a.opacity)
   blur=Math.max(blur,Number(a.backdropFilter.match(/blur\(([.0-9]+)px/)?.[1]||0))
   mask||=a.maskImage!=='none'||a.clipPath!=='none';fx||=a.filter!=='none'||a.mixBlendMode!=='normal'
  }
  const pseudo=['::before','::after'].some(p=>{let a=getComputedStyle(e,p);return !['none','normal'].includes(a.content)&&a.display!=='none'&&(a.backgroundImage!=='none'||alpha(a.backgroundColor)>0)})
  // Only resolve simple full-box, axis-aligned gradients. Mixed layers are explicitly uncertain.
  const axis=g.match(/^linear-gradient\((?:(to (?:top|bottom|left|right)|0deg|90deg|180deg|270deg), )?rgba?\(/)
  const direction=axis?.[1]||'to bottom',horizontal=/left|right|^90deg|^270deg/.test(direction)
  const length=horizontal?r.width:r.height
  let stops=[],known=g==='none'||base===1
  if(axis&&!g.includes('), linear-gradient')&&s.backgroundSize==='auto'&&s.backgroundPosition==='0% 0%'){
   const raw=g.slice(g.indexOf('rgb'),-1).replace(/rgba?\([^)]*\)/g,c=>String(alpha(c))).split(/,\s*/)
   let ok=raw.length>=2
   raw.forEach((t,i)=>{
    const m=t.match(/^([0-9.]+)(?: ([0-9.]+)(px|%))?$/)
    if(!m||(!m[2]&&i!==0&&i!==raw.length-1)){ok=false;return}
    const loc=m[2]?+m[2]*(m[3]==='%'?length/100:1):i?length:0
    if(i&&loc<=(stops[i-1]?.[0]??0))ok=false
    stops.push([loc,+m[1]])
   })
   if(ok)known=true;else stops=[]
  }
  function cover(x,y){
   let u=horizontal?x-r.left:y-r.top
   if(/top|left|^0deg|^270deg/.test(direction))u=length-u
   let a=g==='none'?0:null
   if(stops.length){
    a=stops[0][1]
    for(let i=1;i<stops.length;i++){
     let [lo,b]=stops[i-1],[hi,c]=stops[i]
     if(u<lo)break
     a=u>=hi?c:b+(c-b)*(u-lo)/(hi-lo)
    }
   }
   const v=combined(base,a)
   return !known||mask||fx||v===null?null:rnd(v*opacity)
  }
  const x=r.left+r.width/2,y=r.top+r.height/2
  const levels=[cover(x,r.top+1),cover(x,y),cover(x,r.bottom-1),cover(r.left+1,y),cover(r.right-1,y)]
  return {cover,meta:{levels,blur,mask,pseudo,fx,opacity:rnd(opacity),paint:(s.backgroundColor+' '+g).slice(0,230),pointer:s.pointerEvents}}
 }
 const root=document.body,all=Array.from(root.querySelectorAll('*')).slice(0,3600)
 const layers=[],text=[],soft=[]
 const visible=r=>r.right>0&&r.left<innerWidth&&r.top<innerHeight&&r.bottom>0&&r.width>1&&r.height>1
 for(const e of all){
  const s=style(e)
  if(s.display==='none'||s.visibility!=='visible')continue
  const pinned=['fixed','sticky'].includes(s.position)
  if(!pinned&&s.opacity==='1'&&s.maskImage==='none'&&s.backdropFilter==='none')continue
  const r=e.getBoundingClientRect();if(!visible(r))continue
  if(soft.length<18&&(s.opacity!=='1'||s.maskImage!=='none'||s.backdropFilter!=='none'))soft.push({uid:uid(e),id:label(e),y:rnd(r.y),opacity:+s.opacity,mask:s.maskImage.slice(0,140),backdrop:s.backdropFilter})
  if(!pinned||layers.length>=16)continue
  const {meta,cover}=profile(e,r)
  layers.push({e,r,cover,info:{uid:uid(e),id:label(e),position:s.position,box:[r.left,r.top,r.width,r.height].map(rnd),...meta,under:[]}})
 }
 if(layers.length){
  const it=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),range=document.createRange()
  let t,n=0
  while((t=it.nextNode())&&n++<1800&&text.length<200){
   let e=t.parentElement
   if(!e||!t.nodeValue.trim()||e.closest('script,style,noscript,svg,[aria-hidden=true]'))continue
   if(!visible(e.getBoundingClientRect()))continue
   if(style(e).visibility!=='visible'||Number(style(e).opacity)<.1)continue
   range.selectNodeContents(t)
   for(const r of range.getClientRects())if(visible(r))text.push({e,r,txt:t.nodeValue.trim().slice(0,28)})
  }
 }
 const gaps=[]
 for(const a of layers){
  const {e,r,info,cover}=a
  for(const t of text){
   if(e.contains(t.e)||t.e.contains(e))continue
   const l=Math.max(0,r.left,t.r.left),u=Math.min(innerWidth,r.right,t.r.right),top=Math.max(0,r.top,t.r.top),end=Math.min(innerHeight,r.bottom,t.r.bottom)
   if(end-top<1||u-l<1)continue
   let best=null
   for(const y of [top+.55,(top+end)/2,end-.55]){
    for(const x of [(l+u)/2,l+.55,u-.55]){
     const c=cover(x,y)
     if(best&&((c??1)>=(best.alpha??1)))continue
     const stack=document.elementsFromPoint(x,y)
     const up=stack.indexOf(e),back=stack.indexOf(t.e)
     if(up<0||back<=up||stack[0]!==e)continue
     let stopped=false
     for(const other of stack.slice(up+1,back)){
      if(alpha(style(other).backgroundColor)===1&&style(other).opacity==='1'){stopped=true;break}
     }
     if(!stopped)best={node:uid(t.e),element:label(t.e),text:t.txt,y:rnd(t.r.y),midY:rnd(t.r.y+t.r.height/2),at:[rnd(x),rnd(y)],alpha:c,stack:stack.slice(0,5).map(label)}
    }
   }
   if(best)info.under.push(best)
   if(info.under.length>=26)break
  }
  for(const b of layers){
   if(a===b||e.contains(b.e)||b.e.contains(e))continue
   const d=b.r.top-r.bottom
   if(d<=0||d>innerHeight*.09||Math.min(r.right,b.r.right)-Math.max(r.left,b.r.left)<innerWidth*.25)continue
   const t=text.find(t=>!e.contains(t.e)&&!b.e.contains(t.e)&&t.r.top<b.r.top&&t.r.bottom>r.bottom&&t.r.left<Math.min(r.right,b.r.right)&&t.r.right>Math.max(r.left,b.r.left))
   if(t)gaps.push({from:info.uid,to:b.info.uid,px:rnd(d),text:t.txt})
  }
 }
 return {time:rnd(performance.now()),scroll:rnd(scrollY),vh:innerHeight,layers:layers.map(x=>x.info),soft,gaps}
}
function assess(frames){
 const groups=new Map(),seen=new Set(),notes=[],soft=new Map(),gaps=[]
 for(const [i,f]of frames.entries()){
  for(let v of f.layers){if(!groups.has(v.uid))groups.set(v.uid,[]);groups.get(v.uid).push({...v,i,scroll:f.scroll})}
  for(let v of f.soft){if(!soft.has(v.uid))soft.set(v.uid,[]);soft.get(v.uid).push(v)}
 }
 function add(kind,id,why,proof){
  let key=kind+id;if(!seen.has(key)){seen.add(key);notes.push({kind,id,why,proof})}
 }
 for(const [id,arr]of groups){
  let events=[],delta=null
  for(let a of arr)for(let b of arr){
   if(a.i>=b.i||Math.abs(b.scroll-a.scroll)<3)continue
   let dy=b.box[1]-a.box[1]
   if(b.i===a.i+1&&Math.abs(dy)>Math.abs(b.scroll-a.scroll)+5)delta=[a.i,b.i,dy,b.scroll-a.scroll]
   if(Math.abs(dy)>1.5||Math.abs(b.box[0]-a.box[0])>1.5)continue
   let pair=[a.i,b.i]
   if(b.i===a.i+1)for(const g of frames[b.i].gaps){
    let p=frames[a.i].gaps.find(x=>x.from===id&&x.to===g.to&&g.from===id&&Math.abs(g.px-x.px)<1)
    if(p&&p.text!==g.text)gaps.push([a.id,pair,p,g])
   }
   for(let t of a.under){
    let u=b.under.find(v=>v.node===t.node&&Math.abs(v.y-t.y)>2)||b.under.find(v=>v.text!==t.text&&v.node!==t.node)
    if(u)events.push({a,b,pair,t,u})
   }
  }
  let h=arr[0].id
  if(delta)add('复看',h,'相邻停点的层位移超过页面位移，核对是否为有意收展',delta)
  if(!events.length)continue
  const hits=events.flatMap(({a,b,pair,t,u})=>[[a,t,pair,u],[b,u,pair,t]]).sort((x,y)=>(x[1].alpha??2)-(y[1].alpha??2))
  const [s,t,pair,other]=hits[0],l=s.levels.filter(x=>x!==null),band=Math.max(...l)-Math.min(...l)
  const proof={frames:pair,frame:s.i,point:t.at,text:t.text,other:other.text,alpha:t.alpha,levels:s.levels,blur:s.blur}
  if(s.mask||s.pseudo||s.fx||s.blur||t.alpha===null)add('保留待核',h,'存在柔化、遮罩、附加绘制或复杂合成，单层透明度无法决定成像',proof)
  else if(t.alpha<.8&&band>.32&&Math.max(...l)>.9)add('复看',h,'同一驻留层的实色和透光区域并存，移动文字片段穿过低覆盖区域，请结合内容用途检查连续性',proof)
  else if(t.alpha<1)add('保留待核',h,'层下有内容运动，均匀透光或弱变化，需结合内容层次判断',proof)
  else add('观察',h,'抽样文字在实底下方，未见低覆盖交点',proof)
 }
 for(const [h,pair,p,g] of gaps)add('复看',h,'驻留层间有不同文字穿过的间隔，确认是否属于布局留白',{pair,px:g.px,from:p.text,to:g.text})
 for(const list of soft.values()){
  let s=list[0],values=list.map(v=>v.opacity)
  if(s.mask!=='none'||s.backdrop!=='none'||Math.max(...values)-Math.min(...values)>.05)
   add('保留待核',s.id,'存在独立过渡、遮罩或背景处理，观察其用途与可读性',{opacity:values,backdrop:s.backdrop,mask:s.mask})
 }
 return notes.sort((a,b)=>['复看','保留待核','观察'].indexOf(a.kind)-['复看','保留待核','观察'].indexOf(b.kind))
}
async function scan(p){
 // Wait for a usable scroll range and a stable layout before measuring a dynamic document.
 const ready=await p.evaluate(async()=>{
  const start=performance.now(),sizes=[]
  let stable=0,prior=''
  while(performance.now()-start<2350){
   const root=document.documentElement
   const info={height:innerHeight,limit:root.scrollHeight-innerHeight,width:root.scrollWidth,nodes:document.body?.childElementCount||0}
   const key=JSON.stringify(info),ms=Math.round(performance.now()-start)
   stable=key===prior?stable+1:0;prior=key
   sizes.push({ms,...info})
   if(document.readyState==='complete'&&info.limit>=8&&stable>=3&&ms>=370&&document.fonts?.status!=='loading')return {stable:true,info,sizes}
   await new Promise(resolve=>setTimeout(resolve,80))
  }
  return {stable:false,info:sizes.at(-1),sizes}
 })
 const info=ready.info
 if(!ready.stable)return {frames:[],notes:[],ready,limit:info?.limit,cacheable:false,scope:'unresolved layout or no travel'}
 const frames=[],scale=Math.min(info.limit*.58,info.height*.76)
 await p.mouse.move(Math.round((await p.evaluate(()=>innerWidth))*.47),Math.round(info.height*.69))
 for(const m of [0,.84,.044,.056,.09,-.045,.77,.034,-.061,-.71]){
  if(m)await p.mouse.wheel(0,Math.round(scale*m))
  await p.waitForTimeout(m?128:230)
  frames.push(await p.evaluate(sample))
 }
 // If passive sampling missed the weak side of a fixed gradient, test an actual
 // text fragment at that boundary. Act through the wheel, then remeasure. Never
 // change the DOM or infer success from predicted geometry.
 const attempts=[],visited=new Set(),initial=frames.slice()
 for(const f of initial.slice().reverse())for(const a of f.layers){
  if(visited.has(a.uid)||attempts.length>=2||a.mask||a.blur||a.fx||a.pseudo||!a.under.length)continue
  const track=initial.flatMap(q=>q.layers.filter(x=>x.uid===a.uid&&Math.abs(x.box[1]-a.box[1])<1.5).map(x=>[q.scroll,x]))
  if(new Set(track.map(x=>x[0])).size<2)continue
  const [top,mid,bottom]=a.levels
  if([top,mid,bottom].includes(null)||Math.min(top,bottom)>=mid-.32||track.some(x=>x[1].under.some(t=>t.alpha!==null&&t.alpha<.8)))continue
  const goal=a.box[1]+(top<bottom?1:a.box[3]-1)
  const candidates=a.under.map(t=>({node:t.node,to:f.scroll+t.midY-goal})).filter(t=>t.to>0&&t.to<info.limit)
  const cur=frames.at(-1).scroll
  candidates.sort((x,y)=>Math.abs(x.to-cur)-Math.abs(y.to-cur))
  if(!candidates.length)continue
  const t=candidates[0],dy=Math.round(t.to-cur)
  if(!dy)continue
  visited.add(a.uid);attempts.push({layer:a.uid,node:t.node,from:cur,dy,goal})
  for(const offset of [dy,-dy]){
   await p.mouse.wheel(0,offset)
   await p.waitForTimeout(195)
   frames.push(await p.evaluate(sample))
  }
 }
 const moved=frames.some((f,i)=>i&&f.scroll>frames[i-1].scroll+2)&&frames.some((f,i)=>i&&f.scroll<frames[i-1].scroll-2)
 const unchanged=await p.evaluate(old=>document.documentElement.scrollHeight-innerHeight===old.limit&&innerHeight===old.height,info)
 return {frames,notes:assess(frames),limit:info.limit,ready,attempts,cacheable:!!moved&&unchanged,scope:'document wheel forward and reverse'}
}
module.exports={scan,assess}
