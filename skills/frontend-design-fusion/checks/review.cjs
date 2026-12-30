'use strict'
const {create}=require('../kit/ledger.js'),test=require('node:test'),a=require('node:assert/strict')
function setup(valid=()=>true){
 let raw=null,broken='',writes=0
 const storage={getItem(){if(broken==='read')throw Error('read');return raw},setItem(k,v){if(broken==='write')throw Error('write');raw=v;writes++}}
 const open=()=>create('press',{text:'',ink:'rose',side:0},{storage,valid})
 const seed=open();seed.edit({text:'initial'});seed.confirm()
 const A=open(),B=open()
 return{A,B,open,peek:()=>raw,writes:()=>writes,break:x=>broken=x,replace:v=>raw=v}
}
test('disjoint edits, review does not write, preview or merge never approves',()=>{
 const o=setup(),{A,B,open}=o
 B.edit({ink:'teal'});B.confirm()
 A.edit({text:'hello'});a.equal(A.confirm(),null)
 const n=o.writes(),r=A.review()
 a.equal(o.writes(),n);a.equal(r.ok,true);a.deepEqual(r.diff.map(x=>x.source),['mine','theirs'])
 a.equal(r.revision,2);a.equal(r.confirmed.ink,'teal');a.ok(Object.isFrozen(r)&&Object.isFrozen(r.mine)&&Object.isFrozen(r.diff)&&r.diff.every(Object.isFrozen))
 const p=r.apply();a.ok(p.ok);a.equal(p.book.get().draft.ink,'teal');a.equal(open().get().draft.text,'hello')
 a.equal(open().get().confirmed.text,'initial')
 a.equal(p.book.undo().draft.text,'initial');a.equal(p.book.redo().draft.text,'hello')
 a.equal(p.book.confirm().revision,3);a.equal(r.apply().code,'changed')
})
test('same fields require a decision for each with no defaults',()=>{
 const o=setup(),{A,B}=o;B.edit({ink:'navy',text:'B',side:1});B.confirm()
 A.edit({ink:'pink',text:'A',side:1})
 const r=A.review(),n=o.writes()
 a.equal(r.diff.length,2)
 for(const x of [{},{ink:'mine'},{text:'mine',ink:'wrong'},null,1,{ink:'mine',text:'mine',side:'mine'}])a.equal(r.apply(x).code,'choose')
 a.equal(o.writes(),n)
 const p=r.apply({ink:'mine',text:'theirs'});a.ok(p.ok)
 a.deepEqual(p.book.get().draft,{text:'B',ink:'pink',side:1});a.equal(p.book.get().confirmed.ink,'navy')
})
test('a second remote change invalidates a preview, even on exact remote choice',()=>{
 for(const how of ['mine','theirs']){
  const o=setup(),{A,B}=o;B.edit({text:'B'});A.edit({text:'A'})
  const r=A.review();B.edit({side:1});B.confirm();const prior=o.peek()
  a.equal(r.apply({text:how}).code,'conflict');a.equal(o.peek(),prior);a.equal(A.get().draft.text,'A')
  const q=A.review().apply({text:how});a.ok(q.ok);a.equal(q.book.get().draft.side,1)
 }
})
test('a changed local draft invalidates a preview and keeps new input',()=>{
 const o=setup(),{A,B}=o;B.edit({ink:'navy'});A.edit({text:'A'});const r=A.review(),prior=o.peek()
 A.edit({text:'second'});a.equal(r.apply().code,'changed');a.equal(A.get().draft.text,'second');a.equal(o.peek(),prior)
})
test('base is the last shared write rather than the initial form',()=>{
 const o=setup(),A=o.A;A.edit({ink:'green'});const B=o.open();B.edit({ink:'mint'});A.edit({side:1})
 const r=A.review();a.equal(r.base.ink,'green');a.equal(r.diff[0].source,'theirs');a.equal(r.apply().book.get().draft.ink,'mint')
})
test('invalid combinations never replace either side',()=>{
 const o=setup(d=>!(d.ink==='green'&&d.side===1)),{A,B}=o
 B.edit({ink:'green'});A.edit({side:1});const prior=o.peek()
 a.equal(A.review().apply().code,'invalid');a.equal(o.peek(),prior);a.equal(A.get().draft.side,1)
})
test('deleted or malformed data cannot be reintroduced without consent',()=>{
 for(const raw of [null,'bad']){
  const o=setup();o.replace(raw);o.A.edit({text:'A'})
  a.equal(o.A.review().code,raw?'corrupt':'removed');a.equal(o.peek(),raw)
 }
})
test('faults are reported, preview is retryable and confirmation stays intact',()=>{
 const o=setup(),{A,B}=o;B.edit({text:'B'});B.confirm();A.edit({ink:'blue'})
 o.break('read');a.equal(A.review().code,'read');o.break('')
 const r=A.review(),prior=o.peek();o.break('write');a.equal(r.apply().code,'write');o.break('')
 a.equal(o.peek(),prior);a.equal(A.get().draft.ink,'blue');a.ok(A.review().apply().ok)
})
test('all pairwise drafts over three fields agree with the three-way rule',()=>{
 const rows=[]
 for(const text of ['initial','春','星'])for(const ink of ['rose','teal'])for(const side of [0,1])rows.push({text,ink,side})
 let n=0
 for(const mine of rows)for(const theirs of rows.slice(1))for(const take of ['mine','theirs']){
  const o=setup(),{A,B}=o;B.edit(theirs);A.edit(mine);A.confirm()
  const r=A.review();a.ok(r.ok);const expected={},choices={}
  for(const k in rows[0]){
   const base=rows[0][k]
   if(mine[k]===base)expected[k]=theirs[k]
   else if(theirs[k]===base||mine[k]===theirs[k])expected[k]=mine[k]
   else{choices[k]=take;expected[k]=(take==='mine'?mine:theirs)[k]}
  }
  const result=r.apply(choices);a.ok(result.ok);a.deepEqual(result.book.get().draft,expected)
  a.deepEqual(o.open().get().confirmed,rows[0]);n++
 }
 a.equal(n,264)
})
