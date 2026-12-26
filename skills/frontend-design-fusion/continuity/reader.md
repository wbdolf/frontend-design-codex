# 独立阅读层
把触发器与原生对话框放在同一文档中。依次加载 layer.css、layer.js，替换正文插槽。长标题可换短名，读屏名称保持完整。相邻多个弹窗需建统一栈管理器；本例面向单个阅读层，不覆盖未保存退出确认。
```html
<button id="source" type="button">查阅原文</button>
<dialog class="reader" aria-labelledby="caption">
  <header><h2 id="caption">原始档案</h2><button type="button" aria-label="关闭档案" data-dismiss>×</button></header>
  <section data-body tabindex="0">原文</section>
</dialog>
<script type="module">
import {reader} from './layer.js'
const modal = reader(document.querySelector('dialog.reader'))
document.querySelector('#source').onclick = e => modal.open(e.currentTarget)
</script>
```
卸载使用 modal.destroy()。原生 Esc 默认关闭。用动态视口并在真机检查输入法与安全区。避免全局 header、section 和 dialog 样式覆盖此组件。

同一篇长文需继续阅读时，传入本页面私有的 Map。用 modal = reader(dialog,{positions:new Map()}) 初始化，内容排版稳定后调用 modal.open(trigger, recordId + '/' + revision)。关闭调用 modal.close()。不同记录和修订分开，未传键仍从头开始。提供“从头阅读”，记录删除和账号切换时清理。这里只记当前内存中的像素距离。字体、视口或异步内容变化时，改记段落 ID 与段内偏移，优先恢复用户实际阅读的段落。草稿、展开状态和阅读断点分别保存。
