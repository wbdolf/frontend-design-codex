'use strict'
const assert=require('node:assert/strict')
const {create,mount}=require('../kit/director.js')
const pose=({x,v,a})=>[x,v,a]
for(const hz of [24,30,60,90,120,144]){
  const d=create()
  for(let i=0;i<150;i++){
    const before=d.advance(1/hz)
    const after=d.aim(i%2)
    assert.deepEqual(pose(after),pose(before))
    assert(after.x>=0&&after.x<=1)
  }
  const frozen=d.pause()
  assert.deepEqual(d.advance(80),frozen)
  d.resume()
  for(let i=0;i<3*hz;i++)d.advance(1/hz)
  const ref=create(1).sample()
  assert.deepEqual(d.sample(),ref)
  d.aim(0);d.advance(.2);d.aim(1)
  assert.deepEqual(d.settle(),ref)
  d.aim(0);d.reduce(true);d.aim(1)
  assert.deepEqual(d.reduce(false),ref)
}
const d=create()
d.aim(.9);d.advance(.12)
const held=d.hold(0)
assert.deepEqual(d.advance(20),held)
assert.deepEqual(d.hold(3),held)
assert.deepEqual(d.drag(3,1),held)
assert.deepEqual(d.release(3),held)
assert.throws(()=>d.drag(0,NaN))
assert.deepEqual(d.sample(),held)
assert.equal(d.drag(0,-1).x,0)
assert.equal(d.drag(0,.42).target,.9)
assert.equal(d.reduce(true).x,.42)
assert.equal(d.cancel(0).x,.9)
d.reduce(false);d.hold(1);d.drag(1,.4)
assert.equal(d.release(1,.8).x,.4)
d.advance(.1);d.hold(1)
assert(d.release(1).resting)
d.hold(2);d.drag(2,.1)
assert.deepEqual(d.aim(.85),d.release(2,.3))
assert.throws(()=>d.advance(-1))
assert.throws(()=>create(0,{max:0}))
// Exercise the browser adapter with an explicit event and frame harness.
const events=()=>Object.assign(new EventTarget(),{
  send(type,attrs){this.dispatchEvent(Object.assign(new Event(type),attrs))}
})
let next=0,capture=null,shown
const q=new Map(),media=events(),win=events(),doc=events(),surface=events()
Object.assign(win,{matchMedia:()=>media,requestAnimationFrame:f=>{q.set(++next,f);return next},
  cancelAnimationFrame:id=>q.delete(id)})
doc.defaultView=win
Object.assign(surface,{ownerDocument:doc,getBoundingClientRect:()=>({width:200}),
  setPointerCapture:id=>capture=id,hasPointerCapture:id=>id===capture,releasePointerCapture:()=>capture=null})
function tick(time){
  assert.equal(q.size,1)
  const [id,fn]=q.entries().next().value
  q.delete(id);fn(time)
}
const m=mount(create(),surface,s=>shown=s,{snap:s=>Math.round(s.x)})
m.aim(1);tick(0);tick(100)
const x=shown.x
assert(x>0&&x<.5)
doc.hidden=true;doc.send('visibilitychange')
assert.equal(q.size,0)
doc.hidden=false;doc.send('visibilitychange');tick(9000)
assert.equal(shown.x,x)
const pointer=(type,clientX=20)=>surface.send(type,{pointerId:0,button:0,clientX})
pointer('pointerdown')
assert.equal(q.size,0)
pointer('pointermove',70)
assert.equal(shown.x,x+.25)
pointer('lostpointercapture')
assert.equal(shown.target,1)
assert.equal(capture,null)
pointer('pointerdown');pointer('pointerup',120)
assert.equal(shown.target,1)
assert.equal(shown.x,x+.75)
pointer('pointerdown');m.aim(.25);pointer('pointerup',100)
assert.equal(shown.target,.25)
media.matches=true;media.send('change')
assert.equal(shown.x,.25)
assert.equal(q.size,0)
media.matches=false;media.send('change');m.aim(1)
m.close();m.close();pointer('pointerdown')
assert.equal(q.size,0);assert.equal(capture,null)
console.log('Director passed 900 C2 retargets, 6 rates, terminal equality, gesture ownership and simulated browser lifecycle')
