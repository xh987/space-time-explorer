# 星芽藏品改配饰 b4｜NEXT 剩余 12 件

## 批次结论

本批完成 `screening.csv` 中 b3 未选的全部 12 件 NEXT：9 发夹、2 背饰、1 手持。没有为覆盖六槽而新增不存在的头饰/耳饰/面饰候选，也没有新增槽位。

- 最大 GLB：726,916 B（<1 MiB）；最高 7,380 triangles。
- 12 张 176 RGBA WebP、12 张 430/375 PNG。
- 9 件发夹各 36/48/64 与 2×，共 54 个头像文件。
- 原藏品对照、联系表、四视角截图、items/fit 参数、兼容矩阵和抽样风险报告齐全。

## 必看

`qa/products-contact-final.jpg`、`qa/tryon-contact-final.jpg`、`qa/source-to-wear.jpg`、`qa/avatars-final.jpg`、`items.json`、`fit-parameters.json`、`compatibility-rules.json`、`candidates/SELECTION-B4.csv`、`qa/acceptance.json`。

## 内容审核门槛

- `cw4-clip-flag`（mor-007）只保留原旗面网格与原五星贴图，去除长旗杆，做透明圆角封装；没有重绘、改色或调整五星。**资产交付不等于合规通过；上架前必须审核最终角度、遮挡、商品展示和使用场景，未通过则不投放。建议价 0。**
- `his-017`、`mor-020` 为历史/官方主题内容复核项：不新增未经核实文字，不复制官方授予凭证或宣称官方认证。
- `mor-003`、`mor-013`、`mor-019` 仅作通用红心、团结彩珠、和平鸽主题设计，不宣称官方组织标识。
- `che-005` 不写 pH 数值、检测结论或真实比色映射；`bio-008` 无蜜蜂/蜂蜜流动/食用暗示；`geo-006` 不表达香味或食用；`his-009` 不提供导航功能。

## 贴合与施工

GLB 根节点已烘焙默认世界变换，坐标为 v1-normalized-avatar-root（脚底 0、高 4.15、+Z 正面、+X 角色左、Euler XYZ 弧度）。不要再次叠加 `rootPosition/rootRotation/rootScale`。

- 发夹：隐藏鸭嘴夹、薄软垫或随形背板，左侧/右侧锚点见 `fit-parameters.json`。hairClip 为建议新增独立层，不替换 hair/hairstyle。
- 背包：根位于背后负 Z，外观子组单独转向；双肩带、贴背软垫和固定提手。冰芯透明层需在移动端复核排序。
- 指南针：掌侧皮套与腕带式静态携带，不是手指骨骼握持，不做导航或敲击动作。
- 保留/删除 mesh、缩比、材质、连接件和实测包围盒已逐件写入 JSON。复杂徽章只对高面浮雕做简化，保留星、鸽翼、彩珠和绶带。

## 组合规则

同槽与 b2/b3/b4 全部对应商品互斥；发夹可与普通头饰、耳饰、眼镜、面具按例外共存。`helm-diver` 清空 glasses/mask/ear、隐藏 hair，并隐藏 hairClip；覆盖夹位的帽兜默认隐藏发夹，不删除拥有权。任何 mask 按 R1 卸 glasses，full 面具按 R2 清 mouth/beard，胡子 R3 不变。

背包与 bottom/shoes 无直接槽位冲突，但上衣、披风、长发和肩带必须测出衣深；手持与所有 tool 互斥。8 发色、发型和 8 裤鞋在本批只继承规则，未逐套加载 3D 模型，不能宣称全量实测。

## 验证边界

已查看默认黄帽/黄衣正面、45°、侧面，背包/手持加背视。头部 quiz/hero327 安全区自动检查为 0 越界；背饰/手持标为 not-applicable-full-body-slot。射线抽样会把封闭帽兜、头发和隐藏夹座接触计入，仅为风险索引，不是连续三角面碰撞证明。

未测：骨骼动画、手指握持、全部发型发色、全部旧头饰/眼镜/面具、披风与 alternate top、裤鞋、移动端和连续碰撞。当前正式 `PartnerAvatar.vue` 是 2D 分层组件，本包是 3D 设计验收图，不是其运行时截图。未修改正式 `src/` 商品配置，未 push。

## 复建

```bash
npm ci
npm run build
npm run serve  # 127.0.0.1:8854（若沿用 b4 副本请以 serve.mjs 实际端口为准）
node tools/produce.mjs
node tools/export-items.mjs
python3 tools/postprocess.py
python3 tools/produce-boards.py
node tools/probe-intersections.mjs
python3 tools/finalize.py
sha256sum -c SHA256SUMS.txt
```

注意：本目录实际验收端口为 **8853**；后续复制时应显式修改端口和 `/tmp` 渲染目录，避免覆盖。源 GLB 只带本批 12 件，原始素材包 SHA256 见 `items.json`。
