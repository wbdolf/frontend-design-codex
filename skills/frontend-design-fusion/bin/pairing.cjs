#!/usr/bin/env node
'use strict'
// Local copies of trusted static exports only. Never runs a model or promotes a winner.
const fs=require('node:fs'),path=require('node:path'),{createHash,randomInt}=require('node:crypto')
const {join}=path
function must(ok,msg){if(!ok)throw Error(msg)}
const save=(f,data)=>fs.writeFileSync(f,JSON.stringify(data,null,2),{flag:'wx',mode:0o600})
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'))
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function tree(root){
 const out=[]
 function collect(p){
  const s=fs.lstatSync(p)
  must(!s.isSymbolicLink(),'No links in the site export')
  if(s.isFile())out.push([path.relative(root,p),createHash('sha256').update(fs.readFileSync(p)).digest('hex')])
  else{
   must(s.isDirectory(),'Expected a regular file or directory')
   for(const k of fs.readdirSync(p).sort()){
    must(!k.startsWith('.')&&k!=='node_modules','Supply a clean, public build without hidden files or node_modules')
    collect(join(p,k))
   }
  }
 }
 collect(root)
 must(out.some(([k])=>k==='index.html'),'Expected a static export with index.html')
 return out
}
function copy(from,to,expected){
 must(!fs.existsSync(to),'New destination required')
 fs.cpSync(from,to,{recursive:true,force:false,errorOnExist:true})
 must(equal(tree(to),expected),'Copy differs from the frozen source')
}
function stage(source,base){
 source=fs.realpathSync(source)
 const initial=tree(source)
 const real=join(fs.realpathSync(path.dirname(base)),path.basename(base))
 must(!real.startsWith(source+path.sep)&&real!==source,'Use a new sibling directory outside the site')
 fs.mkdirSync(base,{mode:0o700})
 copy(source,join(base,'original','site'),initial)
 copy(source,join(base,'director','site'),initial)
 save(join(base,'original.json'),initial)
}
function inspect(base){
 const original=read(join(base,'original.json'))
 must(equal(tree(join(base,'original/site')),original),'Original changed')
 const candidate=tree(join(base,'director/site'))
 return {original,candidate}
}
function deal(base){
 const hashes=inspect(base),dir=join(base,'judge')
 must(!fs.existsSync(join(base,'sealed.json')),'Already dealt')
 fs.mkdirSync(dir,{mode:0o700})
 const order=randomInt(2)?['candidate','original']:['original','candidate']
 for(const [i,key] of ['x','y'].entries()){
  const role=order[i],from=role==='original'?'original':'director'
  copy(join(base,from,'site'),join(dir,key,'site'),hashes[role])
  const normalize=p=>{if(fs.statSync(p).isDirectory())for(const k of fs.readdirSync(p))normalize(join(p,k));fs.utimesSync(p,1,1)}
  normalize(join(dir,key))
 }
 save(join(base,'sealed.json'),{order,hashes})
}
function verify(base){
 const {order,hashes}=read(join(base,'sealed.json'))
 must(equal([...order].sort(),['candidate','original'])&&equal(inspect(base),hashes),'Submission changed')
 const judge=join(base,'judge')
 for(const [i,k] of ['x','y'].entries())must(equal(tree(join(judge,k,'site')),hashes[order[i]]),'Anonymous copy changed')
 const v=read(join(judge,'verdict.json'))
 must(['X','Y','tie','unknown'].includes(v.winner)&&['difference','reason','risk'].every(k=>typeof v[k]==='string'&&v[k].trim()),'Incomplete verdict')
 const specific=['X','Y'].includes(v.winner)
 must(!specific||!equal(hashes.original,hashes.candidate),'Identical exports. Keep tie or unknown.')
 const paired=fs.readdirSync(judge).filter(n=>/^observed-pair-[\w-]+\.json$/.test(n)).some(n=>{
  const id=n.slice('observed-pair-'.length,-5)
  const sets=['x','y'].map((k,i)=>{
   const report=read(join(judge,k,'evidence','blind'+id,'report.json')),known=Object.fromEntries(hashes[order[i]])
   return report.result.filter(x=>x.files['index.html']&&Object.entries(x.files).every(([f,h])=>known[f]===h)
    &&!x.errors.length&&!x.steps.some(s=>s.error)&&x.steps.some(s=>s.events?.some(e=>e.trusted&&e.type==='wheel'))&&(!specific||new Set(x.steps.map(q=>q.scroll?.[1])).size>1||x.steps.some(q=>q.events?.some(e=>e.trusted&&['click','input','change','keydown'].includes(e.type))))).map(x=>x.device.join('-')).sort()
  })
  return new Set(sets[0]).size>=2&&equal(sets[0],sets[1])
 })
 must(paired||v.winner==='unknown','Missing matched browser evidence. Keep the result unverified.')
 return {copiesIntact:true,pairedInputs:paired}
}
if(require.main===module){
 const [cmd,...args]=process.argv.slice(2)
 if(cmd==='prepare'&&args.length===2)stage(...args.map(v=>path.resolve(v)))
 else if(cmd==='deal'&&args.length===1)deal(path.resolve(args[0]))
 else if(cmd==='verify'&&args.length===1)console.log(JSON.stringify(verify(path.resolve(args[0]))))
 else throw Error('Use prepare STATIC_EXPORT NEW_FOLDER | deal FOLDER | verify FOLDER')
}
module.exports={stage,deal,verify}
