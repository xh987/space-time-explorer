# 星芽 3D 页面性能优化报告（feat/xingya-perf）

- 基线：`feat/xingya-beta8@e13d8dd`
- 分支：`feat/xingya-perf`
- 范围：A. 3D 页面性能优化（代码 + 测量）；B. 发色可行性只读评估（未改代码）
- 未 push、未打包、未改版本号（仍为 `2.1.5-beta.4 / 2018`）

## A. 3D 页面性能

### A1. 测量口径

- 工具：`reports/dev/xingya-perf/bench.mjs`（Playwright + 生产构建 `dist/build/h5` + 本地 `serve-site.cjs`，Chromium SwiftShader 软件渲染；430×932 / 375×812，DPR=1，`serviceWorkers: block`）。
- 采样：`reports/dev/xingya-perf/bench-before.json`、`bench-after.json`；功能断言 `assert.mjs` / `assert-results.json`、截图 `shots/`。
- 关键时间定义：
  - `cold`：全新 context 直达伙伴页，导航开始 → `.xa-stage.is-ready`（`cold-thumbs` 为缩略图全部出图）。
  - `seedLook`：冷启后首次通过 store 换上 `history-robe + hat-paper-boat + b6-glass-bolt`（2 件 GLB 配饰 + 上衣换色）。
  - `changeTop`：点击已拥有的「山河冲锋衣」换上衣；记录 click 同步阻塞、主舞台生效、缩略图更新耗时。
  - `tryOnHat`：点击未拥有的「灵感双星天线帽」试穿；记录主舞台与缩略图更新。
  - `preview`：点开「放大」预览弹层 → 预览舞台 `.is-ready`。
  - `spaReentry`：同 SPA 内切到首页再回伙伴页 → `.is-ready`。
  - `reloadWarm`：同 context 刷新伙伴页（HTTP 缓存 + 本机快照缓存命中）。
  - `quizPage`：进入答题页后挂件头像出图。
  - 长任务：`PerformanceObserver('longtask')`；shader：WebGL `compileShader/linkProgram` 次数；WebGL 上下文：`getContext('webgl2')` 计数；贴图：`createImageBitmap`、`getImageData/putImageData`、`toDataURL`；资源：`PerformanceResourceTiming`。

> 说明：实测 `xingya-base.glb` 内 diffuse / ORM / normal 与 `xingya-mask.png` 均为 **2048×2048**（不是 1024），一次换装染色遍历 4,194,304 像素。SwiftShader 下绝对耗时偏大且 375 首次冷启有波动，下面同时给出两个视口的实测原始值。

### A2. 优化前瓶颈结论（先测后改）

1. **每个舞台/缩略图流程重复创建 WebGLRenderer + 重复解析基础模型与解码贴图**
   - 冷启同时存在 2 个上下文：主舞台 + 离屏快照场景；两边各自请求/解析 `xingya-base.glb`、`xingya-mask.png`，各自 `createImageBitmap` 解码 3 张贴图（冷启 6 次 / 约 2.4–4.6s），各自编译 14 个 shader program；基础 GLB 与 mask 在冷启各被请求 2 次（第二次虽命中缓存但重新解析/解码）。
   - 预览弹层再建第 3 个上下文：重新请求 base/mask、再解码 3 张贴图、再编译 16 个 shader、再读 2 次 2048 贴图，预览要 4.2–4.5s 才就绪。
   - SPA 切页离开再进入把主舞台 dispose 后重建（created 4 / disposed 2，再编译 16 个 shader、3 次贴图解码），重入 3.9–7.4s。
2. **2048² 换装染色与每场景重复贴图生成**
   - `recolorXingyaImageData` 逐像素 `subarray()` 分配临时视图，主舞台与快照场景各做一遍；换上衣时 2 个场景各重算一次 2048² 贴图，单步最长主线程任务 1.7–1.8s（整步 4.1–4.4s）。
   - 每次 `resize()` 无条件 `renderer.setSize()`，即使尺寸未变也会重设 `canvas.width/height` 并清空重建绘制缓冲；而每次 `refresh()` 会链式触发多次 `resize()`。
   - 上衣染色贴图每次新建 CanvasTexture 并 `dispose` 旧贴图，无法跨主舞台/快照复用。
