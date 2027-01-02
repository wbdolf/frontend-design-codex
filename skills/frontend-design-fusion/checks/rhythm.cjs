'use strict'
const {inspectPace}=require('../bin/rhythm.cjs'),assert=require('node:assert/strict')
const env={height:800,width:1280,range:1200}
function see(k){
 const frames=Array.from({length:30},(_,i)=>{
  const y=i*40
  const image=(id,a)=>({id,label:'subject '+id,cx:230,cy:y+340,w:320,h:360,style:'',opacity:a,area:a*.3,interior:true})
  const blend=Math.max(0,Math.min(1,(i-7)/12))
  const subjects=k==='hold'?[image(1,.4)]:k==='fade'?[image(1,1-blend),image(2,blend)]:k==='cut'?[image(i<14?1:2,1)]:k==='blank'?(i>9&&i<18?[]:[image(1,1)]):[]
  return {y,subjects}
 })
 return inspectPace(frames,env)
}
for(const choice of ['hold','none']){
 assert(!see(choice).episodes.length)
 assert(!see(choice).dips.length)
}
assert.equal(see('blank').dips.length,1)
assert.equal(see('cut').episodes[0].count,1)
assert(see('fade').episodes[0].count>=10)
assert(!see('fade').dips.length)
console.log('OK: no imagery, translucent hold, isolated switch, continuous empty interval, gradual exchange')
