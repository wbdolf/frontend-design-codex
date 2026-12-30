# 改选后，题字还在

一张卡片换了纸张，刚输入的题字要跟过去。用户按下确认之前，上一张已确认的卡片仍能单独取回和下载。这类单页小工具可以直接复制 [ledger.js](../kit/ledger.js)，放在页面脚本前加载。无需框架或 session。已有可靠的状态管理时沿用原实现。多个独立文档各有自己的文字时，见 [工作区](beta.md#workspace)。

## 接到已有控件

下面用纸张选择框 `paper`、文本框 `copy`、确认按钮 `save`、确认稿展示区 `proof` 和带 `role="status"` 的反馈区 `note`。沿用页面里的元素变量，按钮设为 `type="button"`。不重建输入框，保留输入法和光标。

```js
const book = OmegaLedger.create('label-v1', {id:'A', text:''}, {
  valid: d => ['A','B'].includes(d.id)
})
function show(s = book.get()) {
  paper.value = s.draft.id
  if (copy.value !== s.draft.text) copy.value = s.draft.text
  const v = s.confirmed
  proof.textContent = v ? `确认稿 ${s.revision} · ${v.id}　${v.text}` : '暂无确认稿'
  copy.setAttribute('aria-invalid', String(s.field === 'text'))
  const errors = {blank:'请填写题字', invalid:'请检查所选纸张', conflict:'另一页已修改，请先复制输入再重开',
    corrupt:'本地记录损坏，已保留原件', read:'无法读取，请先复制输入', write:'写入失败，请保留输入再重试'}
  note.textContent = errors[s.error] || (s.error ? '操作未完成' :
    s.dirty ? '草稿已暂存，尚未确认' : v ? '已确认' : '等待题字')
}
copy.oninput = () => show(book.edit({text:copy.value}, 'typing'))
copy.onblur = book.endGroup
paper.onchange = () => show(book.edit({id:paper.value}))
save.onclick = () => {
  const shot = book.confirm()
  show()
  if (!shot && book.get().field === 'text') copy.focus()
}
show()
```

撤销、重做和取回上次确认稿分别接 `show(book.undo())`、`show(book.redo())`、`show(book.restore())`。它们只改草稿，取回也能撤销。按钮可用性由 `canUndo`、`canRedo`、`confirmed && dirty` 决定。相同组名的连续输入合并成一步，失焦、换组或确认时结束。未分组的修改各算一步，默认保留 24 步，`limit:0` 关闭历史。

## 用哪一稿交接

- **确认并生成** 用这次 `book.confirm()` 返回的冻结快照 `{revision,value}`。返回 `null` 时停止，展示错误。重复确认相同内容沿用版本号。
- **下载确认稿** 单独标出版本。按下时取一次 `const shot = book.snapshot()`，若为空就禁用。文字、纸张、文件名都从这份快照取，不能再读输入框。若入口承诺下载当前草稿，有未确认更改时应禁用。异步返回要覆盖屏幕时，先查 `book.isCurrent(shot)`。它只核对本实例当前确认稿。只输出接手者所需字段，勿导出整个存储记录。
- **暂存失败** `saved` 表示上次本地读写是否成功，新建时为 `null`。`storageError` 独立保留读写错误，必要时与字段错误一起显示。写入失败不会替换内存中的确认稿。`book.retrySave()` 只重试暂存，确认失败需要重新确认。遇到 `conflict` 先另存输入再重开，`corrupt` 保留损坏原件并停止写入。

初值定义所有字段，仅支持一层字符串、布尔值和有限数字。`valid` 是对初值、草稿、历史、确认稿都适用的同步纯函数，须返回 true。允许草稿留空，确认时另验 `required` 指定的字符串字段，默认 `['text']`，拒绝纯空格、控制符和默认不可见字符。自定义字段名时同步改这个数组。改选只传变化字段，切勿重新填入默认文字。使用稳定 ID 和项目专用键，字段不兼容时换键另存。

按当前页面路径和键隔离，使用同步 localStorage，或注入同接口的 `storage`。每次修改前检查旧记录，写后回读。多标签之间没有事务锁，持续并发、跨设备、敏感资料与大文件另选存储。直接打开本地文件时，存储权限和重开行为需在目标浏览器实测。

在技能目录运行 `node --test checks/ledger.cjs`。交付前另在实际页面用 A 稿确认、改选 B、清空报错、刷新撤销、写入失败、修复后确认，再写一个只出现在草稿中的词。打开两次下载的实物，确认前一次仍是 A，后一次是 B，二者都没有那段新词。见 [恢复与交接](recovery.md)。

## 按需处理三个例外

- **短表单的原落点。** 尽量直接让报错读出区在操作行之后，同步设置关联描述、角色和输入状态。移到按钮上方可能把本来能点到的保存推走。旧页面可在绑定交互之前调用 [OmegaAfter.place](../kit/after.js)，传入提示元素和主按钮，返回还原函数。限同一局部容器内，复核实际视觉次序、阅读顺序、焦点和手指落点。手机重试时实际测两次相同坐标。
- **双窗口已有分歧。** 保留输入，状态中 storageError 为 conflict 时调用 book.review()。检查 ok，按 diff 里的 base、mine、theirs 纯文字预览。source 为 choose 才须逐字段选择。以字段名映射到 mine 或 theirs 调用返回值的 apply。成功后用返回的 book 接管，再检查原确认稿和合入的草稿。冲突期间另一页再改、删除或写入失败时不替换旧实例。只适用先后修改的本机小表单，无事务保证，例见[字段合并测试](../checks/review.cjs)。
- **需要带走尚未确认的文字。** [OmegaRescue](../kit/rescue.js) 的 create(form, model, {valid}) 接受独立用途名、平面示例和同步校验。dump(book.get().draft) 成功时可将 text 另存 UTF-8 JSON，提示含私人文字。不要混同确认件。先检查文件大小，inspect(text) 返回 ok 和 value 才能用纯文本预览，用户取用后按普通编辑处理，允许撤回。不要执行来件、自动写入或自行确认。另见[格式测试](../checks/rescue.cjs)。
