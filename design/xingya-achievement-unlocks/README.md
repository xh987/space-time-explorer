# 星芽 100 件「成就待定」饰品：成就获取设计

日期：2026-12-20  
状态：**设计契约，未写入正式商品、成就、背包或云存档；未改业务代码，未 push。**

## 1. 交付范围与结论

本次恰好覆盖 **100 件**：

- b2–b8 藏品改造配饰：**82 件**；
- `ah1` 头面部原创 apparel：**18 件**（6 头饰、4 眼镜、6 发夹、2 耳饰）；
- 身体、足部等 18 件金币商品不在本范围。

共设计 **23 个新成就**，每个奖励 4–5 件：

- **20 个普通玩法成就**，覆盖 86 件；
- **3 个内容审核门成就**，覆盖 14 件；
- 每件物品**恰好绑定一个成就**，没有空成就、重复绑定或遗漏。

稀有度分布：普通 4、稀有 9、史诗 6、传说 3、神话 1。  
槽位分布：发夹 47、头饰 14、背饰 13、手持 12、耳饰 8、眼镜 4、面饰 2。

> 这是获取方式设计，不表示模型已经接入正式商店。`cw*` 尚未在 `src` 商品目录注册；`ah1` 也只有设计包。接入时仍需沿用各批既定槽位、资源路径、头像和兼容规则。

## 2. 文件

- [achievements.json](./achievements.json)：机器可读定义，含 `id/name/desc/category/rarity/condition/progress/rewardItemIds`，另加审核门与统计口径。
- [item-achievement-map.csv](./item-achievement-map.csv)：100 件逐件映射；藏品件保留原藏品 ID、名称和设计批次，`ah1` 标明为原创头面部 apparel。
- [validate_achievements.py](./validate_achievements.py)：独立校验脚本。在共享包中运行时用 `XINGYA_WORKSPACE=/path/to/space-time-explorer` 指定源码工作区；`XINGYA_PACK_ROOT` 可覆盖批次包根目录。
- [validation-report.json](./validation-report.json)：最近一次校验结果。
- [achievement-overview.html](./achievement-overview.html)：离线可读的成就与奖励示意，不是正式 UI 稿。
- [build_achievements.py](./build_achievements.py)：从七个共享批次包和 `ah1` 包重新生成 JSON/CSV 的可复现脚本。

## 3. 现有代码核对结果

工作区**有 `src`**，因此以下不是凭空猜测的 ID。

### 3.1 成就 ID 与 `challenge_star_300`

- 现有定义位于 `src/utils/achievements.js`。历史 ID 使用 `answer_30`、`collection_100`、`challenge_star_300` 等形式，**没有统一的 `ach-` 前缀**。
- `challenge_star_300` 已存在：`metric: 'challengeStarsSum'`、`target: 300`、`rarity: 'legendary'`。
- 本设计新增独立的 `ach-challenge-stars-300`，**不替换、不改名、不复用旧 `challenge_star_300`**。旧成就及其金币/经验奖励保持原样；新成就只发本批饰品。
- 已扫描 `achievements.js` 中 202 处 ID/类 ID 字符串声明，新 23 个 ID 均无冲突。接入前还应在实际合并分支再跑一次全仓 ID 检查，防止其他新增模块占用。

### 3.2 已有物品成就绑定

`src/utils/partnerItems.js` 的 `ACHIEVEMENT_UNLOCK` 已绑定 10 件旧物品：

`hair-galaxy`、`crown-cards`、`crown-atlas`、`ear-peak`、`ear-day300`、`beard-long`、`glass-star`、`mask-companion`、`back-expedition`、`headwear-fivecrown`。

这些均不属于本次 100 件。新奖励列表与它们的交集为 **0**。`hat-crown` 等其他金币商品也未混入。

### 3.3 可直接复用的统计

