# 星芽头饰 batch1 · 正式 v1 模型复验报告

- 批次：`xingya-headwear-batch1`（8 件）
- 分支：`fit/xingya-headwear-batch1`（基于 `main 4a546c7`）
- 日期 / 复验人：2026-12-19 / 开发工程师
- 范围：**只复验**——不改正式商品配置（`catalog.js` 等）、不接商店、不 push、不合并 main、不打包
- 输入包：`xingya-headwear-batch1-v1-fit-review.tar.gz`（5,408,416 B，sha256 `39ef0c5d…4cc34e5`），已解包到 [models/](models/)；契约文件 [headwear-review.json](headwear-review.json)、[FIT-CHECK.md](FIT-CHECK.md)、[MUTEX-RULES.md](MUTEX-RULES.md)、[SPROUT-RULES.md](SPROUT-RULES.md)、[rules.mjs](rules.mjs) 同目录留存
- 正式模型：`assets/xingya-base.glb`，sha256 `c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51`（与 feat/xingya-v1-enhance@5041575 / beta.7 导出一致）；`assets/xingya-mask.png` sha256 `ab3e2dc8…e216ab2f8`
- 机器可读结果：[out/v1-fit-results.json](out/v1-fit-results.json)、[out/v1-transform.json](out/v1-transform.json)、[out/measurements.json](out/measurements.json)、[out/rules-test.json](out/rules-test.json)、[v1-fit-results.csv](v1-fit-results.csv)
- 方法/换算/复现：见 [fit-log.md](fit-log.md)

## 1. 结论摘要

| 件 ID | 名称 | 贴合结论 | 最终 position / rotation / scale | 48px 顶部安全区 | 关键实测（终值） |
|---|---|---|---|---|---|
| `hat-paper-boat` | 小纸船航海帽 | **PASS** | `[0, 3.10, 0]` / `[0,0,0]` / `0.955`（未改） | FAIL（超 0.117） | 顶 4.717，最大嵌入 −0.198（有意贴兜帽），镜距 0.595 |
| `hat-magnifier` | 探索放大镜 | **PASS** | `[0, 3.10, 0]` / `[0,0,0]` / `0.955`（未改） | FAIL（超 0.337） | 顶 4.938，环下缘轻贴额顶，镜距 0.496 |
| `hat-hourglass` | 时光沙漏帽 | **PASS** | `[0, 3.10, 0]` / `[0,0,0]` / `0.955`（未改） | FAIL（超 0.543） | 顶 5.144，座面接触 48 / 嵌入 295（木盘遮住），镜距 0.664 |
| `hat-rain-cloud` | 积雨云小帽 | **PASS** | `[0, 3.10, 0]` / `[0,0,0]` / `0.955`（未改） | FAIL（超 0.425） | 顶 5.026，云底嵌入 −0.250，雨滴最低 3.760，镜距 0.453 |
| `helm-diver` | 深海潜水盔 | **ADJUSTED** | `[0, 3.10, 0]` / `[0,0,0]` / **`0.99`**（改 scale +3.7%） | **PASS** | 顶 4.559，壳外穿出 29→**0**，镜距 0.118（按规则清空眼镜） |
| `hat-rocket` | 冲刺火箭帽 | **ADJUSTED** | `[0, 2.98, 0]` / `[0,0,0]` / `0.955`（改 y −0.12） | FAIL（超 0.826） | 顶 5.426（全批最高），环座间隙 +0.034→**−0.086**，镜距 0.814 |
| `hat-lighthouse` | 领航灯塔帽 | **PASS** | `[0, 3.10, 0]` / `[0,0,0]` / `0.955`（未改） | FAIL（超 0.753） | 顶 5.354，座面接触 39，光束 x≤1.222（不穿矩形），镜距 0.652 |
| `hat-moon-cradle` | 月牙摇篮帽 | **PASS** | `[0, 3.10, 0]` / `[0,0,0]` / `0.955`（未改） | FAIL（超 0.441） | 顶 5.042，月牙下端嵌入 −0.427（按设计塞入兜帽左后），镜距 0.450 |

