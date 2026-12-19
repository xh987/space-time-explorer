# beta.9 详情页卡壳改回原版厚卡（440×640rpx 倾斜厚卡）报告

- 分支：`feat/xingya-beta9`（基线 `fcb7a3e`）
- 版本：未改（仍为 `2.1.5-beta.4 / 2018`）；未 push、未打包 APK
- 规范：共享盘 `xingya-collection-3d-v1.1/card-shell-v1-history.md` §2–§3，配合 `v1.1-visual-adjustment.md` 开窗/未获得材质
- 改动文件：
  - `src/packageQuiz/collection/collection.vue`：详情卡 DOM/样式改回原版倾斜厚卡；保留实时 3D 开关/释放、未获得通用星印、简介/残片/兑换逻辑
  - `tests/xingya-beta9-collection-small.test.js`：更新详情卡规格断言（440×640、8 层纸坯、2500rpx、7°/−22°、386×324、236×236、572×827、字号/省略/预编译色）
  - `tests/xingya-beta9-collection-map.test.js`：详情舞台断言由旧 `≥400rpx` 改为规格值 `236×236rpx`
  - `reports/dev/xingya-beta9/detail-shell-verify.mjs`（新增）：430/375 × DPR2/DPR3 浏览器断言与截图脚本
  - `reports/dev/xingya-beta9/compose-detail-compare.py`（新增）：改前/改后对比图合成脚本
  - `reports/dev/xingya-beta9/detail-shell-v1-results.json`、`detail-shell-v1-shots/`：验证结果与截图

## 一、规格实现

| 项目 | 规范 | 实现（`collection.vue`） |
| --- | --- | --- |
| 卡面 | 440×640rpx 竖卡，圆角 40rpx，边框 2rpx | `.cd-face` / `.cd-sheet`：`440×640rpx`、`border-radius:40rpx`、`border:2rpx solid`；正面 `translateZ(1.76rpx)` |
| 外层预留 | 约 572×827rpx | `.collection-detail-card { width:572rpx; height:827rpx }`，`overflow` 保持 visible；弹层宽 596rpx（左右 12rpx 内边距），`max-width:calc(100vw - 16rpx)` |
| 场景透视 | 2500rpx | `.cd-scene { perspective:2500rpx; perspective-origin:50% 42% }`；地面投影椭圆 `blur(33rpx)`、`rotate(-7deg)` |
| 固定机位 | `rotateX(7deg) rotateY(-22deg) rotateZ(0)` | `.cd-rotor` 唯一 transform，`transform-style:preserve-3d`，`top:46rpx; left:50%; margin-left:-220rpx`；不随指针/滚动变化 |
| 8 层纸坯 | 总厚约 16rpx，每层 Z −1.88rpx、X +1.14rpx、Y +1.58rpx | `v-for="sheet in 8"` + `:style="{ '--i': sheet }"`；`translate3d(calc(var(--i)*1.14rpx), calc(var(--i)*1.58rpx), calc(var(--i)*-1.88rpx))`；8×1.88 + 正面 1.76 ≈ 16rpx；纸色 `#e4dac8 / #d6cbb7 / #e8dfcf` 交替 |
| 开窗 | 386×324rpx，圆角 21rpx | `.cd-window`：`386×324rpx`、`border-radius:21rpx`、左右各 27rpx；v1.1 已解锁材质（暖象牙→学科浅底双向渐变、内白边 4rpx、内描边 11rpx、网格 10%、同心圆 45%、压印字 2.5%） |
| 舞台 | 236×236rpx，768 静态图同尺寸 | `.collection-detail-img.collection-detail-stage { width:236rpx; height:236rpx }`；768 静态图、236×236rpx 实时槽位与 canvas 完全重合 |
| 卡内信息 | 学科/稀有度、名称、编号；名称单行省略；文字 ≥20rpx | `.cd-subject` 22rpx、`.cd-rarity` 20rpx、`.cd-name` 30/44rpx（`nowrap + hidden + ellipsis`）、`.cd-title-mark` 22rpx、`.cd-bottom-rarity` 22rpx、`.cd-serial` 20rpx 且 `aria-hidden="true"`；已获得显示 `NO. HIS-001`，未获得显示 `NO. ??????` |
| 卡下信息 | 简介、残片进度、兑换按钮、实时开关 | 保留 `.collection-live-toggle`、`.collection-detail-intro`、`.collection-detail-frags`、`.collection-detail-actions`、已拥有「知道了」；移除卡下重复的名称/元信息 |
| 未获得 | 独立灰纸/灰窗、通用星印、不泄露 | `.is-locked` 灰纸 `#efebe3→#d8d2c6`、灰窗 `#e7e3db→#d5d0c6`、边框 `rgba(112,112,101,.20)`、网格 20%、同心圆 55%、压印 12% `#7f7d73`；对象 `opacity:.52; grayscale(.85)`；名称「未发现」、编号 `NO. ??????`、通用星印 512、无实时 3D/GLB |
| 颜色编译 | 正式端不用 `color-mix()` | 5 学科 × 8 个开窗/装饰变量 + 5 稀有度 × 6 个边框/箔光变量全部预先写成固定 `rgba()/hex` |

