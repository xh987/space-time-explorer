# 星芽 v1 · 首批裤鞋 8 件接入说明

包 schema：`xingya.bottoms-shoes-integration-package/v1`  
日期：2026-12-19  
设计分支：`design/xingya-bottoms-shoes`  
基线：`4a546c7`  
参考运行时：`origin/feat/xingya-beta8`（`e13d8dd`）

> 这是设计/资产交接包，不是已注册商品包。未修改基础 GLB、原 UV mask、正式商品配置、价格、拥有权、支付或发色。当前主工作区是精简快照，没有 `src/v3`；本包用 beta.8 的实际渲染器做静态试穿验收，但**没有声称已完成应用内槽位接入、真机或动画验收**。

## 1. 首批清单与配比

4 裤 + 4 鞋。5 个沿用旧商品 ID，3 个新增设计 ID。

| ID | 名称 | 槽位 | 价格（金币） | 价格性质 | 三角面 | 识别点 |
|---|---|---|---:|---|---:|---|
| `bot-pants` | 长裤 | bottom | 150 | 旧目录已有 | 1,452 | 靛蓝直筒、同色腰头 |
| `bot-cargo` | 工装裤 | bottom | 190 | 旧目录已有 | 3,252 | 橄榄绿、双侧立体袋 |
| `b7-bottom-cloud-jogger` | 云朵束脚裤 | bottom | 180 | 新增建议，未生效 | 3,484 | 薄荷绿、侧条、云朵贴布 |
| `b7-bottom-star-shorts` | 星章短裤 | bottom | 170 | 新增建议，未生效 | 1,792 | 雾蓝卷边、金星、贴合腿段 |
| `shoe-sneaker` | 帆布鞋 | shoes | 120 | 旧目录已有 | 4,264 | 奶白低帮、蓝色底边、金星 |
| `shoe-boot` | 短靴 | shoes | 150 | 旧目录已有 | 3,648 | 棕色圆头、深底、金扣 |
| `shoe-tall` | 长靴 | shoes | 180 | 旧目录已有 | 3,936 | 炭黑高筒、绑带、小金星 |
| `b7-shoe-orbit-runner` | 星轨运动鞋 | shoes | 200 | 新增建议，未生效 | 6,208 | 青绿/雾紫厚底、星轨侧饰 |

旧价格来源：`src/utils/partnerItems.js @ 4a546c7`。新增价格只是设计建议，需产品/开发确认后再进入正式目录。

## 2. 包内文件

- `models/<id>.glb`：8 个独立程序化模型，无外部贴图、无骨骼、无动画。
- `products/<id>-176.png`：**176×176 透明 PNG**，统一 3/4 视角、裁边后留约 10px 边距。
- `thumbnails/<id>.webp`：176×176 米色底货架图，延续现有配饰包惯例；不是透明图。
- `previews/<id>-quarter-700.png`：700×700 透明单品评审图。
- `tryon/full/<id>-quarter-{430,375}.png`：完整角色试穿，米白/暖灰底，430×430 与 375×375。
- `tryon/lower/<id>-quarter-{430,375}.png`：下半身贴合特写；另有 800px 版本。
- `qa/views/`：每件正面、侧面、背面下半身检查。
- `qa/combinations/`：4 组交叉搭配。
- `qa/*contact-sheet.png`：商品、全身、特写总览。
- `parameters/fit-parameters.csv`、`items.json`：变换、包围盒、面数、颜色、路径和状态。
- `uv/xingya-lower-mask.png`：**补充**下半身蒙版候选，不是原 mask 的就地覆盖。
- `source/`：建模、图片后处理、清单和 mask 生成源码；`lower-layers.js` 是设计参考实现。
- `avatar-cache-key.mjs/.test.mjs`：裤鞋进入组合头像哈希的参考实现与测试。
- `FILELIST.tsv`、`SHA256SUMS`：完整性清单。

### 头像规格

裤鞋在头部圆裁头像中不可辨认，**不生成 36/48/64 单件头像**，也不要把单件试穿图叠成组合头像。若商品详情需要头像，使用 `tryon/full`；若生成完整形象头像，必须按第 6 节把 `bottom/shoes` 纳入缓存键。

## 3. 坐标、根节点和贴合参数

统一 normalized v1 root：