3. **离屏快照场景常驻 60fps 空转，且每张快照做两次 PNG 编解码**
   - 快照场景 `XingyaScene` 以默认渲染循环一直跑 rAF（即使无任务），15s 空闲后才 dispose；换装后 4 个缩略图触发 2 个视图快照（face / quiz），每张先 `WebGL canvas.toDataURL` 再 `Image` 载入 + 缩小 canvas 再 `toDataURL`，冷启 4 次 `toDataURL` 约 0.9–1.0s，换上衣 4 次约 2.4–2.5s。
   - GLB 配饰（20 配饰 + 8 头饰）每次 `applyLook` 都重新 `GLTFLoader.parseAsync`，没有模板缓存。
4. **首次进入/锁屏预热只下载不解析**
   - `preloadXingya3D` 只 `fetch` base GLB，不解析、不解码贴图，无法为首次进入减少主线程工作。

### A3. 优化改动（最小可验证）

| 文件 | 改动 |
| --- | --- |
| `src/v3/base-cache.js`（新增） | 基础模型共享缓存：mask + base GLB 并行加载一次、解析模板一次、2048 贴图解一次；共享 base/history 贴图；`cloneBaseAvatar()` 共享几何/贴图、按场景克隆材质；`getTopOutfitTextureSync(color)` 上衣染色贴图跨场景复用（LRU 2）。 |
| `src/v3/appearance.js` | 重写 `recolorXingyaImageData` 循环：消除逐像素 `subarray()` 分配与 `parts.find`，输出色值口径保持一致。 |
| `src/v3/scene.js` | 主舞台 `loadAvatar` 改为克隆共享模板（不再重复下载/解析/解码/预处理）；`resize()` 尺寸与 pixelRatio 未变时跳过 `renderer.setSize()`；新增 `renderOnDemand`（快照场景不再常驻 rAF）、`renderSnapshotFrame()`、`attach()/detach()` 支持场景复用；实时舞台 `preserveDrawingBuffer:false`；dispose 跳过共享几何/贴图，不释放全局换装贴图。 |
| `src/v3/avatar-stage-pool.js`（新增） | 实时舞台场景池：离开伙伴页时 `detach()` 暂存（保留 WebGL 上下文、已编译 shader），再次进入直接 `attach()` 复用；60s 空闲释放。 |
| `src/v3/wearables.js` | GLB 配饰/头饰解析模板缓存（按 `id|model` 去重 Promise），每次佩戴克隆模板；共享几何/材质释放时跳过，避免误释放模板。 |
| `src/v3/look-snapshot.js` | 离屏场景使用 `renderOnDemand`（不再空转）；快照直接用 WebGL 画布 `drawImage` 缩放到输出尺寸，只做一次 PNG 编码；去掉固定两帧等待。 |
| `src/v3/preload.js` | 空闲预加载改为调用 `warmXingyaAssets()`：解析基础模型 + 解码贴图 + 生成共享换装贴图（不建 WebGL 上下文）；首页已排期时伙伴页 `delay:0` 可提前触发，与场景共用同一 Promise。 |
| `src/components/Xingya3DAvatar.vue` | 实时舞台 `preserveDrawingBuffer:false`；接入场景池 `acquire/release`。 |
| `src/packageQuiz/companion/companion.vue` | 放大预览不再新建 `<Xingya3DAvatar>`：把首页同一个舞台节点搬到预览层并改为 300×360（关闭时还原），彻底避免第二个 WebGL 上下文/场景。 |

### A4. 优化前后同口径数字

#### 430×932

