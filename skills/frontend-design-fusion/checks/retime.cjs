'use strict'
const A=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),{create}=require('../kit/retime.js')
let shared=[[0,0],[0,5]]
function pose(x){
 const u=Math.max(0,Math.min(1,(x-1.27)/.35))
 shared[0][0]=x*8;shared[1][1]=u*u*(3-2*u)*120
 return shared
}
const stops=[0,1,2],c=create(pose,stops)
const near=(x,y,e=1e-8)=>A(Math.abs(x-y)<=e,[x,y])
for(const v of stops)A.equal(c.at(v),v)
A(c.lengths[1]>120&&Object.isFrozen(c.lengths))
const t=1,h=1e-6
near((c.at(t)-c.at(t-h))/h,(c.at(t+h)-c.at(t))/h,.001)
for(let i=-300;i<=2300;i++)A(c.at(i/1000)<c.at((i+1)/1000))
const peak=f=>Math.max(...Array.from({length:60},(_,i)=>Math.abs(pose(f(1+(i+1)/60))[1][1]-pose(f(1+i/60))[1][1])))
A(peak(c.at)<.46*peak(x=>x))
for(const p of [create(()=>[[2,2]],[-2,-1,5]),create(pose,stops,{strength:0})])for(const x of [-3,-1,.33,1.78,2.2])near(p.at(x),x)
for(const args of [[null],[pose,[0,0]],[pose,[0,Infinity]],[pose,[0]],[pose,stops,{strength:1}],[pose,stops,{samples:2}],[()=>[]],[()=>[[0,NaN]]],[x=>x?[[1,2]]:[[1,2],[1,3]]]])A.throws(()=>create(...args))
A.throws(()=>c.at(NaN))
const box={};vm.runInNewContext(fs.readFileSync(require.resolve('../kit/retime.js'),'utf8'),box)
near(box.OmegaRetime.create(pose,stops).at(1.6),c.at(1.6))
console.log('retime: projected travel, shared coordinates, monotone, exact stops, velocities, invalid input, browser globals',peak(x=>x),peak(c.at))
