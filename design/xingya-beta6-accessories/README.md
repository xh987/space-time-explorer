# 星芽 beta.6 · 12 件 v1 配饰评审包

更新：2026-12-19
分支：`design/xingya-beta6-accessories`
范围：**仅 v1 固定站姿与现有根空间近似适配**；不引入 v2，不改 v2 存档、GLB、骨骼、socket 或接入逻辑。
状态：**设计评审资产，不是正式商品注册**。未改 `ALL_ITEMS`、价格表、成就、拥有权、商城、支付或 `XingyaThumb`。

## 先看总览

- [12 件总览：商品图、正面、45°、36/48/64px 头像](beta6-twelve-contact-sheet.png)
- [奖章 8 套上衣 z 适配记录](badge-outfit-checks.png)
- [第一批六件历史总览](beta6-six-contact-sheet.png)
- 交互选款页：`http://127.0.0.1:4173/design/xingya-beta6-accessories/select.html`
- 3D 试穿页：`http://127.0.0.1:4173/design/xingya-beta6-accessories/preview.html`

选款页可标记保留/改款/淘汰、写备注、刷新恢复、复制和下载 JSON。第一批六件标记不会因扩展到 12 件而清空。
试穿页支持六件首批与六件新增、头像/胸像/全身、正面/45°、8 套上衣、铅笔口袋/握持变体和 GLB 下载。WebGL 不可用时自动使用静态评审图，并禁用无效的机位/上衣/变体操作。

本地服务停止后，可运行：

```bash
./node_modules/.bin/uni --host 127.0.0.1 --port 4173
```

不需要先运行 quiz 资源构建，以免改写无关的 `src/static/quiz/manifest.json`。

## 1. 商品、价格与获取建议

价格和成就均为建议，需产品确认；不是当前正式售价或已存在的成就。

| # | 商品 | 槽位 / v1 适配点 | 建议价 | 建议获取 | 48px 与验收结论 |
|---:|---|---|---:|---|---|
| 1 | 灵感双星天线帽 | headwear / `hat` | 220 金币 | 商城常驻 | 红球、金星清楚；天线已加粗、右星外移。嫩芽层次和动态待复核 |
| 2 | 全对星环 | headwear / `hat` | 0 | 连续 3 次答题全对成就 | 大星和加粗弧清楚；不遮眼，动态层次待复核 |
| 3 | 闪电圆框镜 | glasses / `face` | 180 金币 | 商城常驻 | 圆框和闪电明确；造型未改，镜腿/多发型待复核 |
| 4 | 幸运星面颊贴 | mask / `face` | 120 金币 | 低价引流 / 商城 | 星点清楚、不遮瞳孔；造型未改，与眼镜/全脸面具互斥 |
| 5 | 全对勾星奖章 | badge / `chest` | 0 | 任一章节首次全对 | 头部圆裁不可见；胸像清楚，已出 8 套上衣 z 适配 |
| 6 | 满分铅笔 | tool / `handR`（v1 视觉根位） | 120 金币 | 商城 / 新手加购 | 头部圆裁不可见；默认衣襟口袋位，另存静态近似握持位 |
| 7 | 翻开答案书 | headwear / `hat` | 220 金币 | 商城常驻 / 答题主题包 | 奶白书页与青绿封面呈 V 形，和学士帽方板不同 |
| 8 | 星球通讯耳机 | headwear / `hat` | 240 金币 | 商城常驻 / 探索主题包 | 双侧耳罩、弧梁、土星和金星清楚；较宽，需复核其他发型 |
| 9 | 心动爱心镜 | glasses / `face` | 180 金币 | 商城常驻 / 活动推荐 | 珊瑚红双爱心剪影明确，镜片孔未遮死眼睛 |
| 10 | 全对一体护目镜 | glasses / `face` | 200 金币 | 商城；答题全对礼包推荐位 | 一体宽框和外上缘对勾可辨；透明镜片不投影 |
| 11 | 对勾腮红 | mask / `face` | 120 金币 | 低价引流 / 全对反馈活动 | 双侧腮红和折线对勾清楚；与眼镜/全脸面具互斥 |
| 12 | 彩虹好运面绘 | mask / `face` | 120 金币 | 低价引流 / 商城 | 双侧三道彩弧醒目；36px 会合并为色块，以 48px 为主 |

