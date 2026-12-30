/* Parameters in seconds and radians. Deterministic, no global timer. */
;(function(root){
'use strict'
const {abs,exp,hypot,min,max,sqrt}=Math
const finite=x=>{if(!Number.isFinite(x))throw RangeError('finite scalar required');return x}
const positive=x=>{if(finite(x)<=0)throw RangeError('positive scalar required');return x}
// Three equal real poles. A new target changes jerk, preserving x, v and a.
// Equivalent to three cascaded one-pole low passes, with unit step gain.
// Starting from rest, values stay inside the hull of past targets.
function follow(value,{omega=16}={}){
 const w=positive(omega)
 let x=finite(value),v=0,a=0,target=x,reduce=false
 function sample(){return {x,v,a,target}}
 function settle(){x=target;v=a=0;return sample()}
 function aim(to){target=finite(to);return reduce?settle():sample()}
 function advance(dt){
  if(finite(dt)<0)throw RangeError('negative time')
  if(dt===0||reduce)return sample()
  const time=w*dt,fall=exp(-time)
  if(fall===0)return settle()
  const d=x-target,b=v+w*d,c=(a+2*w*v+w*w*d)/2
  const p=d+dt*(b+dt*c),q=b+2*c*dt
  x=target+fall*p
  v=fall*(q-w*p)
  a=fall*(2*c-2*w*q+w*w*p)
  return sample()
 }
 function resting(eps=1e-5){positive(eps);return abs(x-target)<=eps&&abs(v)<=eps*w&&abs(a)<=eps*w*w}
 return Object.freeze({sample,aim,advance,settle,resting,reduce(on){reduce=!!on;return reduce?settle():sample()}})
}
// Fixed integration steps. Report any discarded time instead of taking a huge step.
function clock(step,{hz=120,limit=12}={}){
 if(typeof step!=='function'||!Number.isSafeInteger(limit)||limit<1)throw TypeError('step function and positive integer limit')
 const h=1/positive(hz)
 let left=0,time=0
 return Object.freeze({advance(seconds){
  if(finite(seconds)<0)throw RangeError('negative time')
  const full=left+seconds,budget=limit*h,dropped=max(0,full-budget)
  left=min(full,budget)
  let count=0
  while(count<limit&&left>=h*(1-1e-10)){step(h,time);time+=h;count++;left=max(0,left-h)}
  return {time,count,dropped,alpha:left/h}
 },reset(){left=0;time=0}})
}
// Two-link solve in one plane. Preserve pole side and a fallback heading on coincidence.
function chain(base,end,l1,l2,{side=1,heading=0}={}){
 positive(l1);positive(l2);finite(heading)
 if(![1,-1].includes(side))throw RangeError('side must be +1 or -1')
 const [x,y]=base.map(finite),dx=finite(end[0])-finite(x),dy=finite(end[1])-finite(y)
 const len=hypot(dx,dy),u=len?dx/len:Math.cos(heading),v=len?dy/len:Math.sin(heading)
 const d=max(abs(l1-l2),min(len,l1+l2))
 const f=d?(d*d+l1*l1-l2*l2)/(2*d):0,s=side*sqrt(max(0,l1*l1-f*f))
 return {joint:[x+u*f-v*s,y+v*f+u*s],tip:[x+u*d,y+v*d],miss:abs(d-len),heading:Math.atan2(v,u)}
}
const api=Object.freeze({follow,clock,chain})
if(typeof module==='object'&&module.exports)module.exports=api
else root.OmegaDynamics=api
})(globalThis)
