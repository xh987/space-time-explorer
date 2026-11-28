# 链式进度归属与云同步决策（S0 第一组）

范围：`wt-dev`（develop，806d027）。本轮口径：能局限在少数文件、不牵动合并协议的才实现；否则停在方案。
结论：**链式进度归账号，最终并进 game 层；本轮不实现**——这件事命中停止条件：要动 `layerMerge.js` 的合并协议，并连带 `stores/index.js`、`chainProgress.js`、`dataManager.js` 共 4 个模块。下面把合并语义和改动清单写到可直接开工的程度，确认后按第 7 节执行。

---

## 1. 四问四答

### 1.1 归谁：跟账号走

| 场景 | 行为 |
|---|---|
| 匿名使用 | 进度写在本机 game 层，owner 为匿名，不推云。换设备/清缓存会丢，属于「未登录」的既有代价 |
| 首次登录（本机有匿名进度） | 跟随现有 game 层的选择：用户选「并入本机进度」就并集合并；选「以云端为准」就以云端覆盖。链不单独再问一次 |
| 退出登录 | 现有 `signOut()` 只清会话与归属标记，不删本地层。进度留在本机继续可匿名使用；下次登录同一账号原样回来 |
| 换号登录 | 按 owner 把上一账号的 game 层归档，回填目标账号的旧档；若用户选择并入本机进度，按第 3 节语义并集合并，不串号 |
| 从备份恢复 | 进度在 game 层，覆盖导入会带回，合并导入按第 3 节并集。恢复只影响 `chainProgress`，不会写学习日与答题数 |

依据：链进度是用户可见的完成状态（`已理顺 X/20`），与关卡星级、图鉴收录同级；设备级会让换机、重装直接归零，而重玩成本是 20 课 × 60–150 秒，用户不会接受。

### 1.2 进哪一层：并进 game 层，单字段

不单开层。单开一层要新增 `LAYERS` 条目、vault 行、meta、备份清单、合并器与恢复分支，至少 6 处；链进度只是 20–299 条课级事实，不值得一层。

