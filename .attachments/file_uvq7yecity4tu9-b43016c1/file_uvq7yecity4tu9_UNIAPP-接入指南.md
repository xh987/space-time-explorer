# 星芽 3D 衣柜 → uni-app 正式项目接入指南

> **目标读者**：接手本任务的另一个 agent。你需要把 Web 原型里的实时 3D 星芽手办和 35 件五学科配饰，接到 uni-app 正式项目里去，替换或并存现有 PartnerAvatar.vue 的 2D 分层方案。

---

## 0. 先记住两件事

1. **不要直接从原型目录 `npm run dev` 推东西过去**。原型是纯 Vite SPA，没有 Pinia、没有 pages.json、没有 manifest。**你自己**在正式项目里创建组件和模块。
2. **先走 H5 端，小程序端保留旧方案**。原因写在第 3 节。

---

## 1. 两个项目的路径

| | 路径 |
|---|---|
| 原型（源码参考） | `/Users/xh/Documents/data/trae_work/知识问答程序/学习伙伴-研学衣橱原型` |
| 正式 uni-app 项目 | `/Users/xh/Documents/data/trae_work/知识问答程序/space-time-explorer-project-20261023/space-time-explorer-uniapp` |

**原型端核心文件（必读）**：

```
原型根/
├── src/catalog.ts              ← 35 件商品权威数据源，六槽位，visibility 三级
├── src/v3/
│   ├── scene.ts                ← XingyaScene: GLB 加载 + 相机 + 交互 + snapshot()
│   ├── wearables.ts            ← WearableRig + buildWearable: 30 件配件 3D 模型
│   ├── appearance.ts           ← UV 部件蒙版染色 (coat/pants/boots/iris)
│   ├── model-character.ts      ← 基础 GLB + 嫩芽/领结/罗盘等固有装饰
│   ├── state.ts                ← VIEW_FRAMING 取景参数、cameraDirection
│   └── workbench.ts            ← Workbench3D: 对外 API，封装 scene + look + view
└── public/v3/
    ├── xingya-base.glb         ← 1.4MB CC0 基础模型，无骨骼
    └── xingya-mask.png         ← UV 部件蒙版 (R=coat, G=pants, B=boots, A=iris)
```

**正式端核心文件（对接用）**：

```
正式项目/src/
├── components/PartnerAvatar.vue   ← 现有 2D 分层渲染组件 (PNG 叠加)
├── stores/user.js                 ← companionOutfits.layers 持久化于此
├── utils/partnerCatalog.js        ← 15 槽 + layerStack() + resolveFace() + exprId()
├── utils/partnerItems.js          ← SLOT_ITEMS + ACHIEVEMENT_UNLOCK + itemById()
├── packageQuiz/companion/         ← 伙伴页，已有 PartnerAvatar 实例
└── static/partner/                ← 旧分层 PNG 素材 (保留)
```

---

## 2. 两边的架构差异

| 维度 | 原型 | uni-app 正式 | 影响 |
|---|---|---|---|
| 渲染方式 | WebGL (Three.js) | H5 用 WebGL；小程序 WebGL 有 API 子集和性能限制 | 小程序端不能直接上 three |
| 商品槽位 | 6 槽：headwear / glasses / top / back / tool / badge + bg | 15 槽：多 hair / hairColor / ear / face / mouth / beard / bottom / shoes / gloves | 需要映射层 (见第 5 节) |
| 心情表达 | enum: calm / happy / think / surprise (mesh 动作) | number 0-100 → exprId() → 4 张图片 | 数值区间映射到 enum (见第 5 节) |
| 角色底座 | CC0 GLB 静态模型 + 程序化 3D 配件 | PNG 分层叠加 | 3D 方案需要新底座，不替换现有 PNG |
| 包体 | Three.js + 全部依赖 ≈ 780KB gzip | uni-app 有小程序包大小限制 | H5 可接受；小程序端 3D 延后 |
| 生命周期 | Workbench3D 手动 new / update / dispose | Vue 3 onMounted / onUnmounted | 在 uni-app 组件里手动管理 scene |

