'use strict'
// A read-only tour for a real deep link. No corrective scroll, click or screenshot.
module.exports={
 passive:false,captureFailure:false,
 devices:[false,true].flatMap(quiet=>[[1280,720,false],[390,844,true]].map(([width,height,touch])=>({
  name:(touch?'hand':'desktop')+(quiet?'-reduced':''),width,height,touch,quiet
 }))),
 async run({page,url,record,assert}){
  const fragment=new URL(url).hash
  assert(fragment,'Supply a local URL with a real section fragment')
  async function sample(phase){
   const data=await page.evaluate(({fragment,selector})=>{
    const root=document.getElementById(decodeURIComponent(fragment.slice(1)))
    const subject=selector?document.querySelector(selector):root?.matches('h1,h2,h3,h4,h5,h6,[role=heading]')?root:root?.querySelector('h1,h2,h3,h4,h5,h6,[role=heading]')
    const result={hash:location.hash,scrollY,visible:null,reason:'No identifiable target'}
    if(!subject)return result
    const box=subject.getBoundingClientRect()
    const r=document.createRange();r.selectNodeContents(subject)
    const lines=[...r.getClientRects()].filter(b=>b.width>.1&&b.height>.1)
    if(!lines.length)lines.push(box)
    const inside=b=>b.width>0&&b.height>0&&b.top>=-.5&&b.bottom<=innerHeight+.5&&b.left>=-.5&&b.right<=innerWidth+.5
    const hit=b=>subject.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
    const shown=subject.checkVisibility?.({opacityProperty:true,visibilityProperty:true})??getComputedStyle(subject).visibility==='visible'
    const visible=shown&&lines.every(inside)
    return {hash:location.hash,scrollY,top:box.top,docY:box.top+scrollY,visible,lines:lines.length,
     centerHits:lines.filter(hit).length,reason:!visible?'outside or hidden':!lines.every(hit)?'inspect overlap or pointer-events':'in viewport'}
   },{fragment,selector:process.env.FUSION_TARGET||''})
   record(phase,data)
   return data
  }
  const settle=async()=>{
   await page.waitForLoadState('load')
   await page.evaluate(async()=>{await document.fonts.ready;await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))})
   await page.waitForTimeout(240)
  }
  await settle()
  const first=await sample('direct')
  await page.reload({waitUntil:'load'})
  await settle()
  const second=await sample('reload')
  await page.waitForTimeout(1000)
  const late=await sample('later')
  const rows=[first,second,late]
  record('comparison',{drift:late.top==null||first.top==null?null:late.top-first.top,
   needsHitReview:rows.some(row=>row.centerHits!==row.lines)})
  assert(rows.every(q=>q.hash===fragment&&q.visible===true),'Check the link and visible target after direct entry, reload and delayed layout')
 }
}
