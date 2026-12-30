'use strict'
// One ordered contact. Values use a single linear domain and the same unit.
// Pure analysis only. Keep raw events, pixels and history in the caller.
function contact({samples, expectedDown, settled, target, tolerance = 0, jitter = 0}) {
  const finite = Number.isFinite
  if (![tolerance,jitter].every(n => finite(n) && n >= 0) ||
      [expectedDown,settled,target].some(n => n !== undefined && !finite(n)))
    throw Error('Use finite values. Omit unmeasured options.')
  if (!Array.isArray(samples) || samples.length < 2) throw Error('Incomplete contact')
  const last = samples.length - 1
  let timed
  for (let i = 0; i <= last; i++) {
    const s = samples[i]
    if (!Array.isArray(s) || ![2,3].includes(s.length) || !finite(s[1]) ||
        !(i === 0 ? s[0] === 'down' : i === last ? ['up','cancel'].includes(s[0]) : s[0] === 'move'))
      throw Error('Expected [phase,value,optionalMs] in down, move*, up or cancel order')
    if (i === 0) timed = s.length === 3
    if (timed !== (s.length === 3) || (timed && (!finite(s[2]) || (i && s[2] < samples[i-1][2]))))
      throw Error('Supply ordered times for every event or none')
  }
  const down = samples[0][1], cancel = samples[last][0] === 'cancel'
  const up = cancel ? null : samples[last][1]
  const moves = samples.slice(1,last)
  // Count reversals of the displayed value. Ignore plateaus and small excursions.
  let extreme = down, sign = 0, turns = 0
  for (const [,value] of moves) {
    const diff = value - extreme
    if (Math.abs(diff) <= jitter && Math.sign(diff) !== sign) continue
    if (!diff) continue
    if (sign && Math.sign(diff) !== sign) turns++
    sign = Math.sign(diff)
    extreme = value
  }
  const report = {
    down, pressDelta:expectedDown === undefined ? null : down - expectedDown,
    moves:moves.length, turns, cancel, beforeEnd:samples[last-1][1],
    up, settled:settled ?? null, settleDelta:cancel || settled === undefined ? null : settled - up
  }
  if (target === undefined) return report
  // Allow rounding at a positive tolerance boundary, never relax exact matches.
  const hit = v => Math.abs(v - target) <= tolerance + 4 * Number.EPSILON * tolerance
  let hits = 0, visits = 0, exits = 0, inside = false, lastHit
  for (const [,value,t] of moves) {
    const now = hit(value)
    if (now) { hits++; lastHit = t; if (!inside) visits++ }
    else if (inside) exits++
    inside = now
  }
  if (!cancel && inside && !hit(up)) exits++
  return {...report, target, tolerance, hits, visits, exits,
    releasedOnTarget:cancel ? null : hit(up),
    settledOnTarget:cancel || settled === undefined ? null : hit(settled),
    lastHitToUpMs:cancel || lastHit === undefined ? null : samples[last][2] - lastHit}
}
module.exports = {contact}
