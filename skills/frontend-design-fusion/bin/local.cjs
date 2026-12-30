'use strict'
const fs=require('node:fs'),path=require('node:path')
function load(){
  const from=process.env.FUSION_PW
  if(from)return require(path.resolve(from))
  for(const mod of ['playwright','playwright-core']){
    let file
    try{file=require.resolve(mod,{paths:[process.cwd(),__dirname]})}catch(e){continue}
    return require(file)
  }
  throw Error('Use existing Playwright in the project or set FUSION_PW to a trusted local entry file. No installation attempted.')
}
async function browser(){
  const pw=load()
  const engine=process.env.FUSION_BROWSER||'chromium'
  if(!['chromium','webkit','firefox'].includes(engine))throw Error('Unknown engine')
  const opts=engine==='chromium'?(process.env.FUSION_CHROME ? {executablePath:path.resolve(process.env.FUSION_CHROME)}:process.env.FUSION_CHANNEL==='bundled'?{}:{channel:process.env.FUSION_CHANNEL||'chrome'}):{}
  return pw[engine].launch(opts)
}
function resultDir(p){
  if(!p)throw Error('Supply a new output directory')
  const out=path.resolve(p)
  if(fs.existsSync(out))throw Error('Preserve existing work. Supply a fresh directory: '+out)
  fs.mkdirSync(out,{recursive:true})
  return out
}
function js(o){return JSON.stringify(o).replace(/</g,'\\u003c')}
function xml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;', '<':'&lt;', '>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
module.exports={browser,fs,path,resultDir,js,xml}
