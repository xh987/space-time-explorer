#!/usr/bin/env node
/**
 * 小程序构建前清理 H5 分册资源：小程序走静态导入，不需要这些文件，
 * 留在 src/static 会把主包撑大。需要 H5 开发时重新执行 npm run quiz:assets。
 */
import { existsSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const target = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'src', 'static', 'quiz')
if (existsSync(target)) {
  rmSync(target, { recursive: true, force: true })
  console.log('[strip-quiz-assets] 已移除 src/static/quiz')
}
