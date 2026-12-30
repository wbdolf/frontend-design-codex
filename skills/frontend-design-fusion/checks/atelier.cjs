'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const A=require('../kit/atelier.js')
assert.equal(A.plate(-1),A.plate(0))
assert.equal(A.plate(2),A.plate(1))
assert.throws(()=>A.plate(NaN))
assert.equal(A.plate(.5).match(/rotate\(/g).length,21)
assert.equal(A.plate(.5).match(/opacity=".55"/g).length,21)
assert.ok(A.pleat([[1,1],[2,1],[1,2]],[[0,0],[4,0],[0,4]]).includes('M1,1L0,0'))
assert.throws(()=>A.locate([]))
assert.throws(()=>A.pleat([],[]))
assert.throws(()=>A.pleat([[1,0],[0,1],['bad',0]],[[1,0],[0,1],[0,0]]))
const frame=data=>({width:2,height:1,data})
const clear=frame([255,0,0,0,0,0,0,0])
assert.deepEqual(A.witness(clear,frame([0,0,0,0,0,0,0,255]),{region:[0,0,1,1]}),
  {changed:1,inside:0,outside:1,bounds:[1,0,1,1],path:'M1 0h1v1H1Z'})
assert.throws(()=>A.witness(clear,{width:1,height:2,data:clear.data}))
console.log('atelier: geometry and RGBA checks passed')

async function run(pw,out) {
  const browser=await pw.chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{})
  try {
    const page=await browser.newPage({viewport:{width:900,height:540},offline:true})
    await page.setContent(`<meta charset="utf-8"><style>
      *{box-sizing:border-box} body{margin:0;background:#0e2a24;color:#efe8d5;padding:42px 54px}
      header,section,footer{display:flex;align-items:center;justify-content:space-between}
      header{height:80px}header svg{width:52px}h1{width:180px;margin:0;font:normal 72px "Songti SC",serif;letter-spacing:.1em}
      header div{display:flex;align-items:center;gap:20px}
      small,footer,figcaption{font:14px Georgia;letter-spacing:.14em;color:#c4ad79;font-variant-numeric:tabular-nums}
      section{margin:28px 0 42px;border-block:1px solid #c4ad7955}
      figure{width:238px;margin:0;text-align:center;padding:16px 0 24px}
      figure svg{width:224px;display:block;margin:0 auto 12px}
      footer svg{width:20px}
      #proof{position:absolute;left:0;top:0;opacity:0;border:1px solid;padding:0 12px;letter-spacing:.05em}
    </style><header><div><i></i><h1>折光</h1></div><small>ÉTUDE &nbsp; / &nbsp; 01</small></header>
    <section></section><footer><span>VUE EN PLAN</span><i></i><span>0 — 100 %</span></footer>
    <div id="proof"></div>`)
    await page.addScriptTag({path:path.join(__dirname,'../kit/atelier.js')})
    const report=await page.evaluate(async()=>{
      const A=window.OmegaAtelier
      document.querySelectorAll('i').forEach(el=>el.innerHTML=A.mark())
      const frames=[]
      for (const t of [0,.5,1]) {
        const svg=A.plate(t)
        document.querySelector('section').insertAdjacentHTML('beforeend','<figure>'+svg+'<figcaption>'+100*t+' %</figcaption></figure>')
        const image=new Image()
        image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
        await image.decode()
        const c=document.createElement('canvas')
        c.width=c.height=224
        const ctx=c.getContext('2d')
        ctx.drawImage(image,0,0,224,224)
        frames.push(ctx.getImageData(0,0,224,224))
      }
      await document.fonts.ready
      const title=A.fit(document.querySelector('h1'),{min:30,max:108})
      const e=document.querySelector('#proof')
      const cases=[]
      for (const width of [172,333.5,614]) for (const family of ['"Songti SC",serif','"Missing Test Face",sans-serif']) {
        for (const text of ['折光','折光 · Nº 01','黄铜与半透明象牙纸的折叠试样 100% · No.014']) {
          e.style.width=width+'px'
          e.style.fontFamily=family
          e.textContent=text
          const result=A.fit(e,{min:18,max:126})
          const range=document.createRange()
          range.selectNodeContents(e)
          cases.push({box:width,family,text,...result,overflow:e.scrollWidth-e.clientWidth,
            lines:new Set([...range.getClientRects()].map(r=>r.top)).size})
        }
      }
      e.style.display='none'
      const hidden=A.fit(e)
      const changes=[[0,0],[0,1],[1,2],[0,2]].map(([i,j])=>{
        const {path,...delta}=A.witness(frames[i],frames[j],{region:[107,107,10,10]})
        return {i,j,...delta}
      })
      const locate=A.locate(frames,{region:[24,24,176,176]})
      return {title,cases,hidden,changes,locate}
    })
    report.chrome=browser.version()
    assert.ok(report.title.fits)
    assert.equal(report.hidden.size,null)
    assert.equal(report.changes[0].changed,0)
    assert.ok(report.locate.faint.inside>0 && report.locate.spill.outside>0)
    assert.ok(report.changes.slice(1).every(c=>c.changed>1000&&c.inside===0))
    assert.ok(report.cases.some(c=>!c.fits&&c.lines>1))
    for (const c of report.cases) {
      assert.ok(c.overflow<=0,JSON.stringify(c))
      if(c.fits) assert.equal(c.lines,1)
    }
    if (out) {
      fs.mkdirSync(out,{recursive:true})
      const png=await page.screenshot()
      fs.writeFileSync(path.join(out,'study.png'),png,{flag:'wx'})
      fs.writeFileSync(path.join(out,'measure.json'),JSON.stringify(report,null,2),{flag:'wx'})
    }
    console.log('atelier:',report.chrome,report.cases.length,'type trials;',report.changes)
  } finally { await browser.close() }
}
if (process.argv[2]) run(require(path.resolve(process.argv[2])),process.argv[3])
  .catch(error=>{console.error(error); process.exitCode=1})
