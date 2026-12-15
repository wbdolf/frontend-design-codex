// Use only on an isolated demo detail page. No confirmation or storage writes.
// options is the expected array of visible names. Pass a group Locator to scope controls.
module.exports=async function checkChoiceNames(group,options,{isolated=false}={}){
 if(!isolated)throw Error('Isolated fixture required')
 const buttons=group.locator('button[aria-pressed]')
 if(await buttons.count()!==options.length)throw Error('Check the choice group scope')
 const before=await buttons.evaluateAll(bs=>bs.map(b=>b.getAttribute('aria-pressed')))
 const initial=before.indexOf('true')
 if(initial<0||before.lastIndexOf('true')!==initial)throw Error('Expected one initial selection')
 const results=[]
 async function observe(active){
  for(let i=0;i<options.length;i++){
   const b=buttons.nth(i)
   const named=group.getByRole('button',{name:options[i],exact:true})
   const visible=await b.isVisible()&&(await b.innerText()).trim()===options[i]
   const accessible=await b.and(named).count()===1
   const selected=(await b.getAttribute('aria-pressed'))===String(i===active)
   results.push({active,i,visible,accessible,selected,pass:visible&&accessible&&selected})
  }
 }
 try{
  await observe(initial)
  for(let i=0;i<options.length;i++)if(i!==initial){
   await buttons.nth(i).click()
   await observe(i)
  }
 }finally{await buttons.nth(initial).click()}
 await observe(initial)
 return results
}
