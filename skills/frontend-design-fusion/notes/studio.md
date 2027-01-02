# 视觉制作与独立指导
从任务提炼一个用户必须辨认、比较或记住的关系。由你决定媒介和视觉意图。先按内容区分叙事主体、任务信息、辅助装饰；核心资产在构图阶段参与，预留不同屏幕的画幅、文字安全区和可操作层。只用现有授权工具。比较至少两种适用制作方法的可控性、效果和交付时间，自主决定用摄影、绘画、程序图形、矢量、离线渲染或混合。没有条件就选择能完成的方式。安装不代表成功。主体有辨识度、结构可信、材质与层次相互支持、跨视图一致、能完成任务才值得新增。纯文字及抽象表达满足目的可以保留。不得虚构缺失的事实。
在时间前段试制最不确定的核心片段，实际接入页面并观察，失效就换更可控路线。独立文件运行 node "$GENESIS/bin/artproof.cjs" 查资源，核对实际渲染、裁切、首屏加载和降级，内联资产也要检查。限时优先可用作品，先存可回退的完整基线。站外 result.md 简述选择、实际调用、失败、接入文件和未验证项。
独立指导阶段只看委托与匿名成品，亲自操作，写 direction.md，提出最值得争取的具体收益与保留理由。仅有证据时在副本制作可运行的差异样片，不能仅换装饰或调参数。用同一用户任务比较两版，指出最强反证。没有更优方向允许保留。终审阶段独立对照，不看作者身份与建议，按任务正确性、视觉主次与辨识、窄屏可用性和连续操作的损益选稿。无证据不牺牲已验证行为。

## 任务与画面
对修订和新作同样适用。先试不读长说明时能否找到、辨认和比较目标，再实际操作并说出下一步依据。分别评价空间或信息关系是否准确、主体是否一眼可辨、品牌形式与功能层是否相互支持。对比首屏和决策发生的内页，检查文字遮挡、视线移动、地标和交互对象是否一一对应。只根据委托和已有数据确定关系。若视觉确实妨碍理解，提出不同的信息组织或美术表现，在可运行副本试制并连接到真实动作，必要时自主生产资产。用同操作、同尺寸比较改前后。保留刻意留白、抽象风格和已经高效的简图。加纹理或多一个文件本身不构成提升。看不到像素就明确标未知。

把制作能力用在改变画面判断的地方。实物优先使用可信实拍，概念品可以做明确标注的三维或插画。资料不足时避免精确到虚构的参数。不要用渲染冒充实拍，不渲染无法由素材支持的功能。

## 在 Blender 的独立后台拍摄

需要已有 Blender 4.5。没有安装时，沿用现有软件或已有合法摄影，不要为使用模块而安装新工具。示例会从头新建一次性的空场景。不得在含用户项目的进程里重设场景。下方命令中把 blender 换成已知可执行文件路径，输出到新工作目录。

```sh
blender --background --factory-startup --python-exit-code 1 --python "$GENESIS/checks/piece.py" -- ./first-proof
# 可选。已具备浏览器环境时，打开生成的 contact/index.html 看试拍
node "$GENESIS/bin/develop.cjs" ./first-proof/frames.json ./contact
```

例子只演示投影、正反例和输出。先用小尺寸和较少采样确认支撑、比例、遮挡、阴影接触、材质反射与留字。检查完相机再开完整采样。脚本可参考 [piece.py](../checks/piece.py) 与 [studio.py](../kit/studio.py)。

- 单位米，色值 sRGB 十六进制。默认 Cycles、AgX。先用轮廓、倒角、厚度和真实接触交代对象，再以加工方向、粗糙度和尺度区分介质。`revolve` 旋转截面，`mesh` 按顶点与面建模，`tube` 处理有连接的路径，`grain` 用物体空间的周期和方向增加表面变化。检查实际连接、半透明结构和不该悬空的细节。
- `camera(eye,target,lens,focus=...,fstop=...)` 与 `area(name,position,look_at,power,color,size)` 共同决定观看任务。用一束能显出关键加工面的光，再按需要补光或加遮光片。把装饰性的反射拿走，看对象还像什么。短屏里宁可调整主体尺度和视角，也不要把用户要看的东西缩到不可辨认。
- `shoot(path,(width,height),anchors=points,protect=keys)` 给出 PNG 及同名 .shot.json。points 是世界坐标。protect 只保护指定点，允许有意微距。默认拒绝覆盖。点出画可在开拍前拦下，点在相机前并不代表没有被遮住。先后两次使用同一机位、同一对象才可以把坐标用于状态过渡。

