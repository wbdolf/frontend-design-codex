/* Original ribbed surface. Use locally drawn monochrome masks on the two inclined faces.
 * Each face has its own printed albedo, normal, incident light and ridge occlusion.
 * Preview only. Reflectance and scattering are illustrative, not a print calibration. */
;(function(root){
'use strict'
const vertex=`#version 300 es
out vec2 uv;
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 uv=p;
 gl_Position=vec4(p*2.0-1.0,0.,1.);
}`
const fragment=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D leftSide;
uniform sampler2D rightSide;
uniform float tilt;
uniform float ridges;
uniform float pixels;
uniform vec3 inkA;
uniform vec3 inkB;
uniform vec3 stock;
float hsh(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yzx+19.19);
 return fract((q.x+q.y)*q.z);
}
float height(vec2 pos){
 vec2 signs=vec2(texture(leftSide,pos).r,texture(rightSide,pos).r);
 return .04*signs.x+.04*signs.y;
}
vec3 facet(float dir,vec2 pos,vec3 l,float u,vec2 warp){
 float side=dir*.87+warp.x; // slope in the direction of incidence
 vec3 n=normalize(vec3(side,warp.y,1.));
 float incidence=clamp(dot(n,l),0.,1.);
 float c=dir<0.?texture(leftSide,pos).r:texture(rightSide,pos).r;
 float away=max(0.,-l.x*dir);
 float occluded=smoothstep(.0,.24,min(1.,u)-max(0.,(away*.78-l.z)*2.));
 float sheen=pow(max(0.,dot(n,normalize(l+vec3(0,0,1)))),38.);
 vec3 base=mix(stock,dir<0.?inkA:inkB,c);
 return base*(.017+.984*incidence*(.30+.7*occluded))+.06*sheen*(1.-c*.8);
}
void main(){
 vec2 pos=vec2(uv.x,1.-uv.y);
 float grain=hsh(floor(pos*pixels*1.55))-.5;
 vec2 da=vec2(1.25/pixels,0);
 float q=ridges*(pos.x+.12*pos.y);
 float d=fract(q);float dir=step(.5,d)*2.-1.;
 vec2 warp=vec2(height(pos-da)-height(pos+da),height(pos-da.yx)-height(pos+da.yx))*10.;
 warp+=vec2(.011*sin(q*8.)+grain*.11,.015*sin(pos.y*325.)+grain*.1);
 vec3 light=normalize(vec3(tilt*1.44,.2,.87));
 float u=1.-abs(2.*d-1.);
 vec3 a=facet(-1.,pos,light,u,warp);
 vec3 b=facet(1.,pos,light,u,warp);
 float beam=1.38+.55*abs(tilt);
 float relief=.065+.11*abs(tilt);
 vec3 both=(a+b)*beam*.54;
 vec3 surface=mix(both,dir<0.?a:b,relief);
 float rim=smoothstep(.82,1.,u)-smoothstep(.84,1.,1.-u);
 surface+=.045*rim+grain*.054;
 surface*=1.04-.13*dot(pos-.5,pos-.5);
 surface*=.966+.068*exp(-7.*pow(abs((pos.x-.5)-tilt*.23),2.));
 color=vec4(surface,1.);
}`
function requireIt(test,message){if(!test)throw Error(message)}
function Ridge(target,{ridges=53,stock=[.98,.938,.818],inkA=[.075,.093,.12],inkB=[.72,.12,.032],size=720}={}){
 requireIt(Number.isInteger(size)&&size>=96&&size<=2048,'Resolution between 96 and 2048')
 requireIt(Number.isInteger(ridges)&&ridges>=4&&ridges<=size/3,'Invalid relief spacing')
 for(let col of [stock,inkA,inkB])requireIt(Array.isArray(col)&&col.length===3&&[...col].every(t=>Number.isFinite(t)&&t>=0&&t<=1),'RGB triplet')
 const gl=target.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true,depth:false})
 requireIt(gl,'WebGL2 is required')
 target.width=target.height=size
 let resources,closed=false,latest=0,cache=null
 const lost=e=>e.preventDefault()
 const restore=()=>{if(!closed){init();if(cache){upload(...cache);expose(latest)}}}
 function shader(kind,src){
  const id=gl.createShader(kind)
  gl.shaderSource(id,src);gl.compileShader(id)
  if(!gl.getShaderParameter(id,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(id))
  return id
 }
 function init(){
  const v=shader(gl.VERTEX_SHADER,vertex),f=shader(gl.FRAGMENT_SHADER,fragment)
  const p=gl.createProgram()
  gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p);gl.viewport(0,0,size,size)
  const loc=k=>gl.getUniformLocation(p,k)
  gl.uniform1f(loc('ridges'),ridges);gl.uniform1f(loc('pixels'),size)
  for(const [k,c] of Object.entries({inkA,inkB,stock}))gl.uniform3fv(loc(k),c)
  const tex=['leftSide','rightSide'].map((name,i)=>{
   const tx=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tx)
   gl.uniform1i(loc(name),i)
   for(let a of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,a,gl.LINEAR)
   for(let a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE)
   return tx
  })
  resources={p,tex,tilt:loc('tilt')}
 }
 function upload(a,b){
  requireIt(!closed&&a?.width>0&&b?.width>0&&a?.height>0&&b?.height>0,'Provide two complete masks')
  cache=[a,b];if(gl.isContextLost())return
  cache.forEach((s,i)=>{
   gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,resources.tex[i])
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,s)
  })
 }
 function expose(x){
  requireIt(!closed&&cache&&Number.isFinite(x)&&x>=-1&&x<=1,'Upload masks and use a lamp position in [-1,1]')
  latest=x;if(gl.isContextLost())return false
  gl.useProgram(resources.p);gl.uniform1f(resources.tilt,x);gl.drawArrays(gl.TRIANGLES,0,3)
  return true
 }
 function close(){
  if(closed)return
  closed=true;target.removeEventListener('webglcontextlost',lost);target.removeEventListener('webglcontextrestored',restore)
  for(const tx of resources.tex)gl.deleteTexture(tx)
  gl.deleteProgram(resources.p);cache=null
 }
 init();target.addEventListener('webglcontextlost',lost);target.addEventListener('webglcontextrestored',restore)
 return Object.freeze({upload,expose,close})
}
if(typeof module==='object'&&module.exports)module.exports=Ridge
else root.OmegaRidge=Ridge
})(globalThis)
