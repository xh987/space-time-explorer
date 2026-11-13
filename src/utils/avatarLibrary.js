/**
 * 个人头像库：20 张内置头像，5 档材质。
 * 图片走运行时路径 /static/avatar/*.png，禁止构建期 import；默认头像由 CSS 剪影 + 昵称首字渲染，0 请求。
 * 成就型头像不写单独解锁字段，由 game.achievements 实时推导；ownedAvatars 只记金币购买。
 */

export const AVATAR_TIERS = [
  { key: 'common', name: '普通', desc: '平面色' },
  { key: 'rare', name: '稀有', desc: '描边' },
  { key: 'epic', name: '史诗', desc: '渐变' },
  { key: 'legendary', name: '传说', desc: '金线' },
  { key: 'mythic', name: '神话', desc: '光晕' }
]

// price 为 0 表示不出售，只能靠成就解锁
export const AVATARS = [
  { id: 'av-plane', name: '纸飞机', tier: 'common', price: 120 },
  { id: 'av-compass', name: '罗盘', tier: 'common', price: 120 },
  { id: 'av-hourglass', name: '沙漏', tier: 'common', price: 120 },
  { id: 'av-book', name: '书页', tier: 'common', price: 120 },
  { id: 'av-moon', name: '月牙', tier: 'common', price: 120 },
  { id: 'av-cloud', name: '云朵', tier: 'common', price: 120 },
  { id: 'av-pencil', name: '铅笔', tier: 'common', price: 120 },
  { id: 'av-eraser', name: '橡皮', tier: 'common', price: 120 },
  { id: 'av-ruler', name: '直尺', tier: 'common', price: 120 },
  { id: 'av-map-pin', name: '地图针', tier: 'common', price: 120 },

  { id: 'av-starmap', name: '星图', tier: 'rare', price: 280 },
  { id: 'av-lighthouse', name: '灯塔', tier: 'rare', price: 280 },
  { id: 'av-key', name: '钥匙', tier: 'rare', price: 280 },
  { id: 'av-sailboat', name: '帆船', tier: 'rare', price: 280 },
  { id: 'av-aurora', name: '极光', tier: 'rare', price: 280 },
  { id: 'av-telescope', name: '望远镜', tier: 'rare', price: 280 },
  { id: 'av-sand-glass', name: '沙漏沙', tier: 'rare', price: 280 },
  { id: 'av-paper-boat', name: '纸船', tier: 'rare', price: 280 },
  { id: 'av-morning-read', name: '晨读', tier: 'rare', price: 280, achievement: 'daily_streak_30', condition: '每日一题连续 30 天' },

  { id: 'av-whale', name: '鲸', tier: 'epic', price: 650, achievement: 'total_500', condition: '累计答题 500 题' },
  { id: 'av-aurora-veil', name: '极光之幕', tier: 'epic', price: 650, achievement: 'combo_50', condition: '单关 21 题全对' },
  { id: 'av-rocket', name: '火箭', tier: 'epic', price: 650 },
  { id: 'av-orbit', name: '星环', tier: 'epic', price: 650, achievement: 'streak_30', condition: '连续打卡 30 天' },
  { id: 'av-astrolabe', name: '星盘', tier: 'epic', price: 650 },
  { id: 'av-time-capsule', name: '时光胶囊', tier: 'epic', price: 650 },
  { id: 'av-book-lamp', name: '书页灯', tier: 'epic', price: 650, achievement: 'cardread_150', condition: '翻开 150 张知识卡' },
  { id: 'av-wardrobe-key', name: '衣橱钥匙', tier: 'epic', price: 0, achievement: 'wardrobe_40', condition: '拥有 40 件伙伴装扮' },

  { id: 'av-feather', name: '凤凰羽', tier: 'legendary', price: 0, achievement: 'answer_1500', condition: '累计答题 1500 题' },
  { id: 'av-gold-hourglass', name: '时之沙漏', tier: 'legendary', price: 0, achievement: 'streak_60', condition: '连续打卡 60 天' },
  { id: 'av-star-compass', name: '星轨罗盘', tier: 'legendary', price: 1600 },
  { id: 'av-polar-day', name: '极昼', tier: 'legendary', price: 1600 },
  { id: 'av-lightning-badge', name: '闪电徽章', tier: 'legendary', price: 0, achievement: 'sprint_combo_15', condition: '抢答赛达成 15 连击' },
  { id: 'av-star-crown', name: '三百星冠', tier: 'legendary', price: 0, achievement: 'challenge_star_300', condition: '挑战关累计 300 星' },

  { id: 'av-phoenix', name: '凤凰', tier: 'mythic', price: 0, achievement: 'answer_3000', condition: '累计答题 3000 题' },
  { id: 'av-gate', name: '光之门', tier: 'mythic', price: 0, achievement: 'streak_100', condition: '连续打卡 100 天' },
  { id: 'av-sleepless-star', name: '不眠星', tier: 'mythic', price: 0, achievement: 'daily_streak_200', condition: '每日一题连续 200 天' }
]

const AVATAR_MAP = {}
AVATARS.forEach((item) => { item.src = `/static/avatar/${item.id}.png`; AVATAR_MAP[item.id] = item })

export function avatarById(id) {
  return AVATAR_MAP[id] || null
}

export function avatarSrc(id) {
  const item = AVATAR_MAP[id]
  return item ? item.src : ''
}

// 可购买条目：价格 > 0；成就型里只有传说/神话不出售
export const SHOP_AVATARS = AVATARS.filter((item) => item.price > 0)

export function avatarsOfTier(tierKey) {
  return AVATARS.filter((item) => item.tier === tierKey)
}

export function tierOf(id) {
  const item = AVATAR_MAP[id]
  return item ? AVATAR_TIERS.find((t) => t.key === item.tier) : null
}

// 已拥有 = 金币买过 ∪ 绑定成就已达成
export function avatarOwned(id, ownedAvatars, achievements) {
  const item = AVATAR_MAP[id]
  if (!item) return false
  if (Array.isArray(ownedAvatars) && ownedAvatars.includes(id)) return true
  if (item.achievement && Array.isArray(achievements) && achievements.includes(item.achievement)) return true
  return false
}

export function isAvatarId(id) {
  return Boolean(AVATAR_MAP[id])
}
