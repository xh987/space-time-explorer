# 星芽 v1：44件精确模型穿模/悬空分级审计

> **证据边界：本轮依据既有静态正式截图、35件总览、P1留存图、旧65件矩阵和少量源码交叉核对，不是44件全部重新渲染；真机和动态均未验证。**
> 结果 JSON 的 `ok=true`、`bytes`、截图文件名只说明执行/登记状态，**不等于视觉通过**。无法从现有角度判断的项目均标为“后续/补验”，不推定存在穿模。

## 一、范围与证据完整性

- 准确范围：五学科35件（history/geography/morality/biology/chemistry × headwear/glasses/top/back/tool/badge/bg）+ 9件 P1，共 **44件**。
- 未把旧65件矩阵中的38件旧候选混入；该矩阵也没有 `top-robe` / `top-jacket` 的独立记录，因此未借用其它旧件状态。
- `results-isolated.json` 登记 **110张**、`results-formal.json` 登记 **100张**学科单件截图；当前工作区实际留存均为 **0张**。本轮实际查看了35件总览、5张整套图、留存 UI、P1 单件/侧面图及转交包内验收图。
- 五学科总览能提供各件的独立3/4正面/头部证据，但不能替代缺失的正式 `side/head/bust` 原图，更不能证明背面、动态或真机表现。
- 新生成的裁切与联系表仅用于复核和索引，**不是重新渲染**：[五学科槽位联系表](item-contact-sheets/)、[35件总览](item-contact-sheets/subjects-contact-sheet.jpg)、[P1总览](item-contact-sheets/p1-contact-sheet.jpg)。

## 二、分级统计

| 分级 | 数量 | 含义 |
|---|---:|---|
| 必须修 | 7 | 已有图像支持压眼、明确悬空，或封闭帽顶与基础嫩芽共位穿出 |
| 可接受 | 24 | 当前固定站姿的可见正面/3-4角度基本贴合；侧视、动态、真机仍未验证 |
| 后续 | 13 | 背面/侧面/接触点/完整场景证据不足，需补验；不等于已发现穿模 |
| **合计** | **44** | 44条不缺 |

| 槽位 | 总数 | 必须修 | 可接受 | 后续 |
|---|---:|---:|---:|---:|
| 头饰 `headwear` | 8 | 6 | 0 | 2 |
| 眼镜 `glasses` | 6 | 1 | 5 | 0 |
| 上衣 `top` | 7 | 0 | 7 | 0 |
| 背饰 `back` | 8 | 0 | 2 | 6 |
| 手持 `tool` | 5 | 0 | 5 | 0 |
| 胸章 `badge` | 5 | 0 | 5 | 0 |
| 背景 `bg` | 5 | 0 | 0 | 5 |

## 三、必须修清单（7件）

### 青衿学士冠 `history-cap`

- 槽位：头饰；证据等级：中：独立3/4头部总览+整套正面；正式side/head单件图登记但缺失
- 问题与动作：帽顶与基础嫩芽共位，总览及整套正面均见嫩芽从封闭帽顶区域穿出；v1通用帽壳未见对应出芽孔或隐藏策略。需开孔/避让或显隐处理，并补侧视确认。
- 证据：[图1](../../design/xingya-v1-expression/item-contact-sheets/overview-headwear.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/subject-hat-sprout-detail.png)

### 经纬宽檐帽 `geography-hat`

- 槽位：头饰；证据等级：中：独立3/4头部总览+整套正面；正式side/head原图缺失
- 问题与动作：嫩芽从帽冠顶部区域穿出，与封闭帽顶存在共位/穿插；宽檐与帽兜的侧向关系也需复核。优先处理出芽孔/避让或显隐策略。
- 证据：[图1](../../design/xingya-v1-expression/item-contact-sheets/overview-headwear.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/subject-hat-sprout-detail.png)

### 明德贝雷帽 `morality-beret`

- 槽位：头饰；证据等级：中：独立3/4头部总览+整套正面；正式side/head原图缺失
- 问题与动作：嫩芽从贝雷帽顶区域穿出，存在帽顶与嫩芽共位/穿插；需做出芽孔、避让或显隐处理，并补侧视确认帽体与帽兜交界。
- 证据：[图1](../../design/xingya-v1-expression/item-contact-sheets/overview-headwear.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/subject-hat-sprout-detail.png)

### 萌芽观察帽 `biology-leafhat`

