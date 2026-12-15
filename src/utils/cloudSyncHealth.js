/**
 * cloudSyncHealth.js — 云同步状态的人话解释（纯函数）
 *
 * 2.x 没有双设备/多账号冒烟记录，因此产品上统一标记为「实验功能」：
 * 不隐藏入口，但必须显示真实状态，不能让用户误以为已经云端备份。
 */

export const CLOUD_SYNC_EXPERIMENTAL = true

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

/**
 * @param {Object} state getSyncState() 的快照
 * @param {number} now 当前时间戳，测试可注入
 * @returns {{level: string, label: string, detail: string, tone: string}}
 */
export function getCloudSyncHealth(state, now = Date.now()) {
  const snapshot = state && typeof state === 'object' ? state : {}
  if (!snapshot.loggedIn) {
    return {
      level: 'local',
      label: '本机模式',
      detail: '未登录，数据只保存在本机；登录后才会尝试云同步。',
      tone: 'muted'
    }
  }
  if (snapshot.lastError) {
    return {
      level: 'error',
      label: '同步异常',
      detail: String(snapshot.lastError),
      tone: 'danger'
    }
  }
  if (Array.isArray(snapshot.damagedLayers) && snapshot.damagedLayers.length) {
    return {
      level: 'warning',
      label: '部分数据暂停同步',
      detail: `本机有 ${snapshot.damagedLayers.length} 层存档无法解析，已跳过同步；请先保留本机备份。`,
      tone: 'warning'
    }
  }
  if (!snapshot.lastSyncAt) {
    return {
      level: 'pending',
      label: '尚未完成首次同步',
      detail: '已登录，但还没有成功同步记录；换设备前请先点「立即同步」。',
      tone: 'warning'
    }
  }

  const age = Math.max(0, Number(now) - Number(snapshot.lastSyncAt))
  const pending = Array.isArray(snapshot.pending) ? snapshot.pending.length : 0
  if (pending > 0) {
    return {
      level: 'pending',
      label: '有改动待同步',
      detail: `本机有 ${pending} 层改动尚未上传；联网后会自动重试。`,
      tone: 'warning'
    }
  }
  if (age > 7 * DAY) {
    return {
      level: 'stale',
      label: '超过 7 天未同步',
      detail: '云同步可能已停滞；请点「立即同步」，并保留本机备份。',
      tone: 'warning'
    }
  }
  if (age > DAY) {
    return {
      level: 'stale',
      label: '超过 24 小时未同步',
      detail: '建议联网后点「立即同步」，确认云端状态。',
      tone: 'warning'
    }
  }
  return {
    level: 'ok',
    label: '已同步',
    detail: `最近一次同步在 ${Math.max(1, Math.round(age / 60000))} 分钟内。`,
    tone: 'ok'
  }
}
