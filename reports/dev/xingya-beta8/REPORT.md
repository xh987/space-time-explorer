# beta.8 Phase 1 接入报告（20 件配饰 + 44 件商品图）

- 分支：`feat/xingya-beta8`（从 `origin/feat/xingya-v1-enhance` 最新 `5041575` 建，含 beta.7 的 1–5 修复；未动 `main`）
- 本地提交，未 push、未合并 `main`、未打包
- 运行环境：Node 22 / Chromium（SwiftShader 软渲染）/ H5 生产构建 `dist/build/h5`

## 一、输入包核验

| 包 | 来源 | 大小 / sha256 | 结果 |
| --- | --- | --- | --- |
| 20 件配饰 | `/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/xingya-accessories-20.tar.gz` | 24,537,282 B / `9b1f62e0…98e24d` | 与给定一致；解包读取 `INTEGRATION.md`、`items.json`、`face-rules.js`、`AVATAR_CACHE_KEY.md` |
| 44 件商品图 | 给定路径 `/trae/shared/agv2_97119…/xingya-product-thumbs.zip` **不存在**；实际位于同目录子文件夹 `…/xingya-product-thumbs/xingya-product-thumbs.zip` | 7,283,026 B / `42bd0607…11ab8`（与给定 sha256 完全一致） | 通过 `ls/find` 定位并校验 sha256 后解包读取 `mapping.json`；未猜测或替换路径 |

说明：解包中间产物仅在 `/tmp/beta8-in/`，仓库只入库正式资源。

## 二、资源入库

- `src/static/xingya-accessories/<id>.glb`：20 件，共 1.9 MB。GLB 根矩阵自带默认 position/rotation/scale，运行时不再重复应用。
- `src/static/xingya-thumbs/*.webp`：
  - 20 件新配饰：包内 176×176 WebP（VP8X 头校验 176×176）；
  - 44 件旧商品图：用包内 `webp-256` 透明单品图逐件替换（44/44 文件 sha256 与包内一致，256×256，44/44 含 alpha 通道）。
- 全部 64 张缩略图实际字节合计 **412,996 B（≈403 KB）**，仍在 500 KB 预算内（仓库测试同步改为 64 张）。
- 44 件原有人物截图/色块替换为透明单品图，未新增其他大图、未动收藏 3D/头饰 batch1。

## 三、20 件配饰接入（按 items.json）

| id | 名称 | 槽位 | 价格 | 取景 | 说明 |
| --- | --- | --- | --- | --- | --- |
| b6-hat-antenna | 灵感双星天线帽 | headwear | 220 | head | GLB |
| b6-hat-perfect-orbit | 全对星环 | headwear | 0 | head | **成就待定**（见下） |
| b6-glass-bolt | 闪电圆框镜 | glasses | 180 | head | 透明镜片 |
| b6-mask-lucky-star | 幸运星面颊贴 | mask | 120 | head | face-paint / none |
| b6-badge-perfect-star | 全对勾星奖章 | badge | 0 | bust | **成就待定**；outfitZ 随上衣切换 |
| b6-tool-pencil | 满分铅笔 | tool | 120 | full | 口袋固定位，不挂 handR |
| b6-hat-open-book | 翻开答案书 | headwear | 220 | head | GLB |
| b6-hat-planet-phone | 星球通讯耳机 | headwear | 240 | head | GLB |
| b6-glass-heart | 心动爱心镜 | glasses | 180 | head | 透明镜片 |
| b6-glass-check-visor | 全对一体护目镜 | glasses | 200 | head | 透明镜片 |
| b6-mask-check-blush | 对勾腮红 | mask | 120 | head | face-paint / none |
| b6-mask-rainbow | 彩虹好运面绘 | mask | 120 | head | face-paint / none |
| b6-glass-monocle | 星轨单片镜 | glasses | 220 | head | 透明镜片 |
| b6-glass-cat-eye | 猫眼飞檐镜 | glasses | 200 | head | 透明镜片 |
| b6-mask-fox | 赤狐半脸面具 | mask | 280 | head | half-face / eye-openings |
| b6-mask-moon-blindfold | 月影遮光眼罩 | mask | 180 | head | blindfold / opaque |
| b6-mask-peacock | 孔雀翎眼影 | mask | 160 | head | eye-makeup / none |
| b6-mask-meteor-tear | 流星泪面绘 | mask | 120 | head | face-paint / none |
| b6-iris-galaxy | 星澜虹膜 | iris | 180 | head | iris-only |
| b6-iris-amber-cat | 琥珀猫瞳 | iris | 160 | head | iris-only |

