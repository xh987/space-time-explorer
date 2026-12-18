# v1 44 件 canonical 审计清单（合并版）

分支：`feat/xingya-v1-enhance`（`942e3b7`，无 v2 依赖）
构建：v1 H5，430×932，伙伴页逐件只穿一件
证据：`canonical/screenshots/`（132 张三视图 + 头/胸近景、隐藏嫩芽对照、洋红嫩芽对照）
本轮只做审计与合并结论，**不改商品代码**。

> 完整 215 张原图在 workspace 的 `canonical/screenshots/`；git 仅提交清单、接触表与关键近景，避免仓库膨胀。

## 1. 判据与证据等级

### 1.1 分级

| 分级 | 定义 |
| --- | --- |
| 必须修 | 正常浏览（430×932 全景或近景）能看到穿模、悬空、包体被切/识别受损；或与同款/同 base 商品处理不一致导致明显割裂 |
| 可接受 | 只有不可见内部重叠、正常佩戴接触（眼镜腿进头发、帽檐压帽兜、背包用身体做锚点），或设计明确的留空（光环悬于头顶） |
| 后续 | 无穿模/悬空，仅尺寸、握持、观感打磨；不影响本轮验收 |

### 1.2 证据等级

| 等级 | 含义 |
| --- | --- |
| E1 | 430 全景直接可见 |
| E2 | 430 头/胸近景、隐藏对照或洋红对照才能确认 |
| E3 | 正/侧/背三视图均未见异常，测量/对照支持 |
| E0 | 未验证（本轮 0 件） |

### 1.3 本轮方法

- 44 件逐件渲染 `front / side / back` 三视图（430×932）。
- 头饰/眼镜追加 `head-front / head-side / head-back` 近景 + `head-nosprout`（隐藏嫩芽）对照。
- 背饰追加 `bust-back / bust-side` 近景。
- 手持/徽章追加 `bust-front` 近景。
- 三顶王冠追加 `sprout-magenta`（嫩芽染洋红）正/侧/背对照，判断是“穿过冠体”还是“从开放冠口/冠后长出”。

## 2. 合并结论

| 来源 | 必须修 | 可接受 | 后续/待补验 |
| --- | --- | --- | --- |
| 开发侧上一版 | 5（4 背包 + 远征包） | 29 | 10 |
| 设计侧上一版 | 7（5 学科帽 + 五冠 + 星镜） | 24 | 13 待补验 |
| **canonical（本轮）** | **10** | **29** | **5** |

canonical 必须修 10 件：

1. 5 件学科帽：`history-cap`、`geography-hat`、`morality-beret`、`biology-leafhat`、`chemistry-beret` —— 嫩芽穿过闭合帽冠，帽顶长出两片叶子。
2. 4 件学科背包：`history-scrollpack`、`geography-backpack`、`biology-leafpack`、`chemistry-flaskpack` —— 背面被帽兜切掉包体上沿/左半。
3. `glass-star` —— 星形镜片上尖压到眉毛（y 3.302 > 眉 3.27）。

### 与两版差异说明

- **远征包改判可接受**：上一版按侧视/低分辨率背视误判为右侧切边；本轮 `bust-back` 近景显示包体完整、居中、贴背，无切边。
- **五冠改判可接受**：设计侧列必须修，但本轮三冠（cards/atlas/fivecrown）共用同一 `crown-base` 几何与同一 `y=4.16/scale 0.94`，洋红对照显示嫩芽均从开放冠口/冠后长出，冠尖在嫩芽前方，无冠面切割。只改五冠会造成同款不一致；若设计侧有具体角度截图，请补，我们再复核。
- **学科帽从“后续”升为必须修**：设计侧正确。嫩芽从闭合帽冠中心穿出，全景可见；隐藏嫩芽后帽体干净，说明不是帽型自身穿模。
- **学科背包从“设计侧待补验”补为必须修**：背面近景可见帽兜把包体上沿咬掉一块，不是单纯遮挡。
- **星镜从“可接受”升为必须修**：设计侧正确。镜片中心虽对准瞳孔，但五角上尖进入眉毛区域。

