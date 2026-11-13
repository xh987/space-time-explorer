/**
 * 整套装扮 = 15 槽预设：买/穿时把槽位写进 layers，之后仍可自由微调。
 * 渲染只认 layers，wearing 仅记录“最后一次应用的预设”。
 * 预设只用原 34 件里的基础单品，不把本轮 40 件或成就件塞进低价套装。
 */
export const OUTFIT_PRESETS = {
  // 学士装扮
  'outfit-1': {
    hair: 'hair-short',
    hairColor: 'hc-ink',
    top: 'top-tunic',
    bottom: 'bot-pants',
    shoes: 'shoe-sneaker',
    bg: 'bg-paper'
  },
  // 探险装扮
  'outfit-2': {
    hair: 'hair-wave',
    hairColor: 'hc-chestnut',
    top: 'top-jacket',
    bottom: 'bot-cargo',
    shoes: 'shoe-boot',
    bg: 'bg-forest'
  },
  // 星夜装扮
  'outfit-3': {
    hair: 'hair-pony',
    hairColor: 'hc-mint',
    top: 'top-robe',
    bottom: 'bot-skirt',
    shoes: 'shoe-tall',
    bg: 'bg-night'
  },
  // 春日装扮
  'outfit-4': {
    hair: 'hair-pony',
    hairColor: 'hc-honey',
    top: 'top-tee',
    bottom: 'bot-skirt',
    shoes: 'shoe-sneaker',
    gloves: 'glove-knit',
    bg: 'bg-dawn'
  }
}

export function presetOf(outfitId) {
  return OUTFIT_PRESETS[outfitId] || null
}

export function hasPreset(outfitId) {
  return Boolean(OUTFIT_PRESETS[outfitId])
}
