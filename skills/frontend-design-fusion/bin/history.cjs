'use strict'
const fs=require('node:fs'),path=require('node:path')
function ledger(dir,measurements,current){
 const a=[]
 for(const z of measurements){
  if(z.error){a.push({id:z.device+' / 执行',status:'未测',value:z.error});continue}
  for(const x of z.session?.observations||[])a.push({id:z.device+' / '+x.key,status:x.status,value:x.value})
 }
 for(const z of current){
  const seen=new Map(),warn=[]
  for(const [i,v]of z.steps.entries()){
   const dlg=v.overlays?.some(l=>l.id.startsWith('dialog'))
   if(dlg)continue
   if(v.focus&&!v.focus.ownsCenter&&v.step[0]==='key')warn.push([i,'中心不可命中',v.focus.id])
   for(const item of v.controls||[]){
    if(!item.id||item.disabled||item.rect[1]<0)continue
    const key=item.id+' '+item.text
    if(item.ownsCenter&&item.rect[1]+item.rect[3]<=z.device[1]&&seen.has(key)){
     const prior=seen.get(key)
     if(prior.i===i-1&&Math.abs(prior.scroll-v.scroll[1])<=2&&Math.abs(prior.y-item.rect[1])>Math.max(15,item.rect[3])&&!['wheel','move','drag'].includes(v.step[0]))warn.push([i,'位置突变',item.id,prior.y,item.rect[1]])
    }
    seen.set(key,{y:item.rect[1],scroll:v.scroll?.[1],i})
   }
   if(v.intersections?.length)warn.push([i,'层下的操作目标',v.intersections.slice(0,2)])
  }
  if(warn.length)a.push({id:z.device+' / 作者所走路径',status:'复看',value:warn.slice(0,6)})
 }
 const prev=[]
 const folder=path.join(dir,'evidence')
 if(fs.existsSync(folder))for(const f of fs.readdirSync(folder)){
  if(!/^[a-zA-Z0-9_-]{1,36}$/.test(f))continue
  try{let k=JSON.parse(fs.readFileSync(path.join(folder,f,'checks.json'),'utf8'));prev.push({tag:f,...k})}catch{}
 }
 prev.sort((x,y)=>x.time-y.time)
 const compare=[]
 for(const v of a.filter(x=>!x.id.endsWith('作者所走路径'))){
  const p=prev.find(x=>x.entries?.some(r=>r.id===v.id));if(!p)continue
  const b=p.entries.find(r=>r.id===v.id)
  compare.push({base:p.tag,id:v.id,from:b.status,to:v.status,changed:JSON.stringify(b.value)!==JSON.stringify(v.value)})
 }
 return {time:Date.now(),entries:a,compare}
}
function explain(c){
 const lines=['独立抽样。复看仅代表需要核实，未触发与未测都不能当作通过。']
 for(const o of c.entries)lines.push(o.status+' '+o.id+' '+JSON.stringify(o.value).slice(0,o.id.includes('近看与全程')?1700:o.id.includes('全程取景与折返')?1400:o.id.includes('整站观看顺序')?1000:365))
 for(const o of c.compare)if(o.changed||o.from!==o.to)lines.push('与 '+o.base+' 比较 '+o.id+' '+o.from+' → '+o.to)
 return lines.join('\n')+'\n'
}
module.exports={ledger,explain}
