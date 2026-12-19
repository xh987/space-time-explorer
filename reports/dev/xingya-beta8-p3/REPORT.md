# beta.8 Phase 3 接入报告（旅途收藏 3D v1.1）

- 分支：`feat/xingya-beta8`（沿用 Phase 1/2 分支，未 push、未合并 `main`、未打包）
- 接入包：`/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/xingya-collection-3d-v1.1.zip`
- 校验：7,383,565 B，sha256 `4c91dddf93ebcee1fbfe59901bf8c47dcc75e3a13ad92e05b26f2b2938a9ee0b`（与给定值一致）
- 口径：厚卡外壳保留，卡内只放 3D 形象，不做 2D 对照；未获得统一通用星印；实时 3D 默认关闭，先接静态 286 / 512 WebP，详情弹层保留实验开关。

## 一、资源入库

- `src/static/collection-3d/v1.1/assets/list/<model>.{webp,png}`：286×286 透明列表图（bamboo / compass / achievement / locked）
- `src/static/collection-3d/v1.1/assets/rendered/<model>.{webp,png}`：512×512 详情图（bamboo / compass / achievement / locked）
- `src/static/collection-3d/v1.1/models/<model>.glb`：4 件 GLB（字节数与包内清单一致：bamboo 405,640 / compass 758,144 / achievement 652,932 / locked 283,292）
- 校验：所有 WebP 均为 RIFF/WEBP VP8X 且带 alpha 位；PNG 宽高与 WebP 对应一致；GLB 头 `glTF` v2 且长度与文件字节数一致。

## 二、接入实现

### 1. 映射与回退（`object-assets.mjs` / `CollectionObjectImage.vue`）
- 100 件收藏池仅重映射两件：`his-005` → 竹简 `bamboo`、`his-009` → 指南针 `compass`；其余 98 件保持原 `item.asset`（旧 2D），不出现空白、不误标待建模。
- `challenge_star_300` → 成就星章 `achievement`，仅作独立成就陈列，不在 100 件收藏池内；不写入 `companionCollection.owned`。
- 未获得状态一律返回通用星印（`locked` 列表 / 详情图 → PNG → 占位图），`glbUrl=null`、`liveEligible=false`，不会泄露真实藏品图、名称或模型。
- 已获得映射件按上下文取 `assets/list`（286）或 `assets/rendered`（512）WebP，失败依次回退 PNG → 原 2D（如有）→ `/static/collect/placeholder.webp`；旧 2D 失败后跳过旧图直接用占位。

### 2. `collection.vue` 五列网格与详情弹层
- 网格与详情的 `<image>` 全部替换为 `CollectionObjectImage`；列表锁 `?`、锁定态降不透明度、残片数量角标、兑换按钮与原有兑换逻辑不变，未改存档结构。
- 详情弹层默认展示 512 静态 WebP；打开弹层时不请求任何收藏 3D GLB、不创建 canvas。
- 详情弹层保留 H5 实验开关「实时 3D（实验）」，仅对已拥有且可实时渲染的映射藏品（`his-005` / `his-009`）显示：
  - 默认关闭；点开后在弹层内用独立动态 chunk 加载本地 GLB（`collection-live-viewer.js`，Three.js `WebGLRenderer`）；
  - 加载时保留静态图，成功后替换为 canvas，再渲染一次完成缩放；失败/超时/WebGL 上下文丢失自动回落静态图；
  - 关闭详情、页面 hide / unmount 时 `close()` / `destroySharedCollectionViewer()` 释放 canvas 与渲染器，不残留。
- 未获得详情、98 件旧件详情不显示实验开关；`challenge_star_300` 不占收藏详情入口。
- 去掉 `old-artifact` 旧 2D 对照样式与无用选择器，页面无 2D/3D 对照按钮或旧对照节点。

### 3. 四张 3D 厚卡并列展示（`CollectibleCard.vue` + `card-shell.css`）
- 新增「3D 藏品陈列」区块，四张厚卡一起展示：竹简、指南针、挑战三百星、通用未获得星印。
- 卡片沿用包内 `card-shell.css`：`rotateX(7deg) rotateY(-22deg)` 固定机位、`data-fixed-view="7/-22/0"`、每卡 8 层 `.paper-sheet`、8px 总厚、8 层纸坯位移公式、圆角/描金/压纹/地面阴影均保持；未改角度、层数、厚度参数。
- 陈列卡与五列网格共用 `object-assets` 映射：未拥有/未达成时卡内只显示通用星印与 `未发现`（不泄露 `NO. HIS—005` 等真实编号），已拥有才展示对应 3D 藏品；`challenge_star_300` 达成态取自 `game.achievements`，不写 `companionCollection.owned`。
- 未获得时 `专属残片 x/y` 与锁样式沿用现有进度/隐藏逻辑；已解锁三卡以 512 透明单品图展示，颜色与对比按 v1.1 成图（无蒙灰滤镜）。
- 响应式：430 / 375 为 2 列 × 2 行（与包内 approved mobile 一致），桌面宽屏 4 列；容器 `overflow: hidden`，无横向滚动溢出。

### 4. 实时查看器（`collection-live-viewer.js` / `collection-glb-cache.js`）
- 参考包内 `h5-object-viewer.mjs` 移植到项目 Three.js 0.161：`fov 32 / distance 6.7 / X 8° / Y -28° / LinearToneMapping / 无自动旋转、无指针跟随`；透明背景、`SRGBColorSpace`、v1.1 灯光强度与曝光。
- 复用包内 `glb-cache` 的 4s 超时、AbortController、串行请求序号与 CacheStorage 缓存（缓存失败静默降级为网络请求）；仅 H5 动态 `import()`，小程序构建不含该 chunk / 无 three / 无 GLTFLoader。
- 真实 WebGL FPS/内存本轮未在真机验证（按要求后置）。

