# 星芽 · 100 藏品改配饰第三批（设计交接）

## 范围与结论

- 来源：b2 `screening.csv` 中 `decision=NEXT` 的 24 件；本批制作 **12 件**，其余 12 件逐件记录未选原因。
- 槽位：头饰 1、发夹 6、耳饰 1、面饰 1、背饰 1、手持 2。没有新增 `hairClip` / `tool` 以外的新槽位；`geo-019` 没有另建 `crown`。
- `bio-013` 初筛为耳饰，本批最终改为 **右侧脸颊鳞片面饰**。原因是 NEXT 24 件没有面饰，且鱼鳞与贝壳耳饰轮廓接近；该调整已写入 `items.json`、`fit-parameters.json` 和选择表。
- 未选 `mor-007` 国旗徽章：图案规范、佩戴角度和商业使用审核无把握；没有变形、改色或擅自商业化使用。`mor-003`、`mor-009` 均按通用纪念/自然主题处理，不宣称官方组织标识。
- 本批止于设计交接，**不继续下一批**。未修改正式商品、价格、成就、所有权、支付、商城或云同步配置，未 push。

## 先看文件

| 文件 | 用途 |
|---|---|
| `qa/products-contact-final.jpg` | 12 件商品图总览 |
| `qa/tryon-contact-final.jpg` | 12 件试穿总览 |
| `qa/source-to-wear.jpg` | 原藏品 → 商品 → 试穿及改造说明 |
| `qa/avatars-final.jpg` | 36/48/64 头像总览 |
| `qa/combinations-contact.jpg` | 旧头饰、眼镜、面具、耳饰、裤鞋代表性组合 |
| `items.json` | 开发条目、来源、建议价、材质、拆件、识别点、规则、资源与实测边界 |
| `fit-parameters.json` | 每件世界变换、实测包围盒、socket、局部偏移、连接件和材质摘要 |
| `compatibility-rules.json` | 逐 ID / 逐槽位兼容矩阵、例外、证据与未测范围 |
| `candidates/SELECTION-B3.csv` | NEXT 24 件的本批去向 |
| `qa/acceptance.json` | 自动验收与逐件风险 |
| `qa/intersection-probes.json` | 分层顶点射线抽样；不是连续碰撞证明 |
| `SHA256SUMS.txt` | 包内全部交付文件校验（依赖目录除外） |

## 商品与默认变换

坐标为 `v1-normalized-avatar-root`：脚底 `Y=0`，角色高 4.15，`+Z` 为正面，`+X` 为角色左侧，Euler XYZ 为弧度。GLB 根节点已烘焙下列默认变换；直接按世界根加载时不要再次应用。

| ID | 来源 | 槽位 | position | rotation | scale |
|---|---|---|---|---|---|
| `cw3-hat-feather` | bio-003 | headwear | `[.55,3.43,.35]` | `[.03,-.16,-.30]` | `.92` |
| `cw3-clip-oracle` | his-003 | hairClip | `[-.69,3.47,.51]` | `[.04,.16,.12]` | `.82` |
| `cw3-clip-salt` | geo-019 | hairClip | `[.69,3.45,.50]` | `[.04,-.12,-.10]` | `.90` |
| `cw3-clip-eco` | mor-009 | hairClip | `[-.73,3.47,.52]` | `[.03,.16,-.08]` | `.80` |
| `cw3-clip-letter` | mor-010 | hairClip | `[-.67,3.42,.50]` | `[.04,.13,.08]` | `.92` |
| `cw3-clip-pinecone` | bio-004 | hairClip | `[.72,3.41,.49]` | `[.04,-.15,-.12]` | `.92` |
| `cw3-clip-element` | che-001 | hairClip | `[.73,3.48,.53]` | `[.06,-.18,.08]` | `.82` |
| `cw3-ear-shell` | bio-007 | ear | 左右件在 GLB 内定位 | 见模型节点 | 1 |
| `cw3-mask-scale` | bio-013 | mask | 右颊 pivot `[.77,2.76,.61]` | `[-.04,.60,-.25]` | 1 |
| `cw3-back-seedbag` | bio-006 | back | `[0,1.70,-.86]` | `[0,0,0]` | `.94` |
| `cw3-tool-gavel` | mor-006 | tool | `[.72,1.50,.63]` | `[.10,-.12,-.12]` | `1.06` |
| `cw3-tool-potion` | che-020 | tool | `[.72,1.47,.62]` | `[.06,-.10,.10]` | `1.02` |

