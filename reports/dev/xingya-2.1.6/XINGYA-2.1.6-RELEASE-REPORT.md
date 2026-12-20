# 星芽 2.1.6 补丁修复与归档报告

- 版本：`2.1.6 / versionCode 2029`，`contentVersion 2026121503` 不变；`updates/version.json` 的 APK 包指针不动
- 分支：`feat/xingya-beta9`（未改 `main`，未 push，未打 APK）
- 工作树 HEAD：`c19831b fix(xingya): 试穿页滚动保留浮动小预览并避让底部 dock`
  - `f452b07 feat: update workspace`（平台工作区快照，包含 2.1.6 前三项修复与版本升级）
  - `2989465 chore(repo): 忽略用户上传附件目录并移出误跟踪文件`（仅 `.gitignore` 与 `git rm --cached .attachments`，工作区附件未删除）
  - `c19831b fix(xingya): 试穿页滚动保留浮动小预览并避让底部 dock`（第四项补丁项 + 回归）
- H5 归档（干净源码 HEAD 构建）：
  - `/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.6/xingya-h5-2.1.6-c19831b.tar.gz`
  - 大小：`44,799,815` 字节（`42.72 MiB`）
  - sha256：`71b45d36718587cc421d758f65262671ac0d6e4248067cd206ef349697a0f42c`
  - 条目：`2286`（顶层目录 `h5/`，与 2.1.5 归档结构一致）

---

## 一、初始形象错误（绿色连帽外套 / 胸前徽章 / 非初始裤鞋）

### 1. 具体 item id 与来源（已核实）

| 用户看到的现象 | 具体来源 | 是否在 owned/layers | 说明 |
| --- | --- | --- | --- |
| 绿色连帽外套 | `history-robe`（青衿研学服，上衣槽，240 金币，学科主题 `history`） | 只有在 `layers.top='history-robe'` 时出现 | 与 2.1.5 归档实测一致：`{
  mood: 'happy',
  top: 'history-robe'
}` 即完整复现用户截图 |
| 米色/非初始裤子 | **不是下衣层**；`history-robe` 的上衣贴图重染会把基础模型裤子从薄荷绿染成历史米色 | 无 `layers.bottom` | 清掉 `history-robe` 后自动恢复初始绿裤 |
| 棕色靴 | 基础模型自带的初始鞋（`v3/model-character.js` 基础身体/初始服装） | 非购买件，不在 owned/layers | 清掉绿外套后仍为初始棕靴 |
| 胸前金色“徽章” | 基础模型内置 `seed-compass`（金色罗盘，`src/v3/model-character.js`，顶点位置约 `(-0.35, 2.16, 0.47)`） | **不在 owned/layers**，也不是 `history-badge` | 2.1.6 起默认隐藏，避免被误认成未购买的胸章；已获得的 `history-badge` 成就徽章仍走独立 3D 模型正常显示 |
| “可能还有眼镜” | 历史主题预设的 `history-glasses`（史官明镜）或旧默认整套里的 `history-cap/back/tool/badge` | 旧默认预设层或 `owned` 含整套时 | 2.1.6 迁移与默认清理会一并清掉旧默认穿戴层 |

**旧绿色历史全套来源**：旧版首次形象把历史学科整套（含金币件）当成默认拥有/默认穿着遗留。当前目录里仍保留的 `catalog.ownedByDefault('history')` 正好返回 5 件金币件：

```
history-cap, history-glasses, history-robe, history-scroll, history-scrollpack
```

2.1.5 实测：当旧档 `owned` 含这 5 件（默认拥有遗留、未购买）、`layers.top='history-robe'` 时，现有 ownership 过滤会认为“已拥有”而保留层，页面即显示绿色连帽外套 + 米色裤 + 罗盘，标签“当前形象·自由搭配”，与反馈截图完全一致（见 `shots/before-2.1.5-legacy-430x932-dpr2.png`，由 2.1.5 归档 `4e7ce01` 同一存档状态实拍）。当前代码没有任何自动发放历史套装的路径（`ownedByDefault` 当前仅定义未调用），初始 look 也不再指向历史主题。

### 2. 2.1.6 改动

