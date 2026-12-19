# 旅途收藏 · 3D 厚卡设计规范与接入说明

版本：v1.0 · 2026-12-19（随 v1.1 接入包归档的卡壳历史规范）  
性质：独立设计样张，不是正式页面改动。  
**卡壳尺寸/纸层/固定角度仍可参考；开窗颜色、透明度、材质、灯光和接入数量以 [v1.1 调优说明](./v1.1-visual-adjustment.md) 与 [INTEGRATION.md](./INTEGRATION.md) 为准。** 本文中的相对链接指向原工作区，在交付 ZIP 中不保证存在。  
样张入口：[index.html](./index.html)  
适用范围：`src/packageQuiz/collection/collection.vue` 的详情与首次获得结算；成就墙可复用荣誉卡；五列收藏册列表使用简化厚牌。

## 1. 现状盘点（基于当前仓库）

| 项目 | 现状 | 接入影响 |
|---|---|---|
| 收藏页 | `src/packageQuiz/collection/collection.vue`；五学科折叠分区，网格五列，缩略图 `96×96rpx`，名称 `24rpx`，点击打开详情弹层 | 保留页面信息架构、五列、筛选与兑换逻辑，只替换卡片视觉和详情卡 |
| 藏品数据 | `src/data/collectibles.js`：100 件，`his/geo/mor/bio/che` 各 20；字段 `id/subject/subjectName/rarity/name/intro/asset` | 无需迁移存档或增加名称、简介字段 |
| 稀有度 | 收藏为 `common/rare/epic/legendary/mythic`，兑换成本 `24/42/72/135/270` | 不新增“成就”稀有度；成就另加 `kind="achievement"` |
| 拥有状态 | `userStore.companionCollection.owned[]`；未拥有时图片强制为 `/static/collect/placeholder.webp`，名称显示“未发现” | 必须保留“未获得不请求真实图、不展示真名和简介”的隐私/探索规则 |
| 成就 | `src/utils/achievements.js` 独立数据；`icon/name/description/rarity/...`；只有四档 `common/rare/epic/legendary` | 成就卡是荣誉载体，不与 100 件藏品混池，不改变概率与经济 |
| 学科色 | 沿用 `card-face.vue`：历史 `#B4762A`、地理 `#0E8F9E`、道法 `#C2413F`、生物 `#2E9E6B`、化学 `#7A5AF8`，并补浅底/深字 | 学科色用于识别，稀有度用于边框与材质，两者不互相替代 |
| 纸感 | `theme.scss`：`--c-paper-0 #FFFDF8`、`--c-paper-1 #FFF8E6`、`--c-paper-2 #F5F2EE`、`--c-paper-3 #E6DCC9`、`--c-paper-ink #7A4B00`；星芽页使用暖纸径向底和细内描边 | 卡面保持暖纸浅色；夜间模式只退页面与容器，不把插画反色 |
| 素材 | 藏品 WebP 均为 `192×192` 透明底；`placeholder.webp` 同尺寸；成就头像 `256×256`；星芽 `guide-full.webp` | 直接复用，不把原 PNG/WebP 当整张卡面；无需生图 |
| 正式设计 token | `tokens.scss`：卡片圆角 `24rpx`、阴影 `$shadow-card`、页面间距 `24rpx` 等 | 新增局部 thickness / foil 变量，不覆盖全局 `$shadow-card` |

相关源码：

- [collection.vue](../../src/packageQuiz/collection/collection.vue)
- [collectibles.js](../../src/data/collectibles.js)
- [achievements.js](../../src/utils/achievements.js)
- [card-face.vue](../../src/packageQuiz/knowledge-atlas/card-face.vue)
- [theme.scss](../../src/styles/theme.scss)
- [tokens.scss](../../src/styles/tokens.scss)

## 2. 设计结论

**“一枚从旅行手账里取出的厚纸纪念品”**，不是金属科幻卡，也不是旋转全息卡。

