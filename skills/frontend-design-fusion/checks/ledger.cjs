'use strict'
const test=require('node:test'), a=require('node:assert/strict')
const {create}=require('../kit/ledger.js')
const form={id:'A',text:'',ink:0,matte:false}
const valid=d=>['A','B'].includes(d.id)&&d.ink>=0&&d.ink<=100
function setup(options={}){
  const values=new Map()
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{values.set(k,v)}}
  const open=(key='sign')=>create(key,form,{storage,valid,...options})
  return {values,storage,open,l:open()}
}
test('change only the choice, retain exact copy and independent confirmed snapshot',()=>{
  const {l,open}=setup()
  a.equal(l.snapshot(),null);a.equal(l.isCurrent(null),false);a.equal(l.get().dirty,false)
  a.equal(l.restore().error,'empty')
  const text='  字樣 🎨\nA&B / <a>  '
  l.edit({text,ink:75,matte:true})
  const first=l.confirm()
  a.deepEqual(first,{revision:1,value:{id:'A',text,ink:75,matte:true}})
  a.equal(l.confirm(),first)
  a.throws(()=>{first.value.text='edit'})
  a.throws(()=>{l.get().draft.id='B'})
  const b=l.edit({id:'B'})
  a.equal(b.draft.text,text);a.equal(b.confirmed.id,'A');a.equal(b.dirty,true)
  a.equal(l.snapshot(),first);a.equal(l.isCurrent({...first}),false)
  const again=open()
  a.equal(again.get().restored,true);a.deepEqual(again.get().draft,b.draft)
  a.deepEqual(again.snapshot(),first);a.equal(again.isCurrent(first),false)
  a.equal(again.undo().draft.id,'A');a.equal(again.get().dirty,false)
  a.equal(open().redo().draft.id,'B')
})
test('restore is undoable, redo is durable, editing branches and does not change the delivery',()=>{
  const {l,open}=setup()
  l.edit({text:'甲'});const first=l.confirm()
  l.edit({text:'乙',id:'B'})
  a.equal(l.restore().draft.text,'甲')
  a.equal(l.undo().draft.text,'乙')
  const t=open()
  a.equal(t.redo().draft.text,'甲');a.equal(t.undo().draft.text,'乙')
  a.equal(t.edit({ink:4}).canRedo,false)
  const second=t.confirm()
  a.equal(second.revision,2);a.equal(t.isCurrent(first),false)
  t.undo();t.undo()
  a.equal(t.snapshot(),second);a.equal(t.get().confirmed.text,'乙')
  a.equal(t.get().draft.text,'甲');a.equal(t.get().dirty,true)
  const third=t.confirm()
  a.equal(third.revision,3);a.ok(t.isCurrent(third));a.ok(!t.isCurrent(second))
  a.equal(first.value.text,'甲')
})
test('empty and invisible input survives reload as a draft but cannot replace confirmed text',()=>{
  const {l,open}=setup()
  l.edit({text:'yes'});const first=l.confirm()
  for(const text of ['','\t\r\n  ','\u3000\u00a0','\u200b\u200d\ufeff','\u0000\u00ad']){
    a.equal(l.edit({text}).draft.text,text)
    a.equal(l.confirm(),null);a.equal(l.get().error,'blank');a.equal(l.get().field,'text')
    a.equal(l.snapshot(),first)
    const r=open()
    a.equal(r.get().draft.text,text);a.equal(r.confirm(),null);a.deepEqual(r.snapshot(),first)
  }
  l.edit({text:'👨‍👩‍👧‍👦'});a.equal(l.confirm().revision,2)
})
test('invalid patches cannot enter history or silently confirm old content',()=>{
  const {l}=setup()
  for(const patch of [[],null,42,{id:'Z'},{ink:-1},{ink:Infinity},{text:5},{text:undefined},
    {extra:'bad'},{matte:0},{text:{}},{text:()=>''},{[Symbol('x')]:1},{get text(){throw Error()}}]){
    a.equal(l.edit(patch).error,'invalid');a.equal(l.confirm(),null)
    a.equal(l.get().canUndo,false);a.deepEqual(l.get().draft,form)
  }
  l.edit({text:'text'});a.ok(l.confirm())
})
test('quota and silently dropped writes retain the previous confirmation, retry only saves the draft',()=>{
  for(const reject of [()=>{throw Error('quota')},()=>false,()=>{}]){
    const {storage,l,open,values}=setup(), save=storage.setItem
    l.edit({text:'v1'});const old=l.confirm()
    l.edit({text:'v2'});const raw=[...values.values()][0]
    storage.setItem=reject
    a.equal(l.confirm(),null);a.equal(l.get().storageError,'write')
    a.equal(l.get().saved,false);a.equal(l.snapshot(),old)
    a.equal([...values.values()][0],raw);a.deepEqual(open().snapshot(),old)
    a.equal(l.edit({id:'B'}).draft.text,'v2');a.equal(l.get().saved,false)
    storage.setItem=save
    a.ok(l.retrySave());a.equal(l.get().error,null)
    const again=open()
    a.equal(again.get().draft.id,'B');a.deepEqual(again.snapshot(),old)
    a.equal(l.confirm().revision,2)
  }
})
test('failed reads do not clobber unseen data, conflicts leave both drafts recoverable',()=>{
  const {storage,l,open}=setup(), read=storage.getItem
  l.edit({text:'mine'});const first=l.confirm()
  storage.getItem=()=>{throw Error('denied')}
  const blind=open()
  a.equal(blind.get().error,'read');a.equal(blind.edit({text:'local'}).saved,false)
  storage.getItem=read
  a.equal(blind.confirm(),null);a.equal(blind.get().error,'conflict')
  a.equal(blind.get().draft.text,'local');a.deepEqual(open().snapshot(),first)
  const rival=open()
  l.edit({text:'new version'});l.confirm()
  rival.edit({text:'lost race'})
  a.equal(rival.confirm(),null);a.equal(rival.get().error,'conflict')
  a.deepEqual(rival.snapshot(),first);a.equal(open().snapshot().value.text,'new version')
})
test('invalid disk data is kept intact without partial hydration',()=>{
  const {l,open,storage,values}=setup()
  l.edit({text:'one'});l.confirm();l.edit({id:'B'});l.undo()
  const [[key,raw]]=[...values], broken=['{','null','[]']
  for(const change of [
    d=>d.key='other',d=>d.version++,d=>d.draft.id='unknown',d=>d.draft.extra=true,
    d=>d.before[0].text=123,d=>d.after[0].ink=999,d=>d.after=null,d=>d.shot.value.text=' ',
    d=>d.shot.value.id='Z',d=>d.shot.revision=0,d=>d.shot.revision=1.5,d=>d.shot.secret=true
  ]){
    const d=JSON.parse(raw);change(d);broken.push(JSON.stringify(d))
  }
  for(const bad of broken){
    storage.setItem(key,bad)
    const t=open()
    a.equal(t.get().error,'corrupt');a.equal(t.get().restored,false)
    a.deepEqual(t.get().draft,form);a.equal(t.snapshot(),null);a.equal(t.get().canUndo,false)
    t.edit({text:'new'});a.equal(t.confirm(),null);a.equal(t.retrySave(),false)
    a.equal(storage.getItem(key),bad)
  }
})
test('typing groups, explicit boundary, returning to origin, bounded and zero history',()=>{
  const {l}=setup({limit:1})
  l.edit({text:'一'},'type');l.edit({text:'一二'},'type');l.endGroup()
  l.edit({text:'一二三'},'type')
  a.equal(l.undo().draft.text,'一二')
  l.edit({ink:5},'slider');l.edit({ink:0},'slider')
  a.equal(l.get().canUndo,false);a.equal(l.redo().draft.text,'一二三')
  const z=setup({limit:0}).l
  z.edit({text:'zero'});a.equal(z.undo().draft.text,'zero');a.equal(z.get().canUndo,false)
})
test('alternate required fields, detached configuration and isolated names',()=>{
  const {storage}=setup(), original={target:'A',note:''}, required=['target','note']
  const l=create('x',original,{storage,required})
  required.length=0;original.note='poison'
  a.equal(l.confirm(),null);a.equal(l.get().field,'note')
  l.edit({note:'1'});a.ok(l.confirm())
  a.equal(create('y',original,{storage,required:['note']}).snapshot(),null)
  for(const bad of [()=>create('',form),()=>create('x',{}),()=>create('x',{text:{}}),
    ()=>create('x',form,{limit:-1}),()=>create('x',form,{required:['oops']})])a.throws(bad)
})
test('decreasing the history limit after reload bounds both stacks',()=>{
  const {storage,l}=setup()
  for(const ink of [1,2,3,4])l.edit({ink})
  l.undo();l.undo()
  const t=create('sign',form,{storage,valid,limit:1})
  a.equal(t.redo().draft.ink,3);a.equal(t.undo().draft.ink,2);a.ok(!t.get().canUndo)
})
test('a denied storage getter can recover on retry without auto-confirming',()=>{
  const vm=require('node:vm'),fs=require('node:fs')
  const {storage}=setup(),ctx=vm.createContext({location:{pathname:'/first'},storage,allowed:false})
  vm.runInContext("Object.defineProperty(globalThis,'localStorage',{get(){if(!allowed) throw Error();return storage}})",ctx)
  vm.runInContext(fs.readFileSync(require.resolve('../kit/ledger.js'),'utf8'),ctx)
  const start=()=>vm.runInContext("OmegaLedger.create('shared',{text:'test'})",ctx)
  const l=start();a.equal(l.get().error,'read');a.equal(l.confirm(),null)
  ctx.allowed=true;a.ok(l.retrySave());a.equal(l.snapshot(),null)
  a.ok(l.confirm());ctx.location.pathname='/other'
  a.equal(start().snapshot(),null);ctx.location.pathname='/first'
  a.equal(start().snapshot().value.text,'test')
})
test('a slow handoff retains the old bytes and rejects stale repaint after A → B → A',async()=>{
  const {l}=setup()
  l.edit({text:'first'});const start=l.confirm()
  const delayed=Promise.resolve().then(()=>[JSON.stringify(start),l.isCurrent(start)])
  l.edit({text:'second'});l.confirm();l.undo();l.confirm()
  const [bytes,current]=await delayed
  a.deepEqual(JSON.parse(bytes),{revision:1,value:{...form,text:'first'}})
  a.equal(current,false);a.equal(l.snapshot().revision,3)
})
test('1000 repeatable mixed steps match a reference history through reloads',()=>{
  const {open}=setup({limit:5})
  let l=open(), n=343, draft=form, shot=null, undo=[], redo=[], invalid=false
  function change(next){
    if(JSON.stringify(next)===JSON.stringify(draft))return
    undo=[...undo,draft].slice(-5);redo=[];draft=next
  }
  for(let i=0;i<1000;i++){
    n=(Math.imul(1664525,n)+1013904223)>>>0
    if(n%9!==5)invalid=n%9===8
    switch(n%9){
      case 0:
      case 1:
      case 2:{
        const patch=n%2?{id:n%5?'A':'B'}:{text:n%7?String(n):' '}
        l.edit(patch);change({...draft,...patch});break
      }
      case 3:if(undo.length){redo.push(draft);draft=undo.pop()}l.undo();break
      case 4:if(redo.length){undo.push(draft);draft=redo.pop()}l.redo();break
      case 5:
        if(invalid){a.equal(l.confirm(),null);break}
        if(draft.text.trim()&&JSON.stringify(shot?.value)!==JSON.stringify(draft)){
          shot={revision:(shot?.revision||0)+1,value:draft}
        }
        a.deepEqual(l.confirm(),draft.text.trim()?shot:null);break
      case 6:if(shot)change(shot.value);l.restore();break
      case 7:l=open();break
      case 8:l.edit({ink:999});a.equal(l.confirm(),null);break
    }
    const state=l.get()
    a.deepEqual(state.draft,draft);a.deepEqual(l.snapshot(),shot)
    a.equal(state.canUndo,!!undo.length);a.equal(state.canRedo,!!redo.length)
  }
})
