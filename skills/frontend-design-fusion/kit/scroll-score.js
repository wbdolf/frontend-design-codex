// Native document scroll only. Use stable, untransformed anchors and reuse paused tracks.
(function(scope){
 function seek(track,v){
  if(typeof track==='function')return track(v)
  if(typeof track?.progress==='function')return track.progress(v,true)
  if(Number.isFinite(track?.duration)&&track.duration>0){track.time=v*track.duration;return}
  throw new TypeError('Expected a paused GSAP timeline, Motion playback controls, or render function')
 }

 // Batch layout reads separately from ordinary scroll seeks.
 function drive(render){
  const pref=matchMedia('(prefers-reduced-motion: reduce)')
  const observer=scope.ResizeObserver && new ResizeObserver(refresh)
  let dirty=true,raf=0,closed=false,watched=new Set()
  function watch(anchors){
   if(!observer||closed)return
   const next=new Set([document.documentElement,document.body,...anchors].filter(Boolean))
   for(const el of watched)if(!next.has(el))observer.unobserve(el)
   for(const el of next)if(!watched.has(el))observer.observe(el)
   watched=next
  }
  function draw(){
   raf=0
   if(closed)return
   const measure=dirty
   dirty=false
   render(scrollY,pref.matches,measure,watch)
  }
  function queue(){if(!raf&&!closed)raf=requestAnimationFrame(draw)}
  function refresh(){dirty=true;queue()}
  const events=[
   [scope,'scroll',queue],[scope,'hashchange',queue],[scope,'resize',refresh],
   [scope,'pageshow',refresh],[scope,'load',refresh],[pref,'change',refresh],
   [document.fonts,'loadingdone',refresh],[document.fonts,'loadingerror',refresh],
   [document,'load',refresh,true],[document,'error',refresh,true]
  ]
  function destroy(){
   closed=true
   cancelAnimationFrame(raf)
   observer?.disconnect()
   watched.clear()
   for(const [target,name,fn,capture] of events)target?.removeEventListener(name,fn,capture)
  }
  try{draw()}catch(e){destroy();throw e}
  for(const [target,name,fn,capture] of events)target?.addEventListener(name,fn,{passive:true,capture})
  document.fonts?.ready.then(refresh)
  return {refresh,destroy}
 }

 // Original API. measure() returns rows of {track, start, end, still?} in document pixels.
 function scrollScore(measure){
  let rows=[]
  return drive((y,reduced,dirty)=>{
   if(dirty){
    rows=Array.from(measure(),r=>({...r,last:undefined}))
    for(const {track,start,end} of rows){
     if(!Number.isFinite(start)||!Number.isFinite(end))throw new Error('Measure finite scroll coordinates')
     track.pause?.()
    }
   }
   for(const r of rows){
    const p=reduced||r.end<=r.start?(r.still??1):Math.min(1,Math.max(0,(y-r.start)/(r.end-r.start)))
    if(p!==r.last){seek(r.track,p);r.last=p}
   }
  })
 }

 // One track across chapters. Stops are {at: selector or Element, edge=0, view=0, p}.
 // Fractions are in [0,1]. Equal consecutive p values hold the current frame.
 function scrollStory(track,stops,options={}){
  const unit=n=>Number.isFinite(n)&&n>=0&&n<=1
  const still=options.still??1
  if(!unit(still))throw new RangeError('scrollStory: still must be in [0,1]')
  track?.pause?.()
  let points=[],last,error=null
  function measure(y,watch){
   const anchors=[]
   try{
    if(!Array.isArray(stops)||stops.length<2)throw new Error('At least two stops required')
    const root=document.scrollingElement||document.documentElement
    const height=root.clientHeight||innerHeight
    const max=Math.max(0,root.scrollHeight-height)
    const next=[]
    for(const [i,stop] of stops.entries()){
     const {at,edge=0,view=0,p}=stop||{}
     const el=typeof at==='string'?document.querySelector(at):at
     if(!(el instanceof Element)||!el.isConnected)throw new Error('Missing anchor at stop '+i)
     anchors.push(el)
     if(!el.getClientRects().length)throw new Error('Hidden anchor at stop '+i)
     if(!unit(edge)||!unit(view)||!unit(p))throw new Error('Invalid fraction at stop '+i)
     const rect=el.getBoundingClientRect()
     const x=Math.min(max,Math.max(0,y+rect.top+rect.height*edge-height*view))
     const prev=next[i-1]
     if(!Number.isFinite(x)||prev&&(x<=prev.x||p<prev.p))throw new Error('Unreachable, overlapping or unordered stop '+i)
     next.push({x,p})
    }
    points=next
    error=null
   }catch(e){
    points=[]
    if(error!==e.message)console.warn('scrollStory: '+e.message+'; showing still')
    error=e.message
   }
   watch(anchors)
  }
  function progress(y){
   if(y<=points[0].x)return points[0].p
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    if(y<=b.x)return a.p+(b.p-a.p)*(y-a.x)/(b.x-a.x)
   }
   return points[points.length-1].p
  }
  const driver=drive((y,reduced,dirty,watch)=>{
   if(dirty)measure(y,watch)
   const p=reduced||!points.length?still:progress(y)
   if(p!==last){seek(track,p);last=p}
  })
  return {...driver,get error(){return error}}
 }

 scope.scrollScore=scrollScore
 scope.scrollStory=scrollStory
})(window)
