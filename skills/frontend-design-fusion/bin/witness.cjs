'use strict'
// Measurements describe a particular resting position. No perceptual or approval score.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
function capture(selectors){
 const trim=(s,n=52)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n)
 const rnd=n=>Math.round(n*1000)/1000
 const boxes=new WeakMap(),styles=new WeakMap()
 function box(e){if(!boxes.has(e))boxes.set(e,e.getBoundingClientRect());return boxes.get(e)}
 function style(e){if(!styles.has(e))styles.set(e,getComputedStyle(e));return styles.get(e)}
 function see(e){
  const b=box(e)
  let a=1,t=Math.max(0,b.top),l=Math.max(0,b.left),r=Math.min(innerWidth,b.right),d=Math.min(innerHeight,b.bottom),fx=[]
  for(let o=e;o;o=o.parentElement){
   const s=style(o)
   a*=+s.opacity
   if(s.display==='none'||s.contentVisibility==='hidden')a=0
   if(s.clipPath!=='none'||s.maskImage!=='none'||s.filter!=='none')fx.push(o.tagName)
   if(o===e||o===document.body||o===document.documentElement)continue
   const v=box(o)
   if(s.overflowX!=='visible'){l=Math.max(l,v.left);r=Math.min(r,v.right)}
   if(s.overflowY!=='visible'){t=Math.max(t,v.top);d=Math.min(d,v.bottom)}
  }
  if(style(e).visibility!=='visible')a=0
  const frac=b.width*b.height?Math.max(0,r-l)*Math.max(0,d-t)/(b.width*b.height):0
  const h=frac?document.elementFromPoint((l+r)/2,(t+d)/2):null
  return {box:[b.x,b.y,b.width,b.height].map(rnd),fraction:rnd(frac),alpha:rnd(a),fx,center:h?e.contains(h)?'self':trim(h.tagName+' '+(h.id||h.className),28):null}
 }
 const name=e=>trim(e.getAttribute('aria-label')||e.alt||e.innerText||e.getAttribute('title')||e.name)
 const item=e=>({name:name(e),...see(e)})
 const scene=selectors.map(s=>[...document.querySelectorAll(s)].slice(0,20).map(item))
 const choices=[...document.querySelectorAll('[aria-pressed=true],[aria-selected=true],[aria-current]:not([aria-current=false]),input:checked,option:checked,[role=status],output,dialog[open]')].slice(0,24).map(e=>({...item(e),name:name(e.closest('label')||e.labels?.[0]||e)}))
 const media=[]
 for(const e of document.querySelectorAll('img,video,canvas,svg[role=img]')){
  const v=see(e);if(!v.fraction||!v.alpha)continue
  media.push({...v,name:name(e),src:trim((e.currentSrc||e.getAttribute('src')||'').split('?')[0].split('/').pop()),caption:trim(e.closest('figure')?.querySelector('figcaption')?.textContent)});if(media.length===16)break
 }
 return {y:Math.round(scrollY),max:Math.max(0,document.documentElement.scrollHeight-innerHeight),scene,choices,media}
}
const wait=ms=>new Promise(ok=>setTimeout(ok,ms))
async function pathRun(page,watch,variant){
 await page.evaluate(()=>document.fonts.ready);await wait(230)
 const {width,height}=page.viewportSize()
 const span=Math.round(height*(variant===0?.33:.78))
 const read=()=>page.evaluate(capture,watch)
 const stops=[await read()]
 let last=stops[0],stuck=0
 await page.mouse.move(width*.52,height*.61)
 async function go(dy){
  await page.mouse.wheel(0,dy)
  await wait(205)
  const next=await read()
  stuck=last.y===next.y?stuck+1:0
  stops.push({...next,dy})
  last=next
 }
 for(let n=0;n<32&&last.y+1<last.max&&stuck<2;n++)await go(variant===2&&!n?Math.round(.47*span):span)
 const end=last.y,max=last.max
 if(end>0){await go(-Math.min(end,span));await go(Math.min(end,span))}
 const trail=await page.evaluate(()=>window.__walkRecorder.drain())
 return {variant,span,stops,end,max,covered:max===0?'single':end+1>=max?'bottom':'partial',wheel:trail.events.filter(e=>e.trusted&&e.type==='wheel').length}
}
const sig=v=>v.map(g=>g.length?g.map(x=>Math.round(100*x.fraction)+'/'+Math.round(100*x.alpha)).join(','):'-').join(' ')
function print(report){
 let log=['观察值按 watch 顺序，几何可见占比%/祖先合成透明度%。- 表示无匹配，逗号分隔多项。媒体名取自元数据，不能据此证明实际内容或像素可见。完整数据见 report.json。']
 for(const d of report.result){
  log.push('设备 '+d.device+' 异常 '+JSON.stringify(d.errors))
  for(const [k,s] of d.steps.entries()){
   const f=s.witness
   if(!f){log.push('未测 '+k+' '+s.error);continue}
   const state=a=>a.map(x=>[x.src||'',x.name,Math.round(x.fraction*100)+'/'+Math.round(x.alpha*100)].join(' ')).join('|')
   log.push(k+' '+s.step+' y='+f.y+'/'+f.max+' '+sig(f.scene)+' 状态 '+state(f.choices)+' 媒体 '+state(f.media)+(s.error?' ERROR '+s.error:''))
  }
 }
 for(const d of report.paths||[]){
  if(!d.session){log.push('未测 '+d.device+' '+d.error);continue}
  const {variant,span,covered,stops}=d.session
  const at=stops.filter(v=>v.scene.some(g=>g.some(x=>x.fraction>0))).map(v=>v.y+'['+sig(v.scene)+']')
  log.push(d.device+' 行程'+variant+' 步幅'+span+' '+covered+' '+at.join(' '))
 }
 return log.join('\n')
}
async function measure(plan,b,dir,replay){
 const keyboard=Promise.all(plan.devices.slice(0,2).map(d=>replay(b,dir,plan,d,'keys').catch(e=>({device:d,error:e.message}))))
 const result=await Promise.all(plan.devices.map(d=>replay(b,dir,plan,d)))
 const paths=[]
 if(plan.pace)for(const pair of [0,1,2]){
  const targets=plan.devices.filter((_,i)=>result[i].steps[0]?.witness?.max>0)
  paths.push(...await Promise.all(targets.map(d=>replay(b,dir,plan,d,'rate'+pair).catch(e=>({device:d,error:e.message})))))
 }
 const report={plan,engine:b.version(),result,paths,keys:await keyboard}
 const signals=require('./guard.cjs').summarize(report)
 return {report,log:{type:'witness',measured:true},summary:'裁切候选 [采样序,名字,原可见%,现可见%,九点命中,透明度] '+JSON.stringify(report.perception).slice(0,700)+'\n视图变化候选 [步,路径键,标题,层,焦点,位置,选态,失去命中]，同名与有意离开需复核。\n'+require('./journey.cjs').summarize(result)+'\n'+signals+"\n"+print(report)}
}
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
function check(root,tag,record){
 if(!/^[\w-]{1,36}$/.test(tag))throw Error('Bad evidence ID')
 const f=path.join(root,'evidence',tag,'report.json'),rep=read(f)
 if(!rep.plan.witness||!rep.result.length)throw Error('Missing experience trace')
 const receipts=rep.result.map(d=>{
  const actions=d.steps.filter((s,i)=>i>0&&s.events?.some(e=>e.trusted&&(['click','change','input','keydown'].includes(e.type)||e.type==='wheel'&&s.witness?.y!==d.steps[i-1].witness?.y)))
  const hasInteraction=actions.some(s=>s.events.some(e=>e.trusted&&['click','change','input','keydown'].includes(e.type)))
  const moved=new Set(d.steps.map(s=>s.witness?.y)).size>1
  const pacing=rep.paths.filter(r=>String(r.device)===String(d.device)&&r.session?.wheel&&r.session.covered==='bottom'&&!r.errors.length)
  const valid=!!d.steps.length&&!d.errors.length&&d.steps.every(s=>!s.error&&s.witness)&&d.files['index.html']&&[d,...pacing].every(x=>Object.entries(x.files).every(([k,v])=>hash(path.join(root,'site',k))===v))
  return {device:d.device,valid:!!valid,hasInteraction,moved,completeTrajectories:pacing.length,steps:actions.map(s=>d.steps.indexOf(s))}
 })
 const report={receipts,proof:'input, layout and state observations only',file:hash(f)}
 if(record){
  const a=read(record),why=['action','observed','alternative','protect'].every(k=>typeof a[k]==='string'&&a[k].trim())
  if(!why||!['change','keep','unknown'].includes(a.decision))throw Error('Incomplete review')
  if(a.decision==='change'){
   const ref=receipts.find(x=>String(x.device)===String(a.device))
   if(!ref?.valid||!(ref.steps.includes(a.step)&&(ref.moved||ref.hasInteraction)||ref.completeTrajectories>=2&&a.step==='pace'))throw Error('Claim needs a corresponding action or paced trace')
  }
  report.linked=a.decision
 }
 return report
}
module.exports={capture,pathRun,measure,check}
if(require.main===module){let [tag,record]=process.argv.slice(2);console.log(JSON.stringify(check(process.cwd(),tag,record),null,1))}
