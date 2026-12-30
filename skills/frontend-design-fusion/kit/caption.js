/** Bind labels to the passing state. Leave physics and the saved decision intact. */
;(function(root){
'use strict'
function Caption(values,{start=0,margin=0.05}={}){
 if(!Array.isArray(values)||!values.length||![...values].every(v=>typeof v==='string'&&v.trim().length))
  throw TypeError('One non-blank label per position')
 const words=values.slice(),last=words.length-1
 if(!Number.isFinite(margin)||margin<0||margin>=.5)throw RangeError('Margin must lie in [0, 0.5)')
 function index(i){if(!Number.isInteger(i)||i<0||i>last)throw RangeError('Unknown position');return i}
 let current=index(start)
 function visit({x,target,resting=false},channel=0){
  if(!Number.isInteger(channel)||channel<0)throw RangeError('Invalid channel')
  const pos=x?.[channel],to=index(target?.[channel])
  if(!Number.isFinite(pos))throw RangeError('Expected finite coordinate')
  if(resting&&Math.abs(pos-to)>1e-6)throw RangeError('Rest pose is not the destination')
  const prior=current
  if(resting) current=to
  else if(pos>current+.5+margin||pos<current-.5-margin)
   current=Math.max(0,Math.min(last,Math.round(pos)))
  return Object.freeze({index:current,passing:words[current],chosen:words[to],arrived:resting,changed:prior!==current})
 }
 return Object.freeze({visit,label(i){return words[index(i)]},reset(i){current=index(i);return words[current]}})
}
if(typeof module==='object'&&module.exports)module.exports=Caption
else root.OmegaCaption=Caption
})(globalThis)