- 脚底约 `y=0`；`+Y` 向上，`+Z` 为脸朝向，`+X` 为角色左侧，右手系。
- 8 个 GLB 的命名根节点均为 identity，几何已经位于 v1 root 坐标。
- **直接加载并加入 avatar root，不要再应用一次 `items.json` 的零变换。**
- 若开发使用 wrapper，只修改 wrapper；不要同时修改 wrapper 和 GLB 根。

关键参数：

| 部位 | 参考值 |
|---|---|
| 左右腿中心 | `x=±0.285` |
| 左右鞋中心 | `x=±0.320` |
| 裤腰 | 约 `y=0.944`，位于上衣下摆内侧 |
| 长裤/束脚裤脚口 | 约 `y=0.315–0.335` |
| 短裤裤脚 | 约 `y=0.657–0.697` |
| 低帮鞋口 | 约 `y=0.375–0.405` |
| 短靴筒顶 | 约 `y=0.473` |
| 长靴筒顶 | 约 `y=0.653` |
| 鞋底最低 | 约 `y=0.004–0.012` |
| 鞋头 | 至 `z≈0.565`，覆盖原 v1 前伸脚部 |

精确包围盒以 `items.json` 和 `parameters/fit-parameters.csv` 为准。所有数值只适用于 v1 固定站姿，不是米，也不是 v2 骨骼坐标。

## 4. 必需的 UV 底层合成（不是只加载 GLB）

原 `xingya-base.glb` 是单 Mesh、无骨骼；`xingya-mask.png` 中 `coat=1 / pants=2 / boots=3 / iris=4`。原裤/靴 diffuse 与 mask 有少量错分，且短裤、低帮鞋会露出原模型的长裤/高靴区域。因此接入不仅是“加载 8 个 GLB”。

### 4.1 每帧/每次换装的顺序

1. 从 `originalTextureData` 创建副本。
2. 按当前上衣执行原有 `recolorXingyaImageData` / `applyTopColor`。
3. **在上衣染色之后**执行裤鞋 `resolveLowerRecolor + paintLowerRegions`；否则 `applyTopColor` 从原图重建时会冲掉裤鞋颜色。
4. 更新基础材质 `map`，设置 `needsUpdate=true`；注意材质可能是数组，不要只处理 `material.map`。
5. 在最终可见 look 或上衣/裤/鞋变化时重算；卸下槽位也要重算。

`source/lower-layers.js` 提供纯设计参考实现，`source/lower-layers.test.mjs` 覆盖 4 条规则。它保留原 diffuse 的明暗，不是整块平涂。

### 4.2 颜色规则

| 最终组合 | pants=2 | boots=3 |
|---|---|---|
| 长裤 + 低帮鞋 | 当前裤色 | 延续裤色，避免旧靴筒露出 |
| 长裤 + 短靴/长靴 | 当前裤色 | 当前鞋靴色 |
| 短裤 + 低帮鞋 | 腿部肤色 `#f0c3a7` | 奶白袜色 `#f3ecd9` |
| 短裤 + 短靴/长靴 | 腿部肤色 | 当前鞋靴色 |
| 仅鞋、无裤 | 腿部肤色 | 按鞋型处理 |
| 完全无裤鞋 | 保留默认 base | 保留默认 base |

### 4.3 补充 mask

`uv/xingya-lower-mask.png` 只把实测下半身三角区域中的原裤蓝/靴红及错标为 `coat=1` 的相关像素补入 `pants=2/boots=3`，并保护黄色上衣像素。原 mask SHA256：

```text
ab3e2dc808cc9492d111b19c8282f1f330b0b73fd9b06bd96d1d308e216ab2f8
```

**不要把补充 mask 直接用于全角色 coat 重染而不做回归。** 先在当前全部上衣、学科衣、发型和卸下组合上比较衣摆边界；若正式实现能按三角形/区域更精确地重染色，也可不采用这张 PNG。基础 GLB 与原 mask 均未修改。

## 5. 开发接入点（按 beta.8；其他分支以实际代码为准）

至少检查：

