'use strict'
const C=require('../kit/cue.js'),A=require('node:assert/strict')
const opts={manual:true,scale:[200,1],slewLimit:[3,1250],response:58}
const make=(o=opts)=>C([0,300],()=>{},o)
const physics=s=>[s.x,s.v,s.a]
const expectSame=(a,b)=>A.deepEqual(physics(a),physics(b))
let seed=296086
const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
let steps=0,diff=0
for(const response of [1,32,44,58,240]){
 const o={...opts,response},a=make(o),b=make(o)
 for(let i=0;i<400;i++){
  const before=a.sample(),x=[2*rnd(),300+960*rnd()]
  const s=a.to(x);b.to(x);expectSame(s,before)
  A.deepEqual(a.to([0,300],s.id-1),s)
  A.deepEqual(a.settle(s.id-1),s)
  const dt=rnd()*70
  const y=a.advance(dt); b.advance(dt*.21);b.advance(dt*.62);const z=b.advance(dt*.17)
  for(let k=0;k<2;k++){
   A(y.x[k]>=[0,300][k]-1e-8&&y.x[k]<=[2,1260][k]+1e-8)
   A(Math.abs(y.v[k])<=opts.slewLimit[k]+1e-7)
   for(const key of ['x','v','a']){
    const d=Math.abs(z[key][k]-y[key][k])
    if(key==='x')diff=Math.max(diff,d)
    A(d<1e-6,key+' '+d)
   }
  }
  steps++
 }
 const q=a.advance(1e6)
 A(q.resting);A.deepEqual(q.x,q.target)
}
const test=make();let q=test.to([2,1260]);test.advance(10)
const p=test.pause();A.deepEqual(test.advance(90000),p);test.resume();test.advance(7);A.notDeepEqual(test.sample().x,p.x);test.reduce(true);A(test.sample().resting)
q=test.to([0,300]);A(q.resting&&q.reduced);test.reduce(false);q=test.to([1,399]);test.close();A.deepEqual(test.advance(330),q)
for(const x of [0,-4,Infinity,NaN,null,'2',241])A.throws(()=>make({...opts,response:x}))
for(const x of [0,-4,Infinity,NaN,'2',[],[3,0],[1]])A.throws(()=>make({...opts,slewLimit:x}))
A.throws(()=>make({...opts,speedLimit:80}))
const z=make({...opts,slewLimit:1e-311});A.throws(()=>z.to([1,1260]));A.deepEqual(z.sample().x,[0,300])
let k=C([0],()=>{},{manual:true,slewLimit:3,scale:700,response:44})
k.to([2])
for(let t=0;t<98;t++){
 const q=k.advance(1000/60)
 A(q.x[0]>=-1e-10&&q.x[0]<=2+1e-10);A(Math.abs(q.v[0])<3+1e-8)
}
A(k.sample().resting)
console.log('bounded C2 guide',steps,'retargets. max partition delta',diff)
