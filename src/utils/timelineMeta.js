/**
 * 历史时间轴轻量元数据（主包）
 *
 * 只保留「课号 → 事件数」与总量，供首页/成就页算进度；
 * 事件详情已外置到 static/timeline/*.json，按册加载。
 */
export const timelineEventCounts = { 1: 3, 2: 3, 3: 3, 4: 4, 5: 4, 6: 3, 7: 4, 8: 4, 9: 4, 10: 4, 11: 3, 12: 3, 13: 4, 14: 3, 15: 4, 16: 3, 17: 4, 18: 3, 19: 3, 20: 4, 21: 4, 22: 3, 23: 3, 24: 3, 25: 3, 26: 3, 27: 3, 28: 3, 29: 3, 30: 3, 31: 3, 32: 3, 33: 3, 34: 3, 35: 3, 36: 3, 37: 3, 38: 3, 39: 3, 40: 3, 41: 3, 42: 3, 43: 3, 44: 3, 45: 3, 46: 3, 47: 3, 48: 3, 49: 3, 50: 2, 51: 2, 52: 3, 53: 2, 54: 2, 55: 3, 56: 3, 57: 3, 58: 3, 59: 2, 60: 3, 61: 2, 62: 2, 63: 2, 64: 2, 65: 2, 66: 3, 67: 2, 68: 2, 69: 2, 70: 2, 71: 2, 72: 2, 73: 2, 74: 2, 75: 2, 76: 2, 77: 2, 78: 2, 79: 2, 80: 2, 81: 3, 82: 3, 83: 3, 84: 3, 85: 3, 86: 2, 87: 3, 88: 2, 89: 2, 90: 3, 91: 3, 92: 3, 93: 2, 94: 2, 95: 4, 96: 3, 97: 4, 98: 4, 99: 4, 100: 4, 101: 3, 102: 3, 103: 2, 104: 3, 105: 2, 106: 3, 107: 2, 108: 3, 109: 4, 110: 2, 111: 4, 112: 3, 113: 3, 114: 2, 115: 3, 116: 4, 117: 4, 118: 2, 119: 3, 120: 4, 121: 2, 122: 3, 123: 3 }

export const TIMELINE_TOTAL_EVENTS = 354

export function getUnlockProgress(unlockedChapters = []) {
  let unlocked = 0
  unlockedChapters.forEach((tag) => {
    const match = /^第(\d+)课$/.exec(tag)
    if (!match) return
    unlocked += timelineEventCounts[Number(match[1])] || 0
  })
  return {
    total: TIMELINE_TOTAL_EVENTS,
    unlocked,
    percentage: TIMELINE_TOTAL_EVENTS ? Math.round((unlocked / TIMELINE_TOTAL_EVENTS) * 100) : 0
  }
}
