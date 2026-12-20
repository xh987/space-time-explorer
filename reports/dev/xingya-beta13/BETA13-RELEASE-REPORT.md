# beta.13 发布记录：A 方案伙伴衣橱分类抽屉 + 金币商店共用视图 + 两个 P3

- 分支：`feat/xingya-beta9`
- 功能提交：`56c5c27` feat(wardrobe): A方案分类衣橱抽屉与商店共用视图 + P3 修复
- 版本提交：`7e9092f` chore(release): 版本 2.1.5-beta.13 / 2026（打包基线 `7e9092fa0acf2f1d4b817dd3d2a6cbc448ad5c9a`）
- 设计包：`/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/xingya-wardrobe-drawer/wardrobe-drawer-A-v1.zip`
  （2,071,239 B，212 文件，sha256 `06d73c6d3a1bdeaf0ab39bcb758c0f7a700821b97ac91f3d8fc4fb3607c0cb9f`；解包核对一致）
- 本批次未 push、未打包 APK；`contentVersion` 保持 `2026121503`。

## 1. 实现内容

### 新增文件
- `src/components/PartnerWardrobe.vue`：伙伴页试穿与商店伙伴单品共用的衣橱组件
- `src/utils/wardrobeCategories.js`：分组/分类/状态/计数/旧款/试穿汇总/冲突探测/分类偏好纯数据层
- `tests/xingya-beta13-wardrobe.test.js`：9 组单测（真实数据口径、状态互斥、旧款、试穿汇总、偏好、removeLayer、事务回归、接线、P3）
- `reports/dev/xingya-beta13/wardrobe-verify.mjs`：4 档浏览器验收脚本
- `reports/dev/xingya-beta13/wardrobe-results.json` + `wardrobe-shots/`（24 张截图，4 档 × 6 张）

### 改动文件
- `src/packageQuiz/companion/companion.vue`
  - 移除按槽横向 `scroll-view` 长条、旧 chip 列表与固定 `partner-trybar`
  - 嵌入 `<PartnerWardrobe mode="tryon">`，保留吸顶预览/放大预览/五学科套装面板
  - 试穿金额口径：仅未拥有的金币件计入可购件数与总价；审核/成就/待定/套装件仅预览
  - 新增 `onWardrobeWear` / `onWardrobeRemove`；整单购买只提交可购金币件，成功后仅清除已购件试穿态，保留仅预览件
  - 审核/锁定失败 toast 改为「含内容审核中或已锁定的件，无法购买」
- `src/pages/profile/profile.vue`
  - 金币商店「伙伴单品」分组改为摘要入口卡（分类数与件数取自真实数据），点击进入子视图
  - 子视图复用 `<PartnerWardrobe mode="shop">`，顶部提供「返回商品总览」；商品总览用 `v-show` 保留滚动位置
  - 购买/穿戴/取下分别走既有 `buyPartnerLayer` / `wearPartnerLayer` 与新增 `removePartnerLayer`；关闭商店、返回键、页面释放均复位子视图
- `src/utils/companion.js`：新增最小纯函数 `removeLayer(user, slot)`（只清指定槽，不动拥有权/金币，不自动戴回冲突件）
- `src/stores/user.js`：新增 `removePartnerLayer(slot)` action（走既有 `_companionTx` 事务与落盘）
- 版本四文件：`package.json`、`src/manifest.json`、`android/app/build.gradle`、`updates/version.json`

