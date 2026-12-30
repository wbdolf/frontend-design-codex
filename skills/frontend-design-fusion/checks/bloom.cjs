const {browser:launch,fs}=require('../bin/local.cjs')
const path=require('node:path')
const assert=require('node:assert/strict')
const out=path.resolve(process.argv[2]||'proof/motion')
fs.mkdirSync(out,{recursive:true})
require('../kit/bloom.js')
const {spring,camera}=globalThis.OmegaBloom
async function run(){
  const a=spring(0), b=spring(0)
  a.aim(1);b.aim(1)
  a.step(.12)
  for(let i=0;i<12;i++)b.step(.01)
  assert(Math.abs(a.x-b.x)<1e-12 && Math.abs(a.v-b.v)<1e-12)
  const previous=[a.x,a.v]
  a.aim(0)
  assert.deepEqual([a.x,a.v],previous)
  assert(a.step(.001)>previous[0])
  assert.equal(a.step(2),0)
  const cam=camera({pitch:0,yaw:Math.PI/2,focus:0,distance:500})
  assert.equal(cam(0,0,10).x,10)
  const browser=await launch()
  try{
    const p=await browser.newPage({viewport:{width:680,height:600},reducedMotion:'reduce'})
    const errors=[]
    p.on('pageerror',err=>errors.push(err.message))
    await p.setContent('<style>body{margin:0;background:#0c2b24} canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>')
    await p.addScriptTag({path:path.resolve(__dirname,'../kit/bloom.js')})
    await p.evaluate(()=>{window.lamp=OmegaBloom.mount(document.querySelector('canvas'))})
    for (const [name,open,yaw,light] of [['middle',.6,0,.8],['open',1,.32,1],['shut',0,1,.7],['mobile',.65,.7,.85],['dim',.78,1,0]]){
      if(name==='mobile')await p.setViewportSize({width:375,height:350})
      const target={open,yaw,light}
      const state=await p.evaluate(v=>{lamp.set(v);return lamp.state()},target)
      assert.deepEqual(state,target)
      await p.screenshot({path:path.join(out,name+'.png')})
    }
    const report=await p.evaluate(()=>{
      const c=document.querySelector('canvas')
      const g=c.getContext('2d')
      const frame=yaw=>{
        lamp.set({open:.65,light:.85,yaw})
        return g.getImageData(0,0,c.width,c.height).data
      }
      function diff(a,b){
        let sum=0
        for(let k=1;k<a.length;k+=4)sum+=Math.abs(a[k]*a[k+2]-b[k]*b[k+2])/255
        return Math.round(sum)
      }
      for(let i=0;i<5;i++)frame(.13)
      const neighbors=[.132,.133,.134,.135,.136,.137].map(y=>diff(frame(y),frame(y+.001)))
      let edge=0
      for(const open of [0,1]){
        for(let i=0;i<12;i++){
          lamp.set({open,yaw:i*Math.PI/6,light:1})
          const data=g.getImageData(0,0,c.width,c.height).data
          for(let k=3;k<data.length;k+=4){
            const x=(k-3)/4%c.width,y=Math.floor(k/4/c.width)
            if(!x||!y||x===c.width-1||y===c.height-1)edge=Math.max(edge,data[k])
          }
        }
      }
      return {neighbors,edge,png:c.toDataURL().startsWith('data:image/png;base64,')}
    })
    assert(report.png && report.edge<160)
    assert(Math.max(...report.neighbors)<1.6*Math.min(...report.neighbors))
    await p.evaluate(()=>{document.querySelector('canvas').style.width='316px'})
    await p.waitForFunction(()=>document.querySelector('canvas').width===316)
    await p.emulateMedia({reducedMotion:'no-preference'})
    await p.evaluate(()=>lamp.set({open:0,yaw:0,light:0}))
    await p.waitForFunction(()=>lamp.state().open<.95)
    const reversal=await p.evaluate(()=>{
      const before=lamp.state()
      lamp.set({open:1,yaw:-1,light:.75})
      return [before,lamp.state()]
    })
    assert.deepEqual(reversal[0],reversal[1])
    assert(reversal[0].open>0)
    await p.waitForFunction(()=>lamp.state().yaw<0)
    await p.emulateMedia({reducedMotion:'reduce'})
    await p.waitForFunction(()=>lamp.state().yaw===-1)
    const final=await p.evaluate(()=>{
      const c=document.querySelector('canvas')
      const saved=c.toDataURL()
      lamp.destroy()
      lamp.set({open:0})
      return [lamp.state(),saved===c.toDataURL()]
    })
    assert.deepEqual(final,[{open:1,yaw:-1,light:.75},true])
    assert.deepEqual(errors,[])
    const result={browser:browser.version(),...report,reversal,final}
    fs.writeFileSync(path.join(out,'check.json'),JSON.stringify(result,null,2)+'\n')
    console.log(result)
  }finally{await browser.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1})