| 指标 | 优化前 | 优化后 |
| --- | --- | --- |
| 冷启导航→首帧 ready | 6644 ms | **3556 ms**（−46%） |
| 冷启到 4 个缩略图全部出图（步骤日志） | 9447 ms | **5188 ms** |
| 冷启 GLB/mask 请求次数（base / mask） | 2 / 2 | **1 / 1** |
| 冷启 `createImageBitmap` 解码 | 6 次 / 4579 ms | **3 次 / 111 ms** |
| 冷启 2048 贴图读取（getImageData / putImageData） | 4 / 4 次（59 / 17 ms） | **2 / 2 次（40 / 20 ms）** |
| 冷启 shader compile / link | 28 / 14 | **22 / 11** |
| 冷启主线程长任务 | 12 次 / 7019 ms（最大 1278） | **6 次 / 3228 ms**（最大 1525，含 SwiftShader 首次呈现） |
| 冷启快照 `toDataURL` | 4 次 / 909 ms | **2 次 / 220 ms** |
| 换上衣：click 同步阻塞 / 主舞台就绪 / 缩略图更新 | 210 / 3521 / 4561 ms | **180 / 1304 / 1314 ms** |
| 换上衣主线程长任务 / 2048 重算次数 | 5 次 / 4374 ms；染 2 次 | **1 次 / 1282 ms；染 1 次** |
| 试穿 GLB 头饰：缩略图更新 / 整步步骤耗时 | 1901 ms / 2674 ms | **360 ms / 815 ms** |
| 放大预览就绪 | 4473 ms | **42 ms** |
| 预览新增 WebGL 上下文 / shader compile | +1 个 / 16 compile、8 link | **0 / 0** |
| 预览长任务 | 3 次 / 4312 ms | **1 次 / 414 ms** |
| SPA 切页再进入就绪 / 新建上下文 / shader | 3876 ms / +1 / 16 compile、8 link | **27 ms / 0 / 0** |
| 同 context 刷新就绪 / 长任务 | 7199 ms / 11 次 8284 ms | **2871 ms / 4 次 3201 ms** |
| 答题页头像出图 | 1231 ms | **170 ms** |

#### 375×812

| 指标 | 优化前 | 优化后 |
| --- | --- | --- |
| 冷启导航→首帧 ready | 13378 ms（本次 SwiftShader 波动偏大） | **3389 ms** |
| 冷启到缩略图全部出图（步骤日志） | 15895 ms | **5019 ms** |
| 冷启 base / mask 请求次数 | 2 / 2 | **1 / 1** |
| 冷启 `createImageBitmap` 解码 | 6 次 / 2372 ms | **3 次 / 99 ms** |
| 冷启 2048 贴图读取（get / put） | 4 / 4 次（66 / 21 ms） | **2 / 2 次（34 / 10 ms）** |
| 冷启 shader compile / link | 28 / 14 | **22 / 11** |
| 冷启主线程长任务 | 11 次 / 13837 ms（最大 7738） | **5 次 / 3054 ms**（最大 1404） |
| 冷启快照 `toDataURL` | 4 次 / 994 ms | **2 次 / 223 ms** |
| 换上衣：click 阻塞 / 主舞台 / 缩略图 | 17 / 3370 / 4278 ms | **13 / 1270 / 1286 ms** |
| 换上衣长任务 / 2048 重算次数 | 4 次 / 4078 ms；染 2 次 | **1 次 / 1252 ms；染 1 次** |
| 试穿 GLB 头饰：缩略图更新 / 整步耗时 | 1798 ms / 2579 ms | **569 ms / 842 ms** |
| 放大预览就绪 | 4235 ms | **35 ms** |
| 预览新增 WebGL 上下文 / shader | +1 / 16 compile、8 link | **0 / 0** |
| SPA 切页再进入就绪 / 新建上下文 / shader | 7429 ms / +1 / 16 compile、8 link | **31 ms / 0 / 0** |
| 同 context 刷新就绪 / 长任务 | 6190 ms / 10 次 8001 ms | **2607 ms / 5 次 3114 ms** |
| 答题页头像出图 | 1448 ms | **76 ms** |

