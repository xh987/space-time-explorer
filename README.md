# 时空探险家 - 历史知识闯关小程序

> 基于 uni-app 开发的初中历史知识闯关小程序，支持微信小程序和 H5 双端运行。

## 项目简介

「时空探险家」是一款面向初中生的历史知识学习小程序，以"闯关探险"的形式让学习变得有趣。目前已开发七年级上册和七年级下册内容，涵盖从史前文明到明清时期的中国古代史。

## 功能特性

### 核心玩法
- **闯关模式**：每课3个关卡，通过答题解锁下一关
- **错题练习**：自动收集错题，针对性复习
- **知识图鉴**：解锁历史事件卡片，查看详细知识
- **历史时间轴**：按时间顺序浏览历史事件
- **签到系统**：每日签到获取奖励

### 数据管理
- **微信登录**：一键登录，数据云端同步
- **云开发存储**：使用微信云开发，换设备不丢失进度
- **自动备份**：游戏数据自动同步到云端

### 多册支持
- 七年级上册（第1-20课）：史前时期 → 三国两晋南北朝
- 七年级下册（第21-40课）：隋唐时期 → 明清时期
- 未来计划：八年级、九年级内容

## 技术栈

| 技术 | 说明 |
|------|------|
| uni-app | 跨端开发框架（Vue 3 + Vite） |
| Pinia | 状态管理 |
| 微信云开发 | 云函数 + 云数据库 |
| SCSS | 样式预处理 |

## 项目结构

```
space-time-explorer-uniapp/
├── src/
│   ├── components/          # 公共组件
│   ├── data/                # 题库数据
│   │   ├── history-grade7-complete.json    # 七上题库
│   │   └── history-grade7-lower.json       # 七下题库
│   ├── pages/               # 页面
│   │   ├── index/           # 首页
│   │   ├── game/            # 游戏页面
│   │   ├── result/          # 结果页面
│   │   ├── adventure-map/   # 探险地图
│   │   ├── volume-select/   # 册别选择
│   │   ├── profile/         # 个人中心
│   │   ├── cards/           # 知识图鉴
│   │   └── timeline/        # 历史时间轴
│   ├── stores/              # Pinia 状态管理
│   ├── utils/               # 工具函数
│   │   ├── questionLoader.js      # 题库加载
│   │   ├── knowledgeCards.js      # 知识卡片
│   │   ├── timelineData.js        # 时间轴数据
│   │   └── wxLogin.js             # 微信登录
│   ├── App.vue              # 应用入口
│   ├── main.js              # 主入口
│   ├── manifest.json        # 应用配置
│   └── pages.json           # 页面配置
├── cloudfunctions/          # 云函数
│   └── login/               # 登录云函数
├── dist/                    # 编译输出
└── package.json
```

## 快速开始

### 环境要求
- Node.js >= 18
- npm >= 9

### 安装依赖
```bash
npm install
```

### 开发模式

**H5 开发：**
```bash
npm run dev:h5
```

**微信小程序开发：**
```bash
npm run build:mp-weixin
```
编译后使用微信开发者工具导入 `dist/build/mp-weixin` 目录。

### 生产构建

```bash
# 微信小程序
npm run build:mp-weixin

# H5
npm run build:h5
```

## 微信云开发配置

### 1. 开通云开发
- 登录 [微信公众平台](https://mp.weixin.qq.com/)
- 进入小程序后台 → 开发与服务 → 云服务 → 云开发
- 创建环境，记录环境 ID

### 2. 配置环境 ID
修改以下文件中的环境 ID：
- `src/App.vue`
- `src/utils/wxLogin.js`
- `src/stores/index.js`

### 3. 创建数据库集合
在云开发控制台 → 数据库 → 创建集合 `users`

### 4. 部署云函数
```bash
# 编译后复制云函数到输出目录
Copy-Item -Path cloudfunctions -Destination dist/build/mp-weixin/cloudfunctions -Recurse -Force
```
在微信开发者工具中，右键 `cloudfunctions/login` → 上传并部署：云端安装依赖

### 5. 配置数据库权限
集合 `users` → 权限设置 → 所有用户可读，仅创建者可读写

## 数据说明

### 题库数据
- **七年级上册**：566 道选择题，覆盖第1-20课
- **七年级下册**：668 道选择题，覆盖第21-40课

### 关卡设计
- 每课 3 个关卡
- 每关 5-10 道题目
- 答对 60% 即可通关
- Boss 关卡（第3关）通关后解锁下一课

## 注意事项

1. **编译后需复制云函数**：每次运行 `npm run build:mp-weixin` 后，需手动将 `cloudfunctions/` 复制到 `dist/build/mp-weixin/`
2. **避免使用可选链**：Vue 模板中不要使用 `?.` 操作符，小程序编译后可能不兼容
3. **登录 API 限制**：`getUserProfile` 已废弃，当前版本仅获取 openId 完成登录

## 开源协议

MIT License

## 联系方式

如有问题或建议，欢迎提交 Issue。
