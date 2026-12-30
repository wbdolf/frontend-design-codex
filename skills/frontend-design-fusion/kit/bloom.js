// Offline specimen. Y points up, +Z toward the viewer, angles in radians.
;(function (root) {
  'use strict'
  const { PI, sin, cos, exp, pow, min, max } = Math
  const clamp = x => max(0, min(1, x))

  // Exact critically damped solution over one constant-target interval.
  function spring(x, omega = 14, epsilon = 1e-5) {
    if (![x,omega,epsilon].every(Number.isFinite) || omega <= 0 || epsilon <= 0) throw RangeError('Invalid spring')
    let goal = x, v = 0
    return {
      get x(){return x}, get v(){return v}, get goal(){return goal},
      get active(){return x !== goal || v !== 0},
      aim(to){ if (!Number.isFinite(to)) throw RangeError('Invalid target'); goal = to },
      finish(){ x = goal; v = 0 },
      step(seconds){
        if (!Number.isFinite(seconds) || seconds < 0) throw RangeError('Expected elapsed seconds')
        if (!seconds || !this.active) return x
        const d = x-goal, b = v+omega*d, falloff = exp(-omega*seconds)
        x = goal+(d+b*seconds)*falloff
        v = (v-omega*b*seconds)*falloff
        if (Math.abs(x-goal) < epsilon && Math.abs(v) < epsilon*omega) this.finish()
        return x
      }
    }
  }

  function camera({pitch=.22, yaw=0, focus=200, distance=1900}={}) {
    const a=cos(pitch), b=sin(pitch), c=cos(yaw), d=sin(yaw)
    return (x,y,z) => {
      const u=x*c+z*d, w=z*c-x*d, h=y-focus, depth=w*a+h*b
      const k=distance===Infinity ? 1 : distance/(distance-depth)
      if (!(k>0)) throw RangeError('Point on or behind camera')
      return {x:u*k, y:(w*b-h*a)*k, depth, scale:k}
    }
  }

  function paint(g,W,H,{open,yaw,light}){
    const project=camera({pitch:.235,distance:Infinity})
    const foot=project(0,0,0).y, scale=min(W/548,H/501)
    g.setTransform(1,0,0,1,0,0)
    g.clearRect(0,0,W,H)
    g.setTransform(scale,0,0,scale,W/2,H/2+10*scale)
    function stops(color,colors){
      colors.forEach((v,i)=>color.addColorStop(i/(colors.length-1),v))
      return color
    }
    function pool(x,y,w,h,colors){
      g.save()
      g.translate(x,y);g.scale(w,h)
      g.fillStyle=stops(g.createRadialGradient(0,0,0,0,0,1),colors)
      g.fillRect(-1,-1,2,2)
      g.restore()
    }
    function glow(x,y,w,h,p){
      pool(x,y,w,h,[`rgba(255,208,123,${p*light})`,`rgba(255,183,77,${p*light*.38})`,'rgba(255,171,62,0)'])
    }
    function ellipse(x,y,w,h,fill){
      g.beginPath();g.ellipse(x,y,w,h,0,0,PI*2);g.fillStyle=fill;g.fill()
    }
    const brass=['#553919','#b6844a','#efca85','#fff0be','#c39759','#946834','#56371d','#ae7c3c','#e3b36f','#714a21']
    function metal(h,r,top,rt=r,colors=brass){
      const y=project(0,h,0).y, t=project(0,top,0).y, f=sin(.235)
      g.beginPath()
      g.ellipse(0,y,r,r*f,0,0,PI)
      g.lineTo(-rt,t);g.ellipse(0,t,rt,rt*f,0,PI,0,true)
      g.closePath()
      g.fillStyle=stops(g.createLinearGradient(-r,0,r,0),colors);g.fill()
      ellipse(0,t,rt,rt*f,stops(g.createLinearGradient(-rt,t-rt*f,rt,t+rt*f),['#eac384','#977044','#dca760','#ffe5a4','#976532']))
    }
    glow(0,-59,270,205,.39)
    glow(0,foot-11,266,66,.54)
    pool(15,foot,218,43,['#080400ee','#0a0602aa','#12090100'])
    pool(0,foot,115,29,['#050500','#050500ee','#05050000'])
    metal(0,81,5,81,['#19100b','#493625','#150d05'])
    metal(5,89,15)
    metal(15,89,17,87,['#deb470','#fff2ba','#976c3c'])
    metal(17,87,19,86)
    pool(0,foot-18,79,18,['#301c0adb','#39200455','#301c0a00'])
    metal(19,19,23)
    metal(23,13,29,10)
    metal(29,8,152)
    metal(136,12,139)
    metal(139,11,151,23)
    metal(151,24,155)
    metal(155,24,167,32)
    glow(0,57,101,151,.26)

    const petals=[]
    // Stagger each whorl. Fold crests leave the plane of the paper.
    for (const [layer,count,reach,rise,width] of [
      [0,8,205,122,87],[1,7,149,169,76],[2,6,89,223,53]
    ]){
      for(let i=0;i<count;i++){
        const angle=(i+.32+layer*.49)*PI*2/count+yaw, s=sin(angle), c=cos(angle)
        const phase=sin(i*7.21+layer)
        const length=reach+phase*7
        const rim=rise+phase*8
        const folds=16, strips=[]
        function point(t,u){
          const r=20-layer*6+length*((.23+.77*open)*t+(.27-.05*open)*sin(PI*t))
          const y=161+layer*8+(rim+(1-open)*(112-layer*37))*t-(1-layer*.41)*open*10*sin(t*PI)
          const arc=pow(max(0,sin(PI*t)),.77)*(.77+.44*t)
          const w=width*(.54+.46*open)
          const side=u*w*arc+phase*12*t*t
          const fold=pow(1-u*u,.5)*arc*(.5+.5*cos(u*PI*folds/2))*7
          const offset=(u*u*w*.49*arc-fold)
          const z=r-offset*(.67+.14*layer)
          return project(s*z+c*side,y+offset*(.65-.22*layer),c*z-s*side)
        }
        for(let j=0;j<=folds;j++){
          const pts=[]
          for(let n=0;n<=16;n++)pts.push(point(n/16,2*j/folds-1))
          strips.push(pts)
        }
        // Keep the weave fixed across the front. At the silhouette, move
        // each leaf between the back and front passes over a narrow arc.
        const depth=3-layer+(i%2)*.4+i*.01
        const leaf={strips,layer,s,c,phase}
        if(c<.075)petals.push({...leaf,depth:-depth,alpha:clamp(1-c/.075)})
        if(c>-.075)petals.push({...leaf,depth,alpha:clamp(1+c/.075)})
      }
    }
    function core(){
      const y=project(0,238,0).y
      const bulb=colors=>ellipse(0,y,58,75,stops(g.createRadialGradient(-10,y-19,0,0,y,73),colors))
      bulb(['#e7ddbd','#bea775','#865b35'])
      g.globalAlpha=light
      bulb(['#fffeef','#ffe9a3','#f2ac43'])
      g.globalAlpha=1
      glow(0,y,150,146,.75)
    }
    petals.push({depth:0,core:true})
    petals.sort((a,b)=>a.depth-b.depth)
    for (const petal of petals){
      g.globalAlpha=petal.alpha??1
      if (petal.core){core();continue}
      const {strips,layer,s,c,phase}=petal
      const last=strips.length-1
      const path=(pts,reverse=false)=>{
        for(let k=0;k<pts.length;k++){
          const p=pts[reverse?pts.length-1-k:k]
          g.lineTo(p.x,p.y)
        }
      }
      const bottom=strips[0][0], tip=strips[0][16]
      const gradient=()=>g.createLinearGradient(bottom.x,bottom.y,tip.x,tip.y)
      g.beginPath();path(strips[0]);path(strips[last],true);g.closePath()
      g.fillStyle=stops(gradient(),['#d08c39ea','#f9df9cec','#fffbe6ec']);g.fill()
      const order=Array.from({length:last},(_,i)=>s>0?i:last-i-1)
      for(const j of order){
        const u=(j+.5)*2/last-1
        const face=(j%2?1:-1)*(.55*c+.78*s-.69*u)
        const shade=.06*layer+.13*u*u+.16*face+.06*s+.04*phase
        function paper(r,b,d,k){
          const q=k*shade+(1-light)*.44
          const component=(v,x)=>Math.round(v-q*x)
          return `rgba(${component(r,160)},${component(b,179)},${component(d,187)},.89)`
        }
        const fill=stops(gradient(),[
          paper(215,139,50,1.04),paper(271,211,131,.84),paper(275,243,193,.9),
          paper(265,251,218,1),paper(266,260,241,.54)
        ])
        g.beginPath();path(strips[j]);path(strips[j+1],true);g.closePath()
        g.fillStyle=fill;g.fill()
        g.beginPath();path(strips[j])
        g.strokeStyle=j===0?'#fff6d2ae':j%2?'#6d340e29':'#fffdea99'
        g.lineWidth=j===0?.8:.43;g.stroke()
      }
      g.beginPath();path(strips[last]);g.strokeStyle='#fff6d2bc';g.lineWidth=.8;g.stroke()
    }
    g.globalAlpha=1
    glow(0,17,152,97,.19)
  }

  function mount(canvas,initial={}){
    const g=canvas.getContext('2d'), doc=canvas.ownerDocument, win=doc.defaultView
    const media=win.matchMedia('(prefers-reduced-motion: reduce)')
    const tracks={open:spring(.6,10),yaw:spring(0,16),light:spring(.8,15)}
    const keys=Object.keys(tracks)
    let id=null, last=0, closed=false, intrinsic=false
    const state=()=>Object.fromEntries(keys.map(k=>[k,tracks[k].x]))
    function draw(){
      const ratio=intrinsic?1:min(win.devicePixelRatio||1,2)
      const cw=canvas.clientWidth,ch=canvas.clientHeight
      const w=Math.round(cw*ratio),h=Math.round(ch*ratio)
      if (!w || !h) return
      if(canvas.width!==w)canvas.width=w
      if(canvas.height!==h)canvas.height=h
      // A bare canvas may derive its CSS size from the bitmap. Avoid a
      // resize feedback loop on high DPI screens when the host omits CSS.
      if(ratio>1 && (canvas.clientWidth!==cw || canvas.clientHeight!==ch)){
        intrinsic=true
        canvas.width=cw
        canvas.height=ch
      }
      paint(g,canvas.width,canvas.height,state())
    }
    function finish(){
      if(id!==null)win.cancelAnimationFrame(id)
      id=null
      keys.forEach(k=>tracks[k].finish())
      draw()
    }
    function tick(time){
      if(closed)return
      const dt=max(0,(time-last)/1000)
      last=time
      for(const k of keys) tracks[k].step(dt)
      draw()
      id=keys.some(k=>tracks[k].active)?win.requestAnimationFrame(tick):null
    }
    function set(values){
      if(closed)return
      for(const key of keys) if(Number.isFinite(values[key])) tracks[key].aim(key==='yaw'?values[key]:clamp(values[key]))
      if(doc.hidden || media.matches)finish()
      else if(id===null){last=win.performance.now();id=win.requestAnimationFrame(tick)}
    }
    function preference(){if(doc.hidden||media.matches)finish()}
    const observer=new win.ResizeObserver(()=>{if(!closed)draw()})
    observer.observe(canvas)
    media.addEventListener('change',preference)
    doc.addEventListener('visibilitychange',preference)
    win.addEventListener('resize',draw)
    set(initial)
    if(id!==null)finish()
    return {state,set,destroy(){
      closed=true
      if(id!==null)win.cancelAnimationFrame(id)
      observer.disconnect()
      media.removeEventListener('change',preference)
      doc.removeEventListener('visibilitychange',preference)
      win.removeEventListener('resize',draw)
    }}
  }
  root.OmegaBloom=Object.freeze({mount,camera,spring})
})(globalThis)
