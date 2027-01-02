'use strict'
function phase(end,seconds,now=Date.now()/1000){
 if(![end,seconds,now].every(Number.isFinite)||seconds<=0)throw Error('使用截止 Unix 秒与阶段总秒数')
 const left=Math.floor(end-now),ratio=left/seconds
 return {left,action:left<=0?'停止':ratio<=.12?'只封存和标未知':ratio<=.32?'冻结范围，回放对照与反例':ratio<=.65?'锁定最重要损失，交接或最小修订':'实操与反证'}
}
module.exports=phase
if(require.main===module)console.log(phase(+process.argv[2],+process.argv[3]))
