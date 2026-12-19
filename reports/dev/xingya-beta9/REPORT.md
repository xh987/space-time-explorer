# 星芽 beta.9 发色 + 潜水盔隐藏头发报告

- 分支：`feat/xingya-beta9`（基于 `feat/xingya-perf@8ad1476`）
- 范围：发色离线蒙版 role 5、运行时 shader tint、货架与穿戴/试穿/购买、答题页头像缓存失效、潜水盔真实隐藏头发、回归与性能复测
- 未 push、未打包、未改版本号（仍 `2.1.5-beta.4 / 2018`）

## 1. 离线蒙版 role 5（`xingya-mask.png`）

- 脚本：`reports/dev/xingya-beta9/offline/build_mask.py`
  - 从 `xingya-base.glb` 提取 baseColor diffuse（2048×2048 JPEG）；在 face 岛头发 ROI（470,560–1160,1170）内且原 role==0 的像素中，按棕色明暗规则筛选，再做 8 邻域连通域（保留主发束与 ≥800px 发束）、1px 闭运算补洞，只改写命中像素为 role 5；重复执行幂等，不触碰 role 1–4 与其它 role 0 像素。
- 原图备份：`offline/xingya-mask-before.png`；对比图：`offline/mask-before-after.png`、`offline/hair-role5-before-after.png`。
- 像素占比（2048×2048 = 4,194,304 px）：

| role | 含义 | 优化前像素 | 前占比 | 优化后像素 | 后占比 |
| --- | --- | ---: | ---: | ---: | ---: |
| 0 | 未染色（脸/头发/皮肤/背景） | 1,656,032 | 39.483% | 1,564,743 | 37.306% |
| 1 | coat | 2,021,598 | 48.199% | 2,021,598 | 48.199% |
| 2 | pants | 145,169 | 3.461% | 145,169 | 3.461% |
| 3 | boots | 327,767 | 7.815% | 327,767 | 7.815% |
| 4 | iris | 43,738 | 1.043% | 43,738 | 1.043% |
| 5 | hair（新增） | 0 | 0% | 91,289 | 2.176% |

- role 0 减少量 91,289 == role 5 增量；role 1–4 逐像素计数完全不变；蒙版体积 60,618 B → **65,377 B（+4,759 B）**。
- `strength=0` 像素 diff：旧构建（8ad1476 产出的 `/tmp/h5-before-beta9`）与新构建同一套无发色 look（`history-robe + hat-paper-boat + b6-glass-bolt + b6-iris-galaxy`），冻结姿态后同一镜头逐像素对比 RGBA：
  - 430×932：**0 / 106,929 像素差异**，maxDiff=0；
  - 375×812：**0 / 106,929 像素差异**，maxDiff=0；
  - 文件：`shots/*-strength0-{before,after,diff}.png`、`pixel-stats.json`。
  - 实现上无发色且非潜水盔时不挂载发色 shader（见第 2 节），默认形象直接沿用旧 program，diff=0 不依赖数值巧合。

## 2. 运行时实现

| 文件 | 改动 |
| --- | --- |
| `src/v3/base-cache.js` | 缓存原始 2048 蒙版；新增 `buildHairMaskTexture()` 从 role 5 降采样出 1024×1024 R8 `DataTexture`（2×2 任一拍到即保留，`RedFormat`/`UnsignedByteType`、`LinearFilter`、`ClampToEdge`、`flipY` 对齐 diffuse），约 17ms；新增 `attachHairShader(material, maskTexture)`：`onBeforeCompile` 注入 `uHairMask / uHairColor / uHairStrength / uHairHide / uHairSkinColor`，在 `#include <map_fragment>` 后按 `vMapUv` 采样 role5 遮罩，保留原贴图明暗（`shade = clamp(0.72 + lum*1.25, 0.52, 1.42)`）混合目标色；`customProgramCacheKey='xingya-hair-v1'` 复用一个 program；默认不挂载，首次发色或潜水盔隐藏才挂载并 `needsUpdate`。 |
| `src/v3/scene.js` | 保存 `hairMaskTexture`；新增 `applyHairColor()`：按 `look.hairColor` 查合法色值写入每个材质 uniform（`uHairStrength=1`，无发色/未知值=0），按 `headwearVisibility(look).hairVisible` 写 `uHairHide`；`syncSproutVisibility()` 末尾调用，换发色/戴卸潜水盔只改 uniform，不重染 2048 贴图/不重建纹理；`xingyaDebug` 增加 `hairColor/hairHidden`。 |
| `src/v3/look-adapter.js` | `HAIR_COLORS` 生成 `hairColorHex()`；`adaptLayers` 只接受 8 个 `hc-*`，输出 `look.hairColor` + `resolutions: exact`；未知/脏值不进入 look，记录 `status:'invalid'`，渲染回退基础发色；无发色时 look 不含 `hairColor` 字段。 |
| `src/utils/partnerShelf.js` | 新增 `isShelfableHairColor()`，8 个 `hc-*` 在货架上架；其余旧件仍按 3D 目录过滤。 |
| `src/static/xingya-mask.png` | 新增 role 5（见第 1 节）。 |

