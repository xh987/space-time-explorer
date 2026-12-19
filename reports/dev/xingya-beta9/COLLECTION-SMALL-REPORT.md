# beta.9 收藏页：详情实时 3D 修复 + 列表小厚卡改造报告

- 分支：`feat/xingya-beta9`（基线 `bdc72ac`）
- 版本：未改（仍为 `2.1.5-beta.4 / 2018`），未 push、未打包
- 改动文件：
  - `src/packageQuiz/collection/collection-live-viewer.js`：动态 canvas 内联铺满；模型包围盒/相机/NDC/像素采样诊断钩子
  - `src/packageQuiz/collection/collection.vue`：移除顶部大卡区域；列表小厚卡五列网格；修复 `:deep(.collection-object-canvas)`；详情保持现有 420rpx 大图舞台（尺寸等设计稿）
  - `src/packageQuiz/collection/CollectibleSmallCard.vue`（新增）：列表小厚卡组件
  - `src/packageQuiz/collection/CollectionObjectImage.vue`：列表 IntersectionObserver 懒加载；详情仍立即加载
  - `tests/xingya-beta8-collection3d.test.js`：更新“大卡移除/小厚卡替换”断言
  - `tests/xingya-beta9-collection-small.test.js`（新增）：小厚卡规格 + 实时 3D 画布修复源码断言
  - `reports/dev/xingya-beta9/collection-small-verify.mjs`：430/375 浏览器验证脚本
  - `reports/dev/xingya-beta9/collection-small-results-small.json`、`collection-before-live.json`、`collection-small-shots/`

## A. 详情实时 3D 修复

### 复现（beta.9 发布 H5 归档）

- 产物：`/tmp/beta9-release-h5/h5`（共享盘 `xingya-h5-beta9-5ca52c0.tar.gz`，SHA256 `5a91b658…8e20`）。
- 路径：收藏页 → 点开已拥有的「燧石火种」→ 开启「实时 3D（实验）」。
- 用户截图宽 1079px（约 360 CSS 宽 × DPR3）；用 375×812、DPR3 复现出一致现象：模型放大到约 2 倍，向右下方偏移并溢出弹层、文字被压住，看似错位/裁切。

修复前实测（`collection-before-live.json`，375×812 DPR3，his-001）：

| 项目 | 修复前 |
| --- | --- |
| 详情舞台 / 槽位 `.collection-live-slot` | 210×210，rect `(82.5, 210.36, 210, 210)` |
| canvas CSS rect / 计算宽高 | **420×420**，`computedWidth/Height = 420px`，`display = inline` |
| canvas 缓冲区 attr | 420×420（`setPixelRatio(min(DPR,2)) = 2`） |
| canvas 内联 style | `null`（完全靠 CSS 规则，但规则未命中） |
| 弹层 rect / overflow | `(47.5, 194.36, 280, 423.28)` / visible；canvas 右下角到 `(502.5, 630.36)`，超出弹层右/下边界 |
| WebGL 上下文 | 创建成功 `created=1`，不是黑屏 |
| 视觉结果 | 模型本身渲染正常，但整体按 2 倍尺寸贴槽位左上角渲染，视觉上模型放大并偏到右下、溢出弹层 |

### 根因

不是相机、模型包围盒或 WebGL 上下文问题（相机参数与模型映射未动，投影/采样均正常）：

- `collection.vue` 里用 `<style scoped>` 写的是 `.collection-live-slot :deep(canvas) { width:100% !important; height:100% !important; display:block; }`。
- uni-app H5 编译模板时会把 `.vue` 模板中的 `<canvas>` 标签改写为 `uni-canvas`，因此 scoped 编译结果实际是 `.collection-live-slot[data-v-xxx] uni-canvas { … }`。
- 实时查看器是 `document.createElement('canvas')` 动态创建的原始 `<canvas class="collection-object-canvas">`，不是 `<uni-canvas>`，该规则永远不命中。
- 于是 canvas 没有任何 CSS 尺寸约束，按绘图缓冲区尺寸（逻辑尺寸 × `pixelRatio`，最多 2 倍）作为 CSS 像素尺寸展示。DPR=1 的桌面测试环境里 241×241 缓冲区刚好等于槽位 241px，问题被掩盖；真机 DPR 2.75/3 时缓冲区为 2 倍（210→420），canvas 变成 420 CSS px，模型放大 2 倍且画布中心落在原槽位右下角，导致截图中的偏右下/溢出/裁切。

