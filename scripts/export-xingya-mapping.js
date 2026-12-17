#!/usr/bin/env node
/** 导出只读商品映射：node --experimental-loader ./scripts/test-node-loader.mjs scripts/export-xingya-mapping.js [输出目录] */
import { register } from 'node:module'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

// 正式源码使用 uni-app/Vite 的省略扩展名导入；Node 导出脚本显式注册解析器。
register('./test-node-loader.mjs', pathToFileURL(fileURLToPath(new URL('.', import.meta.url))))
const { createItemMapping, mappingSummary } = await import('../src/v3/item-mapping.js')

const outputDir = path.resolve(process.argv[2] || 'reports/dev/xingya-economy-p1')
const rows = createItemMapping()
const summary = mappingSummary(rows)
await mkdir(outputDir, { recursive: true })

const columns = ['source', 'formalId', 'prototypeId', 'modelId', 'slot', 'name', 'price', 'achievement', 'achievementStatus', 'condition', 'renderStatus']
const escape = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`
const csv = [columns.join(','), ...rows.map((row) => columns.map((column) => escape(row[column])).join(','))].join('\n')
await writeFile(path.join(outputDir, '商品映射.csv'), `\uFEFF${csv}`)

const labels = {
  exact: '精确模型', 'theme-fallback': '同学科替代', 'not-3d': '暂无 3D', 'preview-only': '主题预览（非正式槽）',
  'empty-theme-preset': '空装扮主题套装', linked: '已绑定成就', coins: '金币', 'definition-needed': '待定义',
  'missing-definition': '零价格但缺成就', 'unknown-achievement': '成就 ID 不存在'
}
const table = (items) => items.map((row) => `| ${row.formalId || '—'} | ${row.prototypeId || '—'} | ${row.slot} | ${row.name} | ${row.price ?? '—'} | ${row.achievement || '—'} | ${labels[row.achievementStatus] || row.achievementStatus} | ${labels[row.renderStatus] || row.renderStatus} |`).join('\n')
const markdown = `# 星芽商品 / 经济 / 3D 映射

> 由 \`scripts/export-xingya-mapping.js\` 从正式 \`partnerItems.js\` 与原型 \`catalog.js\` 生成。价格和成就以正式注册表为唯一来源。

## 汇总

| 指标 | 数量 |
|---|---:|
| 总条目 | ${summary.total} |
| 正式商品 | ${summary.formal} |
| 五学科原型商品（尚未全部进入正式注册表） | ${summary.themePrototypeOnly} |
| 精确 3D 模型 | ${summary.exact} |
| 同学科替代 | ${summary.themeFallback} |
| 暂无 3D | ${summary.not3d} |
| 主题预览（tool/badge） | ${summary.previewOnly} |
| 已绑定真实成就 | ${summary.achievementLinked} |
| 成就定义待补 | ${summary.definitionNeeded} |

## 本轮 9 件精确模型

复用原正式 ID，不新增重复商品：\`crown-cards\`、\`crown-atlas\`、\`headwear-fivecrown\`、\`glass-star\`、\`back-cape\`、\`back-halo\`、\`back-expedition\`、\`top-robe\`、\`top-jacket\`。

## 五学科商品

| 正式 ID | 原型 ID | 槽位 | 名称 | 价格 | 成就 | 经济状态 | 3D 状态 |
|---|---|---|---|---:|---|---|---|
${table(rows.filter((row) => row.source === 'theme-prototype'))}

## 正式原版商品

| 正式 ID | 原型 ID | 槽位 | 名称 | 价格 | 成就 | 经济状态 | 3D 状态 |
|---|---|---|---|---:|---|---|---|
${table(rows.filter((row) => row.source === 'formal'))}

## 接入注意

1. \`tool/badge\` 尚未进入正式 15 槽及存档归一化，当前只是主题预览，不能作为已拥有或可购买商品。
2. 五学科的 5 枚徽章没有正式成就 ID；历史等“集齐 5 张卡”目前只是文案条件，需先决定对应的真实成就/套装奖励，再接入拥有权。
3. 其它 \`theme-fallback\` 商品在 H5 会显示同学科替代模型，这不代表该商品已完成独立 3D 化。
4. \`hair/hairColor/ear/face/mouth/beard/mask/bottom/shoes/gloves/bg\` 暂不把旧 PNG 叠到 GLB 上；小程序继续使用旧 PartnerAvatar。
`
await writeFile(path.join(outputDir, '商品映射.md'), markdown)
console.log(JSON.stringify(summary, null, 2))
console.log(outputDir)
