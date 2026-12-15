// Run with page.evaluate(trace, settings). Instrument only a disposable local page.
// Sample declared uniforms, never user data. Start an action separately after ready.
module.exports=async function trace({selector,uniforms,root,attribute,finish,timeout=4000,minFrames=3}){
 const el=document.querySelector(selector),host=document.querySelector(root)
 if(!el||!host||!Number.isFinite(timeout)||timeout<=0)throw Error('Invalid target or timeout')
 const gl=el.getContext('webgl')
 if(!gl)throw Error('WebGL context unavailable')
 const program=gl.getParameter(gl.CURRENT_PROGRAM)
 const locations=uniforms.map(k=>gl.getUniformLocation(program,k))
 if(locations.includes(null))throw Error('Inactive or missing uniform')
 const rows=[],start=performance.now()
 let raf,timer,last=host.getAttribute(attribute),departed=last!==finish
 const status=await new Promise(resolve=>{
  const stop=reason=>resolve(reason)
  timer=setTimeout(()=>stop('timeout'),timeout)
  function tick(t){
   if(document.hidden)return stop('hidden')
   if(el!==document.querySelector(selector)||!host.isConnected)return stop('replaced')
   if(gl.isContextLost()||gl.getParameter(gl.CURRENT_PROGRAM)!==program)return stop('context')
   const state=host.getAttribute(attribute)
   if(state!==finish)departed=true
   const row={ms:+(t-start).toFixed(2),state}
   uniforms.forEach((k,i)=>{
    const v=gl.getUniform(program,locations[i])
    row[k]=ArrayBuffer.isView(v)?Array.from(v):v
   })
   rows.push(row)
   if(departed&&rows.length>=minFrames&&state===finish&&state===last)return stop('settled')
   last=state;raf=requestAnimationFrame(tick)
  }
  raf=requestAnimationFrame(tick)
 })
 clearTimeout(timer);cancelAnimationFrame(raf)
 return {status,rows}
}