| 设计字段 | 现有来源 | 注意事项 |
|---|---|---|
| `totalAnsweredAll` | `getUnifiedAnswerTotals(user).answered` | `user.totalAnswered` 与 `metrics.answeredAll` 取最大值；包含现有路径中的挑战、冲刺、同局重答等写入，**不是首通专用字段**。 |
| `studyDays` | `user.studyDays`、`lastStudyDate` | 每个本地自然日首次有效作答 +1；挑战/复习等可走 `markStudyDay`。 |
| `streakDays` | `store.streakDays` | 与统一打卡、每日一题连签共用；断档按现有规则处理。 |
| `masteredCount` | `calculateStats(store).masteredCount` | `masteredQuestionIds` 去重数量；掌握后又答错会移出名册，所以达成必须闩锁。 |
| `cardReadDistinct` | `calculateStats(store).cardReadDistinct` | `cardReview` 中 `views>0` 的不同 canonical 卡 ID；重复翻看同卡不增加。 |
| `challengeStarsSum` | `calculateStats(store)` | 仅当前真实挑战 key 的最佳星数；重复挑战不重复累加。 |
| `completedLevels` | `calculateStats(store)` | 当前配置仍存在且 `completed` 的唯一关卡；旧占位课排除。 |
| `threeStarLevels` | `calculateStats(store)` | 上述真实关卡中 `stars >= 3` 的唯一关卡数。 |
| `subjectCorrectMin`（旧成就用） | `calculateStats(store)` | 旧五科 `subjectCorrect` 累计答对次数的最小值；**新学科成就不使用这个重复作答口径**。 |
| `subjectCorrectDistinct`（新增派生） | `questionStats`＋`getQuestionSubjectById` | 每科 `correct>=1` 的不同 question ID 数；同一题重复答对只计 1。 |
| `collectionOwned` | `user.companionCollection.owned.length` | 旧成就直接读数组长度。本设计另用去重后的 `collectionUniqueOwned`，避免重复/失效 ID。 |
| 残片余额 | `user.companionCollection.fragments` | **当前余额，不是累计获得**；兑换和 3:1 转换会消耗。 |
| 首通答题/答对 | `dailyStats` / `getAnswerStatsInRange` | 按日、设备桶、账号和首通口径汇总；只保留最近 30 个本地自然日。 |

### 3.4 需要开发补充的派生/暴露

以下不是声称“现有 `calculateStats` 已直接返回”：

1. `subjectCorrectDistinct.{history,geography,morality,biology,chemistry}`：需要新增只读 selector。遍历 `questionStats`，仅统计 `correct>=1` 的不同题目；`getQuestionSubjectById` 返回这五个长 key，而 atlas 旧口径使用 `his/geo/mor/bio/che`，adapter 必须显式映射。旧 `subjectCorrect` 累计次数和 `subjectCorrectMin` 保持不变。
2. `collectionUniqueOwned`：对 `companionCollection.owned` 做当前藏品配置过滤和 `Set` 去重；不要为了新成就改变旧 `collectionOwned` 的历史结果。
3. `fragmentsBalance`：把现有 `fragments` 放进新成就 stats adapter。
4. `firstPassAnswered30d / firstPassCorrect30d`：用现有 `getAnswerStatsInRange` 取最近 30 个本地自然日；起始日取“今天−29 天”的 00:00，结束边界为当前时刻或明天 00:00（需与现有范围函数测试一致）。
5. **双条件进度**：现有 `getAchievementProgress` 的 `sample` 分支只支持“累计答题量＋总正确率”。新的 `firstPassAccuracy30d` 必须使用本设计的 `sample-and-rate` 进度适配器，不能直接套 `metric/target` 单数值分支。
6. **神话稀有度**：现有 `rarityConfig` 和 `ACHIEVEMENT_REWARDS` 只有普通/稀有/史诗/传说。`mythic` 已用于旅途收藏品，但成就页需要补神话颜色/标签映射。本设计不给它新增金币或经验，只发饰品；**不要悄悄降级成传说**。

## 4. 成就与阈值总表

### 普通玩法轨（20 个，86 件）

