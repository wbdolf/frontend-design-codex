'use strict'
// Reads only the provided anonymous prose and briefs. Intended for the
// director's private reread. Output is never sent to a competing author.
const norm = s => s.normalize('NFKC').toLowerCase()
function tokens(s) {
 const hits = new Set()
 for (const block of norm(s).match(/[\p{L}\p{N}]+/gu)||[]) {
  const a = [...block]
  for(let i=0;i<a.length-1;i++){
   let t=a[i]
   for(let n=i+1;n<Math.min(i+10,a.length);n++){
    t+=a[n]
    if(/\p{L}/u.test(t))hits.add(t)
   }
  }
 }
 return hits
}
function cite(s,u) {
 const pos=s.indexOf(u)
 return [...s.slice(0,pos)].slice(-12).join('')+s.slice(pos,pos+u.length)+[...s.slice(pos+u.length)].slice(0,12).join('')
}
function inspect({entries,shared=''}) {
 if(!Array.isArray(entries)||entries.length<2||entries.length>36||typeof shared!=='string'||shared.length>4000)throw TypeError('Use 2 to 36 short texts')
 const ids=new Set(),common=tokens(shared),index=new Map(),pairs=new Map()
 const rows=entries.map(({id,text,brief=''})=>{
  if(typeof id!=='string'||!id.match(/^[\w-]{1,48}$/)||ids.has(id)||typeof text!=='string'||!text.trim()||text.length>4500||typeof brief!=='string'||brief.length>6000)throw TypeError('Unique ids and short separate texts required')
  ids.add(id)
  return {id,text:norm(text),exclude:tokens(brief)}
 })
 for(let i=0;i<rows.length;i++){
  for(const term of tokens(rows[i].text)){
   if(common.has(term)||rows[i].exclude.has(term))continue
   if(!index.has(term))index.set(term,[])
   index.get(term).push(i)
  }
 }
 for(const [term,group] of index){
  if(group.length<2)continue
  for(let b=1;b<group.length;b++)for(let a=0;a<b;a++){
   const k=group[a]+','+group[b]
   if(!pairs.has(k))pairs.set(k,[])
   pairs.get(k).push({term,count:group.length})
  }
 }
 const results=[]
 for(const [k,hits] of pairs){
  const items=k.split(',').map(i=>rows[i]),p=[]
  hits.sort((a,b)=>a.count-b.count||[...b.term].length-[...a.term].length||a.term.localeCompare(b.term,'zh'))
  for(const hit of hits){
   if(p.some(q=>q.term.includes(hit.term)))continue
   p.push(hit)
   if(p.length>=48)break
  }
  results.push({ids:items.map(u=>u.id),evidence:p.map(h=>({...h,context:items.map(x=>cite(x.text,h.term))}))})
 }
 return {size:entries.length,results,note:'这里同时涵盖落选构想和选定构想。次数指给定材料中排除约定用语后含这个词片的篇数，既不代表创意质量，也不能判定同源。先核原句，后看图。'}
}
module.exports={inspect}
if(require.main===module){
 try{console.log(JSON.stringify(inspect(JSON.parse(require('fs').readFileSync(0,'utf8'))),null,1))}
 catch(e){console.error('Input error:',e.message.slice(0,100));process.exitCode=1}
}
