const {palette,assign,brief}=require('../bin/optics.cjs'),test=require('node:test'),a=require('node:assert/strict')
const item=(id,...fit)=>({id,fit})
test('a collision can move the first person without forcing either to an unsuitable direction',()=>{
 const p=assign([[item('L','mask','glyph'),item('R','mask')]])
 a.deepEqual(p.rows.map(v=>v.code),['glyph','mask'])
 a.deepEqual(p.score,[2,1,3,-1])
})
test('avoids overlap of subject treatment, viewpoint and illumination when alternatives exist',()=>{
 const q=assign([[item('X','slit'),item('Y','exposure','transfer')]])
 a.equal(q.rows[1].code,'transfer')
})
test('abstain if there is no suitable choice, never repeat a treatment',()=>{
 const q=assign([[item('L'),item('R','mask')],[item('A','mask'),item('B')]])
 a.equal(q.rows.filter(r=>r.code).length,1)
})
test('no private content transmitted',()=>{
 const content='SECRET-XX'
 const r=assign([[{...item('a','mask'),idea:content},item('b','transfer')]])
 a(!JSON.stringify(r).includes(content))
 a(!brief(r.rows[0].code).includes('SECRET'))
 for(const v of palette)a(brief(v.id).includes(v.text))
})
test('input validation',()=>{
 for(const input of [[],null,[[]],[[item('a','mask'),item('a')]],[[item('a','mask','mask'),item('b')]],[[item('a','no'),item('b')]]])a.throws(()=>assign(input))
 a.throws(()=>brief('no'))
})
test('same offers are reproducible and results are in order',()=>{
 const input=Array.from({length:6},(_,i)=>[item('X'+i,palette[2*i].id,'next'),item('Y'+i,palette[2*i+1].id)])
 for(const [x] of input)x.fit[1]=palette[(palette.findIndex(z=>z.id===x.fit[0])+3)%12].id
 const r=assign(input);a.deepEqual(assign(input),r)
 a.equal(new Set(r.rows.map(row=>row.code)).size,12)
 a.deepEqual(r.rows.map(row=>row.id),input.flat().map(x=>x.id))
 a(r.rows.every((q,i)=>input.flat()[i].fit.includes(q.code)))
})
test('independent exhaustive check on 128 tiny assignments',()=>{
 let state=165
 const bit=n=>((state=(Math.imul(state,1664525)+1013904223)>>>0)>>>10)%n
 for(let j=0;j<128;j++){
  const offers=Array.from({length:4},(_,i)=>item('p'+i,...new Set(Array.from({length:bit(4)},()=>palette[bit(6)].id))))
  const sol=assign([offers.slice(0,2),offers.slice(2)])
  let greatest=-1
  function tryAll(i,v){
   if(i<4){for(let k of [...offers[i].fit,null])if(!k||!v.includes(k))tryAll(i+1,[...v,k]);return}
   let s=0
   for(let j=0;j<4;j++)if(v[j])s+=100000-offers[j].fit.indexOf(v[j])
   for(let j of [0,2]){
    if(!v[j]||!v[j+1])continue
    const x=palette.find(u=>u.id===v[j]),y=palette.find(u=>u.id===v[j+1])
    let d=+(x.method!==y.method)+(x.view!==y.view)+(x.light!==y.light)
    s+=d*10+(d===3?500:0)
   }
   greatest=Math.max(greatest,s)
  }
  tryAll(0,[])
  const [count,full,d,neg]=sol.score
  a.equal(count*100000+full*500+d*10+neg,greatest)
 }
})
