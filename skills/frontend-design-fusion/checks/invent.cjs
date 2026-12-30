'use strict'
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const script = require.resolve('../bin/invent.cjs')
const { lens, diagnose } = require(script)
const a = { id:'A', actions:['inspect','choose'], results:['selection','judgment'], frame:{focus:[0,0,60,70],control:[10,80,20,10]}, evidence:'sample-a' }
const b = { ...a, id:'B', evidence:'sample-b', theme:'other', gesture:'swipe', actions:['inspect','inspect','choose'], results:['judgment','selection','selection'], frame:{control:[10,80,20,10],focus:[14,0,60,70]} }
const c = { ...b, id:'C', frame:{focus:[15,0,60,70], control:[10,80,40,10]} }
const d = { ...a, id:'D', actions:['choose','inspect'] }
const e = { ...a, id:'E', results:['record'] }
const pairs = diagnose([a,b,c,d,e])
assert.equal(pairs.length,10)
assert.deepEqual(pairs.filter(p=>p.pair[0]==='A').map(p=>p.kind),['repeat-risk','layout-only','action-only','result-only'])
assert.deepEqual(pairs[1].changes,['focus.x','control.width'])
assert.equal(pairs.at(-1).kind,'both')
assert.deepEqual(diagnose([a,{...b,frame:{focus:[0,0,60,70]}}])[0].changes,['control.presence'])
for (const invalid of [{id:' A '},{results:[]},{actions:['swipe']},{evidence:' '},{frame:{focus:[1,0,100,50]}},{frame:{focus:[0,0,NaN,30]}},{frame:{title:[0,0,20,30]}}]) {
  assert.throws(()=>diagnose([a,{...b,...invalid}]))
}
assert.throws(()=>diagnose([a]))
const cli = (args,input='') => spawnSync(process.execPath,[script,...args],{encoding:'utf8',input})
for (const name of ['relation','time','material']) assert.equal(cli(['--lens',name]).stdout.trim(),lens(name))
assert.equal(cli(['--lens','constructor']).status,1)
assert.equal(cli([],'{}').status,1)
assert.deepEqual(JSON.parse(cli([],JSON.stringify([a,b])).stdout),[pairs[0]])
console.log('invent: pairwise observations, validation and CLI passed')