- 固定 3/4 机位：`rotateX(7deg) rotateY(-22deg) rotateZ(0)`；右侧与下边可见纸坯。
- 光源固定在左上；正面左上微亮，右下略暗；右侧纸边比正面低 8–12% 明度。
- 藏品插画仍是主角，开窗约占卡高 51%，不把名称压在复杂纹理上。
- 普通＝素纸；稀有＝雾蓝细线与局部冷光；史诗＝金棕烫印；传说＝紫晶箔；神话＝烟粉箔。高档位只增加材质细节，不加粒子、全屏光晕或循环动画。
- 成就使用独立荣誉绶带、月桂与奖章位，保留成就自身稀有度。
- 未获得＝灰纸、低对比、通用占位图、“未发现”和残片进度；不显示真实藏品图、名称、编号或简介。

### 两种使用尺寸

| 场景 | 建议 | 原因 |
|---|---|---|
| 五列收藏册 | 保留五列；缩略区域约 `96–108rpx` 宽、`120–136rpx` 高，正面厚牌或小尺寸静态厚卡；名称/稀有度仍在卡外 | 单列约 `126–135rpx`，完整卡名与卡面文字无法同时塞进去；优先看清藏品轮廓 |
| 收藏详情 / 首次获得 | 卡面 `440×640rpx`（220×320 设计 px），含机位的组件占位约 `572×827rpx`；只渲染 1 张实时 3D 卡 | 有足够空间展示名称、编号、压印与厚度；弹层关闭即销毁 |
| 成就详情 / 解锁 | 同上，传 `kind="achievement"`；成就墙列表继续现有圆形徽章 | 不把成就墙所有 tile 改成大卡，避免长页性能与信息密度失控 |
| 分享图 | 直接使用同机位导出的 `880×1280` 正面设计或 `1144×1654` 含阴影整图 | 不依赖 WebView 截图，不用运行时拼 DOM |

> 样张中的 `440×640rpx` 指**未旋转的卡面**，不是整个点击热区。外层必须预留约 30% 宽度与 29% 高度，避免右侧纸边和投影被裁切。

## 3. 可执行参数表

以下以 **220×320px 设计稿**为基准；uni-app 按 `1px = 2rpx` 换算。样张 CSS 使用 `1em = 11px` 的卡内基准，开发可直接用 rpx 重写，不必迁移 em 缩放。

### 3.1 机位、圆角与层级

| 参数 | 设计稿 px | uni-app rpx | 说明 |
|---|---:|---:|---|
| 卡面 W×H | 220×320 | 440×640 | 不含外部投影 |
| 卡面圆角 | 20 | 40 | 内框 12–13 |
| 卡面边框 | 1 | 2 | `rgba(91,72,45,.25)` |
| 透视 | 1250 | 2500 | 设在 scene，不在 rotor 上 |
| 固定旋转 | X 7° / Y −22° / Z 0° | 同角度 | 所有卡统一；不写内联差异角度 |
| 总纸厚 | 8 | 16 | 正面 + 8 个纸坯层，第 1–8 层 |
| 每层 Z | −0.94 | −1.88 | 负值向卡后 |
| 每层 X/Y 位移 | +0.57 / +0.79 | +1.14 / +1.58 | 与 Y −22° 的右侧厚度一致 |
| 开窗 W×H | 193×162 | 386×324 | 左右 13.5 |
| 开窗圆角 | 10.5 | 21 | 内描边 0.6–1 |
| 藏品图 | 118×118 | 236×236 | 原图 192px；`aspectFit/contain` |
| 主标题 | 15 | 30 | 宋体/衬线，最多 1 行省略 |
| 副标题 | 7.3 | 14–15 | 正式端不得低于 22rpx 的说明文字下限，见 §6 可读性修正 |
| 顶部学科/稀有度 | 7–8 | 14–16 视觉标签；点击热区另扩至 ≥44px | 标签不是主要正文 |
| 底部编号 | 6 | 12，仅装饰 | 信息已在详情文本中提供，不承担阅读任务 |