- 贴合结论：**6 PASS / 2 ADJUSTED / 0 BLOCKED**。8 件在正式 v1 模型上均可贴合，没有因参考头模与正式头差异而无法贴合而需判 BLOCKED 的件。
- 按 FIT-CHECK §0 的**完整**口径（含「48px 不得裁切」与「G3/G4/G7 接入规则」），8 件目前均为 **PASS_WITH_FIX**：
  1. **7 / 8 件 48px 答题页顶部被裁**（仅 `helm-diver` 完整）：当前 beta.7 `look-snapshot` 答题页 crop 的世界上界为 **4.6005**（327 hero 全视为 **4.755**），而 7 件终顶在 4.717–5.426 之间，超框 0.117–0.826。这是高帽安全框问题（设计已知，FIT-CHECK 允许「必要时启用高帽安全框或专项相机」），不是贴合失败；本轮不改正式配置，给定量建议见 §3.1。
  2. **正式接入规则尚未实现（本轮按要求不接）**：正式 `scene.js` 只对 5 顶学科帽隐藏嫩芽；`catalog.js`/`look-adapter.js` 尚无头饰 `clearSlotsOnWear`（潜水盔清 glasses/mask/ear）与 hair 渲染隐藏；8 件均未进 `ITEM_MAP`。契约层规则测试 **135/135 通过**（`out/rules-test.json`）。

> 判定标签说明：`PASS` = 设计基线映射直接贴合，未改 transform；`ADJUSTED` = 调整 transform 后贴合（附改前/改后截图与数值）；`BLOCKED` = 调 transform 仍无法贴合/严重穿模。高帽 48px 裁切与正式接入缺口在图外单列，不混入贴合结论。

## 2. 复验基线与统一口径

| 项 | 实测 / 取值 |
|---|---|
| 正式 GLB | `assets/xingya-base.glb` sha256 `c12e55be…6e9dd51`（1 个 Mesh 节点 `Mesh`，13,188 顶点，归一化总高 4.15，x 半径 0.9584，z 半径 0.9012，兜帽顶 y=4.1412） |
| Head 骨骼 | 无骨骼/无 Head 节点；`normalizeAvatar(root, 4.15)` 归一化且 avatar root 在世界原点（identity） |
| 单位换算 | **formal = (0, 3.10, 0) + 0.955 × design**；校验：设计 HeadTop 1.1 → 4.1505 vs 实测兜帽顶 4.1412（差 0.009） |
| 设计 GLB 的旋转/内部偏移 | 已烘焙在 `Geometry` 节点 `matrix` 中（rocket z −0.08 且内部 `rocket` 组 +0.20；paper-boat −0.035；magnifier +0.04；moon-cradle +0.03，均逐件解析确认），**wrapper rotation 保持 0，不重复施加** |
| Sprout | 节点名 `sprout`，父级 `star-accessories` → `normalized-avatar`，裸头默认 visible=true；基准包围盒 `[-0.272, 4.038, -0.052]..[0.377, 4.504, 0.065]` |
| 兜帽 / 眼镜 / 耳 / 发 | 兜帽烘焙在基础 Mesh（无独立节点）；3D 眼镜由正式 `buildWearable(ITEM_MAP['history-glasses'])` 生成；无 EarL/EarR、无 hair/hairFront/hairBack 3D 节点 |
| 相机 / 裁剪 | 复用 feat 5041575 `scene.js` + `look-snapshot.js`：327 hero（targetY 2.18 / viewHeight 5.15 / cameraHeight 1.85，顶 4.755）；答题页快照 300×300 full → crop `[0.14,0.03,0.72,0.66]` → 192 → 48 圆（顶 4.6005，圆半径 1.6995，圆心 y 2.901） |
| 360/375/430 | 正式 hero 舞台为正方形（aspect=1 → viewHeight 恒 5.15），三档仅分辨率不同；按要求各出 正面/45°/侧面（`screenshots/full/`），全视顶仍为 4.755 |
| 渲染 / 环境 | Chrome headless + SwiftShader（软件 WebGL）、three.js 0.161.0、playwright-core；**非真机**，不做帧率结论 |

## 3. 专项检查汇总

### 3.1 高帽顶部安全区（系统性问题）

