/* A user-readable UTF-8 JSON draft for a small, flat, offline form.
   Preview separately. Never trust a file, grant authorisation, change a
   confirmed result or write to storage when reading it. No DOM dependencies. */
;(function(root){
  'use strict'
  const issue=code=>Object.freeze({ok:false,code})
  const literal=o=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype
  const keys=(o,list)=>literal(o)&&Reflect.ownKeys(o).length===list.length&&
    list.every(k=>Object.hasOwn(o,k)&&Object.getOwnPropertyDescriptor(o,k).enumerable&&
      Object.hasOwn(Object.getOwnPropertyDescriptor(o,k),'value'))
  const simple=x=>typeof x==='string'||typeof x==='boolean'||Number.isFinite(x)
  const freeze=Object.freeze
  function create(form,model,{valid=()=>true,max=65536}={}){
    if(typeof form!=='string'||!form.trim()||!Number.isSafeInteger(max)||max<256||
       !literal(model)||typeof valid!=='function')throw TypeError('Draft format')
    const fields=Object.keys(model)
    if(!fields.length||!keys(model,fields)||!fields.every(k=>k.trim()&&simple(model[k])))throw TypeError('Draft schema')
    const shape=freeze({...model})
    const accept=value=>keys(value,fields)&&fields.every(k=>typeof value[k]===typeof shape[k]&&simple(value[k]))&&valid(freeze({...value}))===true
    function dump(value){
      try{
        if(!accept(value))return issue('invalid')
        const text=JSON.stringify({form,format:1,status:'draft',fields:{...value}},null,2)+'\n'
        if(text.length>max)return issue('size')
        return freeze({ok:true,text})
      }catch{return issue('invalid')}
    }
    function inspect(text){
      if(typeof text!=='string')return issue('invalid')
      if(text.length>max)return issue('size')
      let v
      try{v=JSON.parse(text)}catch{return issue('parse')}
      if(!keys(v,['form','format','status','fields'])||v.form!==form||v.format!==1||v.status!=='draft')return issue('foreign')
      try{
        if(!accept(v.fields))return issue('invalid')
        return freeze({ok:true,value:freeze({...v.fields})})
      }catch{return issue('invalid')}
    }
    return freeze({dump,inspect,max})
  }
  if(typeof module==='object'&&module.exports)module.exports=freeze({create})
  else root.OmegaRescue=freeze({create})
})(globalThis)