- 槽位：头饰；证据等级：中：独立3/4头部总览+整套正面；正式side/head原图缺失
- 问题与动作：基础嫩芽与帽顶自身叶片同时出现并共位，画面见多片叶子从帽顶区域叠穿；需区分基础嫩芽与帽饰叶片，做开孔/显隐和层次修正。
- 证据：[图1](../../design/xingya-v1-expression/item-contact-sheets/overview-headwear.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/subject-hat-sprout-detail.png)

### 元素贝雷帽 `chemistry-beret`

- 槽位：头饰；证据等级：中：独立3/4头部总览+整套正面；正式side/head原图缺失
- 问题与动作：嫩芽从贝雷帽顶区域穿出，与封闭帽顶共位；原子装饰本身可见，需处理出芽孔/避让或显隐，并补侧视确认帽体贴合。
- 证据：[图1](../../design/xingya-v1-expression/item-contact-sheets/overview-headwear.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/subject-hat-sprout-detail.png)

### 五科冠 `headwear-fivecrown`

- 槽位：头饰；证据等级：高：P1头部最近邻放大可见悬空宝石；无侧视/动态
- 问题与动作：近景可见左侧橙色宝石与冠圈之间有明显空隙，呈脱离/悬空状态，需移回冠体镶嵌位；同时补侧视确认嫩芽与冠圈交界。
- 证据：[图1](../../reports/dev/xingya-p1/单件-headwear-fivecrown.png) / [图2](../../design/xingya-v1-expression/item-contact-sheets/p1-headwear-fivecrown-sprout-nearest.png)

### 全三星镜 `glass-star`

- 槽位：眼镜；证据等级：高：P1头部近景清楚显示星角压眼；无侧视/动态
- 问题与动作：两侧星形镜框的下尖角覆盖瞳孔/眼部上缘，属于明确遮挡眼睛；需抬高或缩小星形镜面、调整瞳距/前倾，并补侧视与表情联动。
- 证据：[图1](../../reports/dev/xingya-p1/单件-glass-star.png) / [图2](../../design/xingya-v1-expression/item-contact-sheets/p1-glass-star-eyes-nearest.png)

## 四、44件完整表

“可接受”均仅限当前可见固定站姿；所有条目都仍需真机与动态验证。“后续”条目中的补验动作是验收要求，不是已确认缺陷。

