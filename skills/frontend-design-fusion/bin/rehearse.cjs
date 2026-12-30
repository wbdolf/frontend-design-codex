#!/usr/bin/env node
'use strict'
const {browser,fs,path,resultDir}=require('./local.cjs')
const {pathToFileURL}=require('node:url')
const fp=(...s)=>path.join(...s)
async function run(b,dir,dest,w){
 const m=w<500,small=w===320,kb=w===1147
 const out=fp(dest,String(w));fs.mkdirSync(out,{recursive:true})
 const ctx=await b.newContext({viewport:{width:w,height:({320:568,390:844,1147:745,1440:900})[w]},isMobile:m,hasTouch:m,offline:true,reducedMotion:small?'reduce':'no-preference'})
 let p=await ctx.newPage(),z={w,errors:[],external:[],states:[],over:[],ok:false}
 p.setDefaultTimeout(4000)
 p.on('pageerror',e=>z.errors.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url()))z.external.push(r.url())})
 const snap=async(name)=>{z.over.push(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));await p.screenshot({path:fp(out,name+'.jpg'),quality:88,fullPage:name==='whole',timeout:8000})}
 try{
 const t=JSON.parse(fs.readFileSync(fp(dir,'test.json')));z.test=t
 await p.goto(pathToFileURL(path.resolve(dir,'index.html')).href,{timeout:15000});await p.waitForTimeout(750)
 const read=async()=>{const el=p.locator(t.read);await el.waitFor({state:'visible'});return (await el.evaluate(e=>e instanceof SVGTextContentElement ? e.textContent : e.innerText)).trim()}
 z.states.push(await read());await snap('entry')
 const scene=p.locator(t.scene);z.box=await scene.boundingBox()
 async function hit(i){
  const el=p.locator(t.steps[i])
  if(!await el.isVisible())throw Error('invisible '+t.steps[i])
  if(kb){await el.focus();await p.keyboard.press('Enter')}
  else if(m)await el.tap();else await el.click()
 }
 await hit(0);await p.waitForTimeout(900);z.states.push(await read());await snap('first')
 await hit(1);await p.waitForTimeout(1000);z.states.push(await read());await snap('whole')
 if(t.kind==='motion'&&!small){
  const cdp=await ctx.newCDPSession(p)
  let frames=[],actions=[]
  cdp.on('Page.screencastFrame',e=>{cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});if(frames.length<180)frames.push([e.metadata.timestamp*1000,e.data])})
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:86,everyNthFrame:1})
  await p.waitForTimeout(150)
  for(let [i,delay] of [[0,1100],[1,160],[0,135],[1,1450]]){
   actions.push(await p.evaluate(s=>{const b=document.querySelector(s);b.click();return Date.now()},t.steps[i]))
   await p.waitForTimeout(delay)
  }
  await cdp.send('Page.stopScreencast')
  z.times=frames.map(f=>Math.round(f[0]-actions[0]));z.clicks=actions.map(i=>i-actions[0]);z.final=await read()
  let start=actions[1]-actions[0]
  for(const [i,when] of [0,100,210,340,530,980,start+100,start+230,start+360,start+490,start+700,start+1300].entries()){
   if(!frames.length)break
   const f=frames.reduce((x,y)=>Math.abs(x[0]-actions[0]-when)<Math.abs(y[0]-actions[0]-when)?x:y)
   fs.writeFileSync(fp(out,'frame'+i+'.jpg'),Buffer.from(f[1],'base64'))
  }
 }
 z.ok=!z.errors.length&&!z.external.length&&Math.max(...z.over)<=1&&!!z.box&&z.box.width>1&&z.box.height>1&&z.states[0]!==z.states[1]&&z.states[1]!==z.states[2]&&(!z.times||z.times.length>3)
 }catch(e){z.error=String(e).slice(0,450)}finally{await ctx.close()}
 fs.writeFileSync(fp(out,'audit.json'),JSON.stringify(z,null,2))
 console.log(w,z.ok,z.times?.length||'-',z.ok?'':JSON.stringify([z.over,z.error,z.errors,z.states]).slice(0,400))
 return z
}

module.exports={run}
if(require.main===module)(async()=>{
 const [dir,dest]=process.argv.slice(2)
 if(!dir||!dest)throw Error('node bin/rehearse.cjs SITE_DIRECTORY NEW_OUTPUT')
 const t=JSON.parse(fs.readFileSync(fp(dir,'test.json')))
 if(!Array.isArray(t.steps)||t.steps.length<2||![t.read,t.scene,...t.steps].every(s=>typeof s==='string'&&s.length)||!['product','motion'].includes(t.kind))throw Error('Invalid test.json')
 const out=resultDir(dest),b=await browser()
 try{for(const w of [1147,390,320])if(!(await run(b,dir,out,w)).ok)process.exitCode=1}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
