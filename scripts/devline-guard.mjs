// 开发线护栏：发版链命令只允许在稳定线分支上执行。
// 稳定线 = master / release/* / hotfix/*；develop 与功能分支一律拒绝，
// 避免开发线误跑 publish:prep 覆盖 deploy-site、或跑 publish:verify 拿开发产物比线上。
import { spawnSync } from 'node:child_process'

const ALLOWED = /^(master$|release\/|hotfix\/)/
const command = process.argv[2] || 'publish'
const r = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' })
const branch = (r.stdout || '').trim() || '(unknown)'

if (!ALLOWED.test(branch)) {
  console.error(`[devline-guard] 拒绝执行 ${command}：当前分支 ${branch} 不是稳定线`)
  console.error('[devline-guard] 稳定线才允许发版链；开发线本地验证请用 npm run dev:h5 或 npm run build:h5 + npm run serve:dev')
  process.exit(1)
}