| # | ID / 名称 | 槽位 | 分级 | 视觉结论 / 后续动作 | 证据与等级 |
|---:|---|---|---|---|---|
| 1 | `history-cap`<br>青衿学士冠 | 头饰 | **必须修** | 帽顶与基础嫩芽共位，总览及整套正面均见嫩芽从封闭帽顶区域穿出；v1通用帽壳未见对应出芽孔或隐藏策略。需开孔/避让或显隐处理，并补侧视确认。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-headwear.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/subject-hat-sprout-detail.png)；中：独立3/4头部总览+整套正面；正式side/head单件图登记但缺失 |
| 2 | `history-glasses`<br>史官明镜 | 眼镜 | **可接受** | 可见正面/3-4角度圆框位于双眼前方，未见明显压眼或脱离；镜腿、侧向贴合和动态未验证。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-glasses.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/history-face-detail.png)；中：3/4头部总览+整套正面放大；无现存正式侧视/head原图 |
| 3 | `history-robe`<br>青衿研学服 | 上衣 | **可接受** | 可见衣片、门襟和领口在当前站姿基本覆盖躯干，未见明显悬空；侧后摆、袖口穿插及动态未验证。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-top.jpg) / [图2](../../reports/dev/xingya-economy-p2/screenshots-formal/suit-history-all.png)；中：3/4半身总览+整套正面；无现存正式bust/side原图 |
| 4 | `history-scrollpack`<br>卷轴行囊 | 背饰 | **后续** | 后续：补正背/侧面及肩带特写。当前仅见背后绿色局部，无法判断包体与帽兜/后背的穿插、肩带连接和悬空。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-back.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/crops/history-back.png)；低至中：3/4全身仅露包体局部；正式side原图缺失 |
| 5 | `history-scroll`<br>山河卷轴 | 手持 | **可接受** | 3/4视图中卷轴下端靠近袖口/手部，未见可确认的完全脱手或明显穿臂；握持接触、侧视和动态仍需补验。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-tool.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/tools-detail-sheet.png)；中：3/4全身+正面局部放大；无手部特写/侧视 |
| 6 | `history-badge`<br>青铜时序徽 | 胸章 | **可接受** | 徽面完整，位于领口/胸前，当前角度未见明显离开衣面；侧面间隙、上衣搭配和动态未验证。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-badge.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/history-tool-badge-detail.png)；中：3/4胸像+正面局部；无侧视 |
| 7 | `history-bg`<br>编年史卷 | 背景 | **后续** | 后续：补完整场景的正/负视角与不同取景裁切，核对背景卷轴、远城元素的位置和遮挡；背景层不参与穿戴碰撞，不以人物穿模判定。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-bg.jpg)；低：总览小图可见背景元素，但无独立完整场景图 |
| 8 | `geography-hat`<br>经纬宽檐帽 | 头饰 | **必须修** | 嫩芽从帽冠顶部区域穿出，与封闭帽顶存在共位/穿插；宽檐与帽兜的侧向关系也需复核。优先处理出芽孔/避让或显隐策略。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-headwear.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/subject-hat-sprout-detail.png)；中：独立3/4头部总览+整套正面；正式side/head原图缺失 |
| 9 | `geography-glasses`<br>极光护目镜 | 眼镜 | **可接受** | 可见镜框位于眼部，未见明显遮挡瞳孔或悬离面部；宽镜腿/绑带的侧向贴合与动态未验证。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-glasses.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/geography-face-detail.png)；中：3/4头部总览+整套正面放大；无现存正式侧视/head原图 |
| 10 | `geography-jacket`<br>山河冲锋衣 | 上衣 | **可接受** | 当前正面/3-4视角的衣片、拉链和口袋基本贴合躯干，未见明显悬空；侧后与抬手动态未验证。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-top.jpg) / [图2](../../reports/dev/xingya-economy-p2/screenshots-formal/suit-geography-all.png)；中：3/4半身总览+整套正面；无现存正式bust/side原图 |
| 11 | `geography-backpack`<br>地形考察包 | 背饰 | **后续** | 后续：补正背/侧面和肩带特写。当前仅见蓝色包体侧缘，无法确认包体厚度、床卷与帽兜/后背的穿插或肩带连接。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-back.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/crops/geography-back.png)；低至中：3/4全身仅露包体侧缘；正式side原图缺失 |
| 12 | `geography-compass`<br>星轨罗盘 | 手持 | **可接受** | 罗盘在可见手部/袖口前方，当前画面未显示明确脱手；握持点被袖子遮挡，需补手部特写、侧视和动态。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-tool.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/tools-detail-sheet.png)；中：3/4全身+正面局部放大；无手部特写/侧视 |
| 13 | `geography-badge`<br>经纬探索徽 | 胸章 | **可接受** | 徽面完整并位于领口/胸前，当前角度未见明显悬空；侧面间隙和动态未验证。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-badge.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/geography-tool-badge-detail.png)；中：3/4胸像+正面局部；无侧视 |
| 14 | `geography-bg`<br>云海等高线 | 背景 | **后续** | 后续：补完整场景与移动/缩放取景，检查等高线、山体是否被人物或UI不当遮挡；背景层不参与穿戴碰撞。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-bg.jpg)；低：总览小图仅见部分等高线和山体；无独立完整场景图 |
| 15 | `morality-beret`<br>明德贝雷帽 | 头饰 | **必须修** | 嫩芽从贝雷帽顶区域穿出，存在帽顶与嫩芽共位/穿插；需做出芽孔、避让或显隐处理，并补侧视确认帽体与帽兜交界。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-headwear.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/subject-hat-sprout-detail.png)；中：独立3/4头部总览+整套正面；正式side/head原图缺失 |
| 16 | `morality-glasses`<br>思辨平光镜 | 眼镜 | **可接受** | 方形镜框位于眼部，正面放大时下缘接近瞳孔但未见明确遮住主要眼部；不作为已确认压眼，需补3/4侧视与表情联动。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-glasses.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/morality-face-detail.png)；中：3/4头部总览+低分辨率正面放大；无现存正式侧视/head原图 |
| 17 | `morality-vest`<br>议事员马甲 | 上衣 | **可接受** | 马甲前片在当前站姿与躯干/外套基本贴合，未见明显外飘；侧后结构、与基础外套层次及动态未验证。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-top.jpg) / [图2](../../reports/dev/xingya-economy-p2/screenshots-formal/suit-morality-all.png)；中：3/4半身总览+整套正面；无现存正式bust/side原图 |
| 18 | `morality-satchel`<br>倾听邮差包 | 背饰 | **后续** | 后续：补正背/侧面及肩带特写。当前只见帽兜后侧的棕色包体方块，无法判断包体是否悬空、穿入帽兜或肩带是否连接。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-back.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/crops/morality-back.png)；低：3/4全身仅见包体局部，肩带和背面不可见 |
| 19 | `morality-book`<br>明德手记 | 手持 | **可接受** | 手记下端与袖口/手部区域接近，未见明确完全悬浮；无手指握持结构，需补特写确认接触，并验证侧视和动态。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-tool.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/tools-detail-sheet.png)；中：3/4全身+正面局部放大；无手部特写/侧视 |
| 20 | `morality-badge`<br>天平责任徽 | 胸章 | **可接受** | 徽面和天平图形完整，位于领口/胸前，当前角度未见明显脱离；侧面间隙和动态未验证。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-badge.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/morality-tool-badge-detail.png)；中：3/4胸像+正面局部；无侧视 |
| 21 | `morality-bg`<br>晨光议事厅 | 背景 | **后续** | 后续：补完整场景与取景/UI叠加验证，检查议事厅拱架和立柱与人物的前后层次；背景层不参与穿戴碰撞。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-bg.jpg)；低：总览小图仅见局部拱架；无独立完整场景图 |
| 22 | `biology-leafhat`<br>萌芽观察帽 | 头饰 | **必须修** | 基础嫩芽与帽顶自身叶片同时出现并共位，画面见多片叶子从帽顶区域叠穿；需区分基础嫩芽与帽饰叶片，做开孔/显隐和层次修正。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-headwear.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/subject-hat-sprout-detail.png)；中：独立3/4头部总览+整套正面；正式side/head原图缺失 |
| 23 | `biology-goggles`<br>显微护目镜 | 眼镜 | **可接受** | 圆形护目镜位于眼部，当前正面未见明显压眼；绑带绕过头帽的侧面部分不可见，需补侧视和动态。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-glasses.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/biology-face-detail.png)；中：3/4头部总览+整套正面放大；无现存正式侧视/head原图 |
| 24 | `biology-coat`<br>细胞实验服 | 上衣 | **可接受** | 当前可见门襟、纽扣和衣身基本贴合躯干，未见明显外飘；侧后下摆、袖口及动态未验证。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-top.jpg) / [图2](../../reports/dev/xingya-economy-p2/screenshots-formal/suit-biology-all.png)；中：3/4半身总览+整套正面；无现存正式bust/side原图 |
| 25 | `biology-leafpack`<br>标本采集包 | 背饰 | **后续** | 后续：补正背/侧面、透明观察盒及肩带特写。当前仅见帽兜后的绿色局部，无法确认包体与后背/帽兜穿插或透明件层次。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-back.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/crops/biology-back.png)；低至中：3/4全身仅露包体侧缘；正式side原图缺失 |
| 26 | `biology-lens`<br>便携显微镜 | 手持 | **可接受** | 显微镜位于手/袖口附近，当前站姿未见可确认的完全漂浮；外形与袖口有重叠，需补手部/侧面特写判断是否穿臂并验证动态。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-tool.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/tools-detail-sheet.png)；中：3/4全身+正面局部放大；接触点被袖口遮挡 |
| 27 | `biology-badge`<br>叶脉观察徽 | 胸章 | **可接受** | 徽面和叶脉图形完整，位于领口/胸前，当前角度未见明显脱离；侧面间隙和动态未验证。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-badge.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/biology-tool-badge-detail.png)；中：3/4胸像+正面局部；无侧视 |
| 28 | `biology-bg`<br>温室标本墙 | 背景 | **后续** | 后续：补完整场景与不同取景，检查叶片/标本墙与人物的前后层次和边缘裁切；背景层不参与穿戴碰撞。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-bg.jpg)；低：总览小图仅见少量叶片；无独立完整场景图 |
| 29 | `chemistry-beret`<br>元素贝雷帽 | 头饰 | **必须修** | 嫩芽从贝雷帽顶区域穿出，与封闭帽顶共位；原子装饰本身可见，需处理出芽孔/避让或显隐，并补侧视确认帽体贴合。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-headwear.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/subject-hat-sprout-detail.png)；中：独立3/4头部总览+整套正面；正式side/head原图缺失 |
| 30 | `chemistry-goggles`<br>光谱护目镜 | 眼镜 | **可接受** | 圆形护目镜位于眼部，当前正面未见明显压眼；侧向绑带、透明镜片反光及表情联动未验证。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-glasses.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/chemistry-face-detail.png)；中：3/4头部总览+整套正面放大；无现存正式侧视/head原图 |
| 31 | `chemistry-robe`<br>星蓝实验袍 | 上衣 | **可接受** | 可见衣身、门襟和纽扣在当前站姿基本贴合，未见明显悬空；侧后下摆、袖口及动态未验证。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-top.jpg) / [图2](../../reports/dev/xingya-economy-p2/screenshots-formal/suit-chemistry-all.png)；中：3/4半身总览+整套正面；无现存正式bust/side原图 |
| 32 | `chemistry-flaskpack`<br>试剂收纳包 | 背饰 | **后续** | 后续：补正背/侧面及试剂管特写。当前仅见紫色包体局部，无法确认试剂管、包体与帽兜/后背的穿插及肩带连接。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-back.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/crops/chemistry-back.png)；低至中：3/4全身仅露包体侧缘；正式side原图缺失 |
| 33 | `chemistry-flask`<br>星光锥形瓶 | 手持 | **可接受** | 锥形瓶下端靠近手/袖口，当前画面未见明确完全脱手；透明瓶身与手部的穿插需特写、侧视和动态补验。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-tool.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/tools-detail-sheet.png)；中：3/4全身+正面局部放大；无手部特写/侧视 |
| 34 | `chemistry-badge`<br>元素周期徽 | 胸章 | **可接受** | 徽面和原子图形完整，位于领口/胸前，当前角度未见明显悬空；侧面间隙和动态未验证。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-badge.jpg) / [图2](../../design/xingya-v1-expression/item-contact-sheets/chemistry-tool-badge-detail.png)；中：3/4胸像+正面局部；无侧视 |
| 35 | `chemistry-bg`<br>光谱实验室 | 背景 | **后续** | 后续：补完整场景与不同取景，检查网格、实验装置和箭头的前后层次、裁切及UI遮挡；背景层不参与穿戴碰撞。 | [图1](../../design/xingya-v1-expression/item-contact-sheets/overview-bg.jpg)；低：总览小图仅见网格和局部装置；无独立完整场景图 |
| 36 | `crown-cards`<br>全卡王冠 | 头饰 | **后续** | 后续：补冠后/3/4侧视，确认冠圈与基础嫩芽茎、帽兜顶部的交界。当前正面宝石和冠体完整，未见明显压脸，但嫩芽接触处被冠体遮挡，不能据此判定无穿插。 | [图1](../../reports/dev/xingya-p1/单件-crown-cards.png) / [图2](../../design/xingya-v1-expression/item-contact-sheets/p1-crown-cards-head-crop.png)；中高：P1正面/3-4头部近景；无真正侧/背视，接触处遮挡 |
| 37 | `crown-atlas`<br>图鉴王冠 | 头饰 | **后续** | 后续：补冠后/3/4侧视，确认冠圈与嫩芽、帽兜顶部的穿插和悬缝。当前正面图鉴饰片与冠体完整，未见明显压脸。 | [图1](../../reports/dev/xingya-p1/单件-crown-atlas.png) / [图2](../../design/xingya-v1-expression/item-contact-sheets/p1-crown-atlas-head-crop.png)；中高：P1正面/3-4头部近景；无真正侧/背视，接触处遮挡 |
| 38 | `headwear-fivecrown`<br>五科冠 | 头饰 | **必须修** | 近景可见左侧橙色宝石与冠圈之间有明显空隙，呈脱离/悬空状态，需移回冠体镶嵌位；同时补侧视确认嫩芽与冠圈交界。 | [图1](../../reports/dev/xingya-p1/单件-headwear-fivecrown.png) / [图2](../../design/xingya-v1-expression/item-contact-sheets/p1-headwear-fivecrown-sprout-nearest.png)；高：P1头部最近邻放大可见悬空宝石；无侧视/动态 |
| 39 | `glass-star`<br>全三星镜 | 眼镜 | **必须修** | 两侧星形镜框的下尖角覆盖瞳孔/眼部上缘，属于明确遮挡眼睛；需抬高或缩小星形镜面、调整瞳距/前倾，并补侧视与表情联动。 | [图1](../../reports/dev/xingya-p1/单件-glass-star.png) / [图2](../../design/xingya-v1-expression/item-contact-sheets/p1-glass-star-eyes-nearest.png)；高：P1头部近景清楚显示星角压眼；无侧视/动态 |
| 40 | `top-robe`<br>长袍 | 上衣 | **可接受** | 紫色衣帽、门襟和纽扣在当前站姿基本贴合，未见明显前片悬空；侧后衣摆、与基础外套/袖子的层次及动态未验证。 | [图1](../../reports/dev/xingya-p1/单件-top-robe.png) / [图2](../../design/xingya-v1-expression/item-contact-sheets/p1-top-robe-acceptance.png)；中高：P1正面/3-4全身及验收图；无独立侧视/动态。旧65件矩阵无此ID记录 |
| 41 | `top-jacket`<br>夹克 | 上衣 | **可接受** | 橙色衣帽、翻领和口袋在当前站姿基本贴合，未见明显前片悬空；侧后、袖口穿插及动态未验证。 | [图1](../../reports/dev/xingya-p1/单件-top-jacket.png) / [图2](../../design/xingya-v1-expression/item-contact-sheets/p1-top-jacket-acceptance.png)；中高：P1正面/3-4全身及伙伴页截图；无独立侧视/动态。旧65件矩阵无此ID记录 |
| 42 | `back-cape`<br>披风 | 背饰 | **可接受** | 已有正面与后侧视角中，紫色披风贴合肩背方向，未见明显整体悬空或穿入躯干；领口/肩带连接、背面下摆和动态仍需补验。 | [图1](../../reports/dev/xingya-p1/单件-back-cape.png) / [图2](../../reports/dev/xingya-p1/侧面-back-cape.png)；中：P1正面/3-4+后侧视角；非完整正背/正侧，动态未验 |
| 43 | `back-halo`<br>光环 | 背饰 | **后续** | 后续：补真正侧/背视和当前提交版本近景，核对光环与嫩芽、帽顶的空间关系。光环悬浮本身按设计特征处理；留存图中褐色弧条与当前金色环几何描述不完全一致，需先排除版本/角度差异，不直接认定穿模。 | [图1](../../reports/dev/xingya-p1/单件-back-halo.png) / [图2](../../design/xingya-v1-expression/item-contact-sheets/p1-back-halo-head-crop.png)；中：P1正面/3-4头部可见环与弧条；缺少正侧/背视且存在版本外观待核 |
| 44 | `back-expedition`<br>远征背包 | 背饰 | **可接受** | 已有正面与后侧视角中，包体位于后背，未见明显整体悬空；包体上缘与帽兜的遮挡/穿插、肩带连接和侧面厚度仍需补验。 | [图1](../../reports/dev/xingya-p1/单件-back-expedition.png) / [图2](../../reports/dev/xingya-p1/侧面-back-expedition.png)；中：P1正面/3-4+后侧视角；非完整正背/正侧，动态未验 |

