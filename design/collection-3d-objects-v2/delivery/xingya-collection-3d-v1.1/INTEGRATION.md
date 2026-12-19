# beta.8 接入说明｜旅途收藏 3D 藏品 v1.1

适用基线：`src/packageQuiz/collection/collection.vue`，Vue 3 `<script setup>` + uni-app。  
设计已确认：厚纸卡、固定机位、单件详情实时模型、静态图正式降级。  
本包是**开发接入包**，不是已改好的正式页面；未修改 `src/`、`package.json`、锁文件或 PWA 缓存版本。

> 先读第 1–5 节。最小 beta.8 方案只接图片，不引入 Three.js；H5 实时 GLB 是独立开关，必须通过第 10 节真机/目标端检查后再开。

## 1. 本版交付边界

### 1.1 真实映射

| 数据 ID | 模型 key | 用途 | beta.8 收藏页 |
|---|---|---|---|
| `his-005` | `bamboo` | 竹简 | 已拥有时替换列表/详情图；详情可申请实时 3D |
| `his-009` | `compass` | 指南针 | 同上 |
| `challenge_star_300` | `achievement` | 挑战三百星荣誉奖章 | **独立成就入口**，不进入 100 件收藏池 |
| 无真实 ID | `locked` | 所有未获得藏品的通用封印 | 只用静态 WebP/PNG；不加载真实物品模型或原图 |

100 件藏品池中只有上述 **2 件**被 remap，其余 **98 件**已拥有藏品继续使用各自 `item.asset`。未配置模型不是错误，不显示“待建模”，也不强制重做 2D。

`challenge_star_300` 的拥有状态读取现有成就系统；**不得**写入 `userStore.companionCollection.owned`，不得改变 `COLLECT_TOTAL`、掉落、重复转换、碎片或奖励。

### 1.2 两种 UI 不要混用

- **现有正式五列网格**：`.collection-cell { width:20% }`、`.collection-thumb 96rpx`、`.collection-img 96rpx`。保留现有紧凑卡、名称、稀有度、锁和残片，只换 `<image>` 的内容。
- **本包 `CollectibleCard.vue` / `card-shell.css`**：已验收的 `220×320px` 大纸卡、8 个纸层、`20px` 圆角、`7°/−22°` 卡壳和完整文字。适合成就详情、获得结算或独立展示，**不要把整张 320px 卡缩进 96rpx 网格**，否则文字不可读，也会改变已确认的五列信息层级。

详情也分两种：若 beta.8 保留现有 `.collection-detail`，只把 `192rpx` 图片替换为 512px 静态图/实时容器；若产品明确要完整厚卡，再使用 `CollectibleCard.vue`，兑换区仍留在原详情弹层，不把经济逻辑搬进展示组件。

## 2. 包内资源与部署位置

```text
models/{bamboo,compass,achievement,locked}.glb  4 件源模型，合计 2,100,008 B
assets/list/*.webp|png                          286×286，五列列表
assets/rendered/*.webp|png                      512×512，详情/降级
assets/textures/compass-dial-1024.png           从 GLB 提取的重建用原图，非额外运行时依赖
source/object-assets.mjs                        ID、路径、拥有态、fallback 纯函数
source/CollectionObjectImage.vue                跨端 <image> 参考组件
source/CollectionDetailObject.vue              静态图 + 可选 H5 live 层
source/h5-object-viewer.mjs                     H5 单模型 renderer、缓存、超时、释放
source/glb-cache.mjs                            Cache Storage + 内存 ArrayBuffer
source/CollectibleCard.vue                      大纸卡参考组件
source/card-shell.css                           从批准 v1.1 原样提取的卡壳/开窗 CSS
params/collection-object-map.json               机器可读映射
params/render-params.json                       真实渲染/材质/相机/资源参数
vendor/                                         Three.js r128 UMD 与 loader/exporter，含许可
```

四件 GLB 均为 **glTF 2.0、无 Draco/Meshopt、无外部 `.bin`**。罗盘的 1024² PNG 盘面已嵌入 `compass.glb`；其他三件无贴图。运行时只需 `.glb`，不需要再请求 `assets/textures/`。

建议部署：

```text
图片（可随 App/小程序静态资源或 CDN）：
/static/collection-3d/v1.1/assets/list/{model}.webp
/static/collection-3d/v1.1/assets/rendered/{model}.webp

GLB（优先版本化 CDN，不进小程序主包）：
https://<你的 CDN>/collection-3d/v1.1.0/{sha256前12位}/models/{model}.glb
```

