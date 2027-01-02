'use strict'
// The evaluator sees the two recordings under random handles. No source inspection or scoring.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process')
const load=f=>JSON.parse(fs.readFileSync(f,'utf8'))
const round=x=>Math.round(x*100)/100
const compact=name=>String(name).replace(/·\d+$/,'').slice(0,17)
function view(report){
 return report.result.map(r=>{
  const [w,h]=r.device
  const key=r.device.join('-')
  const obs=report.independent?.find(z=>z.device?.join('-')===key)
  const s=obs?.session,rows=s?.sequence?.frames||[],end=s?.whole?.span
  const events=r.steps.flatMap(l=>l.events||[]).filter(e=>e.trusted)
  const scroll=r.steps.map(q=>q.scroll?.[1]).filter(Number.isFinite)
  const reverse=scroll.some((y,i)=>i>0&&scroll[i-1]>y)
  const frames=[]
  for(const f of rows){
   if(frames.length&&f.y<frames.at(-1).y)break
   if(frames.length&&f.y===frames.at(-1).y)continue
   const layers=f.subjects.filter(m=>(m.exposure??m.area)>.009).sort((a,b)=>(b.exposure??b.area)-(a.exposure??a.area)).slice(0,3).map(m=>({
    label:compact(m.label),x:round(m.cx/w),y:round((m.cy-f.y)/h),w:round(m.w/w),h:round(m.h/h),
    area:round(m.exposure??m.area),clip:m.reveal,alpha:m.opacity,unknown:m.uncertain}))
   frames.push({y:f.y,layers})
  }
  const chapters=(s?.sequence?.chapters||[]).map(o=>[o.title?.slice(0,16),o.range,compact(o.lead||'')])
  const run=(s?.pace?.episodes||[]).slice(0,9).map(o=>[o.range,o.peak,o.kind,o.actors.map(a=>compact(a||''))])
  const pauses=s?.pace?.brief?.停住和折返后属性差异_空值为位置不符
  const issues=[...r.errors,...r.steps.filter(v=>v.error).map(v=>v.error),...(obs?.error?[obs.error]:[])]
  return {key,frames,issues,summary:{视窗:key,实走_下行末端_文档行程:end,滚轮输入:events.filter(e=>e.type==='wheel').length,
    手势落点:scroll,回滚:reverse,章节范围与画面:chapters,变化_区间峰值类型主体:run,停驻和回看:pauses,
    原位折返差异:s?.sequence?.returns?.slice(0,3),低谷:s?.pace?.dips?.slice(0,3),异常:issues.slice(0,2)}}
 })
}
function compare(a,b){
 if(!a||!b||a.key!==b.key)return {状态:'视窗不匹配'}
 const A=a.frames,B=b.frames
 if(!A.length||!B.length||Math.min(A.at(-1).y,B.at(-1).y)<1)return {状态:'缺少可比轨迹，不能确认相同'}
 const first=A.at(-1).y,second=B.at(-1).y
 const target=(f,max)=>f.y/max
 const near=(f)=>B.reduce((prev,next)=>Math.abs(target(next,second)-target(f,first))<Math.abs(target(prev,second)-target(f,first))?next:prev)
 const matches=[]
 for(const f of A){
  const g=near(f)
  if(Math.abs(target(f,first)-target(g,second))>.032)continue
  const x=f.layers,y=g.layers
  if(!x.length&&!y.length)continue
  // Compare material identity before motion. Document-local browser IDs never cross contexts.
  const distinct=x[0]?.label!==y[0]?.label
  const related=x.flatMap(m=>{
   const found=y.filter(j=>j.label===m.label)
   if(found.length!==1||x.filter(z=>z.label===m.label).length!==1)return []
   const n=found[0]
   return [Math.max(...['x','y','w','h','alpha','clip','area'].map(k=>Math.abs((m[k]??0)-(n[k]??0))))]
  })
  const gap=Math.max(0,...related)
  const format=o=>o.slice(0,2).map(v=>[v.label,v.x,v.y,v.area])
  matches.push({a:f.y,b:g.y,changed:distinct||gap>.12,distinct,gap:round(gap),x:format(x),y:format(y)})
 }
 if(!matches.length)return {状态:'没有捕获可对照的大主体，结论未知'}
 const changed=matches.filter(i=>i.changed)
 const examples=[]
 for(const v of changed.slice().sort((i,j)=>Number(j.distinct)-Number(i.distinct)||j.gap-i.gap)){
  if(examples.every(e=>Math.abs(e.a-v.a)>first*.12))examples.push(v)
  if(examples.length===3)break
 }
 return {行程:[first,second],可比位置:matches.length,需复看位置:changed.length,示例_位置与主体中心及面积:examples,说明:'按行程比例近邻对齐。图名、换行、遮挡或标注会影响结果。数量只定位，不衡量收益。'}
}
async function take(cwd,label){
 if(!/^[a-z0-9_-]{1,26}$/.test(label))throw Error('Invalid take name')
 const plan={visit:true,steps:[['sweep',144,22],['wait',220],['sweep',-144,11],['wait',120],['sweep',72,4]]}
 const file=path.join(cwd,'take-'+label+'.json')
 fs.writeFileSync(file,JSON.stringify(plan),{flag:'wx'})
 await new Promise((ok,fail)=>cp.execFile(process.execPath,[path.join(__dirname,'walk.cjs'),file,label],{cwd,maxBuffer:1024*1024},(err,stdout,stderr)=>err?fail(Error(stderr.slice(0,280))):ok()))
 return view(load(path.join(cwd,'evidence',label,'report.json')))
}
async function main(){
 const [mode,tag]=process.argv.slice(2),cwd=process.cwd()
 const id=tag||String(Date.now())
 if(!['open','test','pair'].includes(mode))throw Error('audition.cjs open | test [id] | pair [id]')
 const pair=mode==='pair'
 const index=path.join(cwd,'audition-start.json')
 if(mode==='open'&&(fs.existsSync(index)||fs.existsSync('evidence/opening/report.json')))throw Error('Baseline exists. Keep it and use test or prepare a new study.')
 const initial=mode==='open'&&fs.existsSync('take-opening.json')?'open'+id:'opening'
 const baseline=()=>{const k=fs.existsSync(index)?load(index).label:'opening'
  if(!/^open[a-z0-9_-]{1,22}$/.test(k))throw Error('Invalid opening reference')
  return view(load(path.join('evidence',k,'report.json')))
 }
 const sets=pair?await Promise.all(['x','y'].map(k=>take(path.join(cwd,k),'blind'+id))):
  (mode==='open'?[await take(cwd,initial)]:[baseline(),await take(cwd,'try'+id)])
 if(mode==='open')fs.writeFileSync(index,JSON.stringify({label:initial}),{flag:'wx'})
 const names=pair?['X','Y']:['起点','候选']
 const diff=sets.length===2?sets[0].map(v=>compare(v,sets[1].find(q=>q.key===v.key))):[]
 console.log('实际浏览器滚动。不能据面积、变动次数或静止直接判断好坏。未检测项保留未知。')
 for(const [i,s]of sets.entries())for(const v of s)console.log(names[i],JSON.stringify(v.summary).slice(0,1350))
 for(const item of diff)console.log('相同视窗双稿对读',JSON.stringify(item))
 const dest='observed-'+mode+'-'+id+'.json'
 fs.writeFileSync(dest,JSON.stringify({names,sets,diff}),{flag:'wx'})
 console.log('完整几何记录',dest)
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
module.exports={view,compare}
