# beta.8 Phase 4 报告（剩余 4 顶降高头饰）

- 分支：`feat/xingya-beta8`（沿用，不另开分支；未 push、未合并 `main`、未打包、未改版本号）
- 接入包：`/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/xingya-headwear-batch1/xingya-headwear-batch1-phase2-height.tar.gz`
- 校验：31,416,991 B，sha256 `759233785a59e0e9d8050a25c8fc6d332e6d071041abd63dfd421aef316ce400`（与给定一致）
- 设计来源：`design/xingya-headwear-batch1`，打包 HEAD `5d6108b`（包内 `CHANGESET.json`）
- 变更范围：**只替换 4 个 GLB**（纸船 / 放大镜 / 雨云 / 月牙），其余文件未整包覆盖。

## 一、GLB 替换与 SHA256 核验

| ID | 替换前 SHA256（仓库） | 替换后 SHA256 | 是否替换 |
| --- | --- | --- | --- |
| hat-paper-boat | `d75a43c351059a32f5ddfb069ac99e7fea8e9c761efbae1b326c6736de14e362` | `cca24dffc7aa322bb932de1400daa40eff18d2de79d3d6f7562307f543f81edb` | 是 |
| hat-magnifier | `002609edb4814e19d32d78703a426117cce56a522bdfb4691b9546cb0bd02834` | `e25f2834d39945ccb00bd7fadf74a1c069d5077b57ad61b6b23a543ad6fc7268` | 是 |
| hat-rain-cloud | `aeb5c569a1a6797e12ef2754cc371c8d78452237aaf77d0ec46aeb3f80ba19d6` | `5f86adea6b5ffb8411b78f2efff4ec62f7cc43e26b9b5994e617bef7174394a7` | 是 |
| hat-moon-cradle | `d6d11f4ce2de93f85ad6ee33f726fc675d9f62081789ff9ec8704fd14b97d5ad` | `6dfa2a8d1271670dafff152016b698a45bd8d12eba6de6c27294ad024a481bfc` | 是 |
| hat-hourglass | `2f34d90407c9e02712743fadca4f92063ef53af1dfeeb0c3ce4043683a426728` | `2f34d90407c9e02712743fadca4f92063ef53af1dfeeb0c3ce4043683a426728` | 否（替换前后与包内三方一致） |
| hat-rocket | `2cb43539338cbcd89620b08864261df63e226ef6a2d003455b23afe9e0b65597` | `2cb43539338cbcd89620b08864261df63e226ef6a2d003455b23afe9e0b65597` | 否（三方一致） |
| hat-lighthouse | `78943e3ed9f9ad3d734e0cc15fe9b79aa632e9792969e0c0336bdb520cd1cd0e` | `78943e3ed9f9ad3d734e0cc15fe9b79aa632e9792969e0c0336bdb520cd1cd0e` | 否（三方一致） |
| helm-diver | `69b757e9ad4b9d5d06518b1fcbafcda8ff7b7b1ae3c9063ef3465eb1b1509974` | `69b757e9ad4b9d5d06518b1fcbafcda8ff7b7b1ae3c9063ef3465eb1b1509974` | 否（三方一致） |

- 替换流程：替换前先比对未替换 4 件 `包内 SHA256 == 仓库 SHA256`，仅 `cp` 上述 4 个 GLB；替换后再次核验，未替换 4 件字节未变。
- `git diff --stat` 中二进制变更仅上述 4 个 `.glb`；未改 `headwear-batch1.js`、placement、价格、成就、版本号。
- 说明：包内同时附带了 4 件更新后的 `product/*-176.webp` 与 `avatars/*-{36,48,64}.png`；按本轮「只替换这 4 个 GLB」要求未覆盖静态商品图/头像（其余 4 件静态图本来与包内一致）。如后续需要小程序静态回退图同步新高度，可单独补一次静态图替换。