`object-assets.mjs` 的 `root` 同时决定图片和模型路径；若图片与 GLB 不同源，给详情传 `modelRoot`。CDN 必须允许目标 H5/App 的 CORS（至少 `GET`、`Origin`），否则 `arrayBuffer()` 读取 opaque response 会失败并回退图片。

**不要直接引用 `design/`、共享目录或本 ZIP 的本地路径作为正式运行时 URL。**

## 3. 最小接入：只换图片（建议 beta.8 先上这一版）

### 3.1 复制文件

将以下文件复制到收藏页可引用的位置，例如：

```text
src/packageQuiz/collection/object-assets.mjs
src/packageQuiz/collection/CollectionObjectImage.vue
```

将四组 `assets/list/`、`assets/rendered/` 放入实际静态目录，或上传 CDN。若使用本包默认路径，则根路径为 `/static/collection-3d/v1.1`。

`object-assets.mjs` 不访问 `window/document/fetch`，可用于 Vue/uni-app。`CollectionObjectImage.vue` 只用 `<image>`，不依赖 Three.js。

### 3.2 五列网格

当前 [collection.vue](../../src/packageQuiz/collection/collection.vue) 第 30–52 行附近，保留外层：

```vue
<view
  v-for="item in visibleItems(section.id)"
  :key="item.id"
  class="collection-cell"
  :class="{ 'is-locked': !isOwned(item.id) }"
  @tap="tapItem(item)"
>
```

只把第 39–45 行的 `<image>` 换成：

```vue
<CollectionObjectImage
  :item="item"
  :owned="isOwned(item.id)"
  context="list"
  :root="OBJECT_IMAGE_ROOT"
  :legacy-failed="!!failed[item.id]"
  @unavailable="onImageError(item)"
/>
```

在 `<script setup>` 中加入：

```js
import CollectionObjectImage from './CollectionObjectImage.vue'
const OBJECT_IMAGE_ROOT = '/static/collection-3d/v1.1' // 或图片 CDN 根
```

原有 `@error` 不再直接绑在外层；组件内部按 **WebP → PNG → 旧 2D → placeholder** 逐项尝试。`unavailable` 只在所有来源失败后触发，仍会更新原有 `failed`，不要在每次 WebP 失败时把 `item.id` 永久标记为失败，否则后续 PNG/旧图无法使用。

如果不想新增组件，也可直接调用纯函数：

```js
import { resolveCollectionObject } from './object-assets.mjs'

const imageSrc = (item) => {
  const visual = resolveCollectionObject({
    item,
    owned: isOwned(item.id),
    context: 'list',
    root: OBJECT_IMAGE_ROOT,
    legacyFailed: !!failed.value[item.id]
  })
  return visual.src
}
```

但纯函数只给首选 WebP；要完整 PNG/旧图逐项兜底，仍需保留原 `@error` 并扩展 `failed` 记录，或直接使用参考组件。

**锁定态样式不要双重压暗：**现有 `.collection-cell.is-locked .collection-thumb { opacity:.45 }` 已让整个缩略图变暗。此时给组件传默认 `:dim-locked="false"`。只有移除父级 `opacity`、采用完整纸卡的 `.is-locked` 设计时，才使用 `dimLocked=true`（`.52 + grayscale(.85)`）。

### 3.3 详情弹层

当前第 67–98 行的 `.collection-mask`、`.collection-detail`、名称、简介、残片和按钮全部保留。第 69 行改为：

```vue
<CollectionObjectImage
  :item="detail"
  :owned="isOwned(detail.id)"
  context="detail"
  :root="OBJECT_IMAGE_ROOT"
  :legacy-failed="!!failed[detail.id]"
  :lazy-load="false"
  @unavailable="onImageError(detail)"
/>
```

若要保留 `192rpx` 尺寸，给组件外层加现有 class 或包一层：

```vue
<view class="collection-detail-img">
  <CollectionObjectImage
    :item="detail"
    :owned="isOwned(detail.id)"
    context="detail"
    :root="OBJECT_IMAGE_ROOT"
    :lazy-load="false"
  />
</view>
```

也可以把详情显示区按视觉评审放大到 `280–320rpx`，但这属于 UI 调整，需在真机上确认不挤压简介和兑换按钮。不要删除 `.collection-detail-actions` 或让模型 canvas 挡住按钮。