补充：
- `preview` 仍统计到 1 次约 400 ms 的长任务，是场景从 327×327 切到 300×360 时 `ResizeObserver` 触发一次 `renderer.setSize` + 首帧重排；不再有新建上下文/着色器编译。
- 冷启仍保留 2 个上下文（主舞台 + 缩略图离屏快照场景），这是缩略图不闪烁的现有架构；预览与切页已不再新增上下文，整段会话新增上下文从 4 个降为 2 个。
- 375 优化前冷启 13.4s 属 SwiftShader 环境抖动（同构建 430 为 6.6s）；即使按 430 的更优基线比较，首帧与长任务仍显著下降。

### A5. 验证

- `npm run test:xingya`：**74/74 pass**（`tests/xingya-*.test.js`；含 8 头饰、20 配饰、脸部互斥、头像缓存键、收藏 3D、穿戴/经济、look 适配/迁移）。
- `npm run build:h5`：成功，产物 `dist/build/h5`（`build:h5` 后已还原 `src/static/quiz/manifest.json`）。
- 浏览器断言 `reports/dev/xingya-perf/assert.mjs`：430×932 **PASS**、375×812 **PASS**（`assert-results.json`，截图在 `shots/`）：
  - 冷启/换装缩略图 4 个全部出图，无 console error；
  - 预览层复用同一 `<canvas>`（`stageCanvasesInPreview=1`，`created/active` 不变），关闭后舞台回到伙伴页；
  - 8 件头饰：全部加载出网格、嫩芽隐藏、`helm-diver` 时 `hairVisible=false`、其余 `true`；
  - 20 件配饰：全部按槽位加载出网格；
  - 答题页挂件头像正常显示快照；
  - 收藏页 v1.1 3D 陈列 4 张卡（8 张 v1.1 资源引用）无破图、无 2D 对照、未获得仍为通用星印。
- 视觉截图核对：伙伴页主立绘、放大预览、答题页、收藏页与优化前一致。

---

## B. 发色可行性（只读评估，未提交任何 B 代码）

### B1. 现状核查

- `xingya-base.glb`（1,440,768 B）：
  - 1 个节点 `Mesh` / 1 个 mesh / **1 个 primitive** / **1 个材质**（MeshStandardMaterial，无独立头发材质）；13,188 顶点、18,824 三角面；属性仅 `POSITION / NORMAL / TEXCOORD_0`；无 skin、无 animation。
  - 3 张贴图均为 2048×2048 JPEG（diffuse / ORM / normal）。`xingya-mask.png`（60,618 B）同为 **2048×2048**。
- `xingya-mask.png` role 像素占比（近似）：role 0 = 39.48%，role 1 coat = 48.20%，role 2 pants = 3.46%，role 3 boots = 7.81%，role 4 iris = 1.04%。
- 头发与脸/皮肤共用同一个 UV 岛（face 岛内，脸右上/下方深棕区域），属于 **role 0**，与皮肤、背景未区分；**没有独立 UV 区域、没有独立材质/节点/mesh**。按颜色阈值可在 face 岛内稳定提取头发像素（约 8.7 万像素，约占 role 0 的 5%），但全图其他岛边缘存在少量棕色噪点，需要限定 face 岛 ROI/连通域清理后写入新 role。
- 现有发色能力：
  - 2D 货架已有 8 个发色 `hc-*`（`src/utils/partnerCatalog.js` `HAIR_COLORS`，含名称/价格/CSS filter）、`WARDROBE_SLOTS` 已包含 `hairColor`、`layerMerge/normalizeCompanionOutfits` 会保留 `companionOutfits.layers.hairColor`、`layerOwnedBy` 支持发色拥有判断。
  - **3D 链路未接发色**：`layersToLook` 的主题槽位没有 `hairColor`，`look-adapter` 不把它写进 3D look；`XingyaScene` 没有任何 hairColor 处理；`resolveLook` 不认识 `hairColor`（因不在 `SLOT_ORDER` 中目前会原样透传，但 `layersToLook` 不会带入）。
  - 缓存键已预留：`avatar-cache-key.js` 的 `OUTFIT_SLOT_ORDER` 已包含 `hairColor`；只要把 hairColor 放进 3D look，`lookSignature` / `lookSnapshotKey` 会自动区分缓存并使答题页头像缓存失效。
