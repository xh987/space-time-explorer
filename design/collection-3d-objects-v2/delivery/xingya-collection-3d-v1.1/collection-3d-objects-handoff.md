# 旅途收藏 · 厚卡 × 3D 藏品｜模型、渲染与开发接入

版本：v2.0 · 2026-12-19（随 v1.1 接入包归档的原始设计记录）  
性质：独立设计样张，不改正式收藏页、不打包、不提交。  
** beta.8 开发请以 [INTEGRATION.md](./INTEGRATION.md)、[v1.1 调优说明](./v1.1-visual-adjustment.md) 和 [render-params.json](./params/render-params.json) 为准。** 本文保留历史推理；下文旧 ACES/灯光/材质、旧 GLB 字节数、locked 3 meshes / 合计 21 meshes，以及“96 件未映射”均已被最终资产取代。最终实测为 locked 2 meshes、合计 20 meshes、GLB 2,100,008 B；100 件池中仅 his-005/his-009 映射，未映射为 98 件。  
上一版：[厚卡壳规范与接入说明](./card-shell-v1-history.md)  
本版入口：[index.html](./index.html)

## 1. 先给结论：3D 藏品是否更有分量

在 **220×320 设计稿卡面、开窗约 193×162px** 的条件下：

| 品类 | 收益 | 判断 | 建议 |
|---|---|---|---|
| 指南针 / 罗盘 / 仪器 | **明显** | 铜圈厚度、悬挂环、盘面和磁针形成前后遮挡；固定 3/4 机位能直接读出体积 | **优先 3D**，详情与获得结算使用；列表用预渲染图 |
| 成就星章 / 徽章 | **明显** | 星形倒角、圆章、月桂和绶带比平面头像更有荣誉物的分量 | **适合成就详情**；成就墙与列表保留原徽章，避免识别变化 |
| 竹简 / 成组薄片 | **中等** | 竹片厚度、编绳和微弧有提升，但细刻痕在小尺寸消失，远看仍像一块木牌 | **谨慎 3D**：只给详情/获得；可减少到 7 片、放大编绳，或做 1–2 层浅浮雕 |
| 未获得 | **不应做具体模型** | 具体器物轮廓会提前泄露隐藏藏品；实时渲染也没有收益 | 所有未获得共用一个**通用星印/封印静态图**，不绑定真实 id |
| 书信、绘画、叶片、薄纸标本 | **弱** | 正面信息依赖阅读，厚度本身不增加识别；全 3D 化容易变成“厚纸板” | 保留原 2D，或仅做纸张边缘/浅浮雕；不要为了统一而强制建模 |

**建议先小批量验证：**仪器类、徽章类、有明确器物体积的摆件；不要立刻把 100 件全部程序化或委托高模。判断时以五列缩略图能否一眼识别、详情是否更想收藏为准，而不是只看空白模型台。

## 2. 四类代表与真实数据映射

第二件没有虚构“星图/地球仪”。当前 `collectibles.js` 没有星图或地球仪，因此使用现有 `his-009 指南针`。

| 样张 key | 现有数据 id | 名称 | 稀有度/类型 | 模型文件 |
|---|---|---|---|---|
| `bamboo` | `his-005` | 竹简 | common / collectible | `models/bamboo.glb` |
| `compass` | `his-009` | 指南针 | common / collectible | `models/compass.glb` |
| `achievement` | `challenge_star_300` | 挑战三百星 | legendary / achievement | `models/achievement.glb` |
| `locked` | **无，通用状态** | 未发现 | 按原藏品显示稀有度 | `models/locked.glb`，仅展示；线上无需加载 |

成就数据仍来自 `src/utils/achievements.js`，不写入 `companionCollection.owned`，也不进入 100 件藏品池。未获得的展示对象必须在数据层替换为通用占位，不能只在 CSS 中隐藏真实图。

## 3. 卡壳保持不变

本版没有修改上一版的纸层与厚卡参数：

