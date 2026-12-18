# 星芽 v1：表情盘点、对照与 44 件贴合审计

日期：2026-12-18  
分支：`design/xingya-v1-expression`  
范围：v1 基础模型，不包含已停止的 v2 头/身体实验。

## 0. 本轮结论（先看限制）

- **v1 资产、正式运行时代码、商品代码均未修改**：没有新增 GLB/PNG/Canvas 纹理，也没有保留未通过的表情实验代码。
- `calm / think / happy / surprise` 四种心情**已有独立三维嘴组和切换 API**，本目录给出真实 v1 正面、45°对照；但 v1 diffuse 中还烘焙了一张微笑嘴，当前嘴组不能在所有角度完全遮住它。因此这些图是**现状技术对照，不是“四表情已美术验收”**。
- **自动眨眼未接入。** 局部 UV/三角形遮罩路线留下眼白残边、彩色碎块或图集接缝，已放弃；曲面贴片路线能得到完整闭眼的静态概念帧，但近景仍有轻微圆形色差，未达“像长在脸上”的商品级标准。概念帧仅用于后续美术评审，不是已上线功能；所有实验代码已撤回。
- 44 件精确模型审计完成：**必须修 7、可接受 24、后续补验 13**。详见 [items-audit.md](items-audit.md)。
- 未提交、未 push、未打包，未改 `main/beta`，未碰 v2 存档。

## 1. v1 材质、UV、face 区域与 mask 盘点

### 1.1 GLB

文件：`src/static/xingya-base.glb`  
SHA-256：`c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51`（复核一致）

- 单主 Mesh：13,188 顶点、18,824 三角面；节点名 `Mesh`。
- 一套 PBR 材质：baseColor / ORM / normal 三张内嵌 JPEG，各 2048×2048。
  - diffuse：264,102 bytes
  - ORM：191,176 bytes
  - normal：335,690 bytes
- `alphaMode=OPAQUE`、`doubleSided=false`、`metallicFactor=1`、`roughnessFactor=1`。
- 归一化后高度约 4.15；脸部正面主要位于 `y≈2.85–3.40, z≈0.65–0.90`。
- 眼中心约 `x=±0.35, y=3.075`；嘴中心约 `y=2.68, z≈0.82`。这些是当前站姿/归一化坐标，不是通用骨骼锚点。

### 1.2 UV 与 face 区域

- 全模型共用一套 UV，脸部不是一个完整矩形，而是多个破碎岛屿；左右眼在图集中的方向也不一致。
- 2048² diffuse 中，左眼非肤色主体约 `x=124–243, y=1022–1137`；右眼约 `x=432–547, y=773–907`（顶行图像坐标，含眼白/虹膜主体，不含全部高光和抗锯齿边缘）。
- 眼白、虹膜、瞳孔/高光并不总是同一个连续岛屿；不能用单个矩形、单次颜色阈值或一个椭圆安全覆盖。
- 原眉毛与头发/帽兜交界相邻，也不适合用大肤色椭圆遮盖。

### 1.3 `xingya-mask.png` 的真实用途

文件：`src/static/xingya-mask.png`，2048×2048，60,618 bytes。  
复核 SHA-256：`ab3e2dc808cc9492d111b19c8282f1f330b0b73fd9b06bd96d1d308e216ab2f8`。

- alpha 全为 255；实际按 **R 通道 ID** 染色：
  - `0` 未分区；`1` coat；`2` pants；`3` boots；`4` iris。
- `src/v3/appearance.js` 的 `PART_ID` 与 `recolorXingyaImageData()` 使用这些 ID；iris 也会随穿搭染色。
- **它是 UV 染色蒙版，不是表情透明遮罩，也不能直接拿来定位眼睛/嘴。**

### 1.4 现有心情链路

- `src/v3/model-character.js` 的 `buildStarSproutAccessories()` 已创建 `mouth-calm / mouth-happy / mouth-think / mouth-surprise`，位于约 `[0, 2.68, 0.835]`。
- `XingyaScene.applyOptions()` 在 `patch.mood` 时调用 `accessories.setMood()`，只切换嘴组可见性。
- `src/v3/look-adapter.js` 的 `moodNumberToEnum()`：`<20 calm`、`<40 think`、`<80 happy`、`≥80 surprise`；本轮未改数值规则。
- 当前没有眼睛、眉毛或自动眨眼实现。
- 换装 `prepareOutfitTextures()` / `applyTopColor()` 会从 `originalTextureData` 重建 `base/history` 纹理。任何未来 diffuse 表情变体都必须在每次重建后重新合成，不能只处理首次加载的 `mat.map`。

## 2. 最小改动方案与本次取舍

### 方案 A：只复用现有嘴组（本轮保留的现状）

- 改动：0；新增资源：0 bytes。
- 切换：沿用 `scene.update({ mood })` / `accessories.setMood(mood)`。
- 回退：恢复 `calm` 或隐藏 `mouth-*` 即可；不影响原 GLB。
- 限制：没有眉眼变化；烘焙微笑仍可能露出，近景和 45°尤其明显。

### 方案 B：局部 diffuse 表情副本（推荐下一步先做小样，不建议直接上线）

