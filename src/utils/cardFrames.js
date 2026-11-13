/**
 * 成就卡面边框：纯 CSS 内圈，不使用图片。
 *
 * 与典藏商店的学科外框并存：学科外框画在卡片外沿，成就边框作为内圈叠加。
 * 同时解锁多条时按固定优先级取最高一条，不新增存档字段、不新增选择入口。
 */

export const ACHIEVEMENT_FRAMES = [
  { id: 'frame-line', name: '素线', achievement: 'cardread_1', requirement: '翻开 1 张知识卡', className: 'card-ach-line' },
  { id: 'frame-page', name: '书页', achievement: 'cardread_50', requirement: '翻开 50 张知识卡', className: 'card-ach-page' },
  { id: 'frame-dawn', name: '晨光', achievement: 'daily_7', requirement: '完成 7 天每日一题', className: 'card-ach-dawn' },
  { id: 'frame-weave', name: '织纹', achievement: 'wardrobe_15', requirement: '拥有 15 件伙伴装扮', className: 'card-ach-weave' },
  { id: 'frame-scroll', name: '卷轴', achievement: 'exam_20', requirement: '完成 20 份限时小卷', className: 'card-ach-scroll' }
]

const FRAME_MAP = new Map(ACHIEVEMENT_FRAMES.map((item) => [item.achievement, item]))

/** 已解锁边框里优先级最高的一条，未解锁返回空串 */
export function bestFrameClass(achievements = []) {
  const unlocked = new Set(Array.isArray(achievements) ? achievements : [])
  let picked = ''
  ACHIEVEMENT_FRAMES.forEach((item) => {
    if (unlocked.has(item.achievement)) picked = item.className
  })
  return picked
}

export function frameOfAchievement(achievementId) {
  return FRAME_MAP.get(achievementId) || null
}