### 3.4 未获得状态：只换视觉，不换 `detail`

必须继续让 `detail` 保存**原始真实 item**：

```js
const tapItem = (item) => {
  detail.value = item // 不要替换成 locked 虚拟对象
}
```

这样以下逻辑不变：

- `isOwned(detail.id)`：名称“未发现”、锁定样式、兑换区；
- `detail.subjectName`、`detail.rarity`、`detail.intro`：原文案与稀有度；
- `detailCost`、`detailExclusive`、`exclusiveCount(item)`；
- `doConvert`、`doExclusive`、`doGeneric` 和兑换成功后的 `detail.value = null`。

`resolveCollectionObject` 在 `owned=false` 时只返回 `locked` 图片，且 `glbUrl=null`，不会把 `geo-020` 等真实未获得物品的 `asset` 放进候选列表。若产品要求未获得简介也隐藏，应另加展示文案判断；本包不擅自改变现有业务文案。

## 4. 可选：H5 详情实时 GLB

### 4.1 依赖与许可

当前 `package.json` **没有 Three.js**。本包 `vendor/` 是已验证的 r128 UMD 文件，仅供参考/离线样张，不意味着可以直接把 `<script>` 标签塞进 uni-app 正式页。

正式 H5 建议由开发单独评审依赖加入方式、版本和 chunk：

```bash
# 仅示意；本次导出未执行，也未修改 package.json
npm install three@0.128.0
```

若改用 npm/ESM，需要把 `h5-object-viewer.mjs` 顶部使用的全局 `THREE` 改为模块 `import * as THREE from 'three'`，并使用与 r128 匹配的 `GLTFLoader`。不要混用新版 Three core 与 r128 examples。`GLTFExporter`、`BufferGeometryUtils` 只用于设计导出/重建，**不是正式查看器运行依赖**。

### 4.2 接入详情组件

复制 `CollectionDetailObject.vue`、`h5-object-viewer.mjs`、`glb-cache.mjs`。把第 3.3 节的静态组件替换为：

```vue
<view class="collection-detail-img collection-detail-stage">
  <CollectionDetailObject
    ref="detailObjectRef"
    :item="detail"
    :owned="isOwned(detail.id)"
    :root="OBJECT_IMAGE_ROOT"
    :model-root="OBJECT_MODEL_ROOT"
    :live3d="LIVE_3D_ENABLED"
    :timeout-ms="4000"
    @fallback="onObject3DFallback"
  />
</view>
```

```js
import CollectionDetailObject from './CollectionDetailObject.vue'

// 默认 false。完成目标平台 WebGL/canvas、性能与弹层验收后，再按平台/灰度开启。
const LIVE_3D_ENABLED = false
const OBJECT_MODEL_ROOT = 'https://<your-versioned-cdn>/collection-3d/v1.1.0'
const detailObjectRef = ref(null)
const onObject3DFallback = (reason) => {
  // 只记录监控；不要 toast 打扰孩子，也不要禁用兑换。
  console.info('collection 3d static fallback', reason)
}
```

关闭弹层的两个入口都要走统一关闭函数，而不是直接 `detail=null`：

```js
const closeDetail = () => {
  detailObjectRef.value?.close()
  detail.value = null
}
```

模板第 67、96 行相应改为 `@tap="closeDetail"`、`@tap="closeDetail"`（“知道了”按钮）。兑换成功时先 `detailObjectRef.value?.close()`，再 `detail.value = null`。

页面卸载：

```js
import { destroySharedObjectViewer } from './h5-object-viewer.mjs'

onUnmounted(() => {
  uni.$off('ste:day-change', onDayChange)
  detailObjectRef.value?.close()
  destroySharedObjectViewer()
})
```

若页面被 `onHide`、系统返回、登录/更新弹窗或路由跳转覆盖，也要关闭实时层；返回页面后重新打开详情即可。`onUnmounted` 不能代替 `v-if` 弹层关闭清理。

### 4.3 渲染行为

