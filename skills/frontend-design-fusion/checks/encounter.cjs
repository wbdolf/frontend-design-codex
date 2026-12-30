'use strict'
const T=require('node:test'),A=require('node:assert/strict')
const {deck,one}=require('../bin/encounter.cjs')
const {visit}=require('../bin/encounter.cjs')
T('每个位置拿到独立的现场片段，只看自己的两句',()=>{
 const seen=new Set()
 for(let n=1;n<=8;n++)deck(n).forEach((group,j)=>group.forEach(({lane,visit:v,line})=>{
  A.equal(visit(n,'ABC'[j],lane),v)
  A.equal(visit(n+8,'ABC'[j],lane),v)
  A(v.length>=10&&v.length<32&&!/[\r\nΩ<>\d]|票数|评审|版本|甲案|乙案/.test(v))
  A.notEqual(v,line);seen.add(v)
 }))
 A.equal(seen.size,48)
 for (const xs of [[0,'A','人情'],[1,'D','物证'],[1,'A','??']])A.throws(()=>visit(...xs))
})
T('八套的两路是两次不放回的全排列',()=>{
 const q=[new Set(),new Set()],u=new Set()
 for(let n=1;n<=8;n++)for(const row of deck(n)){
  A.deepEqual(row.map(e=>e.lane),['物证','人情'])
  for(const [j,item] of row.entries()){
   q[j].add(item.index);u.add(item.line)
   A(item.line.length>=15&&item.line.length<=42)
   A(!/[\r\n<>\d]/.test(item.line))
  }
 }
 A.equal(u.size,48)
 for(const set of q)A.deepEqual([...set].sort((a,b)=>a-b),Array.from({length:24},(_,i)=>i+1))
})
T('相邻八套内没有重复，循环位置固定',()=>{
 for(let n=1;n<=40;n++){
  A.deepEqual(deck(n),deck(n+8))
  const window=Array.from({length:8},(_,i)=>deck(i+n)).flat(2)
  A.equal(new Set(window.map(t=>t.line)).size,48)
 }
})
T('定向取一句不含其他席的文字或身份',()=>{
 for(let n=1;n<=8;n++)deck(n).forEach((row,i)=>row.forEach(e=>{
  const s=one(n,'ABC'[i],e.lane)
  A.equal(s,e.line)
  A(!/[Ω]|版本|票数|评审|人情|物证/.test(s))
 }))
})
T('拒绝未知角色与异常套数',()=>{
 for(const k of [0,-1,NaN,1.5,'1',2**55,Infinity])A.throws(()=>deck(k))
 for(const v of [['A',''],['D','人情'],['A','../../'],[0,'物证']])A.throws(()=>one(1,...v))
})
