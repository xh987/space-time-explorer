# 星芽裤鞋 · 首批 4 裤 4 鞋

面向 v1 单网格星芽的程序化 3D 裤鞋设计交接包。不是旧 PNG 贴片，也不是已上架商品。

## 先看

- [八件商品总览](qa/eight-items-contact-sheet.png)
- [全身试穿总览](qa/full-contact-sheet.png)
- [裤鞋贴合总览](qa/lower-contact-sheet.png)
- [集成说明](INTEGRATION.md)
- [机器可读清单](items.json)
- [贴合参数表](parameters/fit-parameters.csv)

## 每件规格

- GLB：identity 命名根，normalized v1 坐标，单件 1,452–6,208 三角面。
- 商品图：176×176 透明 PNG；另有 176×176 米色 WebP。
- 试穿：完整角色与下半身特写，各有 430×430、375×375。
- 评审：700px 透明单品图、正/侧/背 QA、4 组交叉搭配。
- 不生成头部 36/48/64 单件头像；完整形象缓存必须包含 `bottom/shoes`。

## 商品

旧 ID：`bot-pants`、`bot-cargo`、`shoe-sneaker`、`shoe-boot`、`shoe-tall`。  
新增设计 ID：`b7-bottom-cloud-jogger`、`b7-bottom-star-shorts`、`b7-shoe-orbit-runner`。

旧价格仅记录目录事实；新增价格仅为建议。未修改正式商品配置，未改基础模型，未做发色。

## 重要

直接加载 GLB 后不要再叠加位移/旋转/缩放。短裤、低帮鞋和靴子还需要运行时 UV 裤/靴区域重染，否则会露出原长裤或旧靴；顺序、颜色和 mask 见 [INTEGRATION.md](INTEGRATION.md)。

本包完成的是静态设计渲染与资产校验。应用内槽位注册、全部上衣组合、真机、动画和头像 CDN 缓存仍需开发接入后验收。