1. `src/utils/partnerItems.js`：旧 5 个 ID 已存在；新增 3 个需产品确认后再注册。
2. `src/v3/catalog.js`：`SLOT_ORDER / SLOT_NAMES / ITEM_MAP / resolveLook / visibleLayers`。`bottom`、`shoes` 已有商品槽概念，但 beta.8 的 3D 精确模型映射仍把它们列入 `NON_3D_SLOTS`。
3. `src/v3/item-mapping.js`：把已交付 ID 加入精确模型，而不是主题替代；新增 `BOTTOMS_SHOES_MODEL_IDS`，并从 `NON_3D_SLOTS` 移除已支持项。
4. `src/v3/wearables.js`：`RIG_SLOTS`、`itemAnchor()`、`applyLook()`、加载与资源释放。裤鞋使用 avatar root，**不要套用 hand/head socket**。
5. `src/v3/look-adapter.js`、`layerMerge.js`、store：保留并传递最终可见的 `bottom/shoes`，避免 2D 合并层与 3D look 相互删除。
6. `src/v3/scene.js`：接入第 4 节的 UV 合成；与 `applyTopColor` 的缓存和更新顺序一起测试。
7. 商品详情/衣橱：使用 176 透明 PNG 或米色 WebP；试穿页使用完整角色，不要把下半身特写当全身图。
8. 头像生成/CDN：见第 6 节。

### 互斥与层级

- `bottom` 与 `shoes` 是独立槽，可同时穿戴；同槽替换。
- 长裙/连体衣如果未来同时占 `top+bottom`，需另定互斥规则；本批不处理。
- 本批均为不透明 GLB。渲染顺序在基础角色和上衣之后；短裤的贴合腿段使用 `polygonOffset`，若引擎仍有 z-fighting，优先微调该壳，不要放大整个裤管。

## 6. 组合头像与缓存

`bottom`、`shoes` 必须进入最终可见搭配哈希。最低顺序：

```text
hair/hairColor/headwear/ear/face/mouth/beard/glasses/mask/iris/top/bottom/shoes/gloves/back/tool/badge/bg
```

键格式建议：

```text
xingya-avatar-v1:{baseVersion}:{view}:{outfitHash}:{mood}:{size}@{dpr}:{renderVersion}
```

本包 `avatar-cache-key.mjs` 已包含 `bottom/shoes`，`node --test avatar-cache-key.test.mjs` 通过。上线时提升 `renderVersion`，避免旧头像缓存没有裤鞋信息。单件商品 PNG 不参与组合头像拼接。

## 7. 验收状态与开发待办

### 已做

- 8 个 GLB 均从最终文件重新计数：1,452–6,208 三角面，低于 8k/件；无外部贴图。
- 命名根节点 identity、无骨骼/动画；鞋底与包围盒自动检查。
- 使用 v1 原始 GLB 和 beta.8 实际 `XingyaScene/WearableRig` 做静态渲染。
- 每件 3/4 商品图、全身 430/375、下半身 430/375、正/侧/背检查。
- 4 组交叉搭配：短裤+低帮、短裤+长靴、长裤+低帮、束脚裤+跑鞋。
- 6 项 UV/缓存规则测试通过。

### 尚未做 / 不能宣称通过

- 当前精简工作区没有 `src/v3`，所以**未提交应用内注册、商品配置或实际页面集成**。
- 未做行走、跳跃、表情、头部转动、socket 跟随；v1 无真实骨骼，裤鞋目前只跟随 avatar root。
- 未覆盖全部学科上衣、未来长上衣、发型、背饰和所有允许/禁止组合。
- 未做真机 WebGL、不同 DPR、低端机性能、资源释放和 CDN 缓存验收。
- 补充 mask 的衣摆边界需要在所有现有上衣上回归。
- 新增 3 个 ID 的名称、价格、上架顺序需产品确认。

建议开发验收门槛：全部上衣×8 件、裤鞋交叉组合、穿上/卸下/重进页面、连续换装资源释放、430/375 真机截图、行走/表情（若后续接入动画）、头像缓存失效。

## 8. 分批建议

- **第 1 批（本包）**：4 裤 + 4 鞋，优先替换 5 个已有 2D 商品，再上 3 个新增设计。
- **第 2 批**：裙裤/背带短裤 1–2 件、学科主题下装 1 件、跑鞋/帆布鞋配色 1–2 双；先看购买与装配数据，避免继续扩相似裤型。
- **第 3 批**：若数据支持，再做长裙/连体装和动作跟随；它们需要额外的上下装互斥与骨骼方案。
- **发色**：按要求暂停，等开发结论；本包没有发色资产或配置。

## 9. 校验

在本目录：

```bash
node --test avatar-cache-key.test.mjs source/lower-layers.test.mjs
sha256sum -c SHA256SUMS
```

`PACKAGE.json` 与 `FILELIST.tsv` 记录文件字节数和 SHA256。重新生成清单：

```bash
python3 source/build-manifest.py
python3 source/verify-package.py
```