## 二、正式链路顶点实测（parseAccessoryGlb + placement）

使用仓库正式 `catalog` / `wearables.parseAccessoryGlb`（含 placement，`[0,3.1,0]/0.955`，火箭 `[0,2.98,0]/0.955`，潜水盔 `[0,3.1,0]/0.99`），对 8 件 GLB 全顶点遍历：

| ID | 正式 maxY | 设计实测 maxY | minY | 网格顶点数 | 48px 矩形外顶点 | 48px 圆外顶点 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| hat-paper-boat | **4.4978** | 4.4978 | 3.7432 | 945 | **0** | **0** |
| hat-magnifier | **4.5398** | 4.5398 | 3.5605 | 1,704 | **0** | **0** |
| hat-rain-cloud | **4.5126** | 4.5126 | 3.7599 | 12,762 | **0** | **0** |
| hat-moon-cradle | **4.4950** | 4.4950 | 3.5832 | 2,601 | **0** | **0** |
| hat-hourglass | 4.5038 | — | 3.9834 | 3,520 | 0 | 0 |
| hat-rocket | 4.5412 | — | 3.8888 | 2,551 | 0 | 0 |
| hat-lighthouse | 4.5468 | — | 3.9595 | 4,543 | 0 | 0 |
| helm-diver | 4.5591 | — | 1.8823 | 27,665 | 0 | 0 |

安全区口径（与包内 `safety` 一致）：48px 矩形顶 4.6005 / 底 1.203 / 半宽 1.854；48px 圆中心 Y=2.90175、半径 1.69875。4 件新模型正式链路实测与设计数值逐项一致（误差 <0.0005），均在 48px 安全区内，**矩形/圆形越界顶点 0**。

## 三、浏览器正式渲染链路复测（生产 H5）

环境：`npm run build:h5` 生产产物 + Playwright Chromium（SwiftShader），430×932 与 375×812 各一整轮；**55 / 55 pass**，`consoleErrors=0`，`failedResponses=0`。

### 1. 答题页 64px 圆形头像：192 母版与 48px 矩形 / 圆形顶部

口径：192 快照由正式 `look-snapshot`（quiz 取景、输出 192×192）生成；`top` 为首个 max alpha >16 的行号（0 基），`row0α` 为首行最大 alpha；`edgeT/L/R` 为 48px 图顶/左/右边界 alpha>32 像素数。

| 头饰 | 430 192top | 430 48矩形 top/row0α/edgeT | 430 48圆形 top/row0α/edgeT | 375 192top | 375 48矩形 top/row0α/edgeT | 375 48圆形 top/row0α/edgeT |
| --- | ---: | --- | --- | ---: | --- | --- |
| **hat-paper-boat** | **8** | 2 / 0 / 0 | 2 / 0 / 0 | **8** | 2 / 0 / 0 | 2 / 0 / 0 |
| **hat-magnifier** | **11** | 3 / 0 / 0 | 3 / 0 / 0 | **10** | 3 / 0 / 0 | 3 / 0 / 0 |
| **hat-rain-cloud** | **7** | 2 / 0 / 0 | 2 / 0 / 0 | **7** | 2 / 0 / 0 | 2 / 0 / 0 |
| **hat-moon-cradle** | **5** | 1 / 0 / 0 | 1 / 0 / 0 | **5** | 1 / 0 / 0 | 1 / 0 / 0 |
| hat-hourglass | 6 | 1 / 0 / 0 | 1 / 0 / 0 | 5 | 1 / 0 / 0 | 1 / 0 / 0 |
| hat-rocket | 5 | 1 / 0 / 0 | 1 / 0 / 0 | 6 | 1 / 0 / 0 | 1 / 0 / 0 |
| hat-lighthouse | 2 | 0 / 45 / 1 | 0 / 34 / 1 | 2 | 1 / 6 / 0 | 1 / 5 / 0 |
| helm-diver | 3 | 1 / 8 / 0 | 1 / 8 / 0 | 3 | 1 / 6 / 0 | 1 / 6 / 0 |

