const path=require('path'),fs=require('fs'),assert=require('node:assert/strict')
const choice=require('../bin/choice.cjs'),{sequence}=require('../bin/sequence.cjs')
const vendors=['gsap','motion','trigger']
const fit=(flags,libs=vendors)=>choice.fit(flags.split(' '),libs).try
const checks=[['static','native'],['single','native'],['relay coupled','gsap'],['sequence','motion'],['repeat vector','gsap'],['coupled responsive','trigger'],['relay blocked','native'],['existing coupled','existing'],['relay','native',[]],['relay','motion',['motion']]]
for(const [q,k,v]of checks)assert.equal(fit(q,v),k,q)
const state={height:700,width:900,range:700,layout:[{title:'甲',height:700},{title:'乙',height:700}]}
const test=(same,animated)=>{
 const frames=[0,150,300,450,600,700,700,600,300,0].map(y=>({y,parts:[{top:-y},{top:700-y}],subjects:[{label:'x',id:same?1:(y>350?2:1),cx:animated?y:0,cy:2,w:100,h:100,opacity:1,style:'',area:.2}]}))
 return sequence(frames,6,state).transitions[0]
}
assert.equal(test(false,true).shared.length,0)
assert.equal(test(true,false).shared[0].changed,false)
assert.equal(test(true,true).shared[0].changed,true)
console.log('OK',checks.length,'routes, 3 identity checks')
