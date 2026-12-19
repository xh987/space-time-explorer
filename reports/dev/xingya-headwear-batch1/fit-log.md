# 头饰 batch1 · 正式 v1 复验 fit-log（换算依据 / 方法 / 复现）

配套报告：[REPORT.md](REPORT.md)。本文件记录「为什么用 `HAT_MOUNT=(0,3.10,0)`、`BASE_SCALE=0.955`」的实测依据、各数值的算法与口径、踩坑与复现步骤。

## 1. 复验环境

- 仓库分支：`fit/xingya-headwear-batch1`（从 `main 4a546c7` 切出）。main 树内没有星芽 v3 代码与正式 GLB，因此 harness 的正式代码全部从 `feat/xingya-v1-enhance@5041575` 只读导出到 `harness/vendor/`（`model-character.js / wearables.js / catalog.js / appearance.js / look-adapter.js / state.js`），正式 GLB 复制为 `assets/xingya-base.glb`（sha256 `c12e55be…6e9dd51`，与 feat/beta.7 导出同文件）。
- 渲染：Chrome headless + SwiftShader（软件 WebGL）、three.js 0.161.0、playwright-core、Node v22。**没有使用设计侧参考头模**；参考头模只用于对照设计意图（`views/*-three-views.png`）。
- 只复验：未修改正式 `src/`、未改 `catalog.js` / `partnerItems.js` / stores、未接商店。

## 2. 单位换算与 `HAT_MOUNT / BASE_SCALE` 依据

### 2.1 正式模型实测（`out/measurements.json#baseline`）

| 量 | 实测 |
|---|---|
| 节点 | 单一 Mesh（`Mesh`），13,188 顶点；无骨骼、无 Head 节点、无 Hood/Glasses/Ear/Hair 节点 |
| 归一化 | `normalizeAvatar(root, 4.15)`：总高 4.15、底 y=0、x/z 居中；avatar root 世界矩阵 identity |
| 包围盒 | x ±0.9584、z ±0.9012、网格最高 y=4.1500 |
| 兜帽顶（x=0,z=0 向下射线） | **4.1412** |
| Sprout | 节点 `sprout`，父 `star-accessories` → `normalized-avatar`；裸头默认 visible=true；盒 `[-0.272,4.038,-0.052]..[0.377,4.504,0.065]` |

### 2.2 设计参考头模尺寸（`headwear-review.json#rig` / `views/*.png`）

- 参考头椭球：中心 `(0,-0.03,0)`，半径 `rx=1.0, ry=1.13, rz=0.92`；HeadTop `y=1.1`；水平参考半径 1 单位。

### 2.3 映射与校验

```
formal = (0, 3.10, 0) + 0.955 × design        // x / y / z 同比例
```

- Y 校验：设计 HeadTop 1.1 → `3.10 + 0.955×1.1 = 4.1505`，实测网格最高 4.1500、兜帽顶 4.1412（差 0.009）。
- 头中心：设计 `-0.03` → `3.071`，与正式脸窗中心约 3.08 一致。
- X/Z 校验：`0.955×1.0=0.955` vs 正式 x 半径 0.9584；`0.955×0.92=0.8786` vs 正式 z 半径 0.9012（**正式兜帽在 z 向深约 2.6%**）。
  - 这正是 `helm-diver` 需要把 scale 从 0.955 提到 0.99 的根因：潜水盔按参考头 z=0.92 开内腔，正式兜帽更深，基线时兜帽额顶/窗缘从壳外穿出 29 个顶点（见 §3.3）。

### 2.4 设计 GLB 的旋转/内部偏移已烘焙，wrapper rotation=0

逐件解析 GLB 的 `nodes[].matrix`：`Geometry` 节点的 matrix 已包含 `headwear-review.json` 中的 `rotationXYZ`，`hat-rocket` 的内部 `rocket` 组另有 `translation=[0,0.20,0]`：

