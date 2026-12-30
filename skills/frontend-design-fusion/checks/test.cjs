#!/usr/bin/env node
'use strict'
const fs=require('node:fs'), path=require('node:path'),a=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const F=require('../kit/field.js'),M=require('../kit/matter.js'),E=require('../kit/edition.js'),T=require('../kit/takes.js'),D=require('../kit/folio.js')
const testCases=[]
const verify=(key,f)=>testCases.push([key,f])
verify('whole silhouette • reframe, impossible crop, real intrusion and free corner',()=>{
  const hull=[[.15,.62],[.5,.20],[.8,.62],[.5,.88]]
  const out=M.protect(1000,1000,1000,750,hull,{position:[.5,.12],inset:[20,10,30,10]})
  a.ok(out.fits);a.ok(Math.abs(out.bounds.bottom-720)<.00001)
  a.equal(M.intersects(out.view,hull,[155,70,100,80]),false)
  a.equal(M.intersects(out.view,hull.slice().reverse(),[493,705,12,45]),true)
  a.equal(M.intersects(out.view,hull,[290,209,472,30]),true)
  a.equal(M.protect(1000,1000,1000,480,hull).fits,false)
  a.throws(()=>M.protect(1,1,1,1,[],{position:[0,Infinity]}))
})
verify('one undo for an editing gesture and separate boundaries after blur or redo',()=>{
  const writes=[],j=E.journal('a',{save:x=>writes.push(x)})
  const t=Symbol('field')
  for(const x of ['ab','abc','abcd'])j.commit(x,{together:t})
  a.deepEqual(writes,['ab','abc','abcd']);j.closeGroup()
  j.commit('abcde',{together:t})
  a.equal(j.undo(),'abcd');a.equal(j.undo(),'a');a.equal(j.redo(),'abcd')
  j.commit('restart',{together:t});a.equal(j.undo(),'abcd');a.equal(j.redo(),'restart')
  j.commit('next');j.commit('final');a.equal(j.undo(),'next')
})
verify('the crop editor recomputes evidence for the current visible crop',()=>{
  const inputs={size:[100,100],hull:[[.1,.1],[.35,.1],[.35,.5],[.1,.5]],pins:{engraved:[.19,.14]}}
  const w={w:40,h:100,text:[[.1,.01,.8,.25]]}
  const yes=M.assess(inputs,w,[0,0]),no=M.assess(inputs,w,[1,0])
  a.deepEqual(yes.hit,['engraved']);a.deepEqual(yes.covers,[0]);a.equal(yes.cut,false)
  a.deepEqual(no.outside,['engraved']);a.deepEqual(no.covers,[]);a.equal(no.cut,true)
})
verify('two-line print headings preserve glyphs and fail loudly when no fit exists',()=>{
  const measure=(s,n)=>Array.from(s).length*n
  const t=D.heading('月色（初稿）修订版',66,measure,{size:15,two:12,min:9})
  a.equal(t.lines.length,2);a.equal(t.lines.join(''),'月色（初稿）修订版');a.ok(!t.lines[1].startsWith('）'))
  a.ok(!D.heading('Overflow',20,measure).fits)
  a.equal(D.heading('Rock Group',50,measure,{size:10,min:8}).lines.join(' '),'Rock Group')
})
verify('entry, notice and relative references',()=>{
  const text=fs.readFileSync(path.join(root,'SKILL.md'),'utf8')
  a.match(text,/^---\nname: frontend-design-fusion\ndescription: [^\n]{1,1024}\n---/)
  a.match(fs.readFileSync(path.join(root,'agents/openai.yaml'),'utf8'),/\$frontend-design-fusion/)
  for(const file of ['NOTICE','LICENSE'])a.ok(fs.statSync(path.join(root,file)).size)
  function inspect(dir){
    for(const e of fs.readdirSync(dir,{withFileTypes:true})){
      const f=path.join(dir,e.name)
      a.ok(!e.isSymbolicLink())
      if(e.isDirectory())inspect(f)
      else if(e.name.endsWith('.md')){
        const s=fs.readFileSync(f,'utf8')
        for(const [,href] of s.matchAll(/\]\(([^)\s]+)\)/g)){
          if(/^https?:|^#/.test(href))continue
          const target=path.resolve(dir,href.split('#')[0])
          a.ok(target.startsWith(root+path.sep)&&fs.existsSync(target),f+' -> '+href)
        }
      }
    }
  }
  inspect(root)
})
verify('distinct decisions & ties in the example',()=>{
  const sample=require('./editions.json').cases
  const t=F.study(sample)
  a.deepEqual(t.totals,{same:1,hinge:2,trade:3,idle:1})
  a.deepEqual(t.frontier,[0,2,3])
  a.equal(F.consequences(sample,{hour:10,location:'东门'}).matches.length,0)
  const d=F.reach(sample.rows,null,r=>!r.stairs,r=>r.wait)
  a.equal(d.best.length,2);a.equal(d.cost,9)
  a.equal(F.reach(sample.rows,null,r=>r.wait<2,r=>r.wait).cost,null)
  a.throws(()=>F.study({...sample, rows:[sample.rows[0],sample.rows[0]]}))
})
verify('draft rationale expires on edition or source change',()=>{
  const input={id:'k',edition:2,finish:'sand',count:2},p=F.pin(input,['edition','finish'],'dry-fit','v1')
  a.equal(F.check(p,{...input,count:1},'v1').note,'dry-fit')
  a.equal(F.check(p,{...input,edition:3},'v1').note,null)
  a.equal(F.check(p,input,'v2').current,false)
})
verify('variant ambiguity never silently changes a second choice',()=>{
  const rows=[['a',20,'red'],['b',26,'red'],['c',26,'navy']].map(([id,size,color])=>({id,size,color,family:'bolt',proof:id}))
  const opts={facets:['size','color'],evidence:['proof']},cat=E.catalog(rows,opts)
  a.equal(cat.resolve('a',{color:'navy'}).kind,'requires-choice')
  a.deepEqual(cat.resolve('a',{color:'navy'}).other[0].changes,['size'])
  a.equal(cat.resolve('a',{size:26}).row.id,'b')
  a.equal(cat.resolve('b',{color:'ochre'}).kind,'unavailable')
  a.equal(cat.resolve('obsolete').kind,'missing')
  a.throws(()=>cat.resolve('b',{foo:'none'}))
  a.throws(()=>E.catalog([...rows,{...rows[0],id:'d'}],opts))
  a.throws(()=>E.catalog([{...rows[1],proof:[]}],opts))
  a.throws(()=>cat.checkLines([{id:'b',qty:0}]))
  a.throws(()=>cat.checkLines([{id:'b',qty:1},{id:'b',qty:2}]))
  a.throws(()=>cat.checkLines([{id:'z',qty:1}]))
  a.equal(cat.checkLines([{id:'z',qty:2}],{allowMissing:true})[0].row,null)
  rows[0].size=50;a.equal(cat.find('a').size,20)
})
verify('preview, cancel, commit, redo, branching, invalid state, failed persistence',()=>{
  const events=[]
  const book=E.journal({id:1,p:[3]},{valid:d=>d.id>=0,save:()=>false,limit:2})
  book.bind((v,e)=>events.push(e.type))
  const original=book.read()
  a.throws(()=>original.p.push(4))
  book.tryOn({id:4});a.equal(book.read().id,1)
  a.equal(book.inspect().view.id,4)
  book.cancel();a.equal(book.inspect().view.id,1)
  book.tryOn({id:6});book.confirm()
  a.equal(book.inspect().saved,false);a.equal(book.read().id,6)
  book.undo();a.equal(book.read().id,1)
  book.redo();a.equal(book.read().id,6)
  book.undo();book.commit({id:7});a.equal(book.inspect().canRedo,false)
  for(const id of [NaN,Infinity,-1,undefined,2n])a.throws(()=>book.commit({id}))
  a.equal(book.read().id,7)
  book.replace(original);a.equal(book.inspect().canUndo,false)
  a.deepEqual(events,['preview','cancel','preview','commit','undo','redo','undo','commit','reset'])
})
verify('a late asynchronous result cannot repaint the selected edition',async()=>{
  const s=E.latest(),out=[]
  let release
  const x=s.run(()=>new Promise(v=>release=v),v=>out.push(v))
  await s.run(async()=>2,v=>out.push(v));release(1);a.equal(await x,false)
  a.deepEqual(out,[2])
  const y=s.run(async()=>3,v=>out.push(v));s.stop();a.equal(await y,false)
})
verify('screen to source inverse, even when anchored at the edge',()=>{
  for(const w of [300,390,844,1366])for(const h of [300,760])for(const z of [1,1.5]){
    const f=M.frame(1200,715,w,h,[.83,.16],[.56,.47],z)
    const [x,y]=f.toSource(...f.toScreen(.716,.121))
    a.ok(Math.abs(x-.716)<1e-9&&Math.abs(y-.121)<1e-9)
  }
  a.throws(()=>M.frame(0,1,2,3))
})
verify('projected subject, reserved rail and impossible portrait',()=>{
  const v=M.frame(1200,600,600,300),box=M.bound(v,[[.32,.2],[.61,.7]],3)
  a.equal(box.top,57)
  a.equal(M.lane({span:300,thickness:44,prefer:40,edge:5,gap:3,block:[[box.top,box.bottom],[210,300]]}).center,32)
  a.equal(M.lane({span:150,thickness:50,prefer:50,block:[[38,111]]}).fits,false)
  a.throws(()=>M.bound(v,[[0,0,-.4]]))
  a.equal(M.crop(M.grid(16,8,()=>.5),.5,{pins:[[.05,.5],[.95,.5]]}).lost.length,1)
})
verify('source-derived vectors: closed loop, gradient and scan line endpoints',()=>{
  const g=M.grid(71,71,(x,y)=>Math.hypot(x-.5,y-.5))
  const curves=M.contours(g,.26)
  a.equal(curves.length,1);a.ok(curves[0].closed)
  a.ok(curves[0].points.every(([x,y])=>Math.abs(Math.hypot(x-.5,y-.5)-.26)<.001))
  a.ok(!M.path(curves[0].points).includes('NaN'))
  const scan=M.section(g,{count:4,samples:5});a.equal(scan.length,4);a.equal(scan[1][4][0],1)
  a.ok(M.trace(g,.2,.5).length>80)
  a.throws(()=>M.grid(3,3,()=>Infinity))
})
verify('opaque lower frame, stable endpoints and reduced-motion transition',()=>{
  a.deepEqual(T.mix(3,.5),{a:1,b:2,amount:0})
  const nodes=Array.from({length:3},()=>({style:{}}))
  T.apply(nodes,.25);a.deepEqual(nodes.map(n=>n.style.opacity),['1','0.5','0'])
  T.apply(nodes,1);a.deepEqual(nodes.map(n=>n.style.opacity),['0','0','1'])
  const event=[];T.travel((t,end)=>event.push([t,end]),{quiet:()=>true}).to(.3,250)
  a.deepEqual(event,[[.3,true]])
})
verify('finished PDF requires pages and rejects invalid bytes',()=>{
  const pdf=D.composer()
  a.throws(()=>pdf.finish())
  a.throws(()=>pdf.jpeg(Uint8Array.of(1,2,3),2,2))
})

