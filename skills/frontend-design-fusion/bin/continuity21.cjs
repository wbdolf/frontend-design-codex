'use strict'
// Surfaces loss of control independently of the primary task outcome.
function audit(frames){
 const changes=[],base=frames.find(f=>f?.rows.some(r=>r.layer))
 if(!base)return changes
 const usable=r=>r?.visible>=90&&r.hit>=6&&r.alpha>.35
 const prior=new Map(base.rows.filter(r=>r.layer&&usable(r)).map(r=>[r.key,r]))
 let bg=base.y,seen=new Map()
 for(const [i,f] of frames.entries()){
  if(!f||f.t<base.t||!f.rows.some(r=>r.layer))continue
  if(f.y!==bg){changes.push([i,'background',bg,f.y]);bg=f.y}
  for(const [id,r] of prior){
   const cur=f.rows.find(x=>x.layer&&x.key===id)
   const state=!cur?'unknown':usable(cur)?'available':!cur.hit||!cur.visible||!cur.alpha?'lost':'partial'
   if(state!==(seen.get(id)||'available'))changes.push([i,r.name,state,cur?.visible,cur?.hit])
   seen.set(id,state)
  }
 }
 return changes
}
function differences(a,b){
 function rows(r){
  const out=[]
  for(const d of r.result){
   for(const [i,s]of d.steps.entries()){
    if(s.error||!s.journey){out.push([d.device,i,'unknown']);continue}
    const j=s.journey
    out.push([d.device,i,j.route,j.layer,j.focus,j.active,j.filled,j.actions.map(x=>x.slice(1,3)),s.witness?.choices?.map(x=>x.name)])
   }
   for(const err of d.errors||[])out.push([d.device,'error',err])
  }
  for(const v of r.audit?.rows||[])out.push([v.device,v.at,v.type,v.detail])
  return out
 }
 const x=rows(a),y=rows(b),without=(l,r)=>{const t=new Set(r.map(a=>JSON.stringify(a)));return l.filter(a=>!t.has(JSON.stringify(a)))}
 return {beforeOnly:without(x,y),afterOnly:without(y,x)}
}
module.exports={audit,differences}