- 备注：4 件 `b6-hat-*` 属于本 20 件接入包（items.json 明确槽位 headwear），按 Phase 1 范围随包接入；上一轮「头饰正式模型复验」的 8 件头饰（草帽/纸船/火箭等）未接入、未改动。收藏 3D 未接。
- **两件 0 金币成就款**：`items.json` 中 `unlock.type=achievement-suggestion`、`achievementId=null`（needs-product-definition）。处理方式：
  - 商店/换装显示「成就待定」与条件文案，不伪造成就 ID；
  - `achievementPending: true`，`layerOwnedBy` 在未拥有时返回 false；`buyLayer` / `buyLayers` 直接 `locked` 拒绝（不会 0 金币白送）；可试穿预览；不写 `owned`；
  - `item-mapping` 汇总 `definitionNeeded=2`、`achievementPending=2`，待产品给正式成就 ID 后补绑定即可。
- **数据口径差异记录**：`items.json` 顶层 `eyeCoverage` 对 `b6-mask-lucky-star` / `b6-mask-check-blush` / `b6-mask-rainbow` 写的是 `unknown`，但包内 `face-rules.js`、`face-rules.test.mjs` 与 `mutexGroups` 均按 `face-paint / none` 处理（允许与 iris 共存）。本轮按 `face-rules.js` 契约实现；如产品认为应保守为 unknown，需要改 `face-rules.js` 与对应测试。

### 穿着与渲染

- `src/v3/accessory-catalog.js`：20 件正式目录（id/名称/槽位/价格/取景/颜色/渲染顺序/脸部属性/成就待定标记/GLB 路径/徽章 outfitZ）。
- `src/v3/catalog.js`：
  - 新增 `iris` 槽与 `SLOT_NAMES.iris='虹膜'`；`SLOT_ORDER = [headwear, glasses, mask, iris, top, back, tool, badge, bg]`；
  - 新增 `SLOT_RENDER_ORDER`（bg -10…面绘/腮红/眼影 3 → 眼罩/狐面/iris 4 → 眼镜 5）；
  - `ITEM_MAP` 纳入 20 件（总计 64 个可渲染精确模型），`ALL_ITEMS` 保持 35 件学科商品不变；
  - `RENDERLESS_FACE_ITEMS` 登记老存档 `face-glasses`/`face-mask` 与旧 4 件面罩：保留在 look 参与互斥与抑制，但不创建 3D 对象；
  - `resolveLook` 保留 `mask`/`iris`，执行脸部互斥并清除空串槽位。
- `src/v3/wearables.js`：
  - GLB 异步加载（拉取 ArrayBuffer 缓存 + 每实例独立解析），`WearableRig.whenReady()` 供快照等待；卸载同槽替换旧对象、过期加载结果自动释放、`dispose()` 标记后不再挂载；
  - 统一设置 `renderOrder`（含透明材质 `depthWrite=false`）、阴影；徽章按当前上衣 8 档 `outfitZ` + clean 切换根节点 z；铅笔保持口袋 root 位；`itemAnchor('tool','b6-tool-pencil')==='pocket'`、`itemAnchor('iris')==='iris'`；
  - `scene.js` 新增 `whenWearablesReady()`，dispose 时释放 wearable rig。
- `src/v3/look-snapshot.js`：渲染前等待配饰加载完成，避免快照缺件。
- **beta.7 的 1–5 行为保持不变**：空装扮只带 mood、未建模件主题回退、首帧占位/预加载、答题页预览接 look、旧版整包预设迁移均未回退；相关原有测试 55 条 + 新增 3 条全部通过。

