'use strict'
function range(lo,hi,step=1){
  if(![lo,hi,step].every(Number.isSafeInteger)||lo<1||hi<lo||step<1)throw new RangeError('Invalid sweep')
  const a=[]
  for(let i=lo;i<hi;i+=step)a.push(i)
  return [...a,hi,...a.reverse()]
}
function inspect({controls,anchor}){
  const box=e=>e.getBoundingClientRect()
  const visible=e=>box(e).width && box(e).height && e.checkVisibility({opacityProperty:true,visibilityProperty:true})
  const center=r=>[r.x+r.width/2,r.y+r.height/2]
  const tests=controls.map(selector=>{
    const candidates=[...document.querySelectorAll(selector)].filter(visible).map(e=>{
      const r=box(e),[x,y]=center(r),dx=r.width*.30,dy=r.height*.30
      const hits=[[x,y],[x-dx,y-dy],[x+dx,y-dy],[x-dx,y+dy],[x+dx,y+dy]].map(([a,b])=>e.contains(document.elementFromPoint(a,b)))
      const status=e.matches(':disabled,[aria-disabled=true]')?'disabled':
        r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5?'outside':
        hits.every(Boolean)?'ok':'blocked'
      return {status,hits,box:r.toJSON()}
    })
    return {selector,...(candidates.find(c=>c.status==='ok')||candidates[0]||{status:'missing'})}
  })
  const node=anchor&&[...document.querySelectorAll(anchor)].find(visible)
  return {width:innerWidth,height:innerHeight,overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),
    scroll:[scrollX,scrollY],tests,point:node?center(box(node)):null}
}
async function sweep(page,sizes,{controls=[],anchor,prepare,settle,read}={}){
  const rows=[]
  for(const size of sizes){
    await page.setViewportSize(size)
    if(prepare)await prepare(page,size)
    if(settle)await settle(page,size)
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))})
    const row=await page.evaluate(inspect,{controls,anchor})
    if(read){
      row.state=await page.evaluate(read)
      row.changed=!!rows.length&&JSON.stringify(row.state)!==JSON.stringify(rows[0].state)
    }
    const prev=rows[rows.length-1]?.point
    row.jump=prev&&row.point?Math.hypot(row.point[0]-prev[0],row.point[1]-prev[1]):null
    rows.push(row)
  }
  return rows
}
module.exports={range,sweep,inspect}