- **48px 答题页**（crop 顶 4.6005）：`hat-paper-boat` 4.717（+0.117）、`hat-magnifier` 4.938（+0.337）、`hat-hourglass` 5.144（+0.543）、`hat-rain-cloud` 5.026（+0.425）、`hat-rocket` 5.426（+0.826）、`hat-lighthouse` 5.354（+0.753）、`hat-moon-cradle` 5.042（+0.441）→ **7 件 FAIL**；`helm-diver` 4.559 → PASS。
- **hero 327 / 360·375·430 全视**（顶 4.755）：`hat-paper-boat`（4.717）与 `helm-diver` 完整；其余 6 件超 0.183–0.672。
- **48px 圆形**：除顶部外，`hat-hourglass` 1996、`hat-lighthouse` 3749、`hat-rain-cloud` 1680、`hat-moon-cradle` 1174 等顶点落在圆外（主要是顶部 + 灯塔光束/挂星外缘）；`hat-rocket` 868（鼻尖/尾翼）；`hat-diver` 0。矩形裁剪计数见各件 JSON `numbers.final.quizOutsideRectVerts`。
- **建议（单列，不在本轮改配置）**：若保持当前 `[0.14,0.03,0.72,0.66]` crop 与全批并集，答题页相机取 **viewHeight ≈ 6.48、targetY ≈ 2.43**（世界 y 1.20–5.48，兜住全批且保留下半身）；327 hero 取 **viewHeight ≈ 5.68、targetY ≈ 2.64**。代价：48px 内人物约缩小到 0.79×，需复验 36/48px 识别；若不想缩小，只能设计降高（如 rocket 需降 0.83 以上才能进 4.6005）或按件给高帽专属框。设计包 `headwear-review.json` 自身也写明「建议头像框给头饰增加 8% 顶部安全区」，8%（0.41）不足覆盖本批 rocket（需 +0.83），需按上值重新定档。
- 宽度：`hat-paper-boat` 宽 2.511、`hat-rain-cloud` 2.079 在 48px 下左右均未溢出矩形（半宽 1.854），圆内主要问题是顶部/圆角（paper-boat 圆外顶点 156、rain-cloud 1680）。

### 3.2 帽兜穿插

- 6 件 PASS 的「嵌入」均为设计有意或隐藏件：paper-boat 船底弦带（−0.198）、magnifier 头带（−0.164）、hourglass 下盘中心（−0.158，被不透明木盘/沙堆遮住）、rain-cloud 云底中心（−0.250）、lighthouse 塔座（−0.182）、moon-cradle 月牙下端（−0.427，按参考图塞入头侧/兜帽内，不外露）。三者穿插部位均被不透明件遮住，正/45°/侧视无穿出。
- `hat-rocket` 改前环座整体悬空（hat-band 最小间隙 +0.034、base +0.070），改后 y −0.12 使环座压入/贴合（band −0.086，111/735 顶点轻压入、310 近贴），后尾翼 −0.22 埋入但可见段完整。
- `helm-diver` 改前 29 个兜帽顶点从圆窗上方穿出壳外，改后为 0（见 3.3）。

### 3.3 潜水盔内腔（重点）

| 项 | 改前 scale 0.955 | 改后 scale 0.99 |
|---|---|---|
| 兜帽顶点穿出壳外（前/顶方向） | **29**（采样 `(0.24,3.86,0.74)` 等，45° 可见奶油露边） | **0** |
| 经圆窗可见（窗口内缘） | 4 | 5（正常） |
| 经设计后开口可见 | 244 | 244（按设计后开口露出兜帽后脑，参考头模同样露出参考头） |
| 兜帽后极 z / 壳体后极 z | −0.901 / −0.888（外凸 0.013） | −0.901 / −0.921（内收 0.020） |
| 顶 / 底 | 4.508 / 1.925 | 4.559 / 1.882 |
| 圆窗表情 | 双眼/眉/嘴可读 | 双眼/眉/嘴可读；窗镜距 history-glasses 0.118（按契约仍需清空） |
| 颈圈 / 肩 | 领圈半径 0.797、y≈2.20；身体最大半径约 0.63 | 领圈半径 0.827、y≈2.17；身体该高度最大半径约 0.68 → 未插肩 |

