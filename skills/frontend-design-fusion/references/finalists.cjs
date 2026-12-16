// Playwright Page adapter. No dependency on a particular browser installation.
const { createHash } = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

async function capture(page, {dir, art, seek, mask, roles, settle}) {
  if (!art?.length || !mask || !dir || typeof seek !== 'function') throw Error('missing inputs')
  for (const k of ['title','subject','control','result']) if (!roles?.[k]) throw Error('missing role '+k)
  await fs.mkdir(dir,{recursive:true})
  await page.evaluate(()=>document.fonts.ready)
  const report={art:hash(art), viewport:page.viewportSize(), frames:[]}
  for (const [i,t] of [0,.25,.5,.75,1,.5].entries()) {
    await seek(page,t)
    if (settle) await settle(page)
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    const frame=await page.evaluate(({roles,mask})=>{
      if (!document.querySelector(mask)) throw Error('nothing to mask')
      const boxes={}, warnings=[]
      for (const [key,sel] of Object.entries(roles)) {
        const list=document.querySelectorAll(sel)
        if (list.length!==1) throw Error('ambiguous or missing '+key)
        const el=list[0],r=el.getBoundingClientRect()
        const x=r.x+r.width/2,y=r.y+r.height/2
        boxes[key]=[x/innerWidth,y/innerHeight,r.width/innerWidth,r.height/innerHeight].map(n=>+n.toFixed(3))
        if (!r.width || !r.height || !el.checkVisibility({opacityProperty:true,visibilityProperty:true}) ||
            r.left < -1 || r.top < -1 || r.right>innerWidth+1 || r.bottom>innerHeight+1) warnings.push(key+' visibility')
        if (key==='control' && (!el.contains(document.elementFromPoint(x,y)) || el.matches(':disabled,[aria-disabled=true]'))) warnings.push('control blocked')
      }
      if(document.documentElement.scrollWidth>innerWidth+1) warnings.push('overflow')
      return {boxes,warnings}
    },{roles,mask})
    frame.t=t
    const snap=async name=>hash(await page.screenshot({path:path.join(dir,name+'.png')}))
    frame.sha=await snap(String(i))
    if(i===0||i===2||i===4) {
      const css=await page.addStyleTag({content:mask+'{visibility:hidden!important}'})
      try {frame.masked=await snap(i+'-masked')
        if(frame.masked===frame.sha) frame.warnings.push('mask unchanged')
      } finally {await css.evaluate(el=>el.remove())}
    }
    report.frames.push(frame)
  }
  await fs.writeFile(path.join(dir,'frames.json'),JSON.stringify(report,null,2))
  return report
}

function compare(rows) {
  if(rows.length<3) throw Error('need three renders')
  const first=rows[0]
  const seen=new Set()
  return rows.map(({art,viewport,frames})=>{
    if(!/^[a-f0-9]{64}$/.test(art) || art!==first.art || !viewport || !(viewport.width>0 && viewport.height>0) || viewport.width!==first.viewport.width || viewport.height!==first.viewport.height) throw Error('different source or viewport')
    const validHash = s => /^[a-f0-9]{64}$/.test(s)
    const validBox = a => Array.isArray(a) && a.length===4 && a.every(Number.isFinite)
    if(!Array.isArray(frames) || frames.length!==6 || Array.from(frames).some((f,i)=>!f || !validHash(f.sha) ||
      !['title','subject','control','result'].every(k=>validBox(f.boxes?.[k])) || !Array.isArray(f.warnings) ||
      f.t!==[0,.25,.5,.75,1,.5][i] || (i%2===0&&!validHash(f.masked)))) throw Error('incomplete frames')
    const key=JSON.stringify(frames.map(f=>['title','subject','control','result'].map(k=>f.boxes[k])))
    const flags=frames.flatMap((f,i)=>f.warnings.map(s=>i+' '+s))
    if(seen.has(key)) flags.push('duplicate geometry')
    seen.add(key)
    if(frames[2].sha!==frames[5].sha) flags.push('review reverse frame')
    return flags
  })
}
module.exports={capture,compare}
