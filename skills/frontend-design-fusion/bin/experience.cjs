#!/usr/bin/env node
// Read-only project records. Store only de-identified observations, never raw drafts.
const fs=require('node:fs')
function compare(rows,tag){
 if(!Array.isArray(rows)||!tag)throw Error('Pass a list of observations and a tag')
 const seen=new Set()
 for(const r of rows){
  if(!['tag','case','action','evidence','limit'].every(k=>typeof r[k]==='string'&&r[k].trim())||!['win','loss','mixed'].includes(r.outcome))throw Error('Incomplete observation')
  const key=JSON.stringify([r.tag,r.case,r.action])
  if(seen.has(key))throw Error('Duplicate case for an action')
  seen.add(key)
 }
 const picked=rows.filter(r=>r.tag===tag)
 return [...new Set(picked.map(r=>r.action))].map(action=>{
  const matches=picked.filter(r=>r.action===action)
  const wins=matches.filter(r=>r.outcome==='win').length
  return {action,wins,observations:matches.length,
   status:matches.some(r=>r.outcome!=='win')?'inspect-counterexample':wins>=2?'candidate-for-retest':'single-case',
   records:matches.map(({case:id,evidence,limit,outcome})=>({id,evidence,limit,outcome}))}
 })
}
module.exports={compare}
if(require.main===module)console.log(JSON.stringify(compare(JSON.parse(fs.readFileSync(process.argv[2],'utf8')),process.argv[3]),null,2))