- **4 件新降高头饰在 430 / 375 两档、192 母版、48px 矩形与 48px 圆形均不裁顶**：192 顶部留白 5–11 px，48px 首行 1–3 px、首行 alpha 全 0、顶/左/右边界像素 0。
- 既有 4 件保持 Phase 2 同口径验收：沙漏 / 火箭 48px 首行 alpha 0；潜水盔 192 留白 3px、48px 首行 alpha 6–8；灯塔 192 留白 2px、48px 首行出现 1 个轻抗锯齿边缘像素（最大 alpha 45/255）。灯塔 GLB 本轮未改（SHA256 不变），48px 仍按既有「首行非实心裁切（<128）」口径通过；顶点安全区越界为 0，未发现本轮回归。
- 所有 8 顶帽子切换后 `companion-mascot` 的 `data:image` 快照签名均变化并重绘（换帽缓存失效）；答题页头像 430 / 375 均保持 64×64 圆形，无横向溢出。

### 2. hero327 顶部留白（伙伴页 3D 舞台画布）

430 视口舞台画布为 327×327；375 视口布局容器在部分头饰为 300×300（潜水盔/火箭为 327×327）。

| 头饰 | 430 hero327 顶部非透明行 / 画布 | 375 舞台顶部非透明行 / 画布 |
| --- | --- | --- |
| hat-paper-boat | **19 / 327×327** | 25 / 300×300 |
| hat-magnifier | **24 / 327×327** | 18 / 300×300 |
| hat-rain-cloud | **16 / 327×327** | 16 / 300×300 |
| hat-moon-cradle | **16 / 327×327** | 23 / 300×300 |
| hat-hourglass | 17 / 327×327 | 25 / 300×300 |
| hat-rocket | 17 / 327×327 | 13 / 327×327 |
| hat-lighthouse | 12 / 327×327 | 18 / 300×300 |
| helm-diver | 13 / 327×327 | 13 / 327×327 |

4 件新头饰 hero327 顶部留白 16–24 px；8 件全部 ≥12 px，均不裁顶。

说明：渲染为实时循环，角色待机动画相位会使像素行号有约 ±1–2px 波动；上述为最终一轮实测值，顶点几何安全余量固定且与设计值一致（见表二）。

### 3. 8 件头饰穿脱 / 嫩芽 / 潜水盔互斥回归（430 与 375 各自通过）

- 伙伴页货架 72 件、8 件头饰全部在架且无破图；3 件成就头饰未达成时标「成就解锁」，5 件金币款正常。
- 逐件点击佩戴 8 顶头饰：GLB 均加载成功并处于可见状态，摆放复核：纸船/放大镜/沙漏/雨云/灯塔/月牙 `[0,3.1,0] scale 0.955`、火箭 `[0,2.98,0] scale 0.955`、潜水盔 `[0,3.1,0] scale 0.99`；佩戴时嫩芽节点与调试标记均为隐藏。
- 普通帽（纸船）保留 `glasses` / `ear` / `iris`；潜水盔真删 `layers.glasses/mask/ear`，保留 `hair`、`iris` 与全部 `owned`，头发节点与视觉标记 `hairVisible=false`，嫩芽隐藏。
- 从潜水盔换普通帽：被清空的眼镜/耳饰不自动恢复；头发可见性恢复、嫩芽仍隐藏。
- 卸帽：头饰对象移除、嫩芽与头发恢复可见、被清空的眼镜/耳饰仍不自动恢复；页面无横向溢出。
- 430 金币商店回归：72 件商品；8 件头饰商品图全部加载无破图，3 件成就 / 5 件金币状态正常。

## 四、测试与构建

