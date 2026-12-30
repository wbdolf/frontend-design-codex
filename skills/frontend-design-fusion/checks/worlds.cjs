'use strict'
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const script = require.resolve('../bin/worlds.cjs')
const { compare, brief, seed } = require(script)

// Invented regression cases. The Ω9 stage convergence motivates the first one.
const whale = { id:'A', image:['鲸'], family:['海兽','海洋'], space:['纵深水层'],
  action:['收窄光束','减少入光者'], role:['领游者'], handoff:['灯光师复排灯位'] }
const port = { id:'B', image:['海港'], family:['海洋','港口'], space:['横向泊位'],
  action:['调整泊位','暴露遮挡'], role:['引航员'], handoff:['场务排除遮挡'] }
const pair = (b = port, required = {}) => ({ drafts:[whale, b], required })
const source = compare(pair())
assert.deepEqual(source.review, ['source'])
assert.deepEqual(source.evidence.family, {matched:['海洋'],fixed:[],relation:'partial'})
assert.equal(source.evidence.image.relation, 'none')
assert.equal(compare(pair({...port, image:['鲸']})).evidence.image.relation, 'same')

// A different source in the same stage brief. A new costume alone changes nothing downstream.
const shadow = { ...port, image:['演员投影的缺口'], family:['影像','人体轮廓'] }
assert.deepEqual(compare(pair(shadow)).review, [])
const reskin = { ...shadow, action:whale.action, handoff:whale.handoff }
assert.deepEqual(compare(pair(reskin)).review, ['chain'])
assert.match(brief(pair(reskin), 'B'), /上游条件/)
const reversed = compare(pair({...reskin,action:[...whale.action].reverse()}))
assert.equal(reversed.evidence.action.relation, 'reordered')
assert.deepEqual(reversed.review, ['action','handoff'])
assert.deepEqual(compare(pair({...shadow,space:whale.space,role:whale.role})).review, ['space','role'])

// Exclude constraints by field. Identical compulsory work is no evidence of convergence.
const fixed = {image:['齿轮'],family:['传动机械'],space:['双轮近景'],action:['调整齿数'],handoff:['技师复装']}
const a = { ...fixed, id:'T1', role:['校准者'], action:['调整齿数','对照转速'], handoff:['技师复装','记录转速偏差'] }
const b = { ...fixed, id:'T2', role:['检修员'], action:['调整齿数','查出干涉'], handoff:['技师复装','标记干涉位置'] }
const gears = compare({drafts:[a,b],required:fixed})
assert.deepEqual(gears.review, [])
assert.equal(gears.evidence.space.relation, 'fixed')
assert.deepEqual(gears.evidence.action, {matched:[],fixed:['调整齿数'],relation:'none'})
const {id, ...required} = whale
const copy = { ...whale, id:'C' }
assert.deepEqual(compare(pair(copy, required)).review, [])
assert.deepEqual(compare(pair(copy, {...required, family:['海兽']})).review, ['source'])
assert.deepEqual(compare(pair(copy, {action:whale.action})).review, ['source','space','role','handoff'])

// Exact normalization, no guessed synonyms, substrings, counts or implicit ordering of sets.
assert.deepEqual(compare(pair({...port,family:['大海','海洋馆']})).review, [])
assert.deepEqual(compare(pair({...port,family:['海洋','海兽','海洋']})).evidence.family,
  {matched:['海兽','海洋'],fixed:[],relation:'same'})
assert.deepEqual(compare({drafts:[{...whale,image:['  ＣＵＥ   Light ']},{...port,image:['cue light']}]}).evidence.image.matched,['cue light'])
assert.equal(compare(pair({...reskin,action:['收窄光束','收窄光束','减少入光者']})).evidence.action.relation, 'partial')
// Swapping submission order must not change the evidence or its recommended checks.
for (const sample of [pair(), pair(shadow), pair(reskin), {drafts:[a,b],required:fixed}]) {
  const swapped = {...sample, drafts:[...sample.drafts].reverse()}
  assert.deepEqual(compare(swapped).evidence,compare(sample).evidence)
  assert.deepEqual(compare(swapped).review,compare(sample).review)
}
const unchanged = pair()
const original = JSON.stringify(unchanged)
compare(unchanged)
assert.equal(JSON.stringify(unchanged), original)

// The direction is independent of the hidden draft's wording and never prints its values.
const hidden = pair({...port, id:'PRIVATE', image:['SECRET'], family:['海洋','SECRET']})
assert.equal(brief(hidden,'A'), brief(pair(),'A'))
assert.doesNotMatch(brief(hidden,'A'), /PRIVATE|SECRET|海洋|海港|鲸|引航员/)
assert.throws(() => brief(pair(), 'C'))
for (const invalid of [null, [], {drafts:[whale]}, {drafts:[whale,port,copy]}, pair(whale),
  pair({...port,id:'a b'}), pair({...port,role:[' ']}), pair({...port,space:[null]}),
  pair({...port,action:['只点一下']}), pair({...port,author:'name'}), pair({...port,image:[]}),
  pair({...port,family:'海洋'}), pair(port,{image:['海港']}), pair(port,{typo:['海洋']})]) {
  assert.throws(() => compare(invalid))
}

const run = (args,input='') => spawnSync(process.execPath, [script,...args], {encoding:'utf8',input})
assert.deepEqual(JSON.parse(run([],original).stdout), source)
assert.equal(run(['--seed']).stdout.trim(), seed)
const isolated = run(['--brief','A'],JSON.stringify(hidden))
assert.equal(isolated.status,0)
assert.equal(isolated.stdout.trim(),brief(hidden,'A'))
assert.equal(isolated.stderr,'')
for (const [args,input] of [[['--brief','C'],original],[['--brief'],''],[['--brief','A'],'{"PRIVATE":SECRET}'],[[],JSON.stringify({PRIVATE:1})]]) {
  const failed=run(args,input)
  assert.equal(failed.status,1)
  assert.equal(failed.stdout,'')
  assert.doesNotMatch(failed.stderr,/PRIVATE|SECRET/)
}
console.log('worlds: source, branching, reskin, constraints, ordering, validation and isolated CLI passed')