| 成就 ID | 名称 | 稀有度 | 条件摘要 | 件数 |
|---|---|---|---|---:|
| `ach-first-answers` | 开学新装扮 | 普通 | 累计作答 30 | 5 |
| `ach-study-seven-days` | 七日共读 | 普通 | 累计学习 7 天 | 5 |
| `ach-streak-seven` | 连续一周 | 普通 | 连续打卡 7 天 | 4 |
| `ach-first-ten-collectibles` | 初次拾遗 | 普通 | 收藏 10 种 | 4 |
| `ach-mastered-thirty` | 错题修补师 | 稀有 | 掌握 30 道不同错题 | 4 |
| `ach-card-read-fifty` | 卡片研读五十 | 稀有 | 翻看 50 张不同知识卡 | 4 |
| `ach-first-pass-accuracy-75` | 稳准第一步 | 稀有 | 近 30 日首通 ≥100 题且正确率 ≥75% | 4 |
| `ach-subject-history-100` | 历史百题掌握 | 稀有 | 100 道不同历史题至少答对一次 | 4 |
| `ach-subject-geography-100` | 地理百题掌握 | 稀有 | 100 道不同地理题至少答对一次 | 5 |
| `ach-subject-morality-100` | 道德与法治百题掌握 | 稀有 | 100 道不同道法题至少答对一次 | 4 |
| `ach-subject-biology-100` | 生物百题掌握 | 稀有 | 100 道不同生物题至少答对一次 | 5 |
| `ach-subject-chemistry-100` | 化学百题掌握 | 稀有 | 100 道不同化学题至少答对一次 | 4 |
| `ach-fragments-120` | 残片储蓄罐 | 稀有 | 当前通用残片 ≥120 | 4 |
| `ach-collection-forty` | 收藏成册 | 史诗 | 收藏 40 种 | 5 |
| `ach-challenge-stars-80` | 挑战星途 | 史诗 | 真实挑战星 ≥80 | 4 |
| `ach-levels-100` | 百关行者 | 史诗 | 完成 100 个真实关卡 | 4 |
| `ach-three-star-50` | 五十颗完美星 | 史诗 | 50 关三星 | 4 |
| `ach-five-subjects-300` | 五科根基 | 传说 | 五科各 300 道不同题至少答对一次 | 5 |
| `ach-first-pass-accuracy-90` | 严谨学者 | 传说 | 近 30 日首通 ≥500 题且正确率 ≥90% | 4 |
| `ach-challenge-stars-300` | 三百星远征 | 神话 | 真实挑战星 ≥300 | 4 |

### 内容审核门（3 个，14 件）

这些成就**也有可计算玩法条件**，不是永久锁定；但“玩法完成”和“内容批准”分开记录。未过审时只显示“进度已达成／内容审核中”，不得提前发放、试穿为已拥有或允许金币购买。

| 成就 ID | 玩法条件 | 审核件数 | 范围 |
|---|---|---:|---|
| `ach-content-civic-law-review` | 150 道不同道法题至少答对一次 | 5 | 国旗、宪法书签、班级公约、民法典、金星纪念章 |
| `ach-content-history-print-review` | 150 道不同历史题至少答对一次 | 5 | 庆典纪念章、活字、敦煌卷轴、五四印刷页、竹简 |
| `ach-content-bronze-review` | 完成 30 个真实关卡 | 4 | 青铜鼎、兜鍪、甲片、青铜爵 |

`cw4-clip-flag`（原 `mor-007`，五星红旗圆角封装发夹）**只属于** `ach-content-civic-law-review`：

- 保持内容审核锁定，不进入任何普通成就；
- 不绑金币商品，不上架售卖，建议价 0；
- 审核通过前不可发放；通过后保留原旗帜纹理、比例和正向展示，不做污损、遮挡、商业化改色；
- 若最终未获批准，仅将该件保持 `contentHold`，同组其他已批准物品仍可逐件发放，不拖累整组。

历史纪念、法条、传单/印刷页、原有文字、宗教/敦煌主题及历史器物均按 `contentHold` 处理。b5 青花“建议文博复核”属于较低风险项，本设计未强制放入审核门；正式上架仍走正常内容复核。

