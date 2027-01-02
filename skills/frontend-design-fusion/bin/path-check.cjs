'use strict'
// Local rehearsal only. Pick from the page's own visible roles and accessible names.
// No product selectors, prior findings, service calls or business assertions.
function sense(){
 const text=e=>(e?.getAttribute('aria-label')||e?.innerText||'').replace(/\s+/g,' ').trim().slice(0,90)
 const r=e=>e.getBoundingClientRect()
 const visible=e=>e&&e.getClientRects().length&&r(e).width&&r(e).height&&getComputedStyle(e).visibility==='visible'
 const box=e=>{if(!visible(e))return null
  const b=r(e),x=b.x+b.width/2,y=b.y+b.height/2,h=document.elementFromPoint(x,y)
  return {name:text(e),x:Math.round(x),y:Math.round(y),w:Math.round(b.width),h:Math.round(b.height),own:!!h&&e.contains(h),receiver:h?.localName}}
 const buttons=Array.from(document.querySelectorAll('button,[role=button]'))
 const actions=buttons.map((e,i)=>visible(e)&&!e.disabled&&!e.closest('form,dialog,[aria-modal=true]')?{...box(e),i,group:e.localName+'/'+(e.innerText||e.className).trim().slice(0,25)}:null).filter(Boolean)
 const modal=[...document.querySelectorAll('dialog[open],[aria-modal=true],[role=dialog]')].find(visible)
 const sections=[...document.querySelectorAll('article,main section,main [role=region]')].filter(e=>visible(e)&&e.querySelector('h1,h2,h3')&&r(e).height>innerHeight*.28)
 const layout=sections.slice(0,12).map((e,i)=>{
  const art=e.querySelector('figure,picture,video,canvas,[role=img],img,svg'),h=e.querySelector('h1,h2,h3'),p=e.querySelector('p')
  const pos=n=>{if(!visible(n))return null;const b=r(n);return [b.x,b.y-r(e).y,b.width,b.height].map(Math.round)}
  const media=pos(art),title=pos(h)
  let form='文字'
  if(media&&title){
   const x=Math.min(title[0]+title[2],media[0]+media[2])-Math.max(title[0],media[0])
   const y=Math.min(title[1]+title[3],media[1]+media[3])-Math.max(title[1],media[1])
   form=(x<=0?'并列':y>0?'叠合':'上下')+'-'+Math.round(media[2]/innerWidth*5)
  }
  return {i,title:text(h),y:Math.round(r(e).top),height:Math.round(r(e).height),form,media,heading:title,body:pos(p)}
 })
 const searches=[...document.querySelectorAll('input[type=search],[role=searchbox]')]
 return {width:innerWidth,height:innerHeight,y:Math.round(scrollY),range:document.documentElement.scrollHeight-innerHeight,focus:document.activeElement===document.body?null:box(document.activeElement),search:box(searches.find(visible)),actions,layout,modal:modal&&{...box(modal),buttons:[...modal.querySelectorAll('button,[role=button]')].filter(visible).map(box)}}
}
function group(actions){
 const by={}
 for(const x of actions){(by[x.group]??=[]).push(x)}
 const list=Object.values(by).sort((a,b)=>b.length-a.length)[0]||[]
 return list.length>=4?list:[]
}
function variants(list){
 const tokens=s=>[...new Set(s.match(/[\p{L}\p{N}]{2,}/gu)||[])]
 const groups=new Map()
 for(let x of list)for(const t of tokens(x.name)){if(!groups.has(t))groups.set(t,[]);groups.get(t).push(x)}
 const sets=[...groups].filter(([k,v])=>v.length>1&&v.length<list.length*.6&&!/\d/.test(k)).sort((a,b)=>a[1].length-b[1].length)
 return {pair:sets[0]?.[1]?.at(-1),rare:[...groups].filter(([k,v])=>v.length===1).at(-1)?.[0]}
}
const {book}=require('./reading-review.cjs')
async function assess(p,touch,interactive){
 const data={samples:[],observations:[]}
 const save=(key,status,value)=>data.observations.push({key,status,value})
 const rec=async(k,ms=200)=>{await p.waitForTimeout(ms);let x=await p.evaluate(sense);data.samples.push({k,...x});return x}
 const wheel=async n=>{await p.mouse.wheel(0,Math.round(n))}
 const start=await rec('start',470),list=group(start.actions)
 await p.mouse.move(start.width*.51,start.height*.63)
 if(start.layout.length>=2&&start.range>0){
  data.kind='reading'
  try{await book(p,start,save,data)}catch(e){save('阅读观测','未测',String(e.message).slice(0,120))}
  if(!list.length||!interactive)return data
  // A collection of repeated controls must not disable the independent reading pass.
  await p.keyboard.press('Home')
  await rec('after-reading',350)
 }
 if(!interactive||!list.length){data.kind='other';return data}
 data.kind='repeat'
 const u=variants(list)
 const row=u.pair||list[Math.floor(list.length*.48)]
 const lift=async()=>{await wheel(row.y-start.height*.64);return rec('inside',330)}
 let a=await lift()
 const active=a.actions.find(x=>x.i===row.i)
 if(active?.own){
  const target=p.locator('button,[role=button]').nth(row.i)
  await (touch?target.tap():target.click())
  const m=await rec('action',280)
  if(m.modal){
   const blocked=m.modal.buttons.filter(b=>!b.own).map(b=>[b.name,b.y])
   save('操作面可达性',blocked.length?'复看':'观察',{box:[m.modal.y,m.modal.h],outside:blocked})
   await p.mouse.move(Math.round(start.width*.04),Math.round(start.height*.37))
   await wheel(start.height*.7)
   const roll=await rec('within',300)
   await p.keyboard.press('Escape')
   const back=await rec('back',300)
   save('临时界面与返回',Math.abs(m.y-roll.y)>3||back.modal||back.focus&&!back.focus.own?'复看':'观察',{scroll:[m.y,roll.y,back.y],returned:back.focus?.name,hit:back.focus?.own})
   if(!back.modal){
    let hidden=[]
    for(let i=0;i<4;i++){await p.keyboard.press('Shift+Tab');let s=await rec('prev',190);if(s.focus&&!s.focus.own)hidden.push([s.focus.name,s.focus.y])}
    save('反向接续',hidden.length?'复看':'观察',hidden)
   }
  }
 }else save('中段动作','未测','中心未命中，另走不同位置')
 if(start.search&&u.rare){
  await p.reload({waitUntil:'domcontentloaded'});await p.waitForTimeout(420)
  const q=p.locator('input[type=search]:visible,[role=searchbox]:visible').first()
  await p.mouse.move(start.width*.55,start.height*.8);await wheel(start.range*.61)
  await p.waitForTimeout(300);await q.focus()
  let old=await rec('query-start',120)
  await q.fill(u.rare);let now=await rec('narrow',380)
  await q.fill('');let full=await rec('restore',280)
  const points=[old,now,full].map(s=>s.search?.y)
  save('连续输入时的定位',Math.max(...points)-Math.min(...points)>(old.search?.h||40)?'复看':'观察',{positions:points,count:[old,now,full].map(s=>group(s.actions).length||s.actions.length)})
 }
 return data
}
module.exports={assess}
