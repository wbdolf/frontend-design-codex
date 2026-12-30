const {echo}=require('../bin/echo.cjs'),assert=require('node:assert/strict')
const a={id:'a',image:['纸叶船头'],family:['午后放水节'],role:['修船人'],action:['催动手摇桨','露出新水痕'],space:['船底剖面'],handoff:['在下一道水痕停下']}
const b={id:'b',image:['冒水的纸叶'],family:['内河船厂'],role:['船员'],action:['手摇桨试修','补船底'],space:['从下游远看'],handoff:['船厂验收']}
const pair={drafts:[a,b]},r=echo(pair)
assert.deepEqual(r.strict,[])
assert.equal(r.clues.image[0].shared,'纸叶')
assert.deepEqual(r.clues.action.map(x=>x.shared),['手摇桨'])
assert.equal(r.attention,'同看物件与事件')
const no=echo(pair,'只有纸叶及手摇桨可用来渡河。')
assert.deepEqual(no.clues,{})
assert.deepEqual(echo({drafts:[b,a]}).clues.action[0].left,'手摇桨试修')
assert.throws(()=>echo({drafts:[a,a]}))
assert.throws(()=>echo(pair,null))
const n={...b,image:['盛水的大汤勺'],role:['轮班人'],action:['举勺','同饮']}
assert.equal(echo({drafts:[a,n]}).attention,'仍需人工复述')
console.log('compound nouns, action fragments, required text, swapped order, malformed input, no-overlap passed')
