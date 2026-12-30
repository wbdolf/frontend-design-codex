/* A single source for variants, portable selections, previews and undo. No visual theme.
 * Use plain JSON with stable ids; render from resolved rows, not from cached labels.
 */
;(function(api){
  if(typeof module==='object'&&module.exports)module.exports=api
  else (globalThis.Fusion ||= {}).edition=api
})((()=>{
  'use strict'
  const own=(o,key)=>Object.prototype.hasOwnProperty.call(o,key)
  function frozen(d){
    if(d&&typeof d==='object'){
      for(const v of Object.values(d))frozen(v)
      Object.freeze(d)
    }
    return d
  }
  function encode(s){
    return JSON.stringify(s,(_,v)=>{
      if(typeof v==='number'&&!Number.isFinite(v))throw Error('Non-finite state')
      if(['function','undefined','bigint','symbol'].includes(typeof v))throw Error('Use portable state')
      if(v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)!==Object.prototype&&Object.getPrototypeOf(v)!==null)throw Error('Use plain objects')
      return v
    })
  }
  function copy(d){return frozen(JSON.parse(encode(d)))}
  function ok(c,msg){if(!c)throw Error(msg)}
  function catalog(rows,{id='id',family='family',facets=[],evidence=[]}={}){
    ok(Array.isArray(rows)&&rows.length,'Supply at least one edition')
    const data=copy(rows),byId=new Map(),groups=new Map(),combos=new Set()
    for(const row of data){
      ok(typeof row[id]==='string'&&!!row[id].trim()&&!byId.has(row[id]),'Missing or duplicate stable id')
      ok(typeof row[family]==='string'&&!!row[family].trim(),'Missing family for '+row[id])
      for(const key of facets)ok(own(row,key)&&['string','number','boolean'].includes(typeof row[key]),'Missing option '+key)
      for(const key of evidence)ok(own(row,key)&&row[key]!==null&&row[key]!==''&&(!Array.isArray(row[key])||row[key].length),'Missing '+row[id]+' · '+key)
      if(facets.length){
        const key=encode([row[family],...facets.map(k=>row[k])])
        ok(!combos.has(key),'Two ids share a variant coordinate: '+key)
        combos.add(key)
      }
      byId.set(row[id],row)
      if(!groups.has(row[family]))groups.set(row[family],[])
      groups.get(row[family]).push(row)
    }
    const group=name=>[...groups.get(name)||[]]
    const find=key=>byId.get(key)||null
    function resolve(key,patch={}){
      const base=find(key)
      if(!base)return {kind:'missing',row:null,other:[]}
      const keys=Object.keys(patch)
      ok(keys.every(k=>facets.includes(k)),'Unknown variant field')
      if(!keys.length)return {kind:'exact',row:base,other:[]}
      const candidates=group(base[family]).filter(row=>keys.every(k=>patch[k]===row[k]))
      const matched=candidates.find(row=>facets.every(k=>keys.includes(k)||row[k]===base[k]))
      if(matched)return {kind:'exact',row:matched,other:[]}
      return {kind:candidates.length?'requires-choice':'unavailable',row:null,
        other:candidates.map(row=>({row,changes:facets.filter(k=>!keys.includes(k)&&row[k]!==base[k])}))}
    }
    function checkLines(lines,{limit=500,max=999,allowMissing=false}={}){
      ok(Array.isArray(lines)&&lines.length<=limit,'Invalid selection length')
      const seen=new Set()
      return lines.map(item=>{
        ok(item&&typeof item.id==='string'&&!seen.has(item.id),'Missing or duplicate line')
        seen.add(item.id)
        ok(Number.isInteger(item.qty)&&item.qty>0&&item.qty<=max,'Invalid quantity')
        const row=find(item.id)
        ok(allowMissing||!!row,'Unknown edition: '+item.id)
        return {id:item.id,qty:item.qty,row}
      })
    }
    return Object.freeze({all:data,find,group,families:[...groups.keys()],resolve,checkLines})
  }
  // Callbacks run after the immutable state is assigned. A failed disk write is visible
  // to the caller; it never invalidates the in-memory edition or pretends to persist.
  function journal(initial,{limit=40,valid=()=>true,save=null,onError=null}={}){
    ok(Number.isInteger(limit)&&limit>=0,'Invalid history length')
    const prepare=next=>{const v=copy(next);ok(valid(v),'State rejected');return v}
    let current=prepare(initial),before=[],after=[],preview=null,seq=0,saved=null,why=null,group=null
    const listeners=new Set()
    function signal(type){
      for(const fn of [...listeners]) fn(current,{type,view:preview?preview.value:current,seq,saved,error:why})
      return current
    }
    function accept(v,action){
      preview=null;current=v;seq++;why=null
      if(save) {
        try {
          const r=save(v)
          if(r&&typeof r.then==='function')throw Error('Expected synchronous local save')
          if(r===false)throw Error('Save rejected')
          saved=true
        }catch(e){saved=false;why=e;if(onError)onError(e)}
      }
      return signal(action)
    }
    const inspect=()=>({value:current,view:preview?preview.value:current,preview:!!preview,seq,saved,canUndo:!!before.length,canRedo:!!after.length})
    // Supply a fresh token per editing gesture to retain one undo boundary across
    // synchronous saves. No token means each change remains a separate action.
    function closeGroup(){group=null}
    function commit(next,{together=null}={}){
      const v=prepare(typeof next==='function'?next(current):next)
      if(encode(v)===encode(current)){if(preview){preview=null;signal('cancel')}return current}
      if(together===null||group!==together){
        before.push(current);if(before.length>limit)before.shift()
      }
      group=together
      after=[];return accept(v,'commit')
    }
    function tryOn(next){closeGroup();preview={value:prepare(typeof next==='function'?next(current):next)};signal('preview');return preview?.value??current}
    function cancel(){if(preview){preview=null;signal('cancel')}return current}
    function undo(){closeGroup();if(!before.length)return cancel();after.push(current);return accept(before.pop(),'undo')}
    function redo(){closeGroup();if(!after.length)return cancel();before.push(current);return accept(after.pop(),'redo')}
    function replace(next){closeGroup();const v=prepare(next);before=[];after=[];return accept(v,'reset')}
    function bind(fn){listeners.add(fn);return ()=>listeners.delete(fn)}
    return {read:()=>current,inspect,commit,closeGroup,tryOn,cancel,confirm:()=>preview?commit(preview.value):current,undo,redo,replace,bind}
  }
  // Stale async results must not repaint a superseded selection. The request function
  // may honour signal; the token check still protects non-abortable decodes.
  function latest(){
    let n=0,ctrl
    function stop(){n++;if(ctrl)ctrl.abort()}
    async function run(request,apply,reject){
      stop();const id=n;ctrl=new AbortController()
      let value
      try{value=await request(ctrl.signal)}
      catch(e){if(id!==n)return false;if(reject){reject(e);return false}throw e}
      if(n!==id)return false
      apply(value)
      return true
    }
    return {run,stop}
  }
  function exportFile(value,name,type='application/json'){
    const blob=value instanceof Blob?value:new Blob([typeof value==='string'?value:encode(value)],{type})
    const url=URL.createObjectURL(blob),a=document.createElement('a')
    a.download=name;a.href=url;document.body.append(a)
    try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
  }
  return Object.freeze({catalog,journal,latest,exportFile})
})())