- 阈值扫描：壳外穿出在 scale ≈0.970 归零，取 0.99 留 2% 余量；顶 4.559 仍落在 48px 裁剪顶 4.6005 内（余量 0.041）。
- 契约互斥：戴盔清空 `glasses / mask / ear`（真删层、不恢复、owned 不变），`hair` 仅渲染隐藏；规则测试通过。**正式 resolver 尚未实现该规则**，属接入前置。
- 局限：正式 v1 无 3D 长发/胡子/面具/耳饰，无法做「最大头部/最高发量/胡子/面纹/面具」全开组合实测；后开口是模型固有设计，若正式要求全封闭需改模型。

### 3.4 长发 / 长耳饰

- 正式 v1 模型无独立 `hair / hairFront / hairBack / EarL / EarR` 几何（只有烘焙在贴图里的刘海与兜帽），**本项在正式模型上 N/A**，不存在可测的 3D 穿插。
- 未来 3D 化时的已知风险（逐件见 JSON `futureHairRisk`）：magnifier 手柄/握柄在角色左耳侧（x 0.52–1.15，y 3.56–4.16）；moon-cradle 月牙下端在左耳上沿（x −0.85…−0.40，y 3.54–3.9）；rain-cloud 外侧雨滴在太阳穴前；rocket 侧尾翼到 x ±0.87 高 4.06–4.44；lighthouse 光束伸到 x 1.22；paper-boat 船舷到 x ±1.28；hourglass 下盘半径 0.66。需要发型/耳饰 3D 化后并测。

### 3.5 眼镜 / 面具互斥

- 7 件普通帽：`history-glasses` 共存时渲染可见，与帽体顶点最小间距 **0.450–0.814**（无接触），正视/45° 眼/镜可读（`screenshots/glasses/sheet-glasses.png`）；正式 `resolveLook({glasses, mask})` 会删 glasses、`adaptLayers` 以 `suppressed-by-mask` 抑制眼镜（旧规则保持）。
- `helm-diver`：按契约戴盔时真正清空 `glasses / mask / ear`（不是藏壳内），卸下不自动恢复、owned 不变；`images`：改前（未清，错误态）`glasses/helm-diver-with-glasses-before*.png` vs 改后（已清）`glasses/helm-diver-glasses-cleared-after.png`。**正式代码无 headwear clearSlots 解析**，接入时必须补（`look-adapter.adaptLayers`）。
- 正式 3D 商品无 mask 槽/面具模型（`slotCounts`：headwear 8 / glasses 6 / top 7 / back 8 / tool 5 / badge 5 / bg 5），面具互斥只能验证到层规则。

### 3.6 嫩芽隐藏 / 恢复 + 随 Head 跟随

- 8 件全部：戴帽期间 `sprout` 隐藏；卸帽后 `sproutBox` 与戴前逐位一致（`identical:true`）；换帽连续隐藏（规则测试）；戴帽+强制显示嫩芽的证据图（`screenshots/sprout/sheet-<id>.png` 第 3 格）证明若不隐藏会从船体/云隙/火箭尾翼/月牙缺口等露出，隐藏规则确有必要。
- 随 Head：`hatRoot` 与 `sprout` 同为 `normalized-avatar` 子节点，模拟 pose `y+0.06, rotZ+0.08` 后局部漂移均为 **0**（`follow.hatDrift=0 / sproutDrift=0`），无独立世界坐标漂浮。
- 正式 `scene.js` 目前仅对 5 顶学科帽隐藏嫩芽，本批接入前需改为统一判定。

### 3.7 性能（仅统计，未测真机）

| 件 | 顶点 | 网格 | 备注 |
|---|---|---|---|
| hat-paper-boat | 945 | 5 | |
| hat-magnifier | 1,704 | 6 | |
| hat-hourglass | 3,561 | 13 | |
| hat-rain-cloud | 12,762 | 9 | 云团 13 球分段高，设计也要求评估合并 |
| helm-diver | 27,665 | 22 | 与设计标注约 2.77 万一致，低端机需重拓扑/合材质 |
| hat-rocket | 2,551 | 9 | |
| hat-lighthouse | 4,543 | 16 | |
| hat-moon-cradle | 2,601 | 3 | |

