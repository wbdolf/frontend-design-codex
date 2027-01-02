'use strict'
// Run only inside an offline disposable simulation. Never infer a defect from change alone.
function shape(){
 const rows=[],counts=new Map()
 for(const el of document.querySelectorAll('svg,img,canvas,video')){
  if(rows.length===48)break
  const b=el.getBoundingClientRect()
  if(b.width<48||b.height<30)continue
  const m=el.querySelector('path,polygon,ellipse,circle,rect')
  const c=m?.getScreenCTM()
  const source=m?.getAttribute('d')||el.currentSrc||el.getAttribute('viewBox')||el.id
  if(!source)continue
  const r=c?Math.hypot(c.a,c.b)/Math.hypot(c.c,c.d):b.width/b.height
  if(!Number.isFinite(r)||r<=0)continue
  const token=source.slice(0,80),i=counts.get(token)||0;counts.set(token,i+1)
  rows.push({key:i+'|'+token,r:+r.toFixed(4),fit:getComputedStyle(el).objectFit,w:Math.round(b.width),h:Math.round(b.height)})
 }
 return rows
}
function changes(a,b){
 const hits=[],index=new Map(b.map(q=>[q.key,q]))
 for(const row of a){
  const next=index.get(row.key)
  if(next&&Math.abs(Math.log(next.r/row.r))>.04)hits.push([row.key.slice(0,22),row.r,next.r,row.fit])
 }
 return hits.slice(0,6)
}
function layer(){
 const d=[...document.querySelectorAll('dialog[open],[aria-modal=true],[role=dialog],:popover-open')].reverse().find(e=>e.getClientRects().length)
 if(!d)return null
 const target=[d,...d.querySelectorAll('*')].find(e=>e.scrollHeight>e.clientHeight+2&&/auto|scroll/.test(getComputedStyle(e).overflowY))||d
 const b=target.getBoundingClientRect()
 const buttons=[...d.querySelectorAll('button,a,[role=button]')].slice(0,16).map(e=>{
  const q=e.getBoundingClientRect(),x=q.x+q.width/2,y=q.y+q.height/2
  return [(e.getAttribute('aria-label')||e.innerText).slice(0,26),Math.round(y),!!q.width&&e.contains(document.elementFromPoint(x,y))]
 })
 return {bg:scrollY,y:target.scrollTop,max:target.scrollHeight-target.clientHeight,at:[(Math.max(0,b.left)+Math.min(innerWidth,b.right))/2,(Math.max(0,b.top)+Math.min(innerHeight,b.bottom))/2],buttons}
}
async function sample(p){
 const ranges=[],layers=[],unknown=[]
 const settle=()=>p.waitForTimeout(195)
 const sliders=p.locator('input[type=range]:visible:enabled')
 const count=Math.min(3,await sliders.count())
 const text=p.locator('input:is([type=text],:not([type])):visible:enabled:not([readonly]):not(form *)').first()
 const initial=count&&await text.count()?await text.inputValue():''
 const lengths=initial.length>=4?[initial.length,Math.ceil(initial.length/2)]:[initial.length]
 for(const length of lengths){
 if(length!==initial.length)await text.fill(initial.slice(0,length),{timeout:800})
 for(let i=0;i<count;i++){
  try{
   const e=sliders.nth(i),id=await e.evaluate(e=>e.id||e.name||e.getAttribute('aria-label'))
   await e.focus({timeout:650})
   const value=await e.inputValue(),before=await p.evaluate(shape)
   await p.keyboard.press('Home');await settle()
   const low=await p.evaluate(shape)
   await p.keyboard.press('End');await settle()
   const high=await p.evaluate(shape)
   ranges.push({id,length,value,drift:changes(low,high),before,low,high})
   await e.fill(value,{timeout:650})
  }catch(e){unknown.push(String(e).slice(0,96))}
 }
 }
 if(count)await p.reload({waitUntil:'domcontentloaded'})
 if(await p.locator('dialog,[role=dialog],[popover],[aria-haspopup=dialog]').count()){
  const choices=p.locator('button:visible:not([disabled]):not(form *),[aria-haspopup=dialog]:visible:not(form *)')
  const ids=await choices.evaluateAll(es=>es.map((e,i)=>[i,e.matches('[aria-haspopup=dialog],[popovertarget],[aria-controls]')?3:e.querySelector('img,svg,picture')?2:1,(e.getAttribute('aria-label')||e.innerText).slice(0,38),Math.round(e.offsetWidth*e.offsetHeight)]).sort((a,b)=>b[1]-a[1]||b[3]-a[3]).slice(0,6))
  const seen=new Set()
  for(const [i,,name] of ids){
   try{
    const el=choices.nth(i)
    await el.click({timeout:800});await settle()
    const a=await p.evaluate(layer)
    if(!a){await p.reload({waitUntil:'domcontentloaded'});continue}
    const key=JSON.stringify([name,a.max,a.buttons.map(v=>[v[0],v[1]])])
    if(!seen.has(key)){
     seen.add(key)
     await p.mouse.move(...a.at)
     const eye=require('./perception.cjs'),trace=[a],frames=[await p.evaluate(eye.sample)]
     if(a.max>0){
      const edge=a.buttons.filter(v=>v[2]).sort((u,v)=>u[1]-v[1])[0]
      const box=frames[0].rows.find(r=>r.name===edge?.[0]&&r.layer)
      const cap=Math.max(2,Math.min(a.max,Math.round((box?.h||32)*2.5)))
      for(const dy of [Math.ceil(cap*.4),Math.ceil(cap*.24),Math.ceil(cap*.36),-Math.ceil(cap*.4)]){
       await p.mouse.wheel(0,dy);await p.waitForTimeout(90);frames.push(await p.evaluate(eye.sample))
      }
     }
     for(const dy of [Math.min(1800,a.max+210),360,-280]){
      await p.mouse.wheel(0,dy);await settle();trace.push(await p.evaluate(layer));frames.push(await p.evaluate(eye.sample))
     }
     layers.push({name,trace,frames,control:require("./continuity21.cjs").audit(frames),clipping:eye.flags(frames)})
    }
    await p.keyboard.press('Escape');await settle()
    if(await p.evaluate(layer)){unknown.push('layer remains after Escape');break}
    if(seen.size>=4)break
   }catch(e){unknown.push(String(e).slice(0,90));break}
  }
 }
 return {ranges,layers,unknown}
}
function brief(r){
 if(!r.session)return r.error
 const {ranges,layers,unknown}=r.session
 return JSON.stringify({viewport:r.device,control:layers.map(x=>[x.name,x.control?.slice(0,7)]),clipping:layers.map(x=>[x.name,x.clipping.slice(0,4)]),loss:layers.map(x=>[x.name,x.trace.slice(1).map(t=>t?x.trace[0].buttons.filter(([n,y,h],i)=>h&&t.buttons[i]?.[0]===n&&!t.buttons[i][2]).map(b=>b[0]):null)]),changes:ranges.map(x=>[x.id,x.length,x.drift]),layers:layers.map(x=>[x.name,x.trace.map(t=>t&&[t.bg,t.y,t.buttons.filter(b=>b[2]).map(b=>b[0]).slice(0,5)])]),unknown,errors:r.errors}).slice(0,1150)
}
module.exports={sample,shape,changes,brief}