## 3. 44 件 canonical 表

> 截图根目录：`reports/dev/xingya-v1-enhance/canonical/screenshots/`。表中 `<id>` 对应 `<id>-front.png / -side.png / -back.png`。

| # | 商品 ID | 槽位 | 分级 | 证据 | 截图 | 判定理由 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | crown-cards | headwear | 可接受 | E3 | `crown-cards-*`、`crown-cards-head-nosprout.png` | 嫩芽从开放冠口/冠后长出，冠尖在前，无冠面切割；冠底坐在帽兜上 |
| 2 | crown-atlas | headwear | 可接受 | E3 | `crown-atlas-*` | 同 1，三冠共用 base，表现一致 |
| 3 | headwear-fivecrown | headwear | 可接受 | E3 | `headwear-fivecrown-*`、`-sprout-magenta-*` | 与 1/2 同 base；洋红对照未见嫩芽切穿冠体。设计侧如坚持必须修，需补具体角度 |
| 4 | glass-star | glasses | **已修** | E2 | `glass-star-head-front.png`、`-head-side.png` | 五角上尖压眉：镜片 bbox 顶 3.302，眉线 3.27 |
| 5 | top-robe | top | 可接受 | E3 | `top-robe-*` | 衣身染色正常，领口贴颈 |
| 6 | top-jacket | top | 可接受 | E3 | `top-jacket-*` | 同上 |
| 7 | back-cape | back | 可接受 | E3 | `back-cape-*` | 上缘藏于帽兜、侧视贴背，背面可见披风下摆 |
| 8 | back-halo | back | 可接受 | E3 | `back-halo-*` | 距身体 0.262，设计上悬于头顶；不压嫩芽 |
| 9 | back-expedition | back | 可接受 | E3 | `back-expedition-bust-back.png` | `bust-back` 近景包体完整、居中、贴背；上一版“切边”为低分辨率误判 |
| 10 | history-cap | headwear | **已修** | E2 | `history-cap-head-front.png`、`-head-nosprout.png` | 嫩芽穿过闭合帽冠，帽顶露出两片叶子；隐藏嫩芽后帽体干净 |
| 11 | geography-hat | headwear | **已修** | E2 | `geography-hat-head-front.png`、`-head-nosprout.png` | 同上，嫩芽从帽冠中心穿出 |
| 12 | morality-beret | headwear | **已修** | E2 | `morality-beret-head-front.png`、`-head-nosprout.png` | 同上 |
| 13 | biology-leafhat | headwear | **已修** | E2 | `biology-leafhat-head-front.png`、`-head-nosprout.png` | 同上 |
| 14 | chemistry-beret | headwear | **已修** | E2 | `chemistry-beret-head-front.png`、`-head-nosprout.png` | 同上 |
| 15 | history-glasses | glasses | 可接受 | E3 | `history-glasses-*` | 圆框中心对准瞳孔，镜腿沿颞侧，不压眉 |
| 16 | geography-glasses | glasses | 可接受 | E3 | `geography-glasses-*` | 细框贴脸，侧视无悬空 |
| 17 | morality-glasses | glasses | 可接受 | E3 | `morality-glasses-*` | 方框中心对准瞳孔，不压眉 |
| 18 | biology-goggles | glasses | 可接受 | E3 | `biology-goggles-*` | 护目镜贴脸，绑带进头发属正常 |
| 19 | chemistry-goggles | glasses | 可接受 | E3 | `chemistry-goggles-*` | 同上 |
| 20 | history-robe | top | 可接受 | E3 | `history-robe-*` | 衣身/领口贴合 |
| 21 | geography-jacket | top | 可接受 | E3 | `geography-jacket-*` | 同上 |
| 22 | morality-vest | top | 可接受 | E3 | `morality-vest-*` | 同上 |
| 23 | biology-coat | top | 可接受 | E3 | `biology-coat-*` | 同上 |
| 24 | chemistry-robe | top | 可接受 | E3 | `chemistry-robe-*` | 同上 |
| 25 | history-scrollpack | back | **已修** | E1 | `history-scrollpack-back.png`、`-bust-back.png` | 背面包体被帽兜咬掉，只剩卷轴与一条绿边 |
| 26 | geography-backpack | back | **已修** | E1 | `geography-backpack-back.png`、`-bust-back.png` | 蓝色包体上沿/左半被帽兜切出缺口 |
| 27 | morality-satchel | back | 可接受 | E3 | `morality-satchel-*` | 侧挎设计，包在髋侧、斜挎带过肩，背面完整 |
| 28 | biology-leafpack | back | **已修** | E1 | `biology-leafpack-back.png`、`-bust-back.png` | 绿色包体被帽兜切掉上沿 |
| 29 | chemistry-flaskpack | back | **已修** | E1 | `chemistry-flaskpack-back.png`、`-bust-back.png` | 紫色包体被帽兜切掉上沿 |
| 30 | history-scroll | tool | 后续 | E3 | `history-scroll-*`、`-bust-front.png` | 贴衣侧、无悬空；无手骨，动作时无握持 |
| 31 | geography-compass | tool | 后续 | E3 | `geography-compass-*` | 同上，最近 0.026 |
| 32 | morality-book | tool | 后续 | E3 | `morality-book-*` | 同上 |
| 33 | biology-lens | tool | 后续 | E3 | `biology-lens-*` | 同上 |
| 34 | chemistry-flask | tool | 后续 | E3 | `chemistry-flask-*` | 同上 |
| 35 | history-badge | badge | 可接受 | E3 | `history-badge-*`、`-bust-front.png` | 贴胸，正面可见，嵌入外套约 0.06 |
| 36 | geography-badge | badge | 可接受 | E3 | `geography-badge-*` | 同上 |
| 37 | morality-badge | badge | 可接受 | E3 | `morality-badge-*` | 同上 |
| 38 | biology-badge | badge | 可接受 | E3 | `biology-badge-*` | 同上 |
| 39 | chemistry-badge | badge | 可接受 | E3 | `chemistry-badge-*` | 同上 |
| 40 | history-bg | bg | 可接受 | E3 | `history-bg-*` | 舞台层，不参与身体碰撞 |
| 41 | geography-bg | bg | 可接受 | E3 | `geography-bg-*` | 同上 |
| 42 | morality-bg | bg | 可接受 | E3 | `morality-bg-*` | 同上 |
| 43 | biology-bg | bg | 可接受 | E3 | `biology-bg-*` | 同上 |
| 44 | chemistry-bg | bg | 可接受 | E3 | `chemistry-bg-*` | 同上 |