`hat` identity socket 的参考世界点为 `[0,4,.02]`，面部参考 `[0,3.12,.80]`，背部参考 `[0,2.10,-.43]`。若挂到这些 identity socket，使用 `local = rootPosition - socketWorldPosition`，不要再叠加第二次世界变换。耳饰、发夹和手持没有已校准骨骼；发夹直接用世界根，手持不要自行套用旧 `handR` 骨骼变换。

## 改造与安全要点

- **鸟羽**：合并细碎羽枝为圆边羽片，保留灰白羽面、浅金羽轴；帽垫和隐藏夹固定。戴时隐藏 Sprout。
- **甲骨**：保留原刻符与 UV，提取并重新内嵌原 PNG；外加圆角骨质背框。不释读、不改写、不虚构新卜辞。
- **盐晶**：删除石座，重建三枚六边圆头晶柱和金托；不是天然宝石或皇冠。
- **环保徽章**：保留金、蓝、绿、白和叶脉，后别针改隐藏鸭嘴夹；不使用官方组织标识。
- **感恩信**：信封、信纸和红心封蜡固定，不展开、不新增真实信件文字。
- **松果**：保留层叠鳞片和短柄，提高明暗对比，加弧形夹杯。
- **元素方块**：保留现有 C/O 和原子序数 6/8 贴图；不扩展周期表、不补改其他元素数据。
- **贝壳耳饰**：重建圆边扇壳、七条放射肋、奶白铰合和金耳钩，一对占一个 ear 槽。
- **鱼鳞面饰**：圆钝包边、薄壳、五条同心生长纹和透明固定丝；不遮眼、不遮嘴。
- **种子袋**：删除两颗落地散种，袋口三枚种子改固定浮雕；绳端圆钝。外观面朝 `-Z`，商品图使用背视；不表达物种、种植功效或食用。
- **法槌**：删除蓝底座与击发声块，只保留槌头、金箍和斜柄；皮套沿原柄贴合。无敲击动作、声效或伤害表达。
- **装饰瓶**：删除支架和外置环架，瓶塞固定，紫色仅作装饰内芯；无药方、功效、饮用、倾倒或配方玩法。

## 组合规则（设计契约，未接入正式 resolver）

1. **同槽替换**：所有 headwear、hairClip、ear、mask、back、tool 分别与同槽旧件互斥。`hairClip` 与 `tool` 是建议新增的 3D 交接槽；当前正式 2D `LAYER_KEYS` 都没有它们。
2. **发型发色**：发夹不占用 `hair`，不替换前后发；8 个发色 ID 均可按槽位规则共存。9 个发型的实际前后发深度仍需逐套测试。潜水盔只隐藏头发节点，不清空发型所有权。
3. **普通头饰**：纸船、放大镜、沙漏、雨云、月摇篮、火箭、灯塔及 b6 四帽不主动清空 glasses/mask/ear；发夹原则上可共存，但火箭、灯塔、月摇篮等外伸件周围必须逐件检查。帽兜或其他覆盖夹位的头饰默认隐藏发夹，不删除拥有权。
4. **潜水盔 `helm-diver`**：沿用 b1，清空 glasses、mask、ear，隐藏 Sprout、hair/hairFront/hairBack；本批 hairClip 同时隐藏。卸下后不自动恢复被清空装备。
5. **眼镜与面具**：任何 mask 按当前 R1 卸下 glasses，包括旧 5 款、b6 5 款和旧学科眼镜。鱼鳞不遮眼/嘴，因此不清 mouth/beard；旧 full 全脸面具仍按 R2 清空 mouth/beard，`beard-full/long` 的 R3 不变。
6. **耳饰与面具**：贝壳耳饰和面具不同槽；若绑带重叠，面具优先，耳饰可局部视觉隐藏。该隐藏必须进入最终可见搭配与头像缓存键，不得误删 owned 或静默改写用户选择。
7. **背饰**：与现有 `back-pack/back-cape/back-halo/back-expedition`、b2 毛线包同槽；与 bottom/shoes 不冲突。肩带、披风、长发和其他上衣需调 `outfitZ` 与层序。
8. **手持**：与 `b6-tool-pencil`、b2 罗盘/沙瓶及其他 tool 同槽；不做双手各持。默认手在口袋中，本批是掌侧皮套/腕带式可见携带，不是手指骨骼握持。
9. **裤鞋**：`bot-pants`、`bot-cargo`、`b7-bottom-cloud-jogger`、`b7-bottom-star-shorts` 与四款 shoes 分别占 bottom/shoes，可同时穿戴；与本批六类无直接槽位冲突。未来连体装若同时占 top+bottom，需另定规则。
10. **b6 badge/iris**：badge 与本批无槽位冲突；iris 继续遵守其透明镜片/真实眼孔/遮光覆盖规则，不能仅凭“glasses 可共存”或鱼鳞不遮眼推断所有旧面具均可与 iris 共存。

