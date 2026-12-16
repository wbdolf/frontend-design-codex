// Caller supplies Playwright page. Baseline and hidden screenshots may differ due to motion.
// Geometry check catches empty inline SVG. Bitmap and live canvas require visual inspection.
exports.audit=async page=>{
 const plans=page.locator('[data-plan]'),rows=[]
 for(let i=0;i<await plans.count();i++){
 const p=plans.nth(i), row=await p.evaluate(e=>{
 const r=e.getBoundingClientRect(),roles=['title','control','result'].map(k=>{
 let a=e.querySelector('[data-role="'+k+'"]');if(!a)return null
 let b=a.getBoundingClientRect();return b.width*b.height?[(b.x+b.width/2-r.x)/r.width,(b.y+b.height/2-r.y)/r.height]:null})
 let arts=[...e.querySelectorAll('[data-art]')].map(el=>{
 let b=el.getBoundingClientRect(),cs=getComputedStyle(el)
 if(!b.width||!b.height||cs.visibility==='hidden'||+cs.opacity===0)return 'hidden'
 if(el instanceof SVGSVGElement){
 let box=el.getBBox(),v=el.viewBox.baseVal
 if(box.width*box.height===0)return 'empty-svg'
 if(v.width>0&&(box.x>=v.x+v.width||box.x+box.width<=v.x||box.y>=v.y+v.height||box.y+box.height<=v.y))return 'outside-svg'
 }
 if(el.tagName==='IMG'&&!el.naturalWidth)return 'missing-image'
 return 'inspect'
 })
 return {roles,arts}
 })
 let flags=[]
 if(!row.arts.length||!row.arts.includes('inspect'))flags.push('art-unavailable')
 if(row.roles.includes(null))flags.push('missing-role')
 rows.push({...row,flags})
 }
 let repeats=[]
 for(let i=0;i<rows.length;i++)for(let j=0;j<i;j++){
 let a=rows[i].roles,b=rows[j].roles
 if(a.every((p,k)=>p&&b[k]&&Math.hypot(p[0]-b[k][0],p[1]-b[k][1])<.055))repeats.push([j+1,i+1])
 }
 return {rows,repeats,readyForReview:rows.length>=3&&rows.every(r=>!r.flags.length),manual:'Inspect actual silhouettes and cropped midpoints. Matching role positions suggest a shared structure.'}
}
