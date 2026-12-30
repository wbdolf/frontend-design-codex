'use strict'
// Compare normalized, independent observations. No DOM or language assumptions.
const {isDeepStrictEqual: same} = require('node:util')
const id = x => Number.isSafeInteger(x) || (typeof x === 'string' && !!x.trim())
function snapshot({version,latest,shownVersion,saved,shown,draft,restored,claims={}}) {
  const data = [], copy = [], missing = []
  const fields = obj => obj && Object.getPrototypeOf(obj) === Object.prototype &&
    id(obj.owner) && Object.keys(obj).length > 1 &&
    Object.values(obj).every(v => v === null || ['string','boolean'].includes(typeof v) || Number.isFinite(v))
  if (!id(version) || !id(latest) || !fields(saved) || !fields(draft) ||
      saved.owner !== draft.owner || !same(Object.keys(saved).sort(),Object.keys(draft).sort()))
    throw Error('Expected same-owner version IDs and complete comparable saved/draft fields')
  if (!id(shownVersion)) missing.push('shownVersion')
  else if (shownVersion !== version) data.push('version')
  for (const [key,actual,want] of [['shown',shown,saved],['restored',restored,draft]]) {
    if (!fields(actual)) missing.push(key)
    else if (!same(actual,want)) data.push(key)
  }
  const expected = {latest:version === latest, matchesDraft:same(saved,draft)}
  if (!claims || Array.isArray(claims) || typeof claims !== 'object' ||
      Object.keys(claims).some(k => !Object.hasOwn(expected,k))) throw Error('Unknown claim')
  for (const [key,value] of Object.entries(expected)) {
    const labels = claims[key]
    if (labels === undefined) {missing.push(key);continue}
    if (!Array.isArray(labels) || Array.from(labels).some(v => typeof v !== 'boolean'))
      throw Error('Provide boolean claims for one visible result')
    if (!labels.length) missing.push(key)
    else if (labels.some(v => v !== value))
      copy.push({key,reason:new Set(labels).size > 1 ? 'conflict' : 'mismatch'})
  }
  return {expected,data,copy,missing,ok:!data.length && !copy.length && !missing.length}
}
module.exports = {snapshot}
