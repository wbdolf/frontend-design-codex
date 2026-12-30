# 关键文字、相邻区域与拖动反馈

在项目的 Playwright 测试中引入同目录的 `visibility.cjs`，只用已授权的本地样件。模块读取当前主文档，不滚动、不点击。等字体和数据就绪后，按用户实际路径取样。用唯一的原生 CSS 选择器。

```js
const {visibility, drift} = require('./visibility.cjs')
const spec = {
  text: ['#status', '#read'],
  separate: [['#art', '.status']],
  stable: ['.status', '#adjust']
}
// steps 由测试提供，依次执行按下、逐次移动、反向、松开或取消
async function checkGesture(page, steps) {
  const frames = [await visibility(page, spec)]
  for (const step of steps) {
    await step(page)
    frames.push(await visibility(page, spec))
  }
  const result = drift(frames, 2)
  console.log(JSON.stringify({frames, result}))
  if (!result.ok) throw Error(JSON.stringify(result.issues))
  return frames
}
```

- `text` 指向此刻必须读到的最小文字节点容器，如场号本身。检查文本 Range 的各段矩形、可见样式、视口及祖先 overflow 裁切，容许 0.5 CSS 像素取整。用 `labels[].value` 另断言对象、值和单位。屏下详情先留首屏证据，实际滚动后再测。只对当前阶段要求首屏显示的内容判定 `outside-view`。
- `separate` 只列禁止相交的外框对。`pairs[].gap` 依次为横向与纵向有符号间距，两项均负即重叠。叠加手柄或有留白的画布请按真实可见轮廓另验。
- `stable` 只列同一动作内应固定的区域，排除跟手点、指针和按内容伸缩的文字。`drift` 按首帧比较左、上、宽、高，补偿普通文档和容器滚动，固定层以内单独计算。容差按场景给出，示例的 2 为 CSS 像素。换窗口、吸顶切换或有意重排后另起一组。缺目标、目标不唯一、空文案、无可测框、少于两帧或重复帧时间均不能据以通过。

`ok` 只说明所选检查通过。用[命中助手](probes.md)另测可操作性和结果。结合原图检查遮挡、对比度、字号和语义，复核采样间隙。缺少 checkVisibility 支持或固定层受特殊包含块约束时，转人工复核。复杂变换、遮罩、伪元素、画布内部、跨文档、输入框值和真机环境需另验。用隔离副本故意截短标签或移开反馈栏，确认检查能报出相应位置。
