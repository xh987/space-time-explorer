const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()

// 总关卡数（历史 + 道法）
const TOTAL_LEVELS = 120 // 根据实际项目调整

// 校验规则
function validateGameData(data) {
  const errors = []

  // 金币不能为负数
  if (data.user && typeof data.user.coins === 'number' && data.user.coins < 0) {
    errors.push('coins cannot be negative')
  }

  // 等级不能为负数或异常高（假设最高等级 100 为合理上限）
  if (data.user && typeof data.user.level === 'number') {
    if (data.user.level < 1) {
      errors.push('level cannot be less than 1')
    }
    if (data.user.level > 100) {
      errors.push('level exceeds maximum allowed (100)')
    }
  }

  // 经验值应该在合理范围内（根据等级公式反推）
  if (data.user && typeof data.user.exp === 'number') {
    if (data.user.exp < 0) {
      errors.push('exp cannot be negative')
    }
    // 经验值上限：100级所需总经验
    const maxExp = 100 * 100 + (100 - 1) * 100 * 50 / 2 // 约 252500
    if (data.user.exp > maxExp * 2) {
      errors.push('exp exceeds reasonable maximum')
    }
  }

  // 解锁关卡数量不能超过总关卡数
  if (Array.isArray(data.unlockedLevels) && data.unlockedLevels.length > TOTAL_LEVELS) {
    errors.push(`unlockedLevels exceeds total levels (${TOTAL_LEVELS})`)
  }

  // 连续签到天数不能异常高
  if (typeof data.streakDays === 'number' && data.streakDays > 365 * 10) {
    errors.push('streakDays exceeds reasonable maximum')
  }

  // 答题历史长度校验
  if (Array.isArray(data.answerHistory) && data.answerHistory.length > 1000) {
    errors.push('answerHistory exceeds maximum allowed length (1000)')
  }

  // 金币异常高值校验（假设单次答题最多获得 50 金币，10000 题最多 50万）
  if (data.user && typeof data.user.coins === 'number' && data.user.coins > 1000000) {
    errors.push('coins exceeds reasonable maximum')
  }

  return {
    valid: errors.length === 0,
    errors
  }
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID

  if (!openId) {
    return { code: -1, message: 'Unauthorized' }
  }

  const { data } = event
  if (!data) {
    return { code: -2, message: 'No data provided' }
  }

  // 执行校验
  const validation = validateGameData(data)
  if (!validation.valid) {
    console.warn(`[validateData] Validation failed for openId ${openId}:`, validation.errors)
    return { code: -3, message: 'Validation failed', errors: validation.errors }
  }

  // 校验通过后写入数据库
  try {
    const docId = `user_${openId}`
    await db.collection('users').doc(docId).set({
      data: {
        _id: docId,
        openId: openId,
        ...data,
        _cloudUpdatedAt: Date.now()
      }
    })
    return { code: 0, message: 'Data validated and saved successfully' }
  } catch (e) {
    console.error('[validateData] Database error:', e)
    return { code: -4, message: 'Database error', error: e.message }
  }
}
