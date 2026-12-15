;(function(root){
 function compare(a,b,rect,threshold=12){
  for(const f of [a,b]){
   if(!f||![f.width,f.height].every(n=>Number.isSafeInteger(n)&&n>0)||!['[object Uint8Array]','[object Uint8ClampedArray]'].includes(Object.prototype.toString.call(f.data))||f.data.length!==4*f.width*f.height)throw TypeError('RGBA byte buffer required')
  }
  if(a.width!==b.width||a.height!==b.height)throw RangeError('align frames first')
  if(!Number.isInteger(threshold)||threshold<0||threshold>255)throw RangeError('threshold')
  if(!Array.isArray(rect)||rect.length!==4||!Array.from(rect).every(Number.isInteger))throw TypeError('integer rectangle')
  const [x,y,w,h]=rect
  if(x<0||y<0||w<1||h<1||x+w>a.width||y+h>a.height)throw RangeError('rectangle outside frame')
  let changed=0,max=0,sx=0,sy=0
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
   let off=4*(j*a.width+i),d=0
   for(let k=off;k<off+4;k++)d=Math.max(d,Math.abs(a.data[k]-b.data[k]))
   max=Math.max(max,d)
   if(d>threshold){changed++;sx+=i+.5;sy+=j+.5}
  }
  return {changed,fraction:changed/(w*h),max,center:changed?[sx/changed,sy/changed]:null}
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={compare}
 else root.RegionDiff={compare}
})(globalThis)