构成：头饰 4、眼镜 3、面饰 3、奖章 1、手持 1。头部相关款共 10 件，符合第二批优先补答题头像辨识度的方向。

## 2. v1 根空间参数

坐标约定：normalized avatar root，脚底 `y=0`，脸朝 `+Z`，角色左侧 `+X`，瞳孔约 `y=3.10`。
下表为默认 GLB 根节点的 `position / rotation XYZ / scale`。**GLB 命名根节点已包含等价矩阵，不要再叠加一次。**

| 商品 ID | position | rotation XYZ | scale | 三角面 | GLB bytes |
|---|---|---|---|---:|---:|
| `b6-hat-antenna` | `[0, 3.900, 0.020]` | `[0,0,0]` | `[1,1,1]` | 1,452 | 56,468 |
| `b6-hat-perfect-orbit` | `[0, 3.900, 0.000]` | `[0,0,0]` | `[1,1,1]` | 2,060 | 84,936 |
| `b6-glass-bolt` | `[0, 3.100, 0.780]` | `[0,0,0]` | `[1,1,1]` | 2,420 | 72,864 |
| `b6-mask-lucky-star` | `[0.455, 2.925, 0.735]` | `[0,0.430,-0.100]` | `[0.82,0.82,0.82]` | 1,272 | 53,388 |
| `b6-badge-perfect-star` | `[0.180, 2.240, 0.665]` | `[0,-0.060,0]` | `[0.92,0.92,0.92]` | 808 | 45,208 |
| `b6-tool-pencil` | `[0.320, 1.880, 0.675]` | `[0.040,0,-0.100]` | `[0.62,0.62,0.62]` | 276 | 26,656 |
| `b6-hat-open-book` | `[0, 4.040, 0.340]` | `[0,0,0]` | `[0.82,0.82,0.82]` | 324 | 40,056 |
| `b6-hat-planet-phone` | `[0, 3.880, 0.000]` | `[0,0,0]` | `[1,1,1]` | 3,868 | 120,500 |
| `b6-glass-heart` | `[0, 3.100, 0.790]` | `[0,0,0]` | `[0.92,0.92,0.92]` | 5,172 | 386,856 |
| `b6-glass-check-visor` | `[0, 3.080, 0.860]` | `[0,0,0]` | `[1,1,1]` | 1,486 | 48,892 |
| `b6-mask-check-blush` | `[0, 2.700, 0.755]` | `[0,0,0]` | `[0.92,0.92,0.92]` | 2,168 | 68,236 |
| `b6-mask-rainbow` | `[0, 2.700, 0.755]` | `[0,0,0]` | `[0.90,0.90,0.90]` | 3,056 | 87,000 |

完整机器可读数据见 [items.json](items.json)，包含包围盒、图片路径、SHA/字节校验入口、互斥说明、变体与逐衣参数。

### 奖章：按上衣替换 `rootPosition[2]`

`clean` 指当前基础外套。以下是 **v1 root-space z 初始适配值**，不是 v2 `chest` 局部坐标；只替换 z，x/y/rotation/scale 保持上表。

| top ID | z | 实截图 |
|---|---:|---|
| `clean` | 0.665 | [查看](spec/outfits/b6-badge-clean.png) |
| `history-robe` | 0.690 | [查看](spec/outfits/b6-badge-history-robe.png) |
| `geography-jacket` | 0.705 | [查看](spec/outfits/b6-badge-geography-jacket.png) |
| `morality-vest` | 0.650 | [查看](spec/outfits/b6-badge-morality-vest.png) |
| `biology-coat` | 0.680 | [查看](spec/outfits/b6-badge-biology-coat.png) |
| `chemistry-robe` | 0.700 | [查看](spec/outfits/b6-badge-chemistry-robe.png) |
| `top-robe` | 0.705 | [查看](spec/outfits/b6-badge-top-robe.png) |
| `top-jacket` | 0.710 | [查看](spec/outfits/b6-badge-top-jacket.png) |

八套均已实际渲染检查，未见被衣料吞没；这不等于所有体型、动作和真机角度均通过。

### 铅笔：两个静态候选位

| variant | model | position | rotation | scale | 状态 |
|---|---|---|---|---|---|
| `pocket` 默认 | `models/b6-tool-pencil.glb` | `[0.32,1.88,0.675]` | `[0.04,0,-0.10]` | `[0.62,0.62,0.62]` | 衣襟/口袋固定，补了口袋夹 |
| `grip` | `models/b6-tool-pencil-grip.glb` | `[0.66,1.53,0.610]` | `[0.08,0,-0.28]` | `[0.70,0.70,0.70]` | 无手指骨骼下的近似静态握点 |