| 件 | Geometry 烘焙 rotation z | 内部偏移 | 复验 wrapper rotation |
|---|---|---|---|
| hat-paper-boat | −0.035 | — | `[0,0,0]` |
| hat-magnifier | +0.04 | — | `[0,0,0]` |
| hat-hourglass | 0 | — | `[0,0,0]` |
| hat-rain-cloud | 0 | — | `[0,0,0]` |
| helm-diver | 0 | — | `[0,0,0]` |
| hat-rocket | −0.08 | `[0,0.20,0]` | `[0,0,0]` |
| hat-lighthouse | 0 | — | `[0,0,0]` |
| hat-moon-cradle | +0.03 | — | `[0,0,0]` |

因此 wrapper 只做「正式坐标位置 + 等比 scale」，不再叠加设计 rotation（否则会双倍倾斜）。火箭帽轴心在基座高度自然偏 +x≈0.09 来自绕头中心 −0.08 的倾斜，与设计正视图一致（设计正视图实测火箭鼻/环相对头中心偏右 12–21px），**没有人为改 x 居中**。

## 3. 测量方法

### 3.1 场景装配（`harness/fit.js`）

- 加载 `assets/xingya-base.glb` → 遍历 Mesh，用正式 `recolorXingyaImageData(imageData,'base',uvMask)` 把基础贴图染成初始米白（蒙版 `assets/xingya-mask.png`）→ `normalizeAvatar(root, 4.15)` → `scene.add(avatar)`。
- 嫩芽：正式 `buildStarSproutAccessories()` + `setMood('happy')`，挂到 `avatar`，节点 `sprout`。
- 头饰：8 件 GLB 克隆后放进 `wrapper`（`position/rotation/scale` = 逐件 transform），`wrapper` 挂 `hatRoot → avatar`（与 sprout 同级，保证随 Head 刚性运动）。
- 眼镜：正式 `buildWearable(ITEM_MAP.get('history-glasses'), {themeColor,themeDeep})` 挂 `review-glasses-root → avatar`。
- 相机：复刻 feat 5041575 `scene.js`（正交、距离 10、`hero/bust/head/quiz` 机位）与 `look-snapshot.js`（答题页 300×300 full → crop `[0.14,0.03,0.72,0.66]` → 192）。方位：front=0、side45=π/4、side=π/2。清屏色默认 `0xf1efe6`，快照 transparent。
- 渲染：SwiftShader 下 `canvas.toDataURL` 偶发全零空帧，改为 `renderer.render → gl.finish → gl.readPixels → 翻转行 → 2D canvas → PNG`，空帧最多重试 5 次；最终跑 0 空帧、0 页面报错。截图统一用 Pillow 量化 128 色（目视无差，体积 28MB→6MB）。

### 3.2 通用数值

