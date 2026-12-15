# 选择按钮复核

首稿后，在仅供测试、可丢弃的详情页里运行。适用于本组互斥的原生 button[aria-pressed]，传入 Playwright 页面或范围定位器以及按 DOM 顺序排列的可见标签。切换会触发事件，不得在真实下单或即时保存环境运行。对异步更新的组件，按项目的渲染事件另加等待。

```js
const audit = require('./check-choice-names.cjs')
const rows = await audit(page, expectedLabels, { isolated: true })
if (!rows.every(row => row.pass)) throw Error(JSON.stringify(rows.filter(row => !row.pass)))
```

分别读取初始状态、切换状态和恢复状态。visible 对照可见文字，accessible 对照浏览器按角色匹配的名称，selected 对照按下状态。名称随装饰变化时，优先用空内容伪元素或 aria-hidden 图形，并验证可见标签与可访问名称一致。不要为了通过测试直接移除选中标记。此工具只检查互斥按钮，不能代替键盘、读屏和实际业务验证。
