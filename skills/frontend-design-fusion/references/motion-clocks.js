// Optional, dependency-free model. Pass monotonic milliseconds; read seconds.
// RAF and drawing belong to the caller. Never use for business deadlines.
function createMotionClocks({duration,ambient=false}={}){
  if(!Number.isFinite(duration)||duration<=0)throw RangeError('duration must be positive seconds')
  let last=null,story=0,world=0,tail=0,playing=false,paused=false,hidden=false,reduced=false
  function sample(now,action='tick',value){
    if(!Number.isFinite(now)||(last!==null&&now<last))throw RangeError('monotonic timestamp required')
    if(!['tick','seek','play','pauseStory','pauseAll','resume','hide','show','reduce','tail','ambient'].includes(action))throw TypeError('unknown action')
    if(['seek','tail'].includes(action)&&!Number.isFinite(value))throw TypeError('numeric value required')
    if(['reduce','ambient'].includes(action)&&typeof value!=='boolean')throw TypeError('boolean value required')
    const elapsed=last===null?0:(now-last)/1000
    last=now
    let dt=0
    if(!hidden&&!paused&&!reduced){
      if(playing)story=Math.min(duration,story+elapsed)
      if(ambient)world+=elapsed
      if(tail>0){dt=Math.min(elapsed,tail);tail=Math.max(0,tail-elapsed)}
    }
    if(story>=duration)playing=false
    switch(action){
      case 'seek':story=Math.min(duration,Math.max(0,value));playing=false;tail=0;dt=0;break
      case 'play':if(!reduced){if(story>=duration)story=0;playing=true;paused=false}break
      case 'pauseStory':playing=false;break
      case 'pauseAll':paused=true;break
      case 'resume':paused=false;break
      case 'hide':hidden=true;break
      case 'show':hidden=false;break
      case 'reduce':reduced=value;if(reduced){playing=false;tail=0;dt=0}break
      case 'tail':tail=reduced?0:Math.max(0,value);dt=0;break
      case 'ambient':ambient=value;break
    }
    const active=!hidden&&!paused&&!reduced
    return {story,world,tail,dt,playing:active&&playing,needsFrame:active&&(playing||ambient||tail>0)}
  }
  return sample
}
if(typeof module!=='undefined'&&module.exports)module.exports=createMotionClocks