## 三、验证记录（真实输出）

| 校验 | 命令 | 结果 |
| --- | --- | --- |
| 单测 | `npm run test:xingya` | **73 / 73 pass**（新增 `tests/xingya-beta8-collection3d.test.js` 7 条：映射与 100 池、286/512 与逐级回退、未获得星印不泄露、成就独立边界、WebP/PNG/GLB 规格与字节数、厚卡参数与无 2D 对照残留、root 配置） |
| H5 构建 | `npm run build:h5` | 成功；产物含 `static/collection-3d/v1.1` 的 4 GLB、16 张图（WebP+PNG）及动态查看器 chunk |
| 小程序构建（附加回归） | `npm run build:mp-weixin` | 成功；产物 JS 无 `CollectionLiveViewer` / `GLTFLoader`；已还原构建改动的 `src/static/quiz`、`src/static/quiz/manifest.json` 与 `src/manifest.json`，`package-lock.json` 保持干净 |
| 浏览器实测 | Playwright + Chromium（SwiftShader），生产 H5，430×932 与 375×812 | **58 / 58 pass**，`consoleErrors=0`，`failedResponses=0` |

### 浏览器关键断言（430 / 375 各自通过）
- 初始未拥有：4 张厚卡全部为通用星印（`locked.webp`，`未发现`）；五列网格前 9 件只出现 `assets/list/locked.webp`，无 `/static/collect/his-*.webp` 泄露；锁 `?`、锁定态类、残片角标保留；收藏 3D GLB 请求 0、canvas 0。
- 已拥有（his-005 / his-009 / his-001 + 成就 `challenge_star_300`）：
  - 四卡顺序 `bamboo,compass,achievement,locked`，前三张标题「竹简」「指南针」「挑战三百星」，512 图加载成功（nw=512）；第四张「未发现」通用星印、`NO. ???`。
  - 四卡 `.card-rotor` 计算矩阵与 `DOMMatrix('rotateX(7deg) rotateY(-22deg)')` 逐项一致；每卡 8 个 `.paper-sheet`（共 32 个）且逐层 Z 位移不同；无 `.old-artifact`、无 2D/3D 对照按钮。
  - 430 布局 `rows=(23,362) (222,362) (23,633) (222,633)`；375 布局 `rows=(16,322) (190,322) (16,592) (190,592)`；页面 `scrollWidth-innerWidth = 0`，卡片均完整落在视口内。
  - 网格：竹简 / 指南针使用 286 新图（nw=286）；已拥有旧件燧石火种继续旧 2D `his-001.webp`（nw=192）；未获得三格均通用星印；网格无破图。
- 详情（指南针）：默认 512 静态图，实验开关显示「实时 3D（实验）」，无 canvas、无收藏 3D GLB 请求；点击实验开关后请求 1 次 `models/compass.glb`，显示单 canvas（430 为 110×110，375 为 96×96）、开关变「关闭实时 3D」、无横向溢出；点「知道了」后弹层与 canvas 移除、无残留且页面无溢出。
- 未获得详情：只显示 512 通用星印，实验开关不出现，3 个兑换按钮（通用换专属 3:1 / 专属兑换 24 / 通用兑换 72）保留。
- 未映射旧件详情（燧石火种）：显示旧 2D `his-001.webp`，无实验开关、无 canvas。
- 老存档边界：浏览/陈列/详情后 `companionCollection.owned = ['his-005','his-009','his-001']`，未写入 `challenge_star_300`，`fragments=42` 不变。

### 截图
- 430：`430-unowned-showcase.png`、`430-owned-showcase.png`、`430-owned-page.png`、`430-grid.png`、`430-detail-static.png`、`430-detail-live.png`、`430-detail-locked.png`
- 375：`375-unowned-showcase.png`、`375-owned-showcase.png`、`375-owned-page.png`、`375-grid.png`、`375-detail-static.png`、`375-detail-live.png`、`375-detail-locked.png`
- 断言明细：[browser-results.json](file:///workspace/space-time-explorer-rbcsle3h/reports/dev/xingya-beta8-p3/browser-results.json)

## 四、已知项 / 给测试的回归点

1. **陈列四卡为拥有态驱动**：空存档默认四卡都显示通用星印（不提前泄露）；拥有 `his-005`、`his-009` 且达成 `challenge_star_300` 时展示竹简、指南针、成就星章、通用星印四张 3D 卡。
2. **未获得不泄露**：任意未获得藏品在列表、详情、陈列中都只加载 `locked.webp/png`，不会预加载真实藏品图或 GLB。
3. **实时 3D 默认关闭**：默认不请求收藏 3D GLB、不建 canvas；仅在 H5 已拥有映射藏品详情中手动开启实验开关后才加载；未映射/未获得/未达成不提供开关。真机 FPS / 内存未验。
4. **老存档**：未改 `companionCollection` 结构；`challenge_star_300` 始终按 `game.achievements` 派生，不写收藏 `owned`；98 件旧藏品的 2D 资源与展示不变。
5. **厚卡参数**：`rotateX(7deg) rotateY(-22deg)`、8 层 `.paper-sheet`、8px 总厚（`--card-w:220px` 基座、纸层位移公式）均在 `card-shell.css` 中保留；移动端仅按容器缩放 `--card-w/--card-h`，不改角度与层数。`old-artifact` 对照样式已删除。
6. **构建产物**：`build:mp-weixin` 虽非本轮硬性要求，已做回归并通过；静态目录会复制 `collection-3d/v1.1` 资源（约 2.6MB），小程序无 3D 运行时代码；后续如包体敏感可按平台排除 GLB。
