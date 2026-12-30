# 走查内的制作工具

在 [tour.cjs 的本地旅程](tour.md) 中使用传入的 press。它只在测试环境运行，无需随产品交付。下面的 selector 与业务断言须按真实项目更换。

~~~js
async function run({page, press, record, assert, snap, device}) {
  const p = await press.anchor('#next','data-action-id')
  const print = await press.variant('.ornament{visibility:hidden}',async phase=>{
    await snap('edit-'+phase,phase)
    return {text:await press.proof('h1'),point:await p.inspect()}
  })
  record('edition',print)
  await page.locator('#change').click()
  record('during',await p.inspect())
  if(device.touch) await page.touchscreen.tap(p.x,p.y)
  else await page.mouse.click(p.x,p.y)
  assert.equal(await page.locator('#result').getAttribute('data-item'),'expected-id')
}
module.exports={run}
~~~

- proof 传唯一主文档 CSS 选择器。输出声明字族、实际 Chromium 字体及字形数、行片段顶部与溢出量。非 Chromium 或字体数据不可得时 rendered 为 null。片段位置不等于准确行数。输入框、生成内容、画布和跨域子页面需看真实像素。工具等待字体就绪，冷启动另录。
- variant 临时加一段可信本地 CSS，回调三次，最后移除。使用静止、独立可丢弃的页面。不要在回调内提交业务或改变应用状态。页面策略拒绝内联样式时不要绕过，核对 changed 确实改变了画面。替换字族和删除装饰分开比较。
- anchor 选择初始中心可点的普通控件，标识必须同时区分对象和动作。inspect 回看原坐标、位移和身份。几何命中不代表事件已处理，随后用原坐标实际触发并验证结果。只在可逆副本测试。浏览器往返影响时机，高速路径另用 flow 采样。
- press.seams(rows) 或 require('../bin/seams.cjs') 接收按时间排列的 [毫秒,状态,亮点数,主体宽度,...]，只传同尺度实测数值。edges 返回交界前后的相邻记录，peaks 给出各通道最大绝对变化所在位置与时间间隔。没有状态变化时仍查峰值。数据来自作品已有时间轴、同尺度局部帧或可信回放。切勿用一个亮度阈值自动判定好坏，叠化重影可在亮度不变时发生。

自检在包根目录执行 node checks/craft.cjs 和 node bin/tour.cjs checks/press.html checks/press.cjs NEW_DIRECTORY。后者是无商业意义的装订测试件，只验证工具行为。