## 4. 必须修的改法（本轮不改代码）

### 4.1 4 件学科背包（E1）

- 现状：`x=+0.18`、`y≈2.42`、`z=-0.64`；包体前沿进入帽兜/外套 0.28–0.38，背面被帽兜咬掉。
- 建议：`x→0`；`y-0.20`；`z-0.06`（略向外），再按背视微调。
- 验收：430 背面能看到完整包体矩形，上沿不被帽兜切出缺口；侧视包体前沿与外套缝隙 ≤0.02；肩带不穿帽兜。

### 4.2 5 件学科帽（E2）

- 现状：嫩芽（`sprout`）穿过闭合帽冠，帽顶露出叶片。
- 建议：戴这 5 顶帽时隐藏 `sprout`，卸帽恢复（与 v2 新模型策略一致）；不建议抬高帽子，会变成悬空。
- 验收：`head-front/head-side` 无叶片穿帽；卸帽后嫩芽恢复；三顶王冠与其它配饰不受影响。

### 4.3 `glass-star`（E2）

- 现状：镜片中心 y≈3.10 对准瞳孔，但星形上尖到 3.302，压到眉线 3.27。
- 建议：整体下移 0.02 + 缩放 0.92，或旋转 18° 让上尖避开眉线；保持镜片中心不离开瞳孔。
- 验收：`head-front` 中星形最高点不超过眉线；侧视镜片仍贴脸；430 全景不压眉。

