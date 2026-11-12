/**
 * 学习数据上报：开关、首次告知与上报参数（本地键，不进云同步四层）。
 * 关闭后：不入队、不发送、清空队列；本地统计（metrics）保留给应用内「数据统计」用。
 */
import { storage } from './cloudbase'

export const REPORT_ENABLED_KEY = 'ste_report_enabled'
export const REPORT_NOTICE_KEY = 'ste_report_notice_shown'

// 同源云数据库表：主键 id 冲突覆盖
export const COLLECT_TABLE = 'learning_collect'
// 双方约定的随机串，写入 payload.token 供 RLS/函数校验；空值 = 只攒不发
export const COLLECT_TOKEN = ''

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

export function hasSeenReportNotice() {
  try {
    const data = readRaw(REPORT_NOTICE_KEY)
    if (data && typeof data === 'object' && 'seen' in data) return parseBool(data.seen, false)
    return parseBool(data, false)
  } catch (e) {
    return false
  }
}

export function markReportNoticeSeen() {
  try {
    storage.setItem(REPORT_NOTICE_KEY, { seen: true })
  } catch (e) {
    /* 忽略 */
  }
}
