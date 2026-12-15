// Browser-side probe for an explicitly permitted local fixture. No automatic interaction.
module.exports=async function observe({fixture,read,act,duration}){
  if(fixture!==true||typeof read!=='function'||typeof act!=='function'||
     !Number.isFinite(duration)||duration<=0||duration>30000)throw Error('Invalid fixture options')
  const frames=[],start=performance.now()
  function sample(){
    const {ready,enabled,value}=read()
    if(typeof ready!=='boolean'||typeof enabled!=='boolean'||!Number.isFinite(value))throw Error('Invalid sample')
    frames.push({t:performance.now()-start,ready,enabled,value})
  }
  sample()
  if(act()?.then)throw Error('Use a synchronous trigger')
  sample()
  return new Promise((resolve,reject)=>{
    let id
    const timer=setTimeout(()=>{cancelAnimationFrame(id);reject(Error('Incomplete sample'))},duration+1500)
    function tick(){
      try{
        sample()
        const last=frames.at(-1)
        if(last.t<duration){id=requestAnimationFrame(tick);return}
        clearTimeout(timer)
        const a=frames[0].value,b=last.value
        resolve({frames,early:frames.some(f=>f.enabled&&!f.ready),
          intermediate:frames.some(f=>f.value>Math.min(a,b)&&f.value<Math.max(a,b)),
          finalReady:last.ready,finalEnabled:last.enabled})
      }catch(err){clearTimeout(timer);reject(err)}
    }
    id=requestAnimationFrame(tick)
  })
}