基础角色另占 13,188 顶点 / 1 网格。云端无目标真机，`performancePass` 记 N/A；需在目标低端机补帧率/内存。

### 3.8 规则层（G3 / G4 / G7 与互斥）

- `harness/rules-test.mjs` 以 `headwear-review.json` 的 `mutualExclusion` 重建等价契约（设计包 `rules.mjs` 依赖的 `./items.mjs` **未随输入包提供**，属输入包缺口），在正式 layers 形状上验证：**135 / 135 通过**——同槽替换 hat-hood、戴帽隐藏 Sprout、换帽保持隐藏、卸帽恢复不老装备、手套/眼镜/面具按件清除或保留、owned 不变、未知 ID 拒绝且不改层、diver 清 `glasses/mask/ear` 且仅视觉隐藏 hair（存档不改）。
- 正式映射层实测（feat 5041575）：
  - 8 件均不在 `ITEM_MAP`（当前会被 `adaptLayers` 按主题 fallback 成 `history-cap`）——符合「本轮不接商品」；
  - `hat-hood` 不在 3D `ITEM_MAP`，3D 下走主题 fallback 成 `history-cap`（历史遗留现象，与本批无关，接入时需决定 3D 帽兜语义）；
  - 眼镜↔面具互斥仍生效；3D 无 mask / ear / hair 商品或节点；
  - **接入前必须补**：`scene.js syncSproutVisibility` 纳入本批；`look-adapter` 解析 `headwear.clearSlotsOnWear` / `suppressVisualSlots`；`hat-hood` 3D 语义；diver 的 glasses/mask/ear 真实清空与 tryOn 同解析；以及 3.1 的高帽安全框。

## 4. 逐件结果

> 截图路径相对 `reports/dev/xingya-headwear-batch1/`；每件均有 360/375/430 × 正面/45°/侧面（`screenshots/full/<id>/`）、720 近景（`screenshots/closeup/`）、48/36/192/hero327（`screenshots/48px/`）、嫩芽四态（`screenshots/sprout/`）、眼镜组合（`screenshots/glasses/`）、设计回流命名（`screenshots/for-design/`）。PASS 件改前=改后（未改 transform）；ADJUSTED 件另有 `screenshots/before-after/`。

### 4.1 `hat-paper-boat` · 小纸船航海帽 — PASS

- 最终 transform：`[0, 3.10, 0] / [0,0,0] / 0.955`（与设计基线映射一致，未调整）
- 数值：顶 4.717 / 底 3.743 / 宽 2.511；帽顶点嵌入兜帽最深 −0.198、近贴 25 个；座面接触 15；镜距 0.595；48px 超框 +0.117；hero327 超框 0；顶点 945 / 网格 5。
- 判定：船底弦带与两舷落在兜帽上，45° 仍有船身厚度（不是纸片），无穿镜；嫩芽隐藏/恢复一致。浅纸色在米白兜帽上仍有描边区分。
- 未过项 / 建议：48px 与 36px 顶部裁掉帆尖 0.117；按设计「不能下移否则遮眼」，未降高，纳入高帽安全框。未来长发/丸子头在 x±1.28 船舷外侧需并测。
- 截图：[正](screenshots/for-design/v1-hat-paper-boat-front.png) · [45°](screenshots/for-design/v1-hat-paper-boat-45.png) · [侧](screenshots/for-design/v1-hat-paper-boat-side.png) · [48px](screenshots/for-design/v1-hat-paper-boat-48.png) · [全宽表](screenshots/full/sheet-front-430.png)

### 4.2 `hat-magnifier` · 探索放大镜 — PASS