const C=require('../kit/continuity.js')
verify('replacement • superseded decode never publishes; release stale and active once',async()=>{
  const discarded=[], seen=[], pending=[]
  const stage=C.stage({busy:(active,k)=>pending.push([active,k])})
  const send=(key,prepare)=>stage.show(key,{prepare,commit:value=>seen.push(value),release:value=>discarded.push(value)})
  let resume
  await send('A',()=>11)
  const slow=send('B',()=>new Promise(done=>{resume=done}))
  a.equal(stage.current(),'A')
  a.equal(stage.requested(),'B')
  await send('C',()=>33)
  resume(22)
  a.equal(await slow,'superseded')
  a.deepEqual(seen,[11,33])
  a.deepEqual(discarded,[11,22])
  a.equal(stage.current(),'C')
  a.deepEqual(pending.at(-1),[false,'C'])
  stage.close();stage.close()
  a.deepEqual(discarded,[11,22,33])
  await a.rejects(send('D',()=>44),/closed/)
})
verify('replacement • abort, late rejection and failure leave current content intact',async()=>{
  const stage=C.stage(), errors=[]
  const fail=e=>errors.push(e.message)
  await stage.show('v1',{prepare:()=>1})
  const task=stage.show('v2',{prepare:s=>new Promise((_,reject)=>s.addEventListener('abort',()=>reject(Error('old failure')))),fail})
  stage.cancel()
  a.equal(await task,'superseded')
  a.equal(await stage.show('v3',{prepare:()=>Promise.reject(Error('offline')),fail}),'failed')
  a.equal(stage.current(),'v1')
  a.deepEqual(errors,['offline'])
  a.equal(stage.requested(),undefined)
  await a.rejects(stage.show('v4',{prepare:()=>4,commit:async()=>{}}),/prepare/)
  stage.close()
})
verify('reduced motion • semantic commit without an animated tail',async()=>{
  const stage=C.stage({quiet:()=>true})
  const entries=[]
  await stage.show('draft',{prepare:()=>({ref:42}),commit:v=>entries.push(v.ref),enter:()=>a.fail('no animated entry')})
  a.deepEqual(entries,[42]);stage.close()
})
verify('new input cancels the previous visual tail without waiting for a finish event',async()=>{
  const stage=C.stage(),end=[]
  const slide={animate(){let fail;return {finished:new Promise((_,f)=>{fail=f}),cancel(){end.push('cancelled');fail(Error('canceled'))}}}}
  await stage.show(1,{prepare:()=>1,enter:(_,play)=>play(slide,[],20)})
  await stage.show(2,{prepare:()=>2})
  a.deepEqual(end,['cancelled'])
  a.equal(stage.current(),2);stage.close()
})
verify('usable action band • real obscuration, not document position',()=>{
  a.deepEqual(C.exposure({top:15,bottom:65},[55,600]),{span:10,ratio:.2,side:'start'})
  a.deepEqual(C.exposure({top:570,bottom:620},[55,600]),{span:30,ratio:.6,side:'end'})
  a.equal(C.exposure({top:76,bottom:90},[55,600]).ratio,1)
  a.equal(C.exposure({top:33,bottom:33},[55,600]).ratio,0)
  a.throws(()=>C.exposure({top:0,bottom:9},[0,NaN]))
})
const {diagnose}=require('../bin/flow.cjs')
verify('handover • bounded speed, input reversal and immediate completion',()=>{
  const vm=require('node:vm'),scripts={},frames=new Map(),log=[]
  let at=0,id=0
  const sim={module:{exports:scripts},performance:{now:()=>at},requestAnimationFrame:f=>{frames.set(++id,f);return id},cancelAnimationFrame:k=>frames.delete(k)}
  vm.runInNewContext(fs.readFileSync(path.resolve(root,'kit','takes.js'),'utf8'),sim)
  const clock=sim.module.exports.travel((t,end)=>log.push([t,end]))
  const advance=n=>{
    at+=n;const all=[...frames.values()];frames.clear()
    for(const f of all)f(at)
    return clock.read()
  }
  clock.to(.5,1000)
  a.equal(advance(500),.25)
  clock.to(1,1000)
  a.equal(clock.read(),.25)
  const k=advance(1)
  a.ok(k>.25074&&k<.25076)
  clock.to(1,1000);a.ok(advance(1)>k+.0007)
  const last=clock.read()
  clock.to(.2516,900)
  for(let i=0;i<4;i++)a.ok(advance(100)>=last&&clock.read()<=.2516)
  const prev=clock.read()
  clock.to(0,750);a.equal(prev,clock.read())
  a.ok(advance(33)<prev)
  clock.finish();a.equal(clock.read(),0);a.deepEqual(log.at(-1),[0,true]);a.equal(frames.size,0)
  clock.to(.5,900);advance(300)
  const cut=clock.stop();advance(1000)
  a.equal(clock.read(),cut);a.equal(frames.size,0)
})
verify('intermediate position, obstruction and subject • inspect the middle, not only a final frame',()=>{
  const place={count:1,box:[55,42,68,20],visible:true,hit:true}
  const base={count:1,layers:[{alpha:1}],coverage:1}
  const frame=(t,a=place,b=base)=>({t,targets:{open:a},stacks:{subject:b}})
  const spec={targets:{open:{fixed:1,reachable:true}},stacks:{subject:{exclusive:true,opaque:true}}}
  const midway={...place,box:[55,49,68,20],hit:false,over:'another control'}
  const check=(target,group=base)=>diagnose(spec,{frames:[frame(0),frame(16,target,group),frame(32)]})
  a.deepEqual(check(place),[])
  const got=check(midway,{...base,layers:[{alpha:1},{alpha:.3}]})
  a.deepEqual(got.map(e=>e.reason).sort(),['missed-centre','mixed-identities','target-shift'])
  a.ok(got.every(e=>e.at===16));a.equal(got.find(e=>e.px).px,7)
  a.equal(check(place,{...base,coverage:.5})[0].reason,'exposed-background')
  a.ok(check({count:0}).some(v=>v.reason==='missing-or-ambiguous'))
  a.deepEqual(diagnose({...spec,stacks:{subject:{opaque:true}}},{frames:[frame(0),frame(1,place,{...base,layers:[{alpha:1},{alpha:.6}]}),frame(2)]}),[])
  a.deepEqual(diagnose({expectInput:true},{frames:[frame(0),frame(1)],truncated:true}).map(e=>e.reason),['recording-limit','missing-middle-frame','no-input'])
})
verify('explicit outcome • checks are boolean and an ordinary journey stays path-only',()=>{
  const report={},session=require('../bin/flow.cjs').make({report})
  a.throws(()=>session.api.check('condition',Promise.resolve(true)),/concrete condition/)
  session.api.check('opened',true)
  session.finish();a.equal(report.flow.status,'path-only')
  session.api.check('delivery',false)
  a.throws(()=>session.finish(),/delivery/)
  a.equal(report.flow.status,'blocked')
})
verify('replacement • no backlog and no delay for the first image or for reduced motion',async()=>{
  let quiet=false
  const stage=C.stage({quiet:()=>quiet}),seen=[],dropped=[]
  const send=(id,minInterval)=>stage.show(id,{minInterval,prepare:()=>id,commit:v=>seen.push(v),release:v=>dropped.push(v)})
  await send('first',5000)
  const second=send('second',5000);await Promise.resolve()
  a.equal(stage.current(),'first');a.equal(stage.requested(),'second')
  quiet=true
  await send('third',5000)
  a.equal(await second,'superseded')
  a.deepEqual(seen,['first','third']);a.deepEqual(dropped.sort(),['first','second'])
  await a.rejects(send('invalid',-1),/minInterval/)
  stage.close()
})
verify('positional change • explicitly distinguish an expanded hit target from losing an old point',()=>{
  const spec={targets:{open:{retain:true,reachable:true}}}
  function inspect(retained,fixed){
    const frames=[0,19,19].map((x,i)=>({t:i*20,targets:{open:{count:1,box:[140-2*x,100,90+2*x,46],hit:true,retained:i===0||retained,atOrigin:'other link'}}}))
    return diagnose(fixed?{targets:{open:{...spec.targets.open,fixed:1}}}:spec,{frames})
  }
  a.deepEqual(inspect(true),[])
  a.equal(inspect(true,true)[0].origin,'held')
  a.equal(inspect(true,true)[0].px,19)
  a.equal(inspect(false)[0].reason,'lost-origin')
  a.equal(inspect(false,true)[1].origin,'lost')
})
verify('a completed entrance cannot leave a filled layer on a persistent element',async()=>{
  const stage=C.stage(),releases=[]
  const host={animate:()=>({finished:Promise.resolve(),cancel:()=>releases.push('final CSS')})}
  await stage.show('clip',{prepare:()=>1,enter:(_,play)=>play(host,[],{duration:10,fill:'forwards'})})
  await Promise.resolve()
  stage.close()
  a.deepEqual(releases,['final CSS'])
})
;(async()=>{
  for(const [name,f] of testCases){
    try{await f();console.log('ok',name)}
    catch(e){console.error('FAILED',name,e);process.exitCode=1}
  }
})()
