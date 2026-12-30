'use strict'
const assert = require('node:assert/strict')
const {open} = require('../kit/workbench.js')
const {verify} = require('../bin/recovery.cjs')
const bytes = value => Buffer.from(JSON.stringify(value))

async function run() {
  const id = 'proof-2'
  const expected = {
    first:{draft:{title:'初印',copies:3},value:['初印',6]},
    error:{draft:{title:'校样',copies:-1}},
    repair:{draft:{title:'校样',copies:4},value:['校样',8]}
  }
  const steps = []
  const trace = {id,expected,steps}
  const make = ({title,copies}) => {
    if (copies < 1) throw Error('份数应大于零')
    return [title,2*copies]
  }
  function create() {
    const disk = new Map()
    return open('proof',{title:'',copies:0},{storage:{
      getItem:k=>disk.get(k) ?? null, setItem:(k,v)=>disk.set(k,v)
    }})
  }
  let app = create()
  let doc = app.select(id)
  function observe(phase,error=null) {
    steps.push({phase,id,session:phase==='reopen'?'B':'A', ...doc.status(),
      draft:doc.get(), result:app.result(),error})
  }
  doc.update({title:'初印',copies:3})
  await app.compute(make)
  observe('first')
  let finish
  const late = app.compute(input => new Promise(resolve=>{finish=()=>resolve(make(input))}))
  doc.update({title:'校样',copies:-1})
  await assert.rejects(app.compute(make), error => {
    observe('error',error.message)
    return /份数/.test(error.message)
  })
  doc.update({copies:4})
  await app.compute(make)
  finish()
  assert.equal((await late).applied,false)
  observe('repair')
  const delivery = bytes({...app.result(),draft:doc.get()})
  app = create()
  const imported = JSON.parse(delivery.toString())
  doc = app.select(imported.id)
  assert.equal(doc.get().title,'')
  doc.update(imported.draft)
  await app.compute(make)
  observe('reopen')
  steps[3].imported = imported
  assert.equal(verify(bytes(trace),delivery).consistent,true)
  if (process.argv[2] === '--trace') return process.stdout.write(bytes(trace))
  if (process.argv[2] === '--delivery') return process.stdout.write(delivery)
  let rejected = 0
  function reject(mutate,pattern) {
    const sample = structuredClone(trace)
    const file = JSON.parse(delivery.toString())
    mutate(sample.steps,file,sample.expected)
    assert.throws(()=>verify(bytes(sample),bytes(file)),pattern)
    rejected++
  }
  reject(s=>s.pop(),/four steps/)
  reject(s=>s.reverse(),/expected phase/)
  reject(s=>s[1].result=s[0].result,/expected failure/)
  reject(s=>s[1].error=' ',/expected failure/)
  reject(s=>s[1].draft=s[0].draft,/draft lost/)
  reject(s=>s[2].result=s[0].result,/stale/)
  reject(s=>s[2].result.value=s[0].result.value,/unexpected result/)
  reject(s=>s[2].result.id='proof-1',/stale/)
  for (const empty of [null,'  \u200b',[],{},[{},'']]) {
    reject((s,f,e)=>s[2].result.value=e.repair.value=empty,/empty/)
  }
  reject(s=>s[2].revision=s[2].result.revision=s[1].revision,/revision mismatch/)
  reject((s,f)=>f.value=s[0].result.value,/delivery differs/)
  reject((s,f)=>f.hidden=s[0].draft,/delivery differs/)
  reject(s=>s[3].session=s[2].session,/fresh session/)
  reject(s=>delete s[3].imported,/matching imported/)
  reject(s=>s[3].draft=s[0].draft,/draft lost/)
  reject(s=>s[3].result.value=s[0].result.value,/unexpected result/)
  assert.throws(()=>verify(bytes(trace),delivery.subarray(0,10)),SyntaxError)
  console.log('recovery: one workbench round trip passed, '+rejected+' inconsistent records and one truncated file rejected')
}
run().catch(error=>{ console.error(error); process.exitCode=1 })
