# B01 集成说明（交开发）

本说明只定义资产接入契约，**不代表已修改或验证 App 代码**。当前仓库的收藏页、兑换、云同步、路由和依赖均未因本批资产改变。

## 1. 读取顺序与权限

```text
collectible.id
  → 先判断真实 owned 状态
    → 未获得：共用星印 / 名称“未发现” / 残片进度；不请求本 id 的 GLB、详情图或模型海报
    → 已获得：读 mapping.assets[id]
       → 先显示 detail WebP（768²）
       → 平台能力允许时按需加载 glb
       → GLB 成功：用同一 target/distance/fov 初始化实时相机
       → GLB 失败/不支持：保留 detail WebP，不出现空白舞台
       → 海报也失败：使用 assets[id].legacyFallback 指向的旧192² WebP
```

- `mapping.assets[id]` 的存在只表示“资产已生产”，**不是发放、解锁或可对所有玩家展示的授权**。
- 列表只加载 `list-256`，不要在五列网格中实例化 GLB/Renderer。
- 精选厚卡同样优先使用图片；只有进入单件详情/展厅时启动1个实时模型。
- 未获得的名称、编号、真实轮廓和模型 URL 不应出现在为当前玩家生成的可见数据或预取队列中。若整份 mapping 作为公开静态文件分发，仍需服务端/客户端确保未获得 UI 与网络预取不使用它；“文件可下载”不等于“可以展示”。

## 2. 文件与 URL

映射：`mapping.json`。每个资产：

```json
{
  "files": {
    "glb": "models/his-018.glb",
    "list": "images/list-256/his-018.webp",
    "detail": "images/detail-768/his-018.webp",
    "legacyFallback": "/static/collect/his-018.webp"
  },
  "sha256": {"glb": "...", "list": "...", "detail": "..."},
  "camera": {
    "fov": 35,
    "target": [0, 0.00336, 0.0017],
    "distance": 6.03544,
    "position": ["见 mapping 实际值"],
    "yawDegrees": -18,
    "pitchDegrees": 11
  }
}
```

- 包内路径相对于 `batch-01/`；请部署到统一的 collectibles/3d/B01/ 版本目录，并拼 CDN 前缀。
- 建议以 `id + 内容哈希` 做不可变缓存；映射 JSON 本身使用短缓存或版本化 URL。
- 校验 `sha256` 可用于发布完整性检查；运行时不必为每个文件同步计算哈希而阻塞首帧。
- 不要改文件名中的 id，不要把 `his-018` 映射到其他藏品。名称、科目、稀有度已与 `src/data/collectibles.js` 逐条核对。

## 3. 坐标、相机和安全框

- glTF 2.0，Y-up，+Z 为正面；保留 GLB 藏品根节点，根节点 `name=id`，extras 含 `collectibleId/displayName/up/front/batch`。
- 模型已按最大边约2.4 world units 归一化；不要套用星芽角色或头像挂件的锚点、缩放、旋转。
- 初始：透视 FOV 35，`yaw=-18°`，`pitch=+11°`，roll=0，aspect=1，模型旋转 `[0,0,0]`。
- 每件使用自己的 `target` 与 `distance`。这些值由包围盒8角点拟合得到，目标是最大投影 NDC 绝对值约0.78；统一 distance 会让扁平甲骨和高瓶大小不一致。
- 视口不是正方形时，保持模型高度安全区并按实际 aspect 重新 fit；不要简单把正方形相机垂直拉伸到手机长舞台。
- 交互建议：单指旋转、双指缩放，禁止平移；俯仰约−10°至+25°，缩放0.85–1.25，双击/按钮回正。左右切件用箭头/胶片，不与模型旋转共用横滑。
- 初始不自动旋转；切到其他详情、页面隐藏或关闭弹层时暂停渲染。

### 参考相机实现（Three.js 语义，不是已提交组件）

```js
const { target, distance, fov } = asset.camera
camera.fov = fov
camera.near = 0.05
camera.far = 100
camera.aspect = 1 // 仅用于与海报一致的初始正方形；实际舞台需重新 fit
camera.updateProjectionMatrix()
const yaw = THREE.MathUtils.degToRad(-18)
const pitch = THREE.MathUtils.degToRad(11)
const dir = new THREE.Vector3(
  -Math.sin(yaw) * Math.cos(pitch),
   Math.sin(pitch),
   Math.cos(yaw) * Math.cos(pitch)
).normalize()
camera.position.fromArray(target).addScaledVector(dir, distance)
camera.lookAt(new THREE.Vector3().fromArray(target))
```

若用其他引擎，保持相同方向定义；不要把 `yaw` 解释成绕 Y 轴旋转模型后又叠加相机 yaw，造成双重旋转。