现有 `itemAnchor('tool')` 为 `right-hand`，socket 表为 `handR`；但 v1 旧工具几何实际位于 `+X`，而 socket 的 `handR` 位于 `-X`。**不要自行镜像，也不要把上表当成 v2 localPosition。** 正式接入前需统一左右命名和一次性根变换规则。

## 3. 每件交付物

- 独立 GLB：`models/<id>.glb`
- 176×176 WebP 商品图：`thumbnails/<id>.webp`
- 正面、45°：`previews/<id>-front.png`、`previews/<id>-quarter.png`
- 36/48/64px 圆形头像：`avatar48/<id>-<size>.png`
- 对应 @2x：`avatar48/<id>-<size>@2x.png`
- 程序化建模与参数源：`accessories.js`
- GLB 重载详情：`spec/glb-validation.json`
- 渲染包围盒与三角面：`spec/capture-manifest.json`

12 个主 GLB 合计 **24,362 triangles / 1,091,060 bytes**；12 张 WebP 合计 **26,466 bytes**。铅笔 `grip` 备选另为 **276 triangles / 26,648 bytes**。无外部贴图或图片依赖，材质为程序化 `MeshStandardMaterial`。

预览 PNG 是评审/头像缓存参考图，不应未经流程直接打入正式商品包。

## 4. 已执行验证

- 13 个 GLB（12 主模型 + 1 铅笔变体）均通过 Three.js `GLTFLoader.parseAsync()` 重载；命名根节点、position、三角面和包围盒有效。
- **84 张头像 PNG**：12 件 × 3 尺寸 × 1x/2x，实际像素全部符合预期。
- **12 张 WebP**：ffprobe 逐张确认 176×176。
- 12 件正面、45°、48px 已人工看图；第一批只修改指定的天线、星环、奖章适配和铅笔，不重开其他造型。
- 选款页：12 张卡片、保留/备注、刷新恢复、JSON 下载通过。
- 完整 3D：12 件切换、每件 6 张配套图（共 72 次加载检查）、8 套上衣根坐标、两种铅笔位、GLB 字节一致下载通过，无 page error。
- 桌面 Chrome WebGL 不可用时，12 件静态兜底与禁用控件通过。
- v1 相关 9 个测试文件：**62/62 通过**。未计入两项已知 v2 旧断言失败。
- v1 源 GLB SHA-256 未变：`c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51`。

详见 `spec/validation.json`。

## 5. 正式接入前的独立阻塞项

### 答题页头像不是实时穿戴结果

首页/答题相关小头像主要使用 `XingyaThumb` 的预渲染 PNG。只把商品接入 `WearableRig`，衣橱和 3D 试穿会变化，**答题页 36–48px 头像仍可能不变**。

上线需二选一：

1. 推荐：按商品/搭配生成并更新头像缓存，定义组合叠加顺序和 cache key；或
2. H5 特定入口改实时头部渲染，并评估 WebGL 初始化、性能、机型和截图一致性。

徽章和手持在纯头部圆裁中天然不可见，应依靠商品卡、胸像/全身、获得弹窗和搭配界面展示，不能承担答题头像辨识度。

### 仍需正式化验收

- 多发型、帽兜层次、眨眼/嘴部/头部动画、真机角度与透明镜片表现。
- 面贴是固定站姿的曲面近似，不是贴肤形变；与眼镜/全脸面具的互斥规则需进入正式搭配逻辑。
- 奖章逐衣 z 表只覆盖当前 8 件上衣；新上衣需补采样。
- 铅笔没有手指骨骼和抓握动画；口袋位也不能随所有上衣通用。
- 本批没有注册价格、成就、拥有权、支付或正式商品 ID，不能把 `b6-*` 草稿 ID 当作已上架 ID。

## 6. 提交边界

- 本次提交只包含 `design/xingya-beta6-accessories/` 设计目录。
- 不包含 `src/static/quiz/manifest.json` 的既有独立修改。
- 不改 `src/v3`、正式目录/价格/成就/支付、v1 GLB、`xingya-mask.png`、v2 GLB/存档或 `design/xingya-base-v2`。
- 不 push、不打包、不 commit 到 `main/beta`。
