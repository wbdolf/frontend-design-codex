'use strict'
// Only used by the local tour. Never injected into a delivered site.
const {fs,path,xml,js}=require('./local.cjs')
const valid=label=>{if(typeof label!=='string'||!label.trim()||label.length>130)throw Error('Use a short observation name');return label}
const printable=e=>String(e?.message||e).slice(0,260)
function allowed(page){
  const url=new URL(page.url())
  if(url.protocol!=='file:'&&(!/^https?:$/.test(url.protocol)||!['127.0.0.1','localhost','[::1]'].includes(url.hostname)))throw Error('Only use a local, disposable test page')
}
// A normal tour can surface a problem even if a path author did not ask about
// it. Do not turn a geometry heuristic into a judgement about intended design.
function observe(binding){
  if(window.top!==window)return
  const roles='a[href],button,summary,[role=button],input:not([type=hidden]),select,textarea'
  const key=e=>(e?.getAttribute('aria-label')||e?.innerText||e?.tagName||'').trim().replace(/\s+/g,' ').slice(0,60)
  const seen=new Set()
  function warn(type,name,info){
    const id=type+' '+name+' '+info
    if(seen.has(id)||seen.size>=60)return
    seen.add(id)
    window[binding]({type,name,info,at:Math.round(performance.now()),y:scrollY}).catch(()=>{})
  }
  function inspect(){
    const scope=document.querySelector('dialog[open]')||document
    for(const el of Array.from(scope.querySelectorAll(roles)).slice(0,160)){
      if(el.disabled||el.closest('[inert],[aria-hidden=true]')||!el.getClientRects().length)continue
      const box=el.getBoundingClientRect()
      const x=Math.round(box.left+box.width/2),y=Math.round(box.top+box.height/2)
      if(!box.width||!box.height||x<0||x>=innerWidth||y<0||y>=innerHeight)continue
      const s=getComputedStyle(el)
      if(s.visibility!=='visible'||Number(s.opacity)===0||el.checkVisibility&&!el.checkVisibility({opacityProperty:true}))continue
      const top=document.elementFromPoint(x,y)
      if(top&&!el.contains(top)){
        const other=top.closest(roles)||top
        warn('covered-centre',key(el),other.tagName+' '+key(other))
      }
      const names=[...new Set(Array.from(el.querySelectorAll('[title],[aria-label]'),e=>e.getAttribute('title')||e.getAttribute('aria-label')).filter(Boolean))]
      if(names.length>1)warn('shared-destination',key(el),names.slice(0,4).join(' / ').slice(0,125))
    }
  }
  let frame=0,timer=0,last=0
  function soon(e){
    if(!frame)frame=requestAnimationFrame(t=>{frame=0;if(t-last>60||e.type!=='scroll'){last=t;inspect()}})
    clearTimeout(timer);timer=setTimeout(inspect,190)
  }
  for(const name of ['DOMContentLoaded','click','scroll','focusin','resize'])addEventListener(name,soon,{capture:true,passive:true})
}
// Browser-side recorder. Only explicit targets & layers, no DOM changes.
// watch entries use unique CSS selectors. A stack records the *groups* that
// must not blend, never the legitimate members inside one group.
function sensor({targets={},stacks={},limit=600}) {
  const start=performance.now(),frames=[],inputs=[],origins=new Map()
  // Invalid selector? Fail before installing any observer.
  for(const entry of [...Object.values(targets),...Object.values(stacks)])document.querySelectorAll(typeof entry==='string'?entry:entry.selector)
  const round=x=>Math.round(x*100)/100
  let raf,ended=false,truncated=false
  const stamp=()=>round(performance.now()-start)
  const rect=el=>{const r=el.getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(round)}
  const role='a[href],button,summary,[role=button],input,select,textarea'
  const name=e=>(e?.getAttribute?.('aria-label')||e?.innerText||e?.tagName||'').replace(/\s+/g,' ').trim().slice(0,70)
  const owner=e=>e?.closest?.(role)||e
  function state(entry,id){
    const v=typeof entry==='string'?{selector:entry}:entry
    const matches=document.querySelectorAll(v.selector)
    if(matches.length!==1)return {count:matches.length}
    const el=matches[0],box=rect(el),[x,y,w,h]=box,s=getComputedStyle(el)
    const cx=Math.round(x+w/2),cy=Math.round(y+h/2)
    const inside=cx>=0&&cx<innerWidth&&cy>=0&&cy<innerHeight
    const hit=inside?document.elementFromPoint(cx,cy):null
    const visible=Boolean(w&&h&&inside&&s.visibility==='visible'&&+s.opacity>0&&(!el.checkVisibility||el.checkVisibility({opacityProperty:true,visibilityProperty:true})))
    let owned=0
    if(visible)for(const [u,t] of [[.5,.5],[.16,.5],[.84,.5],[.5,.2],[.5,.8]]){
      if(el.contains(document.elementFromPoint(x+w*u,y+h*t)))owned++
    }
    const active=visible&&!el.closest(':disabled,[inert],[aria-disabled=true]')
    const row={count:1,box,visible,active:!!active,hit:!!(active&&el.contains(hit)),points:owned,opacity:+s.opacity}
    if(v.retain){
      // A growing button can move its centre without losing the old touch.
      // Check the actual *old* point independently from the current centre.
      if(!origins.has(id))origins.set(id,[cx,cy])
      const [px,py]=origins.get(id)
      const receiver=document.elementFromPoint(px,py)
      row.retained=!!(active&&el.contains(receiver))
      if(!row.retained)row.atOrigin=name(owner(receiver))
    }
    if(!row.hit&&hit)row.over=name(owner(hit))
    if(v.value==='text')row.value=name(el)
    else if(v.value==='value')row.value=el.value
    else if(v.value)row.value=el.getAttribute(v.value)?.slice(0,180)??null
    if(el.tagName==='IMG')row.ready=el.complete&&!!el.naturalWidth
    return row
  }
  function stack(entry){
    const v=typeof entry==='string'?{selector:entry}:entry
    const els=Array.from(document.querySelectorAll(v.selector)),layers=[]
    let coverage=0
    for(const el of els){
      const s=getComputedStyle(el)
      if(!el.getClientRects().length||s.visibility!=='visible'||+s.opacity<=0)continue
      let alpha=+s.opacity
      for(let node=el.parentElement;node;node=node.parentElement)alpha*=+getComputedStyle(node).opacity
      if(alpha<=0)continue
      coverage=alpha+(1-alpha)*coverage
      layers.push({alpha,key:(el.getAttribute(v.key||'aria-label')||el.firstElementChild?.getAttribute('aria-label')||'').slice(0,75)})
    }
    return {count:els.length,layers,coverage:round(coverage)}
  }
  function take(){
    if(frames.length>=limit){truncated=true;return}
    const row={t:stamp(),y:scrollY,targets:{},stacks:{}}
    for(const [id,v] of Object.entries(targets))row.targets[id]=state(v,id)
    for(const [id,v] of Object.entries(stacks))row.stacks[id]=stack(v)
    frames.push(row)
  }
  const event=e=>{
    if(inputs.length<150)inputs.push({t:stamp(),type:e.type,owner:name(owner(e.target)),x:e.clientX,y:e.clientY,key:e.type==='keydown'&&e.key.length>1?e.key:undefined})
  }
  const types=['pointerdown','pointerup','pointercancel','click','keydown']
  types.forEach(t=>document.addEventListener(t,event,true))
  function tick(){if(!ended){take();if(!truncated)raf=requestAnimationFrame(tick)}}
  tick()
  return ()=>{
    ended=true;cancelAnimationFrame(raf)
    types.forEach(t=>document.removeEventListener(t,event,true))
    take()
    return {frames,inputs,truncated,duration:stamp()}
  }
}
function overlap(a,b){
  return Math.max(0,Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]))
}
function diagnose(spec,trace){
  const {frames}=trace, finds=[]
  function bad(k,i,details){finds.push({reason:k,at:frames[i]?.t,index:i,...details})}
  if(trace.truncated)bad('recording-limit',frames.length-1)
  if(frames.length<3)bad('missing-middle-frame',0)
  if(spec.expectInput&&!trace.inputs?.length)bad('no-input',0)
  for(const [k,s] of Object.entries(spec.stacks||{})){
    const row=frames.map(e=>e.stacks[k])
    if(!row.some(x=>x.layers.length))bad('no-scenes',0,{k})
    if(s.exclusive){
      const peak=Math.max(...row.map(x=>x.layers.length))
      if(peak>1)bad('mixed-identities',row.findIndex(x=>x.layers.length===peak),{k,peak})
    }
    if(s.opaque){
      const min=Math.min(...row.map(x=>x.coverage))
      if(min<.99)bad('exposed-background',row.findIndex(x=>x.coverage===min),{k,min})
    }
  }
  for(const [k,config] of Object.entries(spec.targets||{})){
    const s=typeof config==='string'?{selector:config}:config
    const row=frames.map(e=>e.targets[k])
    const required=s.required!==false||s.reachable||s.retain||s.fixed!=null||s.decoded
    const missing=row.findIndex(r=>r.count!==1)
    if(missing>=0&&required)bad('missing-or-ambiguous',missing,{k})
    if(!row.some(x=>x.count===1))continue
    if(s.reachable){
      const blocked=row.findIndex(r=>!r.hit)
      if(blocked>=0)bad('missed-centre',blocked,{k,over:row[blocked].over})
    }
    if(s.retain){
      const lost=row.findIndex(r=>r.retained!==true)
      if(lost>=0)bad('lost-origin',lost,{k,over:row[lost].atOrigin})
    }
    if(s.decoded){
      const i=row.findIndex(e=>e.ready!==true)
      if(i>=0)bad('image-pending',i,{k})
    }
    if(s.fixed!=null&&missing<0){
      const dist=row.map(({box:b})=>Math.hypot(b[0]+b[2]/2-row[0].box[0]-row[0].box[2]/2,b[1]+b[3]/2-row[0].box[1]-row[0].box[3]/2))
      const peak=Math.max(...dist)
      if(peak>s.fixed)bad('target-shift',dist.indexOf(peak),{k,px:+peak.toFixed(1),origin:s.retain?(row.every(r=>r.retained)?'held':'lost'):'unmeasured'})
    }
  }
  for(const [a,b] of spec.apart||[]){
    if(!frames.some(f=>f.targets[a]?.box&&f.targets[b]?.box)){bad('missing-pair',0,{a,b});continue}
    const i=frames.findIndex(f=>{
      const x=f.targets[a],y=f.targets[b]
      return x?.visible&&y?.visible&&overlap(x.box,y.box)>1
    })
    if(i>=0)bad('intersection',i,{a,b})
  }
  return finds
}