## 四、脸部互斥规则与老存档兼容

新增 `src/v3/face-rules.js`（由设计包 `face-rules.js` 迁入并接入正式解析器）：

- 同槽互斥：glasses / mask / face / iris 各保留一件；
- glasses + 任意 mask 互斥（沿用 v1 mask 抑制 glasses）；
- `face-mark` 与新 mask 槽（面绘/腮红/眼影/半脸/眼罩）互斥；
- iris 可共存：透明镜片（5 件 `b6-glass-*`、`glass-round/square/star`）、有眼孔面具（`b6-mask-fox`、`mask-eye/butterfly/full/companion`）、不遮瞳面绘/眼影（`b6-mask-lucky-star/check-blush/rainbow/peacock/meteor-tear`）、无 mask 时允许；
- iris 拒绝：遮光眼罩 `b6-mask-moon-blindfold`、墨镜 `glass-sun`、**老存档 `face-glasses` / `face-mask`**（眼覆盖 unknown）、五学科 `*-glasses/goggles`（unknown）；
- 同槽/老存档冲突：`face-glasses` 占 glasses、`face-mask` 占 mask，参与 glasses+mask 互斥；
- 读档/归一化（`partnerCatalog.resolveFace` + `layerMerge.normalizeCompanionOutfits`）：mask 抑制 glasses/face；不透明或未知覆盖的 mask/glasses 使脏数据 iris 丢弃；老 `face-glasses` / `face-mask` 迁移到独立槽并保留；
- 穿戴/购买（`companion.applyFaceConflicts`）：新件优先自动摘下冲突旧件（戴眼罩→摘眼镜与虹膜；戴虹膜→摘遮光眼罩；戴透明明镜 → 保留虹膜；戴面绘→摘旧 face-mark；旧全脸面具吞嘴/胡规则保留）；
- `look-adapter`：保留 `look.mask` 到渲染（不再 `delete look.mask`），新增 iris 精确槽；未建模眼镜仍走同学科主题回退但按请求商品的原覆盖声明判定 iris；`face-glasses` 回退主题镜渲染、`face-mask` 以无模型件保留在 look 中做抑制；
- 商店新增「虹膜」分组；`layerMerge` 的 `LAYER_PREFIX` 增加 `iris: ['b6-iris-']`，`DEFAULT_COMPANION.layers` 增加 `iris: ''`，云合并/读写档不丢 iris。

## 五、组合头像缓存键与答题页 64px 头像

- 新增 `src/v3/avatar-cache-key.js`：
  - `canonicalOutfit`（槽位固定顺序、对象键深排序、去空值，iris 独立进 hash）；
  - 纯 JS SHA-256（浏览器/小程序/Node 通用，已与 Node `crypto` 对拍）；
  - `createAvatarCacheKey({ baseVersion, view, outfit, mood, size, dpr, renderVersion })` → `xingya-avatar-v1:{baseVersion}:{view}:{outfitHash}:{mood}:{size}@{dpr}:{renderVersion}`；`size=48,dpr=1` 与 `48@2` 不同，`renderVersion` 变化失效。
- `src/v3/look-snapshot.js`：
  - `AVATAR_BASE_VERSION='v1-c12e55be'`（`xingya-base.glb` sha256 前 8 位）、`AVATAR_RENDER_VERSION='r2-beta8'`；
  - `lookSignature(look)` = `renderVersion|mood|outfitHash(最终可见槽位)`；`resolveLook` 先剔除 mask 抑制的 glasses，故被抑制件不进 key；
  - `lookSnapshotKey(look, view, size, dpr)` 走正式缓存键格式，内部内存/订阅/本地存储均按新签名失效（beta.7 旧签名缓存自动失效）。
