/**
 * 卡池 id 的旧别名表（唯一口径）
 * 化学八上原来把 17–20 节占位成第 7 课，老存档的已拥有/笔记/复习记录都挂在旧 id 上。
 * 卡池、册头计数、套卡组、笔记/复习归一化都必须先过这个映射，避免各算一套。
 */
export const LEGACY_CARD_ID_ALIAS = {
  'chemistry:grade8a:7': 'chemistry:grade8a:17'
}

export function canonicalCardId(id) {
  return LEGACY_CARD_ID_ALIAS[id] || id
}
