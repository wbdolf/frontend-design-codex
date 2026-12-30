/* One clock for all channels. Time input in ms, v in units/s, a in units/s². */
;(function (root) {
'use strict'
function OmegaCue(initial, paint = () => {}, {
  scale = 100, speedLimit = null, slewLimit = null, response = 40, frameCap = 20, manual = !root.document, reduced = false
} = {}) {
  const n = initial?.length
  function vector(input, positive = false) {
    if (!n || !Array.isArray(input) || input.length !== n)
      throw TypeError('Expected a nonempty array with one value per channel')
    const values = [...input]
    if (!values.every(v => Number.isFinite(v) && (!positive || v > 0)))
      throw RangeError('Finite coordinates and positive scales required')
    return values
  }
  if (typeof paint !== 'function') throw TypeError('Expected a paint function')
  let x = vector(initial), y = x, z = x, target = x
  const px = vector(Array.isArray(scale) ? scale : Array(n).fill(scale), true)
  const limits = speedLimit == null ? null : vector(Array.isArray(speedLimit) ? speedLimit : Array(n).fill(speedLimit), true)
  if (speedLimit!=null && slewLimit!=null) throw TypeError('Choose one kind of limiting')
  const slew = slewLimit==null ? null : vector(Array.isArray(slewLimit) ? slewLimit : Array(n).fill(slewLimit), true)
  if (slew && (!Number.isFinite(response)||response<1||response>240)) throw RangeError('response must be in [1,240] per second')
  if (!Number.isFinite(frameCap) || frameCap <= 0 || frameCap > 100) throw RangeError('frameCap in (0,100] ms')
  const doc = manual ? null : root.document
  const media = doc && root.matchMedia('(prefers-reduced-motion: reduce)')
  let id = 0, resting = true, paused = false, closed = false, frame = null, last = null
  let speed = slew ? response : 24, lead = speed, goal = speed
  const k = 40
  // A live media query may change just before its change event. Only
  // report the applied policy so a moving frame never claims to be reduced.
  let systemReduced = !!media?.matches
  const quiet = () => !!(reduced || systemReduced)
  const active = () => !closed && !paused && !resting && !doc?.hidden
  // Virtual time moves slower at high projected speeds. Both the rate
  // and its derivative stay continuous on a change of target.
  function rate() {
    if (!limits) return 1
    let d = 1
    for (let i=0; i<n; ++i) {
      const f = ((y[i]-x[i])*speed)/limits[i]
      d += f*f
    }
    return 1/Math.sqrt(d)
  }
  function sample() {
    const v=x.map((p,i) => (y[i]-p)*speed)
    const a=x.map((p,i) => ((z[i]-y[i])-(y[i]-p))*speed*speed + (y[i]-p)*k*(lead-speed))
    const r=rate()
    if (limits) {
      let dot=0
      for (let i=0;i<n;i++) dot+=(v[i]/limits[i])*(a[i]/limits[i])
      for (let i=0;i<n;i++) {
        a[i]=a[i]*r*r-v[i]*r*r*r*r*dot
        v[i]*=r
      }
    }
    return {x: x.slice(), target: target.slice(), v, a, id, resting, paused, reduced: quiet()}
  }
  function snap() {
    x = y = z = target
    resting = true
  }
  function distance(from, to) {
    return from.reduce((d,p,i) => Math.max(d, Math.abs(p-to[i])*px[i]), 0)
  }
  // Exact response of three cascaded first-order filters, with a smoothly
  // varying shared speed. Retargeting changes only the input and speed goal.
  function advanceTime(ms, auto=false) {
    if (slew) return followGuide(auto ? Math.min(ms,frameCap) : ms)
    if (!limits) return step(auto ? Math.min(ms, 1100/Math.max(speed,lead,goal)) : ms)
    if (!active() || !ms) return
    if (auto) ms=Math.min(ms,frameCap)
    else if (ms>=3000) return step(ms)
    // One paint after the integration, even when the frame was long.
    for (let left=ms; left>0 && active();) {
      const dt = Math.min(left,1)
      step(dt*rate())
      left-=dt
    }
  }
  // Filter a bounded-velocity reference twice. A target change affects the
  // future velocity of z only. Each channel shares the switch time.
  function followGuide(ms) {
    if (!ms || !active()) return
    if (media?.matches) { systemReduced = true; return snap() }
    let left=ms/1000
    const w=response, tau=1/w
    const d=target.map((a,i)=>a-z[i])
    const span=Math.max(...d.map((a,i)=>Math.abs(a)/slew[i]))
    if (!Number.isFinite(span)) throw RangeError('speed scale out of range')
    if (span>tau) {
      const t=Math.min(left,span-tau),h=w*t,e=Math.exp(-h)
      const u=d.map(a=>(a/span)*tau)
      // v = w*u; z(t)=z0+v*t; particular solutions y=z-u, x=z-2u.
      const start=z,prev=y
      z=z.map((a,i)=>a+d[i]*(t/span))
      y=y.map((a,i)=>z[i]-u[i]+(a-start[i]+u[i])*e)
      x=x.map((a,i)=>z[i]-2*u[i]+(a-start[i]+2*u[i])*e+(prev[i]-start[i]+u[i])*(h*e))
      left-=t
    }
    if (left>0) {
      const h=w*left
      if (h>=80) return snap()
      const e=Math.exp(-h),b=e*h,c=b*h/2
      const prev=y,guide=z
      x=x.map((a,i)=>target[i]+e*(a-target[i])+b*(prev[i]-target[i])+c*(guide[i]-target[i]))
      y=y.map((a,i)=>target[i]+e*(a-target[i])+b*(guide[i]-target[i]))
      z=z.map((a,i)=>target[i]+e*(a-target[i]))
    }
    if (Math.max(distance(x,target),distance(y,target),distance(z,target))<=.0005) snap()
  }
  function step(ms) {
    if (!ms || !active()) return
    if (media?.matches) { systemReduced = true; return snap() }
    if (ms >= 3000) return snap()
    const t = ms/1000, u = t*k, e = Math.exp(-u)
    const h = t*goal + ((speed-goal)*(1-e) + (lead-goal)*(1-e-u*e))/k
    speed = goal + e*((speed-goal)+u*(lead-goal))
    lead = goal + e*(lead-goal)
    const f = Math.exp(-h), b = f*h, c = b*h/2
    // Compute all three stages from the same previous frame.
    const prev = y, first = z
    x = x.map((p,i) => target[i]+f*(p-target[i])+b*(prev[i]-target[i])+c*(first[i]-target[i]))
    y = prev.map((p,i) => target[i]+f*(p-target[i])+b*(first[i]-target[i]))
    z = first.map((p,i) => target[i]+f*(p-target[i]))
    if (Math.max(distance(x,target),distance(y,target),distance(z,target)) <= .025) snap()
  }
  function cancel() {
    if (frame !== null) root.cancelAnimationFrame(frame)
    frame = last = null
  }
  function schedule() {
    if (!doc || !active()) return cancel()
    if (frame !== null) return
    const token = frame = root.requestAnimationFrame(now => {
      if (closed || frame !== token) return
      frame = null
      // Resume at the visible pose. Limit long browser stalls to ~1 time
      // constant per frame. Explicit manual time remains partition independent.
      const elapsed = last === null ? 0 : Math.max(0, now-last)
      last = now
      advanceTime(elapsed,true)
      render()
    })
  }
  function render() {
    schedule()
    const s = sample()
    if (!closed && !doc?.hidden) paint(s)
    return s
  }
  function to(values, ifId = id) {
    if (closed || ifId !== id) return sample()
    const next = vector(values)
    const d = distance(x,next)
    if (!Number.isFinite(d)||slew&&next.some((a,i)=>!Number.isFinite((a-z[i])/slew[i]))) throw RangeError('Distance out of range')
    systemReduced = !!media?.matches
    id++
    target = next
    if (quiet() || (resting && !d)) snap()
    else {
      goal = slew ? response : 5.32 / Math.min(.32, .105 + .007*Math.sqrt(d))
      if (resting) speed = lead = goal
      resting = false
    }
    return render()
  }
  function preference() {
    systemReduced = !!media?.matches
    if (quiet()) snap()
    return render()
  }
  function visibility() {
    cancel()
    render()
  }
  function close() {
    closed = true
    cancel()
    doc?.removeEventListener('visibilitychange', visibility)
    media?.removeEventListener('change', preference)
  }
  const api = Object.freeze({
    to, sample, close,
    advance(ms) {
      if (!manual) throw Error('Use manual:true to own the clock')
      if (!Number.isFinite(ms) || ms < 0) throw RangeError('Expected nonnegative milliseconds')
      advanceTime(ms)
      return render()
    },
    settle(ifId = id) {
      if (closed || ifId !== id) return sample()
      snap()
      return render()
    },
    pause() { paused = true; return render() },
    resume() { paused = false; return render() },
    reduce(on) { reduced = !!on; return preference() }
  })
  render()
  doc?.addEventListener('visibilitychange', visibility)
  media?.addEventListener('change', preference)
  return api
}
if (typeof module === 'object' && module.exports) module.exports = OmegaCue
else root.OmegaCue = OmegaCue
})(globalThis)
