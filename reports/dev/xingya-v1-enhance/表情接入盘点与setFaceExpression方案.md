# v1 表情接入盘点与 `setFaceExpression` 方案

分支：`feat/xingya-v1-enhance`（从 `feat/xingya-beta5` / `942e3b7` 开出，不含 v2 依赖）
目的：为 beta.6「v1 + 表情/心情」做接口与资源准备。
**决策（beta.6 定稿）**：不走贴图叠加层、不做眨眼，只接 v1 现有四档 3D 嘴型
`calm / think / happy / surprise`；手动表情优先于心情；换上衣不丢嘴型。第 6 节为实施结果。

## 1. v1 现状盘点

### 1.1 模型与贴图

| 项 | v1 实测 |
| --- | --- |
| 网格 | 1 个 Mesh，13,188 顶点 / 56,472 索引 |
| 材质 | 1 个 `MeshStandardMaterial`，3 张 1024×1024 JPEG：diffuse / ORM / normal |
| 属性 | `POSITION` / `NORMAL` / `TEXCOORD_0` |
| 骨骼/形变 | 0 skin、0 morph target、0 animation |
| 脸部件 | 眼睛、眉毛、腮红**画在 diffuse 贴图里**；嘴是独立 3D 小网格 |
| 虹膜染色 | `xingya-mask.png` 的 role 4 = iris，`appearance.js` 会按主题/上衣把虹膜重染（目标 `[205,137,43]`） |
| 嘴 | `model-character.js` 生成 `mouth-calm / mouth-happy / mouth-think / mouth-surprise` 四组，位置 `(0, 2.68, 0.835)` |

关键结论：v1 **没有面部骨骼和形态键**，表情只能走「换贴图 / 贴片 / 3D 小件」三条路，不能照搬 v2 的骨骼表情思路。

### 1.2 现有心情链路

```
userStore.companionMood (0-100)
  → Xingya3DAvatar props.mood
  → look-adapter.moodNumberToEnum
      <20 calm | <40 think | <80 happy | >=80 surprise
  → scene.update({ mood })
  → accessories.setMood(name)  // 只切嘴型，眼睛/眉毛不变
```

| 文件 | 位置 | 作用 | 现状 |
| --- | --- | --- | --- |
| `src/packageQuiz/companion/companion.vue` | L29 | `companion-faces` 表情 chips 带 `v-if="!useLayered"` | **3D 模式下表情条被隐藏** |
| 同上 | L349-356 | `facePick` + `faceOptions`（happy/thinking/surprised/sad） | 只传给 2D `PartnerFigure` / `CompanionStage` |
| 同上 | L21 | `<Xingya3DAvatar :mood=…>` | **没有 `express` 入参** |
| `src/components/Xingya3DAvatar.vue` | L10 / L25 / L73 / L102 | mood prop、初始 look、watch | 只同步 mood，无手动表情 |
| `src/v3/look-adapter.js` | L28-35 | 0-100 → calm/think/happy/surprise | 无 sad/neutral，无手动覆盖 |
| `src/v3/scene.js` | L326-332 | `applyOptions({mood})` | 只调 `accessories.setMood` |
| `src/v3/model-character.js` | L103-139 | 四套嘴型 + `setMood` | 可直接复用为“嘴型层” |
| `src/v3/appearance.js` | L3 / L55-63 | `PART_ID.iris = 4`，按 UV 蒙版重染 | 表情贴图必须避开虹膜，否则主题色丢失 |
| `src/v3/scene.js` | L227-260 / L294-319 | `prepareOutfitTextures` / `applyTopColor` 重新生成 1024² 贴图 | **任何直接画在 diffuse 上的表情会在换上衣时被覆盖** |

### 1.3 2D 回退已有能力

`PartnerFigure` / `CompanionStage` 已接受 `express`（`happy / thinking / surprised / sad`），
`partnerCatalog` 也有 `expr-happy / expr-low / expr-tired / expr-calm` 映射。
3D 失败时组件会回退 2D，这条路径不需要改。

## 2. `setFaceExpression` 接口方案

### 2.1 对外签名

```js
// 场景实例
scene.setFaceExpression('happy', { intensity: 1, fadeMs: 120, source: 'auto' })
scene.clearFaceExpression()          // 回到心情映射
scene.getFaceExpression()
// { name:'happy', source:'texture', applied:true, intensity:1, fallback:null }
```

```js
// 纯函数，便于单测
export const FACE_EXPRESSIONS = ['calm', 'happy', 'think', 'surprise', 'sad', 'neutral']
export function normalizeFaceExpression(input) // happy/thinking/surprised/sad/…
export function resolveFaceExpression({ manual, mood }) // manual > mood enum > 'happy'
```

别名：`thinking → think`、`surprised → surprise`、`low → sad`、`tired → calm`。
手动 `facePick` 为空时跟随心情；`clearFaceExpression()` 等价于 `facePick=''`。

### 2.2 三种实现源（按资源到位情况切换）

> **beta.6 已否决 `texture` 与 `decal` 两条路**：不做贴图叠加层、不新增贴片、不做眨眼，
> 只保留 `mesh`（四档 3D 嘴型）。下表保留作为背景，不再执行。