### A 方案规格要点
- 单开手风琴：默认收起；一次只开一类，展开态独占主滚动区，不再叠未展开列表；支持全部收起与「回到上次：<分类>」快捷入口
- 分类行：缩略图、当前穿戴（`当前 / 试穿 / 试穿中隐藏 / 未穿戴`）、已得/总数、未得分/已集齐、按优先级获取提示（可购 > 审核中 > 待发放 > 待定 > 套装解锁 > 成就 > 已全部拥有）
- 分类总览口径条：`上架 205 件 · 86 件金币 · 112 件成就/审核 · 2 件待定 · 5 件套装`（固定上架口径，不随账号拥有权变化）
- 搜索：展开后工具条入口，匹配名称/获取条件/槽位；空态「没找到这个名字」+「清空筛选」
- 筛选：全部 / 已得 / 未得；「我的旧款」不显示未得与价格
- 懒加载：只渲染展开分类；首屏 12 件，滚动到底自动追加 12 件（同时保留“加载更多”按钮兜底）；缩略图 `lazy-load`，失败按 `thumbImage → item.thumb → 槽位字` 回退并按 id 缓存
- 分类偏好：`localStorage['ste.partner.wardrobe.ui.v1']` 共享 `openCategory / lastCategory / filter`；首次无偏好默认收起；显式全部收起持久化为 `openCategory: null`，下次不自动展开；试穿页与商店子视图互通
- 状态覆盖：已拥有、未获得（金币）、金币不足（差额/禁用文案）、成就待定、内容审核中、审核通过待发放、套装解锁、成就解锁、暂未开放、当前穿戴、试穿中、试穿隐藏、我的旧款；未批准审核件即使脏档 `owned` 也不可穿戴/购买/计已拥有
- 详情/确认半屏：单品详情（状态与条件、仅全身提示、取下当前件）；穿戴/购买触发互斥时先弹确认层（复用 `applyFaceConflicts` 探测结果）；潜水盔试穿顶部提示与整单购买确认
- 数据：19 个登记槽位 258 条；默认上架 14 分类 205 件（金币 86 / 审核中 13 / 待定 2 / 套装 5 / 成就 99 = 成就+审核 112）；`cw4-clip-flag`、`mor-007` 继续隐藏；身体足部 B1 18 件金币商品全部保留

### P3 修复
1. 审核件被拒 toast 统一为「内容审核中，暂不可购买」；商店审核件动作标签为「审核中」并优先于成就判定，不再出现「成就待定」误称；已批准未发放显示「待发放」
2. 试穿无可购项时「购买 0」按钮禁用（`is-disabled` / `aria-disabled=true` / `data-disabled=true`），点击不触发事务/确认层；整单购买只提交 `accessState === 'coins' && !owned` 的件

## 2. 实际校验输出

### `npm run test:xingya`
```text
# tests 158
# pass 158
# fail 0
```
（新增 9 组 beta.13 测试全部通过；原有 149 项无回归）

### `npm run check-version`
```text
[check-version] OK
  versionName    2.1.5-beta.13
  versionCode    2026（单调发布序号）
  contentVersion 2026121503
  下一版 versionCode 至少 2027
```

### `npm run build:h5`（从干净 HEAD `7e9092f` 构建）
```text
[attach-pwa] ✓ sw.js 缓存名 v2.0.0 → v2.1.5-beta.13-9908293d，预缓存 101 个 assets
[attach-pwa] + version.json (9908293dcabc, sw v2.1.5-beta.13-9908293d, 25 册)
[attach-pwa] 完成，产物：/workspace/space-time-explorer-rbcsle3h/dist/build/h5
```
- 产物 `version.json`：`version=9908293dcabc`，`sw=v2.1.5-beta.13-9908293d`，含 `PartnerWardrobe` 独立 chunk；25 册题库齐全
- 构建会刷新 `src/static/quiz/manifest.json` 的 `generatedAt`，已恢复为入库值，不提交该生成时间改动