---

## 3. 接入路线（选 A 优先）

### 路线 A：H5 端全 3D，小程序保留旧 PartnerAvatar

**成本**：中；**风险**：低；**覆盖**：答题页、伙伴页、换装页（H5 渠道）。

- 在 H5 端新增一个 `<Xingya3DAvatar>` 组件，内部 three.js 渲染。
- `App.vue` 里根据 `process.env.UNI_PLATFORM` 或 `import.meta.env.UNI_PLATFORM === 'h5'` 动态导入 three；小程序端 fallback 到旧 `<PartnerAvatar>`。
- 新商品走原型的 35 件五学科体系；旧的 hairColor / beard / mouth 等在 H5 端暂时不渲染（原型没有做这些的 3D 配件）。
- 先这么做跑通主流程，再逐件补。

### 路线 B：两套渲染器并存，按 view/context 自动选

**成本**：高；**风险**：中；**覆盖**：所有端。

- 同时维护 `<PartnerAvatar>` (2D PNG) 和 `<Xingya3DAvatar>` (3D) 两套组件。
- 在 companion.vue、collection.vue、quiz 结算页各自替换，按 view 和 context 决定用谁。
- 适合"答题页头像小、结算页要展示五学科搭配"这种场景分层。

### 我给你的建议

先按 **路线 A** 实施。第 4 节写的就是路线 A 的详细步骤。跑通后再评估要不要路线 B。

---

## 4. 路线 A 详细实施步骤

### Step 1：安装依赖

正式项目目录执行：

```bash
# 仅用 three 的核心 + GLTFLoader + OrbitControls，不额外装什么
npm install three@0.161.0
```

> **注意**：three 780KB，必须动态导入，不要进小程序 bundle。见 Step 3。

### Step 2：复制原型模块到正式项目

在 `正式项目/src/` 下创建：

```
src/v3/
├── catalog.js              ← 从原型 src/catalog.ts 转译 (去掉 TS 类型)
├── state.js                ← 从原型 src/v3/state.ts 转译
├── appearance.js           ← 从原型 src/v3/appearance.ts 转译
├── model-character.js      ← 从原型 src/v3/model-character.ts 转译
├── wearables.js            ← 从原型 src/v3/wearables.ts 转译
├── scene.js                ← 从原型 src/v3/scene.ts 转译
└── look-adapter.js         ← 【新增】原型 6 槽 ↔ 正式 15 槽 + mood 映射
```

**转译注意事项**：

| 问题 | 处理 |
|---|---|
| `import * as THREE from 'three'` | 保留，H5 动态导入时解析 |
| `import { GLTFLoader } from 'three/addons/...'` | 同上 |
| TypeScript 类型注解 | 全部删掉 |
| `export type Slot = '...'` 等 | 删掉，导出改成普通对象 |
| `new Uint8ClampedArray` / `ImageData` | 保留，H5 的 WebGL 上下文能给 |
| `public/v3/xingya-base.glb` 路径 | 改成 `/static/xingya-base.glb`（见 Step 3） |

### Step 3：放置模型资产

把两个文件拷贝到正式项目：

```bash
cp "原型根/public/v3/xingya-base.glb" 正式项目/src/static/xingya-base.glb
cp "原型根/public/v3/xingya-mask.png"  正式项目/src/static/xingya-mask.png
```

然后在 `src/v3/scene.js` 里硬编码路径：

```js
const GLB_URL = '/static/xingya-base.glb'
const MASK_URL = '/static/xingya-mask.png'
```

### Step 4：写 `src/v3/look-adapter.js`（核心映射层）

原型的 6 槽 + mood enum 跟正式的 15 槽 + mood number 不对齐。这个文件就是"翻译"。

**导出两个函数**（伪代码，照着写）：