## 5. 证据索引

- 头饰/王冠/星镜近景拼图：`canonical/crown-hat-closeup.png`
- 三冠洋红嫩芽对照：`canonical/crown-sprout-magenta.png`
- 三冠正面放大：`canonical/crown-compare-front.png`
- 背包背面近景：`canonical/sheet-packs-bust-back.png`
- 三视图接触表：`canonical/sheet-headwear-3views.png`、`sheet-glasses-3views.png`、`sheet-tops-3views.png`、`sheet-backs-3views.png`、`sheet-tools-badges-bg-3views.png`
- 单件原图：`canonical/screenshots/`

## 6. 结论

- **canonical：必须修 10 / 可接受 29 / 后续 5 / 未验证 0。**
- 与设计侧一致：5 顶学科帽、`glass-star` 必须修。
- 与设计侧不一致：`headwear-fivecrown` 本轮判可接受（同 base 三冠表现一致，无可见冠面切割），需设计侧补具体角度再定；不建议单独改五冠。
- 与开发侧上一版不一致：`back-expedition` 改判可接受；4 个学科背包维持必须修；学科帽由后续升为必须修。
- 先按此清单对齐，再决定 beta.6 是否把「5 帽隐藏嫩芽 + 4 背包下移居中 + 星镜下移缩放」纳入范围；本轮未动商品代码。

## 7. beta.6 修复结果（10 件已改码并回归）

代码：`src/v3/wearables.js`、`src/v3/scene.js`。证据：`beta6/`（修复后同角度截图、对比表、页面截图）。

| 件 | 改法（落地值） | 修复后证据 |
| --- | --- | --- |
| 5 顶学科帽 | `HEADWEAR_SEAT` 下压帽座：`history-cap -0.02`（帽顶扁，压 0.06 会被帽兜吞掉半个帽体）、`geography-hat -0.06`、`biology-leafhat -0.06`、`morality-beret -0.03`、`chemistry-beret -0.03`；`scene.syncSproutVisibility()` 在 `setLook`/加载完成后按 `look.headwear` 显隐 `sprout` | `beta6/hat-<id>-front.png`、`-side.png`、`cmp-<id>-head-front.png` |
| 4 个学科背包 | 组位置从 `(0.18, 2.42, -0.64)` 改为 `(0, 2.24, -0.69)`：x 偏置归零、下移 0.18、外移 0.05；`morality-satchel` 是侧挎设计，保持 `(0.18, 2.42, -0.64)` | `beta6/pack-<id>-back.png`、`cmp-<id>-back.png` |
| `glass-star` | 星形外径 0.18→0.162、内径 0.085→0.077、镜片 0.067→0.06；整组下移 -0.11。实测上尖最高点 **3.2496 < 眉线 3.27** | `beta6/glass-star-front.png`、`cmp-glass-star-head-front.png` |

回归（全部真实执行）：

- `npm run test:xingya` → 42/42 pass。
- 浏览器 430×932 / 375×812 逐项断言 22/22 pass：四档嘴型、手动优先、换上衣不丢嘴型、5 帽隐藏/恢复嫩芽、星镜上尖标高、3D 表情 chips、375 点击切表情、离页 `disposed 0→1 / active 1→0 / instances 0`、`console.error 0 / pageerror 0`。
- `npm run build:h5` 通过；`npm run build:mp-weixin` 通过，产物无 `three / GLTFLoader / xingya-base`。
- 对比表：`beta6/sheet-10items-before-after.png`（BEFORE 取 `canonical/screenshots/`，AFTER 同角度同尺寸）。
