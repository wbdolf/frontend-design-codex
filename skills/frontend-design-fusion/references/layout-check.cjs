// await page.evaluate(require('./layout-check.cjs'), {action:'#submit', option:'.option', subject:'svg .product', heading:'h1'})
module.exports=function checkLayout(selectors){
 const boxes={},warnings=[]
 for(const [k,s] of Object.entries(selectors)){
  const nodes=[...document.querySelectorAll(s)].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible')
  if(nodes.length!==1){warnings.push('verify selector '+k);continue}
  boxes[k]=nodes[0].getBoundingClientRect().toJSON()
 }
 const {action,option,subject,heading}=boxes
 const gap=subject&&heading?heading.top-subject.bottom:null
 if(action&&(action.height<44||option&&action.height<.85*option.height))warnings.push('action height')
 if(gap!==null&&gap>innerHeight*.15)warnings.push('subject heading gap')
 return {width:innerWidth,height:innerHeight,boxes,gap,warnings}
}
