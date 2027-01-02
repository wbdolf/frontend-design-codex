'use strict'
const fs=require('fs'),path=require('path')
const [d=144,n=22]=process.argv.slice(2).map(Number)
if(!Number.isInteger(n)||n<3||n>48||!(d>0&&d<1600))throw Error('Use a positive wheel distance and 3–48 steps')
const tag='visit'+Date.now(),file=tag+'.json'
fs.writeFileSync(file,JSON.stringify({visit:true,steps:[['sweep',d,n],['wait',220],['sweep',-d,Math.ceil(n/2)],['wait',120],['sweep',d/2,4]]}),{flag:'wx'})
require('child_process').execFileSync(process.execPath,[path.join(__dirname,'walk.cjs'),file,tag],{stdio:'inherit'})
