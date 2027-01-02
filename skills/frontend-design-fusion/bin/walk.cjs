#!/usr/bin/env node
'use strict'
// Run declarative interactions against a trusted local site, never a real profile.
const {browser,fs,path}=require('./local.cjs')
const {createHash}=require('node:crypto')
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const write=(p,v)=>fs.writeFileSync(p,typeof v==='string'?v:JSON.stringify(v,null,1),{flag:'wx'})
function validate(plan){
 const {steps,watch=[],devices=[[1280,720],[390,844,true]]}=plan
 if(!Array.isArray(steps)||steps.length>55||!Array.isArray(watch)||watch.length>18||!watch.every(x=>typeof x==='string'))throw Error('Use steps (up to 55) and optional watch selectors (up to 18)')
 for(const a of steps)if(!Array.isArray(a)||!['sweep','click','fill','key','wheel','at','move','point','drag','wait','resize','select','reload','read','back','forward','direct'].includes(a[0])||a.some(x=>!['number','string'].includes(typeof x)))throw Error('Invalid step '+JSON.stringify(a))
 if(!Array.isArray(devices)||!devices.length||devices.length>4||!devices.every(a=>Array.isArray(a)&&a.slice(0,2).length===2&&a.slice(0,2).every(x=>Number.isInteger(x)&&x>=240&&x<=3000)))throw Error('Invalid devices')
 return {steps,watch,devices,layout:plan.layout===true,visit:plan.visit===true,witness:plan.witness===true,pace:plan.pace===true}
}
function observe(watch){
 const round=x=>Math.round(x*10)/10,clip=(v,n=75)=>String(v||'').replace(/\s+/g,' ').trim().slice(0,n)
 const id=e=>!e?null:e.nodeType!==1?e.nodeName||'window':clip(e.tagName.toLowerCase()+(e.id?'#'+e.id:e.classList.length?'.'+[...e.classList].slice(0,3).join('.'):'')+' '+(e.getAttribute('aria-label')||e.getAttribute('name')||''))
 const first=s=>{try{const a=document.querySelectorAll(s);for(const e of a)if(e.getClientRects().length)return e;return a[0]}catch{return null}}
 const rect=(e,r=e.getBoundingClientRect())=>{return [r.x,r.y,r.width,r.height].map(round)}
 const hit=(x,y)=>document.elementsFromPoint(x,y).slice(0,6).map(id)
 const inspect=(e,long=false,box)=>{
  if(!e||!e.tagName||e===document.body&&!long)return null
  const r=box||e.getBoundingClientRect(),style=getComputedStyle(e),x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y)
  const v={id:id(e),rect:rect(e,r),text:e.type==='password'||e.matches('[autocomplete*=password]')?'***':clip(e.value||e.innerText,long?650:64),center:id(h),ownsCenter:!!h&&e.contains(h),disabled:!!e.disabled,pressed:e.getAttribute('aria-pressed'),visible:!!e.getClientRects().length&&style.visibility==='visible'}
  if(long)Object.assign(v,{background:style.background,color:style.color,opacity:style.opacity,zIndex:style.zIndex,overflow:style.overflow,box:[e.scrollWidth,e.scrollHeight],pointer:style.pointerEvents,position:style.position,scrollMargin:style.scrollMargin,transform:style.transform})
  return v
 }
 let events=[],frames=[],until=0,scheduled=false
 const now=()=>round(performance.now())
 function frame(){
  if(frames.length<2200)frames.push([now(),round(scrollX),round(scrollY),id(document.activeElement),...watch.map(s=>{const e=first(s);return e&&e.getClientRects().length?rect(e):null})])
  if(now()<until&&frames.length<2200)requestAnimationFrame(frame);else scheduled=false
 }
 function monitor(){until=now()+420;if(!scheduled){scheduled=true;requestAnimationFrame(frame)}}
 for(const type of ['wheel','scroll','scrollend','click','pointerdown','pointerup','input','keydown','keyup','focusin','focusout','change','submit','close','cancel','transitionrun','transitionend','animationstart','animationend'])addEventListener(type,e=>{
  if(events.length<5000)events.push({t:now(),type,target:id(e.target),focus:id(document.activeElement),key:e.key,x:e.clientX,y:e.clientY,dy:e.deltaY,trusted:e.isTrusted,scroll:round(scrollY)})
  monitor()
 },{capture:true,passive:true})
 window.__walkRecorder={drain(){const data={events,frames};events=[];frames=[];return data},monitor,report(step){
  const overlays=[]
  for(const e of Array.from(document.body.querySelectorAll('*')).slice(0,4000)){
   const st=getComputedStyle(e)
   if(!['fixed','sticky'].includes(st.position)&&!e.matches('dialog[open],[aria-modal=true]'))continue
   const r=e.getBoundingClientRect()
   if(!r.width||!r.height||r.bottom<=0||r.top>=innerHeight||st.visibility!=='visible')continue
   const coords=[.03,.5,.97].map(u=>[round(r.x+u*r.width),round(r.y+u*r.height)])
   overlays.push({id:id(e),box:rect(e,r),type:st.position,paint:st.backgroundColor+' '+clip(st.backgroundImage,220),opacity:st.opacity,pointer:st.pointerEvents,z:st.zIndex,samples:coords.map(c=>[...c,hit(...c)])})
   if(overlays.length===12)break
  }
  const focus=inspect(document.activeElement),a=step[0],pick=step[1]
  const targets=['a[href]','button','input','select','textarea','[tabindex]'].join(',')
  const ctrls=[],intersections=[]
  for(const e of document.querySelectorAll(targets)){
   if(ctrls.length===42)break
   const q=e.getBoundingClientRect()
   if(!(q.bottom>0&&q.top<innerHeight&&q.width>0&&q.height>0))continue
   ctrls.push(inspect(e,false,q))
   for(const o of overlays){
    if(o.type!=='fixed'||o.id.startsWith('dialog'))continue
    const [x,y,w,h]=o.box,l=Math.max(x,q.left),b=Math.min(y+h,q.bottom),r=Math.min(x+w,q.right),t=Math.max(y,q.top)
    if(l+3>=r||t+3>=b||q.top>=y&&q.bottom<=y+h&&q.left>=x&&q.right<=x+w)continue
    const target=document.elementFromPoint((l+r)/2,(t+b)/2)
    if(target&&!e.contains(target))intersections.push([id(e),id(target),round((l+r)/2),round((t+b)/2)])
   }
  }
  return {intersections,ms:now(),scroll:[scrollX,scrollY],documentSize:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],focus,overlays,
   watch:watch.map(s=>inspect(first(s))),controls:ctrls,title:document.title,
   sample:a==='read'?inspect(first(pick),true):a==='point'?hit(pick,step[2]):null,preview:clip(document.body.innerText,320)}
 }}
}
async function replay(b,dir,plan,device,probe=false){
 const [width,height,touch=false]=device,origin='http://127.0.0.1:46377',root=fs.realpathSync(path.join(dir,'site'))
 if(root!==path.join(fs.realpathSync(dir),'site'))throw Error('Expected real local site directory')
 const context=await b.newContext({viewport:{width,height},hasTouch:!!touch,isMobile:!!touch,acceptDownloads:true,locale:'zh-CN',serviceWorkers:'block',permissions:[]})
 const out={device,steps:[],errors:[],downloads:[],files:{}},pending=[]
 try{
  if(context.routeWebSocket)await context.routeWebSocket('**/*',socket=>socket.close())
  await context.route('**/*',async route=>{
   try{
    const url=new URL(route.request().url())
    if(url.origin!==origin||!['GET','HEAD'].includes(route.request().method()))return await route.abort()
    const f=fs.realpathSync(path.resolve(root,'.'+decodeURIComponent(url.pathname)))
    if(!f.startsWith(root+path.sep)||!fs.statSync(f).isFile())throw Error('Only local files')
    const data=fs.readFileSync(f)
    out.files[path.relative(root,f)]=createHash('sha256').update(data).digest('hex')
    await route.fulfill({path:f,body:data,headers:{'Content-Security-Policy':"default-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' blob:; connect-src 'self'; frame-src 'none'; form-action 'self'; object-src 'none'"}})
   }catch{await route.fulfill({status:404,body:'Not found'}).catch(()=>{})}
  })
  const departures=[]
  await context.exposeBinding('__walkDeparture',({frame},records)=>{
   if(frame===frame.page().mainFrame()&&Array.isArray(records))departures.push(...records.slice(-10))
  })
  await context.addInitScript(observe,plan.watch)
  await context.addInitScript(()=>{
   for(const type of ['click','keydown','input','change'])addEventListener(type,e=>{
    if(e.isTrusted)window.__walkDeparture([{type,trusted:true,t:performance.now(),target:e.target?.tagName,x:e.clientX,y:e.clientY}]).catch(()=>{})
   },true)
  })
  const p=await context.newPage();p.setDefaultTimeout(1950);p.setDefaultNavigationTimeout(6000)
  p.on('pageerror',e=>out.errors.push('page '+e.message))
  p.on('console',m=>{if(m.type()==='error')out.errors.push('console '+m.text().slice(0,200))})
  p.on('dialog',d=>{out.errors.push('Native dialog dismissed '+d.message().slice(0,100));d.dismiss().catch(()=>{})})
  p.on('download',d=>pending.push((async()=>{const buf=fs.readFileSync(await d.path());out.downloads.push({name:d.suggestedFilename(),bytes:buf.length,sha256:createHash('sha256').update(buf).digest('hex'),head:buf.subarray(0,400).toString()})})().catch(e=>out.errors.push(e.message))))
  await p.goto(origin+'/index.html?slot=local-walk',{waitUntil:'domcontentloaded'})
  if(probe==='state'&&process.env.FUSION_SIMULATION==='1'){out.session=await require('./state.cjs').sample(p);return out}
  if(probe==='keys'){out.session=await require('./guard.cjs').probe(p);return out}
  if(probe==='layout'){out.session=await require('./layout.cjs').inspect(p);return out}
  if(typeof probe==='string'&&/^rate[012]$/.test(probe)){
   out.session=await require('./witness.cjs').pathRun(p,plan.watch,Number(probe.slice(-1)))
   return out
  }
  if(probe==='switch'){
   out.session=await require('./switching.cjs').run(p,touch)
   return out
  }
  if(probe==='path'){
   out.session=await require('./path-check.cjs').assess(p,touch,process.env.FUSION_SIMULATION==='1')
   return out
  }
  if(probe){
   out.sweep=await require('./continuity.cjs').scan(p)
   return out
  }
  for(const step of [['open'],...plan.steps]){
   departures.length=0
   const [op,a,b,c,d]=step,el=s=>p.locator(s).filter({visible:true}).first(),line={step},priorURL=p.url()
   try{
    await p.evaluate(()=>window.__walkRecorder.monitor())

    if(['click','at','key'].includes(op))line.beforeAction=await p.evaluate(()=>window.__walkRecorder.drain())
    switch(op){
     case 'resize':if(![a,b].every(v=>Number.isInteger(v)&&v>=240&&v<=3000))throw Error('bad viewport');await p.setViewportSize({width:a,height:b});break
     case 'select':await el(a).selectOption(String(b));break
     case 'click':await (touch?el(a).tap():el(a).click());break
     case 'fill':await el(a).fill(String(b));break
     case 'key':await p.keyboard.press(a);break
     case 'sweep':{
      if(!Number.isFinite(a)||Math.abs(a)>2000||!Number.isInteger(b)||b<2||b>48)throw Error('sweep expects a signed delta and 2–48 steps')
      await p.mouse.move(width*.52,height*.67)
      line.series=[];line.motion=[]
      for(let n=0;n<b;n++){
       await p.mouse.wheel(0,a)
       await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>ok())))
       if(n%Math.ceil(b/10)===0)line.motion.push(await p.evaluate(require("./perception.cjs").sample,plan.watch))
       line.series.push(await p.evaluate(list=>({y:scrollY,t:performance.now(),objects:list.map(s=>{
        let e=document.querySelector(s);if(!e)return null;let b=e.getBoundingClientRect(),v=getComputedStyle(e)
        return [b.x,b.y,b.width,b.height,v.opacity,v.transform]
       })}),plan.watch))
      }
      break
     }
     case 'wheel':await p.mouse.move(b??width*.45,c??height*.73);await p.mouse.wheel(0,a);break
     case 'at':await (touch?p.touchscreen.tap(a,b):p.mouse.click(a,b));break
     case 'move':await p.mouse.move(a,b);break
     case 'drag':await p.mouse.move(a,b);await p.mouse.down();line.motion=[]
      try{for(let n=1;n<=6;n++){await p.mouse.move(a+(c-a)*n/6,b+(d-b)*n/6,{steps:2});line.motion.push(await p.evaluate(require('./perception.cjs').sample,plan.watch))}}finally{await p.mouse.up()}break
     case 'wait':await delay(Math.min(3000,Math.max(0,a)));break
     case 'back':case 'forward':case 'direct':{
      const u=p.url()
      if(new URL(u).origin!==origin)throw Error('local document required')
      if(op==='direct')await p.goto(u,{waitUntil:'domcontentloaded'})
      else {
       const response=await p[op==='back'?'goBack':'goForward']({waitUntil:'domcontentloaded'})
       if(!response&&p.url()===u)line.sameURL=true
      }
      break
     }
     case 'reload':line.beforeReload=await p.evaluate(()=>window.__walkRecorder.drain());await p.reload({waitUntil:'domcontentloaded'});break
    }
   }catch(e){line.error=e.message.slice(0,300)}
   await delay(['open','reload','back','forward','direct'].includes(op)?410:op==='wait'?15:145)
   try{Object.assign(line,await p.evaluate(s=>({...window.__walkRecorder.report(s),...window.__walkRecorder.drain()}),step))}catch(e){line.error=e.message.slice(0,300)}
   try{
    if(plan.witness)line.visual=await p.evaluate(require("./perception.cjs").sample,plan.watch)
    line.journey=await p.evaluate(require('./journey.cjs').capture)
    if(plan.witness)line.witness=await p.evaluate(require('./witness.cjs').capture,plan.watch)
   }catch(e){line.error=e.message.slice(0,160)}
   if(p.url()!==priorURL)line.navigation=[new URL(priorURL).pathname,new URL(p.url()).pathname]
   if(departures.length&&line.navigation&&!line.events?.some(e=>e.type===departures[0].type))line.events=departures.concat(line.events||[])
   out.steps.push(line)
  }
  await Promise.all(pending)
 }finally{await context.close()}
 return out
}
function summary(result){
 const lines=[]
 for(const d of result){
  const c=d.continuity
  if(!c)continue
  const tag='flow '+JSON.stringify(d.device)
  if(c.ref){lines.push(tag+' 复用同文件与视口的独立测量 '+c.ref);continue}
  if(!c.sweep){lines.push(tag+' 未完成 '+c.error);continue}
  lines.push(tag+' 实际滚动位置 '+c.sweep.frames.map(f=>f.scroll).join('/')+' '+(c.errors||[]).join(' '))
  for(const n of c.sweep.notes.slice(0,7))lines.push([n.kind,n.id,n.why,JSON.stringify(n.proof)].join(' '))
  if(!c.sweep.cacheable)lines.push('页面未稳定、滚动范围不足或没有完成往返，本次不复用。若预期能滚动请确认内容就绪后重试。')
  if(!c.sweep.notes.length)lines.push('没有足够的跨位置交点，未作合格判断')
 }
 for(const d of result){
  lines.push('device '+JSON.stringify(d.device))
  const seen=new Set()
  for(const [n,s]of d.steps.entries()){
   const brief=o=>o?o.id+' '+o.text?.slice(0,20)+' y='+o.rect[1]+' center='+o.center+' owns='+o.ownsCenter:'-'
   lines.push(n+' '+JSON.stringify(s.step)+' scroll='+s.scroll+' focus='+brief(s.focus)+' '+(s.error||''))
   if(n===0)lines.push('document='+s.documentSize+' '+s.preview)
   for(const o of s.overlays||[]){
    const k=JSON.stringify([o.id,o.box,o.paint])
    if(!seen.has(k)){seen.add(k);lines.push(' layer '+k+' stack '+JSON.stringify(o.samples[0]))}
   }
   if(s.sample)lines.push(' read '+JSON.stringify(s.sample))
   if(s.watch?.length)lines.push(' watch '+s.watch.map(brief).join(' / '))
  }
  if(d.errors.length||d.downloads.length)lines.push('errors '+JSON.stringify(d.errors)+' downloads '+JSON.stringify(d.downloads))
 }
 return lines.join('\n')+'\n'
}
// Separate contexts ensure a survey cannot move the author's starting position.
// Reuse a trace only while its asset hashes and viewport are unchanged.
function schema(){return 'observed-paths-v6-'+(process.env.FUSION_SIMULATION==='1'?(process.env.FUSION_TEST_TRANSITIONS==='1'?'follow':'basic'):'passive')}
function reuse(dir,device,files){
 const root=path.join(dir,'evidence')
 if(!fs.existsSync(root))return
 for(const f of fs.readdirSync(root)){
  if(!/^[a-zA-Z0-9_-]{1,36}$/.test(f))continue
  try{
   const meta=JSON.parse(fs.readFileSync(path.join(root,f,'survey-index.json'),'utf8'))
   const hit=meta.find(q=>q.schema===schema()&&JSON.stringify(q.device)===JSON.stringify(device)&&Object.keys(files).every(k=>files[k]===q.files[k])&&Object.keys(q.files).every(k=>files[k]===q.files[k]))
   if(hit)return {ref:'evidence/'+f+'/report.json'}
  }catch{}
 }
}
async function execute(dir,input){
 const plan=validate(input),b=await browser()
 try{
  if(plan.layout)return await require('./layout.cjs').survey(plan,b,dir,replay)
  if(plan.witness)return await require('./witness.cjs').measure(plan,b,dir,replay)
  if(plan.visit){
   const [result,independent]=await Promise.all([Promise.all(plan.devices.map(d=>replay(b,dir,plan,d))),Promise.all(plan.devices.map(d=>replay(b,dir,plan,d,'path').catch(e=>({device:d,error:e.message.slice(0,180)}))))])
   const history=require('./history.cjs'),log=history.ledger(dir,independent,result)
   const report={independent,engine:b.version(),frameColumns:['ms','scrollX','scrollY','focus',...plan.watch],plan,result}
   const pace=log.entries.filter(e=>e.id.includes('近看与全程'))
   const lines=log.entries.filter(e=>e.id.includes('全程取景与折返')).concat(log.entries.filter(e=>e.id.includes('整站观看顺序')||e.id.includes('时序 ')||e.id.includes('小步复查')||e.status==='未测'))
   return {log,summary:result.map(d=>JSON.stringify([d.device,d.steps.map(x=>[x.step,x.scroll,x.error]),d.errors])).join('\n')+'\n'+[...pace,...lines].map(x=>x.id+' '+JSON.stringify(x.value)).join('\n')+'\n'+summary(result),report}
  }
  const result=await Promise.all(plan.devices.map(d=>replay(b,dir,plan,d)))
  const tests=[]
  const untested=result.filter(d=>!reuse(dir,d.device,d.files))
  if(untested.length){
   const devices=untested.map(d=>d.device).slice(0,2)
   const mobile=devices.find(d=>d[2]&&d[0]<d[1])
   if(mobile&&mobile[1]<1900)devices.push([mobile[1],mobile[0],true])
   if(process.env.FUSION_SIMULATION==='1'&&process.env.FUSION_TEST_TRANSITIONS==='1')
    for(const q of devices.slice(0,2))tests.push(replay(b,dir,plan,q,'switch').catch(e=>({device:q,error:e.message.slice(0,180)})))
   for(const q of devices)tests.push(replay(b,dir,plan,q,'path').catch(e=>({device:q,error:e.message.slice(0,180)})))
  }
  await Promise.all(result.map(async d=>{
   try{d.continuity=reuse(dir,d.device,d.files)||await replay(b,dir,plan,d.device,true)}
   catch(e){d.continuity={error:String(e.message).slice(0,220)}}
  }))
  const independent=await Promise.all(tests),history=require('./history.cjs')
  const log=history.ledger(dir,independent,result)
  return {log,summary:history.explain(log)+summary(result),report:{independent,engine:b.version(),frameColumns:['ms','scrollX','scrollY','focus',...plan.watch],plan,result}}
 }finally{await b.close()}
}
function save(dir,results){
 fs.mkdirSync(dir,{recursive:true})
 write(path.join(dir,'checks.json'),results.log)
 write(path.join(dir,'report.json'),results.report)
 write(path.join(dir,'summary.txt'),results.summary)
 write(path.join(dir,'survey-index.json'),results.report.result.filter(d=>d.continuity?.sweep?.cacheable===true&&!d.continuity.errors.length&&!d.errors.length&&Object.keys(d.files).length&&Object.keys(d.continuity.files).every(k=>d.files[k]===d.continuity.files[k])).map(d=>({schema:schema(),device:d.device,files:d.files})))
}
async function main(){
 const [planFile,label]=process.argv.slice(2)
 if(!planFile||!label||!/^[a-zA-Z0-9_-]{1,36}$/.test(label))throw Error('node "$GENESIS/bin/walk.cjs" plan.json tag')
 const plan=validate(JSON.parse(fs.readFileSync(planFile,'utf8'))),dir=process.cwd(),out=path.join(dir,'evidence',label),queue=path.join(dir,'.walk-queue')
 if(fs.existsSync(out))throw Error('Keep previous evidence. Use a new label.')
 if(fs.existsSync(queue)){
  const req=path.join(queue,label+'.request')
  write(req+'.part',plan);fs.renameSync(req+'.part',req)
  for(let i=0;i<750;i++){
   if(fs.existsSync(req+'.done'))break
   if(fs.existsSync(req+'.error'))throw Error(fs.readFileSync(req+'.error','utf8'))
   await delay(100)
  }
  if(!fs.existsSync(req+'.done'))throw Error('Local browser executor did not respond.')
 }else save(out,await execute(dir,plan))
 const text=fs.readFileSync(path.join(out,'summary.txt'),'utf8')
 console.log(text.slice(0,11500)+'\nFull local evidence: evidence/'+label+'/report.json')
}
module.exports={execute,save,validate}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