- 列表：**0 个 WebGL context**，只有 `<image>`。
- 详情：最多 **1 个 renderer/canvas**，只加载当前已拥有且有映射的一件。
- 未获得、未映射、成就（收藏页内）：不请求 GLB。
- 先显示 512px WebP；GLB 下载、解析、首帧成功后才替换。
- 固定 fov 32、distance 6.7、`X 8° / Y −28°`、lookAt 原点；无 OrbitControls、无自动旋转、无指针跟随、无持续 RAF。
- 模型切换、容器 resize、详情挂载时按需绘制。
- 4 秒超时、HTTP/解析失败、context lost、快速关闭/切换：保留或恢复静态图，并销毁晚到的场景。
- 关闭时移除 canvas、取消请求、释放 geometry/material/texture；页面卸载时 `renderer.dispose()` 与 `forceContextLoss()`。

`preserveDrawingBuffer` 在正式查看器中为 `false`；独立设计样张为了 `toDataURL` 导出使用 `true`，两者不要混改。

## 5. 未配置 3D 的 98 件与错误处理

建议状态优先级：

```text
未拥有：generic locked WebP → locked PNG → 原 placeholder + “?”
已拥有 + his-005/009：同机位 WebP → PNG → 原 item.asset → placeholder
已拥有 + 其余 98 件：item.asset → placeholder
成就：独立成就入口的原图标/已有状态；只有显式 allowAchievementLive 才请求 achievement.glb
```

注意：当前 `imageSrc()` 对**任何** `failed[item.id]` 都返回 `PLACEHOLDER_ASSET`，且未拥有也返回它。接映射后：

1. 未拥有不能再返回真实 `item.asset`（当前本来就不会）；
2. 已拥有的映射件 WebP 失败，不应直接跳过 PNG/同机位 fallback；
3. 原 2D 也失败后才使用 `PLACEHOLDER_ASSET`；
4. `failed` 只记录最终失败，避免一次 WebP error 把后续 fallback 锁死。

## 6. GLB 路径、版本与缓存策略

### 6.1 URL 与发布

推荐每个模型使用内容哈希路径，例如：

```text
/collection-3d/v1.1.0/<sha256前12位>/models/bamboo.glb
```

`params/collection-object-map.json` 和 `manifest.json` 给出完整哈希。内容变化必须换路径/版本，**不要覆盖同名 `bamboo.glb`**。

响应建议：

```http
Content-Type: model/gltf-binary
Cache-Control: public, max-age=31536000, immutable
Access-Control-Allow-Origin: <正式 H5 来源或明确的允许列表>
Timing-Allow-Origin: <按需>
```

图片若也使用哈希路径，可同样长缓存；若固定 `v1.1` 目录且会替换文件，则至少使用 `Cache-Control: public, max-age=86400` 并在发布时更新版本目录。不要给 GLB 设置短 `max-age=0` 后依赖启发式缓存。

### 6.2 H5 运行时缓存

`glb-cache.mjs` 提供：

- 模块内 `Map<url, ArrayBuffer>`：当前会话复用；
- Cache Storage：`ste-collection-3d-v1.1`，按完整 URL cache-first；
- 缓存的是 **ArrayBuffer**，不是 Three.js GPU 资源；退出页面仍需 dispose renderer；
- `localStorage` 不适合二进制，不要把 GLB base64 写入其中；
- 缓存读取/写入失败、隐私模式、配额不足均不阻塞网络加载或静态图；
- 版本升级使用新 cache 名/URL。确认无旧版本回退后，可调用 `clearCollectionGLBPersistentCache()` 清理旧缓存。

现有 `src/static/pwa/sw.js` 的同源图片走 cache-first；GLB 请求当前不匹配图片或 `/assets/` 规则，会进入 stale-while-revalidate。**本任务没有修改 SW 版本或规则。**若希望 PWA 离线复用 GLB，需另开变更：

1. 给版本化 `/collection-3d/` 路径或 `.glb` 增加明确的 cache-first 分支；
2. 限制缓存总量/条目，避免四件及后续模型无限膨胀；
3. 同步评审 `CACHE_NAME`/`VERSION`、activate 清理和 `version.json`；
4. 验证新版本 SW 与旧页面共存，不要在 beta.8 中只改缓存名而忽略发布流程。

跨域 CDN 请求当前不会被 SW 拦截，由 HTTP 缓存和 `glb-cache.mjs` 负责。

### 6.3 小程序 / App