- 正面基准 `220×320px`，圆角 `20px`，正式端 `440×640rpx / 40rpx`。
- 固定卡壳机位：`rotateX(7deg) rotateY(-22deg) rotateZ(0)`。
- 正面 + 8 个纸坯，总厚 `8px / 16rpx`；每层 `Z −0.94px`，X/Y `+0.57/+0.79px`。
- 透视 `1250px`；开窗 `193×162px`，圆角 `10.5px`。
- 纸色、学科色、稀有度色、烫金、内压框、投影、外部名称与残片逻辑全部沿用 v1。
- 本版只把开窗中的 `<img class="artifact">` 换成：
  - `<img class="object-render">` 静态透明 WebP；或
  - `<div class="live-object-slot"><canvas></canvas></div>` 实时模型。

**模型相机与卡壳相机是两套变换，不能合并。**卡壳继续倾斜，模型在开窗中使用自己的固定相机；不要把模型再跟随卡片 rotate，否则容易产生双重透视和穿窗。

## 4. 模型参数

### 4.1 几何构成

| 模型 | 程序化部件 | 材质 | 实测 triangles | 合并后 meshes |
|---|---|---|---:|---:|
| 竹简 | 9 片圆角竹片、几何刻痕、节点、两条弧形编绳、绳结 | 竹色 3 档、刻痕、绳 | **4,168** | **5** |
| 指南针 | 铜盘体、双环、悬挂环、36 个刻度、星形磁针、轴帽；1024² 程序盘面 | 铜 3 档、纸面、墨、红/白磁针 | **6,128** | **8** |
| 成就星章 | 圆章、紫底、双层金环、双层星、12 片月桂、双绶带、3 颗小星 | 金 3 档、紫 2 档 | **6,748** | **5** |
| 通用封印 | 圆盘、环、星印、锁孔、8 个凸点 | 灰 3 档 | **2,928** | **3** |
| **合计** | — | — | **19,972** | **21** |

以上是 GLB 导出后重新加载读取的真实值，不是预算估算。几何按材质合并，所以 meshes 约等于 draw calls；实际 GPU draw call 还受阴影、通道和 WebGL 实现影响。

### 4.2 比例与锚点

- 模型以正面 `+Z` 构建，居中到原点；归一化后最大平面尺寸约 `2.4–2.6` 世界单位。
- 建议统一锚点：**开窗中心 X 50%、Y 47–48%**。
- 模型透明画布在卡内约 `12.8×12.8em`；相比第一版旧图的 `11.8em` 略放大。
- 正式端详情模型显示区建议 `280×280rpx`，上下不超出开窗；列表藏品主体约 `70–82rpx` 宽。
- 模型底部不做真实地面碰撞，使用同方向的柔和接触影；避免模型“浮”在开窗上方。
- 长名称仍在卡外/卡下，不允许为了放大模型遮住稀有度标签或副标题。

### 4.3 材质

```text
竹片   #A87332 / #BD8B43 / #93602A，roughness .80–.86，metalness 0
编绳   #5B3D25，roughness .95
铜     #C49342，roughness .31，metalness .68
铜亮   #F0CE7B，roughness .25，metalness .62
铜暗   #785324，roughness .43，metalness .55
金     #E2B64F，roughness .27，metalness .70
金亮   #FFDF86，roughness .22，metalness .62
紫底   #514477 / #302947，roughness .58–.66
封印   #9B9B90 / #6F7169 / #C5C3B7，roughness .86–.92
```

保持纸感、低饱和，不做镜面金属、霓虹、描边卡通 shader 或强反射环境。金属只依靠固定方向光和粗糙度呈现。

## 5. 渲染参数

Three.js **r128**，`WebGLRenderer`：

```text
alpha: true
antialias: true（详情可按设备关闭）
powerPreference: "low-power"
outputEncoding: sRGBEncoding
toneMapping: ACESFilmicToneMapping
toneMappingExposure: 1.06
shadowMap.enabled: false
clearColor: 0x000000, alpha 0
pixelRatio: min(devicePixelRatio, 2)
```

