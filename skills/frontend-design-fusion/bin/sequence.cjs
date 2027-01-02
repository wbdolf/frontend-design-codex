'use strict'
// Compare the same screen location in forward, paused and reverse reading.
// No technology or author-supplied choreography claims enter the editorial summary.
function sequence(frames,cut,state){
 const {height:H,width:W,range,layout}=state,down=frames.slice(0,cut),up=frames.slice(cut)
 const coverage=a=>a.length?[a[0].y,a.at(-1).y]:null
 function focus(f){
  let best=null,weight=0
  for(let i=0;i<f.parts.length;i++){
   const part=f.parts[i]
   if(!part)continue
   const y=part.top,h=layout[i]?.height||0
   const span=Math.max(0,Math.min(H*.8,y+h)-Math.max(H*.2,y))
   if(span>weight){best=i;weight=span}
  }
  return best
 }
 function change(a,b){
  if(!a||!b||a.id!==b.id)return null
  return Math.abs(a.cx-b.cx)>3||Math.abs(a.cy-b.cy)>3||Math.abs(a.w-b.w)>3||Math.abs(a.h-b.h)>3||Math.abs(a.opacity-b.opacity)>.07||a.style!==b.style
 }
 const transitions=[],chapters=layout.map((z,i)=>{
  const samples=down.filter(x=>focus(x)===i)
  const images=new Map()
  for(const f of samples)for(const m of f.subjects||[]){
   if(m.area<.035)continue
   if(!images.has(m.id))images.set(m.id,[])
   images.get(m.id).push([f.y,m])
  }
  const order=[...images.values()].sort((a,b)=>Math.max(...b.map(o=>o[1].area))-Math.max(...a.map(o=>o[1].area)))
  const lead=order[0]
  return {title:z.title,section:i,range:coverage(samples),assets:order.map(xs=>({id:xs[0][1].id,label:xs[0][1].label,
   interval:[xs[0][0],xs.at(-1)[0]],changed:xs.some(o=>change(o[1],xs[0][1])),uncertain:xs.some(o=>o[1].uncertain)})),lead:lead?.[0][1].label||null}
 })
 for(let i=1;i<chapters.length;i++){
  const a=chapters[i-1],b=chapters[i]
  const same=a.assets.filter(s=>b.assets.some(t=>t.id===s.id))
  const y=b.range?.[0]
  const nearby=y==null?[]:down.filter(s=>Math.abs(s.y-y)<H*.38)
  const shared=same.map(s=>{
   const v=nearby.map(f=>f.subjects?.find(m=>m.id===s.id)).filter(Boolean)
   return {id:s.id,label:s.label,changed:v.length<2?null:v.some(m=>change(m,v[0])),samples:v.length,uncertain:v.some(m=>m.uncertain)}
  })
  const first=nearby.find(s=>focus(s)===i-1),last=nearby.filter(s=>focus(s)===i).at(-1)
  const name=f=>f?.subjects?.[0]?.label||null
  transitions.push({from:i-1,to:i,at:y??null,prior:name(first),next:name(last),shared,covered:!!first&&!!last})
 }
 const returns=[]
 for(const frame of up){
  const match=down.reduce((a,b)=>Math.abs(b.y-frame.y)<Math.abs(a.y-frame.y)?b:a,down[0])
  if(!match||Math.abs(match.y-frame.y)>2)continue
  const ids=f=>new Set((f.subjects||[]).filter(m=>(m.exposure??m.area)>.035).map(m=>m.id))
  const was=ids(match),now=ids(frame)
  if([...was].some(i=>!now.has(i))||[...now].some(i=>!was.has(i)))returns.push([frame.y,'主体集合变化',true])
  for(const m of frame.subjects||[]){
   const prev=match.subjects?.find(t=>t.id===m.id)
   if(change(prev,m)===true)returns.push([frame.y,m.label,prev.uncertain||m.uncertain])
  }
 }
 const brief={实际往返:[coverage(down),coverage(up),range],章节_首要画面:chapters.map(c=>[c.title.slice(0,22),c.lead,c.range]),
  交接_位置_离开_进入_跨段同一元素:transitions.map(t=>[t.at,t.prior,t.next,t.covered?t.shared.slice(0,2).map(s=>[s.label,s.changed,s.uncertain?'合成待核':'']):null]),
  原位回程差异:returns.slice(0,3),说明:'同一元素仅凭浏览器身份。true 为外观或相对文档几何变化，可能是粘附。空数组不排除匹配剪辑。由内容判断因果、主次和停顿。'}
 return {chapters,transitions,returns,brief}
}
module.exports={sequence}
