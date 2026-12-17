/**
 * 星芽基础模型版本选择。
 * 默认 v1；显式场景参数、URL `?xingyaBase=v2` 或本地开关 localStorage `xingyaBase=v2`
 * 才启用 v2。非法值一律回退 v1，正式用户路径不受影响。
 */

export const XINGYA_BASE_KEY = 'xingyaBase'
export const XINGYA_BASE_QUERY = 'xingyaBase'

/** 只接受 v1/v2，其余一律 v1。 */
export function normalizeBaseVersion(value) {
  return value === 'v2' ? 'v2' : 'v1'
}

function queryValue(search) {
  if (!search) return null
  try {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
    return params.get(XINGYA_BASE_QUERY)
  } catch (error) {
    return null
  }
}

/**
 * 纯函数：场景参数 > URL 查询 > 本地存储 > 默认 v1。
 * 显式传入非法查询值也按 v1 处理，不再回落到本地存储的 v2。
 */
export function resolveBaseVersion({ option, search, stored } = {}) {
  if (option !== undefined && option !== null && option !== '') return normalizeBaseVersion(option)
  const fromQuery = queryValue(search)
  if (fromQuery) return normalizeBaseVersion(fromQuery)
  return normalizeBaseVersion(stored)
}

/** 浏览器环境下的实际取值；Node 中调用会安全回落到 v1。 */
export function currentBaseVersion(options = {}) {
  let search = ''
  let stored = null
  try {
    search = globalThis.location?.search || ''
  } catch (error) {
    search = ''
  }
  try {
    stored = globalThis.localStorage?.getItem(XINGYA_BASE_KEY) || null
  } catch (error) {
    stored = null
  }
  return resolveBaseVersion({ option: options.baseVersion, search, stored })
}