- **新档**：`DEFAULT_COMPANION.companionOutfits` 保持 `owned: []`、`layers` 全空；初始 look 只有基础身体 + 模型自带初始服装；`adaptLayers` 空 look 只返回 `{ mood }`，不会自动套历史主题。
- **老档迁移（持久化）**：
  - `src/utils/layerMerge.js` 新增 `clearLegacyHistoryAutoGrant`：若 `owned` 同时包含上述 5 件历史金币件且未持有历史成就徽章 `history-badge`，则清空 `layers` 中所有历史主题件（绿外套、眼镜、帽、背饰、手持、徽章）；沿用原 ownership 过滤清掉一切未拥有的普通层。
  - 保留 `owned` 库存不动，也不清空已购件/成就件/套装解锁件；同时拥有整套历史件 + `history-badge` 的活跃/已购存档继续保留穿戴（旧测试 `xingya-look-migration.test.js` 整包已购用例原样通过）。
  - `src/utils/companion.js` 新增 `migrateLegacyDefaultWear(user)`：比较归一化前后的层，只输出被清槽位，不新增存档字段；无变化返回 `nochange` 不写盘。
  - `src/stores/user.js` 新增 `cleanLegacyDefaultWear()` 事务动作；`src/App.vue` 启动时在旧件退款后静默幂等调用一次，把清理结果真正落盘（不只停在内存）。
- **胸前罗盘**：`src/v3/scene.js` 中 `seed-compass` 默认隐藏（两处赋值均为 `false`）。
- **头像同步**：`src/v3/look-snapshot.js` 的 `AVATAR_RENDER_VERSION` 升至 `r10-2.1.6-initial-look`，答题页头像快照缓存整体失效重绘；实测老档清理后答题页快照签名与初始一致，不再出现绿外套/罗盘。

**边界说明**：如果某份存档不是“5 件历史金币件整套默认拥有”的旧默认签名，而是单独 `owned` 了 `history-robe`，系统无法区分“真付费购买”与“单件遗留”，为避免误删付费件不会自动清；本次按用户“没有买过 + 全套初始绿色遗留”的反馈口径处理，并在下方回归点里保留人工核对建议。

## 二、表情「思考」下架

- 表情选择器 `src/packageQuiz/companion/companion.vue` 的 `face3dOptions` 只保留 **平静 calm / 开心 happy / 惊讶 surprise**，不再渲染「思考」。
- 旧值回退：
  - `src/v3/look-adapter.js`：`normalizeExpression` 中 `think / thinking / sad / low / down` 全部映射为 `calm`；`moodNumberToEnum` 20–39 由 `think` 改为 `calm`（<20 仍 calm，<80 happy，≥80 surprise）。
  - `src/v3/model-character.js`：不再构建 `mouth-think` 网格；`setMood('think')` 兜底显示 `mouth-calm`。
  - 当前存档没有持久化的表情字段（`face3dPick` 仅页面 ref，不写存档/云同步），旧档兼容通过 `normalizeExpression` 与心情映射完成，不破坏存档结构。
- **资源证据（非同一哈希）**：
  - 3D 表情是程序化几何（`v3/model-character.js` 里 `mouth-calm` 为轻微 U 曲线、`mouth-think` 为倾斜曲线，均为 `TubeGeometry`，没有独立表情图片资源）。
  - 仓库现有 2D 资源实际哈希均不同（sha256 前 16 位）：
    - `src/static/partner-art/head-thinking.webp` `ac359c03d9cbfb95`
    - `src/static/partner-art/figure-thinking.webp` `2a0019bc8a31fc16`
    - `src/static/partner/expr-calm.png` `e0885ad63e766e35`
    - `src/static/partner/expr-happy.png` `f2259f77302b6a44`
    - `src/static/partner/expr-low.png` `50cfb71cf8e7b7fa`
    - `src/static/partner/expr-tired.png` `684f02a17bbe7196`
    - 历史验收截图 `reports/dev/xingya-v1-enhance/beta6/mouth-calm.png` `111fc4f95108d773` 与 `mouth-think.png` `f37b5b23f8980c26` 也不同。
  - 结论：不是“同一张图片资源同哈希”；实际是两套程序化嘴型在玩家观感上几乎无差别，按产品要求下架思考并统一回退平静。

## 三、旅途收藏预览三件改 3D 256 WebP

- `src/packageQuiz/companion/companion.vue` 的“旅途收藏”三张预览改为复用 `CollectionObjectImage`（`context="list"`、`:owned="true"`、`:lazy-load="false"`），与收藏页同一 resolver：
  - `his-004` 半两钱 → `/static/collection-3d/v1.1/images/list-256/his-004.webp`
  - `his-014` 郑和宝船模型 → `/static/collection-3d/v1.1/images/list-256/his-014.webp`
  - `his-018` 青铜爵 → `/static/collection-3d/v1.1/images/list-256/his-018.webp`
- 未映射件仍回退旧 2D `item.asset`（由 `resolveCollectionObject` 原逻辑保证，单测覆盖）。
- 四档实测旅途收藏预览网络请求：3 个 `list-256` 请求（his-004 / his-014 / his-018），0 个 `/static/collect/his-*` 旧 2D 请求；收藏页历史分区三件卡片图片 URL 与预览完全一致；截图见 `shots/*-collection-preview.png` 与 `shots/*-collection-page.png`。

