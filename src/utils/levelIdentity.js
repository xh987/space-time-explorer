/**
 * 等级身份：称号与头像框的唯一出处。
 *
 * 只做纯展示，不解锁、不限制任何玩法、次数、关卡，也不发金币。
 * 全部由 user.level 推导，不额外存「已获得」列表；新存档字段只有「选了哪个称号」。
 */

export const MAX_LEVEL = 70
// 等级称号选择：空串 = 自动取当前等级最高档；'off' = 不显示等级称号（回落到收藏称号/星数称号）
export const LEVEL_TITLE_AUTO = ''
export const LEVEL_TITLE_OFF = 'off'

export const LEVEL_TITLES = [
  { id: 'lv1', level: 1, name: '时空学徒' },
  { id: 'lv2', level: 2, name: '初入学堂' },
  { id: 'lv6', level: 6, name: '好奇学徒' },
  { id: 'lv10', level: 10, name: '时空旅人' },
  { id: 'lv16', level: 16, name: '博览行者' },
  { id: 'lv25', level: 25, name: '典籍守望' },
  { id: 'lv35', level: 35, name: '博古通今' },
  { id: 'lv45', level: 45, name: '岁月解读者' },
  { id: 'lv55', level: 55, name: '时空领航员' },
  { id: 'lv65', level: 65, name: '时空学者' },
  { id: 'lv70', level: 70, name: '时空见证者' }
]

// 头像框保持 8 档，纯 CSS 外环，不引入图片
export const LEVEL_FRAMES = [
  { id: 'f1', level: 4, name: '铜环', cls: 'frame-bronze' },
  { id: 'f2', level: 8, name: '银环', cls: 'frame-silver' },
  { id: 'f3', level: 13, name: '星点环', cls: 'frame-star' },
  { id: 'f4', level: 20, name: '金环', cls: 'frame-gold' },
  { id: 'f5', level: 30, name: '卷轴环', cls: 'frame-scroll' },
  { id: 'f6', level: 40, name: '流光环', cls: 'frame-glow' },
  { id: 'f7', level: 50, name: '星轨环', cls: 'frame-orbit' },
  { id: 'f8', level: 60, name: '星冕', cls: 'frame-crown' }
]

export function clampLevel(level) {
  const n = Math.floor(Number(level) || 1)
  return Math.min(MAX_LEVEL, Math.max(1, n))
}

export function isMaxLevel(level) {
  return clampLevel(level) >= MAX_LEVEL
}

/** 当前等级可用的最高称号（不传等级时取不到，调用方总是传 user.level） */
export function getLevelTitle(level) {
  const lv = clampLevel(level)
  let picked = LEVEL_TITLES[0]
  for (const item of LEVEL_TITLES) {
    if (item.level <= lv) picked = item
  }
  return picked
}

export function getLevelTitleById(id) {
  return LEVEL_TITLES.find((item) => item.id === id) || null
}

/** 当前等级可用的最高头像框；未到 Lv4 返回 null（不显示外环） */
export function getLevelFrame(level) {
  const lv = clampLevel(level)
  let picked = null
  for (const item of LEVEL_FRAMES) {
    if (item.level <= lv) picked = item
  }
  return picked
}

/** 已解锁的称号列表，供半屏展示与合法性校验 */
export function listUnlockedLevelTitles(level) {
  const lv = clampLevel(level)
  return LEVEL_TITLES.filter((item) => item.level <= lv)
}

/**
 * 解析最终要展示的等级称号。
 * - activeId 为空：自动取最高档
 * - activeId 为 'off'：不显示等级称号，返回 null
 * - activeId 指向未解锁的档位：回落到自动最高档，避免降级后出现空称号
 */
export function resolveLevelTitle(level, activeId) {
  if (activeId === LEVEL_TITLE_OFF) return null
  const unlocked = listUnlockedLevelTitles(level)
  if (!activeId) return unlocked[unlocked.length - 1] || LEVEL_TITLES[0]
  const picked = getLevelTitleById(activeId)
  if (picked && picked.level <= clampLevel(level)) return picked
  return unlocked[unlocked.length - 1] || LEVEL_TITLES[0]
}