相机：

```text
fov: 32
near / far: .1 / 50
distance: 6.7（由原 8 推近，提高开窗占比）
pitch X: 8°
yaw Y: −28°
lookAt(0, 0, 0)
```

等价相机位置约 `(3.11, 0.93, 5.86)`；开发应以“球坐标 + lookAt”实现，不要沿用早期在原点旋转的写法。模型自身 `rotation = (0,0,0)`，不自动旋转、不响应指针。

灯光：

| 灯 | 颜色 | 强度 | 位置/作用 |
|---|---|---:|---|
| Hemisphere | `#FFF8E9 / #817866` | .86 | 暖天光与纸张反射感 |
| Directional key | `#FFF0D2` | 1.16 | `(-3.5, 4.5, 5.5)`，左上主光 |
| Directional fill | `#DDE9FF` | .46 | `(4, 1.2, 3.5)`，冷色补光 |
| Directional rim | `#FFFFFF` | .58 | `(2.5, 3, -4)`，右侧轮廓 |

- 不加载 HDR、不使用环境反射探针、不启用 SSAO/Bloom/后期。
- 实时模型不投射动态阴影；卡片地面投影与模型接触影沿用静态 CSS/预渲染。
- **按需绘制：**模型切换、resize、详情挂载时各画一次；没有 RAF 循环，没有 OrbitControls，没有 pointermove。
- 从详情关闭后销毁场景/材质/纹理并释放 canvas，或把唯一 renderer 移到持久模型台；本样张采用后者，全页始终只有 **1 个 WebGL context**。

## 6. 资产与体积实测

### 6.1 样张文件

`models/`：

| 文件 | 未压缩 GLB |
|---|---:|
| `bamboo.glb` | **405,636 B（约 396 KB）** |
| `compass.glb` | **756,956 B（约 739 KB）** |
| `achievement.glb` | **652,908 B（约 638 KB）** |
| `locked.glb` | **284,208 B（约 278 KB）** |

这些 GLB 未做 Draco/Meshopt，罗盘贴图仍以 PNG 嵌入，因此只作为设计/交接源文件，**不建议直接进小程序主包，也不建议 100 件按此标准复制**。

`assets/rendered/`：

- 每件有 `512×512` 透明 PNG 与 WebP。
- WebP 实测：竹简 `6,790 B`、指南针 `15,678 B`、星章 `15,984 B`、封印 `6,110 B`。
- 卡内实际显示约 `128–150px`，因此列表可再输出 `286×286` 或 `384×384`，进一步降到约 `5–12KB/件`（以压缩后实测为准）。

### 6.2 正式资产建议

| 用途 | 建议尺寸/格式 | 目标预算 |
|---|---|---:|
| 五列列表 | 透明 WebP，长边 `286px`；保留 PNG 兜底 | ≤12KB/件 |
| 详情静态降级 | 透明 WebP，长边 `512px` | ≤30–40KB/件 |
| 分享/大图 | 整卡导出 `1144×1654px`（含卡壳与投影） | 按分享图质量单独压缩 |
| 实时 GLB | Draco 或 Meshopt + 量化；纹理 KTX2/ASTC，或按平台用 WebP/JPG | 首屏只加载当前一件，目标 ≤150–250KB/件 |
| 未获得 | 五档稀有度各一张通用封印，或全部共用 | 不加载真实模型 |

**性能说明：**面数不是唯一成本。当前未压缩 GLB 的体积、纹理和材质数量比三角形更值得先优化。正式批量前应以真机首屏加载、内存、shader 编译时间和滚动帧率验收，不能仅凭 2 万面推断低端机流畅。

## 7. 列表与单卡渲染架构

### 7.1 必须遵守

