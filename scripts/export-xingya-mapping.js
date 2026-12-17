#!/usr/bin/env node
/** 导出只读商品映射：node --experimental-loader ./scripts/test-node-loader.mjs scripts/export-xingya-mapping.js [输出目录] */
import { register } from 'node:module'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

// 正式源码使用 uni-app/Vite 的省略扩展名导入；Node 导出脚本显式注册解析器。
register('./test-node-loader.mjs', pathToFileURL(fileURLToPath(new URL('.', import.meta.url))))
const { createItemMapping, mappingSummary } = await import('../src/v3/item-mapping.js')
const { ALL_ITEMS } = await import('../src/v3/catalog.js')
const { SUBJECT_SUITS } = await import('../src/utils/subjectSuits.js')

const outputDir = path.resolve(process.argv[2] || 'reports/dev/xingya-economy-p2')
const rows = createItemMapping()
const summary = mappingSummary(rows)
await mkdir(outputDir, { recursive: true })

const columns = ['source', 'formalId', 'prototypeId', 'modelId', 'slot', 'name', 'price', 'achievement', 'achievementStatus', 'condition', 'renderStatus', 'accessStatus']
const escape = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`
const csv = [columns.join(','), ...rows.map((row) => columns.map((column) => escape(row[column])).join(','))].join('\n')
await writeFile(path.join(outputDir, '商品映射.csv'), `\uFEFF${csv}`)

const labels = {
  exact: '精确模型', 'theme-fallback': '同学科替代', 'not-3d': '暂无 3D', 'preview-only': '主题预览（非正式槽）',
  'formal-catalog': '金币正式商品', 'prototype-only': '五学科原型（未进正式目录）',
  achievement: '成就解锁', 'suit-unlock': '套装解锁',
  linked: '已绑定成就', coins: '金币', 'definition-needed': '待定义',
  'missing-definition': '零价格但缺解锁来源', 'unknown-achievement': '成就 ID 不存在',
  'empty-theme-preset': '空装扮学科橱窗',
}
const table = (items) => items.map((row) => `| ${row.formalId || '—'} | ${row.prototypeId || '—'} | ${row.slot} | ${row.name} | ${row.price ?? '—'} | ${row.achievement || '—'} | ${labels[row.achievementStatus] || row.achievementStatus} | ${labels[row.renderStatus] || row.renderStatus} | ${labels[row.accessStatus] || row.accessStatus || '—'} |`).join('\n')

const themeIds = new Set(ALL_ITEMS.map((item) => item.id))
const themeRows = rows.filter((row) => themeIds.has(row.formalId))
const p1Ids = new Set([
  'crown-cards', 'crown-atlas', 'headwear-fivecrown', 'glass-star',
  'top-robe', 'top-jacket', 'back-cape', 'back-halo', 'back-expedition'
])
const p1Rows = rows.filter((row) => p1Ids.has(row.formalId))
const otherFormalRows = rows.filter((row) => row.source === 'formal' && !themeIds.has(row.formalId) && !p1Ids.has(row.formalId))

const suitLines = SUBJECT_SUITS.map((suit) => `- **${suit.name}**：称号「${suit.title}」、收藏册 \`${suit.frameClass}\` 边框、背景 \`${suit.backgroundId}\`；集齐 ${suit.pieceIds.length} 件金币件 + 成就 \`${suit.achievementId}\`（徽章 \`${suit.badgeId}\`）。`).join('\n')

const markdown = `# 星芽商品 / 经济 / 3D 映射

> 由 \`scripts/export-xingya-mapping.js\` 从正式 \`partnerItems.js\`、\`v3/catalog.js\` 与 \`subjectSuits.js\` 生成。价格和成就以正式注册表为唯一来源。
>
> **2026-12-17 口径**：五学科 35 个原型 ID 已直接升格为正式商品 ID，不另造身份。25 件衣帽/背饰/手持走金币（衣帽/背饰 180–260，手持 120）；5 枚徽章绑定现有「学科制霸」成就，不单卖；5 个背景不单卖，集满本科 6 件后解锁；集齐一科另给学科称号与收藏册边框。

## 汇总

| 指标 | 数量 |
|---|---:|
| 总条目 | ${summary.total} |
| 正式商品 | ${summary.formal} |
| 仅原型（未进正式注册表） | ${summary.themePrototypeOnly} |
| 精确 3D 模型 | ${summary.exact} |
| 同学科替代 | ${summary.themeFallback} |
| 暂无 3D | ${summary.not3d} |
| 主题预览（tool/badge 旧口径） | ${summary.previewOnly} |
| 仅原型接入 | ${summary.prototypeOnly} |
| 已绑定真实成就 | ${summary.achievementLinked} |
| 成就定义待补 | ${summary.definitionNeeded} |
| 获取方式：成就解锁 | ${summary.accessAchievement} |
| 获取方式：套装解锁 | ${summary.suitUnlock} |
| 获取方式：金币正式目录 | ${summary.formalCatalog} |

## 五学科套装（5 科 × 7 件 = 35 个正式 ID）

${suitLines}

### 35 件明细

| 正式 ID | 原型 ID | 槽位 | 名称 | 价格 | 成就 | 经济状态 | 3D 状态 | 获取方式 |
|---|---|---|---|---:|---|---|---|---|
${table(themeRows)}

## 本轮 9 件 P1 精确模型（沿用原正式 ID）

\`crown-cards\`、\`crown-atlas\`、\`headwear-fivecrown\`、\`glass-star\`、\`back-cape\`、\`back-halo\`、\`back-expedition\`、\`top-robe\`、\`top-jacket\`。

| 正式 ID | 原型 ID | 槽位 | 名称 | 价格 | 成就 | 经济状态 | 3D 状态 | 获取方式 |
|---|---|---|---|---:|---|---|---|---|
${table(p1Rows)}

## 其它正式商品（原有衣橱/成就件）

| 正式 ID | 原型 ID | 槽位 | 名称 | 价格 | 成就 | 经济状态 | 3D 状态 | 获取方式 |
|---|---|---|---|---:|---|---|---|---|
${table(otherFormalRows)}

## 接入说明

1. 35 个学科 ID 已进入 \`WARDROBE_SLOTS\`（新增 \`tool\`/\`badge\` 两槽，共 17 槽）、存档归一化白名单、购买/穿戴事务与 \`look-adapter\` 精确映射；未拥有件在伙伴页可试穿预览，但徽章与背景在经济层返回 \`locked\`，不能金币购买。
2. 5 枚徽章复用现有学科制霸成就 \`subject_history/geography/morality/biology/chemistry\`（由 \`ATLAS_SUBJECTS\` 生成），不新造成就或数值。
3. 5 个背景由 \`subjectSuits.js\` 的 \`suitProgress().complete\`（5 金币件 + 徽章）派生拥有权，不写存档字段；集齐同时解锁称号 \`suit:<subject>\`（\`cardTitle.js\`）与收藏册 \`suit-frame-<subject>\` 边框。
4. 主舞台与放大预览均挂 \`Xingya3DAvatar\`，试穿态（含未购的徽章/背景）经 \`previewLayers\` 实时反映；答题页等小尺寸场景按 \`visibility\`（head/bust/full）裁切，手持与背饰在小档可能不显示。
5. 其它 \`theme-fallback\` 商品在 H5 显示同学科替代模型，这不代表该商品已独立 3D 化；旧 PNG 配饰不叠加到 GLB 上。小程序端仍走旧 PartnerAvatar，本轮未改动未验证。
`

await writeFile(path.join(outputDir, '商品映射.md'), markdown)
console.log(JSON.stringify(summary, null, 2))
console.log(outputDir)