未改动：`CollectibleSmallCard.vue`（列表小厚卡）、100 件映射 `object-assets.mjs`、相机 `-18°/+11°`（fov35 / 近 .05 / 远 100）、`collection-live-viewer.js`、兑换规则与数据。

## 二、验证命令与结果

| 命令 | 结果 |
| --- | --- |
| `npm run test:xingya` | **112 tests / 112 pass / 0 fail** |
| `npm run build:h5` | 构建成功 `dist/build/h5`（含 `check-quiz`、`build-quiz-assets`、`uni build`、`attach-pwa`）；`src/static/quiz/manifest.json` 已恢复，无 diff |
| `node reports/dev/xingya-beta9/detail-shell-verify.mjs --port 8965` | 4 组合全部 `failures=0`、无 console error |

### 2.1 四组合几何实测（`detail-shell-v1-results.json`）

| 指标 | 430×932 DPR2/DPR3 | 375×812 DPR2/DPR3 | 规格换算 |
| --- | --- | --- | --- |
| 外层 `.collection-detail-card` | offset 328×474（rect 327.94×474.14） | offset 286×414（rect 286×413.5） | 572×827rpx |
| 卡面 `.cd-face` | offset 252×367（投影框 238×377.02） | offset 220×320（投影框 207.56×328.8） | 440×640rpx |
| 卡面圆角 / 边框 | 22.93px / 1px（2rpx≈1.15px，设备像素取整） | 20px / 1px（2rpx=1px） | 40rpx / 2rpx |
| 场景透视 | 1433.33px，origin 163.97/199.13 | 1250px，origin 143/173.66 | 2500rpx，50% 42% |
| rotor transform | `matrix3d(0.927184, -0.0456531, 0.371814, …, 0.920273, 0, 0, 0, 0, 1)` | 同左 | 与 `rotateX(7deg) rotateY(-22deg) rotateZ(0deg)` 序列化完全一致 |
| 8 层纸坯位移 | 第 1 层 `(0.6537, 0.9059, -1.0779)`，第 8 层 `(5.2295, 7.2477, -8.6229)` | 第 1 层 `(0.5701, 0.7901, -0.94)`，第 8 层 `(4.5606, 6.3206, -7.52)` | i×(1.14, 1.58, −1.88)rpx |
| 卡面+纸坯总包围盒 | right 345.88 > faceRight 337.56；bottom 552.45 > faceBottom 544.9 | right 301.64 > faceRight 294.39；bottom 481.28 > faceBottom 474.69 | 右侧/下侧纸边露出且全部在外层预留框内 |
| 开窗 | 221×186，圆角 12.04 | 193×162，圆角 10.5 | 386×324rpx，圆角 21rpx |
| 舞台 / 静态图 | 135×135；768×768，矩形与舞台一致 | 118×118；768×768，矩形与舞台一致 | 236×236rpx |
| 弹层 | 341.7×647.28，x=44.14，right=385.84，bottom=789.64 | 298×564.78，x=38.5，right=336.5，bottom=688.39 | 均在视口内，横向 scrollW=clientW |
| 卡内字号 | 22 / 20 / 231 / 30 / 22 / 22 / 20 rpx | 同左 | 全部 ≥20rpx |

- 倾斜后不裁切：卡面、8 层纸坯、rotor、地面投影的轴对齐包围盒全部落在外层 572×827rpx 内；外层左右各距弹层 12rpx；弹层横向无溢出。
- 详情弹层可滚动：`overflow-y:auto`；375/430 内容实际高度 565/647px（小于 94vh）。验证时临时把 `max-height` 压到 45vh 触发真实溢出，滚轮后 `scrollTop` 达到 193/221px、底部「通用兑换」按钮完整进入可视区，`scrollWidth=clientWidth`，随后恢复样式。

