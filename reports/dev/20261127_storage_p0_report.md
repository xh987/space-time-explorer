# 存储架构改造 P0 完成报告（H5 IndexedDB 底座）

范围：`wt-dev` / `develop`（1.8.0-dev.1）。未碰主工作区、`master`、稳定线；未发版、未打 tag。
P0 目标：立存储接口，收拢四层读写，H5 后端换 IndexedDB，行为与改造前一致。

---

## 1. 做了什么

### 1.1 新增存储层

| 文件 | 作用 |
|---|---|
| `src/utils/storage/core.js` | 平台无关内核：内存镜像 + 串行异步落盘；同步读、异步写；事务；对账口径 `invariant()` |
| `src/utils/storage/idb.js` | H5 IndexedDB 后端：7 个对象仓，四类核心数据按行存 |
| `src/utils/storage/legacy.js` | localStorage 降级后端（App/小程序/IDB 不可用） |
| `src/utils/storage/engine.js` | 门面：H5 启动预加载 IDB，其余平台同步装 legacy；统一导出 get/set/transact/meta/flush |

IndexedDB 对象仓：

- `layer`：四层完整快照（兼容、恢复用）
- `level_unlock`：解锁关卡
- `level_progress`：关卡进度
- `question_stats`：题目对错与掌握度
- `wrong_queue`：错题队列
- `answer_log`：答题流水（最近 500 条）
- `kv`：元数据

### 1.2 上层收拢

- `dataManager.js`：四层 `loadLayer / saveLayer / transactLayer / readLayerPayloadRaw` 全部走存储门面；元数据 `ste_meta` 也迁到 `kv`；IDB 模式下关闭“原文损坏”判定（无原始字符串）。
- `main.js`：H5 在 `createApp()` 前 `await initStorage()`；页面隐藏/卸载时 `flushStorage()`；App/小程序 `initStorageSync()` 保持同步启动。
- `theme.js`：首帧主题优先读存储层 user 层，未就绪才回退旧 localStorage。
- `cloudSync.js`：`readLocalLayer` 在 IDB 模式下改读内存镜像，避免云同步把本地层读成空。
- `vite.config.js`：`build.target: 'es2022'`（顶层 await 需要）。

### 1.3 数据迁移

IDB 首次为空时，从旧 localStorage 四层 + `ste_meta` 一次性导入；旧键保留不删（可回退），P2 再清理。
之后 H5 不再向 localStorage 写四层，localStorage 只留非四层小键（metrics、chain、设备标识等）。

---

## 2. 对账结果（同一组操作）

测试方式：同一份合成 game 层（120 解锁 / 80 进度 / 3000 题统计 / 100 错题 / 50 已掌握 / 50 条流水），
对 localStorage 后端与 IndexedDB 后端执行完全相同的操作：5 次答题（金币 +2/题、统计与错题/流水变化）、完成 2 关、移除 1 道错题。
脚本：`.local/storage-harness.html`（本地对账页，不进产物）。

| 口径 | 改造前（localStorage） | 改造后（IndexedDB） |
|---|---|---|
| 解锁关卡 | 122 | 122 |
| 关卡进度 | 82 | 82 |
| 题目统计条数 | 3005 | 3005 |
| 错题条数 | 101 | 101 |
| 已掌握条数 | 50 | 50 |
| 答题流水 | 55 | 55 |
| 金币 / 经验 | 110 / 50 | 110 / 50 |
| 整层 JSON 指纹 | `8d9f3ce9:287939` | `8d9f3ce9:287939` |

- `invariantEqual=true`、`hashEqual=true`、`reopenEqual=true`（关闭后重开 IDB 再读，指纹仍一致）
- 行仓数量与层内数量逐项相等：`level_unlock 122 / level_progress 82 / question_stats 3005 / wrong_queue 101 / answer_log 55`
- 元数据迁移后一致：`dataVersion 4`、`createdAt 1700000000000`

真实应用启动（构建产物 + 无头 Edge/CDP）：

- `#app` 首屏渲染 367 字符，无 console error
- 自动建库 `ste_storage` v1；`layer=2`、`level_unlock=25`、`kv=1`
- localStorage 中已无 `ste_user_profile` / `ste_game_data` / `ste_study_records` / `ste_app_settings`
- 现有链式自检：`243 项通过，0 项失败`

---

## 3. 风险与边界（P0 未解）

| 项 | 说明 | 处理 |
|---|---|---|
| 顶层 await | H5 现在要求浏览器支持 TLA（Chrome 89+/Safari 15+），更老的浏览器会白屏 | 仅开发线；稳定线 1.7.9 未动。上线前需决定是否保底 |
| 异步写队列 | 写内存后异步落盘，进程被强杀可能丢最后一次写 | 已挂 `pagehide` / `visibilitychange` flush；P2 评估同步确认 |
| 跨标签并发 | IDB 模式下没有跨标签写锁，多标签同开会后写覆盖 | 当前单机单标签假设；云同步的跨标签钩子仍在，P1 一并处理 |
| 旧键未清 | 四层旧 localStorage 仍在，磁盘未真正回收 | 迁移验证期保留；P2 清理 |
| 云同步仍在 | 自动同步已关，但登录对齐/手动备份代码还在，且现在读写都经过新存储层 | 按计划 P1 摘除 |
| App 端 | 仍是 localStorage 后端，未换 SQLite | P2 |

---

## 4. 下一步（P0 通过后）

1. App 端 SQLite 后端：实现同一 backend 接口，`plus.sqlite` 建同样 7 张表。
2. 云同步代码摘除：去掉 `cloudSync` 的登录对齐、推送队列、跨标签钩子，仅保留手动导出/导入。
3. APK 打包打通与更新机制：见 `20261127_apk_update_design.md`。
4. 3 个用户迁移：见 `20261127_migration_runbook_3users.md`。

---

## 5. 本轮改动文件

- 新增：`src/utils/storage/core.js`、`idb.js`、`legacy.js`、`engine.js`
- 修改：`src/utils/dataManager.js`、`src/main.js`、`src/utils/theme.js`、`src/utils/cloudSync.js`、`vite.config.js`、`.gitignore`
- 未改：任何页面 UI、业务流程、题库内容、版本号三处

证据文件：`reports/dev/20261127_storage_reconcile.json`