## 四、追加补丁：试穿页滚动保留右下角浮动小预览

- 根因：原 `.partner-wardrobe { z-index: 17 }` 把整个衣橱抬成独立层，盖住了 `z-index: 16` 的 `.partner-float`；往下滚选款时小预览被衣橱面板遮住而“消失”。另外原浮钮只显示头部快照且点击打开放大弹层，不是回顶。
- 2.1.6 改动（`src/packageQuiz/companion/companion.vue`）：
  - `.partner-wardrobe` 不再设置 `z-index`；`.partner-float` 升为 `z-index: 24`（高于衣橱网格与吸顶预览，低于底部 dock `z-index: 25` 与弹层 `z1200+`）。
  - 浮窗改为 64×80 圆角小卡片，内嵌 `XingyaThumb view="full"`（56×70 全身快照，`:layers="previewLayers"`），试穿换装时实时更新；保留试穿件数角标。
  - 底部基础位 `calc(88px + env(safe-area-inset-bottom))`；`updateFloatLayout` 在滚动/缩放/衣橱尺寸变化/试穿件数变化时量测 `.pw-dock` 实时位置，若 dock 回到文档底部则动态抬高浮窗（`vh - dock.top + 12px`），滚到列表底部也始终可见且与 dock、按钮矩形零重叠。
  - 点击浮窗执行 `scrollToHero()` 直接 `window.scrollTo(0, 0)` 回到顶部主预览，不打开放大弹层（放大仍可点顶部预览）。
  - 仅在伙伴页（试穿/衣橱）渲染；商店页复用的 `PartnerWardrobe.vue`、`profile.vue` 未加任何浮窗，实测商店“伙伴单品”页 `.partner-float` 数量为 0。

## 五、验证结果（真实输出）

### 1. 版本校验

```
npm run check-version
[check-version] OK
  versionName    2.1.6
  versionCode    2029（单调发布序号）
  contentVersion 2026121503
  下一版 versionCode 至少 2030
```

### 2. 单元/回归测试

```
npm run test:xingya
# tests 222
# pass 222
# fail 0
```

新增 `tests/xingya-2-1-6-fixes.test.js`（11 个用例）覆盖：新档 owned/layers 全空与空 look；老档未拥有层清理、已购件保留、库存不动、幂等；截图同款历史整套默认遗留清理（含整套 6 槽）；已购整套含历史徽章保留；思考下架/回退 calm/心情 20–39；3D 无 `mouth-think` 且 `setMood('think')` 显示 calm；选择器无思考；罗盘隐藏；收藏三件 256 WebP + 未映射旧 2D 回退；试穿浮窗结构/层级/避让/回顶/商店无浮窗源码断言。

### 3. 构建

- 在干净源码 HEAD `c19831b` 上执行 `npm run build:h5` 成功（`sw v2.1.6-7eb02750`，预缓存 103 个 assets）。
- 构建后 `src/static/quiz/manifest.json` 已还原；源码/测试与 HEAD 一致。

### 4. 四档浏览器验收（430/375 × DPR2/DPR3）

脚本：`reports/dev/xingya-2.1.6/verify-2-1-6.mjs`；原始结果：`reports/dev/xingya-2.1.6/results.json`；截图：`reports/dev/xingya-2.1.6/shots/`。

四档全部 **9/9 步骤通过、consoleErrors=0、无横向溢出**：

| 档位 | 新档初始 | 老档修复后 | 收藏预览 256 请求 / 旧 2D | 试穿浮窗（中部/列表底/整页底） | 回顶 | 商店浮窗 |
| --- | --- | --- | --- | --- | --- | --- |
| 430×932 DPR2 | owned 0 / layers 0 / look `{mood:happy}` / 罗盘隐藏 | owned 保留 5 件 / top 清空 / 罗盘隐藏 / 快照 `r10-...` | 3 / 0 | 均可见、hitFloat=true、overlapDock/Buttons=false | scrollY=0、modal=false | 0 |
| 430×932 DPR3 | 同上 | 同上 | 3 / 0 | 同上 | 同上 | 0 |
| 375×812 DPR2 | 同上 | 同上 | 3 / 0 | mid: floatY=644,dockTop=747；bottom: floatY=525,dockTop=617.9；pageBottom: floatY=644；均无重叠 | scrollY=0、modal=false | 0 |
| 375×812 DPR3 | 同上 | 同上 | 3 / 0 | 同上 | 同上 | 0 |

