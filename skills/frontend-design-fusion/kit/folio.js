/* Small print delivery adapter. Each page is a raster proof, not editable or searchable text.
   Supply a separate selectable/editable alternate. Images need readable pixels, e.g. same-origin,
   approved CORS, data URLs or local File inputs. No remote fonts or document service required. */
;(function(api){
  if(typeof module==='object'&&module.exports)module.exports=api
  else (globalThis.Fusion ||= {}).folio=api
})((()=>{
  'use strict'
  function ok(v,s){if(!v)throw Error(s)}
  const regular=n=>String(Number(n.toFixed(4)))
  const literal=t=>{
    let r='FEFF'
    for(let i=0;i<t.length;i++)r+=t.charCodeAt(i).toString(16).padStart(4,'0')
    return '<'+r+'>'
  }
  function composer({title='Proof'}={}){
    let pointer=0,items=[],pos=[0],pages=[],done=false
    const put=t=>{
      if(typeof t==='string')t=new TextEncoder().encode(t)
      pointer+=t.byteLength
      items.push(t)
    }
    const obj=(id,line)=>{pos[id]=pointer;put(id+' 0 obj\n'+line+'\nendobj\n')}
    put('%PDF-1.4\n%');put(Uint8Array.of(218,229,246,251,10))
    function jpeg(bytes,width,height,{w=595.2756,h=841.8898}={}){
      ok(!done&&pages.length<150,'Closed or too many pages')
      ok(Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0,'Invalid pixels')
      ok(w>0&&h>0&&w<14400&&h<14400,'Invalid media box')
      ok(bytes instanceof Uint8Array&&bytes[0]===255&&bytes[1]===216&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217,'Expected JPEG bytes')
      const id=4+pages.length*3,W=regular(w),H=regular(h)
      const data='q\n'+W+' 0 0 '+H+' 0 0 cm\n/I Do\nQ\n'
      obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /XObject << /I '+(id+2)+' 0 R >> >> /Contents '+(id+1)+' 0 R >>')
      obj(id+1,'<< /Length '+data.length+' >>\nstream\n'+data+'endstream')
      pos[id+2]=pointer
      put((id+2)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n')
      put(bytes.slice())
      put('\nendstream\nendobj\n')
      pages.push(id+' 0 R')
    }
    function finish(){
      ok(!done&&pages.length,'A finished document needs pages')
      done=true
      obj(1,'<< /Type /Catalog /Pages 2 0 R >>')
      obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.join(' ')+'] >>')
      obj(3,'<< /Title '+literal(String(title).slice(0,256))+' >>')
      const stop=pointer
      put('xref\n0 '+pos.length+'\n0000000000 65535 f \n')
      for(let i=1;i<pos.length;i++)put(String(pos[i]).padStart(10,'0')+' 00000 n \n')
      put('trailer\n<< /Size '+pos.length+' /Root 1 0 R /Info 3 0 R >>\nstartxref\n'+stop+'\n%%EOF\n')
      const pdf=new Blob(items,{type:'application/pdf'})
      items=[]
      return pdf
    }
    return {jpeg,finish}
  }
  async function print(sheets,{title,scale=2.5,quality=.94,paint,signal,onPage}={}){
    const pdf=composer({title})
    ok(Array.isArray(sheets)&&sheets.length>0&&sheets.length<=150,'Use 1–150 sheets')
    ok(typeof paint==='function'&&scale>0&&quality>0&&quality<=1,'Missing painter or invalid quality')
    const c=document.createElement('canvas')
    function check(){if(signal?.aborted)throw new DOMException('Cancelled','AbortError')}
    try{
      for(let i=0;i<sheets.length;i++){
        check()
        const item=sheets[i],{w=595.2756,h=841.8898}=item
        ok(w>0&&h>0&&w*scale>=1&&h*scale>=1&&w*scale<=8192&&h*scale<=8192&&w*h*scale*scale<=12200000,'Page too large or invalid scale')
        c.width=Math.round(w*scale);c.height=Math.round(h*scale)
        const ctx=c.getContext('2d',{alpha:false})
        ctx.scale(c.width/w,c.height/h);ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h)
        ctx.imageSmoothingQuality='high'
        await paint(ctx,item,{w,h,i,count:sheets.length})
        check()
        const packed=await new Promise((res,rej)=>c.toBlob(v=>v&&v.type==='image/jpeg'?res(v):rej(Error('JPEG output unavailable')),'image/jpeg',quality))
        pdf.jpeg(new Uint8Array(await packed.arrayBuffer()),c.width,c.height,{w,h})
        if(onPage)onPage(i+1,sheets.length)
      }
      check();return pdf.finish()
    }finally{c.width=c.height=1}
  }
  function cover(ctx,img,x,y,w,h,focus=[.5,.5]){
    const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height
    const s=Math.max(w/iw,h/ih)
    ctx.drawImage(img,(iw-w/s)*focus[0],(ih-h/s)*focus[1],w/s,h/s,x,y,w,h)
  }
  // Balance a real short heading without condensing glyphs. All measurements come from
  // the host font. Signal impossible fits so the author can move text or change the page.
  function heading(value,width,measure,{size=28,min=14,two=size,locale='zh'}={}){
    ok([width,size,min,two].every(x=>Number.isFinite(x)&&x>0)&&size>=min&&size-min<=128&&typeof measure==='function','Provide bounded type sizes and a measure(text, size) callback')
    const text=String(value).trim().replace(/\s+/gu,' ')
    ok(text.length<=256,'Use a short heading')
    const chars=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter(locale,{granularity:'grapheme'}).segment(text),p=>p.segment):Array.from(text)
    const at=(s,n)=>{let k=measure(s,n);ok(Number.isFinite(k)&&k>=0,'Invalid width');return k}
    const metric=at(text,size)
    for(let n=size;n>=min;n=Math.max(min,n-.5)){
      if(at(text,n)<=width)return {size:n,lines:[text],fits:true}
      if(n<=two){
        let best=null,score=Infinity
        for(let i=1;i<chars.length;i++){
          const l=chars.slice(0,i).join('').trimEnd(),r=chars.slice(i).join('').trimStart()
          if(!l||!r||/^[，。？！、）》】；：…,.?!;:)\]]/u.test(r)||/[（《【(\[]$/u.test(l))continue
          const a=at(l,n),b=at(r,n)
          if(Math.max(a,b)>width)continue
          const word=/[0-9A-Za-z]/.test(chars[i-1])&&/[0-9A-Za-z]/.test(chars[i])
          const penalty=Math.abs(a-b)+(word?width:0)+(/^[·•—/]/u.test(r)||/[·•—/]$/u.test(l)?width*.3:0)
          if(penalty<score){score=penalty;best=[l,r]}
        }
        if(best)return {size:n,lines:best,fits:true}
      }
      if(n===min)break
    }
    return {size,lines:[text],fits:false,required:metric}
  }
  return Object.freeze({composer,print,cover,heading})
})())