- `src/components/XingyaThumb.vue` 订阅改为新快照键；换装/换 iris 触发重算与重绘。
- **答题页头像 64px**：`CompanionMascot.vue` 从 56×80 改为 **64×88 挂件带（圆形头像 64×64、反馈环 56×56）**；`game.vue` 伙伴坞高度 80→88、进度条右侧留白 64→72、台词右侧 64→72；`framing="quiz"` 仍输出 192×192 快照裁切。
- 实测：430 / 375 下 `.companion-mascot .xt-frame` 均为 64×64 圆形；在答题页把 `layers.iris` 从 `b6-iris-galaxy` 改为 `b6-iris-amber-cat`、再换头饰，头像 `data:image` 快照均发生变化。

## 六、44 件商品图替换与回退

- 44 件 `src/static/xingya-thumbs/<id>.webp` 全部替换为透明单品图（256×256、含 alpha）。
- 个人页金币商店（`profile.vue`）原来优先渐变/色块，现改为 **`thumbImage` 优先**：`image` → 背景渐变 → 色块 → 旧立绘；图片 `@error` 时标记失败并回退旧图/色块，不出现空白。
- 伙伴页换装货架（`companion.vue`）保持 `thumbImage` 优先，新增 `@error` 回退；套装面板（`SubjectSuitPanel.vue`）保持 `thumbImage` 优先并新增 `@error` 回退学科色块。
- 20 件新配饰全部用包内 176×176 WebP，`item.thumbImage` 自动命中 `/static/xingya-thumbs/<id>.webp`。
- 金币商店实测：64 件单品全部 `fillCount=64`、`swatchCount=0`、破图 0；两件成就待定款按钮正确显示「成就待定」。

## 七、验证记录（真实输出）

| 校验 | 命令 | 结果 |
| --- | --- | --- |
| 单测 | `npm run test:xingya` | **58 / 58 pass**（原 55 + 新增 `tests/xingya-beta8-accessories.test.js` 覆盖 20 件字段、成就待定锁、互斥矩阵、适配器、冲突自动摘下、读档归一、缓存键、20 GLB 解析/位置/渲染顺序/透明材质、徽章 outfitZ、铅笔口袋位、WearableRig 同槽替换/异步加载/dispose） |
| H5 构建 | `npm run build:h5` | 成功（`check-quiz` + `build-quiz-assets` + `uni build` + `attach-pwa`；产物含 20 GLB 与 64 缩略图） |
| 小程序构建 | `npm run build:mp-weixin` | 成功；产物 JS 扫描 `GLTFLoader` 0 处、`three.module` 0 处（沿用 H5 专属 3D）；构建后已 `npm run quiz:assets` 还原 `src/static/quiz` 并 `git checkout -- src/static/quiz/manifest.json`；`package-lock.json` 已还原 |
| 浏览器实测 | Playwright + Chromium（SwiftShader）430×932 / 375×812，生产 H5 | **42 / 42 pass**，`consoleErrors=0`，`failedResponses=0`。覆盖：64 件货架无破图、两件成就待定、虹膜槽、20 件 GLB 实际加载到 3D 舞台、戴眼镜/虹膜/头饰预览快照更新、遮光眼罩自动摘镜子/虹膜、戴虹膜反摘眼罩、赤狐面具+虹膜共存、430/375 无横向溢出、答题页头像 64×64 圆形、换 iris/换头饰后头像缓存失效并重绘、金币商店 64 件透明单品图 |
| 版本校验 | `npm run check-version` | 基线已知失败（package.json 带 beta 后缀、updates/version.json 与 manifest 2018 不一致，非本轮引入），本轮未改版本号 |

