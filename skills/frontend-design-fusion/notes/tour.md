# 在项目里实际使用

旅程参数包含 [press](press.md)，用于字形、删减、业务身份与帧边界复核。

```sh
node "$GENESIS/checks/test.cjs"
node "$GENESIS/bin/tour.cjs" ./public/index.html ./journey.cjs ./observed-run
```

使用项目现有 Node 18+ 和可信本地脚本。入口限本地 HTML 或本机回环开发服务。默认从工作目录寻找 Playwright 或 playwright-core，也可以设置 `FUSION_PW` 指向本地可加载模块入口。默认调用已有 Chrome，`FUSION_CHROME` 选可执行文件，`FUSION_CHANNEL=bundled` 选已安装的 Playwright Chromium，`FUSION_BROWSER=webkit` 或 `firefox` 可选既有引擎。缺少环境时不会自动安装，沿用已有浏览器和人工实操。无权运行的脚本不可加载。这个工具不是安全沙箱。

`tour.cjs` 每个窗口独立浏览器上下文。默认 1440×900、390×844 模拟触摸、320×568 模拟触摸并减弱动态。使用可信测试数据，不对外提交，阻止非目标源的常规 HTTP 请求。确需已授权的服务时用项目原有测试环境。输出目录不会被覆盖。示例 journey.cjs 需用作品真实可访问名称与真实业务断言替换。

```js
module.exports = {
  async run({page,device,act,snap,download,assert,record}) {
    await snap('first','未操作的第一眼')
    await act(page.getByRole('link',{name:'查看原件'}))
    await act(page.getByRole('button',{name:'第二版'}))
    await page.getByText('修订日期',{exact:true}).waitFor()
    const actual = await page.locator('[data-revision]').getAttribute('data-revision')
    assert.equal(actual,'r2')
    await snap('edition','核对原件、修订日期与所选版本')
    const file = await download('[data-export]', 'selected')
    record('diskRevision', JSON.parse(require('node:fs').readFileSync(file,'utf8')).rev)
    await page.reload()
    assert.equal(await page.locator('[data-revision]').getAttribute('data-revision'),'r2')
  }
}
```

自定义 devices 使用 `[{name:'portrait',width:393,height:852,touch:true,quiet:false,dpr:1}]`。可选 prepare 函数收到 context、page 和 device，在导航前注入本地测试条件。act 按模式点击或 tap。snap 保存原窗口，不靠缩放全页掩饰遮挡；默认等字体、可见图片和两次绘制，资源等待上限两秒。中间态可传 `{live:true}`，不代表逐帧连续证据。download 待浏览器报告文件并保存到本轮目录，仍要解析内容、实际重开、检查最坏样本和交接目标。

输出 index.html 与 tour.json。off 为页面宽度溢出，centres 是可视中心命中他物的点，clipping 记录部分溢出隐藏，missing 是取样时可见但未加载的图片。元素滚入粘性栏下方、透明层、折叠控件与正在离场的内容会产生疑点，回到画面及真实下一次输入复核。断言中断、脚本异常、页面错误与默认横向溢出会给非零退出码。测试代码、业务脚本和浏览器限制要分别诊断。这个工具不会替你判断审美、动效质感、真人理解、真实触达或生产可用性。

## 键盘与固定区域

对底栏、弹层、长列表，额外使用 `run` 参数中的 `tabs`。它会按下真实的 Tab 键并继续移动浏览器焦点，会触发实际失焦事件。请只在可安全复演的本地工作副本执行。用 `await tabs({max:36,settle:220,required:true})` 留下每一步的焦点名、屏幕坐标、页面滚动与中心命中。可设置 `back:true` 或传入异步 `stop:(row,i)=>...`。默认只记录，required 在没有记录或命中他物时中断。光标离开页面、嵌套框架、长链接、异形区域、过渡与弹窗都要单独复看。标题和 URL 有私人信息时勿公开日志。

如果页面有固定操作条，先把 scroll-padding 设在实际滚动容器上。仍有键盘焦点被盖住时，`Fusion.takes.keepFocus(document,{band:()=>[navHeight,innerHeight-bottomHeight],include:el=>!el.closest('dialog,header,.fixedBar')})` 可在下一帧按安全带最小滚动，返回卸载函数。这里的类名、高度和排除条件要对应真实界面。局部滚动可改用 `move:(dy,target)=>panel.scrollBy(0,dy)` 与实际视口边界。避免争夺键盘输入、已锁定的滚动或原生弹窗焦点。

## 连续输入

