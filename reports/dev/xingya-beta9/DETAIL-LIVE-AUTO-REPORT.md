# beta.9 详情实时 3D 常开改造报告

- 分支：`feat/xingya-beta9`（基线 `d85cbd3`）
- 版本：未改（仍为 `2.1.5-beta.4 / 2018`）；未 push、未打包 APK
- 改动文件：
  - `src/packageQuiz/collection/collection.vue`：取消「实时 3D（实验）」开关及 `live3d` 状态/切换函数/样式；详情改常开自动加载；增加请求序号防竞态、失败/超时回退静态
  - `tests/xingya-beta8-collection3d.test.js`：旧「默认关闭 + 开关」断言改为常开自动加载
  - `tests/xingya-beta9-collection-small.test.js`：更新详情断言，新增「常开：自动加载/竞态/释放/失败回退」用例
  - `tests/xingya-beta9-collection-map.test.js`：更新页面形式 B 断言；新增「常开资格」用例（已拥有+有 GLB / 未获得 / 列表 / 未映射 / 缺 glb）
  - `reports/dev/xingya-beta9/detail-live-auto-verify.mjs`（新增）：4 组合浏览器验证与截图脚本
  - `reports/dev/xingya-beta9/detail-live-auto-results.json`、`detail-live-auto-shots/`：验证数据与截图

## 一、行为实现

| 场景 | 行为 |
| --- | --- |
| H5 + 已拥有 + 有映射 GLB | `watch` 监听详情 id，打开详情即 `startLive3d(id)`：`nextTick` 取槽位 → H5 动态导入 viewer → 自动创建 canvas 并加载 GLB；无按钮、无「实时 3D」文案 |
| 768 静态图 | 仍随详情立即显示；`v-show="!liveReady"` 仅在加载中、失败、超时回退时占位；实时就绪后隐藏 |
| 关闭弹层 | `closeDetail()` → `closeLiveViewer()`：序号 +1，销毁共享 viewer（`renderer.dispose()` + `forceContextLoss()`）并移除 canvas |
| 切换藏品 | 详情 id 变化触发 watcher：先 `closeLiveViewer()` 释放旧 canvas/上下文，再为新藏品自动加载；在途旧请求因序号不匹配被丢弃 |
| 页面隐藏/离开 | `onHide(() => closeDetail())` 释放；组件卸载 `onUnmounted` 再兜底；实测从收藏页切到更新页释放上下文 |
| 快速连开/开关 | 每次 `startLive3d` / `closeLiveViewer` 递增 `liveRequestSeq`；`await nextTick`、动态 import、`await viewer.open()` 之后都校验序号与当前详情 id；旧 viewer 在释放后异步返回不会挂载 canvas |
| GLB 失败/超时 | viewer 的 `onFallback` / `onContextLost` / `open()` 返回 false 都走同一释放路径：`liveReady` 保持 false、静态图继续显示、销毁 canvas 与上下文；fetch 超时阈值 4000ms |
| 未获得 | `detailLiveEligible` 为 false：不渲染槽位、不触发 `startLive3d`、不请求 GLB，保持灰卡 + 通用星印 512 |
| 非 H5 | `detailLiveEligible = H5 && …`；动态 import 位于 `// #ifdef H5` 内，非 H5 保持静态、不请求 GLB |
| 未映射/缺 glb | `detailLiveEligible` 要求 `visual.liveEligible && visual.glbUrl`；`resolveCollectionObject` 已有单测覆盖未映射（`legacy-2d`）与 `glb:null` 均 `liveEligible=false, glbUrl=null` |
| 列表小厚卡 | 未改动：零 canvas、零 GLB、仅 `list-256` 与统一星印 |

说明：当前 100 件藏品已全部有映射 GLB，因此「未映射件保持静态」通过 `resolveCollectionObject` 单测与 `detailLiveEligible` 条件断言覆盖；浏览器中可实测的是未获得件与已拥有件。

## 二、验证命令与结果

| 命令 | 结果 |
| --- | --- |
| `npm run test:xingya` | **114 tests / 114 pass / 0 fail** |
| `npm run build:h5` | 构建成功 `dist/build/h5`；`src/static/quiz/manifest.json` 已恢复，无 diff |
| `node reports/dev/xingya-beta9/detail-live-auto-verify.mjs --port 8967` | 4 组合全部 `failures=0`（含列表回归、自动出图、占位→实时、失败/超时回退、竞态、页面离开、未获得） |

### 2.1 自动出图与占位（4 组合一致）

- 列表回归：100 格五列、小厚卡 124.4×140rpx、三层纸坯、名称 24/品质 22rpx 不变；列表请求 `list-256 ×4`，`detail-768 ×0`、GLB ×0；列表 0 canvas。
- 静态占位（用请求闸门挂起 his-001 GLB）：静态 768 图 `display:block`、`naturalWidth=768`、`detail-768/his-001.webp`；槽位未 `is-ready`（`display:none`），无开关/文案；最多 1 个未显示 canvas。
- 实时就绪：4 件已获得藏品（燧石火种/竹简/指南针/炼金瓶）打开详情无需点击即自动出图，每件 GLB 请求 1 次、上下文 `created +1`，静态图隐藏；页面 canvas 始终 1 个。

