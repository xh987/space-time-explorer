# 互斥规则 · 正式 v1 复验用

本文件是第一批 8 件的**设计契约**，不表示当前正式应用已经实现这些规则。当前主线的 `applyFaceConflicts` / `resolveFace` 只处理眼镜、面具、嘴和胡子，没有本批头饰的嫩芽或帽兜逻辑。

## 1. 总表

| ID | 槽位 | 戴帽时真正摘下当前装备 | 仅渲染隐藏 | 允许共存 |
|---|---|---|---|---|
| `hat-paper-boat` | `headwear` | 无 | `Sprout` | 眼镜、面具、耳饰、头发；仍需穿模复验 |
| `hat-magnifier` | `headwear` | 无 | `Sprout` | 同上 |
| `hat-hourglass` | `headwear` | 无 | `Sprout` | 同上 |
| `hat-rain-cloud` | `headwear` | 无 | `Sprout` | 同上 |
| `helm-diver` | `headwear` | `glasses`、`mask`、`ear` | `Sprout`、`hair` / `hairFront` / `hairBack`；胡子规则待 v1 | 不与上述被摘装备共存 |
| `hat-rocket` | `headwear` | 无 | `Sprout` | 眼镜、面具、耳饰、头发；仍需穿模复验 |
| `hat-lighthouse` | `headwear` | 无 | `Sprout` | 同上 |
| `hat-moon-cradle` | `headwear` | 无 | `Sprout` | 原则上允许耳饰；长耳饰必须逐件复验后决定是否局部避让 |

## 2. 帽兜与头饰

- 当前 `hat-hood` 与本批都属于 `headwear`：同槽替换，不能同时穿戴。
- 戴上本批任一件时，原 `headwear`（包括帽兜、旧王冠、学科帽）被替换；旧件仍保留在 `owned`。
- 若未来帽兜拆成独立 `hood` 槽，本批默认策略仍为 **`replace-hood`**：戴新帽时摘下帽兜，不做帽兜 + 帽子双层叠加。
- 卸下本批头饰不会自动把帽兜穿回。
- 帽兜厚度会改变头顶 / 头部表面，即使未来允许共存，也必须重新测量；本批不承诺叠戴。

## 3. 眼镜、面具、耳饰

### 普通 7 件

- 不主动清除 `glasses`、`mask`、`ear`。
- 但“允许共存”不等于“已通过所有组合”：高马尾、长耳线、全脸面具等仍要在 v1 上检查。
- 现有眼镜 ↔ 面具互斥继续有效，不能因新增头饰绕过。

### `helm-diver` 深海潜水盔

戴上 / 购买并穿上时：

1. 清空当前 `layers.glasses`；
2. 清空当前 `layers.mask`；
3. 清空当前 `layers.ear`；
4. 保留这些 ID 在 `companionOutfits.owned` 与成就授权中；
5. 按现有全脸面具 / 嘴 / 胡子规则处理连带冲突；但面具已先被清空时，需明确嘴 / 胡子的最终策略，不要依赖空面具再次触发；
6. 头发只在渲染层隐藏，**不清空 `layers.hair`**。

卸下头盔或换成非全罩头饰时：

- `Sprout` 与头发恢复可见；
- 被摘下的眼镜 / 面具 / 耳饰**不自动恢复**，避免覆盖用户后来的选择；
- 用户可从衣橱重新穿戴；
- 若用户在戴盔期间选择新的眼镜 / 耳饰，应按正式穿戴流程处理，不能被旧的“头盔已摘下”状态覆盖。

## 4. 试穿与批量购买

- 试穿使用与正式穿戴 / 购买相同的冲突解析。
- 试穿普通头饰时，不得临时删除正式存档中的眼镜 / 耳饰；只生成预览层和 `removed` / `hidden` 提示。
- 试穿潜水盔时，可在预览中隐藏 / 摘下眼镜、面具、耳饰，并提示“购买 / 穿戴后将自动摘下”；取消试穿后全部恢复为试穿前状态。
- 购买未拥有件只扣一次金币；`owned` 只追加新购件，不因冲突删除旧件。
- 批量购买按条目顺序解析，最终槽位与提示必须一致；成就型物品不能用金币购买。
- 云同步 / 旧档合并必须保留被清空的当前槽位与 `owned` 列表的区别；不要把“未穿戴”误判为“未拥有”。

## 5. 建议的数据结构（仅设计参考）

```json
{
  "slot": "headwear",
  "hood": "same-slot-replace",
  "hideNodes": ["Sprout"],
  "clearSlotsOnWear": [],
  "suppressVisualSlots": [],
  "restoreVisibilityOnRemove": ["Sprout"],
  "restoreClearedGearOnRemove": false
}
```

潜水盔：

```json
{
  "clearSlotsOnWear": ["glasses", "mask", "ear"],
  "suppressVisualSlots": ["hair"],
  "restoreVisibilityOnRemove": ["Sprout", "hair"],
  "restoreClearedGearOnRemove": false
}
```

未知 ID：拒绝应用本批规则，不改变 layers，避免云同步脏数据误摘装备。

参考实现：源设计仓库 `design/xingya-headwear-batch1/rules.mjs`；本交接包只携带机器可读参数，不把参考函数当作正式代码。
