# 星芽 P1 3D 商品接入任务书

> 本文可直接交给负责接入的 agent。目标是把已经完成的“商品映射 + 9 件原版外观 + 精确 ID 适配 + 成就试穿”合入最新项目，不是重新设计一套角色或重做经济系统。

## 一、交给 agent 的执行指令

请在 `xh987/space-time-explorer` 的最新开发分支上完成接入：

1. 先检查当前分支、工作区未提交改动和最新 2.1.5 代码位置；不要覆盖其他人的修改，不要 `reset --hard`，不要整目录复制旧快照。
2. 在仓库根目录对 `xingya-p1.patch` 执行 `git apply --check`。能应用则应用；不能应用时，按本文“冲突处理”手动合并。
3. 安装依赖并运行：
   ```bash
   npm run test:xingya
   npm run build:h5
   npm run build:mp-weixin
   ```
4. 在 H5 伙伴页实际试穿 9 件商品，确认模型随具体商品 ID 切换、无 JS 异常；检查手机宽度、王冠、眼镜、上衣和背饰。
5. 不提交、不推送、不发布，除非用户另行明确授权。完成后汇报：实际代码基线、冲突如何处理、测试与构建结果、截图、真机是否已验证、遗留问题。

## 二、交付文件位置

当前 Mac 上的目录：

```text
/Users/xh/Documents/data/trae_work/3dgame/space-time-explorer/reports/dev/xingya-economy-p1/
```

必须一起转交的文件：

- `xingya-p1.patch`：本轮完整代码补丁，已在纯净基线上通过 `git apply --check`。
- `商品映射.md`：111 条商品的 ID、槽位、价格、成就和 3D 状态。
- `商品映射.csv`：同一映射的表格版本。

参考材料：

- `九件3D外观验收总览.jpg`
- `screenshots/验收-*.png`
- `screenshots/侧面-back-cape.png`
- `screenshots/侧面-back-expedition.png`

如果任务转到另一台电脑，上述绝对路径不可用，需要把 **patch 和映射表作为附件一起发送**。

## 三、代码基线

- GitHub：`xh987/space-time-explorer`
- 本补丁基线：`81681a332207164784dba065abee44c45975a6a9`
- 基线说明：星芽 3D H5 代码提交，不含约 30MB 的报告附件。
- 当前工作副本是 GitHub 源码快照，不含 `.git`，因此不能把它当作最新 Git 仓库直接覆盖。
- 真机包曾显示 2.1.5，但本机旧稳定目录、`wt-dev` 与该版本并不完全一致。请先以 GitHub 最新代码和实际开发分支为准，不要凭目录名判断版本。

## 四、本轮已经实现的内容

### 1. 商品映射

共 111 条：

- 正式商品 76 条；
- 五学科原型商品 35 条；
- 精确 3D 模型 29 条；
- 同学科替代 17 条；
- 暂无 3D 55 条；
- `tool/badge` 主题预览 10 条；
- 正式商品引用的 10 个成就 ID 均已确认真实存在；
- 五学科 5 枚徽章仍标记为 `definition-needed`，没有伪造成就。

### 2. 九件原版商品已有独立 3D 模型

全部复用原正式商品 ID，不新增重复商品、不复制收费配置：

| 正式 ID | 名称 | 槽位 | 获取方式 |
|---|---|---|---|
| `crown-cards` | 全卡王冠 | headwear | `cards_296` 成就 |
| `crown-atlas` | 图鉴王冠 | headwear | `atlas_247` 成就 |
| `headwear-fivecrown` | 五科冠 | headwear | `subject_balance_1000` 成就 |
| `glass-star` | 全三星镜 | glasses | `star_888` 成就 |
| `top-robe` | 长袍 | top | 240 金币 |
| `top-jacket` | 夹克 | top | 220 金币 |
| `back-cape` | 披风 | back | 420 金币 |
| `back-halo` | 光环 | back | 440 金币 |
| `back-expedition` | 远征背包 | back | `challenge_star_150` 成就 |

模型是与现有星芽一致的程序化简化造型，不是原 2D PNG 的逐件高精度复刻。

### 3. 具体商品 ID 驱动外观

`src/v3/look-adapter.js` 现在优先保留已建模的正式 ID：

- 戴 `crown-cards` 就显示全卡王冠，不再被替换成历史学士冠；
- 戴 `glass-star` 就显示星星眼镜，不再使用主题圆框眼镜；
- 穿 `top-robe` / `top-jacket`、装备 `back-halo` 等也都使用各自模型；
- 未建模的帽、眼镜、上衣、背饰才回退到当前学科替代件，并在 `resolutions` 中标记 `theme-fallback`；
- 未知 ID 安全回退，不白屏；
- 面具与眼镜互斥、空装扮主题套装和心情区间保持原规则。

### 4. 成就商品可以预览，但不能绕过解锁

未拥有的成就商品现在也能在伙伴页进入本页试穿：

- 试穿只写入页面内的 `tryOnMap`，不写 `companionOutfits`、不写存档、不进入云同步；
- 提示“试穿预览 · 达成成就后解锁”；
- 试穿标签为“试穿中 · 成就解锁”，不会显示成 0 金币；
- `buyLayer` / `buyLayers` 的 `item.achievement -> locked` 校验没有改动；
- 包含成就件的批量购买仍整单拒绝，不扣金币、不产生部分拥有权；
- 正式穿戴仍必须通过 `layerOwnedBy` 和原有校验。

