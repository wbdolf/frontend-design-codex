# 取景桌与材料分析

有价值的决定发生在真实原件上。把最难的样本直接放进窗口，用观察改变原件。没有合法图像时可以只给案例。不要为了使用工具而编造数据。

## 使用

在项目工作区设 `GENESIS` 为这里的技能根路径。选择一个**还不存在**的输出路径。

```sh
node "$GENESIS/bin/develop.cjs" "$GENESIS/checks/editions.json" ./study-first
# 自备图像时用本项目的描述文件
node "$GENESIS/bin/develop.cjs" ./framing.json ./study-images
```

打开输出的 `index.html` 直接拖动，`study.json` 保存建议值、命名点和冲突。图片通过本地解码生成带预览的文件；只用已获授权的原件，不要把含内部资料的工作板公开。纯数据模式只需 Node 18+。图像模式依赖工作区已有 Playwright 或 playwright-core 与可运行的浏览器，默认 Chrome。参见[走查的环境设置](tour.md)。

### 图像输入

JSON 路径相对描述文件。例中的图片由使用者提供。把不需遮挡的功能部位、眼睛、铭牌、图例等用原图左上为零、右下为一的点表示，矩形顺序为 `[左,上,宽,高]`。`keep` 作用于源图，`text` 作用于目标窗口。也可以用 `"camera":"detail.shot.json"` 读取[三维拍摄](studio.md)坐标。

```json
{
  "title": "两种取景",
  "windows": [
    {"size":[1440,820], "text":[[0.06,0.32,0.3,0.3]]},
    {"size":[390,780], "text":[[0.05,0.72,0.8,0.23]]}
  ],
  "shots": [
    {"src":"./media/detail.webp", "pins":{"手柄":[0.72,0.48],"刻线":[0.56,0.5]},
     "keep":[[0.48,0.26,0.35,0.46]]}
  ]
}
```

每张原件也可单独提供 windows。可以把顺时针或逆时针绕主体的归一化凸包写入每张图的 `hull` 字段，例如 `"hull":[[0.1,0.8],[0.4,0.1],[0.7,0.8]]`。用简洁的实际外轮廓，避免把凹形或空洞误当可用区域。支持三维端 [footprint](studio.md) 的输出。取景桌显示所有命名点和凸包，拖动滑块时重新检查文字区和出画。方向键每次移动一个百分点，Shift 配合方向键移动五个百分点。保存取景可导出与当前视图一致的 CSS、归一化源窗口和待核风险。包含问题的版本也允许保存，保留取舍的证据。

软件尝试 CSS cover，优先检查点是否在画面内、区域是否完整、文字是否盖点，再用弱纹理估计辅助人工取景。点不能代替轮廓，负空间不自动等于可读，工具不识别人脸和价值。文本区与保留区相交而没有命中点时仍可能遮挡。建议值不是结论，实际浏览器中按字形与内容全程检查。改了放大倍率、动效和安全区后重新看。只给一个位置百分比无法同时保住主体和功能，就重构图或另做原件。

## 实物关系与图形

`cases` 可独立使用。把项目已知输入、当前可见内容和结果作为同一行。演示数据见 [checks/editions.json](../checks/editions.json)，仅展示 API。Node 用 require，浏览器直接加载所需脚本后访问 `Fusion.field` 或 `Fusion.matter`。

- `field.study({rows,id,act,show,result,goals})` 选取少量有反差的行对供查看。same 指可见字段相同但结果不同，hinge 指一项已声明输入改变且结果变化，idle 指结果未变，trade 只限有数值目标时。上限 640 行。省略的背景变量可能解释差异，不能据此做因果推断。研究哪处应该显出依据，别把结果塞满页面。
- `field.consequences(spec,{...})` 由输入找仍可用的选择。反过来用 `field.reach(rows,current,accept,cost)` 从真实可行结果中找满足用户条件的最小变化。成本由本项目明确；条件无解或有平局就照实显示。
- `field.pin(record,keys,note,revision)` 和 `field.check(pin,newRecord,revision)` 给旧理由确定适用范围。选真正改变依据的字段，失效的内容仍可作为独立草稿保留。
- `matter.frame(iw,ih,w,h,point,slot,zoom)` 的 `rect` 对应 drawImage 源像素，`toSource(x,y)` 把屏幕坐标还原成原件归一化坐标。请先扣掉容器偏移并统一单位。`position` 为 0–1 的 CSS 取景比例，不包含额外的 zoom。
- `matter.grid(w,h,fn)` 对已有有限数值场采样，可用 `contours`、`trace` 或 `section` 得到原创图形的点列。浏览器同源图片可用 `sample(image,220)` 读入明暗。轨迹属于图形表达，除非另有测量和验证，不用于科学量算。数据缺口请标出，别靠平滑消失。

```js
const g = Fusion.matter.sample(approvedImage, 200)
const strokes = Fusion.matter.contours(g, 0.57)
const ink = document.createElementNS('http://www.w3.org/2000/svg','path')
ink.setAttribute('d', strokes.map(s => Fusion.matter.path(s.points, 800, 520)).join(' '))
ink.setAttribute('fill','none')
ink.setAttribute('stroke','currentColor')
```

只使用有权再创作的图像。线稿只有在它能表达内容关系时才值得进入作品。

## 连续操作里的遮挡

变化中的把手、提示和标题也要取景。将关键点投影后，按把手**整段行程**分配一条空带。可把文字真实测量值、底部工作栏等作为额外区间。若控制要跟随指针，用相同坐标在手势内保持稳定，别逐帧寻找新位置。

```js
const m=Fusion.matter
const pos=[.55,.5] // 55% 50% 的 object-position，zoom=1
const view=m.frame(iw,ih,width,height,pos,pos)
const box=m.bound(view,Object.values(anchors),6)
const rail=m.lane({
  span:height, thickness:44, prefer:height*.18, edge:6, gap:4,
  block:[[box.top,box.bottom],[height-72,height]]
})
if (rail.fits) placeHandleAt(rail.center)
else showSeparateControls()
```

取样点只是代理。镜头、字体、方向或容器改变时重算，最后查照片本身和手指可见区域。没有空间就另排控制区。
