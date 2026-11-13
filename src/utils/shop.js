/**
 * 典藏商店：一次性外观收集的唯一出处。
 *
 * 只卖外观（主题 / 卡面边框 / 展柜 / 称号底座），不卖正确率、跳过、星级、题量，也没有抽卡。
 * 分批上架：每季只放一个主题，SHOP_CURRENT_SEASON 之外的标为「未上架」，只展示不可购买。
 */

export const SHOP_CURRENT_SEASON = 3

export const SHOP_ITEMS = [
  { id: 'theme-ink', kind: 'theme', season: 1, price: 4000, icon: '🌑', name: '主题·墨夜', desc: '首页与个人页加墨蓝底纹与描边' },
  { id: 'frame-history', kind: 'cardFrame', season: 1, price: 2000, icon: '📜', name: '卡面·历史典藏', desc: '历史知识卡加典藏外框', subject: 'history' },

  { id: 'theme-mist', kind: 'theme', season: 2, price: 4000, icon: '🌫', name: '主题·晨雾', desc: '首页与个人页加雾青底纹与描边' },
  { id: 'frame-biology', kind: 'cardFrame', season: 2, price: 2000, icon: '🧬', name: '卡面·生物典藏', desc: '生物知识卡加典藏外框', subject: 'biology' },
  { id: 'title-gild', kind: 'titleGild', season: 2, price: 4000, icon: '🥇', name: '称号·鎏金底座', desc: '当前称号加鎏金描边', subject: '' },

  { id: 'theme-bamboo', kind: 'theme', season: 3, price: 4000, icon: '🎋', name: '主题·竹简', desc: '首页与个人页加竹青底纹与描边' },
  { id: 'frame-geography', kind: 'cardFrame', season: 3, price: 2000, icon: '🗺', name: '卡面·地理典藏', desc: '地理知识卡加典藏外框', subject: 'geography' },
  { id: 'case-a', kind: 'displayCase', season: 3, price: 6000, icon: '🗄', name: '展柜·一号柜', desc: '个人页陈列最近通关的 5 课' },

  { id: 'theme-star', kind: 'theme', season: 4, price: 4000, icon: '🌌', name: '主题·星海', desc: '首页与个人页加星海底纹与描边' },
  { id: 'frame-morality', kind: 'cardFrame', season: 4, price: 2000, icon: '⚖️', name: '卡面·道法典藏', desc: '道法知识卡加典藏外框', subject: 'morality' },
  { id: 'frame-chemistry', kind: 'cardFrame', season: 4, price: 2000, icon: '⚗️', name: '卡面·化学典藏', desc: '化学知识卡加典藏外框', subject: 'chemistry' },
  { id: 'case-b', kind: 'displayCase', season: 4, price: 6000, icon: '🏛', name: '展柜·二号柜', desc: '个人页陈列最近通关的 5 课' }
]

// 主题皮肤到样式类的映射，卡面边框同理
export const THEME_CLASS = {
  'theme-ink': 'skin-ink',
  'theme-mist': 'skin-mist',
  'theme-bamboo': 'skin-bamboo',
  'theme-star': 'skin-star'
}
export const CARD_FRAME_CLASS = {
  'frame-history': 'card-frame-history',
  'frame-biology': 'card-frame-biology',
  'frame-geography': 'card-frame-geography',
  'frame-morality': 'card-frame-morality',
  'frame-chemistry': 'card-frame-chemistry'
}

export function isShopItemAvailable(item) {
  return !!item && item.season <= SHOP_CURRENT_SEASON
}

/** 商店列表：带「本季上架 / 未上架」状态，未上架项只展示 */
export function getShopItems(owned = []) {
  const ownedSet = new Set(Array.isArray(owned) ? owned : [])
  return SHOP_ITEMS.map((item) => ({
    ...item,
    owned: ownedSet.has(item.id),
    available: isShopItemAvailable(item)
  }))
}

export function getShopItem(id) {
  return SHOP_ITEMS.find((item) => item.id === id) || null
}

export function getShopTotalPrice(items = SHOP_ITEMS) {
  return items.reduce((sum, item) => sum + item.price, 0)
}

/** 已上架部分的可购买总额，用于「买满还要多少天」的测算 */
export function getAvailableShopPrice() {
  return SHOP_ITEMS.filter(isShopItemAvailable).reduce((sum, item) => sum + item.price, 0)
}
