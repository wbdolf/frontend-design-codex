// Playwright. Only use an isolated, disposable test fixture. No purchase actions.
// Supply two {name, proof, href} entries and optional selector overrides.
module.exports=async function compare(page,{isolated=false,items,container='#compare',proof='#proof',capture=async()=>{}}){
 if(!isolated||items.length!==2)throw Error('Two choices and isolated demo required')
 const root=page.locator(container),panel=root.locator(proof)
 const choice=i=>root.getByRole('button',{name:items[i].name,exact:true})
 const result={frames:[],animations:[]}
 async function inspect(i){
 const t=(await panel.innerText()).replace(/\s/g,'')
 const controls=await Promise.all([0,1].map(j=>choice(j).getAttribute('aria-pressed')))
 const href=await panel.locator('a').getAttribute('href')
 result.frames.push({i,t,controls,href,ok:t.includes(items[i].name)&&t.includes(items[i].proof)&&href===items[i].href&&controls[i]==='true'&&controls[1-i]==='false'&&await panel.isVisible()})
 }
 await root.scrollIntoViewIfNeeded()
 await page.waitForTimeout(500)
 await inspect(0);await capture(root,0)
 for(const i of [1,0]){
 await choice(i).focus()
 await page.keyboard.press(i?'Enter':'Space')
 const list=await root.evaluate(async el=>{
 let seen=new Set()
 for(let j=0;j<6;j++){
 await new Promise(requestAnimationFrame)
 for(let a of el.getAnimations({subtree:true})){
 const t=a.effect?.getComputedTiming()
 if(t?.duration>1&&a.playState==='running')seen.add([a.animationName||a.transitionProperty||'web',t.duration,a.effect?.target?.tagName].join(':'))
 }}
 return [...seen]})
 result.animations.push(list)
 await page.waitForTimeout(420)
 await inspect(i);await capture(root,i?1:2)
 }
 return result
}