## 4. 灯光、材质和阴影

- 设计渲染参数在 `mapping.policy.lighting`：暖半球光、暖主光、冷补光、轮廓光，ACES Filmic，曝光1.04。
- GLB 只含模型和材质/纹理，**不含相机、灯光、地面**；运行时由共享舞台提供灯光。
- 不要给每件藏品单独换一套高饱和科目灯光。稀有度主要由 UI 边框/徽章表达。
- 模型材质以 roughness 偏高的彩塑为主；青铜件保留适度 metalness。小程序若不支持相同 tone mapping，应先对同一批3–5件做视觉对比，不直接全局提高曝光。
- 海报已包含柔和阴影；实时3D建议使用共享透明接触阴影。不要把海报阴影再叠在实时模型下面造成双影，可在3D成功后隐藏海报层。
- 不使用实时折射、后期 Bloom、粒子或每款独立 Shader。

## 5. 按需加载、释放与缓存

1. 五列列表零实时3D，图片按当前学科/视口懒加载。
2. 详情同时最多1个 GLB / 1个活动 WebGL 上下文；打开新件先取消上一件的加载回调。
3. GLB 成功并首帧渲染后再移除海报；加载期间允许关闭，关闭后不得继续挂载模型。
4. 关闭详情：停止 RAF、移除模型、释放 geometry/material/texture；若保留 Renderer，必须确保没有隐藏的持续渲染循环。
5. 相邻件预取最多1件，仅在网络和平台策略允许时；不要预取整科20件或全部100件。
6. 建议模型缓存最多3件，低内存警告时清空；实际缓存容量由开发根据真机内存调整。
7. DPR 上限2，低端设备1.5；详情目标30fps。页面不可见时暂停。
8. 所有10件都低于1MB，但这**不代表低端机无压力**：纹理、材质数、draw call 和 GPU 内存仍需实测。

## 6. 平台验证清单

本包只做了构建机 Chromium 软件 WebGL 生成与 GLTFLoader 回读，**未声称微信小程序、iOS 或 Android 已验证**。

- [ ] 微信小程序目标基础库：GLB 解析、内嵌 PNG、MeshStandardMaterial、相机、触摸与缓存。
- [ ] Android WebView 低端机：详情首帧、旋转帧率、连续开关20次、内存峰值、纹理释放。
- [ ] iOS WKWebView：色彩、透明背景、手势、内存与后台恢复。
- [ ] 430×932 / 375×812：名称两行、残片/稀有度不碰撞、长名称不省略关键词。
- [ ] 已获得：GLB 与海报一致，旋转一周不裁切、不穿“地”、无黑屏。
- [ ] 未获得：无真实名称/编号/轮廓，Network 中无该 id 的 GLB 或详情海报请求。
- [ ] 弱网/断网：海报或旧图可用；GLB 失败不白屏、不阻塞兑换按钮。
- [ ] 兑换、通用换专属3:1、云合并、学科奖励和精选槽位回归；本批未改其逻辑。
- [ ] 连续快速切换藏品：不会显示上一件模型，不会重复创建 WebGL 上下文。

记录每项设备、系统/基础库、GLB 首帧、fps、峰值内存和失败率后，再决定是否需要 LOD/Draco/Meshopt。**当前没有引入这些压缩器，因为尚未验证目标平台解码支持。**

## 7. 图片与 UI 注意

- 列表用256²源图，在约44–52px的格子中显示；不要把768²详情图直接塞进五列。
- 详情海报768²；实际舞台可按宽度显示，不能在列表复用。
- 已获得格显示稀有度，未获得格显示 `fragment/cost`；375宽不再同时显示“稀有 · 已入册”。
- 名称最多两行，详情显示全名与现有 intro；技术面数统计卡只用于设计验收，不必出现在儿童正式界面。
- 荣誉档案馆复用现有 achievement 资产，不计入100件，也不使用 `his-*` id。

## 8. 可复现源

`source/model-factory.mjs` 含8件新建模型；`his-005/009` 从既有 v1.1 GLB 读入。`production-browser.js` 负责归一化、512纹理上限、统一相机、WebP和GLB导出；`validate-and-export.mjs` 只读 `src/data/collectibles.js` 并生成映射/批次计划。

本次工具：Three.js 0.160.0、Puppeteer Core 23.11.1、Chrome 157；工具安装在 `/tmp/ste3d`，未写入项目 `package.json`。生成脚本中的 `/tmp/ste3d` 与旧包绝对路径是本次生产环境路径，换机器重建前需调整。`render-bundle.js` 已包含 Three.js，可离线打开 `source/render.html` 作为生成入口。**这些是生产源，不是 App 运行时代码，不应被打进小程序主包。**
