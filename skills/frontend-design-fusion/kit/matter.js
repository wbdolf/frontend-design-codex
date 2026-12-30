/* Geometry for source-driven art. Every point is expressed as a fraction of the input.
   Runs in a browser or from CommonJS. Never turns an inferred edge into an object label. */
;(function(api) {
  if(typeof module === 'object' && module.exports)module.exports=api
  else (globalThis.Fusion ||= {}).matter=api
})((()=>{
  'use strict'
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
  function grid(width,height,fn){
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||width*height>4000000)throw Error('Use a finite 2D grid up to four million samples.')
    const array=new Float32Array(width*height)
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      const k=j*width+i
      const v=typeof fn==='function'?fn(i/(width-1),j/(height-1),k):fn[k]
      if(!Number.isFinite(v))throw Error('A surface needs finite samples.')
      array[k]=v
    }
    function at(x,y){
      const X=clamp(x)*(width-1),Y=clamp(y)*(height-1),a=Math.min(width-2,Math.floor(X)),b=Math.min(height-2,Math.floor(Y)),p=a+b*width
      const u=X-a,v=Y-b
      return (1-v)*(array[p]*(1-u)+array[p+1]*u)+v*(array[p+width]*(1-u)+array[p+width+1]*u)
    }
    function gradient(x,y){
      const dx=1/(width-1),dy=1/(height-1)
      return [(at(x+dx,y)-at(x-dx,y))/(2*dx),(at(x,y+dy)-at(x,y-dy))/(2*dy)]
    }
    return {width,height,array,at,gradient}
  }
  function soften(g,rounds=2) {
    const {width:w,height:h}=g
    let a=Float32Array.from(g.array),b=new Float32Array(a.length)
    for(let pass=0;pass<Math.min(64,rounds);pass++) {
      for(let i=0;i<a.length;i++)b[i]=(a[i]*2+a[i%w?i-1:i]+a[i%w<w-1?i+1:i])/4
      for(let i=0;i<a.length;i++)a[i]=(b[i]*2+b[i<w?i:i-w]+b[i>=w*(h-1)?i:i+w])/4
    }
    return grid(w,h,a)
  }
  function fromPixels({width:w,height:h,data},read){
    return grid(w,h,(x,y,i)=>{
      const j=i*4,r=data[j]/255,b=data[j+2]/255,g=data[j+1]/255,a=data[j+3]/255
      return read?read(r,g,b,a,x,y):a*(1-.2126*r-.7152*g-.0722*b)
    })
  }
  function sample(image,long=220,read){
    const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height
    const scale=Math.min(long/Math.max(iw,ih),1)
    const c=document.createElement('canvas')
    c.width=Math.max(2,Math.round(iw*scale));c.height=Math.max(2,Math.round(ih*scale))
    let k=c.getContext('2d',{willReadFrequently:true})
    k.drawImage(image,0,0,c.width,c.height)
    return fromPixels(k.getImageData(0,0,c.width,c.height),read)
  }
  function simplify(points,tol){
    if(points.length<3||tol<=0)return points
    const stack=[[0,points.length-1]],yes=new Uint8Array(points.length)
    yes[0]=yes[points.length-1]=1
    while(stack.length){
      const [i,j]=stack.pop(),[x,y]=points[i],dx=points[j][0]-x,dy=points[j][1]-y
      let far=tol*tol,p=-1
      for(let a=i+1;a<j;a++){
        const u=points[a][0]-x,v=points[a][1]-y,t=clamp((u*dx+v*dy)/(dx*dx+dy*dy||1)),d=(u-t*dx)**2+(v-t*dy)**2
        if(d>far){p=a;far=d}
      }
      if(p>0){yes[p]=1;stack.push([i,p],[p,j])}
    }
    return points.filter((v,i)=>yes[i])
  }
  // Shared lattice edges give exactly matching vertices. Resolve saddles using the centre.
  function contours(surface,level=.5,{min=4,tolerance=.0009}={}){
    const {width:w,height:h,array:a}=surface
    const lines=new Map(),loc=new Map(),paths=[]
    const join=(x,y)=>{if(!lines.has(x))lines.set(x,[]);lines.get(x).push(y)}
    function vertex(id,i,j){
      if(!loc.has(id)){
        const t=clamp((level-a[i])/(a[j]-a[i]||1))
        loc.set(id,[(i%w+(j%w-i%w)*t)/(w-1),(Math.floor(i/w)+(Math.floor(j/w)-Math.floor(i/w))*t)/(h-1)])
      }
      return id
    }
    for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
      let p=x+w*y,q=p+1,r=q+w,s=p+w
      if(Math.min(a[p],a[q],a[r],a[s])>=level||Math.max(a[p],a[q],a[r],a[s])<level)continue
      const e=[]
      if((a[p]>=level)!==(a[q]>=level))e.push(vertex(2*p,p,q))
      if((a[q]>=level)!==(a[r]>=level))e.push(vertex(2*q+1,q,r))
      if((a[s]>=level)!==(a[r]>=level))e.push(vertex(2*s,s,r))
      if((a[p]>=level)!==(a[s]>=level))e.push(vertex(2*p+1,p,s))
      if(e.length===4 && ((a[p]+a[q]+a[r]+a[s])*.25>=level)!==(a[p]>=level))e.unshift(e.pop())
      for(let k=0;k+1<e.length;k+=2){join(e[k],e[k+1]);join(e[k+1],e[k])}
    }
    const visited=new Set()
    for(let degree of [1,2])for(const [key,refs] of lines){
      if(refs.length!==degree||visited.has(key))continue
      let p=key,prev=-1,points=[]
      while(p!=null&&!visited.has(p)){
        visited.add(p);points.push(loc.get(p))
        let next=lines.get(p).find(a=>a!==prev)
        prev=p;p=next
      }
      const closed=p===key
      if(closed) points.push(points[0])
      if(points.length>=min)paths.push({points:simplify(points,tolerance),closed})
    }
    return paths
  }
  function path(points,w=1,h=1){
    return points.map(([x,y],i)=>(i?'L':'M')+(x*w).toFixed(2)+' '+(y*h).toFixed(2)).join('')
  }
  function trace(surface,x,y,{step=.003,count=110,field=(u,v)=>{let [a,b]=surface.gradient(u,v);return [-b,a]}}={}){
    const norm=([a,b])=>{let len=Math.hypot(a,b);return len<1e-7?[0,0]:[a/len,b/len]}
    const pts=[[x,y]]
    for(let i=0;i<count;i++){
      const [u,v]=norm(field(x,y))
      const [a,b]=norm(field(x+u*step*.5,y+v*step*.5))
      if(a===0&&b===0)break
      x+=a*step;y+=b*step
      if(x<0||x>1||y<0||y>1)break
      pts.push([x,y])
      if(i>3&&Math.hypot(x-pts[0][0],y-pts[0][1])<step*.8)break
    }
    return pts
  }
  // Deform a set of scanlines with a field. Returns vectors, not a raster screenshot.
  function section(g,{count=50,samples=g.width,lift=.15,y0=lift,y1=1,project}={}){
    return Array.from({length:count},(_,i)=>Array.from({length:samples},(_,j)=>{
      const x=j/Math.max(1,samples-1),y=i/Math.max(1,count-1),v=g.at(x,y)
      return project?project(x,y,v):[x,y0+y*(y1-y0)-lift*v]
    }))
  }
  // Normalised image window under CSS cover. An anchor has a requested screen location.
  function frame(iw,ih,w,h,point=[.5,.5],slot=[.5,.5],zoom=1) {
    if(![iw,ih,w,h,zoom].every(n=>Number.isFinite(n)&&n>0))throw Error('All dimensions must be positive.')
    const scale=Math.max(w/iw,h/ih)*Math.max(1,zoom),sw=Math.min(1,w/(iw*scale)),sh=Math.min(1,h/(ih*scale))
    const x=clamp(point[0]-slot[0]*sw,0,1-sw),y=clamp(point[1]-slot[1]*sh,0,1-sh)
    const toScreen=(u,v)=>[(u-x)*w/sw,(v-y)*h/sh]
    const toSource=(X,Y)=>[x+X*sw/w,y+Y*sh/h]
    return {x,y,sw,sh,scale,toScreen,toSource,rect:[x*iw,y*ih,sw*iw,sh*ih],anchor:toScreen(...point),
      position:[sw>.999999?.5:x/(1-sw),sh>.999999?.5:y/(1-sh)]}
  }
  function directions(g){
    const {width:w,height:h}=g
    const rough=soften(g,3)
    const field=grid(w,h,(x,y,i)=>{
      const [a,b]=rough.gradient(x,y)
      return Math.min(1,Math.hypot(a/w,b/h)*5+Math.abs(g.array[i]-rough.array[i])*3)
    })
    return soften(field,6)
  }
  // Project probable texture/edges, not a semantic saliency model. Use actual subject pins if known.
  function crop(energy,ratio,{aspect=energy.width/energy.height,pins=[],keep=[],text=[],samples=28}={}){
    if(!(ratio>0&&aspect>0))throw Error('Invalid aspect')
    const test=frame(aspect,1,ratio,1),{sw,sh}=test
    const spots=[],sum=energy.array.reduce((n,v)=>n+v,0),w=energy.width,h=energy.height
    for(let l=0;l<=samples;l++){
      const x=(1-sw)*l/samples,y=(1-sh)*l/samples
      const inc=(u,v)=>u>=x-1e-7&&u<=x+sw+1e-7&&v>=y-1e-7&&v<=y+sh+1e-7
      let inside=0,under=0
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const u=i/(w-1),v=j/(h-1)
        if(!inc(u,v))continue
        const d=energy.array[j*w+i];inside+=d
        if(text.some(([a,b,c,e])=>u>=x+a*sw&&u<x+(a+c)*sw&&v>=y+b*sh&&v<y+(b+e)*sh))under+=d
      }
      const lost=pins.map((p,i)=>inc(...p)?null:i).filter(v=>v!==null)
      const clipped=keep.map(([u,v,a,b],i)=>inc(u,v)&&inc(u+a,v+b)?null:i).filter(v=>v!==null)
      const conflict=pins.filter(([u,v])=>text.some(([a,b,c,e])=>u>=x+a*sw&&u<x+(a+c)*sw&&v>=y+b*sh&&v<y+(b+e)*sh)).length
      const gain=(inside-under*1.5)/(sum||1)
      spots.push({x,y,sw,sh,lost,clipped,conflict,under:under/(sum||1),coverage:inside/(sum||1),gain,
        pos:[sw>.999999?.5:l/samples,sh>.999999?.5:l/samples],distance:Math.abs(.5-l/samples)})
    }
    return spots.sort((a,b)=>a.lost.length-b.lost.length||a.clipped.length-b.clipped.length||a.conflict-b.conflict||b.gain-a.gain||a.distance-b.distance)[0]
  }
  // Given a projected subject and other reserved areas, place a sliding control in a free
  // band along one axis. Units are screen px. Use a fixed band for the full travel, not
  // the position of the current thumb, so an input cannot move away from its pointer.
  function lane({span,thickness,prefer,block=[],edge=0,gap=0}){
    if(![span,thickness,prefer,edge,gap].every(Number.isFinite)||span<=0||thickness<=0||Math.min(edge,gap)<0)throw Error('Invalid lane geometry')
    const segments=block.map(pair=>{
      if(!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isFinite))throw Error('Use finite intervals')
      return [Math.min(...pair)-gap,Math.max(...pair)+gap]
    }).sort((a,b)=>a[0]-b[0])
    const end=span-edge,free=[]
    let start=edge
    for(const [a,b] of segments){
      if(a>end)break
      if(a>start)free.push([start,a])
      start=Math.max(start,b)
    }
    if(start<end)free.push([start,end])
    const positions=free.filter(([x,y])=>y-x>=thickness)
      .map(([x,y])=>clamp(prefer,x+thickness/2,y-thickness/2))
      .sort((a,b)=>Math.abs(a-prefer)-Math.abs(b-prefer))
    return {fits:positions.length>0,center:positions[0]??null,free}
  }
  function bound(view,points,border=0){
    if(!Array.isArray(points)||!points.length||!Number.isFinite(border)||border<0)throw Error('Use subject points and nonnegative screen margin')
    let x=Infinity,y=Infinity,r=-Infinity,b=-Infinity
    for(const [u,v,depth] of points){
      if(!Number.isFinite(u)||!Number.isFinite(v)||(depth!=null&&(!Number.isFinite(depth)||depth<=0)))throw Error('Use finite points in front of the camera')
      const [i,j]=view.toScreen(u,v)
      x=Math.min(i,x);y=Math.min(j,y);r=Math.max(r,i);b=Math.max(b,j)
    }
    return {left:x-border,top:y-border,right:r+border,bottom:b+border}
  }
  // Fit the whole subject within requested margins under CSS object-fit:cover.
  // Keep the directed crop where possible. Never disguise an impossible frame as safe.
  function protect(iw,ih,w,h,points,{position=[.5,.5],inset=[0,0,0,0]}={}){
    if(!Array.isArray(inset)||inset.length!==4||!inset.every(n=>Number.isFinite(n)&&n>=0)||
       !Array.isArray(position)||position.length!==2||!position.every(n=>Number.isFinite(n)&&n>=0&&n<=1))throw Error('Use four CSS pixel margins and two relative object-position coordinates')
    const original=frame(iw,ih,w,h,[0,0],[0,0]),b=bound(original,points)
    const [top,right,bottom,left]=inset
    function axis(min,max,sz,scroll,start,end,p){
      const lo=Math.max(0,max-sz+end),hi=Math.min(scroll,min-start)
      const fits=lo<=hi+1e-6
      if(scroll<1e-6)return {pos:p,fits}
      const pos=fits?clamp(p,lo/scroll,hi/scroll):clamp(((min-start)+(max-sz+end))/(2*scroll))
      return {pos:clamp(pos),fits}
    }
    const x=axis(b.left,b.right,w,original.scale*iw-w,left,right,position[0])
    const y=axis(b.top,b.bottom,h,original.scale*ih-h,top,bottom,position[1])
    const pos=[x.pos,y.pos],view=frame(iw,ih,w,h,pos,pos)
    return {fits:x.fits&&y.fits,axes:[x.fits,y.fits],position:pos,view,bounds:bound(view,points)}
  }
  // Intersection of a projected convex hull with a screen-space rectangle.
  function intersects(view,hull,rect){
    if(!Array.isArray(hull)||hull.length<3||!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite)||rect[2]<=0||rect[3]<=0)throw Error('Use a convex hull and [x,y,width,height]')
    const [x,y,w,h]=rect,box=bound(view,hull)
    if(x>=box.right||x+w<=box.left||y>=box.bottom||y+h<=box.top)return false
    const pts=hull.map(([u,v])=>view.toScreen(u,v))
    const cx=x+.5*w,cy=y+.5*h
    let cw=0
    for(let i=0;i<pts.length;i++){
      const [a,b]=pts[i],[c,d]=pts[(i+1)%pts.length]
      cw+=a*d-b*c
    }
    if(!cw)throw Error('Use a nondegenerate hull')
    for(let i=0;i<pts.length;i++){
      const [a,b]=pts[i],[c,d]=pts[(i+1)%pts.length]
      const nx=b-d,ny=c-a
      if(nx===0&&ny===0)continue
      const reach=.5*(Math.abs(nx)*w+Math.abs(ny)*h)
      if(Math.sign(cw)*((cx-a)*nx+(cy-b)*ny)+reach<=0)return false
    }
    return true
  }
  // Recompute from the actual edited crop. Regions are normalized top-left xywh.
  function assess({size:[iw,ih],pins={},hull=[],keep=[]},{w,h,text=[]},position){
    const view=frame(iw,ih,w,h,position,position)
    const regions=text.map(([x,y,a,b])=>[x*w,y*h,a*w,b*h])
    const inc=(i,j)=>i>=-1e-5&&j>=-1e-5&&i<=w+1e-5&&j<=h+1e-5
    const outside=[],hit=[],clipped=[]
    for(const [name,[x,y,d]] of Object.entries(pins)){
      const [p,q]=view.toScreen(x,y)
      if(!inc(p,q)||d<=0)outside.push(name)
      if(regions.some(([u,v,a,b])=>p>=u&&p<=u+a&&q>=v&&q<=v+b))hit.push(name)
    }
    keep.forEach(([u,v,a,b],i)=>{if(!inc(...view.toScreen(u,v))||!inc(...view.toScreen(u+a,v+b)))clipped.push(i)})
    const cut=hull.some(([u,v])=>!inc(...view.toScreen(u,v)))
    const covers=hull.length?regions.map((r,i)=>intersects(view,hull,r)?i:null).filter(x=>x!==null):[]
    return {outside,hit,clipped,cut,covers,view:[view.x,view.y,view.sw,view.sh]}
  }
  return Object.freeze({assess,protect,intersects,bound,lane,grid,soften,fromPixels,sample,contours,path,trace,section,frame,directions,crop})
})())