常规 act 会自动等控件稳定，必要时把它移到视野中。它适合走通路径。提前跟进、在浮层挡住时操作、拖动中断等问题，需要记录人原本准备点的地方。只在可丢弃且无真实外部后果的本地副本复演。以下片段放在 run 中，另解构 `flow`。选择器指向项目的实际元素，耗时取自这次操作。

```js
// 先沿真实路径滚到同时能看到两个按钮的位置。不要在下次操作前自动居中。
const next = await flow.pin('[data-open-next]')
const trace = await flow.watch('保存后能继续编辑', {
  targets: {
    next: {selector:'[data-open-next]', fixed:1, retain:true, reachable:true, value:'href'},
    title: 'h1'
  },
  expectInput:true, film:true, tail:360
}, async () => {
  const at = await flow.pin('[data-save]')
  if (device.touch) await page.touchscreen.tap(at.x, at.y)
  else await page.mouse.click(at.x, at.y)
})
await flow.press('进入相邻条目', next, async p => {
  await p.waitForSelector('main[data-id="r3"]', {timeout:1200}).catch(()=>{})
  return (await p.locator('main[data-id="r3"]').count()) === 1
})
```

- **拍中间。** `watch` 在动作前开始，按浏览器绘制机会记录，动作结束后再记 tail 毫秒和两个绘制机会。记录单页内的运动。发生整页导航会使观察中断。让下次操作发生在真正有风险的时刻，勿把 tail 当成固定等待处方。`expectInput` 要求捕捉到按键、按下或点击等输入，纯滚动或自动开场无需设置。每段默认 600 次取样。超过 limit 或缺少中间样本不能视为已验证。
- **观察什么。** targets 用唯一 CSS 选择器。条件出现的对象可设 `required:false`。`fixed` 是相对开始位置允许的中心位移，单位 CSS 像素。滚动中的正文不应设固定。`reachable` 逐次检查当时的中心，`retain:true` 复查最初的中心在全过程是否仍命中。按钮变宽可能只移动中心，原落点仍有效。只有位置必须不变时才断言 fixed。两种情况用实点与去向判定实际影响。`decoded` 只查图片加载完成和有效尺寸，不能证明像素已合成。`value` 可为 text、value 或一个属性名。`apart:[['name','price']]` 用于可见矩形相交。每项判断都应有具体的设计理由。
- **观察对象交接。** 例如 `stacks:{subject:{selector:'.scene-group',exclusive:true,opaque:true}}`。exclusive 要求最多一组可见，opaque 检查不透明度估计。按真实场景分组，同一场景内的有效混合别拆成相互排斥的层。记录的是 DOM 和 CSS，遮罩、混合模式、层叠、透明像素、Canvas 和 WebGL 需复看实帧或读渲染器状态。`flow.check('名称与去向同步', trace.frames.every(agrees))` 可增加本题的业务不变量，传布尔值。还应核对最终交付物。
- **确认落点。** `pin(selector,{u:.5,v:.5})` 记录此刻坐标。`press(label,point,verify)` 不滚动、不重找新坐标、不重试。默认遮挡时拒绝操作。只有可控的无害副本才可给第四参数 `{replayCovered:true}` 重现误触。verify 必须核对真实结果并返回布尔值。点中但去错、去对却由其他控件截走都需查明。整页重载可能丢失事件接收者，日志会标明。不要记录私密内容。
- **读证据。** index.html 可回放和逐帧看，tour.json 存轨迹、输入、实际接收者和断言。film 在可用 Chromium 上额外存最多 150 帧变动画面，静止不重复录制。回放使用首张画面起算的时间，DOM 从观察启动计时。两者独立采样，录制本身有成本。无法录制时列疑点，另用可用的录屏。不要拿取样数推算真实帧率。`ranToEnd` 只表示脚本走到结尾。`path-only` 表示未采集连续证据，`point-only` 仅实点，`observed` 仅代表指定轨迹完成，`blocked` 表示显式判断失败，路径仍可能已经走完。路径中断还要看 complete 和 error。
- 默认旁观器从首次显示、点击、滚动、焦点和窗口变化中，抽查文档前 160 个控件的中心遮挡及同一去向下的多种标识，最多留 60 条疑点。复杂页面可设导出的 `passive:false` 关闭。正常滚出视野、组合图标和非矩形热区都可能被提示。回到实图实点判断。旁观器无法推断用户的本意或认定装饰多余。先找正常路径中未预料的浮层命中，复用同一对象和滚动位置。区分短时覆盖、实际接错、错过反馈后的正常点击。正向结果不能抵消这些疑点。
