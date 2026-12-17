# 星芽旧件回架 · 第一批

## 基线与分支

- 指定基线：`release/2.1.5-beta.4@31d6921`。该提交确实存在。
- 本分支：`design/xingya-old-batch1`，直接从 `31d6921` 创建；未切换 main / beta，未 push，未打 APK。
- 远端 `release/2.1.5-beta.4` 当前指向 `eded67d`（仅新增验收截图），`feat/xingya-beta5` 的后续缩略图链路不在本基线。本批只把真实缩略图赋给已生成图片的旧 ID，不把原有 44 件指向不存在的文件。
- 坐标：脚底 `y=0`，瞳孔 `y=3.10`，肩线约 `2.70`，面朝 `+z`，背向 `−z`。GLB 为单 Mesh、无骨骼；以下均为静态站立姿态参数。

## 本批状态

| ID | 造型与识别点 | 根 position | rotation | scale | 美术状态 |
| --- | --- | --- | --- | --- | --- |
| `glass-round` | 深棕圆框、浅蓝透明镜片、独立鼻托与镜腿 | `[0,3.10,0]` | `[0,0,0]` | `[1,1,1]` | 静态通过；瞳孔同心，上缘 ≤3.27，未压眉；真机未验证 |
| `glass-square` | 深棕圆角方框、浅蓝镜片、金色铰链 | `[0,3.10,0]` | `[0,0,0]` | `[1,1,1]` | 静态通过；双框 x=±0.285；真机未验证 |
| `back-pack` | 棕色圆角包体、双侧袋、横束带、提手、双胸肩带 | `[0,2.29,-0.70]` | `[0,0,0]` | `[1,1,1]` | 候选；包体居中，外置口袋朝 −z。肩带与厚外套仍有局部穿插，动态/真机未验证 |
| `hat-cap` | 蓝灰圆顶、深蓝帽箍与帽檐、白色侧标、顶部出芽口 | `[0,3.94,0]` | `[0,0,0]` | `[1,1,1]` | 待定返工；已有真实出芽孔，但一体式帽兜曲面使帽箍/帽檐仍有穿插和悬空，不算“像长在身上” |
| `hat-graduate` | 藏青帽壳与方板、金色流苏、顶部出芽孔 | `[0,3.95,0]` | `[0,0,0]` | `[1,1,1]` | 待定返工；方板/流苏/出芽孔可用，帽兜前上沿仍有穿插，动态/真机未验证 |

完整子件尺寸、镜圈半径、包体宽深、帽板尺寸和孔半径见 `src/v3/legacy-design.js`；`fit-parameters.json` 是同一数据的只读快照。所有单位均为模型世界单位，根节点就是 `wear-<id>`。

### 为什么帽子没有宣称最终合格

基础 GLB 的帽兜与头、头发、嫩芽是同一 Mesh，没有独立骨骼或可变形帽兜节点。射线实测 `y=3.8–4.05` 的帽兜前后半径变化很大，且前表面到 `z≈0.71`。通用椭球帽壳只能近似，无法同时满足“不穿帽兜、无可见悬缝、嫩芽不穿帽”。本批保留几何候选和真实开孔，后续需要美术在 GLB 中拆出帽兜/嫩芽节点，或提供帽饰专用形变/避让规则。

## 预览

```bash
npm ci
npx vite --host 0.0.0.0 --port 5281
# 若项目配置自动改端口，以终端输出为准；当前配置实际为 4173。
```

打开 `/design/xingya-old-batch1/preview.html`。可切换 5 件、head/bust/full、前/45°/侧视及三个特写。URL 支持 `?id=glass-round&view=head&angle=front`。

预览与正式换装共用 `WearableRig` / `buildLegacyModel`，不是第二套展示模型。`window.__FITTING__` 提供 `selectItem`、`setView`、`setAngle`、`setShot`、`bounds` 和 `capture`，供自动验收使用。

## 截图

`screenshots/` 中每件包含 `*-front.png`、`*-side.png`、`*-fit-front.png`、`*-fit-side.png`，均为 **430×932**。`manifest.json` 记录世界包围盒、相机和 console/page/HTTP 错误；本批记录为 0。

重新生成（需要本机 Chrome 和 `playwright-core`，不要把临时依赖写入 package.json）：

```bash
npm install --prefix /tmp/xingya-browser-tools --no-save playwright-core
NODE_PATH=/tmp/xingya-browser-tools/node_modules \
  node design/xingya-old-batch1/render.cjs
```

## 集成说明

1. `src/v3/legacy-design.js`：唯一设计参数表；`legacyFit(id)` 读取。
2. `src/v3/legacy-models.js`：程序化几何；不加载旧 PNG。
3. `src/v3/wearables.js`：在 headwear/glasses/back 三个 builder 开头分流到旧件模型。
4. `src/v3/catalog.js`：`LEGACY_3D_VISIBILITY` 注册槽位和 head/bust/full 取景；`ITEM_MAP` 由此生成。价格、成就、拥有权仍以 `src/utils/partnerItems.js` / `partnerCatalog.js` 为准。
5. `src/v3/item-mapping.js`：`EXACT_MODEL_IDS` 加入五个 ID，避免被学科同槽件替代。
6. `src/utils/partnerItems.js`：已出图的本批旧 ID 设置 `thumbImage=/static/xingya-thumbs/<id>.webp`。
7. `src/packageQuiz/companion/companion.vue`、`src/components/SubjectSuitPanel.vue`：图片优先，缺图继续走旧色块/旧立绘。
8. 缩略图：`src/static/xingya-thumbs/<id>.webp`，176×176，由同一 3D 场景渲染，不是旧 2D 图缩放。

## 回归

- `node --experimental-loader ./scripts/test-node-loader.mjs --test tests/xingya-*.test.js`：43 项通过（第一批完成时）。
- 已检查几何顶点有限、瞳孔高度、背包居中、出芽孔、资源替换与包围盒。
- 未做：真机、微信小程序、APK、行走/表情联动、购买支付与成就回归。