| 指标 | 430×932 DPR2 / DPR3 | 375×812 DPR2 / DPR3 |
| --- | --- | --- |
| canvas 布局尺寸 | 135×135（236rpx） | 118×118（236rpx） |
| 像素缓冲（min(DPR,2)） | 270×270 | 236×236 |
| canvas 投影框 = 舞台/槽位 | 125.78×140.86 | 109.7×122.84 |
| 模型采样非空 / 亮度（his-001/005/009/che-020） | 0.169/133.2、0.400/153.8、0.276/154.1、0.134/92.3 | 0.170/132.9、0.401/153.5、0.277/154.0、0.135/92.2 |

- 关闭弹层（4 件逐件）：canvas/slot 归零，上下文 `lost +1`，`created === lost`。

### 2.2 失败 / 超时回退

| 场景 | 注入方式 | 结果（4 组合） |
| --- | --- | --- |
| GLB 加载失败 | 拦截 `models/geo-001.glb` 返回 HTTP 500 | 静态 768 `detail-768/geo-001.webp` 保持 `display:block`；canvas 0、槽位未就绪；上下文先创建后释放（`created +1 / lost +1`，总计 5/5）；卡片与文案正常，无白屏 |
| GLB 超时 | 拦截 `models/geo-002.glb` 延迟约 4.6s，触发 viewer 4000ms 超时 | 打开到回退约 4.40–4.53s；静态 768 `detail-768/geo-002.webp` 保持显示；canvas 0；上下文 `created +1 / lost +1`（总计 6/6） |

> 浏览器对 500 响应会输出 1 条预期网络类 console error（`Failed to load resource: 500`），脚本单列为 `expectedConsoleErrors`；其余 console error 为 0。

### 2.3 竞态 / 释放（4 组合）

- 快速切换：对 geo-003/004/005 延迟 650ms 后依次在小间隔内点击（详情不关闭直接切换藏品），最终：
  - 卡片为 geo-005「茶叶罐」/ `NO. GEO-005`，canvas 1 个、槽位 1 个、`is-ready`，模型三角面 2964；
  - 上下文 `created - lost = 1`（活跃仅 1 个）；
  - 关闭后 canvas/slot 0、`created === lost`（9/9）。
- 快速开→立即关：延迟响应回来后仍无弹层、无 canvas/slot，上下文平衡（10/10）。
- 页面隐藏/离开：实时开启中把路由切到 `#/pages/update/update`（触发页面 `onHide` 与卸载）：离开前 canvas/slot 1/1，离开后 0/0，上下文 `lost +1` 并平衡（11/11）。
- 未获得（his-002）：`is-locked`、名称「未发现」、`NO. ??????`、通用星印 `locked.webp` 512、对象 `opacity .52 + grayscale(.85)`、残片与 3 个兑换按钮保留；无槽位/canvas/开关、不请求 GLB、不泄露真名或 id。

## 三、截图（`reports/dev/xingya-beta9/detail-live-auto-shots/`，4 组合 × 7 张 = 28 张）

每个组合（`auto-{430x932|375x812}-dpr{2|3}-…`）：

- `detail-placeholder.jpg`：加载中 768 静态占位（弹层裁剪）
- `detail-live.png`：自动实时 3D 就绪（静态图隐藏、无开关）
- `detail-locked.png`：未获得灰卡 + 通用星印
- `detail-failed.png`：GLB 500 回退静态
- `detail-timeout.png`：GLB 超时 4s 回退静态
- `detail-race.png`：快速切换后最终藏品实时（仅 1 canvas）
- `list.png`：列表小厚卡回归

## 四、测试工程师复现/回归点

1. `npm run build:h5` 后起静态服进入 `#/packageQuiz/collection/collection`，写入 4 件拥有藏品；打开任意已拥有藏品：应直接出现 3D 模型（无「实时 3D（实验）」文字/按钮）；弱网或拦截 `models/{id}.glb` 返回 500/超时 4s 时保持 768 静态图不白屏。
2. 连续快速点开不同藏品、开关弹层、切到其他页面再返回：Network 中 `models/*.glb` 请求应被中止/不重复堆积，页面最多 1 个 canvas，返回后无残留。
3. 点未获得藏品：灰卡 + 通用星印 + 未发现 + `NO. ??????`，无 GLB 请求。
4. 回归邻接点：列表小卡/懒加载（零 canvas、零 GLB）、兑换操作、B2 配件、相机与 100 件映射断言（`tests/xingya-beta9-collection-map.test.js`）。
5. 非 H5 端：`detailLiveEligible` 为 false、动态 import 在 `#ifdef H5` 内，保持静态图且不请求 GLB（源码断言覆盖）。

> 说明：`npm run check-version` 仍存在基线既有的版本号三段式/`updates/version.json` 不一致问题（本次按要求不改版本号，未处理）。