也不放设备级键。今天 `ste_chain_v1` 没进 `DEVICE_SCOPED_KEYS`（[cloudSync.js](file:///Users/xh/Documents/data/trae_work/知识问答程序/space-time-explorer-project-20261023/wt-dev/src/utils/cloudSync.js#L132-L138) 目前只有 metrics/events/快照/上传队列/游标 5 个键），换号时不会归档，存在串号风险；补进该清单虽然只改一行，但匿名登出后的写入没有 owner 记录入口，仍会把匿名进度记到上一个账号，属于半修。

### 1.3 跨设备怎么合：按课并集，事实取大/取或

| 字段 | 合并规则 | 例子 |
|---|---|---|
| 课键集合 | 并集 | A 端理顺第 1–5 课，B 端理顺第 4–8 课，合并后 1–8 课，`X/20` 从 5 与 5 变 8 |
| `best`（0–3 分） | 取大 | A 端 2 分、B 端 3 分 → 3 分 |
| `clarified`（是否理顺） | 取或 | 任一端 ≥2 分即 true，不回退 |
| 尝试次数、单局秒数、按日进入次数 | **不同步** | 这些是观测口径，按设备保留；同步会把「同一天两台设备各进 3 次」算成 6 次，污染 S1 判据 |
| 删除/重置 | 无此功能 | 将来若加「重置进度」，必须引入墓碑或 epoch；取或合并无法传播删除，这条先写死为约束 |

`X/20` 因此是并集口径：两台设备各理顺不同课，合并后相加；同课只算一次。

### 1.4 和现有统计的关系：延续「不算」

链式从落地起就不写 `answerHistory / questionStats / wrongQuestions / dailyStats / checkInDates / lastStudyDate / streakDays` 六类字段（[chain.vue](file:///Users/xh/Documents/data/trae_work/知识问答程序/space-time-explorer-project-20261023/wt-dev/src/packageQuiz/chain/chain.vue) 内无 `answerQuestion`、无金币经验调用）。这个口径在云同步与恢复里同样成立，靠字段隔离实现：

- `chainProgress` 是 game 层里独立的一个字段，与 `dailyStats` 无关，也不进 `dailyStats` 的按账号分桶。
- 恢复备份会带回 `chainProgress`（这是想要的结果），但不会带回学习日与答题数，因为那些字段只由答题路径写。
- 单局秒数、按日进入次数继续留在本地 `ste_chain_v1`，**不进备份、不进云**。否则拿一份旧备份恢复，会把测试期的局数与时长一起带回来，污染新设备的判据。

---

## 2. 为什么本轮没有直接实现

命中用户设的两条停止条件：

1. **要改合并协议**：[layerMerge.js](file:///Users/xh/Documents/data/trae_work/知识问答程序/space-time-explorer-project-20261023/wt-dev/src/utils/layerMerge.js#L1298) 的 `mergeGame` 结尾是 `{...b, ...r, ...l}`，未显式声明的字段一律本地优先。不加 `mergeChainProgress`，B 端的课会被 A 端静默覆盖，`X/20` 会来回跳。
2. **铺开到多个模块**：只在合并器里加字段还不够，`saveToStorage()` 的固定 payload（[stores/index.js](file:///Users/xh/Documents/data/trae_work/知识问答程序/space-time-explorer-project-20261023/wt-dev/src/stores/index.js#L1854)）不含该字段，`saveLayer` 是整层覆盖，任何一次答题写盘都会把链进度抹掉；备份合并导入 `{...local, ...data}`（[dataManager.js](file:///Users/xh/Documents/data/trae_work/知识问答程序/space-time-explorer-project-20261023/wt-dev/src/utils/dataManager.js#L751)）还会用导入值整块替换。

只做其中一半会留下确定性的丢数据路径，不做半成品。

---

## 3. 字段与合并语义

### 3.1 存储形态

放进 game 层，字段名 `chainProgress`：

```
chainProgress: {
  v: 1,
  lessons: {
    "history:upper:1": [3, 1]
  }
}
```

- 数组形式 `[best, clarified]`，比对象省约 40% 字节；20 课约 560B，铺满 299 课约 8.4KB。
- 不存时间戳：合并不需要，界面也不展示「最近理顺时间」。本地遥测里已有。
- `best` 夹到 0–3 整数；`clarified` 归一为 0/1；只接受 `subject:volume:chapter` 形态的键；上限 500 条，超出按 `lastAt` 丢弃最旧（本地键里有 lastAt 可用）。
- `normalize` 时对 `lessons` 键排序，保证两端 `deepEqual` 一致，避免走不到快捷分支。

### 3.2 合并函数

```
mergeChainProgress(base, local, remote):
  keys = 并集
  best = max(b, l, r)
  clarified = (b || l || r) ? 1 : 0
```

纯布尔与取大，无计数语义，因此天然幂等：同一份数据合并两次结果不变。这点要写进自检。

### 3.3 与现有规则的冲突点

| 现有规则 | 位置 | 对链进度的后果 | 处理 |
|---|---|---|---|
| `mergeGame` 隐式本地优先 | layerMerge 1298 | B 端课被覆盖 | 新增显式 `chainProgress` 合并 |
| `unionList` 只能并数组 | layerMerge 192 | `[best,clarified]` 不能直接并 | 自定义 map 合并，不用 unionList |
| `counter = l + r - b` | layerMerge 164 | 若用于次数，会重复结算 | 次数不同步，不适用范围 |
| `mergeObjectMap` 默认 `pickChanged` | layerMerge 206 | 同课两端都改时丢一边 | 传入自定义 item 合并 |
| `dailyStats` 按账号分桶 | cloudSync 387 | 若把链塞进 dailyStats，会污染学习日 | 独立字段，不碰 dailyStats |
| 备份合并导入对象展开 | dataManager 751 | 导入值替换本地，丢本地独有课 | 增加 `chainProgress` 并集分支 |
| `saveLayer` 整层覆盖 | dataManager 346 | 普通答题写盘会抹掉该字段 | 加进 `saveToStorage` payload |

---

## 4. 账号生命周期（按现有机制推演）

| 动作 | 现有机制 | 链进度表现 |
|---|---|---|
| 匿名游玩 | game 层 owner 为匿名，只落本机 | 正常累计，不推云 |
| 首绑登录，云端无数据 | `switchLocalOwner` 归档匿名层并回填 | 本机进度原样保留，随后上传 |
| 首绑登录，云端有数据 | 弹窗选择覆盖/并入 | 并入走第 3 节并集；覆盖则本机链进度丢弃，与关卡一致 |
| 退出登录 | `signOut()` 清会话与归属标记，不删数据 | 本机继续可用；归属仍记在「最后账号」名下 |
| 换号 | 归档上一账号层，回填目标账号 | 不串号；若选并入则并集 |
| 云恢复 | 按层拉取 + `mergeLayerPayload` | 并集；冲突按 best 取大、clarified 取或 |
| 本地备份覆盖导入 | 整层替换 | 带回备份时的链进度 |
| 本地备份合并导入 | 目前对象展开 | **必须补并集**，否则本地独有课丢失 |

---

## 5. 备选：本轮只做设备级键（不推荐）

若必须在不动协议的前提下落地，只能把 `ste_chain_v1` 加进 `DEVICE_SCOPED_KEYS`。代价是两个已知缺陷：

1. 跨设备不合并，换机/重装归零；
2. 匿名登出后的写入没有 owner 记录入口，仍可能记到上一个账号名下，只能算半修。

这只适合作为 1–2 周的临时口径，不适合作为正式功能的最终归属。若采纳，需要同时把界面文案改成「本机已理顺」，否则会误导为账号进度。

---

## 6. 需要产品确认的两点

1. **首次登录的并入选择**：链进度跟随 game 层的「并入/覆盖」选择，不单独弹窗。若希望链更保守（永不覆盖本机），需要单独一条合并规则，成本更高。
2. **`X/20` 的分母**：现在写死七上 20 课。并进 game 层后建议改为「当前已开放链数据的课数」，否则扩到七下时分子会超过分母。

---

## 7. 改动清单与测试

### 7.1 文件级（确认后执行）

| 文件 | 改动 | 预估行数 |
|---|---|---|
| `src/utils/layerMerge.js` | 新增 `normalizeChainProgress` / `mergeChainProgress`，接入 `normalizeLayerPayload` 与 `mergeGame` | +55 |
| `src/stores/index.js` | state 初始化读取 `saved.chainProgress`，`saveToStorage` payload 增加该字段 | +6 |
| `src/utils/chainProgress.js` | 事实读写改走 game 层（`transactLayer`），`ste_chain_v1` 只留遥测；首次读取做一次性迁移 | 改 70–90 |
| `src/utils/dataManager.js` | `mergeImportData` 增加 `chainProgress` 并集分支 | +18 |
| `scripts/chain-selftest.mjs` | 归一/合并/迁移/导入用例 | +60 |

合计 4 个模块 + 1 个自检，约 210–230 行。改动面已超出「少数文件」的边界，所以本轮停在这里。

### 7.2 自测计划

Node 可跑（无需账号）：

1. 归一：非法键、越界分数、超 500 条、键排序、缺失字段。
2. 合并：不同课并集；同课 best 取大；clarified 取或；base 丢失；幂等（合并两次结果一致）。
3. 迁移：从旧 `ste_chain_v1.lessons` 生成 facts，重复执行不重复写。
4. 备份合并导入：本地有第 1–3 课、导入有第 4–6 课，合并后 1–6；同课取高。
5. 回归：现有 243 项链自检全绿。

浏览器实测（需要账号环境）：

6. 同账号双标签各玩不同课 → 刷新后 `X/20` 为并集，无来回跳。
7. 匿名玩 3 课 → 登录选择「并入」→ 变 3 课；选择「覆盖」→ 归零。
8. 退出登录 → 匿名仍可见；换号 → 不串号；切回原号 → 恢复。
9. 导出备份 → 清数据 → 覆盖导入 → 链进度回来；合并导入 → 并集。
10. 上述每一步前后对 `answerHistory / questionStats / wrongQuestions / dailyStats / 金币 / 经验` 做 diff，必须零变化。

第 6–10 项在没有测试账号前只能标「未实测」，不能用读代码推断代替。

---

## 8. 本轮状态

- 未改代码、未构建、未提交；未碰稳定线与 `master`。
- 结论已定：账号归属 + game 层 + 事实/遥测分离；合并语义按第 3 节。
- 卡点明确：等确认后再动 `layerMerge.js` / `stores` / `dataManager` 三处共享路径。