```js
// 正式 store 里的 layers 结构 → 原型 6 槽 look 结构
export function layersToLook(layers, companionMood) {
  const look = {
    mood: moodNumberToEnum(companionMood), // ← 关键映射，见第 5 节
    headwear: layers.headwear,
    glasses: layers.glasses,
    mask: layers.mask,
    top: layers.top,
    back: layers.back,
    tool: layers.tool,      // ⚠️ 正式 partnerItems 里目前没有 tool 槽；
                            //    新商品上架后会有，先留空也行
    badge: layers.badge,    // ⚠️ 同上
    bg: layers.bg,
  }
  // 原型的 resolveLook() 会清理无效 id 和 mask → glasses 互斥
  return resolveLook(look) // resolveLook 从 catalog.js 导入
}

// 心情数值 → enum
export function moodNumberToEnum(value) {
  // value ∈ [0,100]：20=calm, 60=happy, 40=think, 80=surprise（示例，见第 5 节校准）
  if (value < 25) return 'calm'
  if (value >= 75) return 'happy'
  if (value >= 55) return 'think'
  return 'calm' // 中间区域兜底
}
```

### Step 5：写 `<Xingya3DAvatar.vue>` 组件（H5 only）

位置：`正式项目/src/components/Xingya3DAvatar.vue`

**模板**（只给一个 canvas 容器）：

```html
<template>
  <view class="xa-wrap" :style="{ width: w + 'px', height: h + 'px' }">
    <canvas
      v-if="h5Ready"
      :id="canvasId"
      :style="{ width: w + 'px', height: h + 'px' }"
    />
    <PartnerAvatar v-else :w="w" :h="h" :view="view" :mood="mood" :layers="layers" />
  </view>
</template>
```

**script 要点**：

```js
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { PartnerAvatar } from './PartnerAvatar.vue'
import { layersToLook } from '../v3/look-adapter'

const props = defineProps({
  w: { type: Number, default: 327 },
  h: { type: Number, default: 327 },
  view: { type: String, default: 'full' }, // 'head' | 'bust' | 'full'
  mood: { type: Number, default: 60 },
  layers: { type: Object, default: null },
})

const h5Ready = ref(false)
const canvasId = computed(() => `xa-${Math.random().toString(36).slice(2, 9)}`)
let scene = null

onMounted(async () => {
  // 动态导入 three 相关模块，避免进小程序 bundle
  if (import.meta.env.UNI_PLATFORM !== 'h5') return
  const { XingyaScene } = await import('../v3/scene')
  const canvas = document.getElementById(canvasId.value)
  if (!canvas) return
  const look = layersToLook(props.layers || {}, props.mood)
  scene = new XingyaScene(
    canvas,
    { mood: look.mood, outfit: 'history', view: props.view, angle: 'quarter' },
    { wardrobe: true }
  )
  scene.setLook(look)
  h5Ready.value = true
})

// props 变化时更新 scene
watch(() => [props.layers, props.mood, props.view], () => {
  if (!scene) return
  const look = layersToLook(props.layers || {}, props.mood)
  scene.setLook(look)
  scene.update({ view: props.view, mood: look.mood })
})

onUnmounted(() => {
  scene?.dispose()
  scene = null
})
```

### Step 6：在 companion.vue 替换入口

把：

```html
<PartnerAvatar :w="327" :h="327" view="full" :mood="userStore.companionMood.value" :layers="previewLayers" />
```

替换成：

```html
<Xingya3DAvatar :w="327" :h="327" view="full" :mood="userStore.companionMood.value" :layers="previewLayers" />
```

同时在 quiz/result.vue 结算页、collection.vue 换装页等所有用 PartnerAvatar 的地方**逐步替换**。**不要一次性全替**，先在 companion.vue 跑通。

### Step 7：小程序端兜底

小程序端 `import.meta.env.UNI_PLATFORM !== 'h5'` 为 true 时，组件直接渲染旧 `<PartnerAvatar>`。

不要在小程序 bundle 里出现 `import three` 或 `import '../v3/scene'`。让动态导入 + 平台判断确保这一点。

### Step 8：资源清理