## 五、统一补验建议与风险

1. **帽/冠与嫩芽**：优先确定“真实开孔、避让、隐藏嫩芽或帽饰叶片分层”的统一策略；修后补正/侧/背和头部近景。`crown-cards`、`crown-atlas` 目前只是接触处被遮挡，不能直接写成已穿模。
2. **手持物**：现有3/4图可见袖口附近接触，但没有独立手指/掌根锚点；需补手部特写、正侧视及握持/摆臂动态。本批没有足够证据把任何手持件直接判为“无根”。
3. **背饰**：五学科背包仅露局部；`back-cape`、`back-expedition` 虽有后侧图，但不是完整正背/正侧。统一补背面、侧面、肩带和帽兜交界，再决定是否必须修。
4. **胸章**：5件均见完整徽面位于领口/胸前，因此按可见正面/3-4判可接受；侧视间隙、不同上衣搭配和动态仍需验证。
5. **背景**：5件均为背景层，不参与人物穿戴碰撞；列后续是因为缺少独立完整场景和不同取景，不是怀疑其“穿在身上”。
6. **真机与动态**：本轮未运行新渲染、未做 Android/iOS 真机、未验证表情/头发/摆臂/连续换装；所有“可接受”不得外推为动态或真机通过。

## 六、来源与机器可读结果

- 商品范围与名称：[商品映射.md](../../reports/dev/xingya-economy-p2/商品映射.md)（35件见第25–71行，P1九件见第73–87行）。
- 结果登记：[results-isolated.json](../../reports/dev/xingya-economy-p2/screenshots-formal/results-isolated.json)、[results-formal.json](../../reports/dev/xingya-economy-p2/screenshots-formal/results-formal.json)、[results-ui.json](../../reports/dev/xingya-economy-p2/screenshots-formal/results-ui.json)。
- 旧矩阵：[65件完成矩阵](../../design/xingya-old-batch1/65件完成矩阵.md)，仅作重合项核查，未引入38件旧候选。
- 机器可读明细：[items-audit.json](items-audit.json)。
