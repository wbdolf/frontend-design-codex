# 留住原稿，在同一步上比较

小修直接复现。只有创作方向、操作取舍或交付方式存在实质分歧时，才值得独立探索。独立选稿可能发现主创漏看的问题，也可能损失原作长处。票数能说明分歧，不能代表用户收益。主创保留选稿权，用户明确选择优先。

## 独立探索

先保存能跑通的原稿。共用任务、材料、约束和试验条件，分开最想解决的问题。给每个方向独立的源材料和工作副本，首轮不展示其他稿、偏好、通用构图或“必须不同”的指令。若结果自然相似，比较动作或产物的实际差别。没有实质差别就停。

从技能目录运行 `node bin/ensemble.cjs brief handoff < plan.json`。只把输出与对应材料给这一席。下面是示意输入。

```json
{
  "task":"调好一盏灯，交给同伴按同一参数复原。",
  "common":["同一灯具模型、可调范围与原始参数","390×844 和 1147×745，各测一次短备注与长备注"],
  "goals":[
    {"id":"handoff","aim":"让收件人在离线时也能辨认并复原","test":"只给交付物，换人重开并核对三个参数"},
    {"id":"control","aim":"调节时仍能比较投影与开合","test":"单手快速反向拖动，再撤销一次，检查投影和参数"}
  ]
}
```

工具只从标准输入读 JSON，向标准输出写建议，不调用代理、读取候选文件或改稿。实际分工需要已有授权。独自工作时可以隔离不同轮次的材料，但同一作者的几次判断不计作多席。若没有独立观察，传空数组并标明未验证。

## 选稿与最小改动

给原稿和探索稿换中性编号，隐藏作者。让每席先独立走同样的路径，交替起看顺序，保留双端入口、最弱状态与实际文件。先封存各席偏好、放弃理由和原始记录，再将报告中**同一稿、同一步、同一种用户障碍**归为同一编号。不同失败路径或仅有“视觉不喜欢”不能合并。每席独立复现要有各自的证据定位。另留一席不参与修改或预看修改建议，供事后复验。

运行 `node bin/ensemble.cjs review < observations.json`。下例为虚构的流程演示。

```json
{
  "drafts":["A","B"],
  "original":"A",
  "lead":{"pick":"A","reason":"A 的灯罩边界在低亮度下仍可识别，先解决导出归属。"},
  "issues":[{"id":"old","draft":"A","step":"快速切换后导出","barrier":"文件显示前一版开合值","retest":"连续切换三次，重开文件核对最后值，再撤销重试"}],
  "seats":[
    {"id":"p","independent":true,"pick":"B","reason":"参数易读","reports":[{"id":"old","result":"observed","evidence":"p 手机回放 00:12，0.6 导出为 0.2"}]},
    {"id":"q","independent":true,"pick":"B","reason":"导出入口更近","reports":[{"id":"old","result":"observed","evidence":"q 桌面文件 03，0.8 导出为 0.4"}]},
    {"id":"r","independent":true,"pick":"A","reason":"低亮度轮廓清晰","reports":[{"id":"old","result":"untested","evidence":"只完成低亮度辨识"}]}
  ]
}
```

- `pick:null` 表示弃权。全席过半才记为多数。逐席剔除后仍是同一多数，才标 `stableMajority`。例中 B 领先，但去掉 p 就会平票。主创选择 A 会保留。省略 lead 默认保留原稿。
- `inspect` 要求补证。至少两席独立观察到同一障碍且证据文本不同，才标 `test-copy`。若有席按相同条件复测未复现，填 `clear`，得到 `reconcile`，先核对环境与时序。未测填 `untested`。非主创所选稿的问题记作 `archive`。工具只核对声明、编号和精确文本，无法验证独立性、证据真伪或语义是否重复。
- `losesConfirmationWithout` 列出抽掉哪一席就不再有两份佐证。若结论依赖个别席位，重放原始记录。只在副本修这一步，保留其它表达。把原稿、主创稿和修订稿交给预留的一席盲测，记录原障碍、相邻操作及原稿长处有无变化。没有改善或产生新退步时退回。不能据此声称首稿能力或真人偏好得到提升。

## 在产品里也留住原稿

已有状态容器优先沿用。轻量本地编辑器可以单独加载 `kit/session.js`，不需要其他脚本。更适合选项、备注与小型参数。预览试穿、变体映射和异步请求竞争见[产品与输出](edition.md)。

```js
const s = OmegaSession.create('lamp/1', {open:.6,light:.8,yaw:0,note:''}, {
  valid: v => [v.open,v.light].every(n=>n>=0&&n<=1) && v.note.length<=4000
})
function paint(){
  render(s.get(), s.canUndo(), s.canRedo())
  const status = s.status()
  if (status.saved === false) showSaveWarning(status.error)
}
range.addEventListener('input', () => {
  s.update({open:range.valueAsNumber}, {group:'open'})
  paint()
})
for (const event of ['change','pointercancel','blur']) {
  range.addEventListener(event, () => s.endGroup())
}
undo.onclick=()=>{s.undo(); paint()}
redo.onclick=()=>{s.redo(); paint()}
paint()
async function exportCurrent(){
  const shot=s.snapshot()
  const file=await buildFile(shot.value)
  if (!s.applyIfCurrent(shot, () => offerDownload(file))) showOutdated()
}
```

`get()` 返回冻结的纯数据。`update` 浅合并顶层字段，嵌套对象整项替换。字段与默认值同名同类型，默认 null 的字段允许任意 JSON 值。用纯函数 valid 校验嵌套格式及业务边界。每次变更保存当前值与历史，默认撤销上限 40，设 `limit:0` 关闭历史。一次按住或拖动共用 group，结束时关闭；键盘逐步调节可独立撤销。输入法合成期间保护原控件、光标与焦点，合成结束后再入栈。长文不要每个字复制完整历史。

快照只属于当前会话。任何实际编辑、撤销或重做均使旧快照失效，包括撤回到相同值。完成全部异步步骤后再同步提交。多个请求若基于同一版本仍要用 `Fusion.edition.latest()` 区分先后。将已交付版本与正在编辑的草稿分开呈现，切换后给旧结果标明来源，重开文件再验一次。

本地存储按同源、路径和 key 区分，查询串与哈希不参与。多项目、用户或格式升级须自行分配不同 key。历史会保留删掉的内容，敏感数据请关闭持久化或采用已有业务方案。`storage:null` 只保留内存。首次无存档时 saved 为 null，恢复成功时 restored 为 true。存储受阻、格式错误或检测到其他编辑器的改动时 saved 为 false，保留内存并提示另存。临时写入失败可 `retrySave()`。读取失败时先导出当前副本再恢复原存档。写前比较不能保证多标签原子互斥，file 协议下的持久化也需针对目标浏览器验证。

回归命令为 `node --test checks/ensemble.cjs`。模拟存储和脚本环境无法代替真机拖动、浏览器刷新和实际收件人的复验。