1. **五列列表 0 个 WebGL**：全部使用同机位透明 WebP；不创建 20 个 canvas，也不要用 `v-if` 给每一行开 renderer。
2. **详情/获得结算最多 1 个 WebGL**：只加载当前模型；关闭即销毁或移入离屏持久容器。
3. **模型懒加载**：先显示静态 WebP，GLB/几何程序化构建完成后再替换；加载期间不留白。
4. **同一模型缓存**：地图/详情往返可复用已加载 GLB 或 GPU 资源，但页面退出要释放。
5. **未获得不请求真实模型/真实原图**：直接使用通用封印。
6. **没有配置 3D 的 96 件继续走原 2D**：`object-mode="auto"` 找不到映射时回退 `legacy-2d`，不显示“待建模”。

### 7.2 推荐映射

```js
// collectionObject3d.js
export const OBJECT_3D_MAP = {
  'his-005': { model: 'bamboo', fit: 'detail-only' },
  'his-009': { model: 'compass', fit: 'preferred' },
  'challenge_star_300': {
    model: 'achievement',
    kind: 'achievement',
    fit: 'detail-only'
  }
}

export const LOCKED_OBJECT = {
  model: 'locked-seal',
  owned: false,
  name: '未发现',
  intro: '',
  asset: '/static/collection-cards/locked-seal.webp'
}
```

不要把 `challenge_star_300` 加进 `COLLECTIBLES` 或改变其 rarity；映射表只是表现层。

## 8. Vue 3 / uni-app 接入建议

```vue
<CollectCard3D
  :item="displayItem"
  :owned="isOwned(item.id)"
  :fragments="exclusiveCount(item)"
  mode="detail"
  object-mode="auto"
  :object3d="object3dMap[item.id]"
  :use-live3d="canUseLive3D"
  @tap="tapItem(item)"
/>
```

建议新增内部状态：

```text
objectState =
  locked-static          // 未获得：通用封印
  list-static            // 列表：预渲染 WebP
  legacy-2d              // 无 3D 映射：现有原图
  static-placeholder     // 实时模型加载前/失败：同机位 WebP
  live-3d                // 仅详情/结算，单例 renderer
```

`object-mode`：

- `auto`：有模型且环境允许时详情实时，其余静态；
- `model`：强制实时（仅调试/模型台）；
- `image`：强制同机位预渲染图；
- `legacy-2d`：显示旧藏品图，用于未建模品类或对照。

### 8.1 能力检测与降级

满足任一条，直接使用静态图，**不要先初始化 WebGL 再等待失败**：

- 低端机/省电模式/用户设置“减少动效或高性能模式关闭”；
- 已知不支持 WebGL、`preserve-3d` 或小程序 WebView 黑名单；
- 内存紧张、页面处于长列表滚动中；
- GLB/纹理下载失败、解码失败、shader 编译失败、context lost；
- 模型加载超过设定时间（建议 3–5 秒），保留静态图，不阻塞兑换按钮。

WebGL 检测只做一次并缓存；本方案不依赖 WebGL 来实现纸卡壳，但**实时藏品**需要 WebGL。无 WebGL 时退成“同机位静态 WebP”，视觉上仍保留立体藏品的光影，不是直接退回平面旧图。

三级兜底：

```text
实时 GLB / 程序化模型
  ↓ 加载失败、超时、无 WebGL、context lost
同机位 3D WebP
  ↓ WebP 不支持或加载失败
同机位 PNG → 原 placeholder.webp + “未发现”（仅未获得）
```

对于已拥有但未配置模型的藏品，最后一级是**原 2D 资产**，不是通用锁图。

### 8.2 小程序注意

- 小程序不能直接假定浏览器 `document/canvas/WebGLRenderer` 可用。微信小程序应使用官方 canvas 组件与适配后的 Three.js（或 `three-platformize` 等方案），Canvas 2D 与 WebGL 类型需按基础库确认。
- 若详情页是 nvue/uvue 或原生弹层，先做一个最小 canvas 真机探针；不支持就全部走预渲染图，不要在正式收藏页引入复杂兼容层。
- `GLTFLoader`、`DRACOLoader` 及解码器会增加包体，优先把 Draco/Meshopt 压缩和纹理转换放在构建期，运行时按需下载。
- 本样张的 `dialog`、`ResizeObserver`、`color-mix()` 只服务桌面/移动 H5；正式 uni-app 页面沿用上一版弹层和固定色值，不直接复制这些 Web API。
- 本地 `file://` 可打开本独立样张（模型图为普通图片，GLB 只有主动回读时需 HTTP）；正式资源仍走 `/static/...` 或 CDN，不引用 `design/` 目录。