| 校验 | 命令 / 内容 | 结果 |
| --- | --- | --- |
| 单测 | `npm run test:xingya` | **74 / 74 pass**（新增 Phase 4 用例：4 个新 GLB SHA256、未替换 4 个 SHA256 不变、4 件正式 maxY 4.4978/4.5398/4.5126/4.4950、8 件全部 ≤4.6005 且 48px 矩形/圆形越界顶点 0） |
| H5 构建 | `npm run build:h5` | 成功；`dist/build/h5/static/xingya-headwear/` 中 4 个新 GLB SHA256 与源文件一致 |
| 浏览器断言 | Playwright 430×932 / 375×812，生产 H5 | **55 / 55 pass**，consoleErrors=0，failedResponses=0 |

- 未改版本号；未 push；未合并 `main`；未打包。
- `build:h5` 对 `src/static/quiz/manifest.json` 的构建副作用已还原，工作区仅保留 4 个 GLB、Phase 4 单测与报告目录。

## 五、截图与产物

- 报告目录：`reports/dev/xingya-beta8-p4/`
- 断言与逐件数据：[browser-results.json](file:///workspace/space-time-explorer-rbcsle3h/reports/dev/xingya-beta8-p4/browser-results.json)
- 截图目录 `screenshots/` 共 83 张，关键文件：
  - 430 伙伴页：`430-companion-hat-paper-boat.png`、`430-companion-hat-magnifier.png`、`430-companion-hat-rain-cloud.png`、`430-companion-hat-moon-cradle.png`、`430-companion-helm-diver.png`、`430-companion-headwear-removed.png`，8 顶全套 `430-companion-<id>.png`
  - 375 伙伴页：`375-companion-hat-paper-boat.png`、`375-companion-hat-magnifier.png`、`375-companion-hat-rain-cloud.png`、`375-companion-hat-moon-cradle.png`、`375-companion-helm-diver.png`、`375-companion-headwear-removed.png`，8 顶全套 `375-companion-<id>.png`
  - 430 / 375 答题页：`430-quiz-<id>.png`、`375-quiz-<id>.png`（8 顶全套）
  - 192 母版 / 48px 矩形 / 48px 圆形：`<width>-quiz-snapshot-192-<id>.png`、`<width>-avatar48-sq-<id>.png`、`<width>-avatar48-circle-<id>.png`（4 件新头饰，430/375）
  - hero327 舞台：`430-hero327-<id>.png`（纸船/放大镜/雨云/月牙/火箭/沙漏/灯塔/潜水盔）、`375-hero327-<id>.png`（同 4 件新头饰）
  - 金币商店：`430-profile-shop-headwear.png`

## 六、给测试的回归点 / 已知项

1. **只替换 4 GLB**：`hat-hourglass` / `hat-rocket` / `hat-lighthouse` / `helm-diver` SHA256 与替换前一致；其余 4 件与包内 `CHANGESET.json` 一致。
2. **4 件新头饰顶部安全**：192 留白 5–11px、48px 矩形/圆形首行 alpha 0、顶部/左右边界 0 非透明像素、48px 安全区顶点越界 0；430 hero327 留白 16–24px。
3. **既有 4 件**：沙漏/火箭/潜水盔按原验收口径无回归；灯塔 48px 首行存在 1–2 个轻微抗锯齿边缘像素（alpha ≤85，未实心裁切，顶点越界 0），模型与 Phase 2 字节相同，未在本轮修改。
4. **静态图未同步**：包内随附的 4 件更新商品图与 36/48/64 头像未替换，小程序静态回退仍使用既有图；H5 商品图/答题页头像走正式 3D 链路已用新 GLB 验证。
5. **穿脱 / 互斥 / 缓存**：普通帽保留眼镜/耳饰/虹膜；潜水盔清 glasses/mask/ear、不动 owned/hair/iris，卸盔不恢复被清件；装帽隐藏嫩芽、卸帽恢复；换帽快照失效；答题页 64px 圆形不变。