**重要：**样张为了在一屏展示完整卡面，部分英文编号和副标题按比例缩得较小。正式实现时，卡内说明不得直接使用 12–14rpx；学科、稀有度、副标题至少 `20–22rpx`，编号可保留 `18–20rpx` 且设 `aria-hidden`。若空间不足，优先隐藏英文编号和副标题，不缩小主标题。

### 3.2 颜色

纸坯与卡面：

| Token | 值 | 用途 |
|---|---|---|
| `--paper-hi` | `#FFFDF8` | 正面左上 |
| `--paper-mid` | `#F8F1E5` | 正面中部 |
| `--paper-low` | `#F1E7D6` | 正面右下 |
| `--paper-edge-1` | `#E8DFCF` | 纸坯亮色 |
| `--paper-edge-2` | `#D6CBB7` | 每 3 层的深色纸边 |
| `--paper-edge-3` | `#E4D8C4` | 纸坯中间色 |
| `--paper-line` | `rgba(91,72,45,.18–.25)` | 纸边与正面描线 |
| `--ink-on-card` | `#2D3029` | 卡名 |
| `--ink-on-card-2` | `#7D796E` | 副标题，正式端可加深至 `#66635A` |

学科色（与知识卡一致）：

| 学科 | 主色 | 浅底 | 深字 |
|---|---|---|---|
| 历史 his | `#B4762A` | `#F4E8D4` | `#6B4A1E` |
| 地理 geo | `#0E8F9E` | `#E1F1F2` | `#255E66` |
| 道法 mor | `#C2413F` | `#F7E7E4` | `#77302F` |
| 生物 bio | `#2E9E6B` | `#E5F2E9` | `#2B5C46` |
| 化学 che | `#7A5AF8` | `#EEE9FA` | `#413579` |

稀有度：

| 稀有度 | 主色 | 浅底（与暖纸混合后使用） | 材质 |
|---|---|---|---|
| common | `#9B998D` | `#EEEEE5` 类暖灰 | 素线，无箔光；厚度可降为 6px |
| rare | `#4C6FA8` | `#E7EDF6` | 雾蓝细线、低强度冷光 |
| epic | `#C18A32` | `#F7EDD9` | 金棕烫印、双层细线 |
| legendary | `#9870C4` | `#F0EAF7` | 紫晶箔光，不加粒子 |
| mythic | `#C4779D` | `#F8EAF0` | 烟粉箔光、较强边光，不全屏发光 |
| achievement | `#B48635` | `#F7EDD7` | 金绶带 + 奖章；具体稀有度仍取成就数据 |

### 3.3 阴影、高光、压印与材质

```css
/* 设计稿 px；正式端乘 2 换成 rpx。 */
.card-face {
  background:
    radial-gradient(120% 75% at 12% 0%, rgba(255,255,255,.90), transparent 55%),
    linear-gradient(145deg, #FFFDF8 0%, #F8F1E5 68%, #F1E7D6 100%);
  box-shadow:
    inset 0 0 0 3.2px rgba(255,253,247,.50),
    inset 0 0 0 3.8px color-mix(in srgb, var(--rarity) 25%, transparent),
    inset 0 1px 0 rgba(255,255,255,.95),
    0 10px 16px -9px rgba(50,39,23,.42),
    0 1.8px 3.5px rgba(50,39,23,.12);
}
.card-window {
  box-shadow:
    inset 0 1.8px 3.2px rgba(68,52,29,.10),
    inset 0 0 0 3.4px rgba(255,255,255,.44),
    0 1px 0 rgba(255,255,255,.90);
}
.card-sheen {
  background: linear-gradient(
    118deg,
    rgba(255,255,255,.34) 0%,
    transparent 23%,
    transparent 70%,
    rgba(74,54,27,.055) 100%
  );
}
```

