# 收藏详情实时 3D 诊断 + 地面投影补齐（beta.11 / 951c614）

分支：`feat/xingya-beta9`（基线 `951c614`，版本号未改：`2.1.5-beta.4 / 2018`；未 push、未打包 APK）

## 1. 问题与基线复现（beta.11 同源构建）

先用已归档的 beta.11 同源 H5 包
`/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-beta11/xingya-h5-beta11-951c614.tar.gz`
（打包 commit `951c614`，sha256 `4206d8ebc14cde463b3ed0aacaa33e12fcc598146d3be768e7a457f1a8b29802`）解压到临时目录，用 Playwright + Chrome（NoSandbox / SwiftShader）在 430×932 DPR2、DPR3 打开已拥有藏品详情（`his-001 / his-005 / his-009 / che-020`），结果：

| 项目 | 基线实测 | 结论 |
| --- | --- | --- |
| GLB 请求 | 每件打开详情请求 1 次 `/static/collection-3d/v1.1/models/<id>.glb`，200，构建产物含 102 个模型 | 路径、映射、构建拷贝正常 |
| 资格判断 | 已拥有 4 件 `detailLiveEligible=true`，自动加载（无开关） | 资格正常；未获得/非 H5 保持静态与灰卡 |
| context | 每次打开 `created +1`、关闭 `lost +1`，单 canvas，0 页面其它 canvas | 创建/释放正常，无泄漏 |
| 实时首帧 | 本地快速路径 4 件均出实时 3D（约 0.8–2.6s，软件渲染），静态图隐藏，0 console error | **正常路径本身能出图** |
| 阴影 | `collection-live-viewer.js` 中 `renderer.shadowMap.enabled = false`，无地面/无投影通道；实时截图完全无投影，静态 768 图有烘焙投影（核心 alpha≈38/255≈15%，暖褐色 `rgb(60,48,27)`） | **实时 3D 整块丢了投影，与用户反馈一致** |
| 弱网回退 | CDP 限速 480kbps / 120ms RTT（430 DPR2）打开 `his-001`（277KB）、`his-009`（678KB），两件均回退静态图（无实时、canvas=0）。原因：`collection.vue` 的 `open()` `timeoutMs: 4000` 与 `fetchGLB` `fetchTimeoutMs: 4000` 对 277–678KB GLB 过短（实测 `his-001` 在 480kbps 下首帧约 14s） | **「实时 3D 没出来」触发原因 = 4s 超时回退静态**（非路径/资格/context 问题） |

## 2. 修复内容

### 2.1 常开实时 3D + 弱网容错（不改开关/对照）

- 保持「打开已获得藏品详情即自动实时 3D、无开关、无 2D 对照」，静态 768 图只在加载期间占位，失败/超时/context lost 才回退（原逻辑不变）。
- `src/packageQuiz/collection/collection.vue`：新增 `LIVE_3D_TIMEOUT_MS = 18000`，同时传给 `fetchTimeoutMs` 与 `open({ timeoutMs })`；等待期间静态 768 图可见，关闭详情/切件会立刻销毁 viewer 并中止请求。
- `collection-live-viewer.js`、`collection-glb-cache.js` 默认超时同步为 18000ms。
- 说明：480kbps 下 `his-001`（277KB）首帧约 14s 可成功；更大模型在极弱网仍可能超过 18s 按设计回退静态图（静态图始终可用）。真正断网/500/context 丢失仍立即走原回退路径。

### 2.2 实时 3D 补柔和地面投影（静态 768 图原样保留）

- `src/packageQuiz/collection/collection-camera.mjs`：新增 `DESIGN_SHADOW`（`color: 0x3b2f22` 暖褐、`opacity: 0.16` 贴近静态烘焙阴影、`mapSize: 512`、`radius: 4`、`bias: -0.0005`）。相机与灯光设计参数（fov 35 / yaw -18 / pitch 11 / key [-2.2,6.5,4.2]）不变。
- `src/packageQuiz/collection/collection-live-viewer.js`：
  - `renderer.shadowMap.enabled = true`，类型 `THREE.PCFShadowMap`，`autoUpdate = false`（每个模型载入只渲染一次阴影贴图，resize/重绘不重复渲染阴影通道）。
  - 主光 `key.castShadow = true`；模型载入后 `setupShadow(scene, box)` 按包围盒在模型底部铺设 `THREE.ShadowMaterial` 地面（透明，仅显示投影），`receiveShadow = true`；模型所有 mesh `castShadow = true`；主光方向沿用 `DESIGN_LIGHTING.key` 相对模型中心的偏移，阴影视锥按包围球拟合（`boundsScale 1.8`）。
  - 投影地面在 `clearModel()` 隐藏、`destroy()` 释放几何/材质；阴影光方向、地面高度写入诊断快照 `__collection3dDebug().shadow`。
  - `__collection3dSample()` 新增投影像素统计（按 ShadowMaterial 固定暖褐预乘比例把投影与不透明模型/偏冷玻璃区分）：`shadow.pixels/ratio/alphaAvg/alphaMax/lowerRightRatio/bbox`；另给出排除投影后的 `model` 包围盒。