浏览器结果 JSON：[browser-results.json](file:///workspace/space-time-explorer-rbcsle3h/reports/dev/xingya-beta8/browser-results.json)
截图：[430-companion.png](file:///workspace/space-time-explorer-rbcsle3h/reports/dev/xingya-beta8/screenshots/430-companion.png)、[430-quiz.png](file:///workspace/space-time-explorer-rbcsle3h/reports/dev/xingya-beta8/screenshots/430-quiz.png)、[430-quiz-iris-changed.png](file:///workspace/space-time-explorer-rbcsle3h/reports/dev/xingya-beta8/screenshots/430-quiz-iris-changed.png)、[430-profile-shop.png](file:///workspace/space-time-explorer-rbcsle3h/reports/dev/xingya-beta8/screenshots/430-profile-shop.png)、[375-companion.png](file:///workspace/space-time-explorer-rbcsle3h/reports/dev/xingya-beta8/screenshots/375-companion.png)、[375-quiz.png](file:///workspace/space-time-explorer-rbcsle3h/reports/dev/xingya-beta8/screenshots/375-quiz.png)

## 八、影响面与需要回归的点（给测试）

1. **伙伴页 / 商店**：虹膜槽与 20 件新配饰在货架与金币商店出现；两件成就款不可购买、显示「成就待定」，可试穿预览；旧 44 件缩略图换成透明单品图，货架/套装面板/商店均优先商品图，断图回退色块。
2. **3D 穿戴**：20 件 GLB 的挂点/遮挡/取景（head/bust/full）与透明镜片层级；徽章随上衣切换 z（history-robe 0.69 / geography-jacket 0.705 / morality-vest 0.65 / biology-coat 0.68 / chemistry-robe 0.7 / top-robe 0.705 / top-jacket 0.71 / clean 0.665）；铅笔口袋位；快速连点换装/换 iris 时旧模型释放、不残留。
3. **脸部互斥**：glasses+mask 互斥、面绘/腮红/眼影与旧 face-mark 互斥、iris 与遮光眼罩/墨镜/未知眼镜拒绝、iris 与透明镜/狐面/面绘共存；新件优先摘旧件；读档归一保持幂等。
4. **老存档**：带 `face-glasses` / `face-mask` 的存档迁移到 glasses/mask 槽并保留；与 iris 冲突时保守拒绝 iris；`face-glasses` 仍回退主题镜渲染（外观与 beta.7 接近），`face-mask` 仍无 3D 模型但抑制眼镜/虹膜。
5. **答题页头像**：64px 圆形容器与 64×88 挂件带；换装/换 iris/换表情后快照失效重绘；冷启动本地快照缓存命中（旧 beta.7 签名缓存会失效重算一次）。
6. **beta.7 的 1–5**：首帧占位、空装扮基础形象、旧整套预设迁移、答题页预览/头像接 look 均需回归确认未被本次改动影响。
7. **小程序端**：仍无 3D（`XingyaThumb` 不传 layers 时走 static 静帧）；20 件新配饰在 mp 无 3D 渲染，仅有货架商品图与购买/穿戴状态（H5 专属 3D 链路，与既有 35 件学科 3D 一致）。本次 mp 构建静态目录仍会复制 `src/static/xingya-accessories`（1.9 MB，与既有 `xingya-base.glb` 同机制），若发布包体积敏感需后续统一做按平台排除静态 3D 资源。

## 九、未做 / 待决策

- 两件 0 金币成就款的正式成就 ID 与触发规则（items.json `needs-product-definition`），当前按「成就待定」锁定，不扣费、不白送；需产品给 ID 后在 `partnerItems.js` 的 `ACHIEVEMENT_UNLOCK` 绑定并移除 `achievementPending`。
- 20 件配饰的 2D 单件 PNG (`avatars/`) 不可叠加，未入库；头像快照继续走 3D 合成管线。
- 真机 GPU / iOS Safari / 安卓 WebView 性能与透明镜片排序未实测（全部截图与浏览器断言来自 headless Chromium + SwiftShader）；小程序端 3D 未接。
- 未接收藏 3D、未接头饰 batch1、未接 Phase 2/3 包。

## 十、复现命令

```bash
cd /workspace/space-time-explorer-rbcsle3h
git checkout feat/xingya-beta8
npm run test:xingya
npm run build:h5
PORT=8830 SITE_ROOT=dist/build/h5 node scripts/serve-site.cjs
# 浏览器打开 http://127.0.0.1:8830/#/packageQuiz/companion/companion
# 答题页 http://127.0.0.1:8830/#/packageQuiz/game/game?mode=random&subject=history
# 个人页金币商店 http://127.0.0.1:8830/#/pages/profile/profile
npm run build:mp-weixin && npm run quiz:assets && git checkout -- src/static/quiz/manifest.json
```
