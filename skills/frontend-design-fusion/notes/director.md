# 同一对象，从改向到落定

适用于一个有界连续量控制的预览，例如沿轨道移动镜头、展开自制纸模型。先把任意进度的画面做对，包括遮挡、接触和影子。输出、返回与静止都用同一个绘制函数。涉及碰撞、绕角、异步换件时先解决路径或[所有权](lifetime.md)。实测读数、输入值和业务提交须同步更新。

按顺序复制并加载两份本地脚本。项目已有动画时钟时只用 create。用 mount 时让它独占此通道，勿再叠 CSS 过渡。

~~~sh
node "$GENESIS/bin/carry.cjs" ./motion-src dynamics director
~~~

~~~js
// surface 是固定尺寸的独立拖动区。按钮与状态文字在区外，始终保留节点。
const d = OmegaDirector.create(0)
const view = OmegaDirector.mount(d, surface, s => {
  drawObject(s.x) // 主体与投影共用这一刻
  progress.value = s.x
  destination.textContent = s.held ? '调整中' : s.target === 1 ? '展开' : '合起'
}, { snap: s => Math.round(s.x) })
openButton.onclick = () => view.aim(1)
closeButton.onclick = () => view.aim(0)
function pause() { d.pause(); view.refresh() }
function resume() { d.resume(); view.refresh() }
function skip() { d.settle(); view.refresh() }
// 页面卸载调用 view.close() 并解绑自己的按钮。
~~~

- **操作与画面分开。** 按钮使用有名称的原生 button，保留焦点和位置，长文案另留空间。进度条标明“当前展开程度”，不要让读屏器逐帧播报。选定目标与已看到的进度分别读 target、x。连续精调还需提供原生范围输入或等价键盘操作。
- **手势。** 横向拖动区用 touch-action: pan-y pinch-zoom。默认按起点加水平位移除以按下时的宽度，单位区间为 0 到 1。其他范围或方向传 value: (event,start) => start.x + 90 * (event.clientX - start.left) / start.width。snap 默认保留松手位置。按住暂停自动推进，拖动直接接手并清除速度。取消、丢失捕获或失焦回原目标，显式 aim 抢先时旧松手无效。按下再原地松手也会按 snap 处理。
- **时钟。** mount 在隐藏时取消拖动、停帧，返回首帧耗时为零。减少动态偏好直接到目标，拖动仍跟手。手动 pause 冻结自动推进，保留显式直达。外部改动 d 后调用 view.refresh()。close 清理挂载监听和帧请求。

## 自有时钟

create(initial, {min:0,max:1,omega:16,epsilon:1e-5}) 返回标量控制器。每次调用都返回独立快照，含 x、v、a、target、held、paused、reduced、resting。普通 aim(to) 保留位置、速度、加速度，短暂继续原方向是惯性。advance(dt) 用秒，首次及恢复首帧传零。接近目标后按位置容差及相应速度、加速度阈值归零，最终坐标精确等于目标。settle() 立即到目标并结束手势。reduce(true) 在手势外直接落定，reduce(false) 恢复常规响应。

hold(id)、drag(id,value)、release(id,to)、cancel(id) 使用整数指针编号。release 省略 to 则停在当前值。业务恢复请保存对象身份与有效目标，再由 create 重建静态画面。不要把拖动中的临时值当作已保存内容。

## 取证

运行 node checks/director.cjs 复核数值与模拟事件。在真实页面原速连按、半途拖回、切后台再回来，比较自然停住、直达、减动态和重新打开的同一目标。拍下原触点、焦点与前后帧，核查长文案和缩放下仍能按中。数值相等不能保证画面相等，模拟事件也不能代替触屏实测。

## Ω5 的可选短程模式

`OmegaDirector.responsive(0,{min:0,max:1,spanPx:240})` 提供与 create 相同的控制接口。spanPx 是一次全行程可见位移，以 CSS 像素计。默认 21.1，避免覆写已有 create 默认 16。短于 180px 的目标差额平滑增加时钟速率，间隔小于 260ms 的连发额外加速。时间变换用正值临界阻尼轨迹，按链式法则换算报告的速度与加速度。中途 aim 不清空速度、加速度和时钟斜率。主动拖动、强制落定和减动态为有意的直接接管。参数是实验起点，禁止宣称适合一切产品。

用实际内容比较相同时间的两个位置、停顿后首帧及连续折返。若短促指令仍不易识别，可使用 kit/settle.js 的快速反馈。不要为了插值修改业务归属。运行 node checks/responsive.cjs 检查输入、持有者、七档步长和连续性。数值检查不能证明观众看得清。
