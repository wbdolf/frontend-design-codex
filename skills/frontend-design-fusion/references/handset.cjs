// Geometry triage only. Confirm silhouettes, crop and label visibility on renders.
const {compare}=require('./finalists.cjs')
function compareMobile(rows,epsilon=.065){
  if(!(epsilon>0 && epsilon<1)) throw Error('invalid tolerance')
  const flags=compare(rows)
  if(rows.some(r=>r.viewport.width>600)) throw Error('use phone captures')
  const pairs=[]
  for(let i=0;i<rows.length;i++)for(let j=0;j<i;j++){
    const delta=['title','subject','control','result'].map(key=>Math.max(...rows[i].frames.map((f,n)=>{
      const a=f.boxes[key],b=rows[j].frames[n].boxes[key]
      return Math.max(...a.map((v,k)=>Math.abs(v-b[k])))
    })))
    const similar=delta.filter(x=>x<=epsilon).length
    pairs.push({i,j,delta,review:similar>=3 || (delta[1]<=epsilon && delta[2]<=epsilon)})
  }
  return {flags,pairs}
}
module.exports={compareMobile}
