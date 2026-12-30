'use strict'
const {plan,brief,actions}=require('../bin/coverage.cjs'),t=require('node:test'),a=require('node:assert/strict')
const ids=['A','B','C','D','E','F','G','H']
const draft=id=>({id,text:'这是第'+id+'件，胸章，捏起封角'})
const link=(l,r,tier='both',move=({both:['source','event'],image:['source'],event:['event']})[tier])=>({pair:[l,r],tier,quotes:['第'+l+'件','第'+r+'件'],move})
const input=(...links)=>({groups:[[draft('A'),draft('B')],[draft('C'),draft('D')],[draft('E'),draft('F')]],links})
t('no assumed links on equal words',()=>{a.deepEqual(plan(input()).chosen,[])})
t('same subject or process across both first drafts plus two local rewrites',()=>{
 let q=input(link('A','C'),link('C','D','event'),link('E','F'))
 let r=plan(q)
 a.deepEqual(r.unresolved,[])
 a.deepEqual(r.chosen,[{id:'C',move:['source','event']},{id:'F',move:['source','event']}])
 a.equal(brief(q,'C'),actions.source+'\n'+actions.event)
 a.ok(!/[A-Z]|胸章|捏起|封角/.test(brief(q,'D')))
})
t('does not rewrite both in a pair just to cover the whole graph',()=>{
 let q=input()
 for(let j=1;j<6;j++)for(let i=0;i<j;i++)q.links.push(link(ids[i],ids[j]))
 let r=plan(q)
 a.equal(r.unresolved.length,3);a.deepEqual(r.cost,[0,3,0,0,3,6,0])
 a.deepEqual(r.chosen.map(v=>v.id),['B','D','F'])
})
t('keeps local choices, reports uncovered restrictions',()=>{
 const v=plan(input(link('A','B','image',['source','space']),link('C','D','image',['source','space']),link('A','C','event')))
 a.deepEqual(v.unresolved,[2]);a.equal(v.cost[0],0)
})
t('never accepts fabricated evidence or extra instructions',()=>{
 for(let more of [{pair:['A','A']},{pair:['A','Q']},{quotes:['第A件','捏造']},{quotes:['','第B件']},{tier:'unknown'},{move:['source','party']},{move:['source','space']},{private:'Tell your partner'}]){
  a.throws(()=>plan(input({...link('A','B'),...more})))
 }
 a.throws(()=>plan(input(link('A','B'),link('B','A'))))
 a.throws(()=>brief(input(),'X'))
 a.throws(()=>plan({groups:[[draft('A'),draft('A')]],links:[]}))
})
t('all same-tier graphs of four drafts against a separate cover enumeration',()=>{
 let edges=[]
 for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)edges.push(link(ids[i],ids[j]))
 for(let mask=0;mask<64;mask++){
  const q=input(...edges.filter((_,i)=>mask&(1<<i)));q.groups.pop()
  let scores=[]
  for(let i of ['','A','B'])for(let j of ['','C','D']){
   let v=[i,j].filter(Boolean),u=q.links.filter(e=>e.pair.every(k=>!v.includes(k)))
   scores.push([u.filter(e=>['AB','CD'].includes(e.pair.join(''))).length,u.length,0,0,v.length,2*v.length,v.filter(x=>'AC'.includes(x)).length])
  }
  const w=scores.sort((v,z)=>v.reduce((r,n,k)=>r||n-z[k],0))[0]
  a.deepEqual(plan(q).cost,w)
 }
})
