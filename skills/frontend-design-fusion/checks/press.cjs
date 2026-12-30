module.exports={async run({page,press,snap,record,assert,device}){
  const sample=async label=>{await snap(label,'仅用于验证浏览器取证');return press.proof('h1')}
  const v=await press.variant('h1{font:18px Arial,sans-serif} #deco{visibility:hidden}',sample)
  record('print',v);assert.equal(v.before.size,v.restored.size);assert.notEqual(v.before.size,v.changed.size)
  const p=await press.anchor('#stock')
  const click=()=>device.touch?page.touchscreen.tap(p.x,p.y):page.mouse.click(p.x,p.y)
  await click();assert.equal(await page.locator('output').innerText(),'9 mm')
  assert.ok((await p.inspect()).matches);await click()
  assert.equal(await page.locator('output').innerText(),'6 mm')
  for(const css of ['#veil{display:block}','#stock{transform:translateY(70px)}']){
    const r=await press.variant(css,p.inspect)
    record('point',r);assert.ok(r.before.matches&&!r.changed.matches&&r.restored.matches)
  }
  await page.locator('#stock').evaluate(e=>e.dataset.key='B:stock')
  const other=await p.inspect();record('identity',other);assert.ok(!other.matches)
}}