- 最终 transform：`[0, 3.10, 0] / [0,0,0] / 0.955`（未调整）
- 数值：顶 4.938 / 底 3.561 / 宽 1.677；最大嵌入 −0.164（头带固定在兜帽上）；座面接触 4；镜距 0.496；48px 超框 +0.337、hero327 +0.183；顶点 1,704 / 网格 6。
- 判定：圆环位于额头/头顶区，下缘 3.838 轻贴兜帽额顶，45° 与眼镜无重叠（圆环下缘距眼镜上沿约 0.48）；手柄+握柄垂在角色左耳侧不穿兜帽、不插镜框；透明镜片排序正常。
- 未过项 / 建议：48px/hero 圆环顶部被裁 0.337/0.183 → 高帽安全框。未来左侧高马尾/侧辫/长耳线需与手柄并测（x 0.52–1.15，y 3.56–4.16）。
- 截图：[正](screenshots/for-design/v1-hat-magnifier-front.png) · [45°](screenshots/for-design/v1-hat-magnifier-45.png) · [侧](screenshots/for-design/v1-hat-magnifier-side.png) · [48px](screenshots/for-design/v1-hat-magnifier-48.png)

### 4.3 `hat-hourglass` · 时光沙漏帽 — PASS

- 最终 transform：`[0, 3.10, 0] / [0,0,0] / 0.955`（未调整）
- 数值：顶 5.144 / 底 3.983 / 宽 1.318；最大嵌入 −0.158（下盘中心，被不透明木盘/沙堆遮住）；座面接触 48 / 嵌入 295 / 浮空 210（gapMax 0.208）；镜距 0.664；48px 超框 +0.543、hero +0.389；顶点 3,561 / 网格 13。
- 判定：下圆盘与兜帽顶接触稳定（非单柱接触），四柱/双锥玻璃无错误遮挡，嫩芽隐藏后不从玻璃内穿出；未压眼镜。
- 未过项 / 建议：高度超出 48px/hero → 高帽安全框（设计亦标注必要时高帽安全框）。未来高发髻若高出兜帽顶 0.15 以上会顶起下盘，需复测。
- 截图：[正](screenshots/for-design/v1-hat-hourglass-front.png) · [45°](screenshots/for-design/v1-hat-hourglass-45.png) · [侧](screenshots/for-design/v1-hat-hourglass-side.png) · [48px](screenshots/for-design/v1-hat-hourglass-48.png)

### 4.4 `hat-rain-cloud` · 积雨云小帽 — PASS

- 最终 transform：`[0, 3.10, 0] / [0,0,0] / 0.955`（未调整）
- 数值：顶 5.026 / 底 3.760 / 宽 2.079；最大嵌入 −0.250（云底中心贴合），外侧云团略悬（floating 409，floatMax 0.783）但读作云冠坐顶；雨滴最低 3.760；镜距 0.453；48px 超框 +0.425、hero +0.271；顶点 12,762 / 网格 9。
- 判定：三滴雨停在额前/太阳穴上方，不接触眼镜、不误认作面部挂饰；云团外轮廓清楚；嫩芽隐藏后不从云隙露出。
- 未过项 / 建议：顶部被裁 0.425 → 高帽安全框；12,762 顶点/9 网格为本批第二高，低端机需评估合并网格（设计已预期）。
- 截图：[正](screenshots/for-design/v1-hat-rain-cloud-front.png) · [45°](screenshots/for-design/v1-hat-rain-cloud-45.png) · [侧](screenshots/for-design/v1-hat-rain-cloud-side.png) · [48px](screenshots/for-design/v1-hat-rain-cloud-48.png)

### 4.5 `helm-diver` · 深海潜水盔 — ADJUSTED

- 改前：`[0, 3.10, 0] / [0,0,0] / 0.955` → 45° 圆窗上方 29 个兜帽顶点穿出壳外（奶油露边），壳体后极 −0.888 < 兜帽后极 −0.901（后凸 0.013）。
- 改后：**`[0, 3.10, 0] / [0,0,0] / 0.99`**（scale +3.7%）→ 壳外穿出 **0**，兜帽后极 −0.901 在壳体后极 −0.921 内侧 0.020；顶 4.559 < 4.6005，48px 完整。
- 关键数值：`outsideShellVerts 29→0`、`throughWindowVerts 4→5`、`backOpenVerts 244`（设计后开口）、`windowAperture 0.609`、壳顶 4.357 / 底 1.882、镜距 0.118；顶点 27,665 / 网格 22。
- 判定：内腔在正式头型下不穿壳；双眼/眉/嘴在圆窗内可读；领圈未插肩；后开口按设计露出兜帽后脑（与参考头模露出参考头一致）。眼镜改前未清（错误态，窗内可见）→ 改后按规则清空；契约已验（清 glasses/mask/ear，hair 仅视觉隐藏，卸下不恢复、owned 不变）。
- 接入前置：正式 resolver 需补 clearSlots/suppressVisualSlots；正式 v1 无 3D 发型/胡子/面具/耳饰，无法实测组合内腔；低端机性能需重拓扑。
- 截图：[改前/改后表](screenshots/before-after/sheet-helm-diver.png) · [壳/背/xray 专项](screenshots/issues/sheet-diver.png) · [48px](screenshots/for-design/v1-helm-diver-48.png) · [眼镜改前](screenshots/glasses/helm-diver-with-glasses-before.png) · [眼镜清空后](screenshots/glasses/helm-diver-glasses-cleared-after.png)

