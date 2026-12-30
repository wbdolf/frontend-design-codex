const a=require('node:assert/strict'),{follow,clock,chain}=require('../kit/dynamics.js')
const near=(u,v,e=1e-8)=>a(Math.abs(u-v)<e,u+' vs '+v)
for(const hz of [24,30,60,90,120,144]){
 const z=follow(0),ref=follow(0);z.aim(1);ref.aim(1)
 for(let i=0;i<hz/2;i++)z.advance(1/hz)
 const exact=ref.advance(.5)
 for(const k of ['x','v','a'])near(z.sample()[k],exact[k])
 let integral=0;const c=clock(h=>integral+=h)
 for(let i=0;i<hz;i++)c.advance(1/hz)
 near(integral,1);const pause=c.advance(5);a.equal(pause.count,12);near(pause.dropped,4.9)
}
const z=follow(.4)
for(let i=0;i<2000;i++){
 const prev=z.advance((i%17+1)/650)
 const now=z.aim((i%7)/6)
 for(const k of ['x','v','a'])a.equal(prev[k],now[k])
 a(now.x>=0&&now.x<=1)
}
z.aim(1);z.advance(3);a(z.resting());z.reduce(true);a.equal(z.aim(.25).x,.25)
a.throws(()=>z.advance(-.01));a.throws(()=>clock(()=>{},{limit:0}))
for(const side of [-1,1])for(const l of [1,2])for(const end of [[0,0],[.24,.73],[3,5],[-1,0]]){
 const {joint:[x,y],tip:[tx,ty]}=chain([0,0],end,1,l,{side})
 near(Math.hypot(x,y),1);near(Math.hypot(tx-x,ty-y),l)
}
console.log('6 rates, pause limit, 2000 C2 retargets and 16 limb configurations passed')
