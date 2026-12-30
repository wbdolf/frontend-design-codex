/* Compact, synchronous, single-editor drafts. Load on its own. */
;(function(root){
  'use strict'
  const record=v=>v!==null && typeof v==='object' && !Array.isArray(v)
  function ensure(test,message){if(!test)throw new TypeError(message)}
  // Copy before freezing. Reject values JSON would silently drop or coerce.
  function copy(v,parents=new Set()){
    if(v===null || typeof v==='string' || typeof v==='boolean' || Number.isFinite(v))return v
    ensure(typeof v==='object'&&!parents.has(v),'Expected acyclic JSON data')
    const proto=Object.getPrototypeOf(v), array=Array.isArray(v)
    ensure(array||proto===null||proto===Object.prototype,'Expected a plain object')
    const keys=Object.keys(v)
    ensure(Reflect.ownKeys(v).length===keys.length+Number(array),'Unexpected hidden fields')
    if(array)ensure(keys.length===v.length&&keys.every((k,i)=>k===String(i)),'Expected a dense array')
    parents.add(v)
    const result=array?v.map(x=>copy(x,parents)):Object.fromEntries(keys.map(k=>[k,copy(v[k],parents)]))
    parents.delete(v)
    return Object.freeze(result)
  }
  function create(key,defaults,{limit=40,valid=()=>true,storage}={}){
    ensure(typeof key==='string'&&key.trim(),'Missing draft key')
    ensure(Number.isSafeInteger(limit)&&limit>=0,'Invalid history limit')
    ensure(record(defaults),'Expected draft fields')
    const model=copy(defaults), fields=Object.keys(model)
    const kind=v=>Array.isArray(v)?'array':v===null?'null':typeof v
    function prepare(value){
      const v=copy(value)
      ensure(record(v)&&Object.keys(v).length===fields.length&&fields.every(k=>
        Object.hasOwn(v,k)&&(model[k]===null||kind(model[k])===kind(v[k]))),'Draft schema mismatch')
      ensure(valid(v)===true,'Draft rejected')
      return v
    }
    let current=prepare(model), before=[], after=[], revision=0, active=null
    const path=root.location?.pathname||'/'
    const slot='OmegaSession:1:'+JSON.stringify([path,key])
    let disk=storage, previous=null, saved=null, error=null, restored=false
    function fail(e){saved=false;error=String(e?.message||e)}
    try{
      if(disk===undefined)disk=root.localStorage
      if(!disk)throw Error('Storage unavailable')
      const raw=disk.getItem(slot)
      if(raw!==null){
        const d=JSON.parse(raw)
        ensure(d?.version===1&&Array.isArray(d.before)&&Array.isArray(d.after),'Invalid stored draft')
        const retained=list=>limit?list.slice(-limit).map(v=>prepare(v)):[]
        const state=prepare(d.current), undo=retained(d.before), redo=retained(d.after)
        current=state;before=undo;after=redo;restored=true;saved=true
      }
      previous=raw
    }catch(e){fail(e);disk=null} // Keep damaged or incompatible data for recovery.
    function persist(){
      if(!disk)return false
      try{
        const raw=JSON.stringify({version:1,current,before,after})
        ensure(disk.getItem(slot)===previous,'Draft changed in another editor')
        disk.setItem(slot,raw)
        previous=raw;saved=true;error=null
        return true
      }catch(e){fail(e);return false}
    }
    function change(next){
      current=next;revision++;persist()
      return current
    }
    const endGroup=()=>{active=null}
    const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
    function update(patch,{group=null}={}){
      ensure(record(patch),'Expected a field patch')
      const next=prepare({...current,...copy(patch)})
      if(active&&active.group!==group)endGroup()
      if(equal(next,current))return current
      if(!active){
        if(group!==null)active={group,start:current,before,after}
        before=limit?[...before,current].slice(-limit):[]
        after=[]
      }else if(equal(next,active.start)){
        // A gesture returning to its origin must not consume history or lose redo.
        before=active.before;after=active.after;endGroup()
      }
      return change(next)
    }
    function move(from,to){
      endGroup()
      if(!from.length)return current
      to.push(current)
      return change(from.pop())
    }
    const issued=new WeakSet()
    function snapshot(){
      const snap=Object.freeze({value:current,revision})
      issued.add(snap)
      return snap
    }
    const isCurrent=snap=>issued.has(snap)&&snap.revision===revision
    return Object.freeze({
      get:()=>current,update,endGroup,undo:()=>move(before,after),redo:()=>move(after,before),
      canUndo:()=>before.length>0,canRedo:()=>after.length>0,
      status:()=>({saved,error,revision,restored}),retrySave:persist,
      snapshot,isCurrent,
      applyIfCurrent(snap,apply){
        if(!isCurrent(snap))return false
        apply(snap.value)
        return true
      }
    })
  }
  const api=Object.freeze({create})
  if(typeof module==='object'&&module.exports)module.exports=api
  else root.OmegaSession=api
})(globalThis)
