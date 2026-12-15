/**
 * trial.js — 未登录 7 天试用与「新增学习」门禁（纯本地可算，断网同样生效）
 *
 * 计数口径：按「出现过使用的自然日」计数，不按时钟差值。
 *   - 首次打开那天算第 1 天；第 8 个使用日起锁
 *   - 只数与「已计数日（= 见过的最大日期）」不同的日子：
 *       日期更晚 → 水位推进并 +1（隔了多久都只算 1 天，不会把老用户直接锁死）
 *       日期更早（回拨 / 冻结在旧日期）→ 水位不后退，但这次照常 +1，防止靠停在旧日期白嫖
 *   - 时钟回拨到已计数日之后不再重复计数；水位永远只向前
 *   - 已知限制：把日期精确冻结在「已计数日」当天时，客户端无法分辨是同日重开还是时钟停住，
 *     这条只能靠服务端时间兜底
 *
 * 解锁口径：只看「当前有没有有效登录会话」，不落任何「曾登录 / 永久解锁」标记。
 *   登录 → 放行；登出 → 立即回到门禁（若已过 7 天）。本机数据不因登出清空或归档。
 *
 * 存储：独立键 ste_trial_v1，不进 cloudSync 的分层数据，避免污染合并逻辑。
 */

import { isLoggedIn } from './accountAuth'
import { getLocalDateKey } from './localDate'
import { isStandaloneMode } from './standalone'

const TRIAL_KEY = 'ste_trial_v1'
const TRIAL_DAYS = 7

export function trialDayKey(now = new Date()) {
  return getLocalDateKey(now)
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

/** 记一次使用：首次打开建记录；新自然日 +1；回拨 / 停在旧日期也照常 +1；水位只向前 */
export function touchTrial(now = new Date()) {
  const today = trialDayKey(now)
  const stored = readRecord()
  const rec = stored || freshRecord(today)
  if (stored) {
    const gap = dayNumber(today) - dayNumber(rec.countedDay)
    if (gap > 0) {
      // 正常换天（含很久没来）：水位推进，只 +1，不再按天数差一刀切记满
      rec.countedDay = today
      rec.usedDays += 1
    } else if (gap < 0) {
      // 回拨 / 冻结在旧日期：水位不后退，但这次使用照常计数，避免靠停在旧日期白嫖
      rec.usedDays += 1
    }
  }
  writeRecord(rec)
  return rec
}

/** 只读判定：day = 第几个使用日；locked = 已过 7 天且当前无登录会话（单机模式永不锁定） */
export function getTrialInfo(now = new Date()) {
  const rec = readRecord() || freshRecord(trialDayKey(now))
  const loggedIn = isLoggedIn()
  const day = Math.max(1, rec.usedDays || 1)
  return {
    day,
    trialDays: TRIAL_DAYS,
    remain: Math.max(0, TRIAL_DAYS - day),
    locked: !isStandaloneMode() && day > TRIAL_DAYS && !loggedIn,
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
 * options.onBlocked：用户选择「稍后再看」后执行（地图页/答题页用来退回上一页），
 * 选择「去登录」时不再回调，避免与 switchTab 抢导航。
 */
export function requireLearningAccess(now = new Date(), options = {}) {
  if (!isLearningLocked(now)) return true
  const info = getTrialInfo(now)
  uni.showModal({
    title: '试用已结束',
    content: `${info.trialDays} 天试用已到期（第 ${info.day} 天）。登录后即可继续答题、闯关、冲刺和小卷；已收集的卡片、成就、历史记录与家长周报照旧可看，本机数据一条不动。`,
    confirmText: '去登录',
    cancelText: '稍后再看',
    success: (res) => {
      if (res && res.confirm) {
        uni.switchTab({ url: '/pages/profile/profile' })
        return
      }
      if (options && typeof options.onBlocked === 'function') options.onBlocked()
    }
  })
  return false
}