- 头饰/潜水盔与头发：
  - 8 头饰都通过 `headwearVisibility()` 隐藏 `sprout`；`helm-diver` 额外 `suppressVisualSlots:['hair']`，返回 `hidden=['hair','hairFront','hairBack','sprout']`。
  - 但 v1 基础模型是单 Mesh（节点名 `Mesh`），`syncSproutVisibility()` 按 `hair/hairFront/hairBack` 节点名查找 **找不到任何节点**，因此“隐藏头发”在 v1 3D 中目前实际是 no-op；潜水盔下头发不可见是靠头盔外壳几何遮挡。8 头饰的 placement/高度/顶部安全区、嫩芽显隐、潜水盔清 `glasses/mask/ear` 互斥逻辑均与头发着色无关。

### B2. 可选方案对比

| 方案 | 做法 | 包体 | 首帧 | 换发色延迟 | 缓存/显存 | 8 头饰 / 潜水盔影响 | 风险 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **① 新增 mask role=5 + 着色器 tint（推荐）** | 离线把 face 岛头发像素写入 `xingya-mask.png` 新 role 5；运行时从已加载蒙版生成一张头发遮罩贴图（可从 2048 降到 1024 R8/灰阶，或仅裁 face 岛），克隆材质 `onBeforeCompile` 注入 `uHairMask / uHairColor / uHairStrength`，在 `map_fragment` 后按遮罩替换头发颜色；默认 strength=0 像素不变。 | 仅 mask PNG 改动，预计 ±几 KB～十几 KB；不新增 diffuse/GLB | 无新增网络；首帧多一张 ≤1MB 遮罩纹理上传 + 1 次纹理采样；shader 仍复用同一 program（不加变体） | **即时**：只改 uniform（<1ms），无需重染色/重传 2048 贴图 | 主舞台/快照/预览共享同一遮罩与 program；缓存键已含 hairColor；快照只需按新 signature 重渲（与换上衣同量级）；不增加 2048 贴图显存 | 无逻辑影响；`her` 仅改颜色不影响帽位/嫩芽/互斥。潜水盔：因 v1 隐藏头发本是 no-op，需目测确认头盔壳外无发色露出（如头盔有开口需再评估） | 需要离线蒙版产物与一次视觉复验；着色公式需调亮银/浅色避免发丝层级丢失 |
| ② 烘焙多套 diffuse | 每个发色烘焙一张 2048 diffuse（JPEG ≈0.26MB/套，8 色约 2.1MB），或按需懒加载 | +约 2MB（8 色；懒加载则首次换色再下 0.26MB） | 默认色不变；若预加载全部则增加首帧带宽/解码 | 切换需加载/解码 2048 JPEG 或复用缓存 + 上传 16MB 贴图，约 50–250ms（真机），且与上衣染色正交组合爆炸 | 每张 2048 贴图 CPU+GPU 各约 16MB；LRU 2–3 张已 64–96MB，低端机压力大；快照需同步加载对应贴图 | 不改变头饰逻辑；潜盔同样需目测 | 包体、显存、缓存组合与换装延迟都最差；且与现有上衣染色（覆盖 role1）需要叠加，方案复杂 |
| ③ 独立头发 mesh + 独立材质 | 从单网格拆出头发几何/UV 岛，新 GLB 增加第二 primitive/材质 | GLB 略增（新材质/节点，几何总量不变）+ 若独立材质 | 多 1 个 draw call、多 1 个 shader 变体（首次编译略增） | 改材质颜色/贴图即可，即时（或独立小贴图） | 不新增 2048 贴图；快照缓存键同上 | 能真正实现 `hair/hairFront/hairBack` 节点隐藏（潜水盔逻辑终于生效），但需重做头饰拟合/安全区与潜水盔壳外穿出复验 | 美术拆分/UV 重排/新 GLB 流程，改动最大、回归面最广 |

