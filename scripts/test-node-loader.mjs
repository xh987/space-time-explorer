// Node 直接运行正式项目的 ESM 源码时，补齐项目内省略的 .js 扩展名。
// 仅用于 node --test，不参与 uni-app 构建。
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const MOCK_MODULES = new Map([
  ['../nativeShell', 'export const isNativeShell = () => false\nexport const nativePlatform = () => \'web\'\n']
])

export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context)
  } catch (error) {
    if (MOCK_MODULES.has(specifier) && context.parentURL?.includes('/src/utils/appUpdate/')) {
      return { url: `data:text/javascript,${encodeURIComponent(MOCK_MODULES.get(specifier))}`, shortCircuit: true }
    }
    if (!specifier.startsWith('.') || /\.[a-z]+$/i.test(specifier)) throw error
    const candidate = new URL(`${specifier}.js`, context.parentURL)
    if (!existsSync(fileURLToPath(candidate))) throw error
    return nextResolve(candidate.href, context)
  }
}
