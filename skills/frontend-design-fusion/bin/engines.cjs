'use strict'
// Discover project-local browser builds. Do not install or evaluate dependency files.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const dir=process.cwd()
const packs={
 gsap:['gsap',['gsap.min.js'],'重叠与分组、相对时点、SVG 变换原点、路径属性或多段重排。gsap.timeline({paused:true}) 用 addLabel、fromTo 和 position 编排，按实际行程 .progress(p)'],
 trigger:['gsap',['gsap.min.js','ScrollTrigger.min.js'],'需要多个独立触发范围或响应式刷新时，在 GSAP 基础上注册插件。与手写进度二选一，清理旧实例'],
 motion:['motion',['motion.js','LICENSE.md'],'DOM 与多段关键帧组合。Motion.animate(sequence,{autoplay:false})，在序列内用 at 安排并行与错开；按实际行程设置 time=duration*p']
}
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
const regular=p=>fs.existsSync(p)&&fs.realpathSync(p)===p&&fs.statSync(p).isFile()
function find(key){
 const [lib,artifacts,why]=packs[key]
 const roots=[path.join(dir,'tools',lib),path.resolve(__dirname,'../kit',lib)]
 const src=roots.find(x=>[...artifacts,'origin.json'].every(file=>regular(path.join(x,file))))
 if(!src)return {key,available:false}
 const names=artifacts.concat('origin.json'),version=JSON.parse(fs.readFileSync(path.join(src,'origin.json'))).version
 return {key,available:true,src,names,version,why,bytes:artifacts.reduce((s,k)=>s+fs.statSync(path.join(src,k)).size,0)}
}
function stage(k,story=false){
 const info=find(k)
 if(!info.available)throw Error('No complete local build. Keep the readable baseline.')
 const root=path.join(dir,'site')
 if(fs.realpathSync(root)!==root)throw Error('Expected a real site directory')
 const dest=path.join(root,'vendor',packs[k][0])
 for(const d of [path.dirname(dest),dest]){
  if(!fs.existsSync(d))fs.mkdirSync(d)
  if(fs.realpathSync(d)!==d||!fs.statSync(d).isDirectory())throw Error('Cannot use linked directory')
 }
 const files=info.names.map(n=>[path.join(info.src,n),path.join(dest,n)])
 if(story){
  const clock=path.resolve(__dirname,'../kit/scroll-score.js')
  if(!regular(clock))throw Error('Missing progress driver')
  files.push([clock,path.join(root,'vendor/scroll-score.js')])
 }
 for(const [s,t]of files)if(fs.existsSync(t)&&(!regular(t)||hash(s)!==hash(t)))throw Error('Existing asset differs. Will not replace '+path.basename(t))
 for(const [s,t]of files){
  if(!fs.existsSync(t))fs.copyFileSync(s,t,fs.constants.COPYFILE_EXCL)
  if(hash(s)!==hash(t))throw Error('Copy mismatch')
  if(t.endsWith('.js'))console.log('<script src="./'+path.relative(root,t).split(path.sep).join('/')+'"></script>')
 }
 console.log(info.why)
}
if(require.main===module){
 const pick=process.argv[2]
 if(pick==='--fit'){
  const available=Object.keys(packs).filter(k=>find(k).available)
  console.log(JSON.stringify(require('./choice.cjs').fit(process.argv.slice(3).flatMap(s=>s.split(',')),available)))
 }else if(pick&&Object.hasOwn(packs,pick))stage(pick,process.argv[3]==='story')
 else if(!pick){
  console.log('按已选构图运行 node "$GENESIS/bin/engines.cjs" --fit 关系词… 。输入只有滚动也能承载复杂多轨。relay 跨段交棒 / coupled 多主体相互制约 / sequence DOM 序列 / vector 矢量 / repeat 相对节拍 / responsive 多触发区间 / single 单一映射 / static 静读 / paint 自绘 / blocked 禁用外库 / existing 复用已有驱动。')
  for(const k of Object.keys(packs)){
   const x=find(k)
   console.log(x.available?k+' '+x.version+' '+x.bytes+' bytes — '+x.why:k+' 缺少可用离线构建或声明')
  }
  console.log('确定使用后 node "$GENESIS/bin/engines.cjs" <gsap|trigger|motion> 复制所选构建与声明。额外参数 story 同时带出 scrollStory 和 scrollScore，别与 ScrollTrigger 双驱动。')
 }else throw Error('Unknown offline selection')
}
module.exports={find,stage}
