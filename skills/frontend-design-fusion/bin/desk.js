{
  const desk=document.getElementById('frames'),guide=document.getElementById('guide')
  if(guide)guide.onchange=()=>desk.classList.toggle('clean',!guide.checked)
  const el=(p,tag,line)=>{const a=document.createElement(tag);p.append(a);if(line!=null)a.textContent=line;return a}
  const percent=n=>(n*100).toFixed(4)+'%'
  const edits=[],resets=[]
  if(guide){
    document.getElementById('reset').onclick=()=>resets.forEach(fn=>fn())
    document.getElementById('save').onclick=()=>{
      const blob=new Blob([JSON.stringify({format:'fusion-crops',rev:1,frames:edits},null,2)],{type:'application/json'})
      const url=URL.createObjectURL(blob),a=el(document.body,'a')
      a.download='crops.json';a.href=url;a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
    }
  }
  for(const item of items){
    const article=el(desk,'article');el(article,'h2',item.title+' · '+item.width+'×'+item.height)
    const cols=el(article,'div');cols.className='cols'
    for(const view of item.views){
      const fig=el(cols,'figure'),s=el(fig,'div'),im=el(s,'img')
      fig.style.width=Math.min(530,378*view.w/view.h)+'px'
      s.className='screen';s.style.aspectRatio=view.w+'/'+view.h
      im.src=item.thumb;im.alt=item.title
      for(const [x,y,w,h] of view.text)Object.assign(el(s,'b').style,{left:percent(x),top:percent(y),width:percent(w),height:percent(h)})
      const points=Object.entries(item.pins).map(([name,[x,y]])=>({name,x,y,el:el(s,'i')}))
      let outline
      if(item.hull.length){
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
        s.append(svg);svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true')
        outline=document.createElementNS(svg.namespaceURI,'polygon')
        svg.append(outline);outline.setAttribute('fill','none');outline.setAttribute('vector-effect','non-scaling-stroke');outline.setAttribute('stroke-width','1.6')
      }
      el(fig,'figcaption',view.title)
      const range=el(fig,'input'),result=el(fig,'output'),warning=el(fig,'strong')
      const [,,sw,sh]=view.view
      const direction=sw<.999999?0:1
      Object.assign(range,{type:'range',min:'0',max:'100',step:'.0001',value:String(view.position[direction]),disabled:sw*sh>.999999})
      range.setAttribute('aria-label',item.title+' '+view.title+' 取景')
      const edit={source:item.source,size:[view.w,view.h],title:view.title}
      edits.push(edit)
      const paint=()=>{
        const [px,py]=direction===0?[range.value/100,.5]:[.5,range.value/100]
        im.style.objectPosition=percent(px)+' '+percent(py)
        result.textContent=im.style.objectPosition
        const status=Fusion.matter.assess(item,view,[px,py])
        const {cut,covers,outside,hit,clipped}=status
        Object.assign(edit,{position:[px,py],css:'object-position: '+im.style.objectPosition,...status})
        if(outline){
          outline.setAttribute('points',item.hull.map(([x,y])=>((x-(1-sw)*px)/sw*100).toFixed(3)+','+((y-(1-sh)*py)/sh*100).toFixed(3)).join(' '))
          outline.setAttribute('stroke',cut||covers.length?'#ff7660':'#c4ffd5')
        }
        warning.textContent=[cut?'主体出画':'',covers.length?'文字区压住轮廓':'',outside.length?'出画 '+outside.join('、'):'',hit.length?'文字覆盖 '+hit.join('、'):'',clipped.length?'保留区不完整 '+clipped.join('、'):''].filter(Boolean).join(' · ')
        for(const p of points)Object.assign(p.el.style,{left:percent((p.x-(1-sw)*px)/sw),top:percent((p.y-(1-sh)*py)/sh)})
      }
      resets.push(()=>{range.value=String(view.position[direction]);paint()})
      range.onkeydown=e=>{
        if(!['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(e.key))return
        e.preventDefault();range.valueAsNumber+=(e.shiftKey?5:1)*(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1);paint()
      }
      range.oninput=paint
      paint()
    }
  }
}
