# 版本顺序与草稿变化分开检查

在版本、历史或异步输出可能混淆时，用 [snapshot.cjs](snapshot.cjs) 核对一条记录。先从真实提交操作记下该对象的内容、版本和当前最新版本，再读取回看界面。分别记录回看前与返回后的草稿。不能从同一条页面标签同时生成预期和实得。

```js
const {snapshot} = require('./snapshot.cjs')
const r = snapshot({
  version:2, latest:2, shownVersion:2,
  saved:{owner:'p', gain:8, note:'一段'}, shown:{owner:'p', gain:8, note:'一段'},
  draft:{owner:'p', gain:8, note:'二段'}, restored:{owner:'p', gain:8, note:'二段'},
  claims:{latest:[true,false], matchesDraft:[false]}
})
// data 为空。copy 指出同一版本同时被说成最新与较早。草稿不同的提示正确。
```

- 用相同键名、类型与单位的扁平对象，包含 owner 和所有需要核对的业务字段。值用字符串、布尔、有限数或业务空值 null。未观察到不要补默认值。版本 ID 必须在同一对象内唯一，不依赖时间排序。
- 每份结果只采它自己的可见状态词。排除正文、用户输入、按钮目的地和另一栏。按产品语义映射为布尔数组，保留重复与相反提示。最新为 true，明确有更新版本为 false。仅说输入已改只影响 matchesDraft。歧义留原文，填空数组标待查。
- data 是显示版本、内容或恢复差异，copy 是提示冲突或与预期不符，missing 为缺证。缺证时 ok 为 false，不能直接判产品错误。该工具不读页面、不推断自然语言、不证明存储正确。四种组合与恢复路径见[编辑台](../professional/desk.md)。
