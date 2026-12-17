# 星芽当前渲染体检报告

- 日期：2026-12-17
- 仓库：`space-time-explorer`，提交 `4a546c7`；已核对 `origin/main`，为同一提交
- 方式：实际启动 H5，全新本地存档（Lv.1、0 金币），通过“自由搭配 → 试穿”截图；未购买、未穿戴、未改金币或拥有数据，试穿本身不写存档，也未改业务逻辑
- 结论边界：**当前主线没有启用 3D 星芽**。仓库及远端 `main` 均无 `.glb/.gltf/.fbx/.obj/.vrm`，依赖中也没有 Three.js/VRM。交接记录提到的 VRM/three 试验曾留在独立备份、未进主线，本工作区没有该组件或模型。当前 `figureStyle=layered`，实际是 **512×768 PNG 分层 + CSS 视差**。因此本报告不虚构模型材质、骨骼或三维锚点结论；以下“锚点”指现有 2D 共用画布坐标。

## 一页结论

![关键证据总览](14-evidence-sheet.jpg)

| 严重度 | 问题 | 直接修正方向 |
|---|---|---|
| P0 | 未选发型时，只戴帽饰会让默认短发整体消失，星芽变光头 | 默认发补全只检查 `hair`，不要因存在 `headwear` 而跳过；帽子和头发都保持原画布零偏移 |
| P1 | 新用户默认躯干像一块未完成的白布/内衣，肩、手臂和短裤区域也有明显拼接感 | 优先重画完整基础外衣；若用现有服装验证，`top-tee + bot-pants + shoe-sneaker` 在原坐标即可对齐。不要直接把付费件变成默认拥有 |
| P1 | 前发压在眼镜前面，刘海把两个镜片上缘切成锯齿状 | 最终顺序改为“前发 → 眼镜 → 耳饰 → 头饰”；眼镜不要做全局位移，需同时调整 `layerStack` 顺序和分组/视差归属 |

## 当前实现方式

核心代码：