- 潜水盔隐藏头发（修复原 v1 按节点名找不到 hair 节点的空操作）：`headwearVisibility({headwear:'helm-diver'}).hairVisible=false` → `applyHairColor` 把 `uHairHide=1`；shader 将 role5 头发像素用肤色 `uHairSkinColor=#efc4a2` 按亮度覆盖，忽略发色；换普通帽/卸帽后 `uHairHide=0` 恢复发色。不修改 layers / owned / 存档。
- 缓存键：不升 `AVATAR_RENDER_VERSION`（仍 `r3-beta8p2`），不升 baseVersion（仍 `v1-c12e55be`）；`hairColor` 已在 `OUTFIT_SLOT_ORDER` 中：
  - 无发色（`{top:'history-robe'}`，quiz 64@1）：
    `xingya-avatar-v1:v1-c12e55be:quiz:5f135ee3c211d02d18f4cbe12ad5907886ae204b7dbbe7bea602529b12b7f9dd:happy:64@1:r3-beta8p2`（与旧格式逐字一致）
  - 未知发色 `hc-unknown`：回退后与无发色键/签名完全一致。
  - `hc-ink`：hash `f7620fac1c3bc280fb7cdf51e7359b3624b5a275c1025725c3a95483fa7d4ffa`
  - `hc-honey`：hash `c4bf55d41b18e540b777a8944282e76b9739ca8757092d05438cce46ad06d284`
  - 完整样例见 `cache-keys.json`。

## 3. 耗时与性能复测

### 3.1 发色切换 / 缓存耗时（430×932，`timing.mjs` / `timing-results.json`）

| 指标 | hc-ink | hc-honey | hc-flame | hc-silver |
| --- | ---: | ---: | ---: | ---: |
| 同步 `scene.setLook`（含 uniform 更新） | 0.4 ms | 0.1 ms | 0.1 ms | 0.2 ms |
| 单独 `applyHairColor()` | 0 ms | 0 ms | 0.1 ms | 0.1 ms |
| store 换发色 → 主舞台 uniform 生效 | 0.5 ms | 0.3 ms | 0.4 ms | 0.4 ms |
| store 换发色 → 4 个缩略图快照全部重绘 | 871.5 ms（含首次 hair shader 编译） | 513.6 ms | 440.2 ms | 436.0 ms |

- 主舞台发色即时生效 <1ms（不重染 2048² 贴图）；4 张离屏快照重绘在 SwiftShader 下约 0.44–0.51s（首次额外含一次 shader 编译约 +0.36s）。真实 GPU 会明显低于软件渲染。
- 答题页头像换发色：在答题页直接把 store 发色从 `hc-ink` 改为 `hc-honey`，挂件头像 dataURL 失效并重绘为不同图片，430 约 **288 ms**、375 约 **303 ms**；蒙版纹理构建约 17 ms。

### 3.2 页面/切页性能回归（同口径 `reports/dev/xingya-perf/bench.mjs`，SwiftShader）

| 指标（430 / 375） | beta.8 优化后 | beta.9 |
| --- | --- | --- |
| 放大预览 ready / 新建上下文 | 42 / 35 ms，+0 | **48 / 43 ms，0** |
| SPA 切页再进入 ready / 新建上下文 / 长任务 | 27 / 31 ms，+0 / 0 | **32 / 39 ms，0 / 0 次** |
| 同 context 刷新 ready | 2871 / 2607 ms | **3154 / 3257 ms** |
| 冷启动 ready | 3556 / 3389 ms | **4654 / 3650 ms** |
| 冷启动主线程长任务 | 6 次 3228 / 5 次 3054 ms | **6 次 4288 / 5 次 3294 ms** |
| 换上衣 → 缩略图更新 | 1314 / 1286 ms | **1382 / 1448 ms** |
| 答题页头像出图 | 170 / 76 ms | **153 / 214 ms** |