`compatibility-rules.json` 含旧 8 头饰、20 配饰、8 裤鞋、8 发色、眼镜/面具和 b2 饰品的逐 ID 清单。36 个可从旧包直接读取的 headwear/accessory/bottom/shoes ID 已通过槽位校验；正式目录中的 2D ID 另列，未伪装成已加载的 GLB。

## 验收数据

- 12 个 GLB，最大 **630,804 B**，全部小于 **1,048,576 B (1 MiB)**；最高 **7,512 triangles**。
- 12 张 176×176 RGBA 真透明 WebP；12 张 430×430、12 张 375×375 PNG。
- 9 件头部商品（头饰、6 发夹、耳饰、面饰）各有 36/48/64 PNG 与 2×，共 **54 个头像文件**，另有 9 张 327 hero 图。
- 头部商品旧 quiz 安全区与 hero327 最高点检查均为 0 越界；back/tool 标为 `not-applicable-full-body-slot`，没有记作头部安全通过。
- 已查看默认黄帽/黄衣正面、45°、侧面；back/tool 另有背视。代表性旧件组合已渲染，负面对照明确标为“禁止同槽”，不是可搭配结论。
- 射线抽样中羽毛帽座和背包贴背软垫存在预期隐藏接触计数；它会把封闭帽兜/头发体积计入，不能据此宣称无穿插。仍需完整三角面碰撞、动态姿势和 alternate outfit QA。

## 尚未实测 / 接入必做

- 8 发型 × 8 发色的实际滤镜与前后发深度；4 bottom、4 shoes 的3D模型；全部 20 b6 配饰、所有眼镜/面具、披风和其他上衣。
- 骨骼动画、手指握持、衣摆/肩带物理、移动端和连续碰撞。
- 正式 resolver 中 `hairClip/tool` 层、同槽替换、潜水盔/帽兜隐藏、owned/equipped/visible-suppressed 区分及测试。
- 组合头像缓存键必须包含 hairClip、tool、最终可见的耳饰/背饰和所有隐藏状态；单件头像不能直接拼接成组合头像。
- 当前仓库 `PartnerAvatar.vue` 是 512×768 的 2D 分层组件；本包 3D 图来自 v1 GLB 验收台，不是该 Vue 组件的运行时截图。接入前按最终 3D 头像裁剪窗口复核。

## 复建

```bash
cd design/xingya-collectible-wearables-b3
npm ci
npm run build
npm run serve        # 默认 127.0.0.1:8852
# 另开终端
npm run render
npm run export-items
python3 tools/postprocess.py
python3 tools/produce-boards.py
node tools/probe-intersections.mjs   # 需验收服务运行
node tools/combo-render.mjs          # 代表性组合；旧 GLB 已随 harness/legacy 携带
python3 tools/finalize.py
```

Chromium 默认 `/opt/google/chrome/chrome`，可按本机路径修改脚本。`source/collectibles/` 只带本批 12 个源 GLB；`source/*-texture-*.png` 是从原 GLB 提取并去除 bufferView 对齐尾字节的内嵌贴图。完整 100 件仍以原素材包为准：

`ste-collectibles-100-final-v1.zip`，10,416,225 B，SHA256 `b932d00b6f6f72e6b04b13e07f507372f1273b3d7822473d12b06e9d7e84d258`。

v1 base SHA256 `c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51`，归一化高度 4.15。分支 `design/xingya-collectible-wearables-b3`，从 b2 HEAD `296c45908ecd36d5c4c7066d4d8b7b144bb267ee` 创建；本批 commit 以 Git 日志和最终交付回报为准。