场景销毁时务必调用 `scene.dispose()`。原型的 XingyaScene.dispose() 已经覆盖：
- cancelAnimationFrame
- resizeObserver.disconnect()
- controls.dispose()
- scene 遍历 Mesh.geometry/material.dispose()
- outfitTextures.dispose()
- renderer.dispose() + forceContextLoss()
- renderer.domElement.remove()

---

## 5. 数据映射表

### 5.1 槽位映射（正式 layers → 原型 look）

| 正式 15 槽 | 原型 6 槽 | 备注 |
|---|---|---|
| headwear | headwear | ✅ 直接对齐 |
| glasses | glasses | ✅ |
| mask | mask | ✅ |
| top | top | ✅ |
| back | back | ✅ |
| bg | bg | ✅ |
| (无) | tool | 原型有 5 件手持物；正式 partnerItems 目前没有 tool 槽。需要在 partnerItems.js 里加 tool 槽的 SLOT_ITEMS 和 ACHIEVEMENT_UNLOCK，或者在 look-adapter 里单独挂 |
| (无) | badge | 同上，5 件成就徽章 |
| hairColor | — | 原型没有 hairColor 的 3D 方案，H5 端暂时忽略 |
| hair | — | 原型 GLB 自带棕色短发，不能换发型；后续补 |
| ear / face / mouth / beard | — | 原型没有这些 3D 配件，H5 端暂时忽略 |
| bottom / shoes / gloves | — | 原型 GLB 自带裤子靴子，不能换；后续补 |

### 5.2 心情映射（正式 0-100 → 原型 enum）

正式 `userStore.companionMood` 是 0-100 数值。原型 `XingyaScene` 接受 `mood: 'calm' | 'happy' | 'think' | 'surprise'`，对应四种 mesh 嘴型：

```
正式 mood 值  →  原型 enum
[0, 25)      →  'calm'     低能量，嘴平
[25, 55)     →  'think'    中等，嘴微抿
[55, 80)     →  'surprise' 较高，嘴圆
[80, 100]    →  'happy'    高能量，嘴笑
```

这个映射是我根据 companionPersona.DEFAULT_MOOD_CURVE 的"答题回补 60+、低落 <40"做的校准；agent 接的时候如果 companion.vue 有单独的心情曲线，**去读 companionPersona.js 里的 DEFAULT_MOOD_CURVE 常量**，根据那个曲线调整映射区间。

### 5.3 visibility 三级

两边对齐，直接复用原型的 `resolveLook()` 和原型的商品 visibility：

| view | 原型可见槽 | 正式 minSize 等价 |
|---|---|---|
| head | headwear / glasses / mask / back / bg | minSize ≤ 72px |
| bust | head 全部 + top / badge | minSize ≤ 105px |
| full | bust 全部 + tool + bottom + shoes + gloves | minSize ≤ 任意 |

H5 端不需要走 minSize，直接按原型 VIEW_RANK 规则。小程序端旧 PartnerAvatar 继续走 minSize。

### 5.4 mask → glasses 互斥

两边规则相同：戴 mask 一律卸下 glasses。`resolveLook()` 已经处理，直接复用。

---

## 6. 依赖的外部代码位置（原型里值得抄的函数）

| 原型函数 | 作用 | 接入方式 |
|---|---|---|
| `resolveLook(look, extraItems)` | 清理无效 id、mask→glasses 互斥 | **直接抄**到 catalog.js |
| `applyTheme(look, themeId)` | 一键穿齐一套 | 原型 catalog 导出了，直接用 |
| `toggleItem(look, item)` | 穿 / 脱单件 | 直接用 |
| `layerStack(layers, mood, view, size)` | **原型没有**，但正式 partnerCatalog 已经实现 | 小程序端继续用；H5 端用 WearableRig.setView() |
| `WearableRig.applyLook(look)` | 6 槽配件装配，未变化的对象复用 | **直接抄**到 wearables.js |
| `WearableRig.setView(view)` | 可见性过滤 | 直接用 |
| `WearableRig.dispose()` | 释放几何/材质 | 直接用 |
| `recolorXingyaImageData(img, outfit, mask, coatColor)` | UV 蒙版染色 | 直接抄到 appearance.js |
| `VIEW_FRAMING` | 三档取景参数 | 直接抄到 state.js |

