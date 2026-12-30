'use strict'
/* Offline single-file development pages. No write until the explicitly provided check passes.
   A sibling temporary file preserves relative resolution. A sole writer owns the target. */
const fs=require('node:fs'), path=require('node:path'), {pathToFileURL}=require('node:url')
const {randomUUID}=require('node:crypto')
const regular=p=>{if(!fs.lstatSync(p).isFile())throw Error('需要普通文件 '+p);return fs.readFileSync(p)}
const readTarget=p=>{try{return regular(p)}catch(e){if(e.code==='ENOENT')return null;throw e}}
async function pass(browser,src,dst,{functions=[],width=390,height=844,verify}={}){
 src=path.resolve(src);dst=path.resolve(dst)
 if(!/\.html?$/i.test(dst)||src===dst)throw Error('请分别指定新稿和交付 HTML')
 const bytes=regular(src),prior=readTarget(dst),tmp=path.join(path.dirname(dst),'.preview-'+randomUUID()+'.html')
 if(!bytes.length)throw Error('新稿为空')
 let p,own=false
 const failed=[]
 try{
  fs.writeFileSync(tmp,bytes,{flag:'wx',mode:0o600});own=true
  p=await browser.newPage({offline:true,isMobile:width<600,hasTouch:width<600,viewport:{width,height}})
  p.setDefaultTimeout(3000)
  p.on('pageerror',e=>failed.push(e.message))
  p.on('requestfailed',r=>failed.push(r.url().slice(0,88)))
  p.on('dialog',d=>{failed.push(d.type());d.dismiss().catch(()=>{})})
  await p.goto(pathToFileURL(tmp).href,{waitUntil:'load',timeout:5000})
  await p.waitForTimeout(175)
  const obs=await p.evaluate(names=>({missing:names.filter(name=>typeof window[name]!=='function'),body:!!document.body?.childElementCount,over:document.documentElement.scrollWidth-innerWidth}),functions)
  if(!obs.body||obs.missing.length||failed.length)throw Error('试开失败 '+JSON.stringify({obs,failed}))
  if(verify)await verify(p)
  if(failed.length)throw Error('操作时页面异常 '+JSON.stringify(failed))
  await p.close();p=null
  const now=readTarget(dst)
  if(prior===null?now!==null:now===null||!prior.equals(now))throw Error('已有另一份更改，保留原件')
  if(!bytes.equals(regular(src))||!bytes.equals(regular(tmp)))throw Error('试开时文件有变化')
  fs.chmodSync(tmp,prior!==null?(fs.statSync(dst).mode&0o777):0o644)
  fs.renameSync(tmp,dst);own=false
  return {opened:true,bytes:bytes.length,width,over:obs.over}
 }finally{
  if(p)await p.close().catch(()=>{})
  if(own)fs.rmSync(tmp,{force:true})
 }
}
module.exports=pass
if(require.main===module){
 ;(async()=>{
  const [pw,src,dst,...functions]=process.argv.slice(2)
  if(!dst||!src||!pw)throw Error('node proof-page.cjs playwright路径 新稿.html 交付目录/index.html [所需全局函数 ...]')
  const browser=await require(path.resolve(pw)).chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{})
  try{console.log(await pass(browser,src,dst,{functions}))}finally{await browser.close()}
 })().catch(e=>{console.error(e.message);process.exitCode=1})
}
