'use strict'
const D=require('../kit/rescue.js'),L=require('../kit/ledger.js'),A=require('node:assert/strict')
const sample={mode:0,ink:'青',text:'',reverse:false},valid=d=>[1,0,2].includes(d.mode)&&['青','金','紫'].includes(d.ink)&&d.text.length<=140
const api=D.create('relief-print',sample,{valid,max:2048})
let n=0
for(let text of ['','  ','一\n二','⌘☁️Ɛ\0','</script><input>','混合𠮷\r\n字','\u200e','\u2028','中文'.repeat(70),'\ud800']){
 for(let mode of [0,1,2])for(let ink of ['青','金','紫'])for(let reverse of [true,false]){
  const v={text,mode,ink,reverse},f=api.dump(v),q=api.inspect(f.text)
  A(f.ok&&q.ok&&Object.isFrozen(q.value));A.deepEqual(q.value,v);n++
 }
}
const rec=JSON.parse(api.dump(sample).text)
for(const f of [{form:'XX'},{format:2},{status:'confirmed'},{author:'x'},{fields:{}}])A(!api.inspect(JSON.stringify({...rec,...f})).ok)
for(const patch of [{mode:'0'},{ink:'红'},{mode:3},{extra:2},{reverse:0},{text:'X'.repeat(141)}]){
 const v={...sample,...patch};A(!api.inspect(JSON.stringify({...rec,fields:v})).ok);A(!api.dump(v).ok)
}
for(const v of [null,undefined,4,'','\u0000','{"fields":',"[]",'{"__proto__":{}}'])A(!api.inspect(v).ok)
A.equal(api.inspect('☁'.repeat(2049)).code,'size')
let hits=0
A.equal(api.dump({...sample,get text(){hits++;return 'x'}}).ok,false);A.equal(hits,0)
let full=false
const store=new Map(),params={valid,storage:{getItem:k=>store.get(k)??null,setItem(k,v){if(full)throw Error('full');store.set(k,v)}}}
const fresh=()=>L.create('relief-print',sample,params)
const a=fresh();a.edit({text:'甲'});const s=a.confirm();A.equal(s.revision,1)
full=true;a.edit({text:'乙',mode:1});A.equal(a.confirm(),null);A.strictEqual(a.snapshot(),s)
const file=api.dump(a.get().draft);A(file.ok);A.equal(fresh().get().confirmed.text,'甲')
full=false;const main=fresh(),preview=api.inspect(file.text),other=fresh()
other.edit({text:'丙'});A.equal(other.confirm().revision,2)
A.equal(main.edit(preview.value).error,'conflict');A.equal(main.confirm(),null);A.equal(main.get().draft.text,'乙')
A.equal(fresh().get().confirmed.text,'丙')
const orphan=fresh();orphan.edit({text:' '});A.equal(orphan.confirm(),null);A.equal(orphan.snapshot().value.text,'丙')
A.equal(api.inspect(api.dump(orphan.get().draft).text).value.text,' ')
console.log(n,'roundtrips, malformed drafts rejected, old and conflicting confirmations retained')
