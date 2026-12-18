# beta.6（v1 默认）改动与回归记录

分支：`feat/xingya-v1-enhance`（从 `feat/xingya-beta5` / `942e3b7` 开出，**无 v2 依赖**）
范围：v1 表情接四档嘴型 + canonical 10 件修复。**未打包、未 push、未动 main/beta**，APK 由发布侧打 `2.1.5-beta.6 / 2019`。
证据目录：`reports/dev/xingya-v1-enhance/beta6/`（修复后截图 + 前后对比表 + 页面截图）。

## 1. 表情接入（只接 v1 四档嘴型）

| 文件 | 改动 |
| --- | --- |
| `src/v3/look-adapter.js` | 新增 `normalizeExpression()` 与别名表：`thinking→think`、`surprised→surprise`、`sad/low→think`、`neutral→calm`，未知/空 → `''`（跟随心情） |
| `src/v3/scene.js` | 新增 `this.expression`、`setFaceExpression / clearFaceExpression / getFaceExpression / applyExpression`；`update({mood})`、`reset()`、`setLook()` 末尾统一走 `applyExpression()`；不碰贴图管线 |
| `src/components/Xingya3DAvatar.vue` | 新增 `express` prop（`''` = 跟随心情），watch 后调用场景接口；初始 setup 也同步一次 |
| `src/packageQuiz/companion/companion.vue` | 3D 模式新增 4 个 chips（平静/思考/开心/惊讶，键名 `calm/think/happy/surprise`）传 `:express="face3dPick"`；2D 的 `faceOptions/facePick/PartnerFigure/CompanionStage` 未改 |

规则：**手动表情 > 心情映射**；清空手动表情立刻回到 `moodNumberToEnum`。
**不做贴图叠加层、不做五官贴片、不做眨眼**（用户定稿）；`sad` 没有对应嘴型，按方案落到嘴角下垂的 `think`。
换上衣只重建 diffuse 贴图，嘴型是独立 3D 网格；`setLook()` 末尾再补一次 `applyExpression()`，保证不会被任何重建流程清掉。

## 2. canonical 10 件（`src/v3/wearables.js` + `src/v3/scene.js`）

| 件 | 改法 |
| --- | --- |
| `history-cap` | `HEADWEAR_SEAT` 下压 `-0.02`；装帽隐藏 `sprout` |
| `geography-hat` | 下压 `-0.06`；装帽隐藏 `sprout` |
| `biology-leafhat` | 下压 `-0.06`；装帽隐藏 `sprout` |
| `morality-beret` | 下压 `-0.03`；装帽隐藏 `sprout` |
| `chemistry-beret` | 下压 `-0.03`；装帽隐藏 `sprout` |
| 4 个学科背包 | 组位置 `(0.18, 2.42, -0.64)` → `(0, 2.24, -0.69)`：x 归零、下移 0.18、外移 0.05；`morality-satchel` 侧挎设计不动 |
| `glass-star` | 星形外径 `0.18→0.162`、内径 `0.085→0.077`、镜片 `0.067→0.06`，整组下移 `-0.11`；上尖最高点 **3.2496 < 眉线 3.27** |

嫩芽显隐只在 5 顶学科帽集合内隐藏，换其它头饰（含三冠）与卸下都恢复；
`scene.syncSproutVisibility()` 在 `setLook()` 与 GLB 加载完成后都会执行，取景切换不影响。

帽座下调值是按帽型定的：学士帽帽顶只有 0.22 半高，压 0.06 会被帽兜吞掉半个帽体，所以只压 0.02；宽檐帽/观察帽 0.06；贝雷帽软帽型 0.03。

## 3. 回归（真实输出）

| 项 | 命令/方式 | 结果 |
| --- | --- | --- |
| 单测 | `npm run test:xingya` | **42/42 pass** |
| H5 构建 | `npm run build:h5` | 通过 |
| 小程序构建 | `npm run build:mp-weixin` | 通过；产物 grep 无 `three / GLTFLoader / xingya-base`；构建后已 `npm run quiz:assets` 并 `git checkout -- src/static/quiz/manifest.json` |
| 浏览器断言 | 430×932 / 375×812 伙伴页，Playwright + SwiftShader | **22/22 pass** |

浏览器断言覆盖：四档嘴型各自单独可见、手动表情优先（mood=surprise 仍 calm）、清空后回落、
换上衣（`top-robe` → `biology-coat`）嘴型保持 happy、5 帽装帽隐藏嫩芽 / 换冠与卸下恢复、
星镜上尖标高、430 与 375 的 3D 表情 chips 各 4 个、375 点击“惊讶”切到 surprise、
离页 `disposed 0→1 · active 1→0 · instances 0`、`console.error 0 / pageerror 0`。

截图索引：

- 四档嘴型：`beta6/mouth-calm|think|happy|surprise.png`、`beta6/mouth-happy-after-top-swap.png`
- 5 顶学科帽：`beta6/hat-<id>-front.png`、`beta6/hat-<id>-side.png`、`beta6/sprout-restored.png`
- 4 个学科背包：`beta6/pack-<id>-back.png`
- 星镜：`beta6/glass-star-front.png`、`beta6/glass-star-quarter.png`
- 10 件前后对比（同角度同尺寸，BEFORE 取 `canonical/screenshots/`）：`beta6/sheet-10items-before-after.png`
- 页面：`beta6/page-430-full.png`、`beta6/page-375-full.png`、`beta6/page-375-surprise.png`
- 参数定稿过程：`tune/star-scale-0_9-y-0_02.png`（星镜 0.9 缩放 + 下移对照；帽座与背包的 33 张单图调参原图未入库，结论已并入 `canonical/44件canonical清单.md` 第 7 节）

## 4. 给测试工程师的复现与回归点

复现路径：H5 打开 `#/packageQuiz/companion/companion`（形象开关 `figureStyle = layered`，即 3D 形象）。

1. 表情条点「平静 / 思考 / 开心 / 惊讶」，嘴型应逐档切换；再点一次取消 → 跟随心情条。
2. 把心情拉到 ≥80（或直接在 DevTools 调 `scene.update({mood:'surprise'})`），手动表情不应被覆盖。
3. 换上衣（学科套装切换）后嘴型保持；虹膜主题色不应丢。
4. 依次戴 5 顶学科帽：头顶嫩芽消失、帽体不被帽兜吞掉；换三冠或卸下 → 嫩芽恢复。
5. 依次背 4 个学科背包，430 背视包体为完整矩形、居中、上沿无缺口。
6. 戴星形眼镜：上尖不压眉，镜片仍压瞳孔。
7. 离开伙伴页：`window.__xingya3d` 应为 `disposed +1 / active 0 / instances 0`，控制台 0 error。

需要重点回归：伙伴页 3D/2D 两条形象路径（`figureStyle` 热更切换）、换装、取景三档、离页释放。

## 5. 边界

- 未改 `package.json` 版本、`versionCode`、`manifest`；APK 打包与 `2.1.5-beta.6 / 2019` 由发布侧处理。
- 未打包、未 push、未动 `main` / `beta*` 分支。
- `canonical` 清单里 10 件状态已从「必须修」改为「已修」，第 7 节记录落地值。
