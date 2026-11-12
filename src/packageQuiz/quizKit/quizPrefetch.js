/**
 * 下一关题库预取
 *
 * 题库已按册外置（static/quiz/<id>.<hash>.json），首屏不再内联。
 * 结算页出现、地图页空闲时提前取「下一关所属册」，把首次进册的网络等待挪到玩家翻页的时间里。
 *
 * 约束：
 * - 目标关卡沿用 findNextIncompleteLevel 的口径，不另造判定
 * - 只做预取，失败静默；正式加载仍走 loadQuestionsByVolume，命中内存缓存直接复用
 * - 提供 cancel：页面快速离开时中断未完成的预取，避免继续占带宽
 */
import { findNextIncompleteLevel } from '../../utils/smartAnalysis'
import { getBookEntry } from './quizBooks'
import { prefetchBookAsset } from './quizAssetLoader'

// 册别配置 key -> 题库资源 key（地图页传参、结算页回跳共用这一份映射）
const CONFIG_VOLUME_TO_LOADER = {
  history: { upper: 'grade7a', lower: 'grade7b' },
  morality: {
    upper: 'morality7a',
    lower: 'morality7b',
    grade8a: 'morality8a',
    grade8b: 'morality8b',
    grade9a: 'morality9a',
    grade9b: 'morality9b'
  },
  geography: { upper: 'grade7a', lower: 'grade7b' },
  biology: { upper: 'grade7a', lower: 'grade7b' },
  chemistry: { upper: 'grade7a', lower: 'grade7b' }
}

export function getLoaderVolume(subject, volume) {
  if (!volume) return ''
  const map = CONFIG_VOLUME_TO_LOADER[subject]
  return (map && map[volume]) || volume
}

// 反向表：题库 key -> 册配置 key；知识卡按册配置 key 建 id，跨页定位时用它归一
const LOADER_VOLUME_TO_CONFIG = (() => {
  const inverse = {}
  Object.keys(CONFIG_VOLUME_TO_LOADER).forEach((subject) => {
    const map = CONFIG_VOLUME_TO_LOADER[subject]
    Object.keys(map).forEach((key) => {
      inverse[`${subject}:${map[key]}`] = key
    })
  })
  return inverse
})()

export function getConfigVolume(subject, volume) {
  if (!volume) return ''
  return LOADER_VOLUME_TO_CONFIG[`${subject}:${volume}`] || volume
}

// 地图页认可的册配置 key：地图页白名单与结算页返回地图共用这一份
export const MAP_VOLUME_KEYS = ['upper', 'lower', 'grade8a', 'grade8b', 'grade9a', 'grade9b']

export function isMapVolume(volume) {
  return MAP_VOLUME_KEYS.includes(volume)
}

/**
 * 预取指定关卡的所属册
 * @returns {{promise: Promise, cancel: Function}|null} 无法定位目标时返回 null
 */
export function prefetchLevelBook(target) {
  if (!target || !target.subject || !target.volume) return null
  const volume = getLoaderVolume(target.subject, target.volume)
  if (!getBookEntry(target.subject, volume)) return null
  return prefetchBookAsset(target.subject, volume)
}

/**
 * 预取「下一关」所属册（口径同 findNextIncompleteLevel）
 */
export function prefetchNextLevelBook(store) {
  return prefetchLevelBook(findNextIncompleteLevel(store))
}

/**
 * 延迟到浏览器空闲时预取下一关所属册
 * @returns {Function} 取消函数：清掉未触发的空闲任务并中断已发出的预取
 */
export function scheduleNextLevelPrefetch(store, { delay = 600, timeout = 2000 } = {}) {
  let handle = null
  let timer = null
  let idleId = null
  let cancelled = false

  const run = () => {
    if (cancelled) return
    handle = prefetchNextLevelBook(store)
  }
  const schedule = () => {
    if (cancelled) return
    if (typeof requestIdleCallback === 'function') {
      idleId = requestIdleCallback(run, { timeout })
    } else {
      run()
    }
  }
  timer = setTimeout(schedule, delay)

  return () => {
    cancelled = true
    if (timer) clearTimeout(timer)
    timer = null
    if (idleId != null && typeof cancelIdleCallback === 'function') {
      cancelIdleCallback(idleId)
      idleId = null
    }
    if (handle) {
      handle.cancel()
      handle = null
    }
  }
}
