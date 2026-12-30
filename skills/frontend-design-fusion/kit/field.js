/* Domain evidence. No DOM, dependencies or UI defaults. Browser and CommonJS. */
;(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api
  else (globalThis.Fusion ||= {}).field = api
})((() => {
  'use strict'
  const different = (a, b) => a !== b
  const unique = xs => Array.from(new Set(xs))
  const groupKey = (r, ks) => JSON.stringify(ks.map(k => r[k]))
  const diff = (r, s, keys) => keys.filter(k => different(r[k], s[k]))
  const finite = Number.isFinite
  function assert(ok, why) { if (!ok) throw Error(why) }
  function validate(spec) {
    const {rows, show = [], act = [], result = [], id, goals = {}} = spec
    assert(Array.isArray(rows) && rows.length >= 2 && rows.length <= 640, 'Use 2–640 real cases. Sample deliberately for larger sources.')
    for (const row of rows) assert(row && typeof row === 'object' && !Array.isArray(row),'A case must be a flat object.')
    const keys = Object.keys(rows[0])
    for (const ks of [show,act,result]) assert(Array.isArray(ks) && ks.every(k => typeof k === 'string' && keys.includes(k)), 'Select fields that exist in the first row.')
    const g = Object.keys(goals)
    assert(g.every(k => keys.includes(k) && ['min','max'].includes(goals[k])), 'Use min or max for each named goal.')
    const read = unique([...show,...act,...result,...g,...(id?[id]:[])])
    assert(read.length <= 80,'Limit analysis to relevant fields.')
    for (const k of read) for (const row of rows) {
      assert(Object.hasOwn(row,k) && (typeof row[k]==='string'||typeof row[k]==='boolean'||finite(row[k])||row[k]===null), 'Missing or non-scalar field '+k)
      if (g.includes(k)) assert(finite(row[k]),'A goal must be numeric: '+k)
    }
    if (id) assert(new Set(rows.map(r=>r[id])).size===rows.length && rows.every(r=>typeof r[id]==='string'||finite(r[id])), 'Use unique, non-null ids.')
    return {rows,show,act,result,id,goals}
  }

  // Each class is local to one input. Keep a small set of disjoint counterexamples.
  function study(spec) {
    const {rows,show,act,result,id,goals} = validate(spec)
    const g = Object.keys(goals), downstream = unique([...result,...g])
    const axes = unique([...act,...show,...downstream])
    const ranges = Object.fromEntries(axes.map(k=>{
      const a=rows.map(r=>r[k]), numbers=a.every(finite)
      return [k,{count:unique(a).length,...(numbers?{min:Math.min(...a),max:Math.max(...a)}:{})}]
    }))
    const evidence = {same:[], hinge:[], trade:[], idle:[]}
    const totals = Object.fromEntries(Object.keys(evidence).map(k=>[k,0]))
    const dominated = new Set()
    const keep = (kind, a, b, distance) => {
      totals[kind]++
      const queue=evidence[kind]
      // Do not rank the alternatives for the user. Rank pairs by separability for inspection.
      if (queue.length>=56 && queue[queue.length-1].weight>=distance) return
      queue.push({a,b,weight:distance})
      queue.sort((p,q)=>q.weight-p.weight)
      if (queue.length>56) queue.pop()
    }
    const span=(k,x,y)=>ranges[k].max!=null ? Math.abs(x[k]-y[k])/(ranges[k].max-ranges[k].min||1) : +different(x[k],y[k])
    const pairNo = (i,j)=>Math.min(i,j)*rows.length+Math.max(i,j)
    const edges=act.map(()=>[])
    let truncated=false
    for(let i=0;i<rows.length;i++) for(let j=i+1;j<rows.length;j++){
      const x=rows[i], y=rows[j], moved=diff(x,y,act), changed=diff(x,y,downstream)
      const check=changed.reduce((s,k)=>s+span(k,x,y),0)
      if(changed.length && show.length && !show.some(k=>different(x[k],y[k]))) keep('same',i,j,check)
      if(moved.length===1) {
        const k=act.indexOf(moved[0])
        if (edges[k].length<1000) edges[k].push(pairNo(i,j))
        else truncated=true
        if (changed.length) keep('hinge',i,j,check)
        else if (downstream.length) keep('idle',i,j,span(moved[0],x,y))
      }
      if (g.length) {
        const signs=g.map(k=>Math.sign(y[k]-x[k])*(goals[k]==='max'?1:-1))
        if (signs.includes(1) && signs.includes(-1)) keep('trade',i,j,signs.reduce((z,s,k)=>z+(s?span(g[k],x,y):0),0))
        else if(signs.includes(1)) dominated.add(i)
        else if(signs.includes(-1)) dominated.add(j)
      }
    }
    const picks={}
    for(const [kind,list] of Object.entries(evidence)){
      const used=new Set(),chosen=[]
      for(const p of list){
        if(used.has(p.a)&&used.has(p.b))continue
        const x=rows[p.a],y=rows[p.b]
        chosen.push({a:p.a,b:p.b,keys:diff(x,y,act),visible:diff(x,y,show),changed:diff(x,y,downstream)})
        used.add(p.a); used.add(p.b)
        if(chosen.length>=6) break
      }
      picks[kind]=chosen
    }
    const indices=rows.map((_,i)=>i)
    return {
      ranges, totals, pairs:picks, frontier:g.length?indices.filter(i=>!dominated.has(i)):[],
      adjacent:act.map((key,k)=>({key,edges:edges[k].map(n=>[Math.floor(n/rows.length),n%rows.length])})),
      truncated,
      constancy:axes.filter(k=>ranges[k].count===1),
      ids:indices.map(i=>id?rows[i][id]:i)
    }
  }
  function consequences(spec, partial) {
    const {rows,act,result,goals}=validate(spec)
    assert(partial && Object.keys(partial).every(k=>act.includes(k)), 'Match only declared input fields.')
    const fixed = Object.keys(partial)
    const matches = rows.filter(r=>fixed.every(k=>r[k]===partial[k]))
    const options = Object.fromEntries(act.map(k=>[k,unique(rows.filter(r=>fixed.every(key=>key===k || partial[key]===r[key])).map(r=>r[k]))]))
    const outcomes = Object.fromEntries(unique([...result,...Object.keys(goals)]).map(k=>[k,unique(matches.map(r=>r[k]))]))
    return {matches,options,outcomes}
  }
  // Intentional inverse query. Cost = caller-defined distance, never treat missing cases as feasible.
  function reach(rows,current,accept,cost){
    assert(typeof accept==='function'&&typeof cost==='function','Provide a feasibility predicate and an explicit cost.')
    const feasible=[]
    for (const row of rows) if(accept(row)){
      const value=cost(row,current)
      if(finite(value)&&value>=0)feasible.push({row,cost:value})
    }
    feasible.sort((a,b)=>a.cost-b.cost)
    if(!feasible.length)return {best:[],cost:null,feasible}
    return {best:feasible.filter(v=>v.cost===feasible[0].cost).map(v=>v.row),cost:feasible[0].cost,feasible}
  }
  // A witness is scoped to a specific output and optionally to the source revision.
  const pin = (row,keys,note,revision=null) => ({keys:keys.slice(),anchor:groupKey(row,keys),revision,note})
  function check(pin,row,revision=null) {
    if(!pin || pin.revision!==revision || !pin.keys.every(k=>Object.hasOwn(row,k))) return {current:false,note:null}
    const current=groupKey(row,pin.keys)===pin.anchor
    return {current,note:current?pin.note:null}
  }
  return Object.freeze({study,consequences,reach,pin,check})
})())
