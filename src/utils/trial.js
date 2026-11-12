/**
 * trial.js — 未登录 7 天试用与「新增学习」门禁（纯本地可算，断网同样生效）
 *
 * 计数口径：按「出现过使用的自然日」计数，不按时钟差值。
 *   - 首次打开那天算第 1 天；第 8 个使用日起锁
 *   - 只有比「已计数日」更晚的自然日才 +1
 *   - 时钟回拨：日期不晚于已计数日 → 不计数、不减少
 *   - 时钟前跳超过 366 天视为异常日期 → 不计数、不推进水位（改时间既不延长也不缩短）
 *
 * 解锁口径：只看「当前有没有有效登录会话」，不落任何「曾登录 / 永久解锁」标记。
 *   登录 → 放行；登出 → 立即回到门禁（若已过 7 天）。本机数据不因登出清空或归档。
 *
 * 存储：独立键 ste_trial_v1，不进 cloudSync 的分层数据，避免污染合并逻辑。
 */

import { isLoggedIn } from './accountAuth'

const TRIAL_KEY = 'ste_trial_v1'
const TRIAL_DAYS = 7
const MAX_JUMP_DAYS = 366

function pad2(n) {
  return n < 10 ? '0' + n : String(n)
}

export function trialDayKey(now = new Date()) {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

function dayNumber(key) {
  const parts = String(key || '').split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return NaN
  return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000)
}

function readRecord() {
  try {
    const raw = uni.getStorageSync(TRIAL_KEY)
    if (!raw) return null
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!parsed || typeof parsed !== 'object' || !parsed.firstDay) return null
    const firstDay = String(parsed.firstDay)
    const countedDay = parsed.countedDay && String(parsed.countedDay) > firstDay
      ? String(parsed.countedDay)
      : firstDay
    return {
      v: 1,
      firstDay,
      countedDay,
      usedDays: Math.max(1, Number(parsed.usedDays) || 1)
    }
  } catch (e) {
    return null
  }
}

function writeRecord(rec) {
  try {
    uni.setStorageSync(TRIAL_KEY, JSON.stringify(rec))
  } catch (e) {
    /* 存储不可用时按第 1 天处理，不阻断使用 */
  }
}

function freshRecord(today) {
  return { v: 1, firstDay: today, countedDay: today, usedDays: 1 }
}

/** 记一次使用：首次打开建记录；新的自然日 +1；回拨与异常前跳都不动 */
export function touchTrial(now = new Date()) {
  const today = trialDayKey(now)
  const stored = readRecord()
  const rec = stored || freshRecord(today)
  if (stored) {
    const gap = dayNumber(today) - dayNumber(rec.countedDay)
    if (gap > 0 && gap <= MAX_JUMP_DAYS) {
      rec.countedDay = today
      rec.usedDays += 1
    }
  }
  writeRecord(rec)
  return rec
}

/** 只读判定：day = 第几个使用日；locked = 已过 7 天且当前无登录会话 */
export function getTrialInfo(now = new Date()) {
  const rec = readRecord() || freshRecord(trialDayKey(now))
  const loggedIn = isLoggedIn()
  const day = Math.max(1, rec.usedDays || 1)
  return {
    day,
    trialDays: TRIAL_DAYS,
    remain: Math.max(0, TRIAL_DAYS - day),
    locked: day > TRIAL_DAYS && !loggedIn,
    loggedIn,
    firstDay: rec.firstDay,
    countedDay: rec.countedDay
  }
}

export function isLearningLocked(now = new Date()) {
  return getTrialInfo(now).locked
}

/**
 * 唯一门禁入口：放行返回 true；被挡时弹登录门并返回 false。
 * 答题 / 闯关 / 冲刺 / 限时小卷的开始按钮都走这里。
 */
export function requireLearningAccess(now = new Date()) {
  if (!isLearningLocked(now)) return true
  const info = getTrialInfo(now)
  uni.showModal({
    title: '试用已结束',
    content: `${info.trialDays} 天试用已到期（第 ${info.day} 天）。登录后即可继续答题、闯关、冲刺和小卷；已收集的卡片、成就、历史记录与家长周报照旧可看，本机数据一条不动。`,
    confirmText: '去登录',
    cancelText: '稍后再看',
    success: (res) => {
      if (res.confirm) uni.switchTab({ url: '/pages/profile/profile' })
    }
  })
  return false
}
