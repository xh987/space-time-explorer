# 星芽 100 件成就待定饰品 · 成就解锁接入报告

分支：`feat/xingya-beta9`（基线 `f45de1a`；版本号未改 `2.1.5-beta.4 / 2018`；未 push、未打包 APK）

## 1. 成就包校验与范围

- 包：`/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/xingya-achievement-unlocks.zip`
  - 大小 55,452 B；sha256 `42915c4fa1268e1d746464cc5e3ff5d48044657aea5c7fda234a60cbb8ac5f3e`（校验一致）
- 范围：**23 个成就 / 100 件饰品**（82 件 cw + 18 件 ah1；身体足部 18 件不在此范围）
  - 奖励每组 4–5 件，合计 100；每件饰品恰好绑定 1 个成就，无重复、无遗漏。
  - 内容审核组 3 个成就共 14 件：`cw2-clip-constitution`、`cw4-clip-flag`、`cw7-clip-class-scroll`、`cw7-back-civil-code-scroll`、`cw4-clip-medal-rays`、`cw4-clip-founding-medal`、`cw5-clip-typeblock`、`cw5-back-scroll`、`cw7-clip-may-fourth`、`cw7-back-bamboo-roll`、`cw7-clip-bronze-ding`、`cw8-hat-general-plume`、`cw8-clip-armor`、`cw8-tool-bronze-jue`。
  - `mor-007`（`cw4-clip-flag`）只绑定独立审核成就 `ach-content-civic-law-review`，继续保持 `contentHold + shelfHidden`、价格 0，审核前不发放、不上架；其余 13 件按件批准、按件发放，未批准不发，货架仅以成就锁定展示（`内容审核中`），不可金币购买、不视为已拥有。
  - 神话档成就：`ach-challenge-stars-300`（`三百星远征`，挑战星 300，奖励 4 件）；与旧成就 `challenge_star_300` 独立并存，不改名不替换。
  - 与仓库中 `ACHIEVEMENT_UNLOCK` 映射（现有 18 项：旧 10 件 + beta.8 复用 3 件头饰/5 件徽章）无任何 itemId / achievementId 重叠（单测显式校验）。

## 2. 实现

### 2.1 数据与纯逻辑

- `src/utils/achievementUnlockData.js`：由包内 `achievements.json` / `item-achievement-map.csv` 生成的静态数据（23 个定义 + 100 件绑定 + 源包 sha/id/rarity/contentHold/condition/progress/rewardItemIds），运行期不读包。
- `src/utils/achievementUnlocks.js`（纯逻辑，无 store 依赖）：
  - 判定与进度：单数值（`>= target`）与 `sample-and-rate` 双条件（近 30 日首通作答 ≥ sample 且正确率 ≥ rate%；答 0 题正确率记 0、不显示 0/0=100%、不达成，进度上限 99 直到双条件同时满足）。
  - 统计适配 `summarizeUnlockStats`：五科不同题正确数 map（`questionStats` 的 key 即题目 ID，`correct>=1` 才计入，重复答对同题只计 1，未知学科/脏行忽略）、`masteredCountDistinct`（不同错题 ID 去重）、`collectionUniqueOwned`（当前藏品配置内、不同已拥有 ID）、`fragmentsBalance`、`firstPassAnswered30d/Correct30d/Accuracy30d`、五科最小值；旧字段 `collectionOwned`/`masteredCount` 保持旧口径不动。
  - 结算：`computeAchievementUnlockSettlement`（纯函数，便于测老存档补算）与 `settleAchievementUnlocks`（真实 store 落地）：
    - 达成即写入 `game.achievements` 闩锁，之后残片消费/连签中断/30 日窗口滚动不回收、不取消；
    - 饰品奖励按 `achievementId:itemId` 写入 `game.achievementItemRewardPaid` 幂等账本，并通过 `user.grantCompanionLayers` 事务追加进 `user.companionOutfits.owned`；不写金币/经验；
    - 内容审核件未逐件批准时只记录成就进度达成，不入 `owned`、不记账本，只回报 `pendingContentItemIds`；
    - 批准名单 `ACHIEVEMENT_CONTENT_APPROVED_IDS` 默认空数组；后续按件把 itemId 加入即只补发该件（同组其余继续审核中），不需要重玩；函数支持传入 `approvedIds` 覆盖便于测试与后续配置接入。
  - 成就页奖励展示 `getAchievementRewardItems` 返回每件名称、已拥有、审核中状态；内容审核件即使进度达成也永远显示待审核/非已拥有。
