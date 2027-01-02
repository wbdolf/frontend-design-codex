'use strict'
const fs=require('fs'),path=require('path'),crypto=require('crypto')
function inspect(root){
 const files=fs.readdirSync(root,{recursive:true}).filter(f=>fs.lstatSync(path.join(root,f)).isFile())
 const source=files.filter(f=>/\.(html?|css|js|mjs)$/i.test(f)).map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n')
 return {assets:files.filter(f=>/\.(webp|png|jpg|jpeg|svg|avif|glb|gltf|mp4|webm|woff2)$/i.test(f)).map(f=>{
  const data=fs.readFileSync(path.join(root,f))
  return {f,bytes:data.length,sha:crypto.createHash('sha256').update(data).digest('hex'),literal:source.includes(path.basename(f))}
 }),inlineSvg:(source.match(/<svg\b/gi)||[]).length,canvas:/getContext\(/.test(source),note:'引用线索不保证加载或画面质量。用浏览器核实主体、裁切和操作。'}
}
if(require.main===module)console.log(JSON.stringify(inspect('site')))
module.exports={inspect}
