/* Right-handed camera looking along -Z in camera space. World Y points up. */
;(function(root){
'use strict'
const valid=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)
function check(v){if(!valid(v))throw TypeError('3-vector required');return v}
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
function unit(v){const n=Math.hypot(...v);if(n<1e-10)throw RangeError('degenerate direction');return v.map(x=>x/n)}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
function lens({eye,target=[0,0,0],up=[0,1,0],width,height,fov=Math.PI/4,near=.01}){
 if(![width,height,fov,near].every(x=>x>0&&Number.isFinite(x))||fov>=Math.PI)throw RangeError('camera bounds')
 const origin=check(eye).slice(),forward=unit(sub(check(target),origin))
 const right=unit(cross(forward,check(up))),vertical=cross(right,forward),f=.5*height/Math.tan(.5*fov)
 const depth=p=>dot(sub(check(p),origin),forward)
 function project(p){
  const r=sub(check(p),origin),z=dot(r,forward)
  return z<near-1e-10*near?null:{x:width/2+dot(r,right)*f/z,y:height/2-dot(r,vertical)*f/z,z,scale:f/z}
 }
 function polygon(points){
  if(points.length<3)return []
  const out=[]
  let a=points.at(-1),u=depth(a)-near
  for(const b of points){
   const v=depth(b)-near
   if(u*v<0)out.push(mix(a,b,u/(u-v)))
   if(v>=0)out.push(b)
   a=b;u=v
  }
  return out.length<3?[]:out.map(project)
 }
 return {project,polygon,depth}
}
// Arc length lookup along a cubic Bezier. Speed comes from the caller's time law.
function rail(points,divisions=180){
 if(points.length!==4||!Number.isInteger(divisions)||divisions<2||divisions>65536)throw RangeError('rail arguments')
 const [a,b,c,d]=points.map(p=>check(p).slice())
 const at=t=>mix(mix(mix(a,b,t),mix(b,c,t),t),mix(mix(b,c,t),mix(c,d,t),t),t)
 let prev=a,length=0;const table=[0]
 for(let i=1;i<=divisions;i++){const p=at(i/divisions);length+=Math.hypot(...sub(p,prev));table.push(length);prev=p}
 return {length,point(progress){
  if(!Number.isFinite(progress))throw RangeError('rail progress')
  if(progress<=0||length===0)return a.slice()
  if(progress>=1)return d.slice()
  let lo=0,hi=divisions;const s=length*progress
  while(hi-lo>1){const m=(lo+hi)>>1;if(table[m]<s)lo=m;else hi=m}
  return at((lo+(s-table[lo])/(table[hi]-table[lo]))/divisions)
 }}
}
// Pixel masks in back-to-front order. Prevent double-counting occluders.
function overlap(masks,threshold=127){
 if(!Array.isArray(masks)||!masks.length||!Number.isFinite(threshold))throw TypeError('aligned alpha masks required')
 const n=masks[0].length,used=new Uint8Array(n),report=[]
 for(let i=masks.length-1;i>=0;i--){
  const m=masks[i];if(m.length!==n)throw RangeError('mask sizes differ')
  let total=0,hidden=0
  for(let k=0;k<n;k++)if(m[k]>threshold){total++;hidden+=used[k];used[k]=1}
  report[i]={total,hidden,fraction:total?hidden/total:null}
 }
 return report
}
const api={lens,rail,overlap}
if(typeof module==='object'&&module.exports)module.exports=api
else root.OmegaSpatial=api
})(globalThis)