- [PartnerAvatar.vue:91-129](file:///workspace/space-time-explorer-pgn5rqsv/src/components/PartnerAvatar.vue#L91-L129)：默认头发、back/body/face/front 四组。
- [PartnerAvatar.vue:193-225](file:///workspace/space-time-explorer-pgn5rqsv/src/components/PartnerAvatar.vue#L193-L225)：head/bust/full/圆形头像裁切与缩放。
- [partnerCatalog.js:128-167](file:///workspace/space-time-explorer-pgn5rqsv/src/utils/partnerCatalog.js#L128-L167)：图层请求与最终 push 顺序。
- [companion.vue:19-22](file:///workspace/space-time-explorer-pgn5rqsv/src/packageQuiz/companion/companion.vue#L19-L22)：伙伴页主形象；[companion.vue:240-247](file:///workspace/space-time-explorer-pgn5rqsv/src/packageQuiz/companion/companion.vue#L240-L247)：放大试穿预览。
- [companion-style.json:1-4](file:///workspace/space-time-explorer-pgn5rqsv/src/static/config/companion-style.json#L1-L4)：当前为 `layered`。

**材质/加载**：没有模型加载器、PBR 材质、灯光或骨骼。普通层为 PNG 透明素材；只有发色使用 CSS `filter`。所有素材由 [partnerCatalog.js:15-37](file:///workspace/space-time-explorer-pgn5rqsv/src/utils/partnerCatalog.js#L15-L37) 映射到 `/static/partner/<id>.png`。

**锚点/变换**：各层都是整张 `512×768`，使用 `position:absolute; inset:0; width:100%; height:100%`，没有逐件 pivot、位移、缩放或旋转。共用原点 `(0,0)`，缩放只由展示尺寸决定。现有视差为 back `f=0.35,z=-26`、body `f=0.6,z=0`、front `f=1,z=22`，面部视线平移为 x/y 最多 `6/4px`（展示层 CSS 像素）。

**裁切**：full `[0,0,512,768]`，head `[128,61,256,371]`，bust `[102,61,307,446]`，圆形头像 `[86,76,360,360]`。数组为 `[x,y,w,h]`，见 [PartnerAvatar.vue:193-201](file:///workspace/space-time-explorer-pgn5rqsv/src/components/PartnerAvatar.vue#L193-L201)。

| 槽位 | 当前实现与顺序 | 体检备注 |
|---|---|---|
| 帽饰 `headwear` | `headwear` 最后渲染，归入 front | 与共用画布对齐；但触发默认头发消失 |
| 眼镜 `glasses` | 在 mask、hairFront 之前；归入 face | 镜片位置基本对齐，但被前发遮挡；方框在展示宽 <72px 时不请求 |
| 上衣 `top` | body 组，bottom 之后；head 不显示，bust/full 显示 | `top-tee` 与底模肩、袖口能对上 |
| 背饰 `back` | 最先渲染，back 组，视差最弱 | 背包主体被身体遮住，缺少肩带前层 |
| 手持 | **没有独立手持槽**；只有 `gloves` 手饰，且仅 full 显示 | 无手持物锚点，不能按“手持武器/书本”验收 |
| 背景 `bg` | 不进入 `layerStack`，由 `bgStyle()` 输出 CSS 渐变 | 试穿会读取 `previewLayers`，本次“星夜”可实时生效 |

## 问题 1（P0）：戴帽子后默认头发消失

![戴贝雷帽后的头部](12-head-beret-bald-close.png)

**现象**：初始有棕色短发；未手动选择发型，直接试穿“贝雷帽”后，前后发请求都消失，露出完整光头。放大预览、吸顶小预览和浮层头像同时可见。

**证据**：戴帽后实际 DOM 仅剩 `base-1.png`、`expr-calm.png`、`hat-beret.png`。对照见 [戴帽全身预览](04-phone-beret-preview.png)；手动补选“短发”后头发与帽子恢复同画布对齐，见 [补回短发对照](07-mobile-with-explicit-hair.png)。

**位置**：[PartnerAvatar.vue:91-100](file:///workspace/space-time-explorer-pgn5rqsv/src/components/PartnerAvatar.vue#L91-L100)：

```js
if (base.hair || base.headwear) return base
return { ...base, hair: DEFAULT_HAIR }
```

**修正方向**：

1. 默认补全只判断 `base.hair`，不要因 `headwear` 非空提前返回；即 `if (base.hair) return base`。
2. 不需要移动帽子或头发：`hat-beret` 可见 alpha 包围盒为 `[146,114,387,221]`，`hair-short-front` 为 `[148,166,385,427]`，继续使用 `x=0,y=0,scale=1,rotation=0`。
3. 若其他帽型试戴后出现悬浮，再按件增加偏移，不要给全部头饰统一 y 位移。

**验收**：空发型 + 贝雷帽/皇冠/耳机/兔耳时均保留默认短发；手动选择其他发型仍可替换；head、圆形头像和 full 三处一致。

## 问题 2（P1）：默认身体像未完成的白板/内衣

![默认全身](01-phone-default-full.png)

**现象**：首次进入没有上衣、下衣和鞋。底模胸腹前的灰白梯形块非常显眼，配合直角肩线、独立手臂和赤脚椭圆，更像未穿衣的素体或内衣，而不是完整角色。它比“画风简单”更影响完成度和购买欲。

**位置**：底模 [base-1.png](file:///workspace/space-time-explorer-pgn5rqsv/src/static/partner/base-1.png)，可见 alpha 包围盒 `[144,180,389,744]`；默认只额外叠加表情与头发，见 [partnerCatalog.js:149-158](file:///workspace/space-time-explorer-pgn5rqsv/src/utils/partnerCatalog.js#L149-L158)。

**修正方向**：

- **推荐美术方案**：直接在 `base-1.png` 重画一件完整的基础外衣、短裤和鞋，保留颈部、肩肘和手腕的连接点；所有付费上衣仍按现在顺序覆盖。不要只改颜色，否则轮廓和“白板”观感仍在。
- **低成本验证**：本次真实试穿 `top-tee + bot-pants + shoe-sneaker` 后，白板和赤足感基本消失，见 [基础穿搭对照](08-mobile-basic-clothes-check.png)。三者均为 `512×768`，建议的临时/首发默认件参数就是 `x=0,y=0,scale=1,rotation=0`：
  - `top-tee` 包围盒 `[144,458,389,625]`
  - `bot-pants` 包围盒 `[197,607,331,723]`
  - `shoe-sneaker` 包围盒 `[197,705,340,740]`
- **注意权益**：这三件当前标价合计 430 金币。上述截图只证明贴合，不建议未经产品确认就作为付费物品免费发放。若走“默认三件套”，应新增非卖基础件，或明确赠送并同步拥有列表/归一化规则；仅在渲染层借用付费 ID 会造成“看起来穿了但商店仍未拥有”的不一致。

**验收**：327px 主舞台与 260×360 放大预览中，首屏不再出现白板/内衣感；上衣领口与颈部、袖口与手臂、裤脚与鞋口无断层；未购物品的拥有状态保持正确。

## 问题 3（P1）：前发遮住眼镜，镜片上缘被刘海切碎

![前发与眼镜重叠](13-head-hair-glasses-close.png)

**现象**：戴着圆框眼镜并保留短发时，刘海的锯齿形发梢压在镜片上缘，两个镜片像被啃掉一块。眼镜中心距和眼部位置本身基本正确，问题主要是遮挡顺序。

**位置**：

- [partnerCatalog.js:159-166](file:///workspace/space-time-explorer-pgn5rqsv/src/utils/partnerCatalog.js#L159-L166)：`glasses` 先 push，`hairFront` 后 push。
- [PartnerAvatar.vue:104-121](file:///workspace/space-time-explorer-pgn5rqsv/src/components/PartnerAvatar.vue#L104-L121)：glasses 属于 face，hairFront 属于 front；front 组又有更高视差深度。

按 alpha>20 实测，`glass-round` 与 `hair-short-front` 的重叠占眼镜可见像素 **16.5%**；左、右镜片区域分别约 **10.6% / 13.2%**。这不是几像素的镜腿重叠，而是已经进入镜片区域。

**修正方向**：

1. 最终绘制/堆叠顺序改为：`hairFront → glasses → ear → headwear`；只改 CSS `z-index` 而不改 push 顺序不够，只改数组顺序而不处理 face/front 的 3D 分组也可能无效。
2. 眼镜继续保持原图 `x=0,y=0,scale=1,rotation=0`，不要为避开刘海整体下移；否则会偏离眼睛。
3. 若新增独立 glasses 上层，需保留面部视线跟随，并明确其视差/深度，避免普通状态正常、指针移动后眼镜与脸分离。

**验收**：圆框、方框、墨镜、星形镜分别与短发、马尾、长直发组合；镜片完整、鼻梁居中，镜腿不被耳饰错误覆盖；视差和眨眼关闭规则不回归。

## 不占前三，但建议记录

### A. 双肩包像固定在背后的方形背板

![背包与上衣](06-mobile-top-back-glasses-bg-preview.png)

`back-pack` 先于身体和上衣绘制，因此只能看到包体两侧，没有肩带跨到胸前。不建议整体平移背包来“制造肩带”，这会让包体错位。建议保持主体 `[114,393,399,687]` 与零变换，新增同画布 `back-pack-front.png` 肩带层，对齐 `top-tee` 肩部，渲染在上衣之后；没有前层素材前，可先把它标为“背包背面/腰后包”的视觉预期。

### B. 宽屏主舞台高度计算错误

在 `1214×772` 桌面视口实测，主舞台宽 `360px`、高却为 `558px`，角色只占中间一小段；手机宽 `390px` 时为正常的约 `357×357`。原因是 [companion.vue:933-938](file:///workspace/space-time-explorer-pgn5rqsv/src/packageQuiz/companion/companion.vue#L933-L938) 同时使用 `max-width:360px` 和 `padding-top:100%`，百分比 padding 按更宽的包含块计算。建议改为 `width:100%; max-width:360px; aspect-ratio:1 / 1; padding-top:0`，保留内部绝对定位的 `.companion-hero`。桌面现状见 [宽屏默认图](09-desktop-default.jpg)。

### C. 头饰/耳饰裁切需要逐件验收

head 裁剪窗右边界为 x=384，而 `hat-cap`、`hat-graduate`、`headset-cat`、`helm-knight` 等素材的 alpha 右边界达到 x=390–424；兔耳、兜帽、长发也有纵向越界风险。**素材包围盒越界不等于实际截图一定被裁**，但这些条目必须纳入 head、圆形头像和 full 的逐件截图清单，不能只验收贝雷帽。

## 渲染入口复现

```bash
cd /workspace/space-time-explorer-pgn5rqsv
npm ci
npm run dev:h5
```

打开终端实际输出的地址。本次日志中的地址是：

```text
http://127.0.0.1:4173/#/packageQuiz/companion/companion
```

脚本虽写 `DEV_PORT=5273`，本次实际监听为 `4173`，所以应以启动日志为准。进入“学习伙伴”后：

1. 用全新站点数据得到默认星芽，截取主舞台；或点“自由搭配”的“放大”。
2. 在“头饰”中点“贝雷帽”（未购买会进入试穿），再点“放大”，即可复现光头。
3. 再点“发型 → 短发”，可得到头发与帽子的对照；继续点“眼镜 → 圆框眼镜”可复现镜片遮挡。
4. 分别试穿“短袖 / 长裤 / 帆布鞋 / 双肩包 / 星夜”，可复核默认身体、背饰与背景。试穿只存在本页内存，不写存档。

本次主要截图：

- [手机正面全身](01-phone-default-full.png)
- [默认头部特写](11-head-default-close.png)
- [戴帽后全身](04-phone-beret-preview.png)
- [戴帽光头特写](12-head-beret-bald-close.png)
- [帽子 + 短发 + 眼镜近景](13-head-hair-glasses-close.png)
- [基础穿搭验证](08-mobile-basic-clothes-check.png)
- [上衣 / 背饰 / 背景组合](06-mobile-top-back-glasses-bg-preview.png)
- [桌面宽屏现状](09-desktop-default.jpg)

## 交给开发的验收清单

- [ ] 空发型 + 任意帽饰不再丢失默认头发。
- [ ] 默认造型在 327px 主舞台、260×360 预览、56×80 head 三处均完整。
- [ ] 眼镜在四种发型和 head/full 两档均不被刘海切碎，视差不脱离脸部。
- [ ] 上衣、下衣、鞋保持 `512×768` 共同原点，不引入全局 x/y 补偿。
- [ ] 背包主体不整体位移，肩带前层与上衣层级正确。
- [ ] 桌面 1214px 宽和手机 390px 宽下，主舞台均为正方形。
- [ ] 逐件检查帽饰、耳饰、长发在 head 与圆形头像中的实际切边。
