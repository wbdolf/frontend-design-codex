// Playwright mouse on a local, resettable fixture. The final release activates
// the actual control. Do not point at live forms. Observe related visible UI in
// read(page,stage). Example: await audit(p,{fixture:true,selector:'#blue',
//   read:p=>p.locator('.price').innerText(),save:(stage,buf)=>store(stage,buf)})
// Compare records and pixels, including neighbouring choices. No aesthetic score.
module.exports=async function audit(page,{fixture,selector,save,read,settle=560,hold=90}={}){
  if(fixture!==true)throw Error('Disposable fixture required')
  const el=page.locator(selector)
  if(await el.count()!==1||!await el.isVisible()||!await el.isEnabled())throw Error('Expected one visible enabled control')
  await el.scrollIntoViewIfNeeded()
  const box=await el.boundingBox()
  if(!box)throw Error('Missing bounds')
  const xy=[box.x+box.width/2,box.y+box.height/2]
  const viewport=await page.evaluate(()=>[innerWidth,innerHeight])
  const corners=[[1,1],[viewport[0]-2,1],[1,viewport[1]-2],[viewport[0]-2,viewport[1]-2]]
  const outside=corners.find(([x,y])=>x<box.x||y<box.y||x>=box.x+box.width||y>=box.y+box.height)
  if(!outside)throw Error('No neutral corner outside control')
  const out=[],shots=[]
  async function sample(stage,required=true){
    const item={stage}
    if(await el.count()===1&&await el.isVisible()){
      item.target=await el.evaluate((node,[x,y])=>{
        const rect=node.getBoundingClientRect(),s=getComputedStyle(node)
        return {hit:node.contains(document.elementFromPoint(x,y)),bounds:[rect.x,rect.y,rect.width,rect.height],
          role:node.getAttribute('role'),pressed:node.getAttribute('aria-pressed'),checked:node.getAttribute('aria-checked'),
          css:[s.border,s.borderRadius,s.backgroundColor,s.boxShadow,s.transform,s.color],text:node.innerText}
      },xy)
    }
    item.miss=required&&!item.target?.hit
    if(read)item.related=await read(page,stage)
    if(save)shots.push([stage,await page.screenshot({type:'jpeg',quality:90})])
    out.push(item)
  }
  try{
    await page.mouse.move(...outside);await page.waitForTimeout(260);await sample('rest')
    if(out[0].miss)throw Error('Center is covered')
    await page.mouse.move(...xy);await page.waitForTimeout(240);await sample('hover')
    if(out[1].miss)throw Error('Target moved on hover')
    await page.mouse.down()
    try{await page.waitForTimeout(hold);await sample('pressed')}
    finally{await page.mouse.up()}
    await page.mouse.move(...outside)
    await page.waitForTimeout(settle);await sample('released',false)
    return out
  }finally{for(const [name,buf] of shots)await save(name,buf)}
}
