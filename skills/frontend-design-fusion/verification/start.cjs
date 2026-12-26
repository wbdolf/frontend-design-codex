const path=require('node:path'),fs=require('node:fs')
async function inspect(chromium,url,selector,dir) {
 const u=new URL(url)
 if(!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||!['http:','https:'].includes(u.protocol))throw Error('local dev URL required')
 if(!selector)throw Error('provide a visible subject selector')
 if(dir)fs.mkdirSync(dir,{recursive:true})
 const b=await chromium.launch({channel:process.env.PW_CHANNEL||'chrome'}),rows=[]
 try{
 for(const [width,height] of [[1147,745],[390,844],[320,640],[568,320]]){
 const p=await b.newPage({viewport:{width,height},hasTouch:width<1000})
 const row={width,errors:[]};rows.push(row)
 p.on('pageerror',e=>row.errors.push(e.message))
 try{
 let res=await p.goto(url,{timeout:12000})
 if(!res?.ok())row.errors.push('HTTP '+res?.status())
 await p.waitForTimeout(350)
 const s=p.locator(selector).first();await s.waitFor({state:'visible',timeout:3000})
 const box=await s.boundingBox()
 row.overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
 if(dir)await p.screenshot({path:path.join(dir,width+'.png')})
 await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.move(1,1)
 await p.setViewportSize({width:width+1,height});await p.setViewportSize({width,height})
 await p.waitForTimeout(180)
 }catch(e){row.errors.push(e.message.slice(0,220))}finally{await p.close()}
 }
 }finally{await b.close()}
 return rows
}
module.exports=inspect
if(require.main===module){
 let lib
 for(const k of ['playwright','playwright-core']){try{lib=require(require.resolve(k,{paths:[process.cwd()]}));break}catch{}}
 if(!lib)throw Error('Playwright unavailable in project')
 inspect(lib.chromium,...process.argv.slice(2)).then(r=>{console.log(JSON.stringify(r));if(r.some(x=>x.errors.length||x.overflow>0))process.exitCode=1})
}