## 5. 公式、进度与防刷边界

### 5.1 通用规则

1. **达到即闩锁**：阈值首次满足即记录成就完成；之后残片消费、30 日窗口滚动或连签中断，不回收已解锁饰品。
2. **幂等发放**：以 `achievementId + itemId` 作为发放幂等键，并复用/扩展现有 `achievementRewardPaid` 账本思想。重复打开成就页、重复 `checkAchievements`、多端同步不得重复发件。
3. **不重复占用旧成就**：新 ID 全部 `ach-` 前缀；旧 ID 不改、不合并、不替换。
4. **不新增金币/经验奖励**：本设计的 `coinsOrExp = none`，避免误走现有稀有度金币表。旧成就结算不受影响。
5. **不用当前余额型字段做“累计获得”**：残片只判断余额；一旦达标先闩锁，之后消费不撤销。若产品希望统计“累计获得残片”，必须另加累计字段，不能从现有余额反推。
6. **不承诺跨端严格逐题相等**：现有 `getUnifiedAnswerTotals` 已明确说明两侧写入路径不同，只能取两边最大值。本设计沿用，不借机改造写入路径。
7. **本地时间与异常数据**：学习日、连签和 30 日窗口使用现有本地自然日/周键；不信任未来日期。`dailyStats` 已对负数、坏日期、答对数大于答题数及单设备每日 >2,000 题做清洗/截断，新条件沿用，不另造宽松入口。

### 5.2 累计答题与学科不同题掌握

- 新手累计目标：`totalAnsweredAll >= 30`，沿用现有累计字段，**包含其已记录的重答**，UI 不得写成“首次答对 30 题”。
- 五科目标：`subjectCorrectDistinct[s] >= 100/150/300`，`s ∈ history/geography/morality/biology/chemistry`。
- `subjectCorrectDistinctMin >= 300` 等价于五科各自不同答对题数均 ≥300。
- 计算：遍历 `questionStats`，以题目 ID 去重，`correct >= 1` 即计 1；同一题答对 10 次仍只计 1。这里允许先答错、后答对，不等于“首次尝试就答对”，也不要求进入 `masteredQuestionIds`。
- 学科归属使用现有 `getQuestionSubjectById`；无法识别学科的旧题不进入五科。atlas 的 `his/geo/mor/bio/che` 只在 adapter 映射，不与长 key 混写。
- 旧 `subjectCorrect` 累计答对次数、旧 `subjectCorrectMin` 及 `subject_balance_1000` 保持原义，不用于新学科成就。

### 5.3 30 日首通正确率

两档分别为：

```text
firstPassAnswered30d >= 100
AND floor(100 * firstPassCorrect30d / firstPassAnswered30d) >= 75
```

```text
firstPassAnswered30d >= 500
AND floor(100 * firstPassCorrect30d / firstPassAnswered30d) >= 90
```

- 分母为 0 时直接未达成，不显示 `0/0 = 100%`。
- 只使用 `dailyStats` 的首通答题/答对；旧关重打、挑战、冲刺、复习按现有周常注释不进入首通题数，只可记学习日。
- 多设备按现有设备桶合并；回填桶与真实桶按既有规则处理，不把回填和真实记录简单翻倍。
- 窗口只有最近 30 天，因此这是**滚动近期表现成就**，不是累计历史正确率，也不声称能回算已被裁剪的早期首通数据。
- 进度条采用“样本量 50%＋正确率 50%”，任一项未达标最多显示 99%；达成后闩锁。

### 5.4 收藏与残片

- `collectionUniqueOwned >= 10/40`：只统计当前 100 种 `collectibles.js` 中的唯一 ID；出游、专属兑换、通用兑换均算。重复 ID 不增加种数。
- `fragmentsBalance >= 120`：读取当前通用残片，不读专属残片，也不把 3:1 转换后的专属碎片算入。建议在残片增加事务提交后、下一次兑换前检查；已经达到 120 的老存档在首次打开成就检查时直接闩锁。
- 残片没有“每日获取上限”这一新增限制；本设计不改变现有出游概率、保底、兑换价格或每周新发现逻辑。防刷依靠现有藏品唯一性、出游/兑换规则及残片消耗模型，而不是凭空添加每日上限。

