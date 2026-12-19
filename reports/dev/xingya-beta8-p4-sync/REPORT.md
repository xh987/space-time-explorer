# beta.8 Phase 4 同步：4 件更新商品图与静态头像

- 分支：`feat/xingya-beta8`（追加提交；未 push、未合并 `main`、未打包）
- 输入包：`/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/xingya-headwear-batch1/xingya-headwear-batch1-phase2-height.tar.gz`
- 包校验：31,416,991 B，sha256 `759233785a59e0e9d8050a25c8fc6d332e6d071041abd63dfd421aef316ce400`（与 Phase 4 同一包）
- 同步范围：仅 `hat-paper-boat` / `hat-magnifier` / `hat-rain-cloud` / `hat-moon-cradle` 四件，共 **16 个文件**：
  - `src/static/xingya-thumbs/<id>.webp`（源：`product/<id>-176.webp`，176×176）
  - `src/static/xingya-headwear/avatars/<id>-{36,48,64}.png`（源：`avatars/<id>-{36,48,64}.png`）
- 其余 4 件头饰（沙漏 / 火箭 / 灯塔 / 潜水盔）的商品图与头像字节未动；此前替换的 8 个 GLB 未动。

## 一、同步后 SHA256

| 文件 | 同步后 SHA256 |
| --- | --- |
| xingya-thumbs/hat-paper-boat.webp | `39e1b8c7f4870fcc0357a148c4877086f2b5a6bc4474fd3a7ced48c25f01b3bd` |
| xingya-thumbs/hat-magnifier.webp | `ebadd60c1c09ae7b5d32581382becd5224a7d0db89c8e75d53b4810d5afe5f4d` |
| xingya-thumbs/hat-rain-cloud.webp | `cdee42dd19f6429ec0aa8f3ff7301fba3e58314796148671ca32be98ee3eceeb` |
| xingya-thumbs/hat-moon-cradle.webp | `2d3ed7d192d7b5fe6f93d01d2e213ff6a8ecd3ddc3863e7fef5afd4028591138` |
| avatars/hat-paper-boat-{36,48,64}.png | `d1ebd89f2f87b8e13f915b89a7a6037303ca1b5a48fba1e0d07b763398087cdc` / `526a9ba98c05ed9fc7500caadab726d80660a8f5c5da1bf7c0a8eaf886404e7f` / `0b0205bb4dc71c2f1927b3601a7ac420b7eabf2f874e9fb7217e076de7c5f194` |
| avatars/hat-magnifier-{36,48,64}.png | `f883cad1f86ac1a81b61da0d1626f7e7d053cd28566c9644095a3e2d6cbc403c` / `d1dd13e0e38eb915959e5ae2599dffb656650fc79523d3d8f02b8694fc8ec3e4` / `72ae72da9b43fab56f20c93622e7e642042b2fad498c699394e6acd21c7457bf` |
| avatars/hat-rain-cloud-{36,48,64}.png | `291b22cd3ea93f5310f02048ad7fd9cb2ac95fa49b8432a8f9b35cf31e1de5fb` / `4b8f71bea8a70f4fba474560fa1ab52d70e39268502faba25f735936a4c2133d` / `463686fd1e919fa3da0e5dde398ca274ce65a41910efef3d9ee3ed8141fef6bd` |
| avatars/hat-moon-cradle-{36,48,64}.png | `c8e9b95053ecf72c7b9781f15d0ad3f5b95b851d36931550012b3031260c2fc6` / `12af513ebacdc98c4bdab0f03c63ff7a035c7528b932824c2f183beb5315229d` / `5776cc3db25904053c22a30362f5fe26e8234fa40975f2eea71c519c21b11bbb` |

> 完整哈希见包内 `FILE-LIST.tsv` 与构建产物核对结果；`build:h5` 产物中对应 4 个商品图与 48px 头像 SHA256 已核对与源文件一致。

## 二、@2x 说明

- 核实同一 tar 包（sha `75923378…e400`）实际文件列表：`avatars/` 仅包含每件 `<id>-36.png`、`<id>-48.png`、`<id>-64.png` 与 `<id>-176.png` 参考图，**不包含任何 `@2x` 文件**。
- 仓库现有 headwear-batch1 头像目录及 `headwear-batch1.js` / `XingyaThumb.vue` 也只消费单套 36/48/64 PNG，无 `@2x` 路径约定。
- 因此本次只同步包内实际存在的 36/48/64 三档（1x），未自行放大/伪造 @2x；如设计后续提供 @2x 包再按新包接入。
- 包内 `<id>-176.png` 参考头像未在本次指定范围内，且代码未引用，保持原文件未动。

## 三、验证结果

| 校验 | 结果 |
| --- | --- |
| `npm run test:xingya` | **74 / 74 pass** |
| `npm run build:h5` | 成功；产物中 4 件新商品图、36/48/64 头像 SHA256 与源文件一致；构建改动的 `src/static/quiz/manifest.json` 已还原 |
| 浏览器抽查（生产 H5，430×932，Chromium SwiftShader） | **11 / 11 pass**，consoleErrors=0，failedResponses=0 |

浏览器抽查明细（[browser-results.json](file:///workspace/space-time-explorer-rbcsle3h/reports/dev/xingya-beta8-p4-sync/browser-results.json)）：
- 4 件 176 商品图直接解码：均 `naturalWidth=176 / naturalHeight=176`、HTTP 200、无破图。
- 4 件 36/48/64 头像直接解码：尺寸分别 36/48/64、非空像素正常；48px 图透明边距 top=2 / bottom=2（bbox 到第 45 行）、left/right=2~4，不裁顶；36px top=1；64px top=2。
- 伙伴页货架 8 件头饰缩略图均指向 `/static/xingya-thumbs/<id>.webp`，全部加载成功（176×176），无破图。
- 金币商店 430 实测：4 件新商品图行加载成功（`src=./static/xingya-thumbs/<id>.webp`，176×176）；8 件头饰全部无破图，3 件成就 / 5 件金币状态正常；商店截图 [430-profile-shop-headwear.png](file:///workspace/space-time-explorer-rbcsle3h/reports/dev/xingya-beta8-p4-sync/screenshots/430-profile-shop-headwear.png)。

## 四、影响与回归点

- 商店/货架缩略图：4 件改用降高后的 176 透明商品图；其余 68 件商品图未动。
- 小程序静态回退：仅戴纸船/放大镜/雨云/月牙时 `XingyaThumb` 使用对应新 36/48/64 头像（48px 不裁顶）；多件叠穿回落静帧逻辑不变。
- H5 3D 渲染、旧存档、互斥与缓存逻辑均未改动。
