#!/usr/bin/env node
'use strict'
const fs = require('node:fs')
const {isDeepStrictEqual: same} = require('node:util')
const {TextDecoder} = require('node:util')

const record = x => x !== null && typeof x === 'object' && !Array.isArray(x)
const text = x => typeof x === 'string' && x.replace(/[\s\u200B-\u200F\u2060]/gu, '').length > 0
const useful = x => text(x) || Number.isFinite(x) || typeof x === 'boolean' ||
  (x !== null && typeof x === 'object' && Object.values(x).some(useful))
const revision = x => Number.isSafeInteger(x) && x >= 0
function check(ok, message) {
  if (!ok) throw Error(message)
}
function parse(bytes) {
  return JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes), (key, x) => {
    check(typeof x !== 'number' || Number.isFinite(x), 'non-finite number')
    return x
  })
}

// Both inputs are independently read JSON bytes. No execution of recorded steps.
function verify(traceBytes, fileBytes) {
  const trace = parse(traceBytes)
  const file = parse(fileBytes)
  check(record(trace) && text(trace.id) && record(trace.expected), 'missing handoff identity or expectations')
  const {id, expected, steps} = trace
  check(Array.isArray(steps) && steps.length === 4, 'need exactly four steps')
  const [first, failed, fixed, reopened] = steps
  for (const [i, phase] of ['first','error','repair','reopen'].entries()) {
    const row = steps[i]
    check(record(row) && row.phase === phase, 'expected phase ' + phase)
    check(row.id === id && text(row.session) && revision(row.revision), phase + ': unknown document/session/revision')
    const wanted = expected[phase === 'reopen' ? 'repair' : phase]
    check(record(wanted) && record(row.draft) && useful(row.draft) && same(row.draft,wanted.draft), phase + ': draft lost or changed')
    if (phase === 'error') {
      check(text(row.error) && row.result === null, 'error: expected failure with no current result')
      continue
    }
    const result = row.result
    check(row.error === null && record(result) && result.id === id && result.revision === row.revision, phase + ': stale or unbound result')
    check(useful(result.value) && same(result.value,wanted.value), phase + ': empty or unexpected result')
  }
  check(first.session === failed.session && failed.session === fixed.session, 'unexpected session switch')
  check(failed.revision > first.revision && !same(first.draft,failed.draft), 'failure did not exercise a new draft')
  check(fixed.revision > failed.revision || (fixed.revision === failed.revision && same(fixed.draft,failed.draft)), 'repair revision mismatch')
  check(!same(first.draft,fixed.draft) && !same(first.result.value,fixed.result.value), 'repair needs a distinguishable second case')
  check(same(file, {id,revision:fixed.revision,draft:fixed.draft,value:fixed.result.value}), 'delivery differs from the repaired snapshot')
  check(reopened.session !== fixed.session && same(reopened.imported,file), 'reopen requires a fresh session and matching imported data')
  return {consistent:true, phases:steps.map(s=>s.phase), scope:'recorded observations and JSON delivery only'}
}
module.exports = {verify}
if (require.main === module) {
  try {
    const args = process.argv.slice(2)
    check(args.length === 2, 'usage: node bin/recovery.cjs trace.json delivery.json')
    console.log(JSON.stringify(verify(fs.readFileSync(args[0]),fs.readFileSync(args[1]))))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
