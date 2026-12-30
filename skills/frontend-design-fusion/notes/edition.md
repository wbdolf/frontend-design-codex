# 同一份结果走完路径

使用独立 JS 文件，传统浏览器 script 加载后访问 `Fusion.edition`、`Fusion.folio`，Node 可以 require。先决定真实的对象、版本、生效方式和错误代价。若已有后端、路由或状态容器，请接入现有边界。不要另造一个会漂移的数据源。

## 变体和撤回

```js
const {catalog, journal} = Fusion.edition
const editions = catalog(rows,{
  id:'id', family:'family', facets:['size','finish'], evidence:['code','image','measure']
})
const result = editions.resolve(activeId, {finish:nextFinish})
if (result.kind === 'exact') show(result.row)
else explainChoices(result.kind, result.other)
```

四种返回为 exact、requires-choice、unavailable、missing。第二种表示所选变化会牵动别的选项，other 列出变化字段，应让用户知道后果。用稳定 id 建立链接和图文映射。异步解码、搜索、文件读取用 latest().run 防过期回写。页面和导出总是从同一行生成。resolve 不推测库存、权限或用户偏好。

```js
const book = journal(initial,{
  valid:p => Boolean(editions.checkLines(p.lines, {max:99})),
  save:p => localStorage.setItem(storageKey, JSON.stringify(p)),
  onError:e => showLocalOnly()
})
book.bind((p,event) => render(event.view, event.type))
book.tryOn(tentative)
book.cancel()
book.commit(p => ({...p, lines:chosen}))
book.undo()
```

使用有限 JSON 数据，不保存 DOM、回调、后端令牌或大张原件。journal 支持预览、confirm、cancel、undo、redo 与清空历史的 replace。监听在状态确定后触发。同步存储失败会给出 saved=false。对于连续键入或拖动，可以为一次编辑分配唯一标记，使用 `book.commit(next,{together:token})`。失焦或手势结束时 `book.closeGroup()`。每次写入仍会保存，撤回一次即回到编辑前。组合输入期间只读临时值，合成结束后再保存。持久化失败要保留导出路径；多人协作或跨设备同步需业务服务支持。应用层还要验证项目格式、版本、业务范围与数据大小，项目冲突时不默默覆盖。不要把导入的内容当 HTML。

## 可带走的文件

先审视收件人的工作环境。订购清单、交接单、预约、图形源文件的承诺不同。支持可编辑数据时给独立的导出和恢复。视需求提供网页可读、打印或无障碍替代。没有服务器时不要暗示已经同步。

```js
const output = await Fusion.folio.print(pages,{
  title: project.name,
  scale: 2.5,
  async paint(ctx, sheet, {w,h,i,count}) {
    // 页面使用点。默认 A4 纵向。sheet 可覆盖 w 和 h。
    ctx.fillStyle='#222'
    ctx.font='18px sans-serif'
    ctx.fillText(sheet.title, 36, 54, w-72)
    const im = await loadApprovedImage(sheet.source)
    Fusion.folio.cover(ctx, im, 36, 90, w-72, 250)
  }
})
Fusion.edition.exportFile(output, 'selection.pdf')
```

folio 生成图像版 PDF。整页 JPEG，适合观看和普通打印，无可搜索文本、无障碍标签、印前分色或工程制图保证。不要用作无损交付。需要这些能力时用合适的现有工具和源格式。仅使用可读像素的原件；本地 file 协议的任意旁路图片可能污染画布，离线场景宜使用已授权的嵌入资源。生成期间若项目已改变，取消交付或明确采用哪一版。检查实际文件、内容、页数、极值、空值与重开结果。

## 交付物也要有排版

用户自填的题名和产品编码要试到很长的情况。在绘制短标题时，用 `Fusion.folio.heading(text,width,(s,n)=>{ctx.font=n+'px serif';return ctx.measureText(s).width},{size:28,two:22,min:14})` 取得 `lines`、`size`、`fits`。two 指允许两行的最大字号。绘制与测量的字重、字体和行距要匹配。排不下时换行区或另起页，保留完整标题。这个方法最多处理 256 个 UTF-16 单元，只处理一到两行短标题，优先用浏览器字素切分。复杂排版和长文应用专门的渲染工具。
