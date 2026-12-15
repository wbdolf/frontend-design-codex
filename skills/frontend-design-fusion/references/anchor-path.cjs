// Playwright on a disposable local fixture. Uses the real button, including focus.
// Record positions of same-meaning DOM anchors. This is not a paint or FPS audit.
module.exports = async function anchorPath(page, {fixture,trigger,anchors,ms=650}={}) {
  if(fixture!==true || typeof trigger!=='string' || !trigger || !anchors || Array.isArray(anchors) ||
     !Object.keys(anchors).length || Object.values(anchors).some(s=>typeof s!=='string'||!s.trim()) ||
     !Number.isFinite(ms) || ms<50 || ms>5000) throw TypeError('Expected fixture, trigger, named anchor selectors and 50–5000 ms')
  const button=page.locator(trigger)
  if(await button.count()!==1 || !await button.isVisible() || !await button.isEnabled()) throw Error('Expected one enabled, visible trigger')
  const key='__anchor_'+Math.random().toString(36).slice(2)
  try {
    await page.evaluate(({key,anchors,ms,trigger})=>{
      const target=document.querySelector(trigger), rows=[]
      const nodes=Object.entries(anchors)
      for(const [,s] of nodes)document.querySelectorAll(s)
      const box=el=>{
        const b=el.getBoundingClientRect()
        if(!b.width||!b.height||b.right<=0||b.bottom<=0||b.top>=innerHeight||b.left>=innerWidth||getComputedStyle(el).visibility!=='visible')return null
        let opacity=1
        for(let m=el;m;m=m.parentElement)opacity*=+getComputedStyle(m).opacity
        if(opacity<.1)return null
        return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height,opacity}
      }
      const sample=t=>rows.push({t,active:document.activeElement?.id||document.activeElement?.tagName,
        anchors:Object.fromEntries(nodes.map(([k,s])=>[k,[...document.querySelectorAll(s)].map(box).filter(Boolean)]))})
      let id,resolve
      const done=new Promise(r=>resolve=r)
      function start(e){
        if(!e.composedPath().includes(target))return
        removeEventListener('click',start,true)
        const t0=performance.now()
        sample(0)
        function run(){
          const t=performance.now()-t0
          sample(t)
          if(t<ms) id=requestAnimationFrame(run)
          else resolve(rows)
        }
        id=requestAnimationFrame(run)
      }
      addEventListener('click',start,true)
      const timer=setTimeout(()=>resolve(null),ms+4500)
      window[key]={done,dispose(){clearTimeout(timer);cancelAnimationFrame(id);removeEventListener('click',start,true)}}
    },{key,anchors,ms,trigger})
    await button.click({timeout:2500})
    const rows=await page.evaluate(key=>window[key]?.done,key)
    if(!rows)throw Error('No same-document click trace, inspect visibility, navigation and listener order')
    const metrics=Object.fromEntries(Object.keys(anchors).map(k=>{
      const path=rows.map(r=>r.anchors[k])
      const dist=(a,b)=>a?.length===1&&b?.length===1?Math.hypot(b[0].x-a[0].x,b[0].y-a[0].y):null
      const steps=path.slice(1).map((b,i)=>dist(path[i],b)).filter(n=>n!==null)
      return [k,{missing:path.filter(x=>!x.length).length,duplicate:path.filter(x=>x.length>1).length,
        maxStep:steps.length?Math.max(...steps):null,displacement:dist(path[0],path.at(-1))}]
    }))
    return {metrics,rows}
  } finally {await page.evaluate(k=>{window[k]?.dispose();delete window[k]},key).catch(()=>{})}
}
