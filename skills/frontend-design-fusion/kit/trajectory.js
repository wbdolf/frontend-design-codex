// Critically damped scalar. Units are seconds for velocity, ms for timestamps.
function trajectory(x,t,w=10){
 if(![x,t,w].every(Number.isFinite)||w<=0)throw RangeError()
 let v=0,target=x
 function sample(now){
  if(!Number.isFinite(now)||now<t)throw RangeError()
  let h=(now-t)/1000,d=x-target,b=v+w*d,e=Math.exp(-w*h)
  if(h){x=target+(d+b*h)*e;v=(v-w*b*h)*e;t=now}
  return {x,v,target}
 }
 return {sample,to(y,now,instant=false){
  if(!Number.isFinite(y))throw RangeError()
  sample(now);target=y
  if(instant){x=y;v=0}
  return sample(now)
 }}
}
if(typeof module!=='undefined')module.exports=trajectory
