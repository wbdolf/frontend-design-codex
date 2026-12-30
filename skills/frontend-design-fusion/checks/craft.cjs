const a=require('node:assert/strict'),{track}=require('../kit/settle.js'),seams=require('../bin/seams.cjs')
const run=hz=>{const t=track({x:0});t.aim({x:1});for(let i=0;i<hz/2;i++)t.step(1/hz);return t.sample()}
a.ok(Math.abs(run(30).value.x-run(120).value.x)<1e-10)
let t=track({x:0});t.aim({x:1})
let p=t.step(.12);a.deepEqual(t.aim({x:0}),p)
a.ok(t.step(.001).value.x>p.value.x)
p=t.hold(true);a.deepEqual(t.step(360),p);t.hold(false)
a.equal(t.step(2).value.x,0)
t.take({x:.3},{x:1});a.equal(t.aim({x:.8}).velocity.x,1)
a.equal(t.reduce(true).value.x,.8);a.equal(t.aim({x:0}).value.x,0)
a.throws(()=>t.step(-1));a.throws(()=>t.aim({y:1}))
const rows=[[1,'moving',0],[4,'rest',20],[6,'rest',21]]
a.equal(seams(rows).edges[0].delta[0],20)
a.equal(seams(rows).peaks[0].index,1)
a.throws(()=>seams(rows.reverse()))
const study=require('../kit/field.js').study
const cases=[{name:'A',format:'B5',stock:'light',spine:6},{name:'B',format:'B5',stock:'heavy',spine:9}]
a.equal(study({rows:cases,show:['format'],act:['stock'],result:['spine']}).pairs.same.length,1)
a.equal(study({rows:cases,show:['format','spine'],act:['stock'],result:['spine']}).pairs.same.length,0)
console.log('OK timing, reversal, pause, release, reduce, seams and hidden difference')