### B3. 推荐方案与理由

**推荐方案 ①：新增 mask role=5 + shader tint**。

理由：
1. 满足“发色即时生效”：发色只改材质 uniform，不重算 2048² 像素、不重传大贴图；主舞台与缩略图快照共享同一 look/遮罩。
2. 包体与显存几乎不变（mask 改动 ≤ 几 KB；遮罩纹理可降采样到 1024 或裁 face 岛，仅 ~0.25–1MB），远优于多套 diffuse（+2MB、显存与加载成本高）。
3. 默认不选发色时 `uHairStrength=0`，像素与当前完全一致，零视觉回归；不碰 GLB 与头饰逻辑。
4. 缓存键、2D 发色商品/拥有逻辑、look 持久化均已存在，接入面小。
5. 独立头发 mesh 可留作后续版本（若要做潜水盔真实隐藏头发、换发型），当前不做。

### B4. 改动清单（方案 ①）

1. **资产（离线）**：在 face 岛 ROI 内按颜色 + 连通域生成头发蒙版，把 `xingya-mask.png` 对应像素写为 role 5（R=5），重新导出并核对 role1–4 不变；记录新 PNG 大小/SHA256。
2. **`src/v3/base-cache.js`**：加载 mask 后由 role 5 生成头发遮罩纹理（建议 1024 或 face 岛裁切 + `flipY/wrap` 对齐 diffuse，`NoColorSpace`）；暴露给克隆材质。
3. **`src/v3/base-cache.js` 材质克隆**：为克隆的 avatar 材质挂 `onBeforeCompile`（注入 uniform 与 `map_fragment` 后的 tint 逻辑），设置 `customProgramCacheKey` 复用同一 program；`userData.xingyaHairUniforms` 记录 uniform 引用。
4. **`src/v3/scene.js`**：`setLook` / 新增 `applyHairColor()` 根据 `look.hairColor` 查 `HAIR_COLORS` 的 hex，写入本场景各 avatar 材质的 `uHairColor/uHairStrength/uHairMask`；无发色/无效 id 时 strength=0；切换只需改 uniform，不触发 `needsUpdate`。可选支持 `helm-diver` 时把 strength 归 0 或维持（视复验结果）。
5. **`src/v3/look-adapter.js`**：`adaptLayers` 增加 `hairColor` 透传（校验 `layerOwned`/合法 `hc-*`，无值不写）；`resolveLook` 保留合法 `hairColor`（不加入 `SLOT_ORDER`，避免被当渲染槽）。
6. **`src/v3/look-snapshot.js` / `avatar-cache-key.js`**：缓存键已含 `hairColor`，无需改键格式；验证 `outfitHash` 实际把 hairColor 纳入（`partnerCatalog` 合法 id → hex 变化必须产生不同 key）；`AVATAR_RENDER_VERSION` 可不升，因为无发色时输出不变；建议给新增参数补 1–2 条单测（签名/缓存键含 hairColor、无发色 key 不变）。
7. **`src/packageQuiz/companion/companion.vue`**：货架 `hairColor` 行已有数据但需确认 3D 模式下彩色色块/选中态/拥有逻辑正常（若 `hairColor` 色块在 3D 货架被过滤需补显示）；试穿/穿戴走既有 `wearLayer`。

### B5. 工作量估算

- 离线蒙版生成 + 人工目检发色区域（含发丝/耳朵边缘）：0.5 人日。
- 资产接入 + shader tint + base-cache/scene/adaptLayers + 货架确认：1–1.5 人日。
- 缓存键/单测 + 8 头饰与潜水盔 430/375 视觉回归 + 缩略图/答题页/收藏回归：0.5–1 人日。
- 合计约 **2–3 人日**（不含独立头发 mesh/换发型；若走方案 ③ 需美术拆分 + 拟合回归，约 5–8 人日）。
- 风险点：浅色/银色发色需单独调 tint 亮度曲线；潜水盔需截图确认壳外无头发露出。
