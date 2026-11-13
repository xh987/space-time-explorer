/**
 * dayRollover.js — 本地自然日切换的广播器。
 *
 * 解决两类「跨天不刷新」：
 *   1. 应用整夜挂在前台不重启：本地 0 点用定时器触发；
 *   2. 应用被挂起/切后台，定时器不跑：回到前台或页面可见时补一次比较。
 *
 * 只做「日期键变了」的判定与广播，不清零任何业务字段；
 * 各业务模块（伙伴次数、收藏、每日一题等）订阅后自行按日结算。
 * 日期键唯一来源是 utils/localDate.js，写入与比较同源。
 */
import { getLocalDateKey, msUntilNextLocalMidnight } from './localDate'

const listeners = new Set()
let timer = null
let lastKey = ''
let started = false

function schedule() {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    checkLocalDayChange()
  }, msUntilNextLocalMidnight())
}

/**
 * 比较当前本地日与上次记录的本地日；变化则广播。
 * @returns {string} 当前本地日键
 */
export function checkLocalDayChange(now) {
  const key = getLocalDateKey(now)
  if (!key) return lastKey
  const prev = lastKey
  if (!lastKey) {
    lastKey = key
    schedule()
    return key
  }
  if (key !== lastKey) {
    lastKey = key
    listeners.forEach((fn) => {
      try { fn({ today: key, prev }) } catch (e) { /* 订阅方异常不影响其它订阅 */ }
    })
    schedule()
    return key
  }
  // 时区/手动改时间后可能立刻出现新日期，重排定时器到新的 0 点
  schedule()
  return key
}

/** 订阅跨天事件，返回取消函数 */
export function onLocalDayChange(fn) {
  if (typeof fn !== 'function') return () => {}
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** 启动跨天监听（App onLaunch 调用一次，重复调用安全） */
export function initLocalDayClock() {
  if (started) return
  started = true
  lastKey = getLocalDateKey()
  schedule()
  // H5/APP：页面重新可见时补一次判定（挂起期间定时器可能被冻结）
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkLocalDayChange()
    })
  }
}
