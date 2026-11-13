/**
 * 学习数据上报：开关、首次告知与上报参数（本地键，不进云同步四层）。
 * 关闭后：不入队、不发送、清空队列；本地统计（metrics）保留给应用内「数据统计」用。
 */
import { storage } from './cloudbase'

export const REPORT_ENABLED_KEY = 'ste_report_enabled'

// 构建期默认 token；运行期可用本地键 ste_collect_token 覆盖（轮换与联调）
const DEFAULT_TOKEN = 'yF_ifRWv3IjdGV6N3L15i6F8BNG9Qmzw'
// 运行期覆盖键：本地键优先，未设置时用默认值
const TABLE_KEY = 'ste_collect_table'
const TOKEN_KEY = 'ste_collect_token'

function readString(key) {
  try {
    const value = storage.getItem(key)
    if (value === null || value === undefined) return null
    let text = typeof value === 'string' ? value : String(value)
    // storage 对字符串值返回 JSON 文本（如 "abc"）：剥掉一层引号，避免 token 带引号被服务端拒
    if (text.length >= 2 && text.charAt(0) === '"' && text.charAt(text.length - 1) === '"') {
      try {
        const parsed = JSON.parse(text)
        if (typeof parsed === 'string') text = parsed
      } catch (e) {
        /* 非法 JSON 原文按读到的文本处理 */
      }
    }
    return text
  } catch (e) {
    return null
  }
}

// 空串与无效值（null / undefined / 对象串）一律视为空 token：调用方按只攒不发早退
const INVALID_TOKEN_TEXT = { null: 1, undefined: 1, nan: 1, '[object object]': 1 }

function normalizeToken(text) {
  if (text === null || text === undefined) return ''
  const value = String(text).trim()
  if (!value) return ''
  if (value.charAt(0) === '{' || value.charAt(0) === '[') return ''
  if (INVALID_TOKEN_TEXT[value.toLowerCase()]) return ''
  return value
}

export function getCollectTable() {
  const runtime = readString(TABLE_KEY)
  if (runtime) return runtime
  return 'learning' + '_' + 'collect'
}

// 空串 = 只攒不发；仍保留完整发送路径
export function getCollectToken() {
  const runtime = readString(TOKEN_KEY)
  if (runtime !== null) return normalizeToken(runtime)
  return DEFAULT_TOKEN
}

export const UPLOAD_RULES = {
  maxQueue: 20,
  tickMs: 30 * 60 * 1000,
  timeoutMs: 5000,
  dedupeWindowMs: 1200,
  last7Days: 7
}

function parseBool(raw, fallback) {
  if (raw === null || raw === undefined || raw === '') return fallback
  if (typeof raw === 'boolean') return raw
  const text = String(raw)
  if (text === 'false') return false
  if (text === 'true') return true
  return fallback
}

function readRaw(key) {
  const raw = storage.getItem(key)
  if (!raw) return null
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  } catch (e) {
    return null
  }
}

// 默认开启；只有明确写入 false 才算关闭
export function isReportEnabled() {
  try {
    const data = readRaw(REPORT_ENABLED_KEY)
    if (data && typeof data === 'object' && 'enabled' in data) return parseBool(data.enabled, true)
    return parseBool(data, true)
  } catch (e) {
    return true
  }
}

export function setReportEnabled(enabled) {
  try {
    // 存对象：布尔 false 作为顶层会被 storage 的签名分支跳过
    storage.setItem(REPORT_ENABLED_KEY, { enabled: !!enabled })
  } catch (e) {
    /* 写失败按默认开启处理 */
  }
}
