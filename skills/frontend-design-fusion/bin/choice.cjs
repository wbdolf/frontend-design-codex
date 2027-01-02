'use strict'
// Fit a dependency to an already chosen visual relationship. Never edit the project here.
function fit(features,available){
 const f=new Set(features)
 const supported=['static','single','paint','coupled','relay','sequence','responsive','vector','repeat','existing','blocked']
 for(const name of f)if(!supported.includes(name))throw Error('Choose from '+supported.join(' '))
 if(!f.size)throw Error('Describe the intended relation first')
 const native=(reason)=>({try:'native',reason,alternative:'保留语义、直达与正常滚动。不可借此删掉既定的内容关系。'})
 if(f.has('blocked'))return native('交付条件限制依赖')
 if(f.has('existing'))return {try:'existing',reason:'先复用已在项目中工作的控制器。把最难的一次交接逆向试读，再决定是否更换。'}
 if(f.has('static'))return native('用户价值来自稳定查阅或状态反馈')
 const complex=['relay','sequence','coupled','repeat'].some(k=>f.has(k))
 if(!complex)return native(f.has('paint')?'程序化绘制有自己的驱动':'只需单一状态映射或局部过渡')
 const rank=f.has('responsive')?['trigger','gsap','motion']:
  f.has('vector')||f.has('repeat')||f.has('coupled')||f.has('relay')?['gsap','motion']:['motion','gsap']
 const choices=rank.filter(x=>available.includes(x))
 if(!choices.length)return native('没有可用的专业构建，仍用同一进度函数按相位定位')
 const key=choices[0]
 return {try:key,reason:key==='trigger'?'多区间重算与媒体条件分支':key==='gsap'?'把跨主体的相对时间、汇合或重复组织为可逆时间线':'用 sequence 的 at / times 协调 DOM 关键帧',
   alternate:choices[1]||'native',stage:'node "$GENESIS/bin/engines.cjs" '+key+(key==='trigger'?'':' story'),
   compare:'在同一构图中试改交接时点。观察两边的相对节奏、反向和直达，若库只剩单值插值再退回原生。'}
}
module.exports={fit}