## 同一主体跨状态

连续变化先选有意义的端点。相机必须锁定，变化来自对象本身或环境。机位变化、形体变化、真实流体、三维装配用相应几何与时间采样。两张图之间混合不产生这样的运动。移动版用独立素材。切换时先解码，完整成功再同步可见标识；失败保留原图与真实选择。不要失去无动画模式的内容。

```js
// 加载 kit/continuity.js 和 kit/takes.js。stage 只装画面且已定位，交互入口在外。
const cut = Fusion.continuity.stage({slot:stage})
let deck
const clock = Fusion.takes.travel(t => deck?.paint(t), {initial: 0.5})
async function choose(id, urls, alt) {
  return cut.show(id, {
    prepare: signal => Fusion.takes.plates(urls, {signal, alt}),
    frame(strip) { strip.paint(clock.read()); return strip.group },
    commit(strip) { deck = strip; presentSelection(id) },
    release: strip => strip.release(),
    fail: showLoadError
  })
}
const unbind = Fusion.takes.scrub(stage, {
  read:clock.read, begin:clock.stop, show:x=>clock.to(x), finish:x=>clock.to(x)
})
range.addEventListener('input', () => clock.to(Number(range.value)))
// presentSelection 同步更新说明和去向，showLoadError 保留原选择并提供重试。
// 卸载页面时调用 unbind()、clock.stop()、cut.close()
```

示例的原生 range 为 0–1。实际应用还要同步刻度、值、辅助文字与键盘。水平相对拖动区域用 `touch-action: pan-y pinch-zoom`。按下和微移不应改变值。取消应回到稳定值。传入毫秒的 clock.to 会响应减弱动态。同向改目标时尽可能继承速度，接近终点时限制斜率，反向从当前画面出发。stop 停在已经显示的位置。若隐藏页面或切换偏好时需要立即到达目标，调用 clock.finish()。移动端仅保留需要的解码图层。完整运动校验见[路径](../reference/motion/path.md)。

## 把实际外缘带到浏览器

主体底部的定位点可能位于中心轴上。斜机位会让近侧外沿投影更靠下。只保留中心点，底座或弧面仍会切掉。对于自己建模的主要部件，在设置相机后和正式渲染前调用下面的接口。

```python
from studio import footprint
# 主体为一个或多个网格对象。不要把墙、背景、地板和灯光一并送入
body = footprint(subjects, (1600, 960), margin=.01, protect=True)
# 保存 body["hull"] 到取景输入，还可直接随网页数据给前端使用
```

使用 Blender 自带 NumPy 读取当前依赖图中参与求值的网格顶点。支持透视与正交相机，拒绝跨越裁剪面、空对象和退化投影。仅在与渲染一致的网格和相机上使用。必须先处理实例、镜头畸变、合成位移和不同的渲染细分。凸包保守包围物体，无法判断前景遮挡、投影、反光或景深。线缆等允许出画的附属件应独立选择。照片也可手工沿主体边缘给一组凸包。

```js
const m = Fusion.matter
const view = m.protect(iw, ih, w, h, hull, {
  position: [.6, .5], inset: [48, 12, 20, 12]
})
if (view.fits) {
  image.style.objectPosition = view.position.map(v => 100*v + '%').join(' ')
  if (m.intersects(view.view, hull, [titleX,titleY,titleW,titleH])) reconsiderCopyPlacement()
} else useAnotherAngleOrLayout()
```

四项 inset 为上右下左的目标像素。相交测试要求坐标与画面容器同源，矩形宽高均为正。只想保留有意的局部时，改用真正要看的那一部分。不要交给算法自动决定镜头语言。

不可见的标签页会暂停帧回调。提交选择和清理旧层不能依赖动画一定会结束。在不可见、切走或设备要求减弱动态时，用可用的静止状态收束。
