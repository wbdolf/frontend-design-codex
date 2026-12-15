// Unit-mass critically damped motion. Time is in seconds. The target can change
// during a frame without rewriting position or velocity. No timer owns the state.
;(function(scope){
 function spring(start=0,omega=20){
  if(!(Number.isFinite(start)&&Number.isFinite(omega)&&omega>0))throw new RangeError('spring')
  let x=start,v=0,target=x
  return {
   get x(){return x},get v(){return v},get target(){return target},
   get moving(){return x!==target || v!==0},
   to(value,snap=false){
    if(!Number.isFinite(value))throw new RangeError('target')
    target=value
    if(snap){x=target;v=0}
   },
   step(dt){
    if(!Number.isFinite(dt)||dt<0)throw new RangeError('seconds')
    if(!dt||!this.moving)return x
    const offset=x-target,impulse=v+omega*offset,decay=Math.exp(-dt*omega)
    x=target+(offset+impulse*dt)*decay
    v=(v-omega*impulse*dt)*decay
    if(Math.abs(x-target)<.0002&&Math.abs(v)<.004){x=target;v=0}
    return x
   }
  }
 }
 // Count only active frames. A single late frame cannot lower the resolution.
 function quality(){
  let level=0,total=0,late=0,healthy=0
  const scales=[1,.81,.65]
  return {
   get scale(){return scales[level]},
   reset(){total=late=healthy=0},
   sample(dt){
    if(!(dt>0&&Number.isFinite(dt)))return false
    if(dt>.0335)late++
    if(++total<30)return false
    const previous=level
    healthy=late<2?healthy+1:0
    if(late>=9)level=Math.min(scales.length-1,level+1)
    if(healthy>=4){level=Math.max(0,level-1);healthy=0}
    total=late=0
    return previous!==level
   }
  }
 }
 const api={spring,quality}
 if(typeof module==='object'&&module.exports)module.exports=api
 else scope.Flight=api
})(globalThis)
