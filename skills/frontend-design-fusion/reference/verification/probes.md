# 让验证脚本能发现假通过

这里的 activate 检查操作当时的坐标。若要在布局变化前先定落点，保留坐标到变化中再操作，用 [pin 和 press](../../notes/tour.md#连续输入)。要看中间哪一帧开始出错，使用同页 watch 或项目已有的录制手段。

在项目自己的 Playwright 测试中 require 本目录 probes.cjs。只对已授权、无外部副作用的本地测试数据使用。模块不启动浏览器、不创建数据。传主文档中唯一的 CSS 选择器。先由用户路径到达目标状态，再测按钮，不能让定位器滚到目标来替代用户。

```js
const {inspectTarget,activate,gaps}=require('./probes.cjs')
const close='dialog[open] header [data-dismiss]'
console.log(await inspectTarget(page,close))
await activate(page,close,'touch',async p=>{
  await p.locator('dialog').waitFor({state:'hidden',timeout:2000})
  return p.evaluate(()=>document.activeElement.id==='source' &&
    document.querySelector('#draft').value==='岸-17')
})
console.log(gaps([16.7,16.6,33.4],25))
```

用 hasTouch 上下文测 touch。五个采样点含中心及四个内侧点。可点击子节点算命中，挡层、离屏、禁用或缺失会使检查失败。回调必须验证**发生改变**及恢复结果并返回 true。负例可加挡层、移除监听或故意返回旧对象，要求相应检查失败。坐标检测不覆盖 iframe、影子树、系统键盘和读屏语义。特殊形状单独定义采样点。移动目标另留点击前后帧与真实事件目标。

gaps 传单次实测的正间隔毫秒数组，不能传时间戳。按最近秩统计，预算来自目标设备和业务，25 ms 仅为示例。跨轮保留原顺序、每轮最差点和原始数组，缺帧、重复时间戳先报告原因。禁止用均值冲抵长停。
