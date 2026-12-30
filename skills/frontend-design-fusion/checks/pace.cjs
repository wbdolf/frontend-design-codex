'use strict'
const assert=require('node:assert/strict'),Cue=require('../kit/cue.js')
const p=(v)=>Math.hypot(v[0]/1030,v[1]/3.2)
const opts={speedLimit:[1030,3.2],scale:[.62,148],frameCap:19,manual:true}
const seq=[[1260,1.3],[900,.5],[320,-1.55],[540,.33],[1200,0],[860,.09],[300,0]]
let count=0,max=0,jumps=0,maxDv=0,maxDa=0
const d=(a,b)=>a.map((v,i)=>v-b[i])
function manual(){
 for (let rate of [8,12,15,24,30,50,60,80,90,120,144]){
  let N=0
  const cue=Cue([300,0],()=>N++,opts)
  let step=1000/rate
  for(let i=0;i<350;i++){
   const a=cue.sample(),b=cue.to(seq[(i*13)%seq.length])
   for (let f of ['x','v','a'])assert.deepEqual(b[f],a[f])
   jumps++
   for(let j=0;j<1+i%6;j++){
    const old=cue.sample(),n=N,c=cue.advance(step)
    assert.equal(N,n+1)
    assert(p(c.v)<1.000001)
    assert(Number.isFinite(c.a[0]+c.a[1]))
    max=Math.max(max,p(d(c.x,old.x))*1000/step)
    count++
   }
  }
  cue.to([300,0]);for(let i=0;i<rate*3;i++)cue.advance(step)
  assert(cue.sample().resting);assert.deepEqual(cue.sample().x,[300,0])
  cue.close()
 }
 assert(max<1.02)
}
function derivatives(){
 const cue=Cue([300,0],()=>{},opts)
 for(let n=0;n<7;n++){
  cue.to(seq[n])
  for(let i=0;i<120;i++){
   const b=cue.advance(2),dt=1e-5,c=cue.advance(dt)
   if(c.resting||b.resting)continue
   for (const j of [0,1]){
    const diff=Math.abs((c.x[j]-b.x[j])*1000/dt-b.v[j]),diff2=Math.abs((c.v[j]-b.v[j])*1000/dt-b.a[j])
    maxDv=Math.max(maxDv,diff);maxDa=Math.max(maxDa,diff2)
   }
  }
 }
 assert(maxDv<.003);assert(maxDa<.5)
}
function lifecycle(){
 let callbacks=new Map(),num=0,visible=new Map()
 const saved=global.document
 const {readFileSync}=require('node:fs'),vm=require('node:vm')
 const media={matches:false,addEventListener(k,f){this.f=f},removeEventListener(){}}
 const doc={hidden:false,addEventListener(k,f){visible.set(k,f)},removeEventListener(k){visible.delete(k)}}
 const ctx=vm.createContext({document:doc,matchMedia:()=>media,requestAnimationFrame(f){callbacks.set(++num,f);return num},cancelAnimationFrame(id){callbacks.delete(id)}})
 vm.runInContext(readFileSync(require.resolve('../kit/cue.js'),'utf8'),ctx)
 const cue=ctx.OmegaCue([300,0],()=>{},{...opts,manual:false})
 function advance(t){const copy=[...callbacks.values()];callbacks.clear();copy.forEach(f=>f(t))}
 cue.to([1260,0])
 advance(40);advance(130);const s=cue.sample()
 let old=s
 for(let i=0;i<8;i++){advance(180+i*100);const v=cue.sample();assert(p(d(v.x,old.x))<=.0195);old=v}
 doc.hidden=true;visible.get('visibilitychange')();advance(12000);assert.equal(cue.sample().x[0],old.x[0]);doc.hidden=false;visible.get('visibilitychange')();advance(13000);assert.equal(cue.sample().x[0],old.x[0])
 cue.reduce(true);assert.equal(cue.sample().x[0],1260)
 cue.reduce(false);cue.to([320,0]);media.matches=true;media.f();assert.equal(cue.sample().x[0],320)
 cue.close();assert.equal(callbacks.size,0)
}
manual();derivatives();lifecycle()
assert.throws(()=>Cue([0],()=>{},{speedLimit:0}));assert.throws(()=>Cue([0],()=>{},{speedLimit:[1,3]}))
assert.throws(()=>Cue([0],()=>{},{frameCap:-2}))
console.log({jumps,count,max,maxDv,maxDa,stalls:'pass'})