### 5. 视觉修正

- 扩大全身、半身、头像取景的上边界，避免高王冠被裁切；
- 王冠抬高到帽兜之上，改为清晰的三尖冠；
- 五科冠使用五色宝石区分；
- 光环移到头顶；
- 披风和远征包向后移动，减少陷入身体；
- 背饰肩带限制在肩背范围，不再沿帽兜延伸到头顶。

## 五、补丁涉及的文件

已修改：

```text
src/v3/catalog.js
src/v3/wearables.js
src/v3/look-adapter.js
src/v3/state.js
src/packageQuiz/companion/companion.vue
package.json
```

新增：

```text
src/v3/item-mapping.js
scripts/export-xingya-mapping.js
scripts/test-node-loader.mjs
tests/xingya-item-mapping.test.js
tests/xingya-look-adapter.test.js
tests/xingya-wearables.test.js
tests/xingya-economy-boundary.test.js
```

`package.json` 只增加两个命令，没有新增第三方依赖：

```bash
npm run test:xingya
npm run mapping:xingya
```

## 六、冲突处理

如果最新 2.1.5 已修改同一文件，不要直接用旧文件覆盖。按以下语义合并：

1. **`wearables.js`**
   - 保留新版本已有的模型修复、材质和资源释放逻辑；
   - 合入 9 个正式 ID 的分支、`LEGACY_3D_ITEMS` 注册、长袍/夹克颜色和肩带修正。
2. **`look-adapter.js`**
   - 保留新版本的心情、主题别名、空装扮和互斥规则；
   - 关键是 `ITEM_MAP.has(formalId)` 时原样使用正式 ID；
   - 未支持商品必须保留显式 `theme-fallback`，不能静默冒充精确模型。
3. **`companion.vue`**
   - 只合并 `pickLayer` 中“未拥有成就件也调用 `addTryOn`”及对应提示；
   - 合并 `chipState` 的“试穿中 · 成就解锁”；
   - 不要改购买、穿戴、拥有权和云同步逻辑。
4. **`state.js`**
   - 若新版已有相机修复，优先保留新版；
   - 但要确保王冠和头顶光环不被裁切。
5. **`catalog.js` / `package.json`**
   - 不要覆盖五学科商品配置、价格或新版本脚本；只补本轮渲染元数据和测试命令。

## 七、已验证结果

在基线快照中：

```text
npm run test:xingya
19 tests / 19 passed

npm run build:h5
通过，包含 12602 题检查、uni build 和 PWA 产物

npm run build:mp-weixin
通过；产物未检出 Three.js / GLTFLoader / xingya-base，仍走旧 2D
```

浏览器实测：

- production H5；
- 路由 `#/packageQuiz/companion/companion`；
- 430×932 视口；
- 9 件均能通过正式商品 UI 进入“试穿中”；
- 无 `pageerror`；
- 独立只读审查结论为 PASS，无阻断问题。

这些结果只代表上述代码快照和浏览器环境，**不等于最新 2.1.5 已验证，也不等于 Android/iOS 真机已验收**。

## 八、构建注意事项

`build:mp-weixin` 会执行 `scripts/strip-quiz-assets.mjs`，可能移除 `src/static/quiz` 下的生成资源。接入 agent 应检查 `git status`，不要把这类生成资源删除误提交。

如工作区需要恢复题库生成资源，可执行：

```bash
npm run quiz:assets
```

或重新执行 H5 构建生成。只提交本轮有意修改的文件。

## 九、验收清单

- [ ] 最新源码中没有覆盖别人的 2.1.5 修复。
- [ ] 19 项星芽测试通过；如新增冲突合并测试，数量可增加但不得删除原断言。
- [ ] H5 构建通过。
- [ ] 小程序构建通过，且没有把 Three.js 带进小程序运行时。
- [ ] 9 件商品在正式伙伴页可试穿，模型 ID 与商品一致。
- [ ] 同槽替换会移除旧模型，连续切换不重建整个 canvas。
- [ ] 成就商品试穿后，刷新或重新进入不会变成已拥有。
- [ ] 成就商品不能用金币购买；批量购买含成就件时整单拒绝。
- [ ] 手机宽度无横向溢出，王冠和眼镜无明显遮挡，背饰侧面可见。
- [ ] 离开页面后 Three.js 场景正常释放，无明显内存增长。
- [ ] 如未做真机验证，在交付说明中明确写“真机未验证”，不要声称通过。

## 十、本轮不要擅自扩大的范围

- 不正式开放 `tool/badge` 槽；它们仍是主题预览，不是可购买、已拥有或已入存档商品。
- 不新增五学科成就 ID；5 枚徽章的获取条件需要策划另行定义。
- 不实现发型、发色、耳饰、面纹、嘴型、胡子、面具、下装、鞋、手套的 3D 化。
- 不把旧 PNG 分层直接叠到 GLB 上。
- 不做套装折扣、收集进度、数值加成或新的付费货币。
- 不替换答题页、结算页等其它头像入口。
- 不修改金币产出、成就进度、云同步和购买事务。

后续优先级可以放在 `hat-graduate`、`glass-round/square`、`back-pack` 等高频金币款，以及五学科商品正式进入经济体系所需的存档和成就设计；这些不属于本次接入的必须完成项。
