'use strict'
const assert = require('node:assert/strict')
const OmegaCue = require('../kit/cue.js')
const pose = ({x,v,a}) => [x,v,a]
const diff = (a,b,tol=1e-8) => assert(Math.abs(a-b) < tol, a+' versus '+b)
const rates = [8,12,15,20,24,30,50,60,90,120,144]
let reversals = 0
for (const hz of rates) {
  const c = new OmegaCue([0,0,2], undefined, {scale:[150,25,80]})
  for (let i=0; i<320; i++) {
    const old = c.sample(), u = i%7===0 ? .25 : i%2, goal = [2*u,u,2-2*u]
    const after = c.to(goal)
    assert.deepEqual(pose(after),pose(old))
    assert.equal(after.id,old.id+1)
    assert.deepEqual(c.to([7,7,7],old.id),after)
    assert.deepEqual(c.settle(old.id),after)
    for (let j=0; j<=i%8; j++) {
      const {x,v,a} = c.advance(1000/hz)
      assert(x[0]>=-1e-12 && x[0]<=2+1e-12)
      for (const vec of [x,v,a]) diff(vec[0],2*vec[1])
      diff(x[0]+x[2],2)
    }
    reversals++
  }
  c.to([1.3,-2,4])
  const frozen = c.pause()
  assert.deepEqual(c.advance(900000),frozen)
  c.resume()
  for (let i=0; i<hz; i++) c.advance(1000/hz)
  assert.deepEqual(pose(c.sample()),[[1.3,-2,4],[0,0,0],[0,0,0]])
  assert(c.sample().resting)
}
// Same physical time in one step or 340 short ones, including in-flight rate change.
function trace(parts) {
  const c = new OmegaCue([0,0])
  for (const [i,b,ms] of [[2,1,106],[0,.8,94],[1,-3,140]]) {
    c.to([i,b])
    for (let n=0; n<parts; n++) c.advance(ms/parts)
  }
  return pose(c.sample()).flat()
}
const fine = trace(340)
trace(1).forEach((value,i)=>diff(value,fine[i]))
function arrival(d) {
  const c = new OmegaCue([0],undefined,{scale:1})
  c.to([d])
  for(let ms=1; ms<=1000; ms++) if(c.advance(1).x[0]>=.9*d)return ms
  assert.fail('unfinished')
}
const ms = [10,100,300,900].map(arrival)
assert(ms.every((v,i)=>!i || v>ms[i-1]))
const c = new OmegaCue([0,0])
const t = [2,1], result = c.to(t)
result.x[0] = 5; t[0]=result.target[0]=999
assert.deepEqual(c.sample().x,[0,0])
assert.deepEqual(c.sample().target,[2,1])
c.advance(110)
assert(c.to([0,0]).v[0]>0)
assert(c.advance(84).v[0]<0)
assert(c.reduce(true).resting)
assert.deepEqual(c.to([1,2]).x,[1,2])
c.reduce(false)
c.to([3,4])
assert.deepEqual(c.advance(1e7).x,[3,4])
for (const a of [[], [1], [NaN,2], [2,Infinity], Array(2),null]) assert.throws(()=>c.to(a))
for (const dt of [NaN,-1,Infinity]) assert.throws(()=>c.advance(dt))
for (const scale of [0,NaN,Infinity,[1],[1,-1]]) assert.throws(()=>new OmegaCue([0,0],undefined,{scale}))
c.close(); c.close()
assert.deepEqual(c.to([1,1]).x,[3,4])
// Explicit fake RAF/visibility events, including a stale callback after resume.
const vm = require('node:vm'), fs = require('node:fs')
const doc = new EventTarget(), media = new EventTarget()
let next=0, q=new Map(), paints=0
const host = {document:doc, matchMedia:()=>media,
  requestAnimationFrame(fn){ q.set(++next,fn); return next },
  cancelAnimationFrame(i){ q.delete(i) }}
vm.runInNewContext(fs.readFileSync(require.resolve('../kit/cue.js'),'utf8'),host)
function tick(t) {
  assert.equal(q.size,1)
  const [key,fn] = q.entries().next().value
  q.delete(key); fn(t)
}
const ui = new host.OmegaCue([0],()=>paints++)
ui.to([2]);tick(0);tick(50)
const before = ui.sample(), late = q.get(next)
doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'))
assert.equal(q.size,0)
doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'))
late(6000);tick(6050)
assert.deepEqual(ui.sample(),before)
tick(10050)
assert(ui.sample().x[0]>before.x[0] && ui.sample().x[0]<1)
media.matches=true;media.dispatchEvent(new Event('change'))
assert.equal(ui.sample().x[0],2)
assert.equal(q.size,0)
media.matches=false;media.dispatchEvent(new Event('change'))
ui.to([0]);ui.close()
const atClose = paints
media.matches=true;media.dispatchEvent(new Event('change'))
doc.dispatchEvent(new Event('visibilitychange'))
assert.equal(paints,atClose);assert.equal(q.size,0)
console.log({rates,reversals,arrival90ms:ms,manualPartition:'pass',simulatedBrowser:'pass'})
