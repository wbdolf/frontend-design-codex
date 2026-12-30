'use strict'
const A=require('node:assert/strict'),fs=require('fs'),vm=require('vm')
const {create}=require('../kit/lanes.js')
const scene=small=>{
 const plans=Array.from([0,1,2],(_,key)=>[0,1,2].map(i=>{
  let x=(small?[490,785,188]:[703,856,549])[i]+(small?32:12)*(key===2)-(small?42:14)*(key===1)
  let k=(small?1.26:.765)+(small?.56:.32)*(i===key),y=(small?530:186)+(small?47:28)*(key===i)-.035*(x-500)
  return [x,y,k]
 }))
 return {width:1000,margin:12,gap:20,order:[2,0,1],bounds:[[55,55],[63,53],[56,56]],plans}
}
for(let small of [true,false]){
 let plan=scene(small),arr=create(plan)
 A(arr.clearance>20)
 let n=0,worst=Infinity
 for(let a=0;a<=100;a++)for(let b=0;b<=100-a;b++){
  const q=[a,b,100-a-b].map(x=>x*.01),{cast,clearance:c}=arr.at(q)
  A(c.left>=12&&c.right>=12);worst=Math.min(worst,...c.between);n++
  for(let i=0;i<3;i++){
   const x=(small?[490,785,188]:[703,856,549])[i]+(small?32:12)*q[2]-(small?42:14)*q[1]
   A(Math.abs(x-cast[i][0])<1e-10)
  }
 }
 A(Math.abs(worst-arr.clearance)<1e-9)
 A.deepEqual(arr.at([1,0,0]).cast,plan.plans[0])
 plan.plans[0][1][0]=-1000;plan.bounds[0][0]=900;plan.order.reverse()
 A.deepEqual(arr.at([1,0,0]).cast,scene(small).plans[0])
 for(let f of [[],[1,-.01,.01],[0,0,0],[1,0,NaN],[.8,.5,0],[1,0,Infinity],new Array(3)])A.throws(()=>arr.at(f),RangeError)
 for(let item of [{order:[1,0,2]},{order:[0,1,1]},{order:[0,1,8]},{gap:801},{width:240},{margin:NaN},{bounds:[[6,5],[4,9]]},{plans:[[],[]]}])A.throws(()=>create({...scene(small),...item}),RangeError)
 console.log(small?'narrow':'wide',n,worst)
}
const browser={};vm.runInNewContext(fs.readFileSync(__dirname+'/../kit/lanes.js','utf8'),browser)
A(browser.OmegaLanes.create(scene(true)).at([0,1,0]).clearance.right>12)
console.log('runtime exports, bad inputs, copied endpoints, dense affine interpolation OK')
{
 const {crossing}=require('../kit/lanes.js')
 const plans=[[[60,55,15],[150,60,18],[230,67,15]],[[200,54,16],[70,99,19],[231,91,16]]]
 const q={plans,width:288},move=crossing(q)
 for(let end of [0,1]){
  const row=move.at([1-end,end]);A.deepEqual(row.cast.map(p=>p.slice(0,3)),plans[end]);A.equal(row.unresolved.length,0)
 }
 for(let i=0;i<=250;i++){
  const state=move.at([i/250,1-i/250])
  A.deepEqual(state,move.at([i/250,1-i/250]))
  for(const [x,y,r,t]of state.cast)A(x>=r && x<=288-r && y>=r && r>0 && t>=0 && t<=1)
 }
 const reverse=crossing({width:120,plans:[[[40,25,8],[80,25,8]],[[80,25,8],[40,25,8]]]})
 A.equal(reverse.at([.5,.5]).unresolved.length,1)
 for(const a of [{width:0},{reach:Infinity},{shrink:1},{plans:[[],[]]},{plans:[[[2,2,0],[2,3,1]],[[1,1,2]]]}])A.throws(()=>crossing({...q,...a}),RangeError)
 for(const vec of [[1],[.5,1],[NaN,0],[-.1,1.1],new Array(2)])A.throws(()=>move.at(vec),RangeError)
 const initial=move.at([.25,.75]);plans[0][1][0]=10;A.deepEqual(move.at([.25,.75]),initial)
 A.equal(browser.OmegaLanes.crossing(q).at([1,0]).cast.length,3)
 console.log('crossing: bounds, error states, 251 on-path samples, explicit exact collision')
}
