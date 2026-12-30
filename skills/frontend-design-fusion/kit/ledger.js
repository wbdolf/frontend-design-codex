/* One small form, two versions. Flat fields. Synchronous Web Storage. No DOM. */
;(function(root){
  'use strict'
  const frozen=Object.freeze
  const word=s=>typeof s==='string' && /[^\s\p{Cc}\p{Default_Ignorable_Code_Point}]/u.test(s)
  const plain=o=>o!==null && typeof o==='object' &&
    [null,Object.prototype].includes(Object.getPrototypeOf(o)) &&
    Reflect.ownKeys(o).every(k=>{
      const d=Object.getOwnPropertyDescriptor(o,k)
      return typeof k==='string' && d.enumerable && Object.hasOwn(d,'value')
    })
  const scalar=v=>typeof v==='string'||typeof v==='boolean'||Number.isFinite(v)
  function check(ok){if(!ok)throw TypeError('Invalid ledger data')}
  function create(key,defaults,{valid=()=>true,required=['text'],limit=24,storage}={}){
    check(word(key)&&plain(defaults)&&Number.isSafeInteger(limit)&&limit>=0)
    const fields=Object.keys(defaults), model={...defaults}, must=[...required]
    check(fields.length&&fields.every(k=>word(k)&&scalar(model[k])))
    check(Array.isArray(required)&&must.every(k=>typeof k==='string'&&typeof model[k]==='string'))
    function prepare(v){
      check(plain(v)&&Object.keys(v).length===fields.length&&fields.every(k=>
        Object.hasOwn(v,k)&&typeof v[k]===typeof model[k]&&scalar(v[k])))
      const next=frozen({...v})
      check(valid(next)===true)
      return next
    }
    const blank=v=>must.find(k=>!word(v[k]))
    const same=(a,b)=>fields.every(k=>a[k]===b[k])
    const slot='OmegaLedger:1:'+JSON.stringify([root.location?.pathname||'/',key])
    const disk=()=>storage===undefined?root.localStorage:storage
    let draft=prepare(model), shot=null, before=[], after=[], active=null
    let restored=false, previous=null, saved=null, storageError=null, problem=null, field=null
    const tail=list=>limit?list.slice(-limit):[]
    function fail(code){storageError=code;saved=false;return false}
    // Validate the entire record before publishing any of it. Never replace a damaged record.
    try{
      const raw=disk().getItem(slot)
      if(raw!==null){
        try{
          const d=JSON.parse(raw)
          check(d.version===1&&d.key===key&&Object.keys(d).length===6&&Array.isArray(d.before)&&Array.isArray(d.after))
          const v=prepare(d.draft), undo=tail(d.before.map(prepare)), redo=tail(d.after.map(prepare))
          let confirmed=null
          if(d.shot!==null){
            const {revision,value}=d.shot
            check(Number.isSafeInteger(revision)&&revision>0&&Object.keys(d.shot).length===2)
            const result=prepare(value)
            check(!blank(result))
            confirmed=frozen({revision,value:result})
          }
          draft=v;before=undo;after=redo;shot=confirmed
          previous=raw;restored=true;saved=true
        }catch{fail('corrupt')}
      }
    }catch{fail('read')}
    let lastShared=restored?draft:frozen({...model})
    function write(candidate=shot){
      if(storageError==='corrupt')return false
      let store
      try{
        store=disk()
        if(store.getItem(slot)!==previous)return fail('conflict')
      }catch{return fail('read')}
      try{
        const raw=JSON.stringify({version:1,key,draft,before,after,shot:candidate})
        const result=store.setItem(slot,raw)
        if(result===false||result?.then||store.getItem(slot)!==raw)return fail('write')
        previous=raw;lastShared=draft;shot=candidate;saved=true;storageError=null
        return true
      }catch{return fail('write')}
    }
    function get(){
      return frozen({draft,confirmed:shot?.value??null,revision:shot?.revision??0,
        dirty:!same(draft,shot?.value??model),canUndo:!!before.length,canRedo:!!after.length,
        saved,restored,storageError,error:problem||storageError,field})
    }
    function clear(){problem=field=null}
    function endGroup(){active=null}
    function edit(patch,group=null){
      clear()
      if(active&&active.group!==group)endGroup()
      let next
      try{check(plain(patch));next=prepare({...draft,...patch})}
      catch{problem='invalid';return get()}
      if(same(next,draft))return get()
      if(!active){
        if(group!==null)active={group,start:draft,before,after}
        before=tail([...before,draft]);after=[]
      }else if(same(next,active.start)){
        before=active.before;after=active.after;endGroup()
      }
      draft=next;write()
      return get()
    }
    function move(from,to){
      clear();endGroup()
      if(from.length){
        to.push(draft)
        if(to.length>limit)to.shift()
        draft=from.pop();write()
      }
      return get()
    }
    function restore(){
      if(shot)return edit(shot.value)
      problem='empty';field=null
      return get()
    }
    function confirm(){
      endGroup()
      if(problem==='invalid')return null
      clear()
      const missing=blank(draft)
      if(missing){problem='blank';field=missing;return null}
      const revision=(shot?.revision??0)+1
      const candidate=shot&&same(draft,shot.value)?shot:frozen({revision,value:draft})
      if(!Number.isSafeInteger(candidate.revision)){problem='overflow';return null}
      return write(candidate)?shot:null
    }
    // The last draft observed on disk by this instance is the common point.
    // This is for staggered edits on a local form, not an atomic database.
    function review(){
      const failure=code=>frozen({ok:false,code})
      if(storageError!=='conflict'||problem==='invalid')return failure('not-ready')
      const other=create(key,model,{valid,required:must,limit,storage})
      const latest=other.get()
      if(latest.storageError)return failure(latest.storageError)
      if(!latest.restored)return failure('removed')
      const mine=draft, base=lastShared, theirs=latest.draft
      const diff=frozen(fields.filter(k=>mine[k]!==theirs[k]).map(k=>frozen({
        field:k,base:base[k],mine:mine[k],theirs:theirs[k],
        source:mine[k]===base[k]?'theirs':theirs[k]===base[k]?'mine':'choose'
      })))
      const disputes=diff.filter(row=>row.source==='choose')
      let used=false
      function apply(choices={}){
        if(used||storageError!=='conflict'||draft!==mine||lastShared!==base||problem==='invalid')return failure('changed')
        if(!plain(choices)||Object.keys(choices).length!==disputes.length||
          !disputes.every(({field:k})=>Object.hasOwn(choices,k)&&['mine','theirs'].includes(choices[k])))return failure('choose')
        const next={...mine}
        for(const row of diff){
          const k=row.field,source=row.source==='choose'?choices[k]:row.source
          next[k]=row[source]
        }
        try{prepare(next)}catch{return failure('invalid')}
        used=true
        // Retain the remote confirmation and its history, never auto-confirm.
        // Recheck even if the chosen fields equal theirs. An unseen edit may
        // have arrived while the preview was open.
        if(same(next,theirs))other.retrySave()
        else other.edit(next)
        const end=other.get()
        if(!end.saved||end.error)return failure(end.error||'write')
        return frozen({ok:true,book:other})
      }
      return frozen({ok:true,base,mine,theirs,diff,confirmed:latest.confirmed,revision:latest.revision,apply})
    }
    return frozen({get,review,edit,endGroup,confirm,restore,undo:()=>move(before,after),
      redo:()=>move(after,before),retrySave:()=>write(),snapshot:()=>shot,isCurrent:s=>!!shot&&shot===s})
  }
  const api=frozen({create})
  if(typeof module==='object'&&module.exports)module.exports=api
  else root.OmegaLedger=api
})(globalThis)
