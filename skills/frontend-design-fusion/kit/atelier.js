/* Offline optical proofs and original Zheguang artwork. No external assets. */
;(function (root) {
  'use strict'
  const svg = (size, body) =>
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+size+' '+size+'" aria-hidden="true" focusable="false">'+body+'</svg>'
  function mark() {
    // A cut sheet projected edge-on. Keep the two cuts open at favicon size.
    return svg(64, '<path fill="currentColor" d="M3 19 29 5 20 32Z M33 5 61 19 25 32Z M5 24 19 37 28 59Z M24 37 60 24 32 59Z"/>')
  }
  const point = p => {
    if (!Array.isArray(p) || p.length!==2 || !p.every(Number.isFinite)) throw TypeError('Expected [x,y]')
    return p.map(v=>+v.toFixed(3)).join(',')
  }
  // Draw a ruled strip between corresponding vertices on two closed contours.
  // Caller supplies the seam, the winding and the changing fold angles.
  function pleat(inner, outer) {
    if (!Array.isArray(inner) || !Array.isArray(outer) || inner.length<3 || inner.length!==outer.length)
      throw RangeError('Use corresponding closed contours without duplicate end points')
    const a=inner.map(point), b=outer.map(point)
    let shades='', ribs=''
    for (let i=0;i<a.length;i++) {
      const j=(i+1)%a.length
      shades+='M'+a[i]+'L'+b[i]+' '+b[j]+'Z'
      ribs+='M'+a[i]+'L'+b[i]+'M'+a[i]+'L'+b[j]
    }
    return '<g fill="none" stroke="currentColor" stroke-linejoin="round">'+
      '<path stroke="none" fill="currentColor" opacity=".13" d="'+shades+'"/>'+
      '<path stroke-width=".75" opacity=".7" d="'+ribs+'"/>'+
      '<path stroke-width="1.45" d="M'+a.join(' ')+'ZM'+b.join(' ')+'Z"/></g>'
  }
  function plate(open=.5) {
    if (!Number.isFinite(open)) throw TypeError('Expected a finite opening')
    const t=Math.max(0,Math.min(1,open))
    // Exploded plan. Keep the hub visible and separate adjacent whorls;
    // retain bloom's winding, count and angular staggering at yaw zero.
    let body=''
    const scale=.63+.37*t
    for (const [layer,n,radius,base] of [[0,8,95,48],[1,7,57,25],[2,6,29,13]]) {
      const tip=radius*scale, root=base*scale
      const elbow=root+(tip-root)*(.35+.11*t)
      const w=elbow*Math.tan(Math.PI/n)*(.4+.14*t)
      const L=[-w,-elbow], R=[w,-elbow], T=[0,-tip], B=[0,-root]
      const edge='M'+[T,L,B,R].map(point).join(' ')+'Z'
      let ribs='',shades=''
      for(let k=0;k<16;k++) {
        const p=point([(k/8-1)*w,-elbow])
        if(k>0) ribs+='M'+point(T)+'L'+p+' '+point(B)
        shades+=k%2===0?'M'+point(T)+'L'+p+' '+point(B):'L'+p+'Z'
      }
      const shape='<path d="'+edge+'" fill="none" stroke="currentColor" stroke-width="1.2"/>'+
        '<path d="'+shades+'" fill="currentColor" opacity=".23"/>'+
        '<path d="'+ribs+'" fill="none" stroke="currentColor" stroke-width=".32" opacity=".55"/>'
      for(let i=0;i<n;i++) {
        const angle=180-(i+.32+layer*.49)*360/n
        body+='<g transform="rotate('+angle.toFixed(3)+')">'+shape+'</g>'
      }
    }
    return svg(200,'<g stroke-linejoin="round" transform="translate(100 100)">'+body+'</g><circle cx="100" cy="100" r="6" stroke="currentColor" fill="none" stroke-width="2"/>')
  }
  // Compare registered RGBA images using premultiplied channels. Measure change
  // in an optional interest rectangle. The returned path uses source pixels.
  function witness(a,b,{threshold=24,trace=true,region=[0,0,a.width,a.height]}={}) {
    const {width:w,height:h}=a
    if (![w,h].every(n=>Number.isSafeInteger(n)&&n>0) ||
        ![a,b].every(p=>p.width===w&&p.height===h&&p.data.length===w*h*4))
      throw RangeError('Use registered RGBA frames of identical dimensions')
    const [x,y,width,height]=region
    if (![x,y,width,height].every(Number.isInteger) || x<0 || y<0 || width<=0 || height<=0 ||
        x+width>w || y+height>h || !(threshold>0 && threshold<=255))
      throw RangeError('Invalid region or threshold')
    const left=a.data,right=b.data
    let changed=0,inside=0,l=w,r=0,u=h,d=0,path=''
    for (let j=0;j<h;j++) {
      let start=-1
      for (let i=0;i<=w;i++) {
        let delta=0
        if (i<w) {
          const k=(j*w+i)*4, al=left[k+3],ar=right[k+3]
          delta=Math.abs(al-ar)
          for (let c=k;c<k+3;c++)
            delta=Math.max(delta,Math.abs(left[c]*al-right[c]*ar)/255)
        }
        if (delta>=threshold) {
          if (start<0) start=i
          changed++
          if (i>=x&&j>=y&&i<x+width&&j<y+height) inside++
        } else if (start>=0) {
          if (trace) path+='M'+start+' '+j+'h'+(i-start)+'v1H'+start+'Z'
          l=Math.min(l,start); r=Math.max(r,i); u=Math.min(u,j); d=j+1; start=-1
        }
      }
    }
    return {changed,inside,outside:changed-inside,bounds:changed?[l,u,r-l,d-u]:null,path}
  }
  // Render every state in the same crop. A repeated frame is useful as a
  // noise floor, but keep it out of the set of alternatives to distinguish.
  function locate(frames, options={}) {
    if (!Array.isArray(frames)||frames.length<2) throw RangeError('Use two or more states')
    let faint=null,spill=null
    for (let i=0;i<frames.length-1;i++) for(let j=i+1;j<frames.length;j++) {
      const {inside,outside,bounds}=witness(frames[i],frames[j],{...options,trace:false})
      const pair={i,j,inside,outside,bounds}
      if (!faint || inside<faint.inside) faint=pair
      if (!spill || outside>spill.outside) spill=pair
    }
    return {faint,spill}
  }
  // The heading must have a stable horizontal content width, no transforms,
  // no independent line breaks or generated ornaments in its text run.
  function fit(element,{min=16,max=112}={}) {
    if (![min,max].every(Number.isFinite) || min<=0 || max<min || max>10000)
      throw RangeError('Invalid type scale')
    const doc=element.ownerDocument, style=doc.defaultView.getComputedStyle(element)
    const px=name=>parseFloat(style[name])||0
    const available=px('width')-(style.boxSizing==='border-box'?
      px('paddingLeft')+px('paddingRight')+px('borderLeftWidth')+px('borderRightWidth'):0)
    if (!(available>0) || !element.getClientRects().length) return {size:null,fits:false,width:null,available:0}
    const range=doc.createRange()
    range.selectNodeContents(element)
    element.style.whiteSpace='nowrap'
    function trial(size) {
      element.style.fontSize=size+'px'
      return range.getBoundingClientRect().width
    }
    let low=min,high=max
    if (trial(max)<=available) low=max
    else while (high-low>.125) {
      const mid=(high+low)/2
      if (trial(mid)<=available) low=mid
      else high=mid
    }
    const width=trial(low), fits=width<=available
    if (!fits) {
      element.style.whiteSpace='normal'
      element.style.overflowWrap='anywhere'
    }
    return {size:low,fits,width,available}
  }
  const api={mark,plate,pleat,witness,locate,fit}
  if (typeof module==='object' && module.exports) module.exports=api
  else root.OmegaAtelier=api
})(globalThis)
