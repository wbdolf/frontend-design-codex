'use strict'
const test=require('node:test'), assert=require('node:assert/strict')
const {create}=require('../kit/session.js')
const {brief,review}=require('../bin/ensemble.cjs')
const defaults={open:.6,light:.8,yaw:0,note:''}
function memory(){
  const values=new Map()
  return {values,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}
}
test('continuous input, group boundaries, durable undo and redo',()=>{
  const storage=memory(), start=()=>create('lamp',defaults,{storage})
  const a=start()
  for(const open of [.7,.8,.9]){a.update({open},{group:'open'});a.snapshot()}
  a.endGroup()
  a.update({open:1},{group:'open'})
  assert.equal(a.undo().open,.9)
  const b=start()
  assert.equal(b.status().restored,true)
  assert.equal(b.undo().open,.6)
  assert.equal(b.canUndo(),false)
  assert.equal(b.redo().open,.9)
  assert.equal(b.redo().open,1)
  b.undo();b.update({note:'单独记录'})
  assert.equal(b.canRedo(),false)
  assert.equal(start().get().note,'单独记录')
})
test('return to origin preserves full bounded history and redo',()=>{
  const s=create('lamp',defaults,{limit:1,storage:memory()})
  s.update({yaw:5});s.update({yaw:6});s.undo()
  s.update({yaw:8},{group:'yaw'});s.update({yaw:5},{group:'yaw'})
  assert.equal(s.canUndo(),false)
  assert.equal(s.redo().yaw,6)
  assert.equal(s.undo().yaw,5)
  const z=create('lamp',defaults,{limit:0,storage:null})
  z.update({yaw:2});assert.equal(z.canUndo(),false)
})
test('immutable snapshots reject stale, foreign and forged results even after undo',()=>{
  const a=create('a',{nested:{text:'A'}},{storage:null})
  const b=create('b',{nested:{text:'A'}},{storage:null})
  const shot=a.snapshot()
  assert.throws(()=>{shot.value.nested.text='B'})
  assert.equal(b.isCurrent(shot),false)
  assert.equal(a.isCurrent({...shot}),false)
  let n=0
  a.update({nested:{text:'A'}})
  assert.equal(a.applyIfCurrent(shot,()=>n++),true)
  a.update({nested:{text:'B'}});a.undo()
  assert.equal(a.applyIfCurrent(shot,()=>n++),false)
  assert.equal(n,1)
})
test('malformed inputs and invalid drafts cannot poison current state or replace stored data',()=>{
  const disk=memory(), s=create('a',defaults,{storage:disk,valid:v=>v.open<=1})
  const loop={};loop.loop=loop
  for(const bad of [{yaw:Infinity},{note:undefined},{oops:3},{open:'1'},{open:2},{yaw:new Date()},{note:loop}]){
    assert.throws(()=>s.update(bad))
  }
  assert.equal(s.canUndo(),false)
  s.update({note:'OK'})
  const [key]=disk.values.keys()
  for(const broken of ['{','null',JSON.stringify({version:1,before:[],after:[{}],current:defaults})]){
    disk.setItem(key,broken)
    const t=create('a',defaults,{storage:disk})
    assert.equal(t.status().saved,false)
    assert.equal(t.update({note:'memory'}).note,'memory')
    assert.equal(disk.getItem(key),broken)
  }
})
test('quota retry, conflict and path isolation in browser-style global',()=>{
  const storage=memory(), original=storage.setItem
  const first=create('a',defaults,{storage}), second=create('a',defaults,{storage})
  storage.setItem=()=>{throw Error('quota')}
  first.update({note:'kept'})
  assert.match(first.status().error,/quota/)
  storage.setItem=original
  assert.equal(first.retrySave(),true)
  second.update({note:'competing'})
  assert.match(second.status().error,/another editor/)
  assert.equal(create('a',defaults,{storage}).get().note,'kept')
  const vm=require('node:vm'),ctx=vm.createContext({localStorage:storage,location:{pathname:'/one'}})
  vm.runInContext(require('node:fs').readFileSync(require.resolve('../kit/session.js'),'utf8'),ctx)
  const read=()=>vm.runInContext("OmegaSession.create('x',{note:''})",ctx)
  vm.runInContext("OmegaSession.create('x',{note:''}).update({note:'one'})",ctx)
  ctx.location.pathname='/two';assert.equal(read().get().note,'')
  ctx.location.pathname='/one';assert.equal(read().get().note,'one')
})
test('isolated briefs omit other objectives, candidate details and lead choices',()=>{
  const plan={task:'带走样品',common:['同一灯具'],goals:[{id:'a',aim:'动作',test:'反向'},{id:'b',aim:'秘密',test:'秘密'}],lead:'秘密'}
  assert.equal(JSON.stringify(brief(plan,'a')).includes('秘密'),false)
  assert.throws(()=>brief(plan,'c'))
})
function fixture(){
  return {drafts:['A','B'],original:'A',lead:{pick:'A',reason:'物体辨识度'},
    issues:[{id:'i',draft:'A',step:'换稿',barrier:'旧图覆盖新稿',retest:'快速切换再导出'}],
    seats:['B','B','A'].map((pick,i)=>({id:'s'+i,pick,independent:true,reason:'偏好'+i,
      reports:i<2?[{id:'i',result:'observed',evidence:'回放'+i}]:[]}))}
}
test('preference reversal is visible, lead retains authority, fragile support flagged',()=>{
  const data=fixture(), result=review(data)
  assert.equal(result.selection.majority,'B')
  assert.equal(result.selection.stableMajority,false)
  assert.equal(result.selection.leaveOneOut[0].majority,null)
  assert.equal(result.lead.pick,'A')
  assert.deepEqual(result.preserve,['A','B'])
  assert.equal(result.obstacles[0].action,'test-copy')
  assert.deepEqual(result.obstacles[0].losesConfirmationWithout,['s0','s1'])
  data.lead.pick='B'
  assert.equal(review(data).obstacles[0].action,'archive')
})
test('no automatic intervention from style votes, duplicated evidence or disagreement',()=>{
  const d=fixture(), action=()=>review(d).obstacles[0].action
  d.seats[2].pick='B'
  assert.equal(review(d).selection.stableMajority,true)
  d.seats[2].reports=[{id:'i',result:'clear',evidence:'未复现'}]
  assert.equal(action(),'reconcile')
  d.seats[2].reports=[]
  d.seats[1].reports=d.seats[0].reports
  assert.equal(action(),'inspect')
  d.seats=[]
  assert.equal(action(),'inspect')
  assert.equal(review(d).selection.majority,null)
})
test('reject ambiguous seat identity, undeclared independence, unknown issue or duplicate reports',()=>{
  for(const corrupt of [
    s=>{s[1].id=s[0].id},s=>{s[1].independent=false},
    s=>{s[1].reports[0].id='missing'},s=>{s[0].reports.push(...s[0].reports)}
  ]){const d=fixture();corrupt(d.seats);assert.throws(()=>review(d))}
})
test('seeded 2,000-step replay agrees with a linear timeline across reloads and branches',()=>{
  const storage=memory(), start=()=>create('test',{n:0},{storage,limit:8})
  let s=start(), history=[0], at=0, seed=781
  function random(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n}
  for(let i=0;i<2000;i++){
    const op=random(6)
    if(op===0){s.undo();at=Math.max(0,at-1)}
    else if(op===1){s.redo();at=Math.min(history.length-1,at+1)}
    else if(op===2)s=start()
    else{
      const n=random(7)
      for(let k=random(8);k>0;k--)s.update({n:random(7)},{group:'gesture'})
      s.update({n},{group:'gesture'})
      s.endGroup()
      if(history[at]!==n){
        history=history.slice(0,at+1).concat(n).slice(-9)
        at=history.length-1
      }
    }
    assert.equal(s.get().n,history[at],'value at step '+i)
    assert.equal(s.canRedo(),at<history.length-1,'redo at step '+i)
    assert.equal(s.canUndo(),at>0,'undo at step '+i)
  }
})
