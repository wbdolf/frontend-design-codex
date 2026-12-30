// Critically damped motion for one continuous subject. Units: seconds, units/sec.
// The owner drives the clock. No implicit timers, completion callbacks or DOM.
;(function(api){
  if(typeof module==='object'&&module.exports)module.exports=api
  else (globalThis.Fusion ||= {}).settle=api
})((()=>{
  'use strict'
  function track(initial,{omega=14,epsilon=.0001}={}){
    if(![omega,epsilon].every(v=>Number.isFinite(v)&&v>0))throw RangeError('positive tuning')
    const keys=Object.keys(initial)
    function read(o){
      if(!keys.length||Object.keys(o).length!==keys.length||
         keys.some(k=>!Object.hasOwn(o,k)||!Number.isFinite(o[k])))throw Error('same finite channels required')
      return {...o}
    }
    const zero=()=>Object.fromEntries(keys.map(k=>[k,0]))
    let x=read(initial),v=zero(),goal=read(initial),held=false,reduced=false
    function sample(){
      return {value:{...x},velocity:{...v},held,rest:keys.every(k=>x[k]===goal[k]&&v[k]===0)}
    }
    function finish(){x={...goal};v=zero();return sample()}
    function aim(to){goal=read(to);return reduced?finish():sample()}
    // Direct manipulation owns the exact displayed value. Optional release speed.
    function take(at,speed=zero()){
      const next=read(at),nextV=read(speed)
      goal={...next};x=next;v=reduced?zero():nextV;return sample()
    }
    function step(dt){
      if(!Number.isFinite(dt)||dt<0)throw RangeError('elapsed seconds')
      if(held||!dt)return sample()
      const d=Math.exp(-omega*dt)
      if(!d)return finish()
      for(const k of keys){
        const offset=x[k]-goal[k],s=v[k]+omega*offset
        x[k]=goal[k]+(offset+s*dt)*d
        v[k]=(v[k]-omega*s*dt)*d
        if(Math.abs(x[k]-goal[k])<=epsilon&&Math.abs(v[k])<=epsilon*omega){x[k]=goal[k];v[k]=0}
      }
      return sample()
    }
    return Object.freeze({sample,aim,take,step,finish,
      hold(on){held=!!on;return sample()},
      reduce(on){reduced=!!on;return reduced?finish():sample()}})
  }
  return Object.freeze({track})
})())
