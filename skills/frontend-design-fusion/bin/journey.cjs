'use strict'
// Local diagnostic snapshots. No storage values, form contents or query values.
function capture(){
 const one=e=>(e?.getAttribute('aria-label')||e?.innerText||e?.id||'').trim().replace(/\s+/g,' ').slice(0,52)
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible'
 const all=q=>Array.from(document.querySelectorAll(q)).filter(visible)
 const layers=all('dialog[open],[aria-modal=true],[role=dialog],:popover-open')
 const top=layers.at(-1)
 const actions=top?[...top.querySelectorAll('button,a,[role=button]')].filter(visible).slice(0,24).map((e,i)=>{
  const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2
  return [i,one(e),e.contains(document.elementFromPoint(x,y)),Math.round(y)]
 }):[]
 const route=location.pathname+'?'+[...new URLSearchParams(location.search).keys()].join('&')+location.hash.slice(0,64)
 return {route,filled:all('input:not([type=hidden]):not([type=password]),textarea,select').slice(0,24).map(e=>[e.name||e.id||e.type,['radio','checkbox'].includes(e.type)?e.checked:!!e.value]),depth:history.length,title:document.title.slice(0,70),heading:one(all('h1,main h2')[0]),layer:top?one(top.querySelector('h1,h2,h3'))||top.id||'open':'',actions,
 active:all('[aria-current]:not([aria-current=false]),[aria-selected=true],[aria-pressed=true],:checked').slice(0,8).map(one),
 focus:document.activeElement===document.body?'BODY':one(document.activeElement),y:Math.round(scrollY)}
}
function lost(before,after){
 if(!before?.layer||before.layer!==after?.layer)return []
 return before.actions.filter(([i,name,hit])=>hit&&name&&after.actions.some(([j,n,h])=>j===i&&n===name&&!h)).map(x=>x[1])
}
function trace(d){
 const lines=[]
 let prev
 for(const [i,s] of d.steps.entries()){
  const cur=s.journey,op=s.step[0]
  if(!cur||s.error){lines.push([i,'unverified',s.error?.slice(0,60)]);prev=null;continue}
  const missing=lost(prev,cur)
  if(!prev||prev.route!==cur.route||prev.layer!==cur.layer||prev.heading!==cur.heading||missing.length||['back','forward','reload','direct'].includes(op)||JSON.stringify(prev.active)!==JSON.stringify(cur.active)){
   lines.push([i,cur.route,cur.heading,cur.layer,cur.focus,cur.y,cur.active,missing])
  }
  prev=cur
 }
 return lines
}
function summarize(ds){
 return ds.map(d=>d.device+' '+JSON.stringify(trace(d)).slice(0,1300)).join('\n')
}
module.exports={capture,lost,trace,summarize}
function delta(a,b){
 const result=[]
 for(const d of a.result){
  const e=b.result.find(x=>String(x.device)===String(d.device))
  if(!e){result.push([d.device,'missing']);continue}
  d.steps.forEach((s,i)=>{
   const next=e.steps[i],u=s.journey,v=next?.journey
   if(!u||!v||s.error||next.error){result.push([d.device,i,'unverified']);return}
   const changes={}
   for(const k of ['heading','layer','active','focus','route'])if(JSON.stringify(u[k])!==JSON.stringify(v[k]))changes[k]=[u[k],v[k]]
   const missing=lost(u,v)
   if(missing.length)changes.notHit=missing
   if(Object.keys(changes).length)result.push([d.device,i,changes])
  })
 }
 return result
}
module.exports.delta=delta
