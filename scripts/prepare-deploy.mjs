// 把 dist/build/h5 的构建产物同步到 deploy-site/，供 sites 发布使用。
// 发布沙箱会上传工程目录但排除 dist，所以发布产物必须在 deploy-site/ 里有一份副本。
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const projectRoot = join(here, '..')
const SRC = join(projectRoot, 'dist', 'build', 'h5')
const DEST = join(projectRoot, 'deploy-site')

if (!existsSync(join(SRC, 'index.html'))) {
  console.error('[prepare-deploy] 未找到 dist/build/h5/index.html，请先执行 npm run build:h5')
  process.exit(1)
}

rmSync(DEST, { recursive: true, force: true })
mkdirSync(DEST, { recursive: true })
// macOS 的 .DS_Store 不进发布产物
cpSync(SRC, DEST, {
  recursive: true,
  filter: (src) => !src.endsWith('/.DS_Store') && src !== '.DS_Store'
})

const entries = readdirSync(DEST)
console.log(`[prepare-deploy] 已同步 ${entries.length} 项 -> ${DEST}`)
for (const e of entries) console.log('  -', e)

// 版本清单与 SW 必须短缓存：原来 version.json 是 max-age=86400 且无 ETag，
// 发版后最长一天内页面都看不到新包；这里随产物带一份 _headers（Netlify/Cloudflare Pages 口径），
// 其它托管方式需在控制台按同样规则配置。
const HEADERS = [
  '/version.json',
  '  Cache-Control: no-cache, max-age=0, must-revalidate',
  '',
  '/sw.js',
  '  Cache-Control: no-cache, max-age=0, must-revalidate',
  '',
  '/index.html',
  '  Cache-Control: no-cache, max-age=60',
  '',
  '/assets/*',
  '  Cache-Control: public, max-age=31536000, immutable',
  ''
].join('\n')
writeFileSync(join(DEST, '_headers'), HEADERS, 'utf8')
console.log('[prepare-deploy] + _headers（version.json / sw.js no-cache）')
