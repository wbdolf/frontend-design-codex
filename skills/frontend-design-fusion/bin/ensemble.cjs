#!/usr/bin/env node
// Offline, advisory only. No candidate file is opened or changed.
'use strict'
function check(ok,message){if(!ok)throw new Error(message)}
function line(v){return typeof v==='string'&&v.trim()===v&&v.length>0}
function list(xs,label){
  check(Array.isArray(xs)&&xs.every(line)&&new Set(xs).size===xs.length,'Expected distinct strings in '+label)
  return xs
}
function rows(xs,label){
  check(Array.isArray(xs)&&xs.every(x=>x&&typeof x==='object'&&!Array.isArray(x)),'Invalid '+label)
  list(xs.map(x=>x.id),label+' ids')
  return xs
}
function brief(data,id){
  check(line(data.task),'Missing common user task')
  const goal=rows(data.goals,'goals').find(x=>x.id===id)
  check(goal&&line(goal.aim)&&line(goal.test),'Unknown or incomplete goal')
  const common=list(data.common,'common')
  check(common.length,'Supply shared material and constraints')
  return {task:data.task,common,aim:goal.aim,test:goal.test,
    return:['用同一份材料完成操作，提交可回看的原稿和同尺度预览。','记录最弱的一步和一次失败尝试，写清代价。','独立决定形式，允许自然趋同。']}
}
function review(data){
  const drafts=list(data.drafts,'drafts')
  check(drafts.includes(data.original),'Missing original')
  const lead=data.lead??{pick:data.original,reason:'保留原稿，等待主创判断'}
  check(drafts.includes(lead.pick)&&line(lead.reason),'Invalid lead decision')
  const issues=rows(data.issues??[],'issues')
  for(const issue of issues){
    check(drafts.includes(issue.draft)&&[issue.step,issue.barrier,issue.retest].every(line),'Incomplete issue '+issue.id)
  }
  const seats=rows(data.seats,'seats')
  for(const s of seats){
    check(s.independent===true&&line(s.reason),'Independent judgment and reason required for '+s.id)
    check(s.pick===null||drafts.includes(s.pick),'Invalid pick for '+s.id)
    const reports=rows(s.reports??[],'reports for '+s.id)
    for(const r of reports){
      check(issues.some(i=>i.id===r.id)&&line(r.evidence)&&['observed','clear','untested'].includes(r.result),'Invalid evidence for '+r.id)
    }
  }
  function tally(panel){
    const votes=drafts.map(draft=>({draft,count:panel.filter(s=>s.pick===draft).length}))
    const majority=votes.find(v=>v.count>panel.length/2)?.draft??null
    return {votes,abstain:panel.filter(s=>s.pick===null).length,majority}
  }
  const full=tally(seats)
  const leaveOneOut=seats.map(s=>({without:s.id,...tally(seats.filter(x=>x!==s))}))
  const obstacles=issues.map(({id,draft,step,barrier,retest})=>{
    const evidence=seats.flatMap(s=>{
      const r=s.reports?.find(r=>r.id===id)
      return r?[{seat:s.id,result:r.result,evidence:r.evidence}]:[]
    })
    const observed=evidence.filter(r=>r.result==='observed')
    const dissent=evidence.filter(r=>r.result==='clear')
    const support=new Set(observed.map(r=>r.evidence)).size
    const fragile=observed.filter(r=>new Set(observed.filter(x=>x!==r).map(x=>x.evidence)).size<2).map(r=>r.seat)
    let action='inspect'
    if(draft!==lead.pick)action='archive'
    else if(dissent.length)action='reconcile'
    else if(support>=2)action='test-copy'
    return {id,draft,step,barrier,retest,evidence,distinctObservations:support,action,
      losesConfirmationWithout:support>=2?fragile:[]}
  })
  return {preserve:drafts,original:data.original,lead:{pick:lead.pick,reason:lead.reason},
    selection:{...full,leaveOneOut,
      stableMajority:seats.length>=2&&full.majority!==null&&leaveOneOut.every(x=>x.majority===full.majority),
      reasons:seats.map(({id,pick,reason})=>({id,pick,reason}))},
    obstacles,
    followUp:'仅在副本复现 test-copy 的障碍。保留原稿和主创稿，用未参与修改的一席同尺度复测两稿及相邻操作，再由主创取舍。'}
}
if(require.main===module){
  const [mode,id,...extra]=process.argv.slice(2)
  if(mode==='--help')console.log('node bin/ensemble.cjs brief GOAL_ID < plan.json\nnode bin/ensemble.cjs review < observations.json\nSee notes/ensemble.md')
  else try{
    check(!extra.length&&((mode==='brief'&&id)||(mode==='review'&&!id)),'Use --help for usage')
    const data=JSON.parse(require('node:fs').readFileSync(0,'utf8'))
    console.log(JSON.stringify(mode==='brief'?brief(data,id):review(data),null,2))
  }catch(e){console.error('ensemble: '+e.message);process.exitCode=2}
}
module.exports={brief,review}