async function film(page,dir,id,engine){
  if(engine!=='chromium')return {stop:()=>({unavailable:'No Chromium compositor stream. Use an available screen recorder.'})}
  const frames=[]
  let cdp,first,truncated=false
  try{
    cdp=await page.context().newCDPSession(page)
    cdp.on('Page.screencastFrame',({sessionId,metadata,data})=>{
      cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
      if(frames.length>=150){truncated=true;return}
      const file='motion-'+id+'-'+String(frames.length).padStart(3,'0')+'.jpg'
      first??=metadata.timestamp
      fs.writeFileSync(path.join(dir,file),Buffer.from(data,'base64'),{flag:'wx'})
      frames.push({file,t:Math.round((metadata.timestamp-first)*1000)})
    })
    await cdp.send('Page.startScreencast',{format:'jpeg',quality:89,maxWidth:1440,maxHeight:1440,everyNthFrame:1})
    return {stop:async()=>{
      await cdp.send('Page.stopScreencast').catch(()=>{})
      await cdp.detach().catch(()=>{})
      return {frames,truncated}
    }}
  }catch(e){await cdp?.detach().catch(()=>{});return {stop:()=>({unavailable:printable(e)})}}
}
function make({page,report,dir}){
  const evidence=report.flow={warnings:[],traces:[],checks:[],presses:[],blocks:[]}
  let active=false
  const warn=x=>{if(evidence.warnings.length<60)evidence.warnings.push(x)}
  const check=(label,ok,detail)=>{
    valid(label)
    if(typeof ok!=='boolean')throw TypeError('Check a concrete condition, not a Promise or a truthy value')
    evidence.checks.push({label,ok,detail})
    if(!ok)evidence.blocks.push({label,reason:'postcondition',detail})
    return ok
  }
  async function install(){
    const bind='__fusionReview'+Math.random().toString(36).slice(2)
    await page.exposeBinding(bind,({frame},v)=>{
      if(frame===page.mainFrame()&&v&&typeof v.type==='string'&&typeof v.name==='string'&&typeof v.info==='string')
        warn({type:v.type.slice(0,60),name:v.name.slice(0,80),info:v.info.slice(0,160),at:Number(v.at),y:Number(v.y)})
    })
    await page.addInitScript(observe,bind)
  }
  async function pin(selector,{u=.5,v=.5}={}){
    allowed(page)
    if(![u,v].every(t=>Number.isFinite(t)&&t>=0&&t<=1))throw Error('Invalid relative point')
    return page.evaluate(({selector,u,v})=>{
      const all=document.querySelectorAll(selector)
      if(all.length!==1)throw Error('Need a unique CSS target: '+selector)
      const el=all[0],r=el.getBoundingClientRect(),x=Math.round(r.left+r.width*u),y=Math.round(r.top+r.height*v)
      if(!r.width||!r.height||x<0||x>=innerWidth||y<0||y>=innerHeight)throw Error('Position not on screen. Use the actual scroll path first.')
      const hit=document.elementFromPoint(x,y)
      return {selector,x,y,scrollY,at:performance.now(),owned:el.contains(hit),label:(el.getAttribute('aria-label')||el.innerText||el.tagName).trim().slice(0,80)}
    },{selector,u,v})
  }
  // Deliberately no locator.click, no scrolling, retry or re-acquisition here.
  // A covered point is only replayed when the author designates the page as a
  // disposable fixture with no harmful effects. The postcondition is mandatory.
  async function press(label,point,verify,{replayCovered=false}={}){
    allowed(page);valid(label)
    if(typeof verify!=='function'||!Number.isInteger(point.x)||!Number.isInteger(point.y))throw TypeError('Need an observed location and a verifier')
    const {x,y,selector}=point
    const listener=await page.evaluateHandle(({x,y,selector})=>{
      const describe=el=>{
        const owner=el?.closest('a,button,input,summary,select,[role=button]')||el
        return {node:owner?.tagName,text:(owner?.getAttribute('aria-label')||owner?.innerText||'').slice(0,70),href:owner?.getAttribute('href')?.split('?')[0]?.slice(0,96)}
      }
      const at=document.elementFromPoint(x,y),planned=document.querySelectorAll(selector)
      const out={top:describe(at),same:planned.length===1&&planned[0].contains(at),scrollY,events:[]}
      const capture=e=>out.events.push({type:e.type,owner:describe(e.target),x:e.clientX,y:e.clientY,owned:planned.length===1&&planned[0].contains(e.target)})
      const types=['pointerdown','pointerup','click']
      types.forEach(type=>document.addEventListener(type,capture,true))
      return {out,stop(){types.forEach(type=>document.removeEventListener(type,capture,true));return out}}
    },{x,y,selector})
    const event={label,point,attempted:false}
    evidence.presses.push(event)
    try{
      const safe=await listener.evaluate(h=>h.out.same)
      if(safe||replayCovered){
        event.attempted=true
        if(report.device.touch)await page.touchscreen.tap(x,y)
        else await page.mouse.click(x,y)
      }
    }finally{
      event.actual=await listener.evaluate(h=>h.stop()).catch(()=>({lostDocument:true}))
      await listener.dispose().catch(()=>{})
    }
    const outcome=event.attempted&&await verify(page,event)
    const input=event.actual.events?.find(e=>e.type==='click')||event.actual.events?.[0]
    // A full navigation destroys the recorder. Preserve the checked destination
    // but label the receiver unknown rather than substituting the preflight hit.
    if(event.actual.lostDocument)warn({type:'receiver-unavailable',name:label,info:'Document changed. Check the destination and the recording.'})
    event.delivered=input?.owned??null
    event.outcome=outcome===true
    check(label,event.outcome&&(event.delivered===true||event.actual.lostDocument===true),{attempted:event.attempted,delivered:event.delivered,outcome:event.outcome,actual:event.actual})
    return event
  }
  async function watch(label,spec,action){
    allowed(page);valid(label)
    if(active||!spec||typeof action!=='function')throw Error('Use separate named intervals with an action')
    const {tail=0,limit=600}=spec
    if(!(Number.isInteger(limit)&&limit>=3&&limit<=5000&&Number.isFinite(tail)&&tail>=0&&tail<=30000))throw Error('Invalid trace duration')
    if(!Object.keys(spec.targets||{}).length&&!Object.keys(spec.stacks||{}).length)throw Error('Select the actual targets or visual layers')
    for(const v of [...Object.values(spec.targets||{}),...Object.values(spec.stacks||{})]){
      const selector=typeof v==='string'?v:v?.selector
      if(typeof selector!=='string'||!selector.trim())throw Error('A named target needs a CSS selector')
    }
    for(const pair of spec.apart||[]){
      if(!Array.isArray(pair)||pair.length!==2||pair[0]===pair[1]||!pair.every(k=>Object.hasOwn(spec.targets||{},k)))throw Error('apart needs two different target names')
    }
    for(const [key,v] of Object.entries(spec.targets||{})){
      if(typeof v!=='string'&&v.fixed!=null&&(!Number.isFinite(v.fixed)||v.fixed<0))throw Error('Set a non-negative movement tolerance in CSS pixels for '+key)
    }
    const index=evidence.traces.length
    active=true
    let movie,handle,trace={label,spec}
    evidence.traces.push(trace)
    try{
      if(spec.film)movie=await film(page,dir,index,report.engine)
      handle=await page.evaluateHandle(sensor,spec)
      await action()
      if(tail)await page.waitForTimeout(tail)
      await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
    }finally{
      active=false
      try{
        if(handle){
          const rows=await handle.evaluate(stop=>stop())
          trace={...trace,...rows}
          evidence.traces[index]=trace
          trace.findings=diagnose(spec,trace)
          for(const v of trace.findings)evidence.blocks.push({label,...v})
        }
      }catch(e){
        trace.incomplete=printable(e)
        evidence.blocks.push({label,reason:'trace-interrupted',message:trace.incomplete})
      }finally{
        await handle?.dispose().catch(()=>{})
        if(movie){
          trace.movie=await movie.stop()
          if((trace.movie.frames?.length||0)<2||trace.movie.truncated)warn({type:'film-incomplete',name:label,info:trace.movie.unavailable||'Inspect raw coverage'})
        }
      }
    }
    return trace
  }
  function finish(){
    const e=evidence
    e.status=e.blocks.length?'blocked':e.traces.length?'observed':e.presses.length?'point-only':'path-only'
    if(e.blocks.length)throw Error('Continuity: '+e.blocks.map(b=>b.label+' ('+b.reason+')').slice(0,5).join(', '))
  }
  return {install,finish,api:Object.freeze({pin,press,watch,check})}
}

