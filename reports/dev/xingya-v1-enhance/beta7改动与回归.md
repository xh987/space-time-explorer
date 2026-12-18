# beta.7 改动与回归记录（真机 6 条问题，修 1–5，第 6 条出建议）

日期：2026-12-18 · 分支 `feat/xingya-v1-enhance` · 基线 beta.6（`0a9e488` / `31a48bf`）
范围：只改代码与文档，**不打包 APK、不 push、不动 main**。版本号仍由发布侧在打包时决定（`package.json` / `src/manifest.json` 未改）。

## 一、逐条改动

### 1 伙伴页右上角旧 2D 人物 → 已移除

- `src/packageQuiz/companion/companion.vue`：删除 header 里 `<image class="companion-mood-face">`（3D 模式下取 `/static/companion/guide-*.webp` 的那张旧 2D 立绘脸）。
- 清理样式：`companion.vue` 的 `.companion-mood-face`、`pages/profile/profile.vue` 的 reduced-motion 分组、`styles/theme.scss` 的深色托纸分组。
- **不是全局悬浮组件**：全局悬浮的是右下角 `.partner-float`（`XingyaThumb`），保留。header 左侧小头像改为接当前 look（见第 4 条），避免与 3D 形象新旧不一致。

### 2 首帧不再闪旧 2D 全身，改中性占位 + 预加载

- `src/components/Xingya3DAvatar.vue`：
  - 删除 `PartnerAvatar` 回退（旧分层 2D 全身）；3D ready 前只渲染中性占位（底色 + 圆头/肩线骨架 + 右下加载圈），`ready` 后按原有 0.18s 淡入一次性显示；
  - 小程序（`UNI_PLATFORM !== 'h5'`）或 3D 初始化失败时，改渲染 `XingyaThumb` 静态正面静帧，不再走旧 2D 分层；
  - 新增 `failed` 状态，模块加载失败 / 场景构造失败都会落到静态兜底。
- 新增 `src/v3/preload.js`：`preloadXingya3D()` 幂等预热（动态 `import('./scene.js')` + `fetch(GLB, cache: force-cache)` + 解码 UV 蒙版），通过 `requestIdleCallback` 让出首屏；仅 H5。
- 调用点：`App.vue` onLaunch（H5）、伙伴页 `onLoad`（`delay: 0`）。
- 试穿弹层复用同一组件，因此同步生效。

### 3 两个老角色（学者 / 侦察）下架

- 入口与选择器：
  - `companion.vue`：整块「伙伴角色」section、「伙伴角色 只影响性格…」副标题、`companionCharacters` / `characterImage` / `pickCharacter` / `goShop` 与 `COMPANION_CHARACTERS` import 全部移除；被动文案去掉「佩戴角色 +5%」。
  - `pages/profile/profile.vue`：金币商店「🧑‍🚀 伙伴角色」分组、`companionCharacters` / `ownedCharacterCount` / `pickCharacter` / `characterImage` / import 移除；商店入口摘要去掉「角色 x/y」。
- 资源引用：UI 已无 `guide-sage.webp` / `guide-scout.webp` 引用；两个 webp 文件仍留在 `src/static/companion/`（内容包静态资源，不删文件）。
- 残留路由：`pages.json` 里没有角色页/角色详情路由，角色只有「伙伴页 section」与「金币商店分组」两个入口，均已移除，无需隐藏路由。
- 数据兼容（**有意保留**）：`utils/companion.js` 的 `COMPANION_CHARACTERS`、`buyCharacter`、`companionCoinBonus`、`stores/user.js` 的 `buyCompanionCharacter`、存档字段 `companionOutfits.wearingCharacter` 全部保留——老用户已购角色与被动继续生效，只是不再有购买/切换入口。

### 4 答题页预览与答题页头像接当前 look

- 新增 `src/v3/look-snapshot.js`：
  - 离屏场景（默认容器 300×300，`opacity:0` 挂在 body 外）串行渲染；按 `槽位签名 + 取景` 缓存（内存上限 24 条）；
  - 取景 `quiz`：按全身机位渲染（手持/背饰只有全身档显示），再裁「头顶到胯部」（14% / 3% / 72% / 66%），输出 192×192；
  - 最近一组快照写入 `ste_look_snapshot_v1`（派生缓存，不进四层存档、不参与云同步/备份，冷启动直接命中）；
  - 换装即换签名 → 新 key，旧图自然失效；空闲 15s 后释放离屏场景。
- `src/components/XingyaThumb.vue`：新增 `layers` / `mood` / `theme` / `framing` 可选 props。传 `layers` 时走快照；快照未就绪显示中性占位（不回落旧默认形象），就绪后切换；不传时保持原 static 静帧（小程序路径不变）。
- 接入点：
  - 答题页头像 `CompanionMascot.vue`（56×80，`framing="quiz"`，读 `userStore.companionOutfits.layers`）；
  - 伙伴页「答题页预览」`companion.vue`（`framing="quiz"`，读已穿戴 `lookLayers`）；
  - 伙伴页吸顶预览 / 右下浮钮（读 `previewLayers`，试穿即时反映）；
  - 伙伴页 header 小头像、个人页「学习伙伴」入口小头像（同一份 look 快照）。
