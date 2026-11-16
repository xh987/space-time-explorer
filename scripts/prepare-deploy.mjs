// 把 dist/build/h5 的构建产物同步到 deploy-site/，供 sites 发布使用。
// 发布沙箱会上传工程目录但排除 dist，所以发布产物必须在 deploy-site/ 里有一份副本。
import { cpSync, existsSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const projectRoot = join(here, '..')
const SRC = join(projectRoot, 'dist', 'build', 'h5')
const DEST = join(projectRoot, 'deploy-site')
const NEXT = join(projectRoot, '.deploy-site.next')
const PREV = join(projectRoot, '.deploy-site.prev')

if (!existsSync(join(SRC, 'index.html'))) {
  console.error('[prepare-deploy] 未找到 dist/build/h5/index.html，请先执行 npm run build:h5')
  process.exit(1)
}

// 先在影子目录完整拷贝，再两次 rename 替换：读者几乎看不到中间态，
// 中途失败则把上一份还原回去，deploy-site 始终有一份可用产物。
rmSync(NEXT, { recursive: true, force: true })
// macOS 的 .DS_Store 不进发布产物
// preserveTimestamps：保留源文件 mtime，否则每次发版全量文件时间戳都变，ETag / Last-Modified 跟着全变
try {
  cpSync(SRC, NEXT, {
    recursive: true,
    preserveTimestamps: true,
    filter: (src) => !src.endsWith('/.DS_Store')
  })
} catch (e) {
  rmSync(NEXT, { recursive: true, force: true })
  console.error('[prepare-deploy] 拷贝失败，deploy-site 未改动：', (e && e.message) || e)
  console.error('[prepare-deploy] 若有另一个 prepare-deploy 在同目录并发执行（影子目录 .deploy-site.next 冲突），本次即为安全失败：deploy-site 保持原样，请串行重试。')
  process.exit(1)
}

let hasPrev = false
try {
  if (existsSync(DEST)) {
    rmSync(PREV, { recursive: true, force: true })
    renameSync(DEST, PREV)
    hasPrev = true
  }
  renameSync(NEXT, DEST)
} catch (e) {
  try {
    if (hasPrev && !existsSync(DEST)) renameSync(PREV, DEST)
  } catch (e2) {
    /* 还原失败时保留 PREV 目录，人工可回滚 */
  }
  rmSync(NEXT, { recursive: true, force: true })
  console.error('[prepare-deploy] 替换失败，已保留上一份 deploy-site：', (e && e.message) || e)
  console.error('[prepare-deploy] 若有另一个 prepare-deploy 在同目录并发执行（影子目录 .deploy-site.next/.deploy-site.prev 冲突），本次即为安全失败：deploy-site 保持原样，请串行重试。')
  process.exit(1)
}
if (hasPrev) {
  // 此时 deploy-site 已是新产物，清理上一版失败只告警，不判部署失败
  try {
    rmSync(PREV, { recursive: true, force: true })
  } catch (e) {
    console.warn('[prepare-deploy] 旧产物清理失败，deploy-site 已更新，可稍后手动删除', PREV, (e && e.message) || e)
  }
}

const entries = readdirSync(DEST)
console.log(`[prepare-deploy] 已同步 ${entries.length} 项 -> ${DEST}`)
for (const e of entries) console.log('  -', e)