function block(row){
  const e=row.flow
  if(!e)return ''
  const info=e.blocks.length?(row.ranToEnd?'路径已跑完，以下观察未达到预期':'路径中断，有未达预期项'):!row.complete?'路径中断':e.status==='path-only'?'仅走通路径，未核验连续状态':e.status==='point-only'?'实点了指定位置，未记录中间过程':'仅覆盖所列观察项'
  const clips=e.traces.map(t=>{
    const frames=t.movie?.frames||[]
    const source=frames.map(f=>[row.device.name+'/'+f.file,f.t])
    const shown=!frames.length?'':'<figure data-film="'+xml(js(source))+'"><img alt="原窗口取样" loading="lazy" src="'+xml(source[0][0])+'"><div><button>播放</button> <input type="range" aria-label="逐帧查看" min="0" max="'+(frames.length-1)+'" value="0"> <output>0 ms</output></div></figure>'
    return '<article><b>'+xml(t.label)+'</b><p>'+Number(t.frames?.length||0)+' 个 DOM 取样 · '+frames.length+' 个画面</p>'+shown+'</article>'
  }).join('')
  const actions=e.presses.map(p=>{
    const hit=p.actual?.events?.find(ev=>ev.type==='click')||p.actual?.events?.[0]
    const received=hit?.owner?.href||hit?.owner?.text||(p.attempted?'接收者未记录':'被盖住，未操作')
    return '<li>'+xml(p.label)+'　('+p.point.x+', '+p.point.y+') → '+xml(received)+'　'+(p.outcome?'结果符合':'结果不符或未核验')+'</li>'
  }).join('')
  const issues=e.blocks.map(b=>'<li>'+xml(b.label)+' · '+xml(b.reason)+(b.at==null?'':' · '+Number(b.at)+' ms')+(b.px==null?'':' · '+Number(b.px)+' px'+(b.origin==='held'?'，原落点仍在热区':b.origin==='lost'?'，原落点已失效':'，原落点未测'))+'</li>').join('')
  const questions=e.warnings.map(w=>'<li>'+xml(w.name)+' · '+xml(w.type)+' · '+xml(w.info)+'</li>').join('')
  return '<h3>'+info+'</h3><p>原位操作 '+e.presses.length+'　业务判断 '+e.checks.length+'　阻断 '+e.blocks.length+'　待复看 '+e.warnings.length+'</p>'+
    (actions?'<ul>'+actions+'</ul>':'')+(issues?'<ul class="fail">'+issues+'</ul>':'')+(questions?'<details><summary>复看遮挡和可能共用去向的标识</summary><ul>'+questions+'</ul></details>':'')+
    (clips?'<div class="movies">'+clips+'</div>':'')
}
const viewer='<style>.fail{color:#912d17}summary{cursor:pointer}.movies{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,26em),1fr));gap:18px;margin-block:24px}.movies article{min-width:0}.movies figure{margin:0}.movies img{max-height:56vh;width:100%;object-fit:contain;background:#302923}.movies input{width:48%;vertical-align:middle}.movies button{padding:10px 16px}li{overflow-wrap:anywhere}</style><script>('+function(){
  for(const box of document.querySelectorAll('figure[data-film]')){
    const data=JSON.parse(box.dataset.film),range=box.querySelector('input'),img=box.querySelector('img'),out=box.querySelector('output'),button=box.querySelector('button')
    let playing=false,job
    function stop(){playing=false;cancelAnimationFrame(job);button.textContent='播放'}
    function show(i){img.src=data[i][0];range.value=i;out.value=data[i][1]+' ms'}
    range.oninput=()=>{stop();show(+range.value)}
    button.onclick=()=>{
      if(playing)return stop()
      let i=+range.value
      if(i===data.length-1)i=0
      playing=true;button.textContent='暂停'
      const origin=performance.now()-data[i][1]
      show(i)
      function frame(t){
        if(!playing)return
        let n=i
        while(n<data.length-1&&data[n+1][1]<=t-origin)n++
        if(n!==i)show(i=n)
        if(i===data.length-1)stop()
        else job=requestAnimationFrame(frame)
      }
      job=requestAnimationFrame(frame)
    }
  }
}.toString()+')()</script>'
module.exports={make,diagnose,block,viewer}