### 浏览器验收（`reports/dev/xingya-beta13/wardrobe-verify.mjs`）
真实输出：
```text
[wardrobe] 430x932-dpr2 PASS failures=0 console=0 pageErrors=0
[wardrobe] 430x932-dpr3 PASS failures=0 console=0 pageErrors=0
[wardrobe] 375x812-dpr2 PASS failures=0 console=0 pageErrors=0
[wardrobe] 375x812-dpr3 PASS failures=0 console=0 pageErrors=0
[wardrobe] summary PASS profiles=4 failed=0 console=0 pageErrors=0
```
每档覆盖并断言：
- 伙伴页收起态：14 分类、4 分组、0 商品卡、口径条 205/86/112/2/5、分类行当前穿戴/已得/未得/提示、无横向溢出
- 单开与懒加载：首屏 12 张、三列纵向网格、内部滚动容器、滚到底自动 12→24、继续加载到 46；筛选全部/已得/未得与空态清空
- 搜索“东方红”命中 1 件、无结果空态与清空、收起搜索
- 全部收起→`openCategory=null`、`lastCategory` 保留、“回到上次：发夹”重新展开、切换分类
- 试穿：潜水盔试穿不写存档/不扣币、顶部互斥提示、眼镜行“试穿中隐藏”、卡片“试穿隐藏 · 未改存档”
- 混合试穿（潜水盔 + 握具成就件）：`试穿 2 件 · 可购 1 件 · 720 金币`，锁定预览不计金额
- 仅锁定预览：`试穿 1 件 · 可购 0 件 · 0 金币`，购买按钮禁用，点击不提交事务/不弹确认层
- 整单购买潜水盔：确认层 → 扣 720、入库并穿上、自动取下眼镜且保留拥有权、清空已购试穿
- 商店子视图：共享上次“眼镜”分类、`余额 1280 金币`、返回商品总览、穿戴互斥确认（取消/确认）、购买面具互斥确认（取消/确认，扣 280、眼镜拥有权保留）
- 商店状态：审核件卡/详情/被拒 toast（内容审核中，暂不可购买）、成就待定、成就解锁、集满解锁、金币不足（还差 160 toast，不购买）
- 显式全部收起后跨页面回到伙伴页仍保持收起并显示“回到上次：头饰”，拥有数更新为 4/205
- 旧批次回归：五学科套装面板 5 张、吸顶预览/放大预览、卡片/收集入口、14 分类均在
- 无横向溢出（页面/组件/滚动容器），全程 console error 0、page error 0

截图：`reports/dev/xingya-beta13/wardrobe-shots/<档位>-01-collapsed.png` 等 6 张/档（共 24 张）；结果 JSON：`reports/dev/xingya-beta13/wardrobe-results.json`。

## 3. beta.13 H5 归档

- 实际路径：`/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-beta13/xingya-h5-beta13-7e9092f.tar.gz`
- 大小：44,780,133 B
- sha256：`bb70ca92f26cff4c59ca4aa586c4e6b9be4c9c379bb0fb0edc29b76d45d70777`
- 普通文件数：2206（tar 条目 2280，含目录；顶层 `h5/`）
- 打包 commit：`7e9092fa0acf2f1d4b817dd3d2a6cbc448ad5c9a`（`2.1.5-beta.13` 版本提交，干净 HEAD）

## 4. 给测试工程师的复现与回归点

- 启动：`npm run build:h5` 后 `node scripts/serve-site.cjs`（`SITE_ROOT=dist/build/h5`），访问 `#/packageQuiz/companion/companion` 与 `#/pages/profile/profile`（金币商店 → 伙伴单品）
- 自动化复跑：`node reports/dev/xingya-beta13/wardrobe-verify.mjs --site dist/build/h5 --port 8974`
- 重点回归：
  1. 伙伴页试穿/整单购买/单件购买/取下、潜水盔清件与“不自动戴回”、眼镜↔面具互斥
  2. 审核件 `cw2-clip-constitution` / `cw8-hat-general-plume` 等 13 件：不可购买、不可正式穿戴、不可金币绕过；`mor-007` 与其成品件不可见
  3. 成就待定 2 件（`b6-hat-perfect-orbit` 等）与 5 件套装背景锁定
  4. 身体足部 B1 18 件金币商品仍可购买穿戴
  5. 已拥有旧件/旧款（`face-glasses`/`face-mask` 等）在“我的旧款”条件组回显与取下
  6. 商店商品总览其他分组顺序与滚动位置、关闭/返回键
- 已知说明：旧批次浏览器脚本若依赖旧 `.partner-chip` / `.partner-slot` 选择器，已被本批新组件取代；行为回归由 `xingya-beta13-wardrobe.test.js` 与上述 4 档脚本覆盖。
