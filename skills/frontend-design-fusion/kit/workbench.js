// Explicit document identities and snapshot-bound output. Requires session.js in the browser.
;(function(root){
'use strict'
const sessions=typeof module==='object'&&module.exports?require('./session.js'):root.OmegaSession
function ids(rows,id){
 const index=new Map()
 for(const row of rows){
  if(!row||!Object.hasOwn(row,id)||typeof row[id]!=='string'||!row[id].trim()||index.has(row[id]))throw Error('Expected unique text row identities')
  index.set(row[id],row)
 }
 return index
}
function compare(left,right,fields,{id='id'}={}){
 if(!Array.isArray(fields)||!fields.length||new Set(fields).size!==fields.length)throw Error('Use distinct fields')
 const a=ids(left,id),b=ids(right,id),changes=[]
 const cell=(row,k)=>{
  if(!Object.hasOwn(row,k))throw Error('Missing field '+k)
  const v=row[k]
  if(v===null||['string','boolean'].includes(typeof v)||Number.isFinite(v))return v
  throw Error('Compare finite numbers, strings, booleans and null')
 }
 for(const key of new Set([...a.keys(),...b.keys()])){
  const before=a.get(key),after=b.get(key)
  const cells=fields.map(field=>({field,before:before&&cell(before,field),after:after&&cell(after,field)})).filter(c=>c.before!==c.after)
  if(cells.length)changes.push({id:key,kind:!before?'insert':!after?'delete':'change',cells})
 }
 return changes
}
function open(name,defaults,options={}){
 if(!sessions||typeof name!=='string'||!name.trim())throw Error('Load session.js and specify a workspace')
 const docs=new Map()
 let key=null,token=null,last=null
 function current(){if(key===null)throw Error('Select a document');return docs.get(key)}
 function invalidate(){const old=token;token=null;last=null;old?.abort()}
 function select(id){
  if(typeof id!=='string'||!id.trim())throw Error('Missing document identity')
  if(id!==key){
   if(!docs.has(id))docs.set(id,sessions.create(JSON.stringify([name,id]),defaults,options))
   docs.get(key)?.endGroup()
   key=id;invalidate()
  }
  return current()
 }
 function valid(t){return t===token&&t&&!t.signal.aborted&&t.id===key&&current().isCurrent(t.snap)}
 async function compute(make){
  const doc=current(),snap=doc.snapshot(),id=key
  const controller=new AbortController()
  const job={snap,id,signal:controller.signal,abort:()=>controller.abort()}
  const old=token;token=job;last=null;old?.abort()
  if(!valid(job))return {applied:false}
  try{
   const value=await make(snap.value,{id,signal:job.signal,revision:snap.revision})
   if(!valid(job))return {applied:false}
   last=Object.freeze({id,revision:snap.revision,value})
   return {applied:true,output:last}
  }catch(err){if(!valid(job))return {applied:false};throw err}
 }
 // A result can be read only through the current document version, including after undo.
 return Object.freeze({select,current,compute,cancel:invalidate,result:()=>valid(token)?last:null})
}
const api=Object.freeze({open,compare})
if(typeof module==='object'&&module.exports)module.exports=api
else root.OmegaWorkbench=api
})(globalThis)
