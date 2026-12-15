// Playwright. Only for a disposable, same-document example. Does not initiate clicks.
// Screen-space motion of one chosen DOM part, independent of control movement.
// No inference about semantics, composited pixels, native snapshots or visual quality.
module.exports=async function study(page,{subject,control,duration=650,fixture}={},act) {
  if(fixture!==true||typeof act!=='function'||typeof subject!=='string'||!subject.trim()||
    (control!==undefined&&(typeof control!=='string'||!control.trim()))||
    !Number.isFinite(duration)||duration<80||duration>5000)throw TypeError('Expected fixture, part selectors, 80–5000 ms and action')
  const key='__scope_'+Math.random().toString(36).slice(2)
  try{
    await page.evaluate(({key,subject,control,duration})=>{
      for(const selector of [subject,control].filter(Boolean)){
        if(document.querySelectorAll(selector).length!==1)throw Error('Expected a single initial target')
      }
      const a=document.querySelector(subject),b=control&&document.querySelector(control)
      if(b&&(a.contains(b)||b.contains(a)))throw Error('Choose independent parts for the subject and control')
      const rows=[],start=performance.now(),round=x=>Math.round(x*1000)/1000
      function get(selector){
        if(!selector)return null
        const matches=document.querySelectorAll(selector)
        if(matches.length!==1)return null
        const el=matches[0],box=el.getBoundingClientRect()
        if(!box.width||!box.height||box.top>=innerHeight||box.bottom<=0||box.left>=innerWidth||
          box.right<=0||getComputedStyle(el).visibility!=='visible')return null
        let opacity=1
        for(let p=el;p;p=p.parentElement)opacity*=Number(getComputedStyle(p).opacity)
        const matrix=getComputedStyle(el).transform
        return [box.x,box.y,box.width,box.height,opacity,...(matrix==='none'?new DOMMatrix():new DOMMatrix(matrix)).toFloat64Array()].map(round)
      }
      let id,resolve,ended=false
      const done=new Promise(r=>resolve=r)
      function frame(){
        if(ended)return
        const ms=performance.now()-start
        rows.push({ms:round(ms),subject:get(subject),control:get(control),x:scrollX,y:scrollY})
        if(ms<duration)id=requestAnimationFrame(frame)
        else {ended=true;resolve(rows)}
      }
      const timeout=setTimeout(()=>{ended=true;resolve(null)},duration+2000)
      window[key]={done,expired:()=>ended,dispose(){clearTimeout(timeout);cancelAnimationFrame(id);ended=true}}
      frame()
    },{key,subject,control,duration})
    await act(page)
    const sample=await page.evaluate(async k=>{
      const p=window[k]
      if(!p)return null
      const expired=p.expired()
      return {expired,rows:await p.done}
    },key)
    if(!sample?.rows)throw Error('No same-document samples')
    const {rows,expired}=sample
    function summarize(name){
      const present=rows.map(r=>r[name]).filter(Boolean)
      const missing=rows.length-present.length
      const unique=new Set(present.map(r=>JSON.stringify(r))).size
      const statuses=present.map(v=>v[4]>.05)
      const same=(a,b)=>a.every((n,i)=>Math.abs(n-b[i])<=(i<4 ? .25 : .005))
      const intermediate=present.some((v,i)=>statuses[i]&&!same(v,present[0])&&!same(v,present.at(-1)))
      return {missing,unique,intermediate,visibleSamples:statuses.filter(Boolean).length}
    }
    const actor=summarize('subject'),handle=control?summarize('control'):null
    const scrolled=rows.some(r=>r.x!==rows[0].x||r.y!==rows[0].y)
    const incomplete=expired||scrolled||rows.length<4||actor.missing||actor.visibleSamples<2||
      (handle&&(handle.missing||handle.visibleSamples<2))
    const finding=incomplete?'review':actor.intermediate?'subject-sampled':
      actor.unique>1?'cut':handle?.intermediate?'control-only':'static'
    return {finding,actor,handle,expired,scrolled,rows}
  }finally{
    await page.evaluate(k=>{window[k]?.dispose();delete window[k]},key).catch(()=>{})
  }
}
