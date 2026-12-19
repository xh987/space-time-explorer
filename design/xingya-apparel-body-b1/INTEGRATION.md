# 星芽身体与服饰 B1 · 接入说明（设计交付，不是正式配置）

本批 18 个新设计：上衣 6、裤 4、鞋 4、背饰 2、手持 2。价格均为设计建议，未写入正式商品、价格、持有、任务或支付配置；未 push。

## 1. 先读什么

- `items.json`：18 项的 ID、槽位、建议价、商品图、GLB/UV、包围盒、面数、字节数、锚点和互斥。
- `combinations.json`：短裤/长裤 × 低帮/包覆鞋帮的颜色分支与同槽规则。
- `parameters/fit-parameters.csv`：逐件根变换、内部锚点、包围盒和面数。
- `products/<id>-176.png`：176×176 透明 RGBA 商品图。
- `thumbnails/<id>.webp`：176×176 米色底货架缩略图。
- `tryon/full/`：每件 430、375 全身试穿；裤鞋另有 `tryon/lower/` 特写。
- `qa/views/`：12 个 GLB 的正/侧/背视角；`qa/combinations/`：重点裤鞋组合。
- `coat/cards/`：6 套配色卡；`coat/overlays/`：2048×2048 RGBA 衣身图案。
- `qa/validation-report.json`：尺寸、alpha、GLB 预算和 identity root 校验。

## 2. 上衣：只走现有 coat role=1

6 件上衣均为 `renderMethod=coat-uv`、`role=1`、`independentMesh=false`、`model=null`。本批**没有**独立上衣 GLB，也没有做独立上衣样张。

接入顺序必须是：

1. 从原始 diffuse 建副本；
2. 按当前上衣执行现有 `recolorXingyaImageData` / `applyTopColor`；
3. 叠加本件 coat pattern，仅写 mask=1；
4. 最后执行裤鞋下半身染色；
5. 更新基础材质（兼容材质数组）的 `map.needsUpdate=true`。

`source/lower-layers.js` 是设计参考实现。不要把它当作已经接入正式 `model-character.js` 的证明。

如果以后试独立上衣，先只做 2 件样张，并单独评审：mask role 1 的保留区、内搭/外套叠穿、衣摆与裤腰遮挡、抬手形变，以及长裙/长大衣和下装的冲突；未通过前不要扩展批量。

## 3. 裤鞋：pants=2 / boots=3

继续使用 `uv/xingya-lower-mask.png`（由原始 mask 与补充三角生成；原始文件也在 `uv/`，未被覆盖）。以实际参考渲染器的 ImageBitmap/Canvas 约定为准：diffuse、mask、overlay 使用同一 UV 行方向，不能只翻转其中一张。接入其他 GLTFLoader/纹理上传链路时必须先做方向回归。

颜色规则：

| 下装 | 鞋 | pants=2 | boots=3 |
|---|---|---|---|
| 短裤 | 低帮 | 肤色 `#f0c3a7` | 袜子/鞋口色，默认 `#f3ecd9`；按鞋款字段 |
| 短裤 | 高帮/短靴 | 肤色 | 当前鞋靴色 |
| 长裤 | 低帮 | 当前裤色 | **延续当前裤色** |
| 长裤 | 高帮/短靴 | 当前裤色 | 当前鞋靴色 |

本批 4 条长裤均按长裤处理；`b7-shoe-high-canvas`、`b7-shoe-trail` 的 `coversBootShaft=true`。立体裤/鞋 GLB 与 UV 染色同时存在：UV 负责包住原 v1 裤靴，新几何负责侧条、口袋、鞋型和鞋底。

已覆盖的重点渲染组合：

- `b7-bottom-star-shorts + shoe-sneaker`
- `bot-pants + shoe-sneaker`
- `b7-bottom-wide-denim + shoe-sneaker`
- `b7-bottom-side-track + b7-shoe-high-canvas`
- `b7-bottom-star-shorts + b7-shoe-trail`

这不是所有旧上衣 × 所有裤鞋的穷举验收。正式接入后仍需回归旧裤、旧鞋、所有 coat 配色和美颜/虹膜区域。

## 4. 背饰与手持：沿用现有槽位

- `back`：同时只挂一件。新 `b7-back-orbit-pack` / `b7-back-cloud-cape` 与历史主题背饰等所有现有背饰互斥；替换时卸载旧场景。
- `tool`：同时只挂一件。新 `b7-tool-star-chart` / `b7-tool-field-lens` 与历史主题手持、`b6-tool-pencil` 等所有现有手持互斥。
- `back` 与 `tool` 是不同槽位，可同时存在；它们与 `top/bottom/shoes` 也可共存。
- `top/bottom/shoes` 各自同槽替换，互不清除。

GLB 根节点为 identity，几何已经在 normalized v1 root 坐标中。`items.json` 的 `internalAnchor` 是对 GLB 内部命名组的说明，**不要再把该位移加到根节点一次**。手持是固定右手姿势的静态贴合，不是手指骨骼抓握；没有挥手/行走动画验证。

## 5. 缓存与版本

`avatar-cache-key.mjs` 的规范字段包含 `top/bottom/shoes/back/tool`。本参考实现默认 `renderVersion=r3-apparel-body-b1`。接入正式渲染时必须同步提升缓存版本并让商品 ID 进入 hash，否则旧 PNG/WebP 可能命中旧形象。`avatar-cache-key.test.mjs` 验证五个可见槽位与版本号变化都会影响 key。

## 6. 预算与复现

12 个商品 GLB 均无外部贴图、无动画、无骨骼，单件 ≤1 MiB、≤8,000 三角面；实际数值见 `items.json` 和 `qa/validation-report.json`。`uv/xingya-base-reference.glb` 仅为 1.4MB 的只读对齐基准，**不是商品 GLB，也不是 base 替换件**。

从包根目录重建 UV 与清单：

```bash
python3 -m venv .venv-design
.venv-design/bin/pip install pillow numpy
.venv-design/bin/python source/build-coat-patterns.py
.venv-design/bin/python source/build-lower-mask.py
.venv-design/bin/python source/build-manifest.py
npm ci --prefix source        # 必须带 --prefix，避免误用仓库根目录的主项目锁文件；不要提交 node_modules
node source/build-body-models.mjs
node --test source/lower-layers.test.mjs avatar-cache-key.test.mjs
```

商品图来自真实 v1 试穿渲染，不是把旧 PNG 直接贴到模型上。浏览器截图脚本属于临时验收环境，未作为可脱离仓库运行的生产工具交付；`source/finish-images.py` 负责在截图生成后裁切 176 图、米色底和总览。

## 7. 尚未验收 / 接入方必做

- 未注册到正式 catalog、商店、背包、任务或存档。
- 未做 Android/真机、不同 DPR、网络加载和内存测试。
- 未做行走、抬手、坐下等动画贴合；未穷举旧件交叉搭配。
- 未验证所有历史 coat 的 UV 岛与补充 mask 的相互影响。
- 正式接入需由开发复核锚点、材质数组、纹理方向、缓存版本和同槽卸载，并重新出 430/375 真机验收图。
