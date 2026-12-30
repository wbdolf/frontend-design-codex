const test=require('node:test'),A=require('node:assert/strict'),Caption=require('../kit/caption.js')
const Cue=require('../kit/cue.js')
const p=(x,t=1,resting=false)=>({x:[x],target:[t],resting})
test('discrete labels are never fractional, repeated action can reverse',()=>{
 const c=Caption(['合盖','挑盖'])
 const x=[.1,.46,.51,.48,.54,.58,.48,.53,.47,.45,.42,.5,.6]
 A.deepEqual(x.map(t=>c.visit(p(t)).index),[0,0,0,0,0,1,1,1,1,1,0,0,1])
 const r=c.visit(p(.7,0));A.equal(r.passing,'挑盖');A.equal(r.chosen,'合盖');A(!r.arrived)
})
test('cross many, clamp overshoot, skip to rest, labels are copied',()=>{
 const l=['A','B','C','D'],c=Caption(l)
 l[0]='changed'
 A.equal(c.visit(p(3.5,3)).passing,'D')
 A.equal(c.visit(p(-.6,0)).passing,'A')
 A.equal(c.reset(2),'C')
 A.equal(c.visit(p(0,0,true)).passing,'A')
 A.equal(c.label(3),'D')
})
test('invalid input cannot silently change the last caption',()=>{
 for(const x of [[],[''],[' ',1],[null],Array(1)])A.throws(()=>Caption(x))
 for(const margin of [NaN,-.1,.5,undefined])if(margin!==undefined)A.throws(()=>Caption(['x'],{margin}))
 const c=Caption(['one','two'])
 for(const x of [p(.8,2),p(.9,.7),p(NaN),p(.6,1,true)])A.throws(()=>c.visit(x))
 A.equal(c.visit(p(.52)).passing,'one')
 A.throws(()=>c.visit(p(.2),-1))
 A.throws(()=>c.label(1.5))
})
test('reuse a real interruptible controller with non-discrete drawing samples',()=>{
 const voice=Caption(['碗','盖','筷']),mood=Caption(['捧饭','留碗'])
 let count=0,desired=[0,0],changed=0
 const clock=new Cue([0,0],r=>{
  const a=voice.visit(r),b=mood.visit(r,1)
  count++
  A.equal(a.chosen,voice.label(desired[0]));A.equal(b.chosen,mood.label(desired[1]))
  if(a.changed||b.changed)changed++
  if(r.resting){A.equal(a.passing,a.chosen);A.equal(b.passing,b.chosen)}
 },{manual:true})
 for(const [i,b,dt] of [[2,1,140],[0,0,34],[2,1,36],[1,0,65],[0,1,48],[1,1,900]]){
  desired=[i,b];const prev=clock.sample();clock.to(desired)
  const after=clock.sample()
  for(let k of ['v','a','x'])A.deepEqual(after[k],prev[k])
  for(let t=0;t<dt;t+=17)clock.advance(Math.min(17,dt-t))
 }
 A(clock.sample().resting);A(changed>=1);A(count>60);clock.close()
})
test('pause preserves current label; reduced motion immediately announces selection',()=>{
 const c=Caption(['早','晚'])
 let frame
 const clock=new Cue([0],r=>frame=c.visit(r),{manual:true})
 clock.to([1]);clock.advance(7);clock.pause()
 A.equal(frame.passing,'早');A.equal(frame.chosen,'晚')
 clock.advance(3000);A.equal(frame.passing,'早')
 clock.resume();clock.reduce(true)
 A(frame.arrived);A.equal(frame.passing,'晚')
 clock.to([0]);A.equal(frame.passing,'早');A(frame.arrived)
 clock.close()
})
