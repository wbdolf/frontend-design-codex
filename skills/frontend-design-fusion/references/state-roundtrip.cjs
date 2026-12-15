// Caller supplies an isolated page. Each adapter method must await its route or visible result.
// item(p,i), choose(p,j), confirm(p), edit(p), clear(p), saved(p);
// expect(p,view,i,j) returns true only after checking actual content and selected state.
module.exports=async function test(p,a,record=()=>{}){
 if(a.isolatedFixture!==true)throw Error('Isolated simulation required')
 const errors=[],onError=e=>errors.push(e.message)
 p.on('pageerror',onError)
 async function check(view,i,j){
  const ok=await a.expect(p,view,i,j)
  await record({view,i,j,ok:ok===true&&!errors.length,errors:[...errors]})
  if(errors.length||ok!==true)throw Error('Failed '+view+' '+[i,j].join('/')+' '+errors.join(' '))
 }
 try{
  await a.saved(p);await check('empty')
  for(const i of [1,0]){
   await a.item(p,i);await check('detail',i,0)
   await a.choose(p,1);await check('detail',i,1)
   await a.confirm(p);await check('saved',i,1)
   await p.reload();await check('saved',i,1)
   await a.edit(p);await check('detail',i,1)
   await a.choose(p,0);await a.saved(p);await check('saved',i,1)
   await a.edit(p);await a.choose(p,0);await a.confirm(p);await check('saved',i,0)
   await a.clear(p);await check('empty')
   await p.reload();await check('empty')
  }
 }finally{p.off('pageerror',onError)}
}
