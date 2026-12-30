'use strict'
const {chromium}=require(require('node:path').resolve(process.argv[2])),path=require('node:path'),A=require('node:assert/strict')
;(async()=>{const b=await chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{})
try{
 const p=await b.newPage({viewport:{width:760,height:740},offline:true})
 let errs=[]
 p.on('pageerror',e=>errs.push(e.message))
 await p.addScriptTag({path:path.join(__dirname,'../kit/ridge.js')})
 const report=await p.evaluate(async()=>{
  const create=()=>document.createElement('canvas'),plate=create()
  const m=[0,1].map(k=>{
   const c=create();c.width=c.height=144
   const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,144,144)
   g.fillStyle='#fff';g.fillRect(16+72*k,25,38,94)
   return c
  })
  const check=OmegaRidge(plate,{size:240,ridges:17,inkA:[.02,.02,.02],inkB:[.02,.02,.02]})
  const gl=plate.getContext('webgl2')
  let invalid=0
  const fail=fn=>{try{fn()}catch(_){invalid++}}
  fail(()=>OmegaRidge(create(),{size:56}));fail(()=>OmegaRidge(create(),{ridges:1}))
  fail(()=>OmegaRidge(create(),{inkA:[1,0]}));fail(()=>check.upload(m[0]))
  fail(()=>check.expose(0));check.upload(...m);fail(()=>check.expose(Infinity));fail(()=>check.expose(-3))
  function read(){
   let a=new Uint8Array(4*240*240)
   gl.readPixels(0,0,240,240,gl.RGBA,gl.UNSIGNED_BYTE,a)
   let err=gl.getError();if(err)throw Error('GL '+err)
   return a
  }
  const avg=(a,start,end)=>{
   let total=0
   for(let x=start;x<end;x++)for(let y=60;y<180;y++)total+=a[(240*y+x)*4+1]
   return total/(120*(end-start))
  }
  const diff=(a,b)=>a.reduce((z,n,j)=>z+Math.abs(n-b[j]),0)/(3*240*240)
  let samples=[],first=null,last=null,ordered=[]
  for(let j=0;j<=40;j++){
   const t=j/20-1;check.expose(t);const a=read()
   const left=avg(a,42,78),right=avg(a,162,198),empty=avg(a,102,138)
   samples.push({t,left,right,empty,step:last?diff(last,a):0});last=a;first??=a
  }
  check.expose(-1);let replay=diff(read(),first)
  for(const e of [.2,.04,.008,.0016]){
   check.expose(-e);let a=read();check.expose(e)
   ordered.push(diff(a,read()))
  }
  const ext=gl.getExtension('WEBGL_lose_context')
  let loss=null
  if(ext){
   check.expose(-1)
   const once=k=>new Promise((yes,no)=>{const id=setTimeout(()=>no(Error(k+' timeout')),4400);plate.addEventListener(k,()=>{clearTimeout(id);yes()},{once:true})})
   const l=once('webglcontextlost');ext.loseContext();await l
   const blocked=check.expose(-1)
   const r=once('webglcontextrestored');await new Promise(q=>setTimeout(q,150));ext.restoreContext();await r
   loss={blocked,replay:diff(read(),first)}
  }
  check.close();check.close();fail(()=>check.expose(0));fail(()=>check.upload(...m))
  return {invalid,samples,replay,ordered,loss}
 })
 console.log(JSON.stringify([report.samples[0],report.samples[20],report.samples[40],report.replay,report.ordered,report.loss,report.invalid,errs]))

 A.equal(report.invalid,9)
 A.equal(report.replay,0)
 if(report.loss){A.equal(report.loss.blocked,false);A.equal(report.loss.replay,0)}
 A(report.samples[0].right-report.samples[0].left>125)
 A(report.samples[40].left-report.samples[40].right>125)
 A(Math.abs(report.samples[20].left-report.samples[20].right)<6)
 A(report.ordered.slice(1).every((q,i)=>q<report.ordered[i]))
 A.deepEqual(errs,[])
 await p.close()
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
