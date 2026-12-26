// Use on a local disposable fixture. No navigation or submission on import.
const assert = require('node:assert/strict')
async function inspectTarget(page, selector) {
  return page.evaluate(sel=>{
    const matches=document.querySelectorAll(sel)
    if(matches.length!==1)return {ok:false,count:matches.length}
    const el=matches[0], r=el.getBoundingClientRect()
    const view=window.visualViewport
    const left=view?.offsetLeft||0, top=view?.offsetTop||0
    const right=left+(view?.width||innerWidth), bottom=top+(view?.height||innerHeight)
    const inside=r.width>0&&r.height>0&&r.left>=left&&r.right<=right&&r.top>=top&&r.bottom<=bottom
    const points=[[.5,.5],[.25,.5],[.75,.5],[.5,.25],[.5,.75]].map(([u,v])=>{
      const x=r.x+u*r.width,y=r.y+v*r.height,hit=document.elementFromPoint(x,y)
      return {x,y,owned:!!hit&&el.contains(hit),top:hit?.localName,id:hit?.id}
    })
    const visible=el.checkVisibility?.({opacityProperty:true,visibilityProperty:true,checkOpacity:true,checkVisibilityCSS:true})??!!el.getClientRects().length
    return {ok:inside&&visible&&!el.matches(':disabled')&&!el.closest('[inert],[aria-disabled=true]')&&points.every(p=>p.owned),
      inside,visible,points,scrollY,width:r.width,height:r.height}
  },selector)
}
async function activate(page, selector, mode, verify) {
  assert.ok(['touch','mouse'].includes(mode)&&typeof verify==='function','explicit input and result check required')
  assert.ok(['file:','http:','https:'].includes(new URL(page.url()).protocol))
  const u=new URL(page.url())
  assert.ok(u.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(u.hostname),'local fixture only')
  const before=await inspectTarget(page,selector)
  assert.ok(before.ok,JSON.stringify(before))
  const {x,y}=before.points[0]
  if(mode==='touch')await page.touchscreen.tap(x,y)
  else await page.mouse.click(x,y)
  assert.equal(await verify(page,before),true,'expected a verified postcondition')
  return before
}
function gaps(ms,budget=25){
  assert.ok(Array.isArray(ms)&&ms.length>0&&ms.every(n=>Number.isFinite(n)&&n>0))
  assert.ok(Number.isFinite(budget)&&budget>0)
  const sorted=[...ms].sort((a,b)=>a-b),n=sorted.length
  const q=p=>sorted[Math.ceil(n*p)-1]
  return {n,p95:q(.95),p99:q(.99),max:q(1),over:ms.filter(t=>t>budget).length,budget}
}
module.exports={inspectTarget,activate,gaps}
