// Snapshot only. No navigation, implicit scrolling, input or submission.
'use strict'

async function visibility(page, {text = [], separate = [], stable = []} = {}) {
  const selector = s => typeof s === 'string' && s.trim()
  if (![text, separate, stable].every(Array.isArray) ||
      ![...text, ...stable].every(selector) ||
      !separate.every(p => Array.isArray(p) && p.length === 2 && p.every(selector) && p[0] !== p[1]) ||
      !(text.length + separate.length + stable.length)) throw Error('Specify text, separate pairs or stable boxes')
  return page.evaluate(({text, separate, stable}) => {
    const issues = [], boxes = Object.create(null), labels = [], pairs = [], anchors = []
    const targets = new Map(), view = window.visualViewport
    const x = view?.offsetLeft ?? 0, y = view?.offsetTop ?? 0
    const viewport = [x, y, x + (view?.width ?? innerWidth), y + (view?.height ?? innerHeight)]
    const rect = r => [r.left, r.top, r.right, r.bottom]
    const visible = el => el.checkVisibility?.({opacityProperty:true, visibilityProperty:true,
      checkOpacity:true, checkVisibilityCSS:true, contentVisibilityAuto:true})
    for (const sel of new Set([...text, ...separate.flat(), ...stable])) {
      const matches = document.querySelectorAll(sel), el = matches[0]
      if (matches.length !== 1) { issues.push({sel, reason:'count', count:matches.length}); continue }
      const r = el.getBoundingClientRect()
      if (!(r.width && r.height && visible(el))) { issues.push({sel, reason:'hidden-or-unmeasured'}); continue }
      targets.set(sel, el)
      boxes[sel] = rect(r)
      if (!stable.includes(sel)) continue
      // Scroll offsets move ordinary content, but not a viewport-fixed subtree.
      let dx = 0, dy = 0
      for (let a = el; a; a = a.parentElement) {
        if (a !== el) { dx += a.scrollLeft; dy += a.scrollTop }
        if (getComputedStyle(a).position === 'fixed') break
      }
      anchors.push({sel, box:[r.x + dx, r.y + dy, r.width, r.height]})
    }
    for (const sel of text) {
      const el = targets.get(sel)
      if (!el) continue
      const lines = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      labels.push({sel, value:el.textContent.trim(), lines})
      for (let node; (node = walk.nextNode());) {
        const value = node.data.trim()
        if (!value) continue
        const owner = node.parentElement, style = getComputedStyle(owner)
        const fill = style.webkitTextFillColor || style.color
        if (!visible(owner) || /^(transparent|rgba\(.*?, 0\))$|\/ 0\)$/.test(fill))
          issues.push({sel, reason:'invisible-text'})
        const clips = [{by:'viewport', bounds:viewport}]
        for (let a = owner; a && a !== document.documentElement; a = a.parentElement) {
          const s = getComputedStyle(a)
          const clipX = s.overflowX !== 'visible', clipY = s.overflowY !== 'visible'
          if ((clipX || clipY) && !['inline','contents'].includes(s.display)) {
            const r = a.getBoundingClientRect(), l = r.left + a.clientLeft, t = r.top + a.clientTop
            clips.push({by:a.id ? '#' + a.id : a.localName, clipX, clipY,
              bounds:[l, t, l+a.clientWidth, t+a.clientHeight]})
          }
          // A viewport-fixed layer escapes ordinary clipping ancestors.
          if (s.position === 'fixed') {
            if (a.offsetParent) issues.push({sel, reason:'fixed-containing-block'})
            break
          }
        }
        const range = new Range(), start = node.data.indexOf(value)
        range.setStart(node, start)
        range.setEnd(node, start + value.length)
        const fragments = [...range.getClientRects()].filter(r => r.width && r.height)
        if (!fragments.length) issues.push({sel, reason:'no-rect'})
        for (const r of fragments) {
          const line = lines.length
          lines.push(rect(r))
          for (const {by, bounds, clipX = true, clipY = true} of clips) {
            const [l,t,right,bottom] = bounds
            // Client extents are integer CSS pixels. Allow half a pixel of rounding.
            if ((clipX && (r.left < l-.5 || r.right > right+.5)) ||
                (clipY && (r.top < t-.5 || r.bottom > bottom+.5)))
              issues.push({sel, reason:by === 'viewport' ? 'outside-view' : 'clipped', line, by, bounds})
          }
        }
      }
      if (!lines.length) issues.push({sel, reason:'no-text'})
    }
    for (const [a,b] of separate) {
      if (!targets.has(a) || !targets.has(b)) continue
      const [l,t,r,d] = boxes[a], [L,T,R,D] = boxes[b]
      const gap = [Math.max(l-R,L-r), Math.max(t-D,T-d)]
      pairs.push({a,b,gap})
      if (gap.every(n => n < 0)) issues.push({a,b,reason:'overlap',gap})
    }
    return {ok:!issues.length, issues, viewport, scroll:[scrollX,scrollY], boxes, labels, pairs, anchors,
      origin:performance.timeOrigin, ms:performance.now()}
  }, {text,separate,stable})
}

function drift(frames, tolerance) {
  if (!Number.isFinite(tolerance) || tolerance < 0) throw Error('Supply a nonnegative CSS px tolerance')
  const issues = [], samples = [], base = frames?.[0]
  if (!Array.isArray(frames) || frames.length < 2 || !base?.anchors?.length)
    return {ok:false, issues:[{reason:'need-frames-and-anchors'}], samples}
  for (const [i,f] of frames.entries()) {
    if (!f?.ok) issues.push({i, reason:'bad-frame'})
    if (!Array.isArray(f?.viewport) || f.viewport.length !== 4 || !f.viewport.every(Number.isFinite) ||
        !Number.isFinite(f?.ms) || !Number.isFinite(f?.origin) || f.origin !== base.origin || JSON.stringify(f.viewport) !== JSON.stringify(base.viewport) ||
        (i && !(f.ms > frames[i-1]?.ms)) || f.anchors?.length !== base.anchors.length) {
      issues.push({i, reason:'incomparable'})
      continue
    }
    for (const {sel,box} of base.anchors) {
      const current = f.anchors.find(a => a.sel === sel)?.box
      if (![box,current].every(b => b?.length === 4 && b.every(Number.isFinite))) {
        issues.push({i,sel,reason:'missing-anchor'})
        continue
      }
      const delta = current.map((v,k) => v-box[k])
      samples.push({i,sel,delta})
      if (delta.some(d => Math.abs(d) > tolerance)) issues.push({i,sel,reason:'drift',delta})
    }
  }
  return {ok:!issues.length, issues, samples, tolerance}
}

module.exports = {visibility, drift}