### 修复

- `collection-live-viewer.js` 在创建 canvas 时显式内联约束：`display:block; width:100%; height:100%; pointer-events:none`，不再依赖模板 scoped 编译选择器。
- `collection.vue` 深选择器改为按类名匹配真实的动态 canvas：`.collection-live-slot :deep(.collection-object-canvas)`。
- 增加诊断/验收钩子（与头像 `window.__xingya3d` 同类）：`window.__collection3dDebug()` 返回 canvas/槽位尺寸、相机、模型包围盒、NDC 投影范围、渲染统计；`window.__collection3dSample()` 返回实际像素采样（非空比例/亮度/内容包围盒/是否贴边/GL 错误）。
- 详情布局未改尺寸（仍为 420rpx 大图舞台，等设计稿），仅修复实时 3D 渲染；详情静态图仍使用 768。

### 修复后验证（4 件已获得藏品 × 430/375，`collection-small-results-small.json`，failures=0）

- 430×932 DPR2：canvas CSS `240.8×240.8` 与槽位 `240.8×240.8` 一致；缓冲区 `482×482`（2×）；`display:block`。
- 375×812 DPR3：canvas CSS `210×210` 与槽位一致；缓冲区 `420×420`（2×）；`display:block`。
- 相机：`fov=35`、`aspect=1`、`near=0.05`、`far=100`、`yaw=-18°`、`pitch=11°`、`roll=0°`；位置/距离与 `collection-object-map.json` 规范一致（如 his-001 规范距离 6.01821，实际 6.0182）。
- 模型包围盒/投影/像素采样：

| 藏品 | 包围盒 size | NDC 范围 [minX,maxX]×[minY,maxY] | 像素非空比例 / 平均亮度 | 内容包围盒中心 (x,y) / 贴边 |
| --- | --- | --- | --- | --- |
| 燧石火种 his-001 | [2.1512, 2.4, 1.045] | [-0.6675, 0.6312] × [-0.78, 0.6501] | 16.8% / 134.0 | (0.512, 0.509) / false |
| 竹简 his-005 | [2.2552, 2.4, 0.4531] | [-0.6644, 0.6978] × [-0.78, 0.7118] | 39.9% / 154.3 | (0.517, 0.494) / false |
| 指南针 his-009 | [2.0667, 2.4, 0.344] | [-0.6161, 0.6535] × [-0.78, 0.7317] | 27.5% / 154.2 | (0.520, 0.516) / false |
| 炼金瓶 che-020 | [1.3969, 2.3946, 1.3969] | [-0.5141, 0.4424] × [-0.78, 0.6384] | 13.3% / 93.1 | (0.498, 0.495) / false |

（430 与 375 数值一致，仅像素采样因缓冲区尺寸略有小数差异；均无黑屏、无贴边裁切、模型居中。）

- 开关开合与释放（两个视口均通过）：
  - 打开详情静态：0 canvas、实验开关文案「实时 3D（实验）」，不请求 GLB，静态图 `detail-768` 768px。
  - 开启：单 canvas、槽位 `is-ready`、加载 1 次对应 GLB、创建 1 个 WebGL 上下文、静态图隐藏。
  - 关闭开关（首件）：canvas 0、槽位移除 `is-ready`、静态图恢复显示、上下文 `lost` +1、文案恢复。
  - 再次开启：canvas 1、`created` +1。
  - 关闭弹层（实时开启中）：canvas 0、live 槽位 0、上下文 `lost` +1、GLB 不重复加载。
  - 4 件全部完成：总共 `created=5`、`lost=5`，结束后页面 canvas 0、槽位 0；无 console error。

## B. 收藏列表小厚卡

### 实现与实测

- 顶部「3D 藏品陈列」大卡区域整体移除：修复前 `collection-showcase=1`、4 张 `.card-object`、首格 75×136；修复后 showcase/card-object/文案均 0，列表页面不再引用 `CollectibleCard`（卡壳参考文件保留，详情大厚卡尺寸等设计稿）。
- 新组件 `CollectibleSmallCard.vue`：外层 124.4×140rpx；正面 124.4×136rpx（圆角 15rpx）；开窗 108.4×112rpx（圆角 10rpx）；3 层 `.sc-sheet` 纸坯偏移 1.33 / 2.67 / 4rpx（总厚 4rpx）；未获得统一星印 `locked.webp`，不露真实名称/编号/轮廓。
- 网格五列 `repeat(5, 124.4rpx)`，行距 `row-gap: 12rpx`；名称 24/30rpx 单行省略；品质 22/28rpx；整格 140 + 6 + 30 + 2 + 28 = 206rpx。

