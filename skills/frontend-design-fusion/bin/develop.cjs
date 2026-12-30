#!/usr/bin/env node
'use strict'
// Input: local JPEG/PNG/WebP files, optional camera pins, desired viewports and occupied text zones.
// Output: a self-contained visual desk. No upload. This is a framing instrument, not a design grader.
const {browser,fs,path,resultDir,js,xml}=require('./local.cjs')
const field=require('../kit/field.js')
const [src,dest]=process.argv.slice(2)
if(!src||!dest||src==='--help'){
  console.log('node bin/develop.cjs local-study.json NEW_DIRECTORY\nSee notes/develop.md. Use existing Playwright only for a study with images.')
  process.exit(src==='--help'?0:2)
}
const file=path.resolve(src),resolve=p=>path.resolve(path.dirname(file),p)
const spec=JSON.parse(fs.readFileSync(file,'utf8'))
function assert(c,msg){if(!c)throw Error(msg)}
function asset(file){
  const type={'.png':'png','.webp':'webp','.jpg':'jpeg','.jpeg':'jpeg'}[path.extname(file).toLowerCase()]
  assert(type&&fs.statSync(file).isFile()&&fs.statSync(file).size<64000000,'Use a local PNG/JPG/WebP under 64MB')
  return 'data:image/'+type+';base64,'+fs.readFileSync(file,'base64')
}
const geometry=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)
function setup(){
  const data=spec.cases?field.study(spec.cases):null
  const shots=spec.shots||[]
  assert(Array.isArray(shots)&&shots.length<=64&&(data||shots.length),'Supply cases or up to 64 shots')
  for(const item of shots){
    const camera=item.camera?JSON.parse(fs.readFileSync(resolve(item.camera),'utf8')):null
    item.pins=item.pins||camera?.anchors||{}
    item.hull=item.hull||camera?.hull||[]
    if(item.hull.length)assert(Array.isArray(item.hull)&&item.hull.length>=3&&item.hull.length<=4096&&item.hull.every(v=>geometry(v,2)),'Use a normalized convex outline')
    item.windows=item.windows||spec.windows
    assert(Array.isArray(item.windows)&&item.windows.length&&item.windows.length<=12,'Supply frame windows')
    for(const p of Object.values(item.pins))assert(geometry(p,2)||geometry(p,3),'Use normalised [x,y] or [x,y,depth] pins')
    for(const rect of item.keep||[])assert(geometry(rect,4),'Use normalised [x,y,w,h] source areas')
    for(const s of item.windows){
      assert(geometry(s.size,2)&&s.size.every(n=>n>0&&n<=32000),'Use a positive frame size in pixels')
      for(const r of s.text||[])assert(geometry(r,4),'Text areas are normalised [x,y,w,h] in the destination')
    }
  }
  return {data,shots}
}
async function inspect(page,item){
  const source=asset(resolve(item.src))
  return await page.evaluate(async ({src,item})=>{
    const img=new Image()
    img.src=src;await img.decode()
    const m=Fusion.matter,iw=img.naturalWidth,ih=img.naturalHeight
    const sample=m.sample(img,180),energy=m.directions(sample)
    const names=Object.keys(item.pins),pins=Object.values(item.pins)
    const marks={size:[iw,ih],pins:item.pins,hull:item.hull,keep:item.keep||[]}
    const canvas=document.createElement('canvas'),s=Math.min(1,960/Math.max(iw,ih))
    canvas.width=Math.max(1,Math.round(iw*s));canvas.height=Math.max(1,Math.round(ih*s))
    const ctx=canvas.getContext('2d');ctx.fillStyle='#efece7';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(img,0,0,canvas.width,canvas.height)
    const thumb=canvas.toDataURL('image/jpeg',.91)
    const views=item.windows.map(({size:[w,h],title,text=[]})=>{
      const trial=m.crop(energy,w/h,{aspect:iw/ih,pins,keep:item.keep||[],text,samples:52})
      const start=item.hull.length?m.protect(iw,ih,w,h,item.hull,{position:trial.pos}).position:trial.pos
      const position=start.map(t=>Math.round(t*1e6)/1e4)
      const values=m.assess(marks,{w,h,text},position.map(v=>v/100))
      return {title:title||w+' × '+h,w,h,text,position,...values}
    })
    return {title:item.title||item.src,source:item.src,thumb,width:iw,height:ih,...marks,views}
  },{src:source,item})
}
function proof(data){
  if(!data)return ''
  return '<section><h2>材料之间的差别</h2>'+Object.entries({same:'给出的可见字段相同，后果不同',hinge:'只有一项输入改变，后果不同',trade:'声明目标之间存在取舍',idle:'一项输入变化，声明的后果相同'}).map(([key,title])=>{
    const pairs=data.pairs[key]
    if(!data.totals[key])return ''
    return '<h3>'+title+'　'+data.totals[key]+' 对</h3>'+pairs.map(pair=>{
      const i=pair.a,j=pair.b,rows=spec.cases.rows
      return '<details><summary>'+xml(data.ids[i])+' → '+xml(data.ids[j])+'</summary><dl>'+[...new Set([...pair.keys,...pair.visible,...pair.changed])].map(k=>'<dt>'+xml(k)+'</dt><dd>'+xml(rows[i][k])+' → '+xml(rows[j][k])+'</dd>').join('')+'</dl></details>'
    }).join('')
  }).join('')+'<p>只比较输入中的已知字段。未控制的差异不能据此推断原因。每类至多展开六对。</p></section>'
}
function wall(entries,data){
  return '<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+xml(spec.title||'取景桌')+'</title>'+fs.readFileSync(path.join(__dirname,'desk.html'),'utf8')+
    '<main><h1>'+xml(spec.title||'取景桌')+'</h1>'+proof(data)+(entries.length?'<section><label><input type="checkbox" checked id="guide"> 主体与文字区</label><button id="reset">复位</button><button id="save">保存取景</button><p>拖动滑块重选画面，读数对应 object-position。遮挡提示随取景更新。保存为 JSON 可带回工程。</p><div id="frames"></div></section>':'')+'</main><script>'+fs.readFileSync(path.resolve(__dirname,'../kit/matter.js'),'utf8')+'\nconst items='+js(entries)+';\n'+fs.readFileSync(path.join(__dirname,'desk.js'),'utf8')+'</script></html>'
}
;(async()=>{
  const {data,shots}=setup()
  const b=shots.length?await browser():null
  const entries=[]
  try{
    if(b){
      const page=await b.newPage()
      await page.addScriptTag({path:path.resolve(__dirname,'../kit/matter.js')})
      for(const item of shots)entries.push(await inspect(page,item))
    }
    const out=resultDir(dest)
    fs.writeFileSync(path.join(out,'index.html'),wall(entries,data))
    const report={cases:data,images:entries.map(({thumb,...rest})=>rest)}
    fs.writeFileSync(path.join(out,'study.json'),JSON.stringify(report,null,2))
    console.log(out,entries.length+' sources',data?.totals||'')
  }finally{if(b)await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
