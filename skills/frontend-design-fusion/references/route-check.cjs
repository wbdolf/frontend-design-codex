exports.inspect=async page=>{
 const style=await page.addStyleTag({content:'[data-art]{visibility:hidden!important}'})
 const rows=[]
 try{
 for(const p of await page.locator('[data-plan]').all()){
 let role=async name=>p.locator('[data-role="'+name+'"]').first()
 const read=()=>p.evaluate(e=>{let r=e.getBoundingClientRect(),pos={};for(let k of ['title','control','result']){let t=e.querySelector('[data-role='+k+']');if(!t||getComputedStyle(t).visibility==='hidden')continue;let a=t.getBoundingClientRect();if(a.width&&a.height)pos[k]=[(a.x+a.width/2-r.x)/r.width,(a.y+a.height/2-r.y)/r.height].map(v=>+v.toFixed(3))}
 return {pos,state:e.dataset.state,answer:e.querySelector('[data-role=result]')?.textContent}})
 let before=await read(),error=''
 try{await (await role('control')).click({timeout:1100})}catch(e){error=e.message.slice(0,100)}
 let after=await read()
 rows.push({before,after,error,activated:!error&&before.state!==after.state,changed:before.answer!==after.answer})
 }
 }finally{await style.evaluate(e=>e.remove())}
 return rows
}