- `src/utils/achievements.js`：
  - 新增系列 `xingya / 星芽装扮`（23 个成就、100 件饰品），成就定义挂载 `unlockDef`、`reward: ZERO_REWARD`（不发金币/经验）；`getAchievementProgress` 走星芽进度。
  - `rarityConfig` 新增 `mythic: { color: '#b83280', name: '神话', bg: '#fbe3f0' }`。
  - `calculateStats` 接入 `summarizeUnlockStats`，新增 `subjectCorrectDistinct / subjectCorrectDistinctMin / masteredCountDistinct / collectionUniqueOwned / fragmentsBalance / firstPassAnswered30d / firstPassCorrect30d / firstPassAccuracy30d`；近 30 日窗口为本地今天−29 日 00:00 至明天 00:00，经 `getAnswerStatsInRange` 聚合首通。
  - `checkAchievements` 保留旧金币/经验发放与老存档补标逻辑，额外调用 `settleAchievementUnlocks`（结果页/冲刺页/成就页均生效）；新增 `backfillAchievementUnlocks` 只补算星芽 23 个成就与饰品，不触碰旧成就金币/经验。
- 持久化 / 云合并：`stores/index.js` 初始化、读档、存档加入 `achievementItemRewardPaid`；`layerMerge.normalizeLayerPayload/mergeGame` 对账本按并集去重排序；`layerMerge.normalizeCompanionOutfits` 对未拥有星芽成就件（`achievementRewardOnly`）清掉脏层；`progressGuard` 将新账本加入数组字段；`stores/user.js` 新增 `grantCompanionLayers(ids)` 事务幂等追加 owned。

### 2.2 目录 / 货架 / 穿戴 / 界面

- 4 个 3D 目录（`v3/apparel-head-b1.js`、`collectible-wearables-b2.js`、`collectible-wearables-b3.js`、`collectible-wearables-b4-b8.js`）按绑定表挂上唯一 `achievement`、`kind: 'achievement'`、`achievementPending: false`、`condition`（成就名与口径）、`contentHold`；`partnerItems.js` 透传并标记 `achievementRewardOnly`、`contentApproved`。
- `buyLayer/buyLayers` 对成就件保持锁定、不可金币购买；`wearLayer` 对星芽成就件必须有 `owned` 发放记录才可穿戴，对内容审核件要求 `contentApproved === true` 且已发放；`layerOwnedBy` 未批准的审核件即使脏档在 owned 中也返回未拥有。
- `partnerShelf.shelfItemsOfSlot` 仅过滤 `shelfHidden`（mor-007 仍隐藏）；其余审核件按成就锁定上架，展示 `内容审核中`，点击仅进入试穿预览、不写 owned/layers。
- 成就页 `achievements.vue`：新增神话稀有度筛选与配色；每个星芽成就卡片展示名称、描述、进度条+数值/双条件文案、稀有度、**奖励清单**（已发放绿色、审核中橙色）；审核期望达成时状态只显示 `内容审核中` 与 `进度已达成 · 内容审核中（…）`，不显示已获得。
- 首页 `index.vue onShow` 调用 `backfillAchievementUnlocks`，老存档首次进入即按当前进度补算已达成的星芽成就并补发已批准饰品（静默、不顺手结算旧成就金币）。

## 3. 测试

- 新增 `tests/xingya-achievement-unlocks.test.js`（6 项）：
  1. 100 件全覆盖、23 个成就、每件恰好 1 个、奖励 4–5 件、共 100；目录字段一致；金币购买锁定、无发放不可穿戴；14 件内容审核分组与 mor-007 `contentHold+shelfHidden`/货架隐藏/未批准不拥有，其余 13 件锁定上架。
  2. 与旧 `ACHIEVEMENT_UNLOCK`（18 项）及 `challenge_star_300` 无冲突。
  3. 统计适配：五科不同题正确数去重、近 30 日首通样本+正确率双条件边界（99/100、74%、0 题、90%）、不同错题、收藏种类去重、残片余额、关卡/三星/挑战星/研读。
  4. 达成即闩锁 + 幂等发放：二次结算不重复、不写盘、不发金币/经验；残片消费进度回落后不回收；账本归一/去重/跨端 game 层与 user owned 层并集合并；新设备自愈补齐。
  5. 老存档首次进入补算：保留旧成就与旧金币账本、补发普通星芽奖励、审核件不补发、二次进入不重复。
  6. 内容审核门：达成只闩锁成就、14 件审核件不入 owned/账本、按件批准只发该件、同组其余继续审核、mor-007 未单独批准不发、审核件不可购买/伪造授权穿戴。
- 更新既有测试的旧断言（18 件 ah1/B2/B3/B4–B8 由「成就待定」改为「绑定星芽成就」、映射汇总 `accessAchievement 118 / achievementPending 2 / definitionNeeded 2`、货架过滤只认 shelfHidden）。
- 命令结果：**`npm run test:xingya`：144 tests / 144 pass / 0 fail**；`npm run build:h5` 成功（构建后已 `git checkout -- src/static/quiz/manifest.json`）。

## 4. 浏览器验收（430/375 × DPR2/DPR3）

脚本：`reports/dev/xingya-beta9/achievement-unlock-verify.mjs`；结果：`achievement-unlock-results.json`；截图 32 张：`achievement-unlock-shots/`。

4 组合全部 **failures=0、consoleErrors=0**（执行耗时 23–25s/组合）：