- `analyze()`：对头饰每个顶点（在兜帽投影内 r≤1.05）从 y=8 向下打射线到正式 `Mesh`，`gap = hatY − 兜帽面 y`；负 = 嵌入。输出 `belowHoodCount(<−0.015)`、`maxEmbed`、`contactCount(|gap|≤0.04)`。对全罩件（潜水盔）无意义，改用 §3.3。
- `seat()`：头饰投影下 0.05 网格列，向下打射线比较头饰/兜帽表面，分 contact / floating / embedded。对空心环（火箭环座）会把环内空腔列算作 floating，故另用逐 mesh 顶点间隙复核（§4）。
- `poke()`：从头部中心向兜帽顶点发射线到 `hatRoot`，把「未命中壳体」的顶点计为穿出。因潜水盔有设计后开口（244 顶点）与圆窗，`poke` 把穿过开口的射线也计入（244/2029），**不作为缺陷指标**，只保留在 `measurements.json` 供追溯；缺陷判定用 §3.3。
- 48px / hero 安全区：用真实顶点世界坐标判断是否超出答题页 crop 矩形 `y∈[1.2015,4.6005], |x|≤1.854` 与圆 `(0,2.901) r=1.6995`；`quiz.topOver = max(0, 顶点最高 y − 4.6005)`；`hero327Over = max(0, 顶点最高 y − 4.755)`。注意 `Box3` 对带烘焙旋转的网格会保守放大（如火箭 boxTop 5.4502 vs 顶点 5.4265），报告/CSV 用顶点实测，`measurements.json` 两份都留。
- 眼镜间距：头饰每个顶点与 `history-glasses` 的 1,126 个顶点求精确最近距离（先眼镜 AABB 下界剪枝）；<0.01 记接触。
- 随 Head：pose `y+0.06, rotZ+0.08` 后，头饰 wrapper 与 sprout 在 avatar 局部坐标下的漂移应均为 0。
- 嫩芽恢复：戴前 `sproutBox`、戴帽 `sproutVisible`、卸下后 `sproutBox` 三点比对。
- 规则测试：`rules-test.mjs` 以 `headwear-review.json#mutualExclusion` 重建契约（输入包缺 `rules.mjs` 依赖的 `items.mjs`），在正式 layers 形状上断言 135 条；正式映射层直接 import `vendor/catalog.js`、`vendor/look-adapter.js` 实测 `ITEM_MAP`、`resolveLook`、`adaptLayers`。

### 3.3 潜水盔壳体外穿出分析（替代对全罩件失效的 analyze/poke）

1. 取正式 `Mesh` 顶点 `y≥2.45, r≤1.15`（4,212 个头部相关顶点）。
2. 对每个顶点 `v`，从头部中心 `C=(0,3.08,0)` 向 `v` 发**双面**射线到 `hatRoot`（射线前临时把材质切 DoubleSide，结束还原）：
   - 最远命中距离 ≥ `|v−C|−0.004` → 顶点在壳体内；
   - 未命中时：方向投影到 `window-inner-seal` 平面，落在孔径半径（0.609）内 → 经圆窗可见；
   - `dir.z<−0.05` → 经设计后开口可见（与参考头模在同样位置露出参考头一致）；
   - 其余方向 → **穿出壳体**（缺陷）。
3. 辅助：比较兜帽最后点 z 与 `open-face-shell` 最后点 z，判断后开口处是否内收。
4. 阈值扫描（穿出顶点数）：0.955→29、0.958→24、0.96→21、0.965→9、0.968→3、0.97→0；0.975/0.98/0.985/0.99/0.995/1.0/1.01/1.015/1.02 均为 0（阈值为 0.970）。取 **0.99**：比阈值留 2%、顶 4.559 仍在 4.6005 内（余量 0.041）。

### 3.4 火箭帽环座/尾翼接触（逐 mesh 顶点间隙）

| mesh | 改前 y=3.10 最小间隙 / 触地顶点 | 改后 y=2.98 最小间隙 / 嵌入 / 近贴 |
|---|---|---|
| `hat-band`（环座） | **+0.034** / 0 of 735（悬空） | **−0.086** / 111 / 310 of 735 |
| `rocket-base` | +0.070 | −0.05 / 56 |
| `rear-fin`（后尾翼） | −0.10 / 40 嵌入 | −0.22 / 44 嵌入（可见段完整） |
| `side-fin` / `side-fin_1` | +0.161 / +0.204 | +0.041 / +0.084（外掠不穿） |

候选 dy 0 / −0.04 / −0.06 / −0.08 / −0.10 / −0.12 都做过 720 近景对比，−0.12 时环座在兜帽顶真实落座且不把箭体主体压扁，取 −0.12。

### 3.5 截图口径

