'use strict'

// Compare two independently written, manually tagged concepts. Only stdin is read.
const axes = ['image', 'family', 'space', 'action', 'role', 'handoff']
const seed = '把最先想到的主形象写到草稿边上，追问它属于哪一类、来自哪种生活场景。暂时避开这个来源。找一处只有原件才有的差别，从受其影响的人手里倒推动作，画下差别刚出现的一刻。'
const test = '保留原题约束。用另一份材料重走，遮住题材名，再把比喻去掉。对照两次的辨认、记忆和实际交接，再决定是否改稿。'
const prompts = {
  source: '把自己添加的主形象连同它的上位家族暂时移开，保留题目指定的部分。沿一处真实的误读或损失追到它的现场，从那里重新取景。',
  chain: '先收起比喻和角色名。从接手者原本无法判断的一件事倒推一个可改变的上游条件。画出条件变化如何改写证据，让接手者实际试一次。',
  space: '换到后果最先出现的位置，只画受影响的两件东西。用它们的遮挡或间距解释变化，再检查第一步能否找到。',
  role: '让承担失误代价的人来讲。先写他能观察到什么、能纠正哪一步，再据此决定画面里谁行动。',
  action: '从动作结束前一刻往回推。找出另一个能改变判断的原因，做一遍改变、撤回和重试。',
  handoff: '把结果交给下一人，找他仍需猜测的一步。让动作留下他能据此继续工作的凭据。',
  inspect: '暂时抹去自己的专名，复述场景来源和因果链。检查换一套说法后是否仍落回最先想到的题材。'
}

function check(ok, message) {
  if (!ok) throw Error(message)
}
function fields(obj, names) {
  check(obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).every(k => names.includes(k)), 'unexpected fields or input type')
}
function terms(list, axis, mandatory = false) {
  check(Array.isArray(list) && list.length, 'expected nonempty terms for ' + axis)
  const clean = list.map(t => {
    check(typeof t === 'string' && /[\p{L}\p{N}]/u.test(t), 'invalid term for ' + axis)
    return t.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu, ' ')
  })
  if (axis === 'action' && !mandatory) {
    check(clean.length >= 2, 'action needs a cause and a consequence')
    return clean
  }
  return [...new Set(clean)].sort()
}
function same(a, b) {
  return a.length === b.length && a.every((t, i) => t === b[i])
}
function compare(pair) {
  fields(pair, ['drafts', 'required'])
  const { drafts, required = {} } = pair
  fields(required, axes)
  check(Array.isArray(drafts) && drafts.length === 2, 'expected two drafts')
  for (const draft of drafts) {
    fields(draft, ['id', ...axes])
    check(typeof draft.id === 'string' && /^[a-zA-Z0-9_-]{1,32}$/.test(draft.id), 'invalid anonymous id')
  }
  const ids = drafts.map(d => d.id)
  check(ids[0] !== ids[1], 'duplicate id')
  const evidence = {}
  for (const axis of axes) {
    const [a, b] = drafts.map(d => terms(d[axis], axis))
    const fixed = Object.hasOwn(required, axis) ? terms(required[axis], axis, true) : []
    check(fixed.every(t => a.includes(t) && b.includes(t)), 'recheck required terms for ' + axis)
    const matched = [...new Set(a.filter(t => b.includes(t) && !fixed.includes(t)))].sort()
    let relation = 'none'
    if (matched.length) {
      if (same(a, b)) relation = 'same'
      else if (axis === 'action' && same([...a].sort(), [...b].sort())) relation = 'reordered'
      else relation = 'partial'
    } else if ([...a, ...b].every(t => fixed.includes(t))) relation = 'fixed'
    evidence[axis] = { matched, fixed, relation }
  }
  const hit = k => evidence[k].matched.length > 0
  const review = []
  if (hit('image') || hit('family')) review.push('source')
  if (evidence.action.relation === 'same' && evidence.handoff.relation === 'same') review.push('chain')
  if (hit('space')) review.push('space')
  if (hit('role')) review.push('role')
  if (!review.includes('chain')) {
    if (hit('action')) review.push('action')
    if (hit('handoff')) review.push('handoff')
  }
  return { ids, evidence, review, limit: '只比较人工标注的词与次序。未命中仍须检查同义词、上位来源与真实画面。不能据此评定原创或选稿。' }
}

// Only prewritten directions leave this branch, never labels, ids, counts or raw JSON.
function brief(pair, id) {
  const { ids, review } = compare(pair)
  check(ids.includes(id), 'unknown recipient')
  const directions = review.length ? review.slice(0, 2) : ['inspect']
  return [...directions.map(k => prompts[k]), test].join('\n')
}

module.exports = { compare, brief, seed }
if (require.main === module) {
  try {
    const args = process.argv.slice(2)
    if (args.length === 1 && args[0] === '--seed') console.log(seed)
    else {
      check(!process.stdin.isTTY && (!args.length || (args.length === 2 && args[0] === '--brief')),
        'node bin/worlds.cjs --seed | [--brief ID] < pair.json')
      const data = JSON.parse(require('node:fs').readFileSync(0, 'utf8'))
      console.log(args.length ? brief(data, args[1]) : JSON.stringify(compare(data), null, 2))
    }
  } catch (err) {
    console.error(err instanceof SyntaxError ? 'invalid JSON' : err.message)
    process.exitCode = 1
  }
}