- 微信小程序不要直接假定浏览器 `document`、`HTMLCanvasElement`、`ResizeObserver`、`Cache Storage` 可用。
- 若后续接入，使用官方 canvas 组件与适配后的 Three.js，先做最小真机探针；否则 beta.8 全走静态图。
- 远程 GLB 使用 `uni.downloadFile`/平台文件系统时，应校验 HTTP 状态、文件大小/GLB magic、版本和剩余空间；命中本地文件后再解析。不要用 `localStorage`。
- 远程域名需加入平台合法域名；App 还需评审原生 WebView/Capacitor 的 CORS、文件访问与离线策略。
- 未通过探针前，不把远程 GLB 加进启动预加载，不把 Three.js 加入主包。
- 四件未压缩 GLB 约 **2.00 MiB**，罗盘贴图占比较大。正式批量前做 Draco/Meshopt/量化与纹理压缩评审；解码器、基础库兼容和包体要一起算，不能只比较 GLB 压缩率。

## 7. 性能预算与降级

### 7.1 已实测（设计环境，不是真机性能）

- 四件 GLB：**19,972 triangles / 20 meshes**；bamboo 4,168/5、compass 6,128/8、achievement 6,748/5、locked 2,928/2。
- Chromium + SwiftShader 中三件实时 GLB 均成功渲染，罗盘读取到 1 张内嵌贴图；相机位置和曝光符合 v1.1。
- 独立样张全页 1 个 canvas；无 WebGL 参数时 0 canvas、4 张 512px 静态图正常。
- 关闭参考查看器后 `root.children=0`、`current=null`、canvas 已移出；错误 GLB 不留下当前模型。
- 未测量真机 FPS、内存、首帧 shader 时间、弱网耗时；不得写成“真机流畅”。

### 7.2 建议门槛（需按 beta.8 真机基线确认）

- 列表只加载当前展开学科、沿用 `lazy-load`；五列快速滚动不创建 canvas。
- 详情静态图立即出现，模型下载不阻塞名称/简介/兑换按钮；建议 3–5 秒内未可交互就保持静态图，本实现默认 4 秒。
- 同一时刻只打开一个详情、一个 renderer；连续点击不同物品要作废旧请求。
- 连续打开/关闭 20 次，geometry/material/texture 与 canvas 数量不持续增长，页面退出后 GPU 内存回落。
- 中端 Android 滚动帧率不低于原收藏页基线；若 WebP 解码也有压力，优先降低列表图尺寸，而不是增加实时模型。
- 首屏不预取全部 GLB；最多在已获得映射件详情打开时下载当前一件。是否在 WiFi 下预取下一件，需另行评审流量与缓存上限。

### 7.3 必须直接静态图的情况

- 平台未完成 canvas/WebGL 适配或在黑名单；
- 低性能/省电/减少动态效果设置、内存紧张、快速滚动中；
- 无 WebGL、shader 编译失败、context lost；
- GLB 下载/解析/纹理失败、CORS 失败、超过 4 秒；
- 未获得、未映射、成就入口未显式允许；
- 用户关闭详情或页面已不可见。

## 8. 视觉参数与 CSS 适配

权威机器参数：[params/render-params.json](./params/render-params.json)。完整设计说明：[v1.1-visual-adjustment.md](./v1.1-visual-adjustment.md)。旧的 [collection-3d-objects-handoff.md](./collection-3d-objects-handoff.md) 中 ACES 1.06、强环境光和旧体积为历史段落，**接入以 v1.1 文档和 JSON 为准**。

已解锁：Linear tone mapping、exposure 1.0、sRGB；hemi .48 / key 1.38 / fill .20 / rim .34。  
锁定：exposure .66、hemi .24 / key .62 / fill .10 / rim .16，独立灰材质，不靠全局滤镜压暗真实物品。  
主光 `(-3.5,4.5,5.5)`，补光 `(4,1.2,3.5)`，轮廓 `(2.5,3,-4)`；无阴影贴图、HDR、泛光、反射探针。

正式 uni-app/小程序不要直接复制浏览器 CSS：

- `color-mix()`、`mask-image`、`dialog`、`ResizeObserver`、`object-fit`、CSS `filter` 的支持需按目标端确认；
- 把五科的开窗渐变、边框色预编译为固定 rgba/hex；
- 保留原有 SCSS 变量、rpx 换算和安全区；
- 纸卡基准换算为 `440×640rpx`、圆角 `40rpx`，但仅用于大卡；
- 不要对整卡加 `contrast()/saturate()`，否则文字、纸壳和锁定态会一起变化。

## 9. beta.8 建议改动清单（开发核对）

