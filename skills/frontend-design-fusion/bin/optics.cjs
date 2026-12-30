'use strict'
// Explore visual alternatives only. No version numbers, authors or content
// from one proposal are placed in a brief for another.
const palette=[
 ['relief','surface','close','pale','走到表面很近的地方。让一处起伏在掠射光下留下细窄投影，用不同深浅的同类材料分清主次。让边缘从视口外进入，只有接触处需要特别清楚。'],
 ['exposure','transmit','through','dark','想象从物件另一侧看，只有穿过缝、薄层或孔的光才会留下形象。亮处必须有来路，遮挡要产生能分清的后果。用暗部的连续负形定全幅。'],
 ['mask','cut','profile','signal','试着只剪三层。用最饱和的大色块做底，从轮廓缺失的部分说出主物的用途。让侧面的搭接、分离与错位精确解释变化。'],
 ['transfer','deposit','top','white','从正上方看实际痕迹。暗色和一色鲜明的墨在亮白底上留下压印、拖尾或空隙。让人能顺着印痕倒推出发生过什么，去掉仿古做旧。'],
 ['oblique','volume','depth','air','把视线降到景物所在的高度，近景大，远处沿平行轴缩短。让有厚度的东西投出方向一致的明亮硬光阴影，空气有颜色，操作落到同一空间。'],
 ['glyph','type','page','duo','让文字或数量长成最大的主形。取两种相撞的色，改变正负形的归属，让一次动作同时改变读法和现场。保留小而清晰的正常标注。'],
 ['mesh','weave','through','duo','用一密一疏两张线网建立遮挡顺序。局部组织因拉开、错开或重合而改变，空出来的形状承担辨认。照顾小屏，不做高频闪烁。'],
 ['slit','optic','close','dark','从一道极窄的可视窗口看一个比画框大得多的动作。大面积近黑保持完整，一束有硬边的有色光沿关键形态扫过，只有必要部分进入亮处。'],
 ['cast','shadow','profile','pale','借一整面浅色的承影面讲清动作，影子和实物在不同的深度，近处边缘利落，远处散开。让观察者从两者分离处读懂关键决定。'],
 ['fold','volume','top','signal','让几块平面成为有正反面的实体。使用整幅高纯底色，接缝为轴，展开、合入、部分反转都能由上方看清。明确固定哪一边，让投影始终接地。'],
 ['streak','deposit','depth','dark','从一条长路的尽头看回来。近处留下重而明亮的笔触，远处收成暗细线。线的长短、消失和方向要记录发生过的力，分清上一刻和这一刻。'],
 ['measure','type','page','white','把画面当作一份会变化的原始记录。大留白把几处同尺度的精确图形连起来。用细刻度、轮廓与极少的醒目标记，让人自己发现最重要的差异。']
].map(([id,method,view,light,text])=>Object.freeze({id,method,view,light,text}))
Object.freeze(palette)
const byId=new Map(palette.map(v=>[v.id,v]))
function brief(code){
 const v=byId.get(code)
 if(!v)throw Error('unknown lens')
 return '一次美术试验。'+v.text+' 从你的题材里找理由，保留每次选择的作用。避免套用常见的深青金色舞台、米色控制栏和红印组合。若牺牲可读、操控或题面，保留原意，另选可行画法。'
}
module.exports={palette,brief}

function assign(input){
 if(!Array.isArray(input)||!input.length||input.length>6)throw Error('one to six independent pairs')
 const ids=new Set()
 const groups=input.map(pair=>{
  if(!Array.isArray(pair)||pair.length!==2)throw Error('supply an ordered pair')
  return pair.map(v=>{
   if(!v||typeof v.id!=='string'||!v.id.trim()||v.id.length>80||ids.has(v.id))throw Error('unique id required')
   ids.add(v.id)
   if(!Array.isArray(v.fit)||v.fit.length>3||v.fit.some(k=>!byId.has(k))||new Set(v.fit).size!==v.fit.length)throw Error('zero to three distinct options')
   return {id:v.id,options:[...v.fit,null]}
  })
 })
 const mask=k=>k===null?0:1<<palette.findIndex(d=>d.id===k)
 const cache=new Map()
 function solve(n,used){
  if(n===groups.length)return {rows:[],score:[0,0,0,0]}
  const key=n+':'+used
  if(cache.has(key))return cache.get(key)
  const [left,right]=groups[n]
  let best
  function beats(a,b){
   for(let j=0;j<a.length;j++)if(a[j]!==b[j])return a[j]>b[j]
   return false
  }
  for(let i=0;i<left.options.length;i++)for(let j=0;j<right.options.length;j++){
   const a=left.options[i],b=right.options[j],u=mask(a),v=mask(b)
   if((u&v)||((u|v)&used))continue
   const fit=Number(a!==null)+Number(b!==null)
   const dif=fit===2?['method','view','light'].filter(k=>byId.get(a)[k]!==byId.get(b)[k]).length:0
   const sub=solve(n+1,used|u|v)
   const score=[fit,Number(dif===3),dif,-(a?i:0)-(b?j:0)].map((q,k)=>q+sub.score[k])
   if(!best||beats(score,best.score)){
    best={score,rows:[{id:left.id,code:a},{id:right.id,code:b},...sub.rows]}
   }
  }
  cache.set(key,best)
  return best
 }
 return solve(0,0)
}
module.exports.assign=assign
if(require.main===module){
 const fs=require('node:fs')
 if(process.argv[2]==='--list')console.log(JSON.stringify(palette,null,2))
 else if(process.argv[2]==='--brief')console.log(brief(process.argv[3]))
 else console.log(JSON.stringify(assign(JSON.parse(fs.readFileSync(0,'utf8'))),null,2))
}