| 组合 | 达成前锁定页 | 达成后页 | 解锁件穿戴 | 审核件状态 | 旧系列回归 | 老存档补算 |
| --- | --- | --- | --- | --- | --- | --- |
| 430×932 DPR2 | 23 格全锁、0/23、0 错误 | 9/23、31 件普通奖励入 owned/账本、审核 2 成就「进度已达成 · 内容审核中」 | 音符发夹 已拥有 → 点击 使用中、layers.hairClip=ah1-clip-music | 宪法书签流苏发夹 内容审核中 → 试穿中·内容审核中、不入 owned/不覆盖层 | 答题量 10 格、初出茅庐 | owned 6（含 5 件补发）、账本 5、金币不变 500、旧成就保留、再进成就页不重复、显示已获得 |
| 430×932 DPR3 | 同上 | 同上 | 同上 | 同上 | 同上 | 同上 |
| 375×812 DPR2 | 同上 | 同上 | 同上 | 同上 | 同上 | 同上 |
| 375×812 DPR3 | 同上 | 同上 | 同上 | 同上 | 同上 | 同上 |

关键断言（每组合均通过）：
- 达成前：星芽系列 23 格全部锁定，`开学新装扮` 0/30 未获得、5 件奖励名称可见且非已拥有；`法治与公共记忆·审核后发放` 奖励 5 件均标「审核中」；`稳准第一步` 显示 `首通 0/100 题 · 正确率 0%（需 ≥75%）`、`严谨学者` 显示 500 题/90%；神话 `三百星远征` 标签 `神话`、颜色 `rgb(184, 50, 128)`、4 件奖励、0/300。
- 达成后：`开学新装扮/七日共读/残片储蓄罐/首次收藏十种/收藏四十种/历史百题/道德法治百题` 7 个普通成就发放 31 件奖励并记 31 条幂等账本；`法治与公共记忆·审核后发放` 与 `历史记忆与文字·审核后发放` 2 个审核成就只闩锁：owned 不含 14 件审核件、账本 0 条 `ach-content-*`、状态与详情仅「内容审核中 / 进度已达成 · 内容审核中」，5 件奖励全待审核；旧成就 `first_blood` 仍正常解锁并发金币（回归通过，初始 100→200）。
- 系列导航 31 个（含新增星芽装扮与旧系列），旧成就墙 `答题量` 回归正常。
- 老存档（新上下文模拟）：旧成就 `total_100/suit_history` 与 `achievementRewardPaid=['total_100']` 原样保留；首页首次进入静默补算 `ach-first-answers`，owned 由 `history-robe` 增为 6、账本 5 条、金币维持 500、不新增 `first_blood`；再进成就页 `开学新装扮` 已获得且 5 件奖励已拥有，owned/账本数量不重复。

## 5. 交付物

- 报告：`reports/dev/xingya-beta9/ACHIEVEMENT-UNLOCK-REPORT.md`
- 浏览器结果/脚本：`achievement-unlock-results.json`、`achievement-unlock-verify.mjs`
- 截图目录：`reports/dev/xingya-beta9/achievement-unlock-shots/`（4 组合 × 8 张：`ach-locked`、`ach-unlocked`、`ach-contenthold`、`ach-mythic`、`worn-unlocked`、`audit-pending`、`old-series`、`old-save-backfill`）
- 新增源码：`src/utils/achievementUnlockData.js`、`src/utils/achievementUnlocks.js`；新增测试：`tests/xingya-achievement-unlocks.test.js`
- 修改：`src/utils/achievements.js`、`partnerItems.js`、`partnerShelf.js`、`companion.js`、`layerMerge.js`、`progressGuard.js`、`stores/index.js`、`stores/user.js`、`pages/index/index.vue`、`pages/profile/profile.vue`、`packageQuiz/achievements/achievements.vue`、`packageQuiz/companion/companion.vue`、4 个 v3 目录模块、7 个既有测试

## 6. 给测试工程师的回归点

1. 全新档打开成就墙 → 星芽装扮 23 格全锁、显示进度与奖励、神话样式、不可金币购买；未达成饰品在商店/货架为「成就解锁/审核中」且按钮不可买。
2. 达成后（答题/研读/连签/收藏/残片/错题/关卡/三星/挑战星各维度）自动发放：owned + 账本各 1 次；关闭重开、切页、清缓存重进不重复；残片花掉后已获得饰品仍可穿戴。
3. 内容审核：达成审核成就后 tile 仅显示「进度已达成 · 内容审核中」、奖励 5 件带「审核中」、货架/商店 `内容审核中`；未批准不可购买、不可穿戴、不入 owned；mor-007 不在货架；上线某件批准后（配置批准名单）只补发该件。
4. 老存档首次进入首页（不先进成就墙）即自动补算补发；旧成就、旧金币/经验、旧 10 件 `ACHIEVEMENT_UNLOCK`、旧 `challenge_star_300` 不受影响；云同步两端合并后 owned/账本并集去重、不重发。
5. 430/375 × DPR2/DPR3 成就页两列卡片奖励不溢出、神话配色可辨、内容审核状态文案正确；解锁件穿戴、审核件试穿预览不持久化拥有。
