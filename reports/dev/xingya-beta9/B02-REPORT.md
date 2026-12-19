# B02 收藏 3D 接入报告（feat/xingya-beta9，历史科 20/20）

- 输入包：共享盘 `/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/collectibles-B02-20261219/ste-collectibles-B02-history-10-v1.zip`
  - 大小 1,841,867 B，SHA256 `2458e1b74269d933e1a69cb2183693fc70acbe55f4eb066e659156bb75650b10`，与设计交付一致
  - 10 件：`his-007/008/010/012/013/015/016/017/019/020`；合计 **34,448 面 / 3,527,508 B（3.364 MiB）**；列表 256² WebP 合计 79,086 B，详情 768² WebP 合计 220,242 B
- 契约说明：设计 `mapping.json` 中 **604 面薄片是 `his-016` 五四传单**（110,292 B）；`his-015` 是蒸汽机模型（6,744 面 / 653,272 B）。按 mapping 为准接入，未按口头件号改写。
- 未 push、未打包、未改版本号（仍 `2.1.5-beta.4 / 2018`）

## 1. 逐件校验

部署到 `src/static/collection-3d/v1.1/`：`models/his-*.glb`、`images/list-256/his-*.webp`、`images/detail-768/his-*.webp`；B01 原有 10 件资产/映射保持不动，B02 10 件全部 30 个文件逐个核对设计 `sha256`、`bytes`、WebP 256/768、GLB 面数。

| id | 名称 | 稀有度 | 面数 | GLB 字节 | 相机 target | distance |
| --- | --- | --- | ---: | ---: | --- | ---: |
| his-007 | 丝绸卷 | common | 1868 | 183352 | [0,0.00127,0] | 5.50323 |
| his-008 | 青花瓷片 | common | 1212 | 143164 | [0,0,0] | 5.37388 |
| his-010 | 老式电话机 | common | 4744 | 459416 | [0,0,0] | 5.96887 |
| his-012 | 将军俑 | rare | 7700 | 746052 | [0,0,0] | 5.58383 |
| his-013 | 活字块 | rare | 1802 | 196444 | [0,0,0] | 5.66762 |
| his-015 | 蒸汽机模型 | rare | 6744 | 653272 | [0,0,0] | 5.72604 |
| his-016 | 五四传单 | rare | **604** | 110292 | [0,0,0] | 5.34789 |
| his-017 | 开国大典纪念章 | rare | 3046 | 309844 | [0,0,0] | 5.2535 |
| his-019 | 敦煌经卷 | legendary | 2096 | 275912 | [0,0,0] | 5.27896 |
| his-020 | 东方红一号模型 | mythic | 4632 | 449760 | [0,0,0] | 6.02295 |
| 合计 | 10 件 | | **34,448** | **3,527,508** | | |

- 相机全部沿用统一 profile：`fov 35 / near 0.05 / far 100 / yaw -18° / pitch +11° / roll 0`，每件独立 `target + distance`，`aspect=1` 位姿与设计 `position` 一致；灯光与 ACESFilmic 曝光 1.04 不变。
- [collection-object-map.json](../../../src/packageQuiz/collection/collection-object-map.json) 新增 `batches[1]`（B02 zip sha、10 件、总数）与 10 个 `items` 条目；`unmappedCollectibles.count` 更新为 **80**；历史科 `his-001..his-020` 全部映射。
- [object-assets.mjs](../../../src/packageQuiz/collection/object-assets.mjs) 新增 10 个映射条目，`his-007` 从旧 2D 切换为 256/768 映射；页面代码不需要改动（仍由映射驱动）。

## 2. 验证结果