- **纸纹：**用低频 SVG `feTurbulence` 或一张可平铺的 128×128 透明纸纹，透明度 4–6%；只叠加在正面，避免每个纸层都滤波。
- **压印：**1px 学科/稀有度内框 + 顶部 1px 内阴影即可；不要给中文标题做强烈浮雕。
- **烫金：**`#F4D98B → #B48635 → #E2BD6D` 的窄渐变只用于徽章、细线、编号；`background-clip:text` 在小程序不可靠，正文不要依赖它。
- **地面投影：**独立椭圆，模糊约 24px，`rgba(40,33,23,.26)`；夜间可提高到 `.55–.65`。不要让投影随指针移动。
- **边缘高光：**顶部 1px 白线 + 右侧纸层交替明度；不要加连续扫光。
- **点击：**只允许 `active` 时 `translateY(1px)` 或亮度轻微变化；不得改变 rotor 角度。尊重 `prefers-reduced-motion`。

## 4. 层叠结构与组件边界

```text
CollectCard3D
├─ .card-object            // 固定宽高、点击/键盘热区；不做 perspective
│  ├─ .card-scene          // perspective: 1250px
│  │  ├─ .card-ground-shadow
│  │  └─ .card-rotor       // 唯一固定 transform；preserve-3d
│  │     ├─ 8 × .paper-sheet
│  │     └─ .card-face     // translateZ(.08em)；overflow:hidden
│  │        ├─ 纸纹 / 箔光 / 角线
│  │        ├─ 学科与稀有度
│  │        ├─ .card-window → 藏品图 / 成就奖章 / 占位图
│  │        ├─ 名称与一句副标题
│  │        └─ 稀有度与编号
│  └─ img.fallback-image   // static 模式才显示
└─ 外部名称/残片（列表模式）
```

Vue 接口建议：

```vue
<CollectCard3D
  :item="item"
  :owned="isOwned(item.id)"
  :fragments="exclusiveCount(item)"
  mode="detail"
  :static="useStaticCard"
  @tap="tapItem(item)"
/>
```

| Prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `item` | Object | 必填 | 现有藏品；成就另传 `kind="achievement"` |
| `owned` | Boolean | `false` | false 时强制占位、真名“未发现”；即使误传 asset 也不请求 |
| `fragments` | Number | `0` | 只用于未获得进度；兑换逻辑仍在父页面 |
| `mode` | `grid/detail` | `grid` | grid 建议直接 `static`；detail 才启用完整结构 |
| `static` | Boolean | 能力检测结果 | true 时只输出一张 `<image>`，不渲染纸层 |
| `as-of` | String | 资源版本 | 静态图路径与缓存版本，例如 `v=20261219` |

**不要**把 `owned` 当作唯一的图片切换条件后仍把真实 `item.asset` 放进 DOM；应在 computed 阶段把展示对象替换为 `{ name:'未发现', asset: PLACEHOLDER_ASSET, intro:'' }`。

## 5. 资源与降级方案

### 5.1 样张已提供的资源

`assets/fallback/`：

- `his-005.webp`：普通竹简
- `his-011.webp`、`geo-011.webp`、`mor-011.webp`、`bio-011.webp`、`che-011.webp`：五科稀有
- `challenge_star_300.webp`：成就
- `geo-020.webp`：未获得的通用神秘卡面，**不得**解释为已暴露 `geo-020`

这些是样张级透明底整卡，约 `572×827px`、每张 WebP `32–40KB`。正式全量资源应按同一模板批量导出，建议：

- `card-{id}-v1.webp`：含机位与投影，目标宽 `572px`，用于详情静态降级；
- `thumb-{id}-v1.webp`：宽 `286px`，用于列表；
- 同时保留 PNG 兜底给不支持 WebP 的旧 WebView（若实际最低系统已全支持 WebP，可省略）；
- 未获得按稀有度只出 5 张通用图，所有未拥有件共用；
- 成就按成就 ID 导出，或成就详情继续实时 CSS + 原头像，不预生成全部成就。

### 5.2 降级触发顺序

满足任一条，直接进入静态模式，**不要先创建 3D 再等待失败**：

1. 全局 `staticCards === true`（低端机/省电模式/设置开关）；
2. `prefers-reduced-motion: reduce`（本设计虽无动画，也可省掉 3D 合成）；
3. WebView 已知不支持 `transform-style: preserve-3d`、`perspective` 或 `aspect-ratio`；
4. 原生能力检测/设备分级命中低内存、低 GPU 或黑名单；
5. 详情静态图已经缓存时，列表优先静态图；
6. 实时卡图片 `error`：切到同机位静态图；静态图也失败时，显示现有 `placeholder.webp` + 名称，不留白块。

