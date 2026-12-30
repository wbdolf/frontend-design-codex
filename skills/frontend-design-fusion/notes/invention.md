# 同题复作，找出真正改变判断的一步

已有成熟路径可直接沿用。需要检查创作是否重复时，先封存原稿和实际结果。每次独立起稿只给同一份原始材料、目标、约束与一个问题。不要传递上一稿的预览、实现、比喻和评语。若作者已经见过前稿，注明受过提示。以下三行任选一行单独运行，不要求做满三稿，也不因问题不同就认定作品不同。

```sh
node bin/invent.cjs --lens relation
node bin/invent.cjs --lens time
node bin/invent.cjs --lens material
```

- **关系**　只交换关联，观察同样的对象是否足以让人改变判断。
- **时间**　只改变次序或撤回时机，找出用户仍须保留的依据。
- **材料**　用占位物替掉原件再恢复，找出因此无法完成的一步。

先说出一个能被推翻的预期，再做能表现该差异的最小片段。若预期不成立就放弃这条线索，允许回到原稿。无需为了时间增加动画，或为了材料增加纹理。保留原来就好用的惯例。试印手法见[从一次看错发明表达](atelier.md)。

## 去掉题材再比

封稿后，同一位记录者按匿名编号回放。每批固定任务、输入、视口、缩放与决策时刻。桌面、手机及不同阶段分批比较。先看真实操作和重新打开的成果，再遮掉题材名、皮肤与品牌，将可见区域描成同尺度灰框。保留下列观察，示例仅为演示数据。

```json
[
  {"id":"A","actions":["compare","choose"],"results":["selection"],"frame":{"focus":[0,0,60,70],"control":[10,80,30,10]},"evidence":"A/回放 00:12、重开记录"},
  {"id":"B","actions":["compare","choose"],"results":["selection"],"frame":{"focus":[40,0,60,70],"control":[10,80,30,10]},"evidence":"B/回放 00:12、重开记录"}
]
```

将数组作为标准输入交给 [invent.cjs](../bin/invent.cjs)，例如 `node bin/invent.cjs < observations.json`。示例得到 `layout-only` 和 `focus.x`。复验脚本用 `node checks/invent.cjs`。工具只比较人工记录，不读取证据文件。

- `actions` 按顺序记影响判断或状态的动作。点击、拖动、翻页若仅为到达同一选择，都记 choose。忽略纯装饰、过场和无意义的确认。相邻同类合并。可选 read inspect search filter sort compare choose connect arrange edit measure simulate verify create annotate commit retrieve share。
- `results` 记用户最终能理解、决定、保留或继续处理什么。集合去重，忽略顺序。可选 understanding judgment selection order mapping measurement prediction revision artifact record transaction。换一种文件后缀不增加成果。每稿至少一个动作和一项成果。超出词表时手工并排复核，避免硬套。
- `frame` 记录决策依据的可见主区 focus，可选辅助依据 support 与下一步控件 control。用各区可见外接框的左、上、宽、高，占视口百分比 0–100。角色出现或消失、中心沿任一轴相差至少 15 个百分点、宽或高相差至少 20 个百分点均列入 changes。阈值只为定位复看处，临界值看原图。框看不出遮挡、字形、光影和视觉动线。
- `id` 唯一，`evidence` 写可复查的回放时间、截图及成果位置。无法走通就先记录断点，不能拿想象的成果补齐。没有真实证据时保留未验证状态。

## 按每一对的反例取舍

先看 changes 是否为空，再看 kind。三稿里两稿重复也要单独检查。无须把每一对拉开到阈值之外。

| kind | 回放时怎样推翻初判 |
| --- | --- |
| repeat-risk | 动作、成果和粗构图接近。换第二份边界材料，看谁能让人发现原先看漏的区别。若能指出证据，保留同构的好设计。 |
| layout-only | 把两份灰框对齐，检验新位置是否减轻遮挡、误读或找寻。改善可作为排版收益，机制仍相同。 |
| action-only | 拿掉新增步骤再做一次。若没有损失，退回简短路径。 |
| result-only | 重开两份成果，实际尝试下一步。若只能看到改名或转码，纠正记录。 |
| both | 检查有无偷换原任务或丢失原能力。用第二份材料重走，再关掉新机制，查明收益来自哪一步。 |

把最弱的反例、受益与代价、保留或退回理由放在一起。自动结果不证明原创、审美优劣或真实用户收益。没有可复现收益时可以保留旧稿，未知项单列。