- 不拆材质、不改模型 UV、不改 ORM/normal；只从当前 `base/history` Canvas 生成表情副本。
- **前置条件**：先由美术在 diffuse 上精确圈出完整嘴部岛屿（含烘焙嘴角），并在左右眼各岛屿分别建立 mask；不能按世界坐标画大矩形。
- 每次换装/换上衣重建染色纹理后，从最新纹理重新生成；iris 染色必须保留。
- 资源：无额外下载文件；运行时每张 2048² Canvas 副本约 16 MB GPU/内存（未计 mipmap），`base/history` 各一份时需按两份预算。
- 回退：始终保留当前染色原图；表情生成失败就继续用原图与现有嘴组。
- 影响：只改 baseColor，不改材质数量、UV、法线、商品锚点；但需要逐岛屿核对，不能沿用本轮自动阈值遮罩。

### 方案 C：拆出眼部/嘴部材质或重排 UV（眨眼达到商品级的稳妥方案，需先批准影响）

- **拆材质**：把眼/嘴相关三角形分到独立 mesh/material。几何可不变，但会增加 draw call、材质和资源释放分支；必须同步处理 `prepareOutfitTextures()` 当前按 `mat.userData.outfitTextures` 替换贴图的逻辑，并确认 iris 染色不被拆散。
- **重排 UV**：把左右眼、嘴放回独立矩形区域。会改 GLB 网格/UV 和现有染色映射，必须重新生成并校验 `xingya-mask.png`、所有上衣/iris 染色、法线与旧截图；影响明显大于方案 B。
- 因此本轮没有擅自执行 C。

## 3. 四心情对照与眨眼诊断

每种心情均有正面与约 45°头部图，机位、灯光、基础服装一致；未穿戴眼镜/手持等干扰商品。

| 心情 | 正面 | 45° |
|---|---|---|
| calm | [calm-front.png](screenshots/calm-front.png) | [calm-quarter.png](screenshots/calm-quarter.png) |
| think | [think-front.png](screenshots/think-front.png) | [think-quarter.png](screenshots/think-quarter.png) |
| happy | [happy-front.png](screenshots/happy-front.png) | [happy-quarter.png](screenshots/happy-quarter.png) |
| surprise | [surprise-front.png](screenshots/surprise-front.png) | [surprise-quarter.png](screenshots/surprise-quarter.png) |

- 四心情 8 张对照图均为 **1000×1000 PNG**，合计 **7,870,968 bytes（约 7.51 MiB）**；单张约 0.97–1.00 MB。它们是设计验收图，不是运行时资源。
- `screenshots/manifest.json` 记录每张字节数和浏览器错误；最终一次采集 `errors=[]`。
- 眨眼**静态概念帧（未接入、仍有色差）**：[正面](screenshots/blink-concept-front.png) / [45°](screenshots/blink-concept-quarter.png)。
- 早期失败诊断：[UV 遮罩正面](screenshots/diagnostics/blink-unaccepted-front.png)、[凸包纹理正面](screenshots/diagnostics/blink-hull-unaccepted-front.png)；眼岛轮廓数据只适用于 JPEG 顶行坐标，不能直接用于 Canvas UV。
- 运行时新增 GLB/PNG/JPEG：**0**；新增代码：**0**（实验已撤回）。

## 4. 44 件商品审计

准确口径：五学科 35 件（history/geography/morality/biology/chemistry × 7 个商品槽位）+ 9 件 P1。不是 111 行正式衣橱，也不是 38 件旧设计候选。

- 完整报告：[items-audit.md](items-audit.md)
- 机器可读 44 条：[items-audit.json](items-audit.json)
- 联系表与放大图：`item-contact-sheets/`

分级摘要：

- **必须修 7**：5 件学科帽与基础嫩芽共位/穿出；`headwear-fivecrown` 宝石悬空；`glass-star` 星角压眼。
- **可接受 24**：当前固定站姿的可见正面/3–4 角度基本可接受；不等于动态、侧视或真机通过。
- **后续 13**：背饰/背景等缺侧背或完整场景证据，需要补验；“后续”不等于已确认穿模。

证据边界：本轮主要复核既有正式截图、P1 留存图、旧矩阵与源码，**没有重新渲染全部 44 件**。`ok=true` 和截图存在不等于视觉通过；缺失的 110/100 张学科单件正式原图在审计报告中有明确记录。

## 5. 测试与交付状态

- `npm run test:xingya`：74 项，72 通过、2 失败。
  - 失败：`xingya-base-v2.test.js` 的 v2 材质数量与 `_DYE_ROLE` 旧断言；v2 存档和本轮 v1 代码均未改。
- 单独运行 v1 点位、look 映射、商品映射、穿戴、经济边界：**38/38 通过**。
- 浏览器实际加载 v1、四嘴型切换、清空试穿和换装流程无 console error。
- v1 GLB 哈希复核一致；`src/v3`、商品代码、`src/static/xingya-mask.png` 无本轮 diff。
- 工作区原有的 `src/static/quiz/manifest.json` 修改不是本轮产生，未触碰、未还原。