| source | 做法 | 适用 | 优缺点 |
| --- | --- | --- | --- |
| `texture`（首选） | 设计给 1024×1024、与现有 UV 对齐的 RGBA 表情叠加层；在 `recolorXingyaImageData` 之后合成到当前 outfit/top 贴图 | 眼睛/眉毛/腮红/嘴都要变的表情 | 单材质、无额外 draw call；需缓存，换上衣时要重合成 |
| `decal` | 7 个透明贴片（左/右眉、左/右眼、嘴、左/右腮红），锚到脸部固定点 | 设计只给五官拆件时 | 无贴图重算；侧视可能有视差/接缝，需 depth bias |
| `mesh`（现有） | 复用 `mouth-*` 四组 3D 嘴型，只换嘴 | 资源未到位时的兜底 | 零成本，但眼睛/眉毛不变 |

建议：表情资源若按 UV 出图，走 `texture`；若按五官出图，走 `decal`；两者都缺时自动落 `mesh`。

### 2.3 脸部锚点（v1 实测，供贴片/资源对齐）

| 锚点 | 世界坐标（绑定姿态） |
| --- | --- |
| 左眼中心 | `(-0.23, 3.10, 0.82)` |
| 右眼中心 | `(0.23, 3.10, 0.82)` |
| 左/右眉 | `(±0.25, 3.27, 0.81)` |
| 嘴 | `(0, 2.68, 0.835)`（现有 3D 嘴） |
| 左/右腮红 | `(±0.39, 2.92, 0.72)` |

镜片中心 y≈3.10、眉 3.27、瞳孔线 3.10；表情贴片不得压到镜框（眼镜 z 0.84–0.89）。

### 2.4 合成顺序（必须遵守）

```
originalTextureData
  → recolorXingyaImageData(outfit, mask, topColor)   // 含 iris role 4
  → composeFaceOverlay(expression)                   // 只覆盖眼白/眼睑/眉/嘴/腮红
  → CanvasTexture，按 key 缓存
```

缓存 key：`outfit|topColor|expression`，LRU 上限 8。
`applyOutfit` 与 `applyTopColor` 都必须走同一个 `composeTexture()`，否则换上衣会把表情洗掉。
表情叠加层必须**让虹膜中心透明**，保留 role 4 的主题染色。

### 2.5 回退路径（从高到低）

1. 3D 场景 ready 且 `source` 资源可用 → 应用；
2. 贴图叠加失败/缺图 → 尝试 decal；
3. decal 缺失 → 只用现有 3D 嘴型（`sad` 落 `think`，`neutral` 落 `calm`）；
4. 嘴型也缺失 → 保持原表情并返回 `applied:false, fallback:'none'`；
5. 3D 场景未 ready / onError → 组件回退 2D `PartnerFigure(express=…)`；
6. 场景 dispose 后调用 → 直接 no-op，不抛错。

任何时候都不阻断伙伴页；失败只记 `window.__xingya3d.face = { name, applied:false, fallback }`。

### 2.6 动画与强度

- `intensity` 0–1：嘴型缩放/贴片透明度线性插值；默认 1。
- `fadeMs`：mesh/decal 支持 120–200ms 交叉淡入；texture 源直接切图（单材质无法双贴图淡入）。
- 同一表情重复设置直接返回，不重建贴图。

## 3. 接入改动清单（已按四档嘴型方案落地）

1. `look-adapter.js`：新增 `normalizeExpression()` 与别名表；`moodNumberToEnum` 不动。
2. `model-character.js`：四档嘴型与 `setMood` 原样保留，作为“嘴型层”。
3. `scene.js`：新增 `expression` 状态与 `setFaceExpression / clearFaceExpression / getFaceExpression / applyExpression`；
   `update({mood})`、`reset()`、`setLook()` 末尾都走 `applyExpression()`，**不改贴图管线**。
4. `Xingya3DAvatar.vue`：新增 `express` prop（String），`''` = 跟随 mood；watch 后调用 scene 接口。
5. `companion.vue`：3D 模式新增 4 个 chips（平静/思考/开心/惊讶，键名即 `calm/think/happy/surprise`），传 `:express="face3dPick"`；
   2D 路径 `faceOptions` 与 `facePick` 不动。
6. 不新增表情资源目录，不引入贴图合成缓存。

## 4. 资源合同（已不需要）

beta.6 不接贴图叠加层与五官贴片，本节仅保留为后续可选方案记录，本轮不向设计侧提资源需求。

## 5. 验收点（beta.6 实测结果）

| 验收点 | 结果 | 证据 |
| --- | --- | --- |
| 四档嘴型单独可见 | 通过 | `beta6/mouth-calm/think/happy/surprise.png` |
| 手动表情优先于心情 | 通过（mood=surprise 时仍为 calm） | 浏览器断言 |
| 清空手动表情回到心情映射 | 通过（回落 surprise） | 浏览器断言 |
| 换上衣不丢嘴型（top-robe → biology-coat） | 通过（一直 happy） | `beta6/mouth-happy-after-top-swap.png` |
| 3D 模式表情 chips 可见（430 / 375） | 通过（各 4 个） | `beta6/page-430-full.png`、`page-375-full.png` |
| 375 点击“惊讶”切到 surprise | 通过 | `beta6/page-375-surprise.png` |
| 离页释放 | 通过（disposed 0→1、active 1→0、instances 0） | 浏览器断言 |
| console.error / pageerror | 0 / 0 | 浏览器断言 |

`sad` 没有对应嘴型，按 2.5 的约定落到嘴角下垂的 `think`；`neutral` 落 `calm`。
2D 回退路径（`PartnerFigure` / `CompanionStage` 的 `happy/thinking/surprised/sad`）完全未改。