### 4.6 `hat-rocket` · 冲刺火箭帽 — ADJUSTED

- 改前：`[0, 3.10, 0] / [0,0,0] / 0.955` → 环座悬空（hat-band 最小间隙 **+0.034**、0/735 触地；rocket-base +0.070；仅后尾翼嵌入 0.10；侧翼 +0.161/+0.204）；顶点实测顶 5.546 / 底 4.009；48px 超框 +0.946、hero +0.791。
- 改后：**`[0, 2.98, 0] / [0,0,0] / 0.955`**（y −0.12）→ hat-band **−0.086**（111/735 轻压入、310 近贴），rocket-base −0.05，后尾翼 −0.22（可见段完整），侧翼 +0.041/+0.084 不穿兜帽；顶 5.426（全批最高）/ 底 3.889；镜距 0.814；48px 超框 +0.826、hero +0.672；顶点 2,551 / 网格 9。
- 判定：环座与尾翼真实接触兜帽（不再因内部抬高悬空）；火箭保持设计倾斜（GLB 已烘焙 −0.08 与内部 +0.20，wrapper 未重复旋转）；嫩芽隐藏后不从箭体/尾翼间伸出；随 Head 漂移 0。
- 未过项 / 建议：**顶部安全区（FIT-CHECK 标阻断项）**——48px 裁鼻尖 0.826、hero 裁 0.672；必须启高帽安全框（建议答题页 viewHeight≈6.48/targetY≈2.43，或按件专项相机），或设计降高 ≥0.83。未来外展尾翼与高马尾/丸子/耳羽需并测。
- 截图：[改前/改后表](screenshots/before-after/sheet-hat-rocket.png) · [48px](screenshots/for-design/v1-hat-rocket-48.png) · [正](screenshots/for-design/v1-hat-rocket-front.png) · [45°](screenshots/for-design/v1-hat-rocket-45.png) · [侧](screenshots/for-design/v1-hat-rocket-side.png)

### 4.7 `hat-lighthouse` · 领航灯塔帽 — PASS

- 最终 transform：`[0, 3.10, 0] / [0,0,0] / 0.955`（未调整）
- 数值：顶 5.354 / 底 3.959 / 宽 1.853；最大嵌入 −0.182（宽塔座落兜帽顶）；座面接触 39 / 嵌入 335；光束 x 最大 1.222（< 48px 矩形半宽 1.854，不穿出矩形，但圆角外缘与塔顶被圆裁）；镜距 0.652；48px 超框 +0.753、hero +0.599；顶点 4,543 / 网格 16。
- 判定：塔座稳定落顶，红白塔身/灯廊/红顶轮廓清楚；光束不承担 48px 主识别（去掉光束仍能认出灯塔）；未压眼镜；嫩芽隐藏/恢复一致。
- 未过项 / 建议：高度超框 0.753 → 高帽安全框；需与火箭/沙漏并排复验安全框档位。未来右侧高发髻/耳饰与光束下沿并测。
- 截图：[正](screenshots/for-design/v1-hat-lighthouse-front.png) · [45°](screenshots/for-design/v1-hat-lighthouse-45.png) · [侧](screenshots/for-design/v1-hat-lighthouse-side.png) · [48px](screenshots/for-design/v1-hat-lighthouse-48.png)

### 4.8 `hat-moon-cradle` · 月牙摇篮帽 — PASS

