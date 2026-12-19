# 星芽 · 100 藏品穿戴化第二批（设计交接）

## 交付范围

- 初筛：100/100；首批 12、后续候选 24、暂缓 35、排除 29。
- 首批：头饰 2、独立发夹层 4、耳饰 2、面饰 1、背饰 1、手持 2。
- 每件：GLB、176×176 RGBA 透明 WebP、430/375 试穿 PNG、来源与改造说明、贴合参数、SHA256。
- 9 件头部相关商品另含 36/48/64 PNG 及 2× 图、327 hero 图。
- 模型为 v1-normalized-avatar-root 坐标，GLB 根节点已烘焙默认世界变换。

**这是设计候选包，不是正式商品接入。** 未修改 `src/utils/partnerItems.js`、`partnerCatalog.js`、价格、成就、解锁或商城配置，也未执行 push。

## 先看

- `candidates/SCREENING.md`：筛选统计和首批清单。
- `candidates/screening.csv`：100 件逐件改造方式、识别点、风险/排除原因。
- `qa/products-contact-final.jpg`：12 件透明商品图排版预览。
- `qa/tryon-contact-final.jpg`：12 件试穿总览。
- `qa/avatars-final.jpg`：36/48/64 头像总览。
- `items.json`：开发条目、来源、建议价、槽位规则、资源路径和实测边界。
- `fit-parameters.json`：世界变换、socket 参考与局部偏移。
- `qa/acceptance.json`：逐件验收数据与未覆盖范围。
- `qa/intersection-probes.json`：分层顶点射线抽样；不是连续三角面碰撞结论。

## 槽位与贴合

- `headwear`：沿用 hat socket 参考 `[0,4,0.02]`；本批鸟巢、狐狸隐藏原星芽嫩芽。
- `hairClip`：**建议新增独立层**，不要占用 `hair`/`hairstyle`，否则会替换整套前后发。可与头饰、耳饰共存；全包头盔/帽兜按现有互斥隐藏。
- `ear`：一对资产占一个耳饰槽。v1 帽兜遮住人耳，因此耳钩落在帽兜外侧；换发型后必须复核。
- `mask`：蝶翼在右颊外侧，不遮眼、不遮嘴。按现有 R1 卸眼镜；不清空胡子或嘴部。
- `back`：沿用背部根坐标；不同上衣、披风需调 `outfitZ` 和层序。
- `tool`：沿用 v1 右手 +X 视觉世界坐标，不套用 v2 `handR` 局部骨骼变换。默认手在口袋里，本批是掌侧握柄/腕带式可见携带，不是手指骨骼握持。

GLB 已带 `rootPosition/rootRotation/rootScale`。直接按世界根加载时不要再叠加一次；若挂到 identity socket，则使用 `local = rootPosition - socketWorldPosition`，二选一。

## 验收口径

- 12 个 GLB 均通过结构解析，最大 **685,584 B**，全部低于 1 MiB。
- 12 张商品图均为 176×176、RGBA、真透明；12 张 430 和 12 张 375 均为实际尺寸。
- 头像共 54 个文件：9 个槽位 × 3 个尺寸 × 普通/2×。
- 头饰、发夹、耳饰、面饰的旧 quiz 世界坐标安全区与 hero327 最高点检查通过；背饰、手持的头顶安全区标为不适用，不记作通过。
- 已查看默认黄帽/黄衣的正面、45°、侧面；背包和手持另有背视图。
- **未做**：骨骼动画、手指动作、多发型/帽子/眼镜/披风组合、其他上衣、移动端运行时与完整连续碰撞。帽口、夹座、贴背软垫的隐藏接触不能由射线计数单独判定为穿模。
- 当前仓库的 `PartnerAvatar.vue` 是 512×768 的 2D 分层组件；本包 3D 图来自 v1 GLB 验收台，不是该 Vue 组件的实际运行时截图。头像采用统一 v1 头肩相机，接入前需按最终 3D 头像裁剪窗口复核。

## 复建

```bash
cd design/xingya-collectible-wearables-b2
npm ci
npm run build
npm run serve
# 另开终端；Chromium 路径按机器调整
npm run render
npm run export-items
python3 tools/postprocess.py
node tools/probe-avatar.mjs  # 可选：角色表面测量
python3 tools/finalize.py
```

浏览器渲染默认使用 `/opt/google/chrome/chrome`，可用环境或脚本中的 executablePath 改为本机 Chrome/Chromium。`source/collectibles/` 只含本批 12 个原始 GLB；钱文重编码 PNG 在 `source/`。完整 100 件素材仍以原始 zip 为准。

素材包：`ste-collectibles-100-final-v1.zip`，10,416,225 B，SHA256 `b932d00b6f6f72e6b04b13e07f507372f1273b3d7822473d12b06e9d7e84d258`。
v1 base：SHA256 `c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51`，归一化高度 4.15，正面 +Z。

## 版本

- 分支：`design/xingya-collectible-wearables-b2`
- 本地 commit：`48eb982cd755c2e8f94eeae7fea2e76ce3c34052`
- 未 push；正式商品配置未修改。
