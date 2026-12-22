'use strict'
// Disposable, touch-enabled Chromium page. Call before any auto-scrolling action.
async function contact(page,selector,{dx=0,dy=0,cancel=false,read=()=>document.body.innerText,at=[.5,.5],settle=700}={}){
 const hit=await page.evaluate(({selector,at})=>{
  for(const e of document.querySelectorAll(selector)){
   const r=e.getBoundingClientRect()
   if(!r.width||!r.height)continue
   const x=r.x+r.width*at[0],y=r.y+r.height*at[1]
   if(e.contains(document.elementFromPoint(x,y)))return {x,y}
  }
  return null
 },{selector,at})
 if(!hit)return {status:'no-hit'}
 const c=await page.context().newCDPSession(page)
 const state=async()=>({value:await page.evaluate(read),scroll:await page.evaluate(()=>[scrollX,scrollY])})
 const before=await state()
 await page.evaluate(()=>{
  let log=[]
  const ctl=new AbortController()
  for(const t of ['pointerdown','pointermove','pointercancel','pointerup','lostpointercapture'])
   document.addEventListener(t,e=>log.push([t,e.clientX,e.clientY]),{capture:true,signal:ctl.signal})
  window.__fusionFinish=()=>{ctl.abort();delete window.__fusionFinish;return log}
 })
 let live=false
 const send=(type,f=0)=>c.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:['Cancel','End'].includes(type)?[]:[{x:hit.x+dx*f,y:hit.y+dy*f}]})
 try{
  await send('Start');live=true
  if(dx||dy)for(let j=1;j<=5;j++){await send('Move',j/5);await page.waitForTimeout(35)}
  const mid=await state()
  await send(cancel?'Cancel':'End');live=false
  await page.waitForTimeout(settle)
  const after=await state(),events=await page.evaluate(()=>window.__fusionFinish())
  return {status:events.some(e=>e[0]==='pointercancel')?'cancelled':events.some(e=>e[0]==='pointerup')?'released':'unknown',hit,before,mid,after,events}
 }finally{
  if(live)await send('Cancel').catch(()=>{})
  await page.evaluate(()=>window.__fusionFinish?.()).catch(()=>{})
  await c.detach().catch(()=>{})
 }
}
module.exports={contact}