### 2.2 实时 3D（4 件已获得藏品 × 4 组合）

| 藏品 | canvas 布局 | 像素缓冲（DPR2/DPR3 均 min(DPR,2)=2） | canvas 投影框 = 舞台/槽位 | 采样非空占比 / 平均亮度 |
| --- | --- | --- | --- | --- |
| 燧石火种 his-001 | 430:135×135 / 375:118×118 | 430:270×270 / 375:236×236 | 430:125.78×140.86 / 375:109.7×122.84（完全一致） | 0.169 / 133.0 |
| 竹简 his-005 | 同上 | 同上 | 同上 | 0.401 / 153.5 |
| 指南针 his-009 | 同上 | 同上 | 同上 | 0.277 / 154.0 |
| 炼金瓶 che-020 | 同上 | 同上 | 同上 | 0.135 / 92.2 |

- 相机未动：`fov=35, aspect=1, near=0.05, far=100, yaw=-18°, pitch=11°, roll=0°`，pose 距离 = spec 距离；模型 NDC 在安全区，`glError=0`。
- 开关释放：首件关闭 → canvas 0、槽位移除 `is-ready`、静态图恢复、`lost +1`；再次开启 → canvas 1、`created +2`、GLB 不重复加载；关闭弹层 → canvas/slot 0、`lost +1`。4 件结束页面 `created=5 / lost=5`、canvas 0、槽位 0。
- 未获得（his-002 彩陶罐）：通用星印 `assets/rendered/locked.webp` 512×512、名称「未发现」、编号 `NO. ??????`、灰纸/灰窗/低对比、残片「专属残片 0/24 · 通用残片 72」、3 个兑换按钮；无开关/槽位/canvas、无 GLB、文本与 DOM 不含真名或 `his-002`。
- 列表回归：100 格五列、小厚卡 124.4×140rpx（正面 136、开窗 108.4×112、3 层纸坯 4rpx、名称 24/30、品质 22/28）、懒加载初始 35/100 且化学区 0 → 滚动后 100/100、4 件已获得仅请求 `list-256`、96 格统一 `assets/list/locked.webp`、列表 0 canvas。

## 三、截图与对比图

目录：`reports/dev/xingya-beta9/detail-shell-v1-shots/`

- 改前/改后对比图（左：旧 702×620 大厚卡；右：原版 440×640 厚卡）：
  - `compare-702-vs-v1-430x932.png`
  - `compare-702-vs-v1-375x812.png`
- 每组合（`430x932-dpr2`、`430x932-dpr3`、`375x812-dpr2`、`375x812-dpr3`）4 张：
  - `v1-{组合}-detail-static.png`（已获得静态）
  - `v1-{组合}-detail-live.png`（实时 3D）
  - `v1-{组合}-detail-locked.png`（未获得）
  - `v1-{组合}-list.png`（列表小卡回归）

## 四、测试工程师复现/回归点

1. 用 `npm run build:h5` 产物起静态服（或 `PORT=8965 SITE_ROOT=dist/build/h5 node scripts/serve-site.cjs`），进入 `#/packageQuiz/collection/collection`，写入 `companionCollection.owned=['his-001','his-005','his-009','che-020']`、`fragments=72`。
2. 点任意已拥有藏品：核对卡片倾斜、右侧/下侧 8 层纸边、开窗 386×324、舞台 236×236、名称单行省略、编号 `NO. HIS-001`、卡下简介/开关/按钮；开「实时 3D（实验）」确认 canvas 与开窗舞台重合、模型居中不裁切；关开关、二次开、关弹层确认无残留 canvas/上下文。
3. 点历史第 2 格（未获得）：灰卡 + 通用星印 + 未发现 + `NO. ??????` + 残片/3 按钮，不出现真实名称/编号，无实时 3D。
4. 需要回归的邻接点：列表小厚卡布局与懒加载、兑换操作（专属/通用/通用换专属）、`feat/xingya-beta9` 既有相机/映射断言（`tests/xingya-beta9-collection-map.test.js`）、B2 配件（未触碰）。

> 说明：`npm run check-version` 仍存在基线既有的版本号三段式/`updates/version.json` 不一致问题（本次按要求不改版本号，未处理）。