- 最终 transform：`[0, 3.10, 0] / [0,0,0] / 0.955`（未调整）
- 数值：顶 5.042 / 底 3.583 / 宽 1.722；最大嵌入 −0.427（月牙下弧塞入兜帽左上侧，被兜帽遮挡不外露）；挂星 y 4.06–4.52 位于右侧偏上；镜距 0.450；48px 超框 +0.441、hero +0.287；顶点 2,601 / 网格 3。
- 判定：月牙包住头顶、下端按参考图藏入头侧，不外露不穿脸；挂星不落脸颊/眼镜区，45° 细弧与挂星层次正常；嫩芽隐藏后不从弯月缺口冒出（证据图可见若不隐藏会露出）；48px 48 圆内弯月+单星仍可辨（允许细弧合并）。
- 未过项 / 建议：月牙尖与挂星上缘超框 0.441 → 高帽安全框。正式 v1 无耳饰/长发，月牙下端位于左耳上沿，未来长耳线/耳羽/侧辫须并测（必要时下端外移/缩短）。
- 截图：[正](screenshots/for-design/v1-hat-moon-cradle-front.png) · [45°](screenshots/for-design/v1-hat-moon-cradle-45.png) · [侧](screenshots/for-design/v1-hat-moon-cradle-side.png) · [48px](screenshots/for-design/v1-hat-moon-cradle-48.png)

## 5. 接入前置 / 待办（不在本轮修改范围）

1. **高帽安全框**：7 件在 48px 答题页/36px 入口裁顶（0.117–0.826），6 件在 327 hero 裁顶（0–0.672）。建议先定 48px 高帽档（quiz viewHeight≈6.48、targetY≈2.43；hero327 5.68/2.64）并复验 36/48px 识别；或设计对 rocket/hourglass/lighthouse 降高。
2. **正式规则接入**：`scene.js syncSproutVisibility` 需要按「会隐藏嫩芽的头饰」统一判定（不要只列学科帽）；`look-adapter.adaptLayers` 需解析 `clearSlotsOnWear`（diver: glasses/mask/ear）与 `suppressVisualSlots`（diver: hair 仅渲染隐藏）；tryOn/取消/购买同解析且不动 owned；未知 ID 不改层。契约层测试脚本已就绪（135/135）。
3. **商品接入**：8 件加入正式 `catalog.js`（同 `headwear` 槽，替换 `hat-hood`）；明确 3D 下 `hat-hood` 语义（当前 fallback 成学科帽）；本轮按约束未动。
4. **设计侧补包**：输入包缺 `rules.mjs` 依赖的 `items.mjs`；`headwear-review.json` 声称的「8% 顶部安全区」不足覆盖本批（rocket 需 +0.83/5.42 顶）。
5. **后续可测项**：3D 长发/胡子/耳饰/面具上线后补内腔与互斥组合；目标低端机测 diver（27,665 顶点/22 网格）与 rain-cloud（12,762/9）帧率/内存；若高帽安全框上线，需真机复拍 48px 答题页与 36px 入口实机截图（本轮为 harness 按 beta.7 look-snapshot 口径生成）。

## 6. 交付物

- [out/v1-fit-results.json](out/v1-fit-results.json)：逐件 status、改前/改后 transform、检查项、数值、截图索引、futureHairRisk、接入前置
- [v1-fit-results.csv](v1-fit-results.csv)：按 `v1-fit-results-template.csv` 列头填写（UTF-8 BOM）
- [out/v1-transform.json](out/v1-transform.json)：回传设计的最小 transform 表（含 GLB sha256、设计烘焙旋转说明）
- [out/measurements.json](out/measurements.json)、[out/rules-test.json](out/rules-test.json)
- [screenshots/](screenshots/)（240+ PNG，量化 128 色控制体积；`for-design/` 为 FIT-CHECK §9 命名）
- [harness/](harness/)：`fit.js`（正式 v3 模块复验场景）、`serve.mjs`、`run-review.mjs`、`rules-test.mjs`、`compose.py`、`vendor/`（feat 5041575 正式 v3 模块副本）
- [fit-log.md](fit-log.md)：换算依据、测量方法、复现命令与踩坑记录
- [assets/](assets/)：正式 `xingya-base.glb` / `xingya-mask.png`（sha256 已核对）
