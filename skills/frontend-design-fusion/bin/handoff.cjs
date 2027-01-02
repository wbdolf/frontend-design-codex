'use strict'
const fs=require('fs')
if(!fs.existsSync('.studio/open')||!fs.statSync('site/index.html').size)throw Error('No coordinator or draft. Do not claim independent review.')
if(fs.existsSync('direction.md')||fs.existsSync('.studio/ready')||fs.existsSync('.studio/received'))throw Error('Stale review. Use a fresh handoff directory.')
fs.writeFileSync('.studio/ready',String(Date.now()),{flag:'wx'})
const start=Date.now()
const id=setInterval(()=>{
 if(fs.existsSync('direction.md')){
  clearInterval(id)
  console.log(fs.readFileSync('direction.md','utf8'))
  fs.writeFileSync('.studio/received',String(Date.now()))
 }else if(Date.now()-start>65000){
  clearInterval(id);console.error('No review received within the handoff window.');process.exitCode=1
 }
},100)
