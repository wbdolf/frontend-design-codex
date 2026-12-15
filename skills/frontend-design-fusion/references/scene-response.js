// Seconds and consistent spatial units. Linear or small-angle approximations only.
;(function(root){
 const finite=(...xs)=>{if(!xs.every(Number.isFinite))throw new RangeError('finite inputs required')}
 function oscillator(x,v,target,hz,zeta,dt){
  finite(x,v,target,hz,zeta,dt)
  if(hz<=0||zeta<0||zeta>1||dt<0)throw new RangeError('positive Hz, damping ratio 0..1, nonnegative seconds')
  if(!dt)return {x,v}
  const w=2*Math.PI*hz,a=w*zeta,k=w*Math.sqrt(1-zeta*zeta),r=x-target
  const e=Math.exp(-a*dt),c=Math.cos(k*dt),s=k===0?dt:Math.sin(k*dt)/k
  return {x:target+e*(r*c+(v+a*r)*s),v:e*(v*c-(w*w*r+a*v)*s)}
 }
 function arrival(age,distance,speed,reach){
  finite(age,distance,speed,reach)
  if(distance<0||speed<=0||reach<=0)throw new RangeError('invalid propagation')
  const t=age-distance/speed,q=Math.max(0,1-distance/reach)
  return {localTime:Math.max(0,t),gain:t<0?0:q*q*(3-2*q)}
 }
 function view(x,y,u,v,scale){
  finite(x,y,u,v,scale)
  if(scale<=0)throw new RangeError('positive scale')
  return {project:(a,b)=>[u+(a-x)*scale,v+(b-y)*scale],pick:(a,b)=>[x+(a-u)/scale,y+(b-v)/scale]}
 }
 const api={oscillator,arrival,view}
 if(typeof module!=='undefined'&&module.exports)module.exports=api
 else root.SceneResponse=api
})(globalThis)