- 静态 768 图与 `detail-768/<id>.webp` 路径未修改，未替换为无阴影版。

### 2.3 单测

新增 `tests/xingya-detail-live-shadow.test.js`（3 项）：阴影设计参数、viewer 阴影开启/拟合/释放/诊断钩子、18s 容错+常开无开关回退静态 768（含原 768 图源码路径断言）。

## 3. 验证结果

### 3.1 单测与构建

- `npm run test:xingya`：**138 tests / 138 pass / 0 fail**（原 135 + 新增 3）。
- `npm run build:h5`：成功，产物 `dist/build/h5` 已从最终代码重建；构建后已 `git checkout -- src/static/quiz/manifest.json`，工作区无构建污染。

### 3.2 430/375 × DPR2/DPR3 实时 3D + 投影（`detail-live-shadow-verify.mjs`）

4 组合 × 4 件已拥有藏品（`his-001 燧石火种 / his-005 竹简 / his-009 指南针 / che-020 炼金瓶`），每件先做失败回退对照组（GLB 返回无效体）再测实时正常路径，结果 `failures=0`、`consoleErrors=0`：

| 组合 | 首帧 min / avg / max (ms) | 逐件首帧 (ms) | canvas 布局 / 像素缓冲 | 关闭后 |
| --- | --- | --- | --- | --- |
| 430×932 DPR2 | 551 / 898 / 1104 | 889, 551, 1048, 1104 | 135×135 / 270×270 | canvas=0 slot=0 ctx created=lost（2/2→8/8） |
| 430×932 DPR3 | 966 / 1438 / 2405 | 2405, 966, 1227, 1152 | 135×135 / 270×270（像素缓冲上限 min(DPR,2)） | 同上 |
| 375×812 DPR2 | 470 / 498 / 548 | 477, 470, 548, 495 | 118×118 / 236×236 | 同上 |
| 375×812 DPR3 | 528 / 585 / 643 | 613, 528, 643, 554 | 118×118 / 236×236 | 同上 |

每件逐项断言均通过（4 组合 × 4 件）：
- 单 canvas（页面 `canvas` 总数=1），canvas 客户端尺寸=槽位=舞台，投影框与舞台重合；静态图在实时就绪后 `display:none`；GLB 请求恰好 1 次；无开关/无「2D 对照」文案。
- 相机 fov=35 / aspect≈1 / yaw=-18° / pitch=11°；模型 NDC 范围 `x∈[-0.6675, 0.6978]`、`y∈[-0.78, 0.7317]`，全部在 ±0.95 内（模型不裁切）；画面模型像素中心 `x∈[0.498,0.521]`、`y∈[0.485,0.507]`、`touchesEdge=false`；`glError=0`。
- WebGL 阴影：`shadow.enabled=true`、`type=1(PCFShadowMap)`、`opacity=0.16`、`mapSize=512`、`radius=4`、`groundVisible=true`、`casters>0`。

实时投影 vs 原 768 静态烘焙投影（430 DPR2 代表值，其余组合像素占比仅有 ±0.0002 栅格差）：

| 藏品 | 投影占比 live / static（相对） | 平均 alpha live / static | 投影右下侧占比 | 模型居中（像素中心） |
| --- | --- | --- | --- | --- |
| his-001 燧石火种 | 0.0264 / 0.0275（0.960×） | 36.86 / 39.4 | 0.779 | (0.513, 0.491) |
| his-005 竹简 | 0.0250 / 0.0264（0.947×） | 36.38 / 37.7 | 0.885 | (0.517, 0.507) |
| his-009 指南针 | 0.0292 / 0.0304（0.961×） | 37.17 / 39.6 | 0.934 | (0.520, 0.485) |
| che-020 炼金瓶 | 0.0284 / 0.0298（0.953×） | 37.94 / 39.9 | 0.858 | (0.498, 0.506) |