- 结论：切页/预览没有重建 renderer/scene（created=0、active 不变、长任务 0），架构性能保持；冷启/刷新在 SwiftShader 下比 beta.8 高约 0.3–1.1s、交互约 +50~150ms，主要来自发色 shader 采样分支与 1024 遮罩纹理上传/软件光栅，且 430 本轮冷启存在较大的软件渲染波动。真机 GPU 下预计远小于此，建议测试工程师真机补测冷启/首次换发色。
- `bench-beta9.json` 为最终懒挂载版本结果。

## 4. 功能与回归验证

- `npm run test:xingya`：**79/79 pass**（新增 `tests/xingya-beta9-hair-color.test.js` 5 条：蒙版 role 占比与 1–4 不变、8 色透传/未知回退、缓存键无发色不变/换发色换键/签名变化、货架与购买/试穿/老存档归一、潜水盔 hairVisible 与普通帽恢复）。同步更新 `xingya-shelf-filter` 与 `xingya-thumbs` 的货架计数（72 → 80，其中 8 个发色走色块）。
- `npm run build:h5`：成功（构建后已还原 `src/static/quiz/manifest.json`）。
- 浏览器验证 `verify.mjs`（430×932、375×812 均 **PASS**，`verify-results.json`，截图 `shots/`）：
  - 货架「发色」行 8 个 chip：墨黑「使用中」、蜜金/薄荷/雪银「已拥有」、栗棕 60 金币、焰红 120 金币、雾蓝 160 金币、星紫 200 金币；点击已拥有蜜金主舞台即时换色；点击未拥有焰红进入「试穿」合计 120 金币，全部购买扣 120 金币（500→380）、入库并穿上、试穿条消失。
  - 8 个发色截图：`shots/{430x932,375x812}-hair-hc-*.png`（每个视口 8 张）及拼图 `*-hair-colors-contact-sheet.png`；8 色均区别于基础发色与彼此。
  - 潜水盔：
    - `helm-diver + hc-flame` 与 `helm-diver + hc-mint` 两帧整帧 RGBA 逐像素 **0 差异**（106,929 px）→ 潜水盔下任意位置（含壳外）发色露出为 0；`xingyaDebug` 为 `hairVisible=false, hairHidden=true`。
    - 旧构建潜水盔（默认棕发）vs 新构建潜水盔：807 像素差异，bbox (109,75)–(166,260) 仅面罩内头部头发区，且新构建该区域为肤色覆盖；对比图 `shots/430x932-diver-before-after-restore.png`（另附 `*-diver-{before,after,after-mint,hat-restored}.png`）。
    - 换普通帽 `hat-paper-boat + hc-flame`：`hairVisible=true, hairHidden=false`，焰红发色像素从潜水盔时的 0 增量恢复（新增约 749 个焰红发色像素；潜水盔帧内固定 964 个红色像素为头盔自带红色件，前后不变）。
  - 功能回归：8 头饰全部加载出网格、嫩芽隐藏、仅潜水盔 `hairHidden=true` 且携带发色时 `uHairStrength=1/uHairHide=1`；20 配饰全部加载出网格并保留 `hc-honey`；放大预览复用同一场景（created/active 不变，预览内 1 个 canvas）；收藏页 4 张 v1.1 3D 卡、无破图、无 2D 对照、未获得仍通用星印；两视口 console error 为 0。
- 未改 `android/`、`capacitor.config.json`、版本号。

## 5. 交付物索引

- 离线：`offline/build_mask.py`、`offline/xingya-mask-before.png`、`offline/mask-before-after.png`、`offline/hair-role5-before-after.png`
- 验证：`verify.mjs`、`verify-results.json`、`timing.mjs`、`timing-results.json`、`pixel-stats.json`、`cache-keys.json`、`bench-beta9.json`
- 截图：`shots/`（8 发色 ×2 视口、拼图、潜水盔前后与恢复、strength0 before/after/diff、答题页换发色、收藏页）
