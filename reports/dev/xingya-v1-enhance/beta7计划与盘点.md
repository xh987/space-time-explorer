# beta.7 盘点与执行计划（真机 6 条问题）

分支：`feat/xingya-v1-enhance`（beta.6 已提交 `0a9e488` / `31a48bf`）
范围：本轮修 1–5，第 6 条只给设计建议。不打包、不 push、不动 main。

## 1 右上角旧 2D 人物

- 位置：`src/packageQuiz/companion/companion.vue` L11 `<image class="companion-mood-face" :key="companionMoodFace" :src="companionMoodFace">`
- 数据：`companionMoodFace`（L404-416）3D 模式返回 `/static/companion/guide-{tired,low,happy,calm}.webp`，非 3D 返回 `partner-art/head-*.webp`。
- 结论：**不是全局悬浮组件**，只在本页 header；全局悬浮的是 `.partner-float`（L254，右下角，用 `XingyaThumb`，保留）。
- 改法：删 L11 元素；`companionMoodFace` 仅剩 L143/150/256 的 `v-else`（非 3D 路径）使用，保留；清 `.companion-mood-face`（L971）与 `pages/profile/profile.vue:2734`、`styles/theme.scss:212` 里同选择器规则。

## 2 首帧旧 2D 全身

- 根因：`src/components/Xingya3DAvatar.vue` L4-12 在 `!ready` 时渲染 `PartnerAvatar`（旧分层 2D 全身）；试穿预览 L265-273 同一个组件，所以同样闪。
- 改法：
  1. 删 `PartnerAvatar` 回退，改中性占位：同底色 + 骨架（圆头/肩线）+ 加载圈，`ready` 后一次性淡入（现有 `.is-ready` opacity 过渡）。
  2. 小程序（`canRender3D=false`）改为渲染 `XingyaThumb`（正面静帧），不再走 2D 分层。
  3. 预加载：新增 `src/v3/preload.js`，`preloadXingya3D()` 动态 `import('./scene.js')` + `fetch(GLB/mask)` 预热（只 H5），在 `App.vue` onLaunch 与伙伴页/试穿入口调用；GLB 1.44 MB、mask 60 KB。
  4. 冷启动验收：首屏截图无旧全身、无 2D 角色；首帧为占位。

## 3 两个老角色下架（学者 / 侦察）

- 数据：`src/utils/companion.js` L87-90 `COMPANION_CHARACTERS`（`char-sage` / `char-scout`，含 `image: guide-sage/guide-scout`、售价 480/520、被动加成）。
- UI：
  - `companion.vue` L209-233「伙伴角色」整块（含 L215 文案「学者 经验+10% / 侦察 出游消耗-10%」）；相关 `companionCharacters`(L423)、`characterImage`(L527)、`pickCharacter`(L933)、`goShop`(L940)。
  - `pages/profile/profile.vue` L571-近「🧑‍🚀 伙伴角色」商店分组、`companionCharacters`(L1179)、`ownedCharacterCount`(L1199)、`pickCharacter`(L1396)，以及 L229 商店入口摘要里的「角色 x/y」。
- 资源引用：`/static/companion/guide-sage.webp`、`guide-scout.webp`。
- 残留路由：`pages.json` 无角色页；购买走 `userStore.buyCompanionCharacter`（`stores/user.js` L617）→ 下架后 UI 不再可达，store/存档保留（不删已购、不改数值），文档记录。
- 被动文案 L243「佩戴角色 +5%」需同步改为不再提角色。

## 4 答题页预览 / 答题页头像接当前 look

- 两处都用 `src/components/XingyaThumb.vue`：它只读静态 `xingya-front-{full,head,face}.png`（L25-37），所以换装不变。
- 答题页头像 = `src/components/CompanionMascot.vue`（`XingyaThumb` 56×80 head），挂在 `src/packageQuiz/game/game.vue` L146 `.companion-dock`。
- 答题页预览 = `companion.vue` L141-143（56×80 head）。
- 其余静态位：`result.vue` L238（72×105 bust）、`index.vue` L58/68/120、`profile.vue` L212。
- 改法：
  1. 新增 `src/v3/look-snapshot.js`：离屏 `XingyaScene`（`container` 隐藏挂 body，固定 200×260）→ `setLook(look)` + `setWardrobeView('head'|'bust')` + `snapshot()` → dataURL；按 `lookSignature(look)+view` 缓存（Map，上限 ~24）；串行生成、生成后立刻 dispose。
  2. `Xingya3DAvatar` ready 或 look 变化时调用 `warmLookSnapshot(look)`（同伴页已有场景，纯缓存预热）。
  3. `XingyaThumb` 新增可选 `look` prop；无快照时显示静态静帧，有快照后切换（不阻塞）。
  4. 换装 = 新 signature → 新 key，天然失效；旧 key 淘汰。
  5. 验收：换帽 / 换镜 / 换手持后，伙伴页预览与答题页头像都变化。

## 5 初始 look 不要绿色历史全套

- 根因：`src/v3/look-adapter.js` L45-49 空装扮时把 `lookForTheme(theme)` 整套（帽/镜/上衣/背饰/手持/徽章）写进 look，标记 `empty-theme-preset`；`catalog.js` L190-194 `lookForTheme` 取主题 items。
- 改法：
  1. `adaptLayers`：未穿戴时不再填主题预设，只保留 `mood`（+ 无槽位），resolutions 用 `empty`（语义：基础身体 + 初始服装）。`lookForTheme` 保留给其他调用。
  2. 迁移：`src/utils/layerMerge.js` `normalizeCompanionOutfits`（L430+）里，若 `layers` 与某个主题预设整包一致（≥5 槽命中同一主题 items），清空这些槽；**不动 `owned`、不删已购**。
  3. 新用户：`DEFAULT_COMPANION.companionOutfits.layers`（L90-93）已全空，无需改。
  4. 验收：清数据后仅基础身体 + 初始服装；老档整套默认装备被清、库存不变。

## 6 答题页头像尺寸建议（只出建议）

- 输出 `reports/dev/xingya-v1-enhance/答题页头像尺寸与槽位可辨建议.md`：48 / 64px 下各槽位可辨性，给设计选品用；可用快照管线渲 48/64 样例图。

## 回归

`npm run test:xingya`、`npm run build:h5`、`npm run build:mp-weixin`（产物无 three/GLTFLoader/xingya-base，之后 `npm run quiz:assets` + `git checkout -- src/static/quiz/manifest.json`）、430/375、冷启动首帧、换装、答题页、console 0。
