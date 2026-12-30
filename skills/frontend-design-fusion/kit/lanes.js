/*
 * Stable projected identities for a group of people sharing a work surface.
 * Plans describe complete poses, not a separate path for each actor.
 * Left/right allowances are local bounds of the part to keep clear.
 * Projection must stay affine. Evaluate with all weights from the same clock.
 */
;(function(root){
'use strict'
function create({width, gap=0, margin=0, plans, order, bounds}){
 const ok=(test,msg)=>{if(!test)throw new RangeError('Lanes: '+msg)}
 const vec=(v,n)=>Array.isArray(v)&&v.length===n&&Array.from(v).every(Number.isFinite)
 ok(Number.isFinite(width)&&width>0&&Number.isFinite(gap)&&gap>=0&&Number.isFinite(margin)&&margin>=0,'viewport')
 ok(Array.isArray(order)&&order.length>=2&&new Set(order).size===order.length,'order')
 const count=order.length
 order=Array.from(order)
 ok(order.every(i=>Number.isInteger(i)&&i>=0&&i<count),'index')
 ok(Array.isArray(bounds)&&bounds.length===count,'bounds')
 bounds=Array.from(bounds,b=>{
  ok(vec(b,2)&&b[0]>=0&&b[1]>=0,'extent')
  return Array.from(b)
 })
 const inspect=current=>{
  const distances=[]
  let start=0
  for(const i of order){
   const [x,y,k]=current[i]
   distances.push(x-k*bounds[i][0]-start)
   start=x+k*bounds[i][1]
  }
  distances.push(width-start)
  return {left:distances[0],right:distances[count],between:distances.slice(1,count)}
 }
 ok(Array.isArray(plans)&&plans.length>=2,'plans')
 let clearance=Infinity
 const poses=Array.from(plans,row=>{
  ok(Array.isArray(row)&&row.length===count,'pose')
  const copy=Array.from(row,v=>{ok(vec(v,3)&&v[2]>0,'position');return Array.from(v)})
  const s=inspect(copy)
  ok(s.left>=margin&&s.right>=margin,'clipped')
  ok(s.between.every(v=>v>=gap),'overlap')
  clearance=Math.min(clearance,...s.between)
  return copy
 })
 function at(weights){
  ok(vec(weights,poses.length)&&weights.every(x=>x>=0),'weights')
  const sum=weights.reduce((a,x)=>a+x,0)
  ok(Math.abs(sum-1)<1e-5,'weights must sum to one')
  const cast=bounds.map((_,i)=>[0,1,2].map(c=>poses.reduce((v,p,k)=>v+(weights[k]/sum)*p[i][c],0)))
  return {cast,clearance:inspect(cast)}
 }
 return Object.freeze({at,clearance})
}
// Moving discs in a 2D projection. Resolve near meetings by moving both parts.
// Deliberate overlaps and exactly co-located centres require an authored route.
// This bounded iteration returns unresolved pairs instead of asserting clearance.
function crossing({width,plans,reach=Math.min(width*.078,44),shrink=.46}){
 const ok=(x,m)=>{if(!x)throw new RangeError('Lanes.crossing: '+m)}
 ok(Number.isFinite(width)&&width>0&&Number.isFinite(reach)&&reach>0,'size')
 ok(Number.isFinite(shrink)&&shrink>=0&&shrink<1,'shrink')
 ok(Array.isArray(plans)&&plans.length>=2&&Array.isArray(plans[0])&&plans[0].length>=2,'plans')
 const count=plans[0].length
 const poses=Array.from(plans,p=>{
  ok(Array.isArray(p)&&p.length===count,'actor count')
  return Array.from(p,q=>{
   ok(Array.isArray(q)&&(q.length===3||q.length===4)&&Array.from(q).every(Number.isFinite),'pose')
   const [x,y,r,t=0]=q
   ok(r>0&&r*2<width&&t>=0&&t<=1,'radius or state')
   return [x,y,r,t]
  })
 })
 const soften=(v,z)=>v<=-z?0:v>=z?v:(v+z)**2/(4*z)
 function at(w){
  ok(Array.isArray(w)&&w.length===poses.length&&Array.from(w).every(x=>Number.isFinite(x)&&x>=0),'weights')
  const sum=w.reduce((a,b)=>a+b,0)
  ok(Math.abs(sum-1)<1e-6,'weights must sum to one')
  const weights=w.map(x=>x/sum)
  const rows=poses[0].map((q,j)=>{
   const [x,y,r,t]=q.map((_,d)=>weights.reduce((v,k,h)=>v+k*poses[h][j][d],0))
   const variance=weights.reduce((v,k,h)=>v+k*((poses[h][j][0]-x)**2+(poses[h][j][1]-y)**2),0)
   const motion=variance/(variance+reach**2),f=4*t*(1-t)
   return [x,y,r*(1-.22*f)*(1-shrink*motion),motion]
  })
  const pairs=fn=>{for(let j=0;j<count;j++)for(let k=j+1;k<count;k++){
   const a=rows[j],b=rows[k],dx=b[0]-a[0],dy=b[1]-a[1]
   fn(j,k,a,b,dx,dy,Math.hypot(dx,dy))
  }}
  for(let step=0;step<5;step++){
   const shift=rows.map(()=>[0,0])
   pairs((j,k,a,b,dx,dy,d)=>{
    const need=.994*(a[2]+b[2]),offset=soften(need-d,.045*need)
    if(offset<=0)return
    const u=(.11+a[3])/(.22+a[3]+b[3]),f=offset/Math.max(d,.001)
    shift[j][0]-=dx*f*u;shift[j][1]-=dy*f*u
    shift[k][0]+=dx*f*(1-u);shift[k][1]+=dy*f*(1-u)
   })
   rows.forEach((a,j)=>{
    a[0]+=shift[j][0];a[1]+=shift[j][1]
    a[1]+=soften(a[2]+1.8-a[1],1)
    a[0]+=soften(a[2]+.5-a[0],1)-soften(a[0]+a[2]+.5-width,1)
   })
  }
  const unresolved=[]
  pairs((j,k,a,b,dx,dy,d)=>{if(d<a[2]+b[2])unresolved.push([j,k,d-a[2]-b[2]])})
  ok(rows.every(v=>v.every(Number.isFinite)),'nonfinite projection')
  return {cast:rows,unresolved}
 }
 return Object.freeze({at})
}
const api=Object.freeze({create,crossing})
if(typeof module!=='undefined'&&module.exports)module.exports=api
else root.OmegaLanes=api
})(globalThis)
