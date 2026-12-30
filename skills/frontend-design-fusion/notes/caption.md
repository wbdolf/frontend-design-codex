# 运动中的文字

用 `node bin/carry.cjs 目标目录 caption cue`，先加载两份脚本。它把目标、画面经过的位置与已经写下的确认分开。在运动中根据位置决定临近文字，要确认时只读合法目标。它不负责保存，不更改真实位置、速度或加速度。

```js
const text = new OmegaCaption(['合盖', '挑盖'], { margin: 0.05 })
const cue = new OmegaCue([0, 0], frame => {
  const message = text.visit(frame, 1)
  draw(frame.x)
  selection.textContent = message.chosen
  nearby.textContent = message.passing
  if (message.arrived) announce(message.chosen)
})
```

每件独立物体使用一份状态。合法位置是等间距的 0、1、2 等序号。在两个相邻位置中途，超过 0.55 再进入上方选项，回到 0.45 以下才退回下方。初始位置可通过 start 设置。跨过一格以上就取离当前坐标最近的选项。超出边界的位置会夹住，非法目标、空标签和与目的地不符的静止状态报告错误。历史已保存的结果要从保存对象读取，不能改用路过的文字。

测试用 `node --test checks/caption.cjs`。

确切的交界、题目指定时刻或有法律效力的提示不应用滞后，直接依据规则、事件与真实确认。几何对象仅作为顺序以外的信息时，应按业务映射决定文字。一次跨越多个场景时不要宣布未到达的中间结果。连续物理形状仍要在真实渲染中单独检查。