## 9. 性能与验收

### 9.1 已验证（本环境）

- Chromium 软件 WebGL 下四件均可渲染；GLB 重新加载成功。
- 全页只有 **1 个 canvas**；详情打开时移入弹窗，关闭后移回模型台。
- 无 RAF 循环、无自动旋转、无 pointer 跟随；固定矩阵在鼠标事件前后不变。
- 390px 宽无横向滚动；详情弹层可滚动，关闭按钮与操作可见。
- 内置浏览器无 WebGL 时，页面自动显示静态 WebP，不出现空开窗。
- 模型源图为透明底，未获得不请求真实 `geo-020` 模型或原图。

### 9.2 仍需真机验证

- 微信 X5 / iOS WKWebView 的 WebGL、canvas 层级、弹层与同层渲染。
- 首次 shader 编译耗时、GLB 解压/纹理上传内存、context lost 后恢复。
- 连续打开/关闭详情是否有纹理和 geometry 泄漏。
- 五列快速滚动时 WebP 解码内存；只加载当前展开学科，沿用懒加载。
- 弱网下静态图先出、模型后替换；加载失败不影响名称、残片和兑换。
- 200% 字体、长名称、320px 窄屏和深色模式下不遮挡模型与标签。

建议性能门槛（需按项目真机基线确认，不是本样张实测 FPS）：

- 详情可交互不因模型下载阻塞超过 300ms；静态卡立即可见。
- 关闭详情后 GPU 内存回落，重复 20 次不持续增长。
- 中端 Android 收藏册滚动保持接近页面原有帧率；若静态图也造成解码压力，降低缩略图尺寸而非增加 WebGL。

## 10. 截图与文件索引

- [3D 四态总览](./screenshots/01-3d-overview.png)
- [完整卡面改前 / 改后对比](./screenshots/00-card-before-after.png)
- [3D 模型改前 / 改后同机位对比](./screenshots/04-object-before-after.png)
- [实时模型台与参数](./screenshots/03-live-model-spec.png)
- [品类适配判断](./screenshots/05-fit-assessment.png)
- [手机端四态](./screenshots/02-mobile-overview.png)
- [未获得详情](./screenshots/06-locked-detail.png)
- [手机端实时详情](./screenshots/07-mobile-detail.png)
- [手机端五列列表](./screenshots/08-mobile-list.png)

> 本版的材质、灯光与叠层变更以 [v1.1 调优说明](./v1.1-visual-adjustment.md) 为准；下文若仍出现 ACES 1.06 / 强环境光等旧值，仅作为上一版历史记录，不应按旧值接入。

源码：

- [model-builder.js](./model-builder.js)：程序化几何、材质、合并与归一化
- [object-renderer.js](./object-renderer.js)：单例 renderer、相机、灯光、按需绘制、GLB 导出
- [app.js](./app.js)：仅 3D 卡片、详情、状态与性能统计
- [styles.css](./styles.css)：沿用上一版卡壳，仅追加藏品层和样张布局

## 11. 推荐决策

**可以推进，但按品类而不是按数量推进。**

1. 先选 3–5 件仪器/徽章类现有藏品做美术验收，确认孩子在五列和详情中都能识别。
2. 详情与获得结算使用单模型实时 3D；列表与未获得全部静态图。
3. 竹简作为“谨慎收益”样例保留，纸张/书信/叶片不强行建模。
4. 正式量产前确定 GLB 压缩、纹理规格、CDN 与真机降级；不要把本样张的未压缩 GLB 和 Three.js 示例文件直接塞进主包。
