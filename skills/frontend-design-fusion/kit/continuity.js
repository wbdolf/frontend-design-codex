/* Presentation lifetime for an existing DOM or framework. No styles or layout.
 * Single-owner replacement is for mutually exclusive subjects. For registered
 * states of one subject keep the base visible and use takes.apply or a shader. */
;(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api
  else (globalThis.Fusion ||= {}).continuity = api
})((() => {
  'use strict'
  function stage({slot, busy = () => {}, quiet} = {}) {
    // Each commit owns its optional visual tail. Old completion callbacks never
    // perform business work or remove a newer frame.
    const doc = slot?.ownerDocument || globalThis.document
    const media = doc?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')
    const still = () => !!(doc?.hidden || media?.matches || quiet?.())
    let pending, shown, closed = false, serial = 0
    const anims = new Set()
    const settle = () => {
      for (const a of anims) a.cancel()
      anims.clear()
    }
    const preference = () => { if (still()) { settle(); pending?.wake?.() } }
    // Give a readable image time to exist only on replaceable preview channels.
    // Loading has already begun. No queued intents and no delay on a cold cut.
    function waitForCut(job,ms) {
      return new Promise(done => {
        const signal=job.ctl.signal
        const timer=setTimeout(wake,ms)
        function wake(){
          clearTimeout(timer)
          signal.removeEventListener('abort',wake)
          job.wake=null
          done()
        }
        job.wake=wake
        signal.addEventListener('abort',wake,{once:true})
      })
    }
    media?.addEventListener?.('change', preference)
    doc?.addEventListener('visibilitychange', preference)
    function cancel() {
      const prev = pending
      pending = null
      if (prev) {
        prev.ctl.abort()
        if (!pending) busy(false,prev.key)
      }
    }
    function close() {
      if (closed) return
      closed = true
      cancel()
      settle()
      media?.removeEventListener?.('change', preference)
      doc?.removeEventListener('visibilitychange', preference)
      if (shown) {
        const old = shown
        shown = null
        if (slot && old.node?.parentNode === slot) old.node.remove()
        old.release?.(old.value)
      }
    }
    async function show(key, {prepare, frame, commit, enter, release, fail, minInterval=0}) {
      if (closed) throw Error('Presentation was closed')
      if (typeof prepare !== 'function' || (slot && typeof frame !== 'function')) throw TypeError('Need prepare and a frame for a managed slot')
      if ([commit, frame, enter].some(fn => fn?.constructor?.name === 'AsyncFunction')) throw TypeError('Await work in prepare only')
      if (!Number.isFinite(minInterval)||minInterval<0)throw TypeError('minInterval must be a non-negative duration')
      const prior = pending
      const job = {key, ctl:new AbortController(), id:++serial}
      pending = job
      prior?.ctl.abort()
      if (pending !== job) return 'superseded'
      let value, node, prepared = false
      try {
        busy(true,key)
        value = await prepare(job.ctl.signal)
        prepared = true
        if (pending === job && shown && minInterval>0 && !still()){
          const remaining=shown.at+minInterval-performance.now()
          if(remaining>0)await waitForCut(job,remaining)
        }
        if (pending === job && slot) {
          node = frame(value)
          if (!node || node.nodeType !== 1 || node.isConnected) throw Error('Supply one detached element')
        }
      } catch (e) {
        if (prepared) release?.(value)
        if (pending !== job) return 'superseded'
        pending = null
        busy(false,key)
        if (!fail) throw e
        fail(e,key)
        return 'failed'
      }
      if (pending !== job) {
        release?.(value)
        return 'superseded'
      }
      const previous = shown
      // No await from this point on. Prepare and validate before publication.
      // User callbacks are synchronous and must not mutate an unrelated stage.
      settle()
      if (slot) slot.replaceChildren(node)
      shown = {key,value,release,node,id:job.id,at:performance.now()}
      pending = null
      try {
        const result = commit?.(value, previous?.key)
        if (result?.then) throw TypeError('commit must be synchronous')
      } finally {
        previous?.release?.(previous.value)
        if (!pending && shown?.id === job.id) busy(false,key)
      }
      if (enter && !pending && shown?.id === job.id && !still()) {
        const play = (element, frames, timing) => {
          if (shown?.id !== job.id || still() || !element?.animate) return
          const a = element.animate(frames, timing)
          anims.add(a)
          // The committed style is final. A forward fill must never outlive
          // the presentation even if its host (e.g. a title) remains mounted.
          a.finished.then(()=>{
            if(anims.delete(a))a.cancel()
          },()=>anims.delete(a))
        }
        enter(value,play,previous?.key)
      }
      return 'presented'
    }
    return Object.freeze({show, cancel, settle, close, current:()=>shown?.key, requested:()=>pending?.key})
  }

  // Do not transfer the load to an already displayed image before decode.
  function image(src, {signal, alt='', priority='high', owner=globalThis.document} = {}) {
    const el = owner.createElement('img')
    el.alt = alt
    el.decoding = 'async'
    el.fetchPriority = priority
    el.draggable = false
    const cancel = () => el.removeAttribute('src')
    return (async () => {
      if (signal?.aborted) throw new DOMException('Superseded','AbortError')
      signal?.addEventListener('abort',cancel,{once:true})
      try {
        el.src = src
        await el.decode()
        if (signal?.aborted || !el.naturalWidth) throw Error('Image unavailable')
        return el
      } finally {
        signal?.removeEventListener('abort',cancel)
      }
    })()
  }

  // Read the actual usable band, not a percentage of the whole document.
  function exposure(rect, band) {
    const [start,end] = band
    if (![start,end,rect.top,rect.bottom].every(Number.isFinite)) throw TypeError('Expected finite vertical edges')
    const size = rect.bottom-rect.top
    const span = Math.max(0,Math.min(rect.bottom,end)-Math.max(rect.top,start))
    return {span, ratio:size>0?span/size:0, side:rect.top+rect.bottom<start+end?'start':'end'}
  }
  function follow(target, {top, bottom, container, observe=[], change, threshold=.75, hysteresis=.08} = {}) {
    if (!(threshold>0 && threshold<=1 && hysteresis>=0 && hysteresis<threshold) || typeof change!=='function') throw TypeError('Invalid exposure policy')
    const win = target.ownerDocument.defaultView
    const vv = win.visualViewport
    const sources = [...new Set([win,container,vv].filter(Boolean))]
    let active, frame, closed = false
    function measure() {
      if (closed) return
      const box = container?.getBoundingClientRect()
      const left = vv?.offsetTop || 0
      const right = left+(vv?.height || win.innerHeight)
      const band = [Math.max(left,box?.top??left,top?.()??left),Math.min(right,box?.bottom??right,bottom?.()??right)]
      const read = exposure(target.getBoundingClientRect(),band)
      // 'active' means the original action needs an alternate presentation.
      const next = read.ratio < threshold-(active===false?hysteresis:0)
      if (next!==active) {
        active = next
        change(active,read,band)
      }
    }
    const update = () => {
      if (frame == null && !closed) frame = win.requestAnimationFrame(()=>{frame=null;measure()})
    }
    const observer = win.ResizeObserver && new win.ResizeObserver(update)
    for (const el of [target,container,...observe].filter(Boolean)) observer?.observe(el)
    for (const src of sources) for (const name of ['scroll','resize']) src.addEventListener(name,update,{passive:true})
    measure()
    return {measure,close(){
      closed = true
      if (frame!=null) win.cancelAnimationFrame(frame)
      observer?.disconnect()
      for (const src of sources) for (const name of ['scroll','resize']) src.removeEventListener(name,update)
    }}
  }
  return Object.freeze({stage,image,exposure,follow})
})())