- 不每帧跑 3D：小图只读缓存/快照，渲染只在换装或首次需要时发生一次。

### 5 初始人物不再是绿色历史全套

- 根因：`src/v3/look-adapter.js` 的 `adaptLayers` 在「未穿戴任何主题槽」时把 `lookForTheme(theme)` 整套写进 look（帽/镜/上衣/背饰/手持/徽章），标记 `empty-theme-preset`。
- 修复：未显式穿戴的槽位一律留空 → 3D 场景回落到模型自带的基础身体 + 初始服装（`applyTopColor` 无 top 时用 base 贴图）。学科主题只作为「未建模商品」的同槽回退（`theme-fallback`）。
- `catalog.js` 的 `lookForTheme` / `defaultLook` 保留（其他调用与调试仍用），`DEFAULT_COMPANION.companionOutfits.layers`（`utils/layerMerge.js`）本来就是全空，无需改；`utils/partnerItems.js` 无默认赠送装备写入；`stores/user.js` 初始化同样只读存档。
- **迁移规则**（`utils/layerMerge.js` 的 `normalizeCompanionOutfits`，读档与云合并都会走）：
  1. 把 `layers` 与五套学科套装逐槽比对（`headwear/glasses/top/back/tool/badge`）；
  2. 命中 ≥5 槽（整包）且其中 ≥4 件**不在 `owned`**（= 当年默认赠送、从未购买）→ 清空这些未购买的槽位；
  3. `owned`、已购件、成就件、集齐解锁的套装背景一律不动；
  4. 零散搭配（命中 <5 槽）或整包但都已购买 → 完全不改；
  5. 迁移幂等：第二次读档不再有变化。

### 6 答题页头像尺寸与槽位可辨建议

见 `reports/dev/xingya-v1-enhance/答题页头像尺寸与槽位可辨建议.md`，附 48 / 64 / 192px 实拍样例（`beta7-shots/`）。结论：建议 64px 圆形容器；48px 只保住帽/镜/服装主色，手持仅剩一个色点、徽章与背饰不可辨。

## 二、回归记录（真实输出）

| 校验 | 命令 | 结果 |
| --- | --- | --- |
| 单测 | `npm run test:xingya` | **47/47 pass**（新增 `tests/xingya-look-migration.test.js` 5 条迁移用例；`xingya-look-adapter.test.js` 空装扮断言改为全空） |
| H5 构建 | `npm run build:h5` | 成功（含 `check-quiz`，产物 `dist/build/h5`，attach-pwa 98 assets） |
| 小程序构建 | `npm run build:mp-weixin` | 成功；产物扫描无 `GLTFLoader` / `xingya-base` / `three.module`；构建后已 `npm run quiz:assets` 并还原 `src/static/quiz/manifest.json` |
| 版本一致性 | `npm run check-version` | **基线已知失败**（非本轮引入）：`package.json` 为 `2.1.5-beta.4`（带后缀）、`updates/version.json` 仍是 `2.1.4 / 2014`、与 `src/manifest.json` 的 `2018` 不一致；版本号归发布侧处理，本轮未改 |
| 浏览器实测（430×932 + 375×812，Chromium + SwiftShader） | Playwright 脚本 18 条断言 | **18/18 pass**：首帧无 `.partner-avatar`、无 `guide-*`、无右上角旧脸、占位存在；ready 后占位消失只剩 1 个 3D 画布；伙伴角色入口消失；答题页预览 / 头像均为 `data:image` 快照且同 look 一致；换帽 / 换镜 / 换手持三处预览均可见变化；375 无横向溢出；新用户初始 look 只有 `{mood:'happy'}`；**console 0 error** |

截图（`/tmp` 临时产物，未入库）：`430-first-frame.png`（占位首帧）、`430-companion-ready.png`、`430-worn.png`、`430-quiz.png`、`375-*`、`mascot.png`、`mini-{base,hat,glasses,tool}.png`。

## 三、影响面与需要回归的点（给测试）

1. 伙伴页：首帧、3D ready、四档表情、试穿/购买、右下浮钮、放大预览。
2. 答题页：右上挂件头像在换装前后是否变化；答题/连击动效不因头像加载卡顿（快照异步，不阻塞）。
3. 个人页：学习伙伴入口小头像、金币商店（角色分组已消失，其余分组计数不含角色）。
4. 老账号：带整套历史/地理…默认装备的存档读档后被清空且库存不变；已购单件、已达成徽章、集齐解锁背景不受影响。
5. 小程序端：无 3D，头像走 static 静帧；`Xingya3DAvatar` 静态兜底不应出现空白。

## 四、已知项 / 后续

- `src/components/PartnerAvatar.vue` 已无任何引用（旧分层 2D 全身渲染器），本轮不删，等确认内容包 `layered` 口径后再清理。
- 快照缓存键为 `ste_look_snapshot_v1`，属于派生数据；如果后续要上云同步，需要先做尺寸上限与隐私评估（当前仅本机、单签名两视图）。
- 头像尺寸建议（64px）需设计确认后再改挂件带宽（当前 56×80）。
