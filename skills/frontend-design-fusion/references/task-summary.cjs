'use strict'
const median=a=>{
 if(!a.length)return null
 a.sort((x,y)=>x-y)
 return a[Math.floor((a.length-1)/2)]/2+a[Math.floor(a.length/2)]/2
}
function summarize(rows){
 if(!Array.isArray(rows)||!rows.length)throw Error('expected nonempty task array')
 const ids=new Set(),groups=new Map(),str=s=>typeof s==='string'&&s.trim().length&&s===s.trim(),num=x=>Number.isSafeInteger(x)&&x>=0
 for(const row of rows){
  if(!row)throw Error('missing task')
  const {run,source,task,variant,device,ok,actions,elapsedMs,errors,reason}=row
  if(![run,task,variant,device].every(str)||ids.has(run)||!['script','human'].includes(source)||typeof ok!=='boolean'||!num(actions)||!Number.isFinite(elapsedMs)||elapsedMs<0||!num(errors)||(!ok&&!str(reason)))throw Error('invalid or duplicate task '+run)
  ids.add(run)
  const key=JSON.stringify([source,task,variant,device])
  if(!groups.has(key))groups.set(key,{source,task,variant,device,attempts:0,completed:0,errors:0,steps:[],times:[],failed:[]})
  const g=groups.get(key);g.attempts++;g.errors+=errors
  if(ok){g.completed++;g.steps.push(actions);g.times.push(elapsedMs)}
  else g.failed.push({run,reason})
 }
 return Array.from(groups.values(),({steps,times,...g})=>({...g,rate:g.completed/g.attempts,medianActions:median(steps),medianMs:median(times)}))
}
if(require.main===module)console.log(JSON.stringify(summarize(JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'))),null,2))
module.exports=summarize
