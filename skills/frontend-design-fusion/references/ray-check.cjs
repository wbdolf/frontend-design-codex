'use strict'
function classify(expected,firstBusinessId,glError){
  if(typeof expected!=='string'||!expected.trim()) throw new TypeError('Expected a named target')
  const render=glError===0?'clean':glError==null?'untested':'error'
  const pick=firstBusinessId===undefined?'untested':firstBusinessId===null?'miss':
    firstBusinessId===''?'unassigned':firstBusinessId===expected?'match':'other'
  return {render,pick}
}
module.exports={classify}
