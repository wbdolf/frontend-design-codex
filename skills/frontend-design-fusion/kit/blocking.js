/* Stage positions and contact, in one declared coordinate system.
   The caller owns time. All functions are reversible, with no state. */
;(function(root){
'use strict'
function number(v){if(!Number.isFinite(v))throw TypeError('finite number');return v}
function check(p){
 if(!Array.isArray(p)||p.length!==2)throw TypeError('expected [x,y]')
 number(p[0]);number(p[1]);return p
}
const clamp=q=>Math.max(0,Math.min(1,q))
const mix=(a,b,t)=>a+(b-a)*t
function span(a,b,t){
 number(a);number(b);number(t)
 if(!(b>a))throw RangeError('ordered stage markers required')
 const u=clamp((t-a)/(b-a))
 return u*u*u*(10+u*(-15+u*6))
}
// Attach a free point to a socket on the moving object. The same time can
// be sampled in either direction. The interval [on,off] is exact contact.
function follow(t,free,socket,markers){
 number(t);check(free);check(socket)
 if(!Array.isArray(markers)||markers.length!==4)throw TypeError('four stage markers')
 const [a,b,c,d]=markers.map(number)
 if(!(a<b&&b<=c&&c<d))throw RangeError('approach < on <= off < leave')
 const weight=t<b?span(a,b,t):1-span(c,d,t)
 return {weight,held:t>=b&&t<=c,point:weight===1?socket.slice():free.map((v,i)=>mix(v,socket[i],weight))}
}
// Separation between a circle and a line segment with round caps.
function gap(center,rad,a,b,cap=0){
 check(center);check(a);check(b)
 if(number(rad)<0||number(cap)<0)throw RangeError('non-negative radii')
 const x=b[0]-a[0],y=b[1]-a[1],d=x*x+y*y
 const u=!d?0:clamp(((center[0]-a[0])*x+(center[1]-a[1])*y)/d)
 const near=[a[0]+x*u,a[1]+y*u],signed=Math.hypot(center[0]-near[0],center[1]-near[1])-rad-cap
 return {u,near,signed,gap:Math.max(0,signed)}
}
// Bounding boxes yield a warning, not pixel area or layer order.
function cover(a,b){
 for(const z of [a,b]){
  number(z.x);number(z.y)
  if(!(number(z.width)>0&&number(z.height)>0))throw RangeError('empty rectangle')
 }
 const axis=(p,len)=>Math.max(0,Math.min(a[p]+a[len],b[p]+b[len])-Math.max(a[p],b[p]))
 const area=axis('x','width')*axis('y','height')
 return area/Math.min(a.width*a.height,b.width*b.height)
}
// User intent is surfaced separately. Label only states visible now.
function phase(t,markers){
 number(t)
 if(!Array.isArray(markers))throw TypeError('threshold list required')
 let n=0
 for(let i=0;i<markers.length;i++){
  const z=number(markers[i])
  if(i&&z<=markers[i-1])throw RangeError('ordered thresholds required')
  if(t>=z)n++
 }
 return n
}
const api=Object.freeze({span,follow,gap,cover,phase})
if(typeof module==='object'&&module.exports)module.exports=api
else root.OmegaBlocking=api
})(globalThis)