- `npm run test:xingya`：**84/84 pass**（B01+B02 映射、30 文件 SHA/面数/体积/尺寸、统一机位、回退、单 canvas/厚卡参数；新增 B02 his-016 604 面、his-007 映射、历史 20 件无遗漏断言）。
- `npm run build:h5`：成功（已还原 `src/static/quiz/manifest.json`）；产物内含 20 件历史 GLB + 20 张列表 256 + 20 张详情 768。
- B02 页面断言 `b02-verify.mjs`（`b02-results.json`，截图 `b02-shots/`）：**430×932 PASS、375×812 PASS**：
  - 历史 20 件全部已拥有场景：20 格均为 `images/list-256/his-XXX.webp` `naturalWidth=256`，首行五列（430 x=[29,103,178,252,327]；375 x=[25,90,155,220,285]）；列表层 canvas=0、WebGL created=0、GLB 请求=0、无实时槽。
  - 顶部四张厚卡回归：4 张、8 层、`7/-22/0`；竹简/指南针 768，成就/通用星印 512。
  - 详情截图 3 件：`his-007` 丝绸卷 / `his-012` 将军俑 / `his-016` 五四传单——静态均为 `images/detail-768/<id>.webp`（768），默认开关 `实时 3D（实验）`、canvas=0、GLB 请求=0。
  - `his-007` 打开实时：新增 1 canvas（241×241 / 210×210）、1 上下文、仅 1 次 `models/his-007.glb` 请求；开关到首帧 432ms / 415ms（SwiftShader）；关闭开关 canvas=0、静态图恢复、lost=1；关闭弹层无残留；主流程结束 created 1 / lost 1。
  - 老存档：owned 20 件 / fragments / exclusive / achievements 未改变，`challenge_star_300` 不写入 owned；两视口 console error=0。
- 未获得断言 `runUnownedCheck`：**430×812 PASS、375×812 PASS**：仅拥有 `his-007` 时，另外 19 格全部通用星印 `assets/list/locked.webp`（286）+ 「未发现」+ 锁角标 + 残片；点击第 16 格 `his-016` 详情为 `assets/rendered/locked.webp`（512），无真实名称/编号、无开关/canvas、0 GLB，Network 无任何 `his-008/010/012/013/015/016/017/019/020` 真实列表/详情图或模型请求。
- 弱网回退 `b02-verify.mjs`：**PASS**：
  - 拦截 B02 列表/详情 WebP → 落原 2D `his-007.webp`（192）；同时拦截 GLB → 开关自动回退静态图、canvas=0、不白屏。
  - 再拦截原 2D → 列表/详情落 `placeholder.webp`（192）。
- 十件 GLB 逐件加载 `b02-glb-check.mjs`（`b02-glb-results.json`）：**430×932 10/10 PASS、375×812 10/10 PASS**：
  - 每件响应字节与映射 `source.glbBytes` 相等，`his-016` 604 面 / 110,292 B 正常加载显示；`his-008` 内嵌 1 张纹理正常。
  - 开关到首帧（本地静态服务 + SwiftShader）：430 平均 **129ms**（97–163ms），375 平均 **123ms**（106–142ms）。
  - 每视口 10 次打开：created 10 / lost 10 / 结束 canvas=0；列表阶段 0 GLB。
- B01 回归：`b01-verify.mjs` **430/375 PASS + 弱网 PASS**；`b01-glb-check.mjs` **430/375 各 10/10 PASS**（B01 十件模型、映射、机位未回归）。
- 截图：
  - 历史 20 件列表：`b02-shots/{430x932,375x812}-history20-list.png`
  - 详情 3 件：`b02-shots/{430x932,375x812}-detail-his-007.png`、`-detail-his-012.png`、`-detail-his-016.png`
  - `his-007` 实时 3D：`b02-shots/{430x932,375x812}-detail-his-007-live.png`
  - 未获得详情：`b02-shots/{430x932,375x812}-detail-unowned.png`

## 3. 涉及文件

- 代码：`src/packageQuiz/collection/object-assets.mjs`、`collection-object-map.json`（映射条目与元信息）
- 资产：`src/static/collection-3d/v1.1/{models/his-007..020.glb, images/list-256/his-007..020.webp, images/detail-768/his-007..020.webp}`（新增 30）
- 测试/报告：`tests/xingya-beta9-collection-map.test.js`、`tests/xingya-beta8-collection3d.test.js`、`reports/dev/xingya-beta9/{B02-REPORT.md,b02-verify.mjs,b02-results.json,b02-glb-check.mjs,b02-glb-results.json,b02-shots/}`
