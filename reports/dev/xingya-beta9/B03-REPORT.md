# B03 收藏 3D 接入报告（feat/xingya-beta9，地理 10/20）

- 输入包：共享盘 `/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/collectibles-B03-20261219/ste-collectibles-B03-geography-10-v1.zip`
  - 大小 2,088,158 B，SHA256 `fcbb1f2a0c4a81f03c4e8fb4efbd8e2108d67fdcb3c38cb7ea73e632120b1d19`，与设计交付一致
  - 10 件 `geo-001..geO-010`（实际 id `geo-001`–`geo-010`）；合计 **63,590 面 / 6,155,200 B（5.870 MiB）**；列表 256² WebP 72,946 B，详情 768² WebP 205,718 B
- 未 push、未打包、未改版本号（仍 `2.1.5-beta.4 / 2018`）

## 1. 映射与资产校验

| id | 名称 | 面数 | GLB 字节 | 相机 distance | 重点 |
| --- | --- | ---: | ---: | ---: | --- |
| geo-001 | 椰枣 | 6124 | 594244 | 5.4876 | 枝叶/果实串完整接地 |
| geo-002 | 咖啡豆 | 5612 | 542992 | 5.50349 | 四颗豆一组 |
| geo-003 | 橡胶块 | 3116 | 303256 | 6.43475 | 圆角胶块+乳胶滴 |
| geo-004 | 羊毛线 | 6860 | 662700 | 6.93096 | 毛线球+织针不裁切 |
| geo-005 | 茶叶罐 | 2964 | 290520 | 6.65235 | 罐底平 |
| geo-006 | 香料包 | 8588 | 829396 | 6.54685 | 束绳/八角附属几何 |
| geo-007 | 荷兰木鞋 | 6752 | 651456 | 7.56327 | 水平双鞋，鞋口朝上 |
| geo-008 | 考拉玩偶 | 8668 | 838084 | 6.10884 | 坐姿/桉树枝/双脚接地 |
| geo-009 | 企鹅摆件 | 6582 | 636772 | 5.9642 | 双脚接地/围巾 |
| geo-010 | 骆驼玩偶 | 8324 | 805780 | 6.18769 | 四肢/双峰/鞍毯完整 |
| 合计 | 10 件 | **63590** | **6155200** | | |

- 10 件 30 个文件逐个核对 mapping `sha256` 全部一致；GLB 面数、字节与 mapping 一致；WebP 20 张均为 256/768；节点/accessor 无非有限值，首轮 NaN transform 问题未残留。
- GLB 根节点均为 `up:+Y / front:+Z / batch:2026-12-b03`，无残留旋转/缩放/矩阵；相机沿用统一 profile（fov35/yaw-18/pitch11 + 各自 target/distance），`collection-object-map.json` 新增 `batches[2]`，未映射藏品更新为 **70**。页面代码未改。

## 2. 玩偶/木鞋专项核对（首轮 transform 错误重点）

- 单测 `tests/xingya-beta9-collection-map.test.js` 新增 B03 几何断言（85/85 pass）：
  - 节点 matrix/translation/rotation/scale 与 POSITION min/max 全部有限；根节点无残留变换。
  - geo-007 木鞋：尺寸 `2.374 × 1.105 × 2.948`（宽/深 > 高，水平放置，上下对称），不竖放。
  - geo-008 考拉：尺寸 `1.985 × 2.4 × 1.207`，minY=-1.2 底面接地、maxY=1.2，高 >= 宽且高 > 厚（坐姿直立比例）。
  - geo-009 企鹅：尺寸 `1.364 × 2.4 × 1.236`，minY=-1.2 / maxY=1.2。
  - geo-010 骆驼：尺寸 `2.043 × 2.387 × 1.313`，minY=-1.2 / maxY=1.18661，高 > 宽 > 厚（四肢站立比例）。
  - 四件在统一机位下包围盒 8 角投影到 NDC：|x|、|y| 最大 <= 0.78，且 >= 0.7（填满安全区、不裁切）。
- 截图人工核对：考拉玩偶正面朝向 +Z、坐姿与桉树枝比例正常、双脚落在同一水平；骆驼玩偶四肢/双峰/鞍毯朝向正面、无悬空或穿地感；企鹅摆件双脚接地；木鞋水平陈列。共享舞台无地面几何，接地以 GLB 底面 y=-1.2 与相机 target/fit 约束，底面安全区留白约 11%。

## 3. 验证结果

- `npm run test:xingya`：**85/85 pass**。
- `npm run build:h5`：成功（已还原 `src/static/quiz/manifest.json`）。
- `b03-verify.mjs`（`b03-results.json`，截图 `b03-shots/`）：**430×932 PASS、375×812 PASS**：
  - 地理首 10 件全部已拥有：`geo-001..010` 均 `images/list-256/*.webp` naturalWidth=256，五列（430 x=[28,103,178,253,328]；375 x=[24,89,155,220,286]）；`geo-011..020` 未映射保持通用星印；列表 canvas=0、WebGL created=0、GLB=0、无实时槽。
  - 详情 3 件：考拉玩偶/企鹅摆件/骆驼玩偶静态 `images/detail-768/*.webp` 768；默认开关关、canvas=0、GLB=0。
  - 考拉实时：新增 1 canvas（241²/210²）、1 上下文、1 次 `models/geo-008.glb`，就绪 471ms/469ms；关闭开关 canvas=0、静态图恢复、lost=1。骆驼实时同类（458ms/451ms）。主流程 end created 2 / lost 2 / canvas=0。
  - 未获得：仅拥有考拉时 9 件已映射未获得 + 10 件未映射全部通用星印 286 +「未发现」+ 锁定角标；打开骆驼详情为 `locked.webp` 512，无真实名称/编号、0 canvas/0 GLB/0 真实资源请求。
  - 弱网：B03 WebP 拦截 → 原 2D `geo-008.webp`（192）；GLB 拦截 → 自动回静态图、canvas=0、不白屏；再拦截原 2D → `placeholder.webp`（192）。
  - 老存档字段不变，console error=0。
- `b03-glb-check.mjs`（`b03-glb-results.json`）：**430×932 10/10 PASS、375×812 10/10 PASS**；响应字节逐一匹配映射；开关到首帧 430 平均 **109ms**（101–127ms）、375 平均 **123ms**（82–320ms）；每视口 created 10 / lost 10 / 结束 canvas=0；列表阶段 0 GLB。
- 回归：`b02-verify.mjs` 两视口 + 未获得 + 弱网 PASS；`b02-glb-check.mjs` 两视口 10/10 PASS；`b01-verify.mjs` 两视口 + 弱网 PASS；`b01-glb-check.mjs` 两视口 10/10 PASS。
- 截图：`b03-shots/{430x932,375x812}-geo10-list.png`、`*-detail-geo-008.png`、`*-detail-geo-008-live.png`、`*-detail-geo-009.png`、`*-detail-geo-010.png`、`*-detail-geo-010-live.png`、`*-detail-unowned.png`、`*-live-canvas-geo-008.png`、`*-live-canvas-geo-010.png`。
