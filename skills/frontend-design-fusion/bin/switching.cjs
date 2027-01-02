'use strict'
// Extra rehearsal. Only explicit opt-in, synthetic data, isolated local context.
function scan(){
 const strip=e=>(e?.getAttribute('aria-label')||e?.innerText||'').trim().replace(/\s+/g,' ').slice(0,100)
 const buttons=[...document.querySelectorAll('button,[role=button],[role=tab]')]
 const details=e=>{
  const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
  return {name:strip(e),label:(e.innerText||'').trim().slice(0,24),idx:buttons.indexOf(e),own:e.contains(document.elementFromPoint(x,y)),y:Math.round(y),h:Math.ceil(r.height),selected:e.getAttribute('aria-pressed')??e.getAttribute('aria-selected'),dialog:!!e.closest('dialog,[aria-modal=true],[role=dialog]')}
 }
 const list=buttons.filter(e=>e.getClientRects().length&&!e.disabled&&!e.matches('[aria-disabled=true]')).map(details)
 const active=document.activeElement
 return {y:scrollY,h:innerHeight,range:document.documentElement.scrollHeight-innerHeight,dialog:!!document.querySelector('dialog[open],[aria-modal=true],[role=dialog]:not([hidden])'),list,focus:active&&active!==document.body?details(active):null}
}
const unique=(s,name)=>{const a=s.list.filter(t=>t.name===name);return a.length===1?a[0]:null}
function family(s){
 const groups=new Map()
 for(const a of s.list)if(!a.dialog&&a.label&&a.selected==null){if(!groups.has(a.label))groups.set(a.label,[]);groups.get(a.label).push(a)}
 return [...groups.values()].filter(a=>a.length>=5&&a.every(b=>b.name&&unique(s,b.name))).sort((a,b)=>b.length-a.length)[0]
}
async function run(p,touch){
 const observations=[],trace=[]
 const save=(key,status,value)=>observations.push({key,status,value})
 const read=async (k,t=300)=>{await p.waitForTimeout(t);const s=await p.evaluate(scan);trace.push({k,...s});return s}
 const action=async a=>{
  if(!a?.own)throw Error('目标中心未能直接命中')
  const el=p.locator('button,[role=button],[role=tab]').nth(a.idx)
  if(touch)await el.tap();else await el.click()
 }
 try{
  let s=await read('start',520),items=family(s)
  if(!items){
   const pinned=await p.evaluate(()=>[...document.querySelectorAll('a[href^="#"]')].some(n=>{for(;n;n=n.parentElement)if(['fixed','sticky'].includes(getComputedStyle(n).position))return true;return false}))
   if(pinned&&s.range>s.h){
    await p.keyboard.press('Tab');await p.keyboard.press('Tab')
    await p.keyboard.press('PageDown');await p.waitForTimeout(620);await p.keyboard.press('PageDown')
    let a=await read('read',720),samples=[]
    for(let k of ['Tab','Tab','Shift+Tab']){
     await p.keyboard.press(k);const b=await read(k,610)
     samples.push({key:k,dy:b.y-a.y,focus:b.focus?.name,own:b.focus?.own})
     a=b
    }
    save('阅读中切换焦点',samples.some(v=>v.own&&Math.abs(v.dy)>s.h*.18)?'复看':'观察',samples)
   }else save('混合操作','未测','没有可区分的一组动作或固定页内导航')
  }else{
   const sel=s.list.find(x=>x.selected==='true'),other=s.list.find(x=>x.selected==='false'&&x.own)
   if(!sel||!other)throw Error('缺少可见的互选控件')
   const pivot=items[Math.floor(items.length*.5)]
   await p.mouse.move(0.51*p.viewportSize().width,s.h*.73)
   await p.mouse.wheel(0,Math.round(pivot.y-s.h*.6));s=await read('middle',510)
   const switches=[s.list.find(x=>x.idx===other.idx),s.list.find(x=>x.idx===sel.idx)]
   if(!switches.every(x=>x?.own))throw Error('控件离开当前视口')
   const steps=[]
   for(const x of [...switches,switches[0]]){
    const anchors=family(s)?.filter(a=>a.own)||[]
    const btn=s.list.find(b=>b.idx===x.idx&&b.selected==='false')
    if(!btn)break
    await action(btn)
    const t=await read('switch',440)
    const shifts=anchors.map(a=>{let b=unique(t,a.name);return b?b.y-a.y:null}).filter(Number.isFinite)
    const mid=shifts.length?shifts.sort((a,b)=>a-b)[Math.floor(shifts.length/2)]:null
    steps.push({delta:t.y-s.y,remaining:shifts.length,dy:mid})
    s=t
   }
   save('视图转换前后参照',steps.some(t=>t.remaining>=2&&Math.abs(t.dy)>s.h*.45)?'复看':steps.some(t=>t.remaining>=2)?'观察':'未测',steps)
   const rows=family(s)
   if(!rows)throw Error('视图中没有可辨认的重复动作')
   let j=Math.floor(rows.length*.55),target=rows[j],next=rows[j+1]
   if(!target.own||Math.abs(target.y-s.h*.62)>s.h*.17){
    await p.mouse.wheel(0,Math.round(target.y-s.h*.62));s=await read('reposition',480)
   }
   next=unique(s,next.name)
   if(!next)throw Error('参照对象在定位过程中消失')
   await action(unique(s,target.name))
   const dialog=await read('action')
   if(!dialog.dialog)throw Error('没有可用的临时界面')
   const positive=dialog.list.filter(b=>b.dialog&&b.own&&/^(确认|确定|继续|完成|应用|confirm|apply|continue|done|ok\b)/i.test(b.label))
   if(positive.length!==1)throw Error('未发现唯一且可达的继续动作')
   await action(positive[0]);const t=await read('commit',410)
   if(t.dialog)throw Error('临时界面仍打开')
   const nb=unique(t,next.name)
   const moved=nb?nb.y-next.y:null
   save('邻近操作对象移动',moved==null?'未测':Math.abs(moved)>=Math.max(18,next.h*.8)?'复看':'观察',{key:next.name,dy:moved,previouslyVisible:next.own,nowVisible:nb?.own})
   await p.keyboard.press('Tab');const b=await read('next',490)
   const ref=unique(b,next.name),v={origin:target.name,neighbor:next.name,after:b.focus?.name,visible:b.focus?.own,dy:b.y-s.y,neighborShift:ref?ref.y-next.y:null}
   save('改变对象后继续',Math.abs(v.dy)>b.h*.55||!v.visible?'复看':ref?'观察':'未测',v)
  }
 }catch(e){save('混合操作','未测',e.message.slice(0,135))}
 return {observations,trace}
}
module.exports={run}