---

## 7. 验收清单

完成后逐项打勾：

- [ ] companion.vue 显示实时 3D 星芽，能看到帽子、眼镜、上衣、背饰、手持物、徽章（各至少一件）
- [ ] H5 端点击切换学科主题时，角色 3D 配饰即时更新，不闪白屏
- [ ] 答题结算页 (result.vue) 的 PartnerAvatar 替换后正常显示
- [ ] 切换 view 参数 (head / bust / full) 取景正确，不裁掉帽子顶或手持物
- [ ] companion.vue 被销毁后 three.js 资源全部释放（DevTools Memory 面板看 Scene 对象数）
- [ ] 小程序端 companion.vue 渲染的是旧 PartnerAvatar 2D 方案，**没有** three.js 报错
- [ ] 正式的心情数值变化 → 原型 mesh 嘴型正确映射（答题答对→happy，答错→calm 或 think）
- [ ] 3D 页面交互不触发 companionMood 的循环更新
- [ ] companion.vue 页面停留 5 分钟 + 多次切页返回，three.js 没有内存泄漏

---

## 8. 已知限制（短期内不解决）

| 限制 | 原因 | 后续 |
|---|---|---|
| 小程序端 3D 不渲染，继续用 2D PartnerAvatar | 小程序 WebGL API 子集 + 包大小限制 | 等真机 WebGL 测通再评估 |
| 原型没有 3D 发型 / 胡子 / 下装 / 鞋 / 手饰 | 原型模型用 GLB 固定发型和裤子，没做这些槽的 3D 配件 | 逐个补 wearables.buildXxx |
| 原型没有 hairColor 换色 | 原型外套 UV 蒙版只染 coat，头发不能直接改 | 单独做头发染色 shader |
| tool / badge 槽在 partnerItems 里还没登记 | 原型新增的两个槽，正式 partnerItems 目前只有 15 槽 | 在 partnerItems.js 加 tool 和 badge 的 SLOT_ITEMS |
| Three.js 780KB chunk | 正式项目是 SPA，能接受，但小程序 bundle 卡 2MB | 动态导入 + 平台分流 |
| 3D 导出 PNG 功能原型有，接入时暂不做 | companion 页面不需要用户手动导出 | 换装页做的时候再加 |

---

## 9. 调试技巧

1. **H5 端真机预览**：`npm run dev:h5`，浏览器 DevTools → Console，搜 `three` 看有没有报错。
2. **场景不显示但没报错**：多半是 GLB 路径或 canvas 还没 mount。在 `onMounted` 里先 `console.log(canvas.width, canvas.height)` 确认非零。
3. **资源没释放**：DevTools → Memory → Take snapshot，切页后再 Take，对比 Scene / Mesh / Geometry 计数。
4. **心情不变**：检查 `watch` 里传的是 `userStore.companionMood.value` 还是 `userStore.companionMood`（Pinia 自动解包，但 `.value` 是原始数值）。
5. **小程序端意外加载 three**：grep 一下 `import.*three` 有没有在小程序 bundle 里出现，确保只在 h5 动态导入。

---

## 10. 交付物 checklist

agent 完成后，应该能交付：

- [x] `src/v3/` 目录（catalog.js, state.js, appearance.js, model-character.js, wearables.js, scene.js, look-adapter.js）
- [x] `src/static/xingya-base.glb` 和 `src/static/xingya-mask.png`
- [x] `src/components/Xingya3DAvatar.vue`
- [x] companion.vue 里替换入口
- [x] quiz/result.vue 里替换入口（可选，看验收范围）
- [x] H5 端 npm run dev:h5 无报错，companion 页显示 3D 角色
- [x] 小程序端 npm run dev:mp-weixin 无报错，companion 页显示 2D 旧角色
- [x] 以上验收清单第 7 节全部通过
