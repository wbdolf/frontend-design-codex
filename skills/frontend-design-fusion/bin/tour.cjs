#!/usr/bin/env node
'use strict'
// Drive a trusted, project-specific path in an ephemeral browser. No injected test UI.
// Records evidence; a clean process exit is not an aesthetic judgement or a device test.
const {browser,fs,path,resultDir,xml}=require('./local.cjs')
const continuity=require('./flow.cjs')
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const [target,script,out]=process.argv.slice(2)
if(!target||!script||!out||target==='--help'){
  console.log('node bin/tour.cjs local/index.html trusted-tour.cjs NEW_DIRECTORY\nUse a trusted local entry and trace. See notes/tour.md.')
  process.exit(target==='--help'?0:2)
}
const root=/^https?:/.test(target)?new URL(target):pathToFileURL(path.resolve(target))
if(root.protocol!=='file:'&&!['127.0.0.1','localhost','[::1]'].includes(root.hostname))throw Error('Use a local file or loopback origin.')
if(root.username||root.password)throw Error('Do not put credentials in paths.')
const tour=require(path.resolve(script))
assert.equal(typeof tour.run,'function')
const devices=tour.devices||[
 {name:'desktop',width:1440,height:900},
 {name:'hand',width:390,height:844,touch:true},
 {name:'short',width:320,height:568,touch:true,quiet:true}
]
const id=x=>{if(!/^[a-z0-9][a-z0-9_-]{0,55}$/i.test(x))throw Error('Use a short alphanumeric label: '+x);return x}
assert.equal(new Set(devices.map(d=>id(d.name))).size,devices.length)
const dest=resultDir(out)
const contexts=[]
function write(){
  fs.writeFileSync(path.join(dest,'tour.json'),JSON.stringify(contexts,null,2))
  const blocks=contexts.map(c=>{
    const row=c.steps.map(v=>'<a href="'+v.image+'"><img loading="lazy" alt="" src="'+v.image+'"><b>'+xml(v.step)+'</b><div>'+v.width+' × '+v.height+'　'+v.off+' px 横向溢出</div><p>'+xml(v.notes)+'</p></a>').join('')
    return '<section><h2>'+xml(c.device.name)+' ‧ '+xml(c.engine)+'</h2><p>'+xml(c.error||'')+'</p>'+continuity.block(c)+'<div class="strip">'+row+'</div></section>'
  }).join('')
  fs.writeFileSync(path.join(dest,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>实际路径</title><style>body{margin:3vw;background:#f6f5f0;color:#2a2928;font:15px/1.6 system-ui}h2{margin-top:5vh}a{color:inherit;text-decoration:none;flex:none;max-width:95vw}img{height:clamp(275px,42vh,640px);width:auto;max-width:90vw;object-fit:contain;object-position:left bottom;display:block;margin-bottom:1em}.strip{display:flex;gap:20px;overflow:auto;padding-bottom:1.2em}p,div{font-size:13px;color:#625f57}a p{max-width:32em}</style><h1>从首屏到交付</h1><p>点击查看原始窗口。所有操作均由浏览器脚本执行，触控为模拟。几何告警和未断言项请对照实际画面复查。</p><p><a href="tour.json">原始记录</a> · 时间轴起点为各自首帧，录制可影响运行速度。待复看项不会自动判错。完成路径不代表审美或真机验收。</p>'+blocks+continuity.viewer+'</html>')
}
async function visibleCheck(page){
  return await page.evaluate(()=>{
    const inside=r=>r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight
    const items=[],truncated=[],images=[]
    const dialog=document.querySelector('dialog[open]:modal')||document
    for(const e of dialog.querySelectorAll('a[href],button,summary,textarea,input:not([type=hidden]),select,[role=button],[tabindex="0"]')){
      const r=e.getBoundingClientRect()
      if(!inside(r)||getComputedStyle(e).visibility==='hidden'||e.disabled||e.closest('[inert],[aria-hidden=true]'))continue
      const x=(r.left+r.right)/2,y=(r.top+r.bottom)/2
      const name=(e.getAttribute('aria-label')||e.textContent||e.tagName).trim().replace(/\s+/g,' ').slice(0,55)
      if(!inside({left:x,right:x,top:y,bottom:y,width:1,height:1}))continue
      const hit=document.elementFromPoint(x,y)
      if(!hit||!e.contains(hit))items.push({name,at:[Math.round(x),Math.round(y)],top:hit?.tagName,attr:hit?.getAttribute('class')?.slice(0,80)})
    }
    const blocks=dialog.querySelectorAll('h1,h2,h3,p,li,dt,dd,button,a,code,pre,label,[data-observe]')
    for(const e of blocks){
      const r=e.getBoundingClientRect(),s=getComputedStyle(e)
      if(!inside(r)||s.visibility==='hidden'||!e.clientWidth)continue
      if((e.scrollWidth>e.clientWidth+2&&/clip|hidden/.test(s.overflowX))||
        (e.scrollHeight>e.clientHeight+2&&/clip|hidden/.test(s.overflowY))){
        truncated.push({node:e.tagName,name:e.textContent.trim().slice(0,66)})
      }
    }
    for(const el of document.images)if(inside(el.getBoundingClientRect())&&(!el.naturalWidth||!el.complete))images.push(el.getAttribute('src')?.slice(0,99))
    return {width:innerWidth,height:innerHeight,y:scrollY,off:Math.max(0,document.documentElement.scrollWidth-innerWidth),
      title:document.title,route:location.hash,focus:document.activeElement?.getAttribute('aria-label')||document.activeElement?.tagName,centres:items,clipping:truncated,missing:images}
  })
}
async function ready(page){
  await page.evaluate(async()=>{
    const visible=Array.from(document.images).filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&r.bottom>0&&r.top<innerHeight})
    await Promise.race([
      Promise.allSettled([document.fonts?.ready,...visible.map(i=>i.decode())]),
      new Promise(r=>setTimeout(r,2000))
    ])
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  })
}
;(async()=>{
 const b=await browser(),engine=b.browserType().name()
 try{
  for(const device of devices){
    const {name,width,height,touch=false,quiet=false,dpr=1}=device
    const report={device,engine,version:b.version(),events:[],steps:[],requests:[],errors:[],complete:false}
    contexts.push(report)
    const context=await b.newContext({viewport:{width,height},deviceScaleFactor:dpr,
      hasTouch:touch,...engine==='firefox'?{}:{isMobile:touch},reducedMotion:quiet?'reduce':'no-preference',acceptDownloads:true,serviceWorkers:'block'})
    const dir=path.join(dest,name);fs.mkdirSync(dir)
    const page=await context.newPage()
    page.setDefaultTimeout(tour.timeout||7500)
    const short=u=>{let x=new URL(u);return x.protocol==='file:'?x.pathname.split('/').pop():/^https?:/.test(x.protocol)?x.pathname.slice(0,180):x.protocol}
    page.on('request',r=>report.requests.push({kind:r.resourceType(),file:short(r.url())}))
    page.on('pageerror',e=>report.errors.push(e.message.slice(0,400)))
    page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,350))})
    await context.route(/^https?:/,route=>{
      if(root.protocol!=='file:'&&new URL(route.request().url()).origin===root.origin)return route.continue()
      report.errors.push('External request blocked by local tour')
      return route.abort()
    })
    const act=async loc=>{
      const l=typeof loc==='string'?page.locator(loc):loc
      if(touch)await l.tap();else await l.click()
    }
    const record=(event,value)=>{report.events.push({event,value})}
    async function snap(label,notes='',options={}){
      id(label)
      if(!options.live)await ready(page)
      const image=name+'/'+String(report.steps.length+1).padStart(2,'0')+'-'+label+'.jpg'
      const v=await visibleCheck(page)
      await page.screenshot({path:path.join(dest,image),quality:94,timeout:10000})
      const snapshot={step:label,notes,image,...v}
      report.steps.push(snapshot)
      if(!options.allowOverflow)assert.equal(v.off,0,'Viewport overflow: '+label)
      return snapshot
    }
    // Follow real sequential focus. No CSS or DOM rewriting, no synthetic tab index.
    async function tabs({max=32,back=false,settle=60,stop,required=false}={}){
      assert(Number.isInteger(max)&&max>0&&max<=200)
      const rows=[]
      for(let i=0;i<max;i++){
        await page.keyboard.press(back?'Shift+Tab':'Tab')
        if(settle)await page.waitForTimeout(settle)
        const row=await page.evaluate(()=>{
          const e=document.activeElement
          if(!e||e===document.body)return null
          const b=e.getBoundingClientRect(),x=(b.left+b.right)/2,y=(b.top+b.bottom)/2
          const here=document.elementFromPoint(x,y)
          return {title:(e.getAttribute('aria-label')||e.innerText||e.tagName).trim().slice(0,75),
            area:e.closest('main,footer,header,dialog')?.tagName||'',hit:e.contains(here),top:here?.tagName||'',
            position:[Math.round(x),Math.round(y)],scroll:scrollY,route:location.hash}
        })
        if(!row)break
        rows.push(row)
        if(stop&&await stop(row,i))break
      }
      record(back?'back-tabs':'tabs',rows)
      if(required){
        assert(rows.length,'No keyboard stops recorded')
        const lost=rows.find(r=>!r.hit)
        assert(!lost,'Focused control may be covered: '+lost?.title)
      }
      return rows
    }
    async function download(loc,base){
      id(base)
      const [d]=await Promise.all([page.waitForEvent('download',{timeout:20000}),act(loc)])
      const ext=path.extname(d.suggestedFilename())
      if(!/^\.(json|txt|csv|svg|png|jpe?g|webp|pdf|zip|html|xlsx|md|ics)$/i.test(ext))throw Error('Choose a supported document type')
      const file=path.join(dir,base+ext);assert(!fs.existsSync(file),'Duplicate download name')
      await d.saveAs(file)
      const bytes=fs.statSync(file).size
      assert(bytes>0);record('download',{name:d.suggestedFilename(),file:path.basename(file),bytes})
      return file
    }
    try{
      const continuityRun=continuity.make({page,report,dir})
      if(tour.passive!==false)await continuityRun.install()
      await tour.prepare?.({context,page,device})
      await page.goto(root.href,{waitUntil:'domcontentloaded',timeout:16000})
      await tour.run({press:require("./print.cjs")(page),context,page,device,dir,url:root.href,flow:continuityRun.api,act,snap,tabs,download,record,assert,ready:()=>ready(page)})
      report.ranToEnd=true
      continuityRun.finish()
      if(report.errors.length)throw Error('Browser error: '+report.errors[0])
      report.complete=true
    }catch(e){
      report.error=String(e.stack||e).slice(0,2500)
      process.exitCode=1
      if(!report.ranToEnd&&tour.captureFailure!==false)await snap('stop','中断时所见',{live:true,allowOverflow:true}).catch(()=>{})
    }finally{
      write()
      console.log(name,report.steps.length,'frames',report.error?.split('\n')[0]||report.flow?.status||'no trace')
      await context.close()
    }
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
