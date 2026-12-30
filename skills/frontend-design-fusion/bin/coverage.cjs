'use strict'
// Compare locked in-scope drafts only. All descriptions stay with the director.
const actions=Object.freeze({
 source:'请把自己补入的中心物象连同它的行业暂时撤下。换到毫不相关而且你能准确画出的现场。让真实的物体关系承担原题的操作。',
 event:'拿掉原有动机和结局。让原有选择真正造成一件不同的事，重写因果中间发生的动作、谁得到好处和谁要承担代价。不能只换名字。',
 space:'收起原有景别和排布。把观察者放在第一个会改变的位置，画出从那里才看得见的关系，让起手与结果都一眼可懂。'
})
const axes=Object.keys(actions),tiers=['both','event','image']
const check=(v,m)=>{if(!v)throw Error(m)}
function obj(v,list){
 check(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===list.length&&list.every(x=>Object.hasOwn(v,x)),'Unexpected fields')
}
function plan(input){
 obj(input,['groups','links'])
 const {groups,links}=input
 check(Array.isArray(groups)&&groups.length>=1&&groups.length<=4,'One to four pairs')
 const drafts=new Map()
 groups.forEach((pair,j)=>{
  check(Array.isArray(pair)&&pair.length===2,'Two independent drafts in each pair')
  pair.forEach(d=>{
   obj(d,['id','text'])
   check(typeof d.id==='string'&&/^[a-zA-Z0-9_-]{1,24}$/.test(d.id)&&!drafts.has(d.id),'Duplicate or invalid draft')
   check(typeof d.text==='string'&&d.text.trim().length>=2&&d.text.length<=12000,'Invalid text')
   drafts.set(d.id,{group:j,text:d.text,axes:new Set()})
  })
 })
 const seen=new Set()
 check(Array.isArray(links)&&links.length<=28,'Each pair once')
 const terms=links.map((e,j)=>{
  obj(e,['pair','quotes','tier','move'])
  check(Array.isArray(e.pair)&&e.pair.length===2&&e.pair.every(id=>drafts.has(id))&&e.pair[0]!==e.pair[1],'Unknown or repeated draft')
  let key=e.pair.slice().sort().join('/')
  check(!seen.has(key),'Duplicate pair');seen.add(key)
  check(Array.isArray(e.quotes)&&e.quotes.length===2&&e.quotes.every((q,i)=>typeof q==='string'&&q.trim().length>=2&&drafts.get(e.pair[i]).text.includes(q)),'Missing bilateral evidence')
  check(tiers.includes(e.tier)&&Array.isArray(e.move)&&e.move.length>=1&&e.move.length<=2&&new Set(e.move).size===e.move.length&&e.move.every(k=>axes.includes(k)),'Tier or axes')
  check(e.tier!=='both'||(e.move.includes('source')&&e.move.includes('event')),'Both needs source and event')
  check(e.tier!=='event'||e.move.includes('event'),'Event needs event')
  check(e.tier!=='image'||e.move.includes('source'),'Image needs source')
  const [left,right]=e.pair.map(x=>drafts.get(x))
  for(let q of e.move){left.axes.add(q);right.axes.add(q)}
  return {j,same:left.group===right.group,rank:tiers.indexOf(e.tier)+1,...e}
 })
 const options=groups.map(pair=>{
  let out=[null]
  for(const k of [1,0]){
   const id=pair[k].id
   let tags=axes.filter(a=>drafts.get(id).axes.has(a))
   for(let i=0;i<tags.length;i++){
    out.push({id,move:[tags[i]],k})
    for(let j=i+1;j<tags.length;j++)out.push({id,move:[tags[i],tags[j]],k})
   }
  }
  return out
 })
 let best=null,attempts=0
 function less(a,b){
  for(let j=0;j<a.length;j++)if(a[j]!==b[j])return a[j]<b[j]
  return false
 }
 function search(level,choice){
  if(level<groups.length){for(const v of options[level])search(level+1,v?choice.concat(v):choice);return}
  attempts++
  const misses=[0,0,0,0],unresolved=[]
  for(let e of terms){
   if(choice.some(v=>e.pair.includes(v.id)&&e.move.every(k=>v.move.includes(k))))continue
   if(e.same)misses[0]++
   misses[e.rank]++;unresolved.push(e.j)
  }
  const cost=misses.concat(choice.length,choice.reduce((a,v)=>a+v.move.length,0),choice.filter(e=>!e.k).length)
  if(!best||less(cost,best.cost))best={cost,unresolved,chosen:choice.map(({id,move})=>({id,move}))}
 }
 search(0,[])
 return {...best,attempts}
}
function brief(input,id){
 const row=plan(input).chosen.find(v=>v.id===id)
 check(input.groups.flat().some(d=>d.id===id),'No such designation')
 return row?row.move.map(a=>actions[a]).join('\n'):'保留自己的选定构想，让动作、现场和接手后的结果都能看懂。'
}
module.exports={plan,brief,actions}
if(require.main===module){
 const input=JSON.parse(require('node:fs').readFileSync(0,'utf8'))
 if(process.argv[2]==='--brief')console.log(brief(input,process.argv[3]))
 else console.log(JSON.stringify(plan(input),null,2))
}