- `screenshots/closeup/`：700×700 近景，自定义取景（`cameraHeight 0.5`，按头饰包围盒加顶 0.15 留白），用于查贴合细节；**游戏内 hero 机位更高**（`cameraHeight 1.85`，俯视），所以在 hero 里环座/下盘埋入处会被兜帽顶遮住，显得更贴。
- `screenshots/full/<id>/`：360/375/430 × 正面/45°/侧面，正式 `hero` 全视机位（正方形 aspect=1 → 取景恒同，仅分辨率变化）。
- `screenshots/48px/`：`-192.png` 为 `fit.snapshotQuiz()` 按 beta.7 口径生成（300×300 → crop → 192，透明底）；`-48.png` / `-36.png` 为 192 等比缩到 48/36 圆；`-hero327.png` 为 327 hero。
- `screenshots/before-after/`：仅 `helm-diver`、`hat-rocket` 两件 ADJUSTED 有真实改前/改后差异；6 件 PASS 改前=改后（transform 未变）。
- `screenshots/for-design/`：按 FIT-CHECK §9 命名的 `v1-<id>-front/-45/-side/-48.png`。
- `screenshots/sprout/`：每件四格——裸头+嫩芽、戴帽隐藏、戴帽+强制显示（证明不隐藏会露出）、卸帽恢复；`screenshots/glasses/`：7 件 + `history-glasses` 共存（正面/45°），潜水盔为清空后状态 + 改前错误态证据；`screenshots/issues/`：潜水盔壳背/后开口/xray/姿态与火箭姿态。

## 4. 执行记录

```bash
# 1) 静态服务（工作区根为 ROOT，/vendor/three/* 映射到本地 three@0.161.0）
cd reports/dev/xingya-headwear-batch1/harness
PORT=8840 THREE_DIR=/path/to/node_modules/three node serve.mjs

# 2) 渲染 + 测量（约 1–2 分钟，160+ 帧）
PLAYWRIGHT_CORE=/path/to/node_modules/playwright-core/index.mjs node run-review.mjs
#    -> screenshots/**、out/measurements.json

# 3) 合成对比表（Pillow，量化 128 色）并生成 for-design 命名
cd ..
python3 harness/compose.py

# 4) 契约/正式映射层规则测试
node harness/rules-test.mjs          # -> out/rules-test.json（135/135）

# 5) 汇聚结论 JSON / transform / CSV
node harness/build-results.mjs       # -> out/v1-fit-results.json、out/v1-transform.json、v1-fit-results.csv
```

最终结果：`run-review` 空帧 0、console/page error 0；`rules-test` 135/135；`v1-fit-results.json` summary：PASS 6 / ADJUSTED 2 / BLOCKED 0；48px 顶部安全区 PASS 1 / FAIL 7。

## 5. 已知局限

1. 云端无目标设备：48px 答题页/36px 入口是按 beta.7 `look-snapshot` 口径在 harness 生成的快照，不是真机实机截图；未测真机帧率/内存。
2. 正式 v1 无 3D `hair/hairFront/hairBack`、`EarL/EarR`、`mask`、胡子：长发/长耳饰/面具/胡子组合只能验证到 layers 契约层（135 条）与 N/A，无法做 3D 穿插实测。
3. 正式 v1 是单一 Mesh（无独立兜帽/头部节点），「兜帽」= 基础身体；帽兜同槽替换只能按 layers 语义 + 3D 无独立帽兜可叠来验证。
4. 输入包缺少 `rules.mjs` 依赖的 `items.mjs`，契约测试按 `headwear-review.json#mutualExclusion` 重建；如设计补包，可用原 `rules.mjs` 复核。
5. `measurements.json` 中 `analyze/seat/poke` 对全罩件（潜水盔）数值无物理意义，以 §3.3 为准；`Box3` 与顶点实测差异已在 §3.2 说明。
6. 高帽安全框建议值（quiz viewHeight 6.48 / targetY 2.43；hero327 5.68 / 2.64）按全批并集 + 0.05 余量计算，未改正式代码，也未复验缩小后 36/48px 的识别。
