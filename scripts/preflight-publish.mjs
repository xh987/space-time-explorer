// 手册 Step 3 引用的 scripts/preflight-publish.mjs。
// 只做转发：真正的 14 项自检实现在工作区根的 deploy-kit/preflight-check.mjs，
// 本文件不复制检查逻辑，子进程退出码原样透传。
//   node scripts/preflight-publish.mjs
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const target = join(HERE, '..', '..', '..', 'deploy-kit', 'preflight-check.mjs')

if (!existsSync(target)) {
  console.error(`[preflight] 未找到自检实现：${target}`)
  process.exit(1)
}

const r = spawnSync(process.execPath, [target, ...process.argv.slice(2)], { stdio: 'inherit' })
process.exit(r.status === null ? 1 : r.status)