- 视觉：投影落于模型右下地面，柔和边缘、暖褐低透明，与静态 768 烘焙投影覆盖率/核心透明度基本一致；`his-005` 投影与原静态一样抵达舞台右缘，模型本体不裁切（`model.touchesEdge=false`）。
- 静态对照组：拦截 GLB 返回无效体后自动回退，`img` 为 `/images/detail-768/<id>.webp` 768×768、`display:block`、canvas=0、槽位未就绪、ctx created/lost 各 +1、关闭后无残留。

### 3.3 弱网（480kbps / 120ms RTT）首开

- 新构建（18s 容错）：`his-001` 首帧 **14267ms** 成功出实时 3D（GLB 请求 1 次），关闭后 canvas=0、ctx created=1/lost=1，0 console error，`failures=0`。同一限速下旧 beta.11 4s 阈值直接回退静态。
- 说明：14s 含弱网下动态加载 viewer/GLTFLoader 分块与 277KB GLB 时间（CDP 限速实测有效吞吐约 24KB/s），非本地快速路径耗时。

### 3.4 旧全量回归（`detail-live-auto-verify.mjs`，已同步 18s 超时口径）

4 组合全部 `failures=0`（`detail-live-auto-results.json` 已更新）：
- 列表：无展示位、0 canvas、懒加载、100 格五列、已拥有 256 缩略图、未获得通用星印、列表 0 GLB。
- 详情：常开自动出图、占位阶段静态图 768 + 开关 0、失败回退静态（ctx 5/5）、**超时回退静态 elapsed≈18.1–18.5s**（ctx 6/6）、快速切件/关闭释放（单 canvas、afterClose 0/0）、页面离开释放（ctx 11/11）、未获得保持灰卡且 0 canvas、全程 0 console error。

## 4. 交付物与截图

- 验收脚本：`reports/dev/xingya-beta9/detail-live-shadow-verify.mjs`（支持 `--site` / `--port` / `--only <profile>`）
- 结果 JSON：`reports/dev/xingya-beta9/detail-live-shadow-results.json`
- 对比图合成脚本：`reports/dev/xingya-beta9/compose-detail-live-shadow.py`
- 截图目录：`reports/dev/xingya-beta9/detail-live-shadow-shots/`（80 个文件）
  - **静态 vs 实时对比图 16 张**：`compare-{430x932|375x812}-dpr{2|3}-{his-001|his-005|his-009|che-020}.png`（左原 768 静态，右实时 3D+地面投影）
  - 原始截图：`static-*` / `live-*` 的 `-stage.jpg`（DPR2/DPR3 设备像素）与 `-modal.jpg`（整卡，CSS 像素）
- 旧回归证据：`reports/dev/xingya-beta9/detail-live-auto-results.json`、`detail-live-auto-shots/`（28 张，已用新构建更新）

## 5. 改动文件

- `src/packageQuiz/collection/collection.vue`（超时常量 18s，常开/回退逻辑不变）
- `src/packageQuiz/collection/collection-live-viewer.js`（WebGL 地面投影、诊断/采样、释放、默认超时）
- `src/packageQuiz/collection/collection-camera.mjs`（`DESIGN_SHADOW`）
- `src/packageQuiz/collection/collection-glb-cache.js`（默认超时 18s）
- `tests/xingya-detail-live-shadow.test.js`（新增 3 项测试）
- `reports/dev/xingya-beta9/detail-live-shadow-*`、`compose-detail-live-shadow.py`、`detail-live-auto-verify.mjs`、`detail-live-auto-results.json`、`detail-live-auto-shots/`（更新）

## 6. 给测试工程师的复现与回归点

复现步骤（H5）：打开收藏页 → 点已获得藏品（如 `his-005`/`his-009`）→ 详情应自动出实时 3D、无开关；模型右下地面有柔和投影；关闭详情再打开、快速切换两件、返回列表/离开页面，均无残留 canvas 与 console error。
重点回归：
1. 430/375 × DPR2/DPR3 首帧出现、模型居中不裁切、单 canvas、关闭释放（`created===lost`）。
2. 投影观感：与 `detail-768` 静态图对比不塌、不过黑；`his-005` 投影靠右缘属正常（与静态一致）。
3. 弱网/弱信号首开：加载期间静态图可见，随后切换实时；确认不出现双投影（静态图在实时就绪后隐藏）。
4. 失败回退：断网/GLB 500/超时（18s）/WebGL context lost → 保留静态 768、移除 canvas、上下文平衡；不会白屏或同时显示两套。
5. 非获得藏品/非 H5：不请求 GLB，保持灰卡/静态。
