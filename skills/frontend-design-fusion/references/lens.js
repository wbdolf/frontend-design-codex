// Offline, dependency-free pinhole camera. Coordinates are CSS pixels.
function fusionLens({eye,target,width,height,fov=Math.PI/3,near=.05,up=[0,1,0]}){
 const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
 const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
 function unit(v){const n=Math.hypot(...v);if(!Number.isFinite(n)||n<1e-10)throw Error('degenerate axis');return v.map(a=>a/n)}
 if(![width,height,near,fov].every(x=>Number.isFinite(x)&&x>0)||fov>=Math.PI)throw Error('invalid frustum')
 eye=eye.slice()
 const z=unit(sub(target,eye)),x=unit(cross(up,z)),y=cross(z,x),f=height*.5/Math.tan(fov*.5)
 const local=p=>[x,y,z].map(a=>dot(sub(p,eye),a))
 function project(p){let [u,v,d]=local(p);return d<near-1e-10?null:[width*.5+f*u/d,height*.5-f*v/d,d]}
 function ray(u,v){return unit(z.map((a,i)=>a+(x[i]*(u-width/2)+y[i]*(height/2-v))/f))}
 function clip(poly){
  let out=[]
  poly.forEach((p,i)=>{
   const q=poly[(i+1)%poly.length],a=local(p)[2]-near,b=local(q)[2]-near
   if(a>=0)out.push(p)
   if(a*b<0)out.push(p.map((v,k)=>v+(q[k]-v)*a/(a-b)))
  })
  return out
 }
 function pick(u,v,triangles){
  const d=ray(u,v);let hit=null
  triangles.forEach(([a,b,c],index)=>{
   const e=sub(b,a),g=sub(c,a),h=cross(d,g),det=dot(e,h)
   if(Math.abs(det)<1e-10)return
   const s=sub(eye,a),q=cross(s,e),i=dot(s,h)/det,j=dot(d,q)/det,t=dot(g,q)/det
   if(i<0||j<0||i+j>1||t*dot(d,z)<near||hit&&t>=hit.distance)return
   hit={index,distance:t,point:eye.map((v,k)=>v+d[k]*t)}
  })
  return hit
 }
 return {local,project,ray,clip,pick}
}
if(typeof module!=='undefined')module.exports={fusionLens}
