# 旅途收藏 · 100件3D资产最终包

日期：2026-12-19。目录与名称已对照 `src/data/collectibles.js`；五科各20件。**100/100资产生产完成，不代表玩家拥有100件，也不代表已接入App或完成真机性能验收。**

## 数量

- 藏品：**100件**；GLB **100个**、256×256列表 WebP **100张**、768×768详情 WebP **100张**，共300个藏品资源文件。
- 学科：历史、地理、道德与法治、生物、化学各20件。
- 稀有度：普通50、稀有35、史诗5、传说5、神话5。
- 合计 **429,598 三角面**；GLB **42,476,224 字节**，列表图 **764,002 字节**，详情图 **2,163,546 字节**。
- `display/`：**4个现有展示/状态模型**，各含GLB、512详情图、286列表图；不计入100、不计入学科进度或奖励。

## 目录

```text
collectibles/<subject>/models/<id>.glb
collectibles/<subject>/list-256/<id>.webp
collectibles/<subject>/detail-768/<id>.webp
display/                         # 4个展示/状态GLB+双尺寸图、独立清单和v1.1来源参数
mappings/B01.json ... B10.json   # 各批完整mapping、介绍、相机、support、flags
batches/batch-plan.json
manifest.json                    # 总清单：id/名称/学科/批次/面数/文件/字节/sha256/相机
manifest.csv                     # 开发筛选版（UTF-8 BOM）
validation-summary.json
SHA256SUMS.txt                   # 覆盖除自身外的全部包内文件
```

`subject` 为 `his/geo/mor/bio/che`。所有图片文件名均为藏品 id；`manifest.json` 的 `files` 是相对于包根的路径。

## 接入口径

1. 先判断真实 owned 状态，再请求对应 GLB/768；未获得不预取、不显示名称、编号、真实轮廓或模型。
2. 五列使用256 WebP，不创建实时3D列表；详情最多一个活动 GLB，退出释放资源。
3. GLB失败时回退768详情图，再回退旧版图和公共占位图。
4. 相机统一FOV35、yaw−18°、pitch+11°、roll0、aspect1、NDC角点fit0.78；**每件使用自己的 target/distance/position**，模型初始旋转0。
5. 各批 `support` 记录支架、底座、长部件、透明排序和文字贴图注意事项；`flags` 保留体积/设备复核提示。
6. 本包没有修改业务代码、依赖或锁文件。尚未进行低端Android、常用iOS、目标小程序的FPS、内存、弱网、透明排序和兼容性实测。

## 最终独立校验

- 100个 GLB 均重新解析二进制头、chunk、accessor 三角形数与内嵌 `collectibleId`，全部匹配总目录和批次 mapping。
- 300个藏品资源的 SHA256 与字节数逐项复算并匹配；200张 WebP 实际解码，尺寸与透明通道通过。
- 100项冻结相机字段检查通过。每批还完成过GLB磁盘回读渲染、逐节点TRS/矩阵/顶点和最终包围盒检查。
- 各批原始 validation/transform-check 保留在对应生产目录；本包 `mappings/` 保留完整资产记录。

## display 的准确含义

本包从既有 `xingya-collection-3d-v1.1` 收录约定的四个展示/状态资产：

| model | 用途 | 来源绑定 |
|---|---|---|
| `achievement` | 挑战三百星成就入口 | `challenge_star_300`，独立成就，不加入100件拥有进度 |
| `bamboo` | 竹简旧版精选展示 | 旧映射 `his-005` |
| `compass` | 指南针旧版精选展示 | 旧映射 `his-009` |
| `locked` | 通用“未发现”锁定状态 | `__locked_generic_seal__`，不绑定真实藏品 id |

每项均包含 `models/<model>.glb`、`detail-512/<model>.webp` 和 `list-286/<model>.webp`，并记录独立面数与SHA256。其相机、灯光和接入规则沿用 `display/source-render-params-v1.1.json` 与来源映射，**不套用本批100件的FOV/fit**。

`bamboo` 和 `compass` 是旧版展示模型，仅作 `display/` 参考；正式 `his-005`、`his-009` 以 `collectibles/his/` 内本次新生产的GLB和256/768图为准，两套文件不得互相覆盖。`locked` 不加载真实藏品模型或旧图，正式锁定UI仍应隐藏名称、编号与轮廓。

## 内容提醒

部分历史展板、元素/分子、pH色阶、周期表、工业装置与古代装置是教学示意，不承担精确科学数据、真实历史原件复刻、配方或操作指导。不要把贴图中的示意色块、问号、元素位置或装置管线当作可检索/可执行的学习内容。
