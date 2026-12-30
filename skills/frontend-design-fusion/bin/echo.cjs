'use strict'
// Evidence for a human comparison only. Do not transmit this private output
// to an author. Nothing is selected, ranked, rewritten or rejected here.
const {compare}=require('./worlds.cjs')
const axes=['image','family','space','action','role','handoff']
const clean=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{Letter}\p{Number}]/gu,'')
function substrings(list,exclusions){
 const map=new Map()
 for(const term of list){
  const norm=clean(term)
  if(norm.length>400)throw Error('use short labels, not paragraphs')
  const a=Array.from(norm)
  for(let i=0;i<a.length-1;i++)for(let n=2;n<=Math.min(9,a.length-i);n++){
   const part=a.slice(i,i+n).join('')
   if(!/\p{Letter}/u.test(part)||exclusions.some(s=>s.includes(part)))continue
   if(!map.has(part))map.set(part,term)
  }
 }
 return map
}
function echo(pair,excludedText=''){
 const strict=compare(pair)
 if(typeof excludedText!=='string')throw Error('brief must be text')
 const clues={}
 for(const key of axes){
  const ignore=[clean(excludedText),...(pair.required?.[key]||[]).map(clean)]
  const [a,b]=pair.drafts.map(z=>substrings(z[key],ignore))
  const matches=[...a.keys()].filter(s=>b.has(s)).sort((u,v)=>Array.from(v).length-Array.from(u).length||u.localeCompare(v))
  let used=[]
  for(const s of matches){
   if(used.some(z=>z.shared.includes(s)))continue
   used.push({shared:s,left:a.get(s),right:b.get(s)})
   if(used.length>=10)break
  }
  if(used.length)clues[key]=used
 }
 const hit=k=>clues[k]?.length>0
 const source=hit('image')||hit('family'),event=hit('action')||hit('handoff')||hit('role')
 return {strict:strict.review,clues,attention:source&&event?'同看物件与事件':source?'核对主物家族':event?'核对事件因果':'仍需人工复述',
   guide:'词片不能证明同源。先删题面约束、共同材料和惯用动作，再复述双方世界。只有关键机制与来源都重合才建议移开；若两案作用已不同就保留。'}
}
module.exports={echo}
if(require.main===module){
 try{
 const {pair,brief=''}=JSON.parse(require('node:fs').readFileSync(0,'utf8'))
 console.log(JSON.stringify(echo(pair,brief),null,2))
 }catch(e){console.error(e instanceof SyntaxError?'Invalid JSON':e.message);process.exitCode=1}
}
