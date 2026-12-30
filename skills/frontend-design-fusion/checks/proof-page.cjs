'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),publish=require('../bin/proof-page.cjs')
const directory=fs.mkdtempSync(path.join(path.resolve(process.argv[3]||'.'),'page-check-'))
const file=name=>path.join(directory,name)
async function test(){
 const b=await require(path.resolve(process.argv[2])).chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{})
 try{
  const dst=file('index.html'),src=file('new.html'),ok='<meta name="viewport" content="width=device-width"><button onclick="step()">试试</button><script>function step(){document.querySelector("button").innerText="完成"}</script>'
  const opts={functions:['step'],verify:async p=>{await p.tap('button');assert.equal(await p.innerText('button'),'完成')}}
  async function rejects(html,extra={}){
   fs.writeFileSync(src,html);const before=fs.existsSync(dst)?fs.readFileSync(dst):null
   await assert.rejects(publish(b,src,dst,{...opts,...extra}))
   assert.deepEqual(fs.existsSync(dst)?fs.readFileSync(dst):null,before)
   assert.equal(fs.readdirSync(directory).filter(p=>p.startsWith('.preview-')).length,0)
  }
  await rejects('');await rejects(ok.slice(0,-9))
  fs.writeFileSync(src,ok);assert((await publish(b,src,dst,opts)).opened);assert.equal(fs.readFileSync(dst,'utf8'),ok)
  await rejects(ok+'<script>bad token</script>');await rejects(ok+'<img src="unavailable.png">')
  await rejects(ok.replace('step()">','missing()">'));await rejects(ok,{functions:['more']})
  await rejects(ok,{verify:async()=>fs.writeFileSync(src,'other')})
  fs.writeFileSync(src,ok)
  await assert.rejects(publish(b,src,dst,{verify:async()=>fs.writeFileSync(dst,'concurrent')}))
  assert.equal(fs.readFileSync(dst,'utf8'),'concurrent')
  fs.writeFileSync(src,ok+'<p>二稿</p>')
  assert((await publish(b,src,dst,opts)).opened)
  assert.equal(fs.readFileSync(dst,'utf8'),ok+'<p>二稿</p>')
  assert.equal(fs.readdirSync(directory).length,2)
  console.log('proof-page: 2 successful deliveries, 8 rejected cases, no preview left')
 }finally{await b.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
