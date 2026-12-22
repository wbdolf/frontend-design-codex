# 两次选择分开做

用[独立选稿](lens-check.md#独立选稿)复核首选偏差。
## 第一次只比物件
题目指定物件时尊重原造型，比三个裁切视角。自由题先画三种不同受力、成形或连接原理的剪影，放进 directions.html 的三个 data-shape 元素，不标 data-plan。不要把换色、换角度或同一重复单元的数量变化算成新造型。给每个剪影加可操作的接触点，观察改变的部位，再遮住字看哪个物件能解释任务，当被淘汰的原理更新颖且代价尚未证实时，按[候选复验](recheck.md)保留一份对照，再选一个继续画。
## 第二次固定物件，比整页
用[整页构图与环境](scene-layout.md)替换同骨架的伪变体。
同文件内再做三张整页缩图，每案 data-plan、相同 data-subject 值及同一绘制函数或素材。改变用户从哪边进入、视线沿什么路径到达结果、手与对象的距离。至少一案要移动操作和结果的相对位置。三张图若只是分栏换边或复制同一控制条，重画。控件、标题、结果分标 data-role=control、title、result，主体标 data-art。按钮在各案内改变 data-state 和可见结果。一个共享 range 驱动各案中间帧。缩图仅排练。用[成品选稿](finalists.md)在实际手机和桌面尺寸看最差状态，再定选稿。运行 frames.cjs 导出的 await inspect(page)，用真实截图判断。无法同时辨明比较基准、当前对象、动作和下一步的案先淘汰，允许全部退回重做。
## 记录
decision.json 的 plans 记录第一次剪影，各项含 id、shape、cause、layout、comparison、identity、evidence，comparison 和 identity 必须填 JSON 布尔值，evidence 为可见观察文字。不要在 comparison 填比较对象或在 evidence 填 true，selected 为剪影 id，reason 解释选择。另用 boards 数组写三案 {id,loss} 和 winner 指明采用的整页及代价，id 和 winner 用字符串。保留实际画面与选稿对照，交付前复查标题和控制的相邻顺序。运行 python3 skill/references/choice.py --full decision.json。把方向、代价和具体镜头留在 notes.md。不要把这些文字写在成品上。
## 成品
在选中的构图打磨一处独有接合部，画出厚度、接触阴影、反光与光源。近远景同一几何与表面细节。先看全景轮廓，再看局部放大。保持选中方案的重要关系，若因窄屏、遮挡或数据改变而调整，记录因果。详见[镜头](blocking.md)。
