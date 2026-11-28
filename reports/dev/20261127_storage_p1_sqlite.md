# 存储架构改造 P1 完成报告（App 端 SQLite）

范围：`wt-dev` / `develop`。未碰主工作区、`master`、稳定线；未发版、未打 tag。
P1 目标：App 端增加 SQLite 后端，与 H5 IndexedDB 共用同一套存储内核与上层接口。

---

## 1. 实现方式

`plus.sqlite` 只有异步 API，而 store 初始化是同步的；为避免在 App 引入顶层 await（老 WebView 解析失败风险），采用**组合后端**：

| 角色 | 实现 | 说明 |
|---|---|---|
| 同步启动缓存 | `plus.storage`（原 `legacy` 后端） | 启动时同步装入内存，首帧即有数据；不引入空档 |
| 权威落盘 | SQLite `_doc/ste_storage.db` | 每次写同步更新缓存，同时排队写 SQLite |
| 首次迁移 | SQLite 打开时库为空 | 自动把 `plus.storage` 四层 + 元数据整体导入 |

这样 App 端行为与改造前一致（同步读、同步写缓存），SQLite 接管持久化与后续查询。

### 1.1 表结构（与 IndexedDB 对象仓一一对应）

| 表 | 主键 | 内容 |
|---|---|---|
| `ste_layer` | `name` | 四层完整 JSON 快照 |
| `ste_kv` | `k` | 元数据 |
| `ste_level_unlock` | `level_id` | 解锁关卡 |
| `ste_level_progress` | `level_id` | 关卡进度 |
| `ste_question_stats` | `qid` | 题目对错与掌握度 |
| `ste_wrong_queue` | `qid` | 错题队列 |
| `ste_answer_log` | 自增 `id` | 答题流水（最近 500 条） |

### 1.2 写入策略

- `layer` 快照整体写；四类行视图按 key 做 diff（只 upsert 变化行、删除消失行）。
- 答题流水仅在 `answerHistory` 变化时整体重建（最多 500 行）。
- 所有 SQL 在一个事务内执行；失败回滚，缓存仍保留，不影响使用。
- 批量语句按 120 行分片，避免单条 SQL 过长。

---

## 2. 改动文件

- 新增：`src/utils/storage/sqlite.js`（SQLite 后端）
- 新增：`src/utils/storage/composite.js`（SQLite + plus.storage 组合）
- 修改：`src/utils/storage/core.js`（支持同步缓存钩子 `writeLayerSync` / `writeMetaSync`，写入时把 prev 传给后端）
- 修改：`src/utils/storage/engine.js`（`APP-PLUS` 走组合后端，其余平台不变）
- 未改：页面 UI、业务流程、题库内容、版本号三处

H5 构建已确认条件编译生效：`dist/build/h5` 中无 `plus.sqlite` 引用，H5 仍是纯 IndexedDB。

---

## 3. 验证结果

| 验证 | 结果 |
|---|---|
| H5 构建 | 通过；产物无 `plus.sqlite`；首屏仍渲染 367 字符、无 console error、`ste_storage` v1 正常 |
| App 构建 | `npm run build:app-android` 通过；`dist/build/app/app-service.js` 含 SQLite 表与逻辑 |
| SQL 语法与行数 | 用真实 `sqlite3` 执行捕获的 3,429 条语句，结果见下 |
| 链式自检 | 未受 P1 影响（上轮 243/0） |

真实 SQLite 校验（先“空库导入四层”，再做 5 次答题 + 2 关 + 删 1 错题的增量写入）：

| 表 | 行数 |
|---|---|
| `ste_layer` | 4 |
| `ste_level_unlock` | 122 |
| `ste_level_progress` | 82 |
| `ste_question_stats` | 3005 |
| `ste_wrong_queue` | 101 |
| `ste_answer_log` | 55 |
| `ste_kv` | 1 |

与 H5 IndexedDB 同一组操作的口径完全一致（122 / 82 / 3005 / 101 / 55）。

---

## 4. 未实测与限制

| 项 | 状态 / 说明 |
|---|---|
| 真机 `plus.sqlite` 运行 | **未实测**：本轮无 Android 真机/安装包；SQL 已用桌面 SQLite 验证，API 调用仍待在 HBuilderX 真机运行确认 |
| App 启动首帧 | **未实测**：构建通过，但未在真机跑；启动仍走同步缓存，预期与改造前一致 |
| SQLite 单次写入耗时 | **未实测**；3000+ 行 diff 与 120 行分片在真机上的耗时需测 |
| 缓存与 SQLite 不一致时 | 目前以缓存启动；若缓存丢失但 SQLite 有数据，尚未做自动回灌 + store 重载（P2 补） |
| 双写体积 | 四层同时存在 `plus.storage` 与 SQLite，约 2 倍占用；App 端 plus.storage 无 5MB 限制，暂可接受 |
| SQLite 失败 | 事务回滚，缓存仍可用；错误只进控制台，未做用户提示 |

---

## 5. 下一步

按计划进入 P2：摘除云同步代码（登录对齐、推送队列、跨标签钩子），只保留手动导出/导入；同时补 App 端「缓存为空时从 SQLite 回灌并重载 store」的恢复路径。
