// Run via locator.evaluate(probe). Never clicks or changes the page.
function probe(el) {
 const r=el.getBoundingClientRect(), c=getComputedStyle(el)
 const grid=[.1,.5,.9], hits=grid.flatMap(y=>grid.map(x=>el.contains(document.elementFromPoint(r.left+x*r.width,r.top+y*r.height))))
 const full=r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight
 const enabled=!el.matches(':disabled')&&!el.closest('[aria-disabled=true],[inert]')&&el.checkVisibility({opacityProperty:true,visibilityProperty:true})
 const corners=[0,2,6,8],radiuses=[c.borderTopLeftRadius,c.borderTopRightRadius,c.borderBottomLeftRadius,c.borderBottomRightRadius]
 const core=[1,3,4,5,7].every(i=>hits[i])
 const rounded=corners.every((n,i)=>hits[n]||parseFloat(radiuses[i])>0)
 const status=!full||!enabled||!core?'blocked':hits.every(Boolean)?'clear':rounded?'check-corners':'check-cover'
 return {status,box:r.toJSON(),hits,radiuses,full,enabled,core,fit:status==='clear'?true:status==='blocked'?false:null}
}
if(typeof module!=='undefined')module.exports=probe