实测（430×932 DPR2 / 375×812 DPR3）：

| 指标 | 430 实测 | 430 期望 | 375 实测 | 375 期望 |
| --- | --- | --- | --- | --- |
| 列数 / 每区行数 | 5 / 20 | 5 | 5 / 20 | 5 |
| 卡宽 | 71.31px | 71.32px (124.4rpx) | 62.19px | 62.2px (124.4rpx) |
| 正面高 / 含厚高 | 77.97 / 80.27px | 77.97 / 80.27px | 68 / 70px | 68 / 70px |
| 开窗 | 62.14×64.2px | 62.15×64.21px | 54.19×56px | 54.2×56px |
| 开窗居中偏移 | 4.59 / 6.88px | 4.59 / 6.88px | 4 / 6px | 4 / 6px |
| 外壳 / 开窗圆角 | 8.6 / 5.73px | 8.6 / 5.73px | 7.5 / 5px | 7.5 / 5px |
| 三层纸坯偏移 / 总厚 | 0.76 / 1.53 / 2.29px | 0.76 / 1.53 / 2.29px | 0.66 / 1.34 / 2px | 0.67 / 1.34 / 2px |
| 名称字号/行高（省略） | 13.76 / 17.2px | 13.76 / 17.2px | 12 / 15px | 12 / 15px |
| 品质字号/行高 | 12.61 / 16.05px | 12.61 / 16.05px | 11 / 14px | 11 / 14px |
| 整格高度 | 118.09px | 118.11px (206rpx) | 103px | 103px (206rpx) |
| 行距 | 6.91px | 6.88px (12rpx) | 6px | 6px (12rpx) |
| 列距均衡 | 4.61px ×4 等距 | 五列均衡 | 4.01px ×4 等距 | 五列均衡 |

- 图片与懒加载（列表）：
  - 100 格初始只渲染/加载 35 格（视口附近），远端化学区 20 格加载数为 0；逐区滚动后 100/100、化学区 20/20，证明按需懒加载生效。
  - 列表请求：4 件已获得映射藏品仅请求 `images/list-256/{id}.webp`（naturalWidth=256）；`detail-768` 请求 0；收藏类 GLB 请求 0（仅应用壳公共 `static/xingya-base.glb`，与收藏无关）；`static/collect/*.webp` 旧图请求 0；未获得真实图片请求 0。
  - 96 个未获得格统一使用 `assets/list/locked.webp`，名称显示「未发现」，aria/文本无真实名称/编号，与已获得混排时无轮廓泄露。
- 列表零 canvas：列表态页面 canvas 0、`.collection-live-slot` 0、`.small-card canvas` 0。
- 详情：静态图 768px；实时 3D 时页面仅 1 块 canvas；关闭弹层后 canvas/槽位 0、上下文释放。

## 验证命令与结果

- `npm run test:xingya`：**106 tests / 106 pass / 0 fail**（原 103 + 新增 3 条 collection-small 用例；beta8 大卡用例已更新）。
- `npm run build:h5`：构建成功，`dist/build/h5`，attach-pwa 回填 `5d433e11`（已恢复 `src/static/quiz/manifest.json` 无 diff）。
- `node reports/dev/xingya-beta9/collection-small-verify.mjs --port 8959`：430×932 DPR2、375×812 DPR3 全部断言通过，`total failures=0`，无 console error。
- 历史脚本说明：此前 B01–B10 的验证脚本按旧“顶部四张大卡”布局编写；列表改造后以本次 `collection-small-verify.mjs` 与 `restart-verify.mjs` 为准。

## 截图（`reports/dev/xingya-beta9/collection-small-shots/`）

- 修复前（DPR3 复现/旧列表）：`before-375x812-dpr3-live-his-001.png`、`before-430x932-list.png`
- 修复后列表：`small-430x932-list.png`、`small-375x812-list.png`
- 修复后详情静态/实时：
  - `small-430x932-detail-static-his-001.png`
  - `small-430x932-detail-live-{his-001,his-005,his-009,che-020}.png`
  - `small-375x812-detail-static-his-001.png`
  - `small-375x812-detail-live-{his-001,his-005,his-009,che-020}.png`
