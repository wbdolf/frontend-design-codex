const B=require('../kit/blocking.js'),A=require('node:assert/strict')
const a=[1,3],b=[9,3],q=(x,y)=>[x,y]
A.deepEqual(B.gap([5,1],1,a,b,1),{u:.5,near:[5,3],signed:0,gap:0})
A.equal(B.gap([-2,-1],2,a,b,1).gap,2)
A.equal(B.gap([9,1],.5,a,a,0).gap,Math.hypot(8,2)-.5)
A.equal(B.gap([9,1],.5,b,a,.5).gap,1)
A.equal(B.gap([6,3],2,a,b,2).signed,-4)
const bx=(x,y,width,height)=>({x,y,width,height})
A.equal(B.cover(bx(0,0,5,5),bx(4,4,2,2)),.25)
A.equal(B.cover(bx(0,0,5,5),bx(4,3,1,1)),1)
A.equal(B.cover(bx(0,0,5,5),bx(5,0,5,5)),0)
A.equal(B.phase(.49,[.5,.9]),0)
A.equal(B.phase(.5,[.5,.9]),1)
A.equal(B.phase(.91,[.5,.9]),2)
let dual=0
function scene(t){
 const L=q(35*Math.cos(t*9),30*t),R=q(L[0]+21,L[1]+32)
 const left=B.follow(t,a,L,[-2,-1,.56,.8]),right=B.follow(t,b,R,[.2,.4,1,2])
 return {left,right,gap:Math.min(...[left,right].map(h=>B.gap(h.point,0,L,R).gap))}
}
for(let i=0;i<=1000;i++){
 const t=i/1000,s=scene(t)
 A(s.left.held||s.right.held)
 A(s.gap<1e-12)
 if(s.left.held&&s.right.held)dual++
 A.deepEqual(scene(t),s)
}
A.equal(dual,161)
for(const t of [0,1]){
 const h=.00001,f=x=>B.span(0,1,x)
 A(Math.abs((f(t+h)-f(t-h))/(2*h))<1e-6)
 A(Math.abs((f(t+h)-2*f(t)+f(t-h))/h**2)<.002)
}
for(const bad of [()=>B.phase(3,[2,2]),()=>B.phase(NaN,[]),()=>B.follow(0,a,b,[1,1,1,2]),()=>B.follow(0,a,b,[0,1,2]),()=>B.gap(a,-1,b,b),()=>B.gap([0],0,b,b),()=>B.span(2,1,1),()=>B.cover(bx(0,0,0,1),bx(1,1,1,1))])A.throws(bad)
console.log('blocking: 1001 poses, 161 shared contacts, geometry, stage boundaries and errors passed')