1. 新增图片映射和组件；配置图片根路径。
2. 五列网格：仅 `his-005/his-009` 已拥有时使用新列表 WebP；其他 98 件走旧图；未获得统一 locked。
3. 详情：同样的映射，512px 静态图先出；保留原始 `detail` 和全部经济操作。
4. 错误处理：逐项 fallback，最终失败才写入 `failed`/占位。
5. 若开启 H5 live：评审 Three.js 依赖、CORS、CDN、CSP、缓存和监控；默认开关 false，灰度后开。
6. 关闭/卸载/隐藏：取消请求并释放模型资源；最多一个 canvas。
7. 不改 `collectibles.js` 的 100 件数据、成就获得条件、碎片兑换比例、统计和奖励。
8. 不把 `challenge_star_300` 加入收藏 owned；不在收藏页加载 achievement GLB。
9. 不修改 PWA SW 版本，除非另做 GLB 离线缓存变更并完整走发布验证。
10. 不把设计 `vendor/`、未压缩 GLB、截图或 demo `app.js` 当作正式页面 bundle 全量引入。

## 10. 验收清单

### 10.1 功能与数据

- [ ] 已获得/未获得切换后，图片、名称、锁、残片、按钮均正确。
- [ ] 未获得的 `his-005`、`his-009`、`geo-020` 等都只显示通用封印；Network 中无真实藏品图/GLB 请求。
- [ ] `his-005`、`his-009` 的拥有、专属残片、通用兑换和兑换成功行为与改前一致。
- [ ] 其余 98 件已拥有藏品仍显示原 2D，不出现“待建模”或错误 locked。
- [ ] `challenge_star_300` 不影响 100 件进度、掉率、奖励或 owned；成就入口仍读原成就状态。
- [ ] WebP 404/解码失败时依次到 PNG、旧图、placeholder；弱网下无空白开窗。
- [ ] 快速点击不同藏品、连续关闭/重开、兑换成功关闭均无旧模型覆盖新详情。

### 10.2 视觉

- [ ] 五列仍为五列，名称/稀有度/残片不被图片或 canvas 遮挡，长名称省略正常。
- [ ] 已解锁竹简/指南针的颜色、明暗和同一固定机位与批准图一致。
- [ ] 锁定态没有双重压暗，不与已解锁暖色开窗混用。
- [ ] 320px 窄屏、200% 字体、长介绍、安全区下详情按钮可见/可滚动。
- [ ] 若使用大纸卡：纸层厚度、圆角、角度和 v1.1 开窗参数未被全局样式覆盖。

### 10.3 H5/真机性能（开启 live 前必须完成）

- [ ] 目标 iOS WKWebView、Android X5/Chrome、App WebView 均能创建 WebGL，canvas 不被原生弹层遮挡。
- [ ] 微信小程序若未完成官方适配，明确保持静态图，不出现 `document is not defined`。
- [ ] 首屏五列滚动与原页面基线一致；列表 DOM 中 canvas 数为 0。
- [ ] 详情最多 1 个 canvas；关闭后移除，重复 20 次无持续内存/geometry/texture 增长。
- [ ] 弱网、4 秒超时、GLB 404、CORS 失败、context lost 均回退静态图，兑换可继续。
- [ ] CDN 返回正确 MIME/CORS；版本化 URL 长缓存，换模型后 hash/版本改变。
- [ ] PWA 离线策略已单独验证；未误改 SW 导致版本清单/外壳更新异常。
- [ ] 记录真机 FPS、内存、首次 shader/加载耗时，再决定是否扩大模型范围。

## 11. 已做的交付校验

- 9 项映射 Node 测试通过：真实 ID、98 件旧图、锁定不泄露、成就边界、fallback、路径规范化。
- 参考 JS 通过 `node --check`；三个 Vue SFC 模板通过 `@vue/compiler-sfc@3.4.21` 编译。
- 四件 GLB 结构、长度、glTF 扩展与内嵌资源检查；三件 live 模型在 Chromium SwiftShader 中重新加载并渲染，locked 仅作设计源/静态图。
- 浏览器验证了固定相机、面数、罗盘内嵌纹理、关闭清理、404 后空场景和无 WebGL 的 0 canvas 降级。
- 包内文件 SHA-256、大小与清单见 `SHA256SUMS`、`manifest.json`、`FILELIST.tsv`。

这些校验不替代 beta.8 正式工程的依赖构建、小程序编译、真机和发布回归。
