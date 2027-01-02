#!/usr/bin/env node
'use strict'
// Optional local executor for a trusted project whose author process cannot launch Chrome.
// Use this file from a separate, trusted package. Accept data plans only.
const {fs,path}=require('./local.cjs')
const {execute,save}=require('./walk.cjs')
const pause=ms=>new Promise(r=>setTimeout(r,ms))
const absolute=arg=>{
 const p=path.resolve(arg)
 if(fs.realpathSync(p)!==p||!fs.statSync(p).isDirectory())throw Error('Expect a real project directory without links')
 return p
}
async function start(){
 const root=absolute(process.argv[2]||'.'),q=absolute(path.join(root,'.walk-queue'))
 const dest=path.join(root,'evidence')
 if(!fs.existsSync(dest))fs.mkdirSync(dest)
 absolute(dest)
 const used=new Set()
 console.log('READY')
 for(;;){
  if(fs.existsSync(path.join(q,'STOP')))break
  const name=fs.readdirSync(q).find(n=>/^[a-zA-Z0-9_-]{1,36}\.request$/.test(n)&&!used.has(n))
  if(!name){await pause(125);continue}
  used.add(name)
  const req=path.join(q,name),tag=name.split('.')[0],out=path.join(dest,tag)
  const t=Date.now()
  try{
   if(fs.realpathSync(req)!==req||!fs.statSync(req).isFile()||fs.statSync(req).size>65536)throw Error('Bad plan')
   const plan=JSON.parse(fs.readFileSync(req,'utf8'))
   console.log('START',tag,t)
   const results=await execute(root,plan)
   absolute(dest)
   if(fs.existsSync(out))throw Error('Choose a new evidence label.')
   fs.mkdirSync(out)
   save(absolute(out),results)
   console.log('END',tag,Date.now())
   fs.writeFileSync(req+'.done','ok',{flag:'wx'})
  }catch(e){
   console.log('FAIL',tag,e.message)
   fs.writeFileSync(req+'.error',String(e.message).slice(0,220),{flag:'wx'})
  }
 }
}
start().catch(e=>{console.error(e.message);process.exitCode=1})