- 表情选择器四档均只显示 `平静 / 开心 / 惊讶`；旧 `setFaceExpression('think')` 返回 `expression=calm`、`mouth-calm` 可见、无 `mouth-think` 网格。
- 试穿选款挑选 `geography-hat`（未拥有金币件，220）后浮窗全身快照 src 发生变化（实时换装生效），dock 文本 `已选 1 件 合计 220 … 清空 购买并穿戴·220`。
- 收藏页对照三件：`半两钱 → his-004.webp`、`郑和宝船模型 → his-014.webp`、`青铜爵 → his-018.webp`，与预览一致。
- 重点截图：
  - 修复前（2.1.5 归档同款状态）：`shots/before-2.1.5-legacy-430x932-dpr2.png`、`shots/before-2.1.5-collection-preview-430x932-dpr2.png`
  - 修复后：`shots/*-fresh-companion.png`、`shots/*-legacy-after-companion.png`、`shots/*-fresh-quiz.png`、`shots/*-legacy-after-quiz.png`、`shots/*-expression-calm.png`、`shots/*-collection-preview.png`、`shots/*-collection-page.png`
  - 试穿浮窗：`shots/*-tryon-float-bottom.png`、`shots/*-tryon-float-page-bottom.png`、`shots/*-tryon-back-top.png`、`shots/*-shop-partner-no-float.png`

## 六、复现步骤、影响范围与回归点（交付测试）

### 复现 / 验收步骤

1. **新档初始**：清空本地数据 → 进入伙伴页。预期 `owned=[]`、layers 全空；立绘为米白连帽基础外套 + 初始绿裤 + 棕靴，无罗盘；表情只有 平静/开心/惊讶；答题页头像无绿色外套、快照签名以 `r10-2.1.6-initial-look|` 开头。
2. **老档（截图同款）**：在旧档/造数写入 `owned = [history-cap, history-glasses, history-robe, history-scroll, history-scrollpack]`、`layers.top = 'history-robe'`（无 `history-badge`），重启。预期启动后静默清空历史层并落盘，owned 仍在；伙伴页立绘回基础形象，无绿外套/罗盘/米色裤，答题页头像同步。
3. **已购保护**：`owned` 同时包含上述 5 件 + `history-badge`（或拥有其他付费件并穿戴）时，重启后穿戴与库存不变，不出现退款/丢失。
4. **表情**：进入伙伴页看选择器无“思考”；旧心情值 20–39 或调用 `think/thinking` 显示平静；旧档结算/读档无报错。
5. **收藏预览**：解锁/种子 `his-001/his-004/his-014/his-018`（最近 3 件为半两钱/郑和宝船模型/青铜爵）→ 伙伴页“旅途收藏 4/100”下方三张为 3D 256 图，Network 仅 3 个 `list-256` 请求、0 个旧 2D；与收藏页历史分区同图。
6. **试穿浮窗**：430/375 进入伙伴页 → 衣橱选一件未拥有金币件点“试穿” → 往下滚到列表中部、列表底部、整页底部。预期右下角始终可见全身小预览、随试穿变化；与底部 `已选/合计/清空/购买并穿戴` 按钮无重叠、按钮可点；点小预览立即回顶部主预览且不弹放大层；商店“伙伴单品”页无此浮窗。

### 影响范围

`src/utils/layerMerge.js`、`src/utils/companion.js`、`src/stores/user.js`、`src/App.vue`、`src/v3/scene.js`、`src/v3/look-adapter.js`、`src/v3/model-character.js`、`src/v3/look-snapshot.js`、`src/packageQuiz/companion/companion.vue`、四个版本文件、`tests/xingya-2-1-6-fixes.test.js` 及相关渲染版本断言测试。

### 需要回归的点

- 老档迁移：历史整套默认遗留 vs 真正购买整套（含徽章）两种存档；旧件退款弹窗不重复；云同步两端 `owned/layers` 合并后不误删付费件。
- 初始形象：伙伴页、答题页/story、头像快照缓存首次重绘（r9 → r10）与离线/弱网回退。
- 表情：平静/开心/惊讶切换、试穿/预览/放大态、心情边界 19/20/39/40/79/80。
- 收藏：未映射收藏回退旧 2D 不破图；列表懒加载与失败占位。
- 试穿浮窗：430/375 与安全区、衣橱分类展开/收起、购买/清空 dock 内容变化、试穿件数增减、商店页无浮窗、横屏/重进页面无监听泄漏。

## 七、归档信息

- 归档路径：`/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.6/xingya-h5-2.1.6-c19831b.tar.gz`
- 源码提交：`c19831b`（基于 `f452b07` 工作区快照与 `2989465` 附件清理提交）
- 大小：`44,799,815` 字节
- sha256：`71b45d36718587cc421d758f65262671ac0d6e4248067cd206ef349697a0f42c`
- 条目数：`2286`
- 未改 `main`、未 push、未打包 APK。
