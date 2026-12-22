'use strict'
function fit({x,y,width,height},points,anchor,target){
  if(!points.length || ![x,y,width,height,anchor.x,anchor.y,target.x,target.y].every(Number.isFinite)
    || !(x<target.x && target.x<x+width && y<target.y && target.y<y+height))
    throw new RangeError('Expected a nonempty envelope and interior target')
  let scale=Infinity
  for(const p of points){
    if(!Number.isFinite(p.x)||!Number.isFinite(p.y)) throw new RangeError('Invalid point')
    for(const [delta,near,far] of [[p.x-anchor.x,target.x-x,x+width-target.x],
      [p.y-anchor.y,target.y-y,y+height-target.y]]){
      if(delta) scale=Math.min(scale,delta>0?far/delta:-near/delta)
    }
  }
  if(!Number.isFinite(scale)||scale<=0) throw new RangeError('Degenerate envelope')
  return {scale,x:target.x-scale*anchor.x,y:target.y-scale*anchor.y}
}
module.exports={fit}
