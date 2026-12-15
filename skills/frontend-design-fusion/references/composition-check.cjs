// Node or browser. Inspect annotated screenshots, never infer the subject from its canvas.
function check(rows) {
  if(!Array.isArray(rows)||!rows.length) throw Error('Expected paired frames')
  const seen=new Set()
  function relation(points){
    if(!points||!['subject','text'].every(k=>Object.hasOwn(points,k)))throw Error('Missing evidence')
    for(const k of ['subject','text']){
      const a=points[k]
      if(a!==null&&!(Array.isArray(a)&&a.length===2&&a.every(n=>Number.isFinite(n)&&n>=0&&n<=1)))throw Error('Use fractional centres or null')
    }
    const {subject:s,text:t}=points
    if(!s&&!t)throw Error('Empty frame')
    if(!s)return 'type'
    if(!t)return 'subject'
    const x=t[0]-s[0],y=t[1]-s[1]
    if(Math.hypot(x,y)<.16)return 'overlap'
    if(Math.abs(x)>1.45*Math.abs(y))return x<0?'left':'right'
    if(Math.abs(y)>1.45*Math.abs(x))return y<0?'above':'below'
    return (y<0?'upper':'lower')+(x<0?'-left':'-right')
  }
  const pairs=rows.map(({id,plan,actual})=>{
    if(typeof id!=='string'||!id.trim()||seen.has(id))throw Error('Distinct frame ids required')
    seen.add(id)
    const chosen=relation(plan),rendered=relation(actual)
    return {id,chosen,rendered,revisit:chosen!==rendered}
  })
  return {pairs,constant:pairs.length>1&&new Set(pairs.map(x=>x.rendered)).size===1}
}
if(typeof module!=='undefined')module.exports=check