### 5.5 连签、关卡与挑战

- `studyDays`：累计学习日，不要求连续；同一天多次作答只算一天。
- `streakDays`：当前连续打卡；达成后闩锁，断签不收回。
- `completedLevels` 与 `threeStarLevels`：按真实关卡唯一 key，重打不增加关卡数；占位旧课不计。
- `challengeStarsSum`：按真实挑战 key 的历史最佳星数求和，重复刷同一关不增加总和。80/300 两档均不会与旧 `challenge_star_300` 共用 ID 或重复发旧奖励。
- 错题组使用 `masteredQuestionIds` 去重数量，知识卡组使用 `cardReadDistinct`，重复刷题或反复翻同卡不会无限推进；掌握后又答错、卡片 reviews 被重置时，已完成的成就仍按闩锁保留。

## 5.6 题库容量与入口可达性

按 `quiz-book-map.json` 和 `static/quiz/manifest.json` 加载当前已注册题库，并在学科内按 `q.id` 去重：

| 学科 | 当前不同题目 ID 数 |
|---|---:|
| 历史 history | 6,044 |
| 道德与法治 morality | 2,346 |
| 地理 geography | 2,091 |
| 生物 biology | 1,308 |
| 化学 chemistry | 813 |

因此 **100/150/300 道不同题的阈值在题库容量上可达**。入口也已核对：`src/utils/subjectVisibility.js` 明确写着“生物、化学已正式开放”，`biology: true`、`chemistry: true`，册别选择页通过 `getVisibleSubjects` 使用该开关。`questionLoader.js` 顶部“默认隐藏”的注释已过时，不应作为当前状态依据。

上线回归仍需覆盖学科可见性开关：若以后把某科设为 `false`，该科的不同题成就会重新变成事实锁定。该检查不替代逐册可玩测试、题目内容审核和未来题库变更后的容量复查。

## 6. 推荐接入顺序（只给开发说明，本次不实施）

1. 在正式商品目录注册/映射 100 个 ID 与资源；先完成 `hairClip`、`glasses` 等槽位的实际渲染接入。
2. 增加只读 stats adapter：五科不同答对题数 map、去重收藏、残片余额、30 日首通双指标。
3. 注册 23 个 `ach-*` 定义；新增 `sample-and-rate` 进度展示和 `mythic` 成就视觉映射。
4. 扩展物品奖励发放：成就完成 → 写成就账本 → 对每件物品写 `pendingContentHold` 或直接发放 → 写物品发放幂等记录。
5. 商品页/货架状态区分：金币商品、成就可领取、成就已拥有、审核中。审核中不显示可购买，也不显示已拥有。
6. 老存档登录后做一次只读重算与闩锁补跑；已经满足条件的用户应直接获得普通轨奖励，不应要求重新答题。
7. 测试：新档、老档、跨端同步、重复结算、断签、残片跌破阈值、30 日窗口滚动、0 分母、异常每日计数、审核后补发和撤销批准。

## 7. 尚未实测 / 待开发核对

- 未在运行中的正式成就页验证这 23 个 ID 的展示，因为本次没有改业务代码；已验证独立总览示意页的筛选和卡片数量。
- `subjectCorrectDistinct` 五科 map、去重收藏、残片余额和 30 日首通 selector 尚未作为统一 stats 返回值存在；已标为派生接入项。
- 未验证所有历史存档的累计答题与 `questionStats` 完整性；老档可能存在已知的跨端/跨模式口径差异。
- 未实现云存档幂等账本、审核后台或审核后补发任务；JSON 只定义其数据契约。
- 未改变正式商品价格。`ah1` 原设计包中的金币建议在本方案里改为“成就奖励、不售卖”，需产品确认后随正式接入一起生效。
- 成就阈值按当前 100 件藏品、五学科和现有题量设计；若后续大幅删减题目或改变学科归属，需要重新评估可达性。
