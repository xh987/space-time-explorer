// package.json 的 publish:verify 从工程根执行 `node deploy-kit/verify-online.mjs`。
// 真正的线上验收实现在工作区根的 deploy-kit/verify-online.mjs，本文件只转发参数与退出码。
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const target = join(HERE, '..', '..', '..', 'deploy-kit', 'verify-online.mjs')

if (!existsSync(target)) {
  console.error(`[verify] 未找到验收实现：${target}`)
  process.exit(1)
}

const r = spawnSync(process.execPath, [target, ...process.argv.slice(2)], { stdio: 'inherit' })
process.exit(r.status === null ? 1 : r.status)