WebGL **不是必需条件**。本方案是 CSS 3D，不创建 canvas、不请求 WebGL context。只有未来改为真实模型/实时材质时，才需要额外检测 WebGL；“无 WebGL 退静态图”对当前方案自然成立。

能力检测只做一次并缓存结果，不要在 `v-for` 中反复创建检测元素：

```js
function canUseCssCard3D() {
  if (typeof CSS === 'undefined' || !CSS.supports) return false
  return CSS.supports('transform-style', 'preserve-3d') &&
    CSS.supports('perspective', '1250px') &&
    CSS.supports('aspect-ratio', '1 / 1')
}
```

App / 小程序注意：

- 微信小程序与部分 App WebView 对 `preserve-3d`、`backface-visibility`、`mask-image`、`color-mix()` 支持不一致。**正式落地不要直接复制 `color-mix()`**，编译为每科/每档固定 rgba 或 CSS 变量；纸纹用本地图片。
- 若目标基础库实测 3D 侧边被扁平化或裁剪，直接全量使用静态导出图，不做长时间兼容 Hack。
- `position: fixed` 弹层内只放一张卡；小程序中优先使用现有弹层结构，避免 `dialog` 标签兼容性问题。
- 图片用 uni-app `<image mode="aspectFit">`，不要依赖 CSS `object-fit` 作为唯一显示方式。
- 路径继续遵循现有运行时 `/static/...` 约定；设计目录的相对素材只服务独立 HTML，正式接入时复制到 `src/static/collection-cards/`，不要让页面引用 `design/`。

### 5.3 性能预算

- 列表：0 个 3D rotor；仅当前展开学科加载图片，沿用现有 9 件首批与懒加载。
- 详情/结算：最多 1 个 rotor、8 个纸层；关闭弹层立即 `v-if` 销毁。
- 纸纹只放正面，不做 8 层滤镜；无连续动画、无粒子、无鼠标/触摸监听。
- 首屏静态缩略图优先缓存；每张列表 WebP 目标 ≤12KB（286px 宽），详情静态图 ≤45KB（572px 宽）。
- 不一次导出/请求 100 张详情大图；列表只请求 thumb，详情才请求大图。

## 6. 可读性与无障碍修正

样张是视觉方向稿，正式落地需做以下调整：

1. 五列小图不展示完整卡名、简介、编号；保留卡外现有名称（最多一行省略）和稀有度。
2. 详情卡上的学科、稀有度、副标题正式端至少 `20–22rpx`；编号 `18–20rpx` 且对读屏隐藏。简介放在卡外，沿用 `24rpx` 与 1.7 行高。
3. 金色文字不直接用浅金 `#F4D98B` 放在暖白底；文字用 `#79551C / #8A5C18`，烫金只做装饰。
4. 未获得不能只靠透明度：同时有“未发现”、锁/问号和残片文字；禁用按钮仍保留文字说明，不能只有低对比色块。
5. 点击热区不小于 `44×44px`；整卡可点时，卡片外层承担 `button` 语义与 Enter/Space，内部不要再嵌套兑换按钮。
6. 弹层打开后焦点进入关闭按钮，Esc/遮罩关闭后焦点回到原卡片；小程序按现有无障碍能力补 `aria-label`。
7. 夜间模式保留浅色卡面，避免原插画在深底上出现白块；页面、弹层和文字使用现有 dark token。

## 7. 给开发的最小落地步骤

