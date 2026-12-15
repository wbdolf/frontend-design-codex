// Inspect rendered regions, never score originality. Supply only relevant visible controls.
function sample({title, art, options, action}){
  if(!Array.isArray(options)||!options.length||new Set([title,art,action,...options]).size!==options.length+3)throw Error('Distinct selectors required')
  const rect=s=>{
    const es=[...document.querySelectorAll(s)].filter(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true})&&el.getBoundingClientRect().width>0)
    if(es.length!==1)throw Error('Expected one visible '+s)
    const r=es[0].getBoundingClientRect()
    return [r.x,r.y,r.width,r.height]
  }
  return {viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY],title:rect(title),art:rect(art),options:options.map(rect),action:rect(action)}
}
function family(view){
 const [w,h]=view.viewport
 if(!(w>0&&h>0&&view.options.length))throw Error('Missing viewport or option')
 function center(r){
  if(r.length!==4||!r.every(Number.isFinite)||!(r[2]>0&&r[3]>0))throw Error('Invalid box')
  return [(r[0]+r[2]/2)/w,(r[1]+r[3]/2)/h]
 }
 const [a,t,c,...o]=[view.art,view.title,view.action,...view.options].map(center)
 const side=(p,q)=>p-q>.12?1:q-p>.12?-1:0
 const xs=o.map(p=>p[0]),ys=o.map(p=>p[1])
 const span=z=>Math.max(...z)-Math.min(...z)
 const opt=o[0].map((_,i)=>o.reduce((sum,p)=>sum+p[i],0)/o.length)
 const mirrored=side(opt[0],a[0])||1
 let sig='interleaved'
 if(Math.min(...ys,c[1])>a[1]+.17&&Math.abs(opt[1]-a[1])>Math.abs(opt[0]-a[0]))sig='stack'
 else if(o.concat([c]).every(p=>side(p[0],a[0])===mirrored)){
   const titleSide=side(t[0],a[0])*mirrored
   sig=titleSide<0?'title-object-options':titleSide===0?'title-with-art':'split'
 }
 return {family:sig,optionFlow:o.length===1?'single':span(xs)>span(ys)*1.8?'row':span(ys)>span(xs)*1.8?'column':'both',
   clippedCenters:[t,c,...o].filter(([x,y])=>x<0||x>1||y<0||y>1).length,centers:{art:a,title:t,choices:opt,action:c}}
}
function compare(views){
 if(views.length<2||views.some(e=>String(e.viewport)!==String(views[0].viewport)||String(e.scroll)!==String(views[0].scroll)))throw Error('Use matching viewports and scroll positions')
 const items=views.map(family)
 const repeated=items.map((a,i)=>items.map((b,j)=>i<j&&b.family===a.family?[i,j]:null).filter(Boolean)).flat()
 return {items,repeated}
}
module.exports=sample
module.exports.family=family
module.exports.compare=compare
