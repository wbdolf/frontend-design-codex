// Parallel planes. Coordinates grow right, down, and away from the viewer.
;(function(root){
 function check(...args){if(!args.every(Number.isFinite))throw RangeError('finite coordinates required')}
 function frame({anchor,screen,scale,focal,near=1}){
  const [ax,ay,az]=anchor,[u,v]=screen
  check(ax,ay,az,u,v,scale,focal,near)
  const depth=focal/scale
  check(depth)
  if(scale<=0||focal<=0||near<=0||depth<near)throw RangeError('invalid view')
  const z0=az-depth
  check(z0)
  function project(x,y,z){
   check(x,y,z)
   const distance=(z-az)+depth
   if(distance<near)return null
   const k=focal/distance,px=u+(x-ax)*k,py=v+(y-ay)*k
   check(k,px,py,distance)
   return {x:px,y:py,scale:k,distance}
  }
  function pick(x,y,z){
   check(x,y,z)
   const p=project(ax,ay,z)
   if(!p)return null
   const wx=ax+(x-u)/p.scale,wy=ay+(y-v)/p.scale
   check(wx,wy)
   return [wx,wy,z]
  }
  return {z0,project,pick}
 }
 // Shape-preserving piecewise cubic interpolation with resting end points.
 function track(keys){
  if(!Array.isArray(keys)||keys.length<2)throw RangeError('at least two keys')
  const points=Array.from(keys,k=>{
   if(!Array.isArray(k)||k.length!==2)throw TypeError('expected [position,value]')
   check(...k);return [...k]
  })
  const slope=[],tangent=points.map(()=>0)
  for(let i=1;i<points.length;i++){
   let step=points[i][0]-points[i-1][0]
   if(!(step>0))throw RangeError('increasing positions required')
   let rate=(points[i][1]-points[i-1][1])/step
   check(step,rate);slope.push(rate)
   if(i>1&&Math.sign(rate)===Math.sign(slope[i-2])&&rate!==0){
    let a=Math.min(Math.abs(rate),Math.abs(slope[i-2])),b=Math.max(Math.abs(rate),Math.abs(slope[i-2]))
    tangent[i-1]=Math.sign(rate)*a*(2/(1+a/b))
    check(tangent[i-1])
   }
  }
  return p=>{
   check(p)
   if(p<=points[0][0])return points[0][1]
   for(let i=1;i<points.length;i++)if(p<=points[i][0]){
    const [x,a]=points[i-1],[y,b]=points[i],h=y-x,t=(p-x)/h,s=1-t
    if(!s)return b
    const value=a+(b-a)*t*t*(3-2*t)+h*t*s*(s*tangent[i-1]-t*tangent[i])
    check(value)
    return value
   }
   return points[points.length-1][1]
  }
 }
 const api={frame,track}
 if(typeof module!=='undefined'&&module.exports)module.exports=api
 else root.FramedView=api
})(globalThis)
