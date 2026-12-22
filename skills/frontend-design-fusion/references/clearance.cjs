'use strict'
// World units. Linear relative motion between endpoints, radii constant.
function vector(a){
 if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite))throw TypeError('expected finite xyz')
 return a
}
function positive(x){if(!Number.isFinite(x)||x<0)throw RangeError('invalid radius');return x}
function sweep(a,b,r,c,d,s){
 ;[a,b,c,d].forEach(vector)
 let p=a.map((x,i)=>x-c[i]),v=b.map((x,i)=>x-d[i]-p[i])
 let dot=(x,y)=>x.reduce((n,u,i)=>n+u*y[i],0),vv=dot(v,v)
 let t=vv?Math.min(1,Math.max(0,-dot(p,v)/vv)):0
 let clearance=Math.hypot(...p.map((x,i)=>x+t*v[i]))-positive(r)-positive(s)
 return {t,clearance,overlap:clearance<0}
}
function arcPad(radius,radians){
 if(!Number.isFinite(radians)||Math.abs(radians)>Math.PI)throw RangeError('subdivide arc first')
 return positive(radius)*2*Math.sin(radians/4)**2
}
function nearRadius(near,fovDegrees,aspect){
 if(![near,fovDegrees,aspect].every(x=>Number.isFinite(x)&&x>0)||fovDegrees>=180)throw RangeError('invalid perspective')
 return near*Math.tan(fovDegrees*Math.PI/360)*Math.hypot(1,aspect)
}
// Closed form for x'' + 2*w*x' + w*w*(x-target) = 0. dt in seconds.
function damp(x,v,target,w,dt){
 if(![x,v,target,w,dt].every(Number.isFinite)||w<=0||dt<0)throw RangeError('invalid state')
 const e=Math.exp(-w*dt),y=x-target,c=v+w*y
 return [target+(y+c*dt)*e,(v-w*c*dt)*e]
}
module.exports={sweep,arcPad,nearRadius,damp}
