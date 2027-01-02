'use strict'
// Non-destructive keyboard exploration in a separate, disposable browser context.
async function probe(p){
 const observations=[]
 const links=await p.evaluate(()=>[...document.links].filter(a=>a.hash&&a.origin===location.origin&&a.pathname===location.pathname&&document.getElementById(a.hash.slice(1))&&a.offsetWidth).slice(0,6).map(a=>a.hash))
 const read=async(action)=>{
  await p.waitForTimeout(110)
  const rec=await p.evaluate(()=>{
   const e=document.activeElement
   if(!e||e===document.body)return {y:scrollY}
   const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y)
   const label=a=>a&&[a.localName,a.id,a.getAttribute('aria-label')||a.innerText?.slice(0,25)]
   return {focus:label(e),y:scrollY,at:[x,y],covered:!t||!e.contains(t),by:label(t)}
  })
  observations.push({action,...rec})
 }
 for(const k of ['Tab','Tab','Tab','Shift+Tab']){await p.keyboard.press(k);await read(k)}
 for(const h of links.slice(1,3)){
  await p.evaluate(h=>location.hash=h,h);await p.waitForTimeout(435)
  await p.keyboard.press('Shift+Tab');await read(h+' → Shift+Tab')
 }
 return observations
}
function summarize(report){
 const rows=[],add=(device,type,at,detail)=>rows.push({device,type,at,detail})
 for(const d of report.keys||[])for(const s of d.session||[])if(s.covered)add(d.device,'focus',s.action,[s.focus,s.by])
 for(const d of report.result){
  for(const [i,x] of d.steps.entries()){
   const prev=d.steps[i-1],m=x.witness
   if(!m||x.error){add(d.device,'unknown',i,x.error);continue}
   if(prev?.focus&&!x.focus&&['key','click','at'].includes(x.step[0]))add(d.device,'focus reset',i,prev.focus.id)
   if(x.step[0]==='key'&&x.focus&&!x.focus.ownsCenter)add(d.device,'focus',i,x.focus.id)
   if(x.documentSize?.[0]>d.device[0]+2)add(d.device,'overflow',i,x.documentSize[0])
   if(x.visual&&prev?.visual&&x.journey?.layer&&prev.journey?.layer===x.journey.layer){
    for(const t of require('./continuity21.cjs').audit([prev.visual,...(x.motion||[]),x.visual]))add(d.device,'control',i,t)
   }
   if(!prev?.witness)continue
   const gone=require('./journey.cjs').lost(prev.journey,x.journey)
   if(gone.length)add(d.device,'lost hit',i,gone)
   if(x.journey?.layer&&prev.journey?.layer===x.journey.layer&&x.journey.y!==prev.journey.y)add(d.device,'underlay moved',i,[prev.journey.y,x.journey.y])
   if(['back','forward','direct'].includes(x.step[0]))add(d.device,'history',i,[prev.journey?.route,x.journey?.route,x.journey?.layer])
   for(const v of m.choices)if(v.name&&v.fraction*v.alpha<.01&&!prev.witness.choices.some(c=>c.name===v.name))add(d.device,'offscreen state',i,v.name)
   if(x.step[0]==='reload')add(d.device,'reopen',i,[prev.witness.choices.map(v=>v.name),m.choices.map(v=>v.name)])
   for(const b of prev.controls||[]){
    if(!b.ownsCenter)continue
    const [x0,y0,w,h]=b.rect
    const next=x.controls?.find(n=>n.ownsCenter&&n.id!==b.id&&Math.abs(n.rect[0]-x0)<w*.3&&Math.abs(n.rect[1]-y0)<h*.3)
    if(next&&['at','click','key'].includes(x.step[0]))add(d.device,'replacement',i,[b.text,next.text])
   }
  }
 }
 report.perception=report.result.map(d=>({device:d.device,flags:require('./perception.cjs').flags(d.steps.flatMap(s=>[...(s.motion||[]),s.visual]))}))
 for(const x of report.perception)for(const f of x.flags)add(x.device,'clip candidate',f[0],f.slice(1))
 const exposure=[]
 for(const d of report.paths||[]){
  const s=d.session;if(!s)continue
  const freq=report.plan.watch.map((name,j)=>s.stops.filter(p=>p.scene[j].some(o=>o.fraction*o.alpha>=.8)).length)
  exposure.push([d.device,s.variant,s.covered,freq])
 }
 report.audit={rows,exposure}
 return ['独立键盘和状态线索，先复现再定级。未采到不代表没有。',JSON.stringify(rows.slice(0,9)).slice(0,900),'多速阅读各 watch 至少八成可见的停点数 '+JSON.stringify(exposure).slice(0,650)].join('\n')
}
module.exports={probe,summarize}
if(require.main===module){
 const fs=require('fs')
 const data=process.argv.slice(2).map(tag=>{
  if(!/^[\w-]+$/.test(tag))throw Error('Invalid tag')
  return JSON.parse(fs.readFileSync('evidence/'+tag+'/report.json'))
 })
 const [a,b]=data
 if(data.length!==2||!a.audit||!b.audit||JSON.stringify(a.plan)!==JSON.stringify(b.plan))throw Error('需要两个同计划 witness 记录')
 const compare=r=>({risks:r.audit.rows.map(x=>[x.device,x.type,x.at,x.detail]),stops:r.audit.exposure,errors:r.result.flatMap(d=>d.errors.concat(d.steps.filter(s=>s.error).map(s=>s.error))),keyboard:r.keys.map(d=>[d.device,d.session?.length,d.error])})
 const diff={continuity:require('./continuity21.cjs').differences(a,b),changed:require('./journey.cjs').delta(a,b),before:compare(a),after:compare(b)}
 fs.writeFileSync('contrast-'+process.argv[3]+'.json',JSON.stringify(diff,null,1),{flag:'wx'})
 console.log(JSON.stringify(diff).slice(0,2100))
}
