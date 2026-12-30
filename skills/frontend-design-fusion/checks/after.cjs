// DOM-only helper. Run node checks/after.cjs /absolute/path/to/playwright
const {chromium}=require(require('node:path').resolve(process.argv[2])),A=require('node:assert/strict'),path=require('node:path')
const main=async()=>{
 const b=await chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{})
 try{
  for(const width of [320,390,1147]){
   const p=await b.newPage({offline:true,hasTouch:true,isMobile:width<600,viewport:{width,height:640}})
   let errors=[];p.on('pageerror',e=>errors.push(e.message))
   for(const inline of [true,false]){
    await p.setContent('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>form{width:min(288px,92vw);margin:60px auto}button{height:46px;width:145px}#warn{line-height:29px}input{font-size:16px;margin-bottom:10px}</style><form><label>说明<input id="memo" aria-describedby="warn"></label><div id="warn" role="status"></div>'+(inline?'<button type="button">确认</button>':'<div><button type="button">确认</button></div>')+'</form><div id="external"></div>')
    await p.addScriptTag({path:path.join(__dirname,'../kit/after.js')})
    const [x,y]=await p.evaluate(()=>{
     const m=document.querySelector('#memo'),w=document.querySelector('#warn'),s=document.querySelector('button')
     const text='这次确认还没成功。请保留原来的输入，重新试一遍。'
     m.value='试一次'
     m.focus();window.actions=0
     s.onclick=()=>{w.textContent=++window.actions===1?text:'成功'}
     window.undoPlace=OmegaAfter.place(w,s)
     window.repeatPlace=OmegaAfter.place(w,s)
     const {left,top,width,height}=s.getBoundingClientRect()
     return [left+width/2,top+height/2]
    })
    for(const j of [1,2]){
     await p.touchscreen.tap(x,y)
     const result=await p.evaluate(([x,y])=>{
      const m=document.getElementById('memo'),w=document.getElementById('warn'),s=document.querySelector('button')
      return [actions,w.getAttribute('role'),m.value,document.elementFromPoint(x,y)===s,w.getBoundingClientRect().top>=s.getBoundingClientRect().bottom,m.getAttribute('aria-describedby')===w.id]
     },[x,y])
     A.deepEqual(result,[j,'status','试一次',true,true,true])
    }
    A.deepEqual(await p.evaluate(()=>{
     repeatPlace();undoPlace();undoPlace()
     const bad=[]
     const s=document.querySelector('button'),w=document.querySelector('#warn')
     for(const r of [null,s,document.querySelector('form'),document.querySelector('#external'),document.createElement('span')]){
      try{OmegaAfter.place(r,s);bad.push(0)}catch{bad.push(1)}
     }
     return [w.previousElementSibling.tagName,Boolean(w.compareDocumentPosition(s)&4),bad]
    }),['LABEL',true,[1,1,1,1,1]])
   }
   A.deepEqual(errors,[]);await p.close()
  }
  console.log('after: direct and wrapped controls, fixed coordinate retry, reading order, idempotence and five error conditions, three sizes')
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
