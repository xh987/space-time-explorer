/**
 * 关卡金币档位：首次通关或本次星级高于历史星级发全额，普通重打（含速通）按 20%。
 * 为保留练习反馈但封死刷币，重打不归零；20% 下每关仅 5-7 金币。
 */
export const REPLAY_COIN_RATE = 0.2

export function resolveLevelCoinRate(info, mode, levelId) {
  if (mode !== 'level' && mode !== 'speed') return 1
  const cleanLevelId = (levelId || '').replace('-speed', '')
  if (!info || info.levelId !== cleanLevelId || !info.passed) return REPLAY_COIN_RATE
  return info.firstClear || info.starImproved ? 1 : REPLAY_COIN_RATE
}
