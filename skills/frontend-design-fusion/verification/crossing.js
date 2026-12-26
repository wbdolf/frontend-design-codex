// Axis aligned moving rectangle against a stationary obstacle.
// Call per horizontal segment in common units. Split lifts/drops into separate vertical segments.
function limitHorizontal(x,requested,width,bottom,wallLeft,wallRight,wallTop) {
 if(![x,requested,width,bottom,wallLeft,wallRight,wallTop].every(Number.isFinite)||width<=0||wallRight<=wallLeft)throw RangeError('invalid bounds')
 if(bottom<=wallTop)return requested
 if(x+width<=wallLeft)return Math.min(requested,wallLeft-width)
 if(x>=wallRight)return Math.max(requested,wallRight)
 throw RangeError('initial overlap')
}
if(typeof module!=='undefined')module.exports=limitHorizontal
