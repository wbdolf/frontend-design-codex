'use strict'

// Read only the supplied observations. No files, network, or model calls.
const { isDeepStrictEqual: equal } = require('node:util')
const lenses = Object.freeze({
  relation: '关系｜找两个单看都成立、放在一起才会改变判断的对象。交换它们的关联，用户会改哪个决定？若决定不变，放弃这条线索。',
  time: '时间｜找一个前后次序会影响判断的时刻。提前、推迟或撤回一步，用户此刻需要保留什么？若结果无关次序，放弃这条线索。',
  material: '材料｜找原件中一处用通用占位物就会丢失的差异。替换它，再恢复，哪一步操作或哪项成果因此改变？若无影响，放弃这条线索。'
})
const verbs = 'read inspect search filter sort compare choose connect arrange edit measure simulate verify create annotate commit retrieve share'.split(' ')
const outcomes = 'understanding judgment selection order mapping measurement prediction revision artifact record transaction'.split(' ')
const roles = ['focus', 'support', 'control']
function check(ok, message) {
  if (!ok) throw new Error(message)
}
function lens(name) {
  check(Object.hasOwn(lenses, name), 'lens: relation | time | material')
  return lenses[name]
}
function normalize(item) {
  const { id, actions, results, frame, evidence } = item
  check(typeof id === 'string' && id.trim(), 'missing id')
  check(typeof evidence === 'string' && evidence.trim(), id + ': missing evidence')
  check(Array.isArray(actions) && actions.length && actions.every(v => verbs.includes(v)), id + ': invalid actions')
  check(Array.isArray(results) && results.length && results.every(v => outcomes.includes(v)), id + ': invalid results')
  check(frame && Object.hasOwn(frame, 'focus') && Object.keys(frame).every(k => roles.includes(k)), id + ': invalid roles')
  for (const box of Object.values(frame)) {
    check(Array.isArray(box) && box.length === 4 && box.every(Number.isFinite), id + ': invalid box')
    const [x,y,w,h] = box
    check(x >= 0 && y >= 0 && w > 0 && h > 0 && x+w <= 100 && y+h <= 100, id + ': box outside viewport')
  }
  return { id:id.trim(), actions:actions.filter((v,i) => v !== actions[i-1]), results:[...new Set(results)].sort(), frame }
}
function compare(a,b) {
  const changes = []
  for (const role of roles) {
    const x = a.frame[role], y = b.frame[role]
    if (!x || !y) {
      if (x !== y) changes.push(role + '.presence')
      continue
    }
    for (const i of [0,1]) {
      const center = box => box[i] + box[i+2]/2
      if (Math.abs(center(x)-center(y)) >= 15) changes.push(role + (i ? '.y' : '.x'))
      if (Math.abs(x[i+2]-y[i+2]) >= 20) changes.push(role + (i ? '.height' : '.width'))
    }
  }
  const action = !equal(a.actions,b.actions), result = !equal(a.results,b.results)
  const kind = action && result ? 'both' : action ? 'action-only' : result ? 'result-only' : changes.length ? 'layout-only' : 'repeat-risk'
  return { pair:[a.id,b.id], kind, action, result, changes }
}
function diagnose(items) {
  check(Array.isArray(items) && items.length >= 2, 'need at least two observations')
  const records = items.map(normalize)
  check(new Set(records.map(r => r.id)).size === records.length, 'duplicate id')
  const pairs = []
  records.forEach((b,i) => {
    for (let j=0; j<i; j++) pairs.push(compare(records[j],b))
  })
  return pairs
}
module.exports = { lens, diagnose }
if (require.main === module) {
  try {
    const args = process.argv.slice(2)
    if (args.length === 2 && args[0] === '--lens') console.log(lens(args[1]))
    else if (!args.length && !process.stdin.isTTY) console.log(JSON.stringify(diagnose(JSON.parse(require('node:fs').readFileSync(0,'utf8'))),null,2))
    else throw Error('node bin/invent.cjs --lens relation|time|material OR node bin/invent.cjs < observations.json')
  } catch (e) {
    console.error(e.message)
    process.exitCode = 1
  }
}
