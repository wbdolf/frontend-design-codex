'use strict'
const assert=require('node:assert/strict'),{responsive}=require('../kit/director.js')
for(const hz of [24,30,50,60,90,120,144]){
 const c=responsive(0,{spanPx:240})
 for(let i=0;i<500;i++){
   const a=c.sample(),b=c.aim(i%2===0?1:0)
   assert.deepEqual([a.x,a.v,a.a],[b.x,b.v,b.a])
   for(let j=0;j<2+i%13;j++){
    const s=c.advance(1/hz)
    assert(s.x>=0&&s.x<=1&&s.rate>0&&Number.isFinite(s.a))
   }
 }
 c.aim(1);const paused=c.pause();assert.deepEqual(c.advance(10),paused);c.resume()
 c.hold(7);c.drag(7,.3);assert.equal(c.release(6,1).held,true)
 c.aim(.55);c.release(7,0);assert.equal(c.advance(3).x,.55)
 c.reduce(true);assert.equal(c.aim(.22).x,.22)
}
for(const opts of [{spanPx:0},{spanPx:Infinity}])assert.throws(()=>responsive(0,opts))
const c=responsive(0);assert.throws(()=>c.advance(NaN))
console.log('Responsive: 7 rates, 3500 retargets, pause, drag, stale release and reduced motion passed')
