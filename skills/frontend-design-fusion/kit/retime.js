// Spend more of each interval on actual travel of projected landmarks.
// Compute once outside the render loop. A C1 map cannot correct a discontinuous pose.
;(function(root){
 'use strict'
 function create(pose,stops=[0,1],{samples=96,strength=.65}={}){
  if(typeof pose!=='function'||!Array.isArray(stops)||stops.length<2||stops.length>128)throw TypeError('pose function and ordered stops required')
  if(!Number.isInteger(samples)||samples<4||samples>1024||!Number.isFinite(strength)||strength<0||strength>.95)throw RangeError('samples 4..1024, strength 0..0.95')
  for(let j=0;j<stops.length;j++)if(!Number.isFinite(stops[j])||(j&&stops[j]<=stops[j-1]))throw RangeError('stops must increase')
  let size
  function read(x){
   const p=pose(x)
   if(!Array.isArray(p)||!p.length||size&&p.length!==size)throw TypeError('stable point count required')
   size=p.length
   return Array.from(p,v=>{
    if(!Array.isArray(v)||v.length!==2||!Number.isFinite(v[0])||!Number.isFinite(v[1]))throw TypeError('projected [x,y] required')
    return [v[0],v[1]]
   })
  }
  let prev=read(stops[0])
  const X=[stops[0]],T=X.slice(),lengths=[]
  for(let k=1;k<stops.length;k++){
   const base=stops[k-1],delta=stops[k]-base,L=[]
   let total=0
   for(let j=1;j<=samples;j++){
    const x=j===samples?stops[k]:base+delta*(j/samples)
    const next=read(x)
    let ds=0
    for(let i=0;i<size;i++)ds=Math.max(ds,Math.hypot(next[i][0]-prev[i][0],next[i][1]-prev[i][1]))
    total+=ds;L.push(total);X.push(x);prev=next
   }
   if(!Number.isFinite(total))throw RangeError('projection too large')
   lengths.push(total)
   for(let j=1;j<=samples;j++){
    const q=j/samples
    T.push(j===samples?stops[k]:base+delta*(total>0?q+strength*(L[j-1]/total-q):q))
   }
  }
  // Positive secants and a harmonic mean keep the interpolated phase monotone.
  const n=T.length-1,d=[],m=[]
  for(let k=0;k<n;k++){
   const h=(X[k+1]-X[k])/(T[k+1]-T[k])
   if(!Number.isFinite(h)||h<=0)throw RangeError('time or position resolution lost')
   d.push(h)
  }
  m[0]=d[0];m[n]=d[n-1]
  for(let k=1;k<n;k++)m[k]=2/(1/d[k-1]+1/d[k])
  function at(t){
   if(!Number.isFinite(t))throw TypeError('finite time required')
   if(t<=T[0])return X[0]+(t-T[0])*m[0]
   if(t>=T[n])return X[n]+(t-T[n])*m[n]
   let lo=0,hi=n
   while(hi-lo>1){const j=(lo+hi)>>1;if(t<T[j])hi=j;else lo=j}
   const dt=T[hi]-T[lo],u=(t-T[lo])/dt,v=1-u
   return X[lo]+(X[hi]-X[lo])*u*u*(1+2*v)+dt*u*v*(v*m[lo]-u*m[hi])
  }
  return Object.freeze({at,lengths:Object.freeze(lengths)})
 }
 const api=Object.freeze({create})
 if(typeof module==='object'&&module.exports)module.exports=api
 else root.OmegaRetime=api
})(globalThis)
