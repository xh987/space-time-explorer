# beta.9 收藏详情大厚卡改造报告

- 分支：`feat/xingya-beta9`（上一提交 `5004b1f`）
- 版本：未改（`2.1.5-beta.4 / 2018`），未 push、未打包
- 本次替换了上一版“详情 420rpx 小舞台等设计稿”的临时布局；列表小厚卡保持不变

## 规格实现

改动集中在 `src/packageQuiz/collection/collection.vue`：

| 项目 | 规格 | 实现 |
| --- | --- | --- |
| 卡体 | 702×620rpx | `.collection-detail-card { width:702rpx; height:620rpx }` |
| 正面 | 高 608rpx（608 + 12 = 620） | `.cd-face { width:702rpx; height:608rpx }` |
| 三层纸坯 | 底部厚度 12rpx | 3 个 `.cd-sheet`，高 608rpx，偏移 4 / 8 / 12rpx，底边与卡体底 620rpx 重合 |
| 圆角 | 32rpx | 正面与三层纸坯均 `border-radius: 32rpx` |
| 开窗 | 654×560rpx | `.cd-window`，在正面上四周留 24rpx（(702-654)/2 = 24，(608-560)/2 = 24） |
| 方形舞台 | 536×536rpx | `.collection-detail-img / .collection-detail-stage`；在开窗内横向留 59rpx、纵向留 12rpx 居中 |
| 768 静态图 | 详情 768 | 仍走 `CollectionObjectImage context=detail`，`detail-768/{id}.webp` naturalWidth=768 |
| 实时 3D | 同 536×536 舞台 | `.collection-live-slot` 铺满舞台，canvas CSS 尺寸 = 舞台；保留 `实时 3D（实验）` 开关与关闭释放逻辑 |
| 弹层 | rpx 自适应 | 宽 726rpx（卡 702 + 左右 12rpx），`max-width: calc(100vw - 24rpx)`，`max-height: 94vh` 可滚动，430/375 均完整在视口内 |
| 未获得 | 通用星印 | 详情继续用 `assets/rendered/locked.webp` 512×512；卡片切换灰纸三层/灰开窗；名称「未发现」，不泄露真实名称 |
| 底部信息 | 沿用现有层级 | 开关 → 名称 → 学科·稀有度 → 简介 →（未获得）残片进度 → 兑换按钮；未新增内容，沿用原 `.collection-detail-*` 节点与文案 |

## 430/375 实测

`reports/dev/xingya-beta9/collection-small-results-detail.json`，两视口均为 `failures=0`、无 console error。

| 指标 | 430×932 实测 | 375×812 实测 | 规格换算 |
| --- | --- | --- | --- |
| 弹层 | 416.23×564.81，x=6.88，bottom=748.41 | 363×492.89，x=6，bottom=652.44 | 均在视口内 |
| 卡体 | 402.47×355.45 | 351×310 | 702×620rpx = 402.48×355.47 / 351×310 |
| 正面 | 402.47×348.58 | 351×304 | 702×608rpx |
| 纸坯层数/偏移/底厚 | 3 层，2.29 / 4.58 / 6.88，厚 6.88 | 3 层，2 / 4 / 6，厚 6 | 4 / 8 / 12rpx（总厚 12rpx） |
| 正面/纸坯圆角 | 18.35px | 16px | 32rpx |
| 开窗 | 374.95×321.06，偏移 (13.76, 13.75) | 327×280，偏移 (12, 12) | 654×560rpx，四周留 24rpx |
| 舞台 | 307.3×307.3，偏移 (33.83, 6.87) | 268×268，偏移 (29.5, 6) | 536×536rpx，横向 59rpx / 纵向 12rpx |
| 实时 canvas CSS | 307.3×307.3，与槽位/舞台重合 | 268×268，与槽位/舞台重合 | 536×536rpx |
| 实时 canvas 缓冲 | 614×614 | 536×536 | stage × min(DPR,2)（2x） |
| 静态图 | naturalWidth=768，`detail-768/his-001.webp` | 同左 | 768 只给详情 |

### 实时开关与未获得

- 4 件已获得藏品（his-001 燧石火种、his-005 竹简、his-009 指南针、che-020 炼金瓶）在两视口都验证：开启 → 单 canvas、GLB 各 1 次、模型 NDC 在 `[-0.78, 0.73]` 安全区、像素非空 13%–40%、`glError=0`、内容居中不贴边。
- 首件开关关闭：canvas 0、槽位去掉 `is-ready`、静态图恢复、上下文 `lost +1`；再次开启 canvas 1、`created +1`；关闭弹层释放上下文。
- 4 件全部结束：`created=5 / lost=5`，页面 canvas 0、live 槽位 0。
- 未获得（历史第 2 件彩陶罐）：
  - 详情大厚卡尺寸、三层纸坯/圆角/开窗/舞台全部与已获得一致；
  - 通用星印 `assets/rendered/locked.webp` 512×512 居中显示，名称「未发现」，`is-locked` 灰卡风格；
  - 元信息「历史 · 普通」、未发现简介、残片进度（专属残片 0/24、通用残片 72）、3 个兑换按钮均保留；
  - 无实时开关、无 live 槽位、无 canvas、不加载 GLB、不泄露真实名称。

## 验证命令

- `npm run test:xingya`：**106 tests / 106 pass / 0 fail**（更新 `tests/xingya-beta9-collection-small.test.js` 的详情大厚卡规格断言）
- `npm run build:h5`：成功，`dist/build/h5`，attach-pwa 回填 `8b5553d5`；已恢复 `src/static/quiz/manifest.json` 无 diff
- `node reports/dev/xingya-beta9/collection-small-verify.mjs --tag detail --port 8962`：430×932 DPR2、375×812 DPR3 全部断言通过，`total failures=0`

## 截图（`reports/dev/xingya-beta9/collection-small-shots/`）

每个视口四张：

- 列表：`detail-430x932-list.png`、`detail-375x812-list.png`
- 详情静态：`detail-430x932-detail-static.png`、`detail-375x812-detail-static.png`
- 详情实时：`detail-430x932-detail-live.png`、`detail-375x812-detail-live.png`
- 未获得（通用星印 + 残片/兑换）：`detail-430x932-detail-locked.png`、`detail-375x812-detail-locked.png`