1. 新增 `CollectCard3D.vue` 与局部 SCSS，不改全局稀有度/学科配置；把学科色映射放到组件常量或 `collectionTheme.js`。
2. 第一阶段只改详情弹层：保留原 `image/name/meta/intro/fragments/actions` 数据与事件，在顶部插入一张详情卡；原详情图可移除，避免重复。
3. 列表先把 `96×96rpx` 方底换成约 `96×120rpx` 的厚牌容器，使用原藏品图 + 两层纸边/内框；若设计验收要求完整 3/4，再换同机位 thumb。
4. 接入统一的 `useCollectCardCapability()` 与静态图 URL；未获得继续使用通用占位。
5. 成就墙复用组件时传 `kind="achievement"`，不要把成就写入 `companionCollection.owned`。
6. 用设计稿批量导出脚本生成正式资源并加内容版本；不要把 `design/collection-3d/assets` 整个复制进主包，只复制实际使用的压缩图。
7. 在真机验收后再决定是否用于首次获得结算；结算可以保留一次性的出现过渡，但不旋转、不跟随、不循环扫光。

### 不应改动

- `COLLECTIBLES` 的 id、概率、价格、拥有状态与兑换规则；
- `collection.vue` 的分组、展开、首批 9 件、碎片换算和云同步；
- 正式发布分支、版本号、PWA service worker 缓存版本；
- 知识卡的 `cardFrames` 成就边框逻辑。

## 8. 验收清单

### 视觉

- [ ] 所有卡片固定 `7° / −22° / 0°`，右侧与下边厚度方向一致。
- [ ] 能看见正面、8 层纸坯、细内框、左上高光与近/远投影；不是单层深色描边。
- [ ] 普通/稀有/史诗/传说/神话能通过材质区分，学科仍可通过颜色与文字识别。
- [ ] 藏品图不变形、不被裁切；长名称省略，不与稀有度角标重叠。
- [ ] 成就绶带不遮挡学科与奖章；未获得不出现真实藏品轮廓或真名。
- [ ] 320/360/390/430px 宽无横向滚动；弹层内容可滚动，兑换按钮可达。
- [ ] 夜间模式页面对比正常，卡面仍为暖纸浅色。

### 交互与性能

- [ ] 无自动旋转、无鼠标/触摸倾斜、无连续眩光；移动指针前后 transform matrix 完全一致。
- [ ] 点击/Enter/Space 打开详情；关闭、Esc、焦点回归正常。
- [ ] 五列滚动无明显掉帧；详情只有 1 个 rotor，关闭后 DOM 与监听器销毁。
- [ ] 静态模式与真实能力检测均直接显示 WebP；断图有二次占位。
- [ ] 低端机、减少动态偏好、不支持 preserve-3d、无 WebGL 环境均退化为同机位静态图。
- [ ] 未获得详情不请求 `/static/collect/{真实id}.webp`。
- [ ] 通用→专属、专属兑换、通用兑换仍调用原方法；成功后拥有状态与列表即时更新。

### 建议真机基准

- Android 中端机：收藏册连续滚动 3 个学科，无明显长任务或图片闪烁。
- 低端 Android / 微信 X5：确认 `preserve-3d`；异常时走静态图，不阻塞详情。
- App WebView 与 H5 Safari：检查 `100dvh`、弹层安全区、WebP 和字体回退。
- 弱网：先显示缓存缩略图/占位，再加载详情图；不得以 3D 初始化阻塞名称和操作。

## 9. 关键截图（原 v1 工作区历史索引）

下列 v1 截图未收入 v1.1 接入 ZIP，路径仅指原 `design/collection-3d/` 工作区，不是本包内链接。v1.1 最终验收图见 [v1.1 调优说明](./v1.1-visual-adjustment.md) 中列出的 `screenshots/00–08`。

- `screenshots/01-overview.png`：四态总览
- `screenshots/02-anatomy-notes.png`：结构标注
- `screenshots/03-paper-layers.png`：纸层分解与参数
- `screenshots/04-subject-colors.png`：学科色与列表密度
- `screenshots/05-dark-theme.png`：夜间模式
- `screenshots/06-mobile.png`：手机端四态
- `screenshots/07-mobile-grid.png`：五列列表示意
- `screenshots/08-locked-detail.png`：未获得详情
- `screenshots/09-mobile-detail.png`：手机详情

以上截图来自独立 HTML 的 Chromium 渲染，用于方向与比例验收；真机字体、WebView 3D 实现和性能仍需按 §8 复核。
