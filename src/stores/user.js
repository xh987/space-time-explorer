/**
 * 用户 Store - APP端本地用户系统
 * 去除微信登录，使用本地设备用户
 */

import { defineStore } from 'pinia'
import { dataManager, transactLayer, STORAGE_KEYS, isLayerDamaged } from '../utils/dataManager'
import { getLocalDateKey } from '../utils/dailyQuiz'
import { normalizeCardReview, normalizeCardNotes, normalizeDailyPlan } from '../utils/layerMerge'
import { clampNoteText } from '../utils/cardNotes'
import { isCardTitleUnlocked } from '../utils/cardTitle'
import { normalizeThemeMode, applyTheme } from '../utils/theme'
import { MAX_LEVEL, LEVEL_TITLE_OFF, getLevelTitleById, clampLevel } from '../utils/levelIdentity'
import { getShopItem, isShopItemAvailable } from '../utils/shop'
import { avatarById, isAvatarId } from '../utils/avatarLibrary'
import {
  normalizeRepeatCoinDaily,
  repeatCoinRemainingOn
} from '../utils/repeatCoinCap'
import {
  pickCompanionFields,
  normalizeCompanionFields,
  companionSnapshotEqual,
  settleCompanion as settleCompanionState,
  feedCompanion as feedCompanionState,
  outingCompanion as outingCompanionState,
  refundLegacyOutfits as refundLegacyOutfitsState,
  migrateLegacyWardrobe as migrateLegacyWardrobeState,
  migrateLegacyDefaultWear as migrateLegacyDefaultWearState,
  buyCharacter as buyCharacterState,
  refundDelistedIllustration as refundIllustrationState,
  wearLayer as wearLayerState,
  removeLayer as removeLayerState,
  buyLayer as buyLayerState,
  buyLayers as buyLayersState,
  unlockKnowledgeCards as unlockKnowledgeCardsState,
  settleCardSetRewards as settleCardSetRewardsState,
  gainCompanionExp as gainCompanionExpState,
  levelForExp,
  moodAfterAnswer,
  setExpeditionTarget as setExpeditionTargetState,
  exchangeCollectibleWithExclusive as exchangeCollectibleWithExclusiveState,
  exchangeCollectibleWithGeneric as exchangeCollectibleWithGenericState,
  convertGenericToExclusive as convertGenericToExclusiveState,
  unlockPassive,
  OUTING_COSTS
} from '../utils/companion'
import { personaOutingCoinPercent } from '../utils/companionPersona'
import { resolveV166Reset, readLocalCollectionEpoch, writeLocalCollectionEpoch } from '../utils/collectibles'

function generateUserId() {
  return 'user_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 9)
}

// 出游连点防抖：模块级时间戳，500ms 内的重复调用不再进入扣费事务
let lastCompanionOutingAt = 0

// 数值兜底：写坏的字符串/空值先转数值再运算，避免出现字符串拼接
function toNum(value, fallback = 0) {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

// 金币商店商品：只卖装饰徽章，图标全部用 emoji，不引入图片
export const COIN_BADGES = [
  { id: 'badge_castle', icon: '🚀', name: '星际旅人', desc: '初入时空的旅者徽章', price: 80 },
  { id: 'badge_scholar', icon: '🧠', name: '博学之士', desc: '读遍图鉴的学者徽章', price: 120 },
  { id: 'badge_king', icon: '👑', name: '知识王者', desc: '站在知识顶点的徽章', price: 180 }
]

// 用户层原文读不出来：本次会话内标记只读，不再拿空档覆盖界面与联动写盘
let userLayerDamaged = false

export const useUserStore = defineStore('user', {
  state: () => {
    // 尝试从 dataManager 加载
    const saved = dataManager.loadUser()
    if (isLayerDamaged(STORAGE_KEYS.USER)) userLayerDamaged = true
    return {
      // 用户基础信息
      userId: saved.userId || generateUserId(),
      nickname: saved.nickname || '时空探险家',
      avatar: saved.avatar || '',
      // 金币购买的头像；成就型头像由成就实时推导，不写这里
      ownedAvatars: Array.isArray(saved.ownedAvatars) ? saved.ownedAvatars.filter((v) => typeof v === 'string') : [],
      createdAt: saved.createdAt || Date.now(),

      // 游戏属性
      level: saved.level || 1,
      exp: saved.exp || 0,
      coins: saved.coins || 0,

      // 学习统计
      totalAnswered: saved.totalAnswered || 0,
      totalCorrect: saved.totalCorrect || 0,
      studyDays: saved.studyDays || 0,
      lastStudyDate: saved.lastStudyDate || null,

      // 金币商店：已购买徽章与当前佩戴项，老存档缺省为空
      ownedBadges: Array.isArray(saved.ownedBadges) ? saved.ownedBadges.filter((v) => typeof v === 'string') : [],
      activeBadge: typeof saved.activeBadge === 'string' ? saved.activeBadge : '',
      // 收藏称号佩戴槽：最多 1 个，空串表示未佩戴（回落到星数称号）
      activeCardTitle: typeof saved.activeCardTitle === 'string' ? saved.activeCardTitle : '',
      // 等级称号选择：空串 = 自动取最高档；'off' = 不显示等级称号；其余为称号 id
      activeLevelTitle: typeof saved.activeLevelTitle === 'string' ? saved.activeLevelTitle : '',
      // 典藏商店：已购外观与当前主题皮肤（只影响展示）
      ownedShopItems: Array.isArray(saved.ownedShopItems) ? saved.ownedShopItems.filter((v) => typeof v === 'string') : [],
      activeThemeSkin: typeof saved.activeThemeSkin === 'string' ? saved.activeThemeSkin : '',

      // 学习伙伴：老存档由 layerMerge 默认值兜底
      ...pickCompanionFields(saved),

      // 知识卡复习记录：{ [cardId]: { views, lastAt } }，只在翻看卡面时累加
      cardReview: normalizeCardReview(saved.cardReview),

      // 卡面笔记：{ [cardId]: { [blockId]: { text, at } } }，空 text 为删除墓碑
      cardNotes: normalizeCardNotes(saved.cardNotes),

      // 每日计划：单日一条 { date, review, level, card, credited, updatedAt }
      dailyPlan: normalizeDailyPlan(saved.dailyPlan),

      // 外观档位：system / light / dark；老存档无此字段时按跟随系统
      themeMode: normalizeThemeMode(saved.themeMode),

      // 重复路径金币日帽：{ date, used }；独立于经验日上限，老档缺省 0
      repeatCoinDaily: normalizeRepeatCoinDaily(saved.repeatCoinDaily)
    }
  },

  getters: {
    isLoggedIn: (state) => !!state.userId,

    // 用户层存档是否损坏（只读）：界面据此提示，避免把空档当成真实数据
    isStorageDamaged: () => userLayerDamaged,

    // 根据经验值计算等级（递增曲线：每级所需经验递增50）
    currentLevelExpNeeded() {
      return 100 + (this.level - 1) * 50
    },

    currentLevelProgress() {
      const prevTotal = this.expForLevel(this.level)
      const current = this.exp - prevTotal
      return Math.min(100, Math.round((current / this.currentLevelExpNeeded) * 100))
    },

    accuracy() {
      if (this.totalAnswered === 0) return 0
      return Math.round((this.totalCorrect / this.totalAnswered) * 100)
    }
  },

  actions: {
    // 添加经验值
    addExp(amount) {
      this.exp += amount
      const newLevel = this.levelForExp(this.exp)
      if (newLevel > this.level) {
        this.level = newLevel
        this.saveToStorage()
        return { leveledUp: true, newLevel }
      }
      this.saveToStorage()
      return { leveledUp: false }
    },

    // 根据经验值计算等级（递增曲线：每级所需经验递增50；封顶 MAX_LEVEL，满级后不再增长）
    levelForExp(exp) {
      let level = 1
      let needed = 100
      let remaining = Math.max(0, Number(exp) || 0)
      while (remaining >= needed && level < MAX_LEVEL) {
        remaining -= needed
        level++
        needed += 50
      }
      return level
    },

    // 获取指定等级所需的总经验
    expForLevel(level) {
      let total = 0
      let needed = 100
      for (let i = 1; i < level; i++) {
        total += needed
        needed += 50
      }
      return total
    },

    // 获取下一级所需经验：满级返回 0，界面据此显示「已满级」而不是溢出进度
    expNeededForNextLevel(level) {
      if (clampLevel(level) >= MAX_LEVEL) return 0
      return 100 + (level - 1) * 50
    },

    // 典藏商店：只卖外观，买前校验上架状态与余额
    hasShopItem(itemId) {
      return this.ownedShopItems.includes(itemId)
    },

    // 发放藏品/成就类外观：只写拥有列表，不扣币、不发币，重复调用幂等
    grantShopItem(itemId) {
      if (typeof itemId !== 'string' || !itemId) return false
      if (this.hasShopItem(itemId)) return false
      this.ownedShopItems.push(itemId)
      this.saveToStorage()
      return true
    },

    // 典藏商店：事务写穿，两个标签同买同一件只扣一次
    buyShopItem(itemId) {
      const item = getShopItem(itemId)
      if (!item) return { ok: false, reason: 'missing' }
      if (!isShopItemAvailable(item)) return { ok: false, reason: 'not-listed' }
      if (this.hasShopItem(itemId)) return { ok: false, reason: 'owned' }
      const res = transactLayer(STORAGE_KEYS.USER, (payload) => {
        const owned = Array.isArray(payload.ownedShopItems)
          ? payload.ownedShopItems.filter((v) => typeof v === 'string')
          : []
        const coins = Number(payload.coins) || 0
        if (owned.includes(itemId)) {
          return { reason: 'nochange', result: { code: 'owned', coins, ownedShopItems: owned } }
        }
        if (coins < item.price) {
          return { reason: 'nochange', result: { code: 'poor', coins, ownedShopItems: owned } }
        }
        const nextOwned = owned.concat(itemId)
        const next = { ...payload, coins: coins - item.price, ownedShopItems: nextOwned }
        // 主题买到即生效，其余外观按所属科目/功能自动生效
        if (item.kind === 'theme') next.activeThemeSkin = itemId
        return {
          data: next,
          result: {
            code: 'ok',
            coins: next.coins,
            ownedShopItems: nextOwned,
            activeThemeSkin: item.kind === 'theme' ? itemId : payload.activeThemeSkin
          }
        }
      })
      const r = res.result || {}
      if (res.ok) {
        this.coins = Number(r.coins) || 0
        this.ownedShopItems = Array.isArray(r.ownedShopItems) ? r.ownedShopItems : this.ownedShopItems
        if (typeof r.activeThemeSkin === 'string') this.activeThemeSkin = r.activeThemeSkin
        return { ok: true }
      }
      // 事务未成功：按落盘内容校正内存，避免界面显示「已拥有」或余额对不上。
      // 损坏层返回的是空档 data，套回内存会把金币/已购清空，必须跳过
      if (res.reason === 'damaged') return { ok: false, reason: 'damaged' }
      this._syncShopState(res.data)
      if (r.code === 'owned') return { ok: false, reason: 'owned' }
      if (r.code === 'poor') return { ok: false, reason: 'poor' }
      return { ok: false, reason: 'conflict' }
    },

    _syncShopState(data) {
      if (!data) return
      this.coins = Number(data.coins) || 0
      this.ownedShopItems = Array.isArray(data.ownedShopItems)
        ? data.ownedShopItems.filter((v) => typeof v === 'string')
        : []
      if (typeof data.activeThemeSkin === 'string') this.activeThemeSkin = data.activeThemeSkin
    },

    setThemeSkin(itemId) {
      if (!itemId) {
        this.activeThemeSkin = ''
        this.saveToStorage()
        return true
      }
      const item = getShopItem(itemId)
      if (!item || item.kind !== 'theme' || !this.hasShopItem(itemId)) return false
      this.activeThemeSkin = itemId
      this.saveToStorage()
      return true
    },

    // 等级称号选择：只允许已解锁档位或 'off'，其余按自动处理
    setLevelTitle(titleId) {
      const id = typeof titleId === 'string' ? titleId : ''
      if (id && id !== LEVEL_TITLE_OFF) {
        const item = getLevelTitleById(id)
        if (!item || item.level > this.level) return false
      }
      this.activeLevelTitle = id
      this.saveToStorage()
      return true
    },

    // 添加金币
    addCoins(amount) {
      this.coins = toNum(this.coins) + toNum(amount)
      this.saveToStorage()
    },

    // 今日重复路径金币剩余额度（帽值按当日答题数折算，调用方可传入当日答题数）
    repeatCoinRemaining(today = getLocalDateKey(new Date()), answeredToday = 0) {
      return repeatCoinRemainingOn(this.repeatCoinDaily, today, answeredToday)
    },

    // 购买徽章：事务写穿，多标签同时买同一款只扣一次；成功立即佩戴
    buyBadge(badgeId) {
      const item = COIN_BADGES.find((b) => b.id === badgeId)
      if (!item) return 'invalid'
      const res = transactLayer(STORAGE_KEYS.USER, (payload) => {
        const owned = Array.isArray(payload.ownedBadges)
          ? payload.ownedBadges.filter((v) => typeof v === 'string')
          : []
        if (owned.includes(badgeId)) {
          return { reason: 'nochange', result: { code: 'owned' } }
        }
        const coins = Number(payload.coins) || 0
        if (coins < item.price) {
          return { reason: 'nochange', result: { code: 'poor' } }
        }
        const nextOwned = owned.concat(badgeId)
        return {
          data: { ...payload, coins: coins - item.price, ownedBadges: nextOwned, activeBadge: badgeId },
          result: { code: 'ok', coins: coins - item.price, ownedBadges: nextOwned, activeBadge: badgeId }
        }
      })
      if (res.ok && res.result) {
        this.coins = res.result.coins
        this.ownedBadges = res.result.ownedBadges
        this.activeBadge = res.result.activeBadge
        return 'ok'
      }
      // 损坏层空档不回写内存，保持当前已购与余额
      if (res.reason === 'damaged') return 'damaged'
      this._syncBadgeState(res.data)
      return (res.result && res.result.code) || 'abort'
    },

    _syncBadgeState(data) {
      if (!data) return
      this.coins = Number(data.coins) || 0
      this.ownedBadges = Array.isArray(data.ownedBadges) ? data.ownedBadges.filter((v) => typeof v === 'string') : []
      this.activeBadge = typeof data.activeBadge === 'string' ? data.activeBadge : ''
    },

    // 切换佩戴：只允许已购徽章
    equipBadge(badgeId) {
      if (!this.ownedBadges.includes(badgeId)) return false
      if (this.activeBadge === badgeId) return true
      this.activeBadge = badgeId
      this.saveToStorage()
      return true
    },

    // 佩戴收藏/成就称号：最多 1 个，传空串取消
    equipCardTitle(titleId, achievements = []) {
      const id = typeof titleId === 'string' ? titleId : ''
      const outfitOwned = (this.companionOutfits && this.companionOutfits.owned) || []
      if (id && !isCardTitleUnlocked(id, this.companionCards.owned, achievements, outfitOwned)) return false
      if (this.activeCardTitle === id) return true
      this.activeCardTitle = id
      this.saveToStorage()
      return true
    },

    // 更新用户信息
    updateProfile(profile) {
      if (profile.nickname !== undefined) this.setNickname(profile.nickname)
      if (profile.avatar !== undefined) this.setAvatar(profile.avatar)
    },

    // 昵称：trim 后 1–12 个字符，空/纯空白直接拒绝
    setNickname(name) {
      const value = String(name === undefined || name === null ? '' : name).trim()
      const len = Array.from(value).length
      if (len < 1) return { ok: false, reason: 'empty' }
      if (len > 12) return { ok: false, reason: 'long' }
      if (value === this.nickname) return { ok: true }
      this.nickname = value
      this.saveToStorage()
      return { ok: true }
    },

    // 选择头像：空串 = 恢复默认；只校验 id 合法性，拥有关系由界面按成就/已购判断
    setAvatar(id) {
      const value = typeof id === 'string' ? id : ''
      if (value && !isAvatarId(value)) return false
      if (value === this.avatar) return true
      this.avatar = value
      this.saveToStorage()
      return true
    },

    // 金币购买头像：与徽章/装扮同一套事务，扣币与已拥有判定一致
    buyAvatar(id) {
      const item = avatarById(id)
      if (!item) return { ok: false, reason: 'missing' }
      if (!item.price) return { ok: false, reason: 'locked' }
      const res = transactLayer(STORAGE_KEYS.USER, (payload) => {
        const owned = Array.isArray(payload.ownedAvatars)
          ? payload.ownedAvatars.filter((v) => typeof v === 'string')
          : []
        if (owned.includes(id)) return { reason: 'nochange', result: { ok: false, reason: 'owned' } }
        const coins = Number(payload.coins) || 0
        if (coins < item.price) return { reason: 'nochange', result: { ok: false, reason: 'poor' } }
        const nextOwned = owned.concat(id)
        const nextCoins = coins - item.price
        return {
          data: { ...payload, coins: nextCoins, ownedAvatars: nextOwned, avatar: id },
          result: { ok: true, coins: nextCoins, ownedAvatars: nextOwned, avatar: id }
        }
      })
      if (res.ok && res.result && res.result.ok) {
        this.coins = res.result.coins
        this.ownedAvatars = res.result.ownedAvatars
        this.avatar = res.result.avatar
        return { ok: true }
      }
      if (res.data) {
        this.coins = Number(res.data.coins) || this.coins
        this.ownedAvatars = Array.isArray(res.data.ownedAvatars)
          ? res.data.ownedAvatars.filter((v) => typeof v === 'string')
          : this.ownedAvatars
      }
      return (res.result && res.result.ok === false) ? res.result : { ok: false, reason: 'abort' }
    },

    // 记录答题统计；refillMood 时把答对的心情回补并进同一次整层写入，
    // 避免冲刺赛每题「recordAnswer 保存 + 心情事务」两次落盘用户层
    recordAnswer(isCorrect, dateKey, refillMood) {
      this.totalAnswered = toNum(this.totalAnswered) + 1
      if (isCorrect) this.totalCorrect = toNum(this.totalCorrect) + 1

      // 学习日期与出游门槛共用同一个日期键，避免跨时区/跨天导致对不上
      const today = dateKey || getLocalDateKey()
      if (this.lastStudyDate !== today) {
        this.studyDays = toNum(this.studyDays) + 1
        this.lastStudyDate = today
      }

      if (refillMood && isCorrect) {
        const outfits = this.companionOutfits || {}
        const next = moodAfterAnswer(this.companionMood.value, true, outfits.wearingCharacter)
        if (next !== this.companionMood.value) {
          this.companionMood = { ...this.companionMood, value: next }
        }
      }

      this.saveToStorage()
    },

    // 只标记学习日，不计入累计答题数：挑战/错题重练等独立口径路径也要解锁当日出游。
    // dateKey 由调用方传入 store.getTodayStr()，与出游门槛使用同一套日期键。
    markStudyDay(dateKey) {
      const today = dateKey || getLocalDateKey()
      if (this.lastStudyDate === today) return false
      this.studyDays = toNum(this.studyDays) + 1
      this.lastStudyDate = today
      this.saveToStorage()
      return true
    },

    // ==================== 学习伙伴 ====================
    // 事务写入：读 localStorage 当前值 -> 改 -> 复核未变 -> 写穿；多标签不会重复扣币
    _companionTx(updater) {
      const res = transactLayer(STORAGE_KEYS.USER, (payload) => {
        const out = updater(normalizeCompanionFields(payload))
        if (!out || !out.data) return out
        // 无变化时不写盘，但仍要把 updater 的 result 带回给调用方
        if (companionSnapshotEqual(payload, out.data)) return { reason: 'nochange', result: out.result }
        return out
      })
      // 损坏层事务会被拒写并返回空 data：不能把这副空档套回内存（金币 0 / Lv1 / 卡片空）
      if (res && res.data && res.reason !== 'damaged') this.applyCompanionData(res.data)
      return res
    },

    applyCompanionData(data) {
      if (!data) return
      const u = normalizeCompanionFields(data)
      this.coins = Number(u.coins) || 0
      this.lastStudyDate = u.lastStudyDate || this.lastStudyDate
      this.companionMood = u.companionMood
      this.companionLevel = u.companionLevel
      this.companionExp = u.companionExp
      this.companionCards = u.companionCards
      this.companionCardSets = u.companionCardSets
      this.companionOutfits = u.companionOutfits
      this.companionExpedition = u.companionExpedition
      this.companionCollection = u.companionCollection
      this.companionPassive = u.companionPassive
      this.companionExpDaily = u.companionExpDaily
    },

    settleCompanion(todayKey, hasComboMaster) {
      return this._companionTx((payload) => {
        const settled = settleCompanionState(payload, todayKey)
        let data = settled.user
        if (hasComboMaster) data = unlockPassive(data, true, todayKey).data
        return {
          data,
          result: { rollback: settled.rollback, dayDiff: settled.dayDiff, decayed: settled.decayed }
        }
      })
    },

    feedCompanion(todayKey) {
      // 只认当日计数：昨天遗留的 feeds 不能把今天的第一次喂养挡成「已喂完」
      const mood = this.companionMood
      const feedsToday = mood && mood.date === todayKey ? (mood.feeds || 0) : 0
      const expectedSlot = feedsToday + 1
      return this._companionTx((payload) => {
        const out = feedCompanionState(payload, todayKey, expectedSlot)
        if (!out || !out.data || !out.result || !out.result.ok) return out
        // Lv2 起心情回补 +5%，与 Lv4/Lv7 的衰减减免并列（按本轮回补量四舍五入）
        const level = toNum(out.data.companionLevel, 1)
        const gain = toNum(out.result.mood)
        const bonus = level >= 2 && gain > 0 ? Math.round(gain * 0.05) : 0
        if (bonus > 0) {
          const current = out.data.companionMood || {}
          const before = toNum(current.value)
          const after = Math.min(100, before + bonus)
          if (after > before) {
            out.data.companionMood = { ...current, value: after }
            out.result.moodBonus = after - before
          }
        }
        return out
      })
    },

    // 出游连点防抖：500ms 内只结算一次，连点不会把第二档付费价一起扣掉
    companionOuting(todayKey) {
      const now = Date.now()
      if (now - lastCompanionOutingAt < 500) {
        return { result: { ok: false, reason: 'throttled' } }
      }
      lastCompanionOutingAt = now
      const exp = this.companionExpedition
      const used = exp && exp.date === todayKey ? (exp.freeUsed || 0) + (exp.paidUsed || 0) : 0
      const slot = used + 1
      // 侦察：出游消耗 -10%。先在同一事务里垫付折扣，余额校验按折后价生效
      const percent = personaOutingCoinPercent(this.companionOutfits && this.companionOutfits.wearingCharacter)
      const baseCost = toNum(OUTING_COSTS[slot - 1])
      const discount = percent > 0 && baseCost > 0 ? Math.round(baseCost * percent / 100) : 0
      return this._companionTx((payload) => {
        if (discount > 0) payload.coins = toNum(payload.coins) + discount
        const out = outingCompanionState(payload, todayKey, slot)
        if (!out || !out.data) return out
        if (out.result && out.result.ok) {
          if (discount > 0) {
            out.result.cost = Math.max(0, toNum(out.result.cost) - discount)
            out.result.discount = discount
          }
        } else if (discount > 0) {
          // 失败时撤掉垫付，避免凭空加币
          out.data.coins = Math.max(0, toNum(out.data.coins) - discount)
        }
        return out
      })
    },

    // 出游学科定向：只写 companionExpedition.targetGroup，空串表示不指定
    setExpeditionTarget(subjectId) {
      const res = this._companionTx((payload) => setExpeditionTargetState(payload, subjectId))
      return (res && res.result) || { ok: false, reason: 'abort' }
    },

    // 专属残片兑换整件
    exchangeCollectibleWithExclusive(id) {
      const res = this._companionTx((payload) => exchangeCollectibleWithExclusiveState(payload, id))
      return (res && res.result) || { ok: false, reason: 'abort' }
    },

    // 通用残片直接兑换整件（专属需求 × 3）
    exchangeCollectibleWithGeneric(id) {
      const res = this._companionTx((payload) => exchangeCollectibleWithGenericState(payload, id))
      return (res && res.result) || { ok: false, reason: 'abort' }
    },

    // 通用残片换专属（3:1）
    convertGenericToExclusive(id, times = 1) {
      const res = this._companionTx((payload) => convertGenericToExclusiveState(payload, id, times))
      return (res && res.result) || { ok: false, reason: 'abort' }
    },

    // 1.6.6 一次性清零：只清 companionCollection 整层，其它字段原样保留。
    // 由 cloudSync 在恢复登录态后调用（未登录不调用），重复启动时代际已达标直接跳过。
    // 本版写过（collectionGen ≥ 166）的收藏不清内容，只把代际推进到新一代，
    // 这样登录并入时既保住本版新攒的件，又不会让清零前的云端旧档整层覆盖回来。
    resetCollectionForV166(scope = '') {
      let resetAt = 0
      const res = this._companionTx((payload) => {
        const u = normalizeCompanionFields(payload)
        const r = resolveV166Reset(u.companionCollection, readLocalCollectionEpoch(scope))
        if (!r) return { reason: 'nochange', result: { ok: true, cleared: false } }
        u.companionCollection = r.collection
        resetAt = r.collection.collectionResetAt
        return {
          data: u,
          result: {
            ok: true,
            cleared: !!r.cleared,
            stamped: !!r.stamped,
            restored: !!r.restored,
            resetAt: r.collection.collectionResetAt
          }
        }
      })
      // 仅在事务真的写盘成功后记本机代际，避免写盘被跳过却把「已清零」记死
      const r = (res && res.result) || { ok: false, reason: 'abort' }
      if (r.ok && resetAt > 0 && res && res.data) writeLocalCollectionEpoch(resetAt, scope)
      return r
    },

    // 已购整套下架退款：4 套按原价一次性退回，账本去重，静默处理
    refundLegacyCompanionOutfits() {
      const res = this._companionTx((payload) => refundLegacyOutfitsState(payload))
      return (res && res.result) || { ok: false, refunded: 0 }
    },

    // 旧服装配饰下架退款：读原始载荷（先不归一化丢旧层），事务内加币 + 移除 owned + 清层 + 记账
    refundLegacyWardrobeItems() {
      const res = transactLayer(STORAGE_KEYS.USER, (payload) => migrateLegacyWardrobeState(payload))
      if (res && res.data && res.reason !== 'damaged' && res.reason !== 'nochange') {
        this.applyCompanionData(res.data)
      }
      if (res && res.result && typeof res.result === 'object') return res.result
      return { ok: false, reason: (res && res.reason) || 'abort', migrated: false, refunded: 0, items: [], clearedSlots: [] }
    },

    // 2.1.6 默认穿戴清理：把「未拥有却默认穿上」的旧层从存储里持久清掉，保留 owned/已购件
    cleanLegacyDefaultWear() {
      const res = transactLayer(STORAGE_KEYS.USER, (payload) => migrateLegacyDefaultWearState(payload))
      if (res && res.data && res.reason !== 'damaged' && res.reason !== 'nochange') {
        this.applyCompanionData(res.data)
      }
      if (res && res.result && typeof res.result === 'object') return res.result
      return { ok: false, reason: (res && res.reason) || 'abort', migrated: false, clearedSlots: [] }
    },

    // 角色购买/切换：未拥有扣币入库并切换，已拥有只切换性格
    buyCompanionCharacter(characterId) {
      const res = this._companionTx((payload) => buyCharacterState(payload, characterId))
      return (res && res.result) || { ok: false, reason: 'abort' }
    },

    // 已购立绘下架兜底：当前无下架角色，事务内直接 skipped，不写盘不返币
    refundDelistedIllustration() {
      const res = this._companionTx((payload) => refundIllustrationState(payload))
      return (res && res.result) || { ok: false, refunded: 0 }
    },

    // 分层装扮：已购只切换，未购直购并穿上；成就型由 granted 授权，不写 owned
    wearPartnerLayer(slot, id, granted = false) {
      const res = this._companionTx((payload) => wearLayerState(payload, slot, id, granted))
      return (res && res.result) || { ok: false, reason: 'abort' }
    },

    buyPartnerLayer(slot, id) {
      const res = this._companionTx((payload) => buyLayerState(payload, slot, id))
      return (res && res.result) || { ok: false, reason: 'abort' }
    },

    removePartnerLayer(slot) {
      const res = this._companionTx((payload) => removeLayerState(payload, slot))
      return (res && res.result) || { ok: false, reason: 'abort' }
    },

    // 成就饰品幂等发放：只追加未拥有的件，不扣金币、不写穿戴层
    grantCompanionLayers(ids) {
      const list = Array.isArray(ids) ? ids.filter((id) => typeof id === 'string' && id) : []
      if (!list.length) return { ok: true, added: [] }
      const res = this._companionTx((payload) => {
        const owned = payload.companionOutfits && Array.isArray(payload.companionOutfits.owned)
          ? payload.companionOutfits.owned
          : []
        const nextOwned = owned.slice()
        const added = []
        list.forEach((id) => {
          if (!nextOwned.includes(id)) {
            nextOwned.push(id)
            added.push(id)
          }
        })
        if (!added.length) return { reason: 'nochange', result: { ok: true, added: [] } }
        return {
          data: {
            ...payload,
            companionOutfits: { ...(payload.companionOutfits || {}), owned: nextOwned }
          },
          result: { ok: true, added }
        }
      })
      return (res && res.result) || { ok: false, added: [] }
    },

    // 批量试穿结算：一次事务扣总价，整单成功或整单拒绝（余额不足零扣费）
    buyPartnerLayers(entries) {
      const res = this._companionTx((payload) => buyLayersState(payload, entries))
      return (res && res.result) || { ok: false, reason: 'abort' }
    },

    // 答题解锁知识卡：只追加未拥有的卡，不扣金币
    unlockKnowledgeCards(cardIds) {
      const res = this._companionTx((payload) => unlockKnowledgeCardsState(payload, cardIds))
      return (res && res.result) || { ok: false, count: 0, added: [], newlyUnlockedGifts: [] }
    },

    // 知识卡成套记录：只补 claimed，不发金币
    settleCardSets() {
      const res = this._companionTx((payload) => settleCardSetRewardsState(payload))
      return (res && res.result) || { ok: false, reason: 'abort' }
    },

    // 记录一次卡面阅读：同一天同一张卡最多 +1，避免反复进出刷数
    recordCardView(cardId) {
      if (!cardId) return { ok: false, views: 0 }
      const now = Date.now()
      const prev = this.cardReview && this.cardReview[cardId] ? this.cardReview[cardId] : { views: 0, lastAt: 0 }
      const sameDay = prev.lastAt > 0 && getLocalDateKey(prev.lastAt) === getLocalDateKey(now)
      const views = sameDay ? prev.views : Math.min(999, (prev.views || 0) + 1)
      this.cardReview = { ...this.cardReview, [cardId]: { views, lastAt: now } }
      this.saveToStorage()
      return { ok: true, views }
    },

    // 卡面笔记：同卡同块后写覆盖先写；传空文本写墓碑表示删除
    setCardNote(cardId, blockId, rawText) {
      if (!cardId || !blockId) return { ok: false, text: '' }
      const text = clampNoteText(rawText)
      const now = Date.now()
      const res = transactLayer(STORAGE_KEYS.USER, (payload) => {
        const notes = normalizeCardNotes(payload.cardNotes)
        const prev = notes[cardId] && notes[cardId][blockId]
        if (!text && !prev) return { reason: 'nochange', result: { cardNotes: notes, text: '' } }
        // 同一毫秒内改写也要让后写更大，避免两端 at 相等时旧句胜出
        const at = prev && prev.at >= now ? prev.at + 1 : now
        const next = normalizeCardNotes({
          ...notes,
          [cardId]: { ...(notes[cardId] || {}), [blockId]: { text, at } }
        })
        return {
          data: { ...payload, cardNotes: next },
          result: { cardNotes: next, text }
        }
      })
      if (res.result && res.result.cardNotes) this.cardNotes = res.result.cardNotes
      else if (res.data && res.reason !== 'damaged') this.cardNotes = normalizeCardNotes(res.data.cardNotes)
      return { ok: res.ok, text }
    },

    // 每日计划：单日一条，跨端同一天取并集；写穿后同步回内存
    setDailyPlan(plan) {
      const res = transactLayer(STORAGE_KEYS.USER, (payload) => {
        const next = normalizeDailyPlan(plan)
        return { data: { ...payload, dailyPlan: next }, result: next }
      })
      if (res.result && 'date' in res.result) this.dailyPlan = res.result
      else if (res.data && res.reason !== 'damaged') this.dailyPlan = normalizeDailyPlan(res.data.dailyPlan)
      return this.dailyPlan
    },

    // 标记本日连击已结算，避免同一天重复 +1
    markDailyPlanCredited(dateKey) {
      const res = transactLayer(STORAGE_KEYS.USER, (payload) => {
        const current = normalizeDailyPlan(payload.dailyPlan)
        if (current.date !== dateKey || current.credited) return { reason: 'nochange', result: current }
        const next = { ...current, credited: true, updatedAt: Date.now() }
        return { data: { ...payload, dailyPlan: next }, result: next }
      })
      if (res.result && 'date' in res.result) this.dailyPlan = res.result
      else if (res.data && res.reason !== 'damaged') this.dailyPlan = normalizeDailyPlan(res.data.dailyPlan)
      return this.dailyPlan
    },

    // 答题成长：每关 +5、每答对 +1，结果页结算一次；日帽按本地日键
    gainCompanionExp(amount) {
      const res = this._companionTx((payload) => gainCompanionExpState(payload, amount, getLocalDateKey()))
      return (res && res.result) || { ok: false, reason: 'abort' }
    },

    // 结算被判「已发」时的对等回滚：只从当前存档里减去本次实发的伙伴经验。
    // 用差量而不是恢复旧快照，避免把另一个标签刚写进去的正常进度覆盖掉
    rollbackCompanionExp(totalGain, dailyGain) {
      const gain = Math.max(0, Math.round(Number(totalGain) || 0))
      const daily = Math.max(0, Math.round(Number(dailyGain) || 0))
      if (!gain) return { ok: true, gain: 0 }
      const key = getLocalDateKey()
      const res = this._companionTx((payload) => {
        const u = normalizeCompanionFields(payload)
        u.companionExp = Math.max(0, u.companionExp - gain)
        // 升级不回收，但经验减回去后等级不能高于经验对应的等级
        u.companionLevel = Math.max(1, Math.min(u.companionLevel, levelForExp(u.companionExp)))
        if (u.companionExpDaily.date === key && daily > 0) {
          u.companionExpDaily = {
            ...u.companionExpDaily,
            gained: Math.max(0, u.companionExpDaily.gained - daily)
          }
        }
        return { data: u, result: { ok: true, gain } }
      })
      return (res && res.result) || { ok: false, gain: 0 }
    },

    // 答题回补心情：按角色曲线回补，答错不变。逐题调用，无变化不写盘
    applyAnswerMood(isCorrect) {
      const res = this._companionTx((payload) => {
        const u = normalizeCompanionFields(payload)
        const next = moodAfterAnswer(u.companionMood.value, isCorrect, u.companionOutfits.wearingCharacter)
        if (next === u.companionMood.value) {
          return { reason: 'nochange', result: { ok: true, changed: false, mood: next } }
        }
        u.companionMood = { ...u.companionMood, value: next }
        return { data: u, result: { ok: true, changed: true, mood: next } }
      })
      return (res && res.result) || { ok: false, changed: false, reason: 'abort' }
    },

    // 保存到存储
    saveToStorage() {
      dataManager.saveUser({
        userId: this.userId,
        nickname: this.nickname,
        avatar: this.avatar,
        ownedAvatars: this.ownedAvatars.slice(),
        createdAt: this.createdAt,
        level: this.level,
        exp: this.exp,
        coins: this.coins,
        totalAnswered: this.totalAnswered,
        totalCorrect: this.totalCorrect,
        studyDays: this.studyDays,
        lastStudyDate: this.lastStudyDate,
        ownedBadges: this.ownedBadges.slice(),
        activeBadge: this.activeBadge,
        activeCardTitle: this.activeCardTitle,
        activeLevelTitle: this.activeLevelTitle,
        ownedShopItems: [...this.ownedShopItems],
        activeThemeSkin: this.activeThemeSkin,
        companionMood: this.companionMood,
        companionLevel: this.companionLevel,
        companionExp: this.companionExp,
        companionCards: this.companionCards,
        companionCardSets: this.companionCardSets,
        companionOutfits: this.companionOutfits,
        companionExpedition: this.companionExpedition,
        companionCollection: this.companionCollection,
        companionPassive: this.companionPassive,
        companionExpDaily: this.companionExpDaily,
        cardReview: this.cardReview,
        cardNotes: this.cardNotes,
        dailyPlan: this.dailyPlan,
        themeMode: this.themeMode,
        repeatCoinDaily: this.repeatCoinDaily
      })
    },

    // 从存储加载（用于外部调用刷新）
    // 存储为空时必须回落到默认值，否则换账号后仍会残留上一账号的资料
    loadFromStorage() {
      // 存档读不出来时不要把空对象套进 store：金币 0 / Lv1 / 卡片空会和磁盘原文不一致，
      // 还会带动卡片成套、成就等按空档补写。保持当前内存内容，标记只读等恢复或重启。
      if (isLayerDamaged(STORAGE_KEYS.USER)) {
        userLayerDamaged = true
        return
      }
      userLayerDamaged = false
      const saved = dataManager.loadUser()
      // 直接赋值而不是 $patch：换账号后 companionCards / cardNotes / cardReview 等对象字段
      // 必须被整体替换，$patch 的深合并会把上一账号的残片、退款台账、已有序号留在内存里
      Object.assign(this, {
        userId: saved.userId || generateUserId(),
        nickname: saved.nickname || '时空探险家',
        avatar: saved.avatar || '',
        ownedAvatars: Array.isArray(saved.ownedAvatars) ? saved.ownedAvatars.filter((v) => typeof v === 'string') : [],
        createdAt: saved.createdAt || Date.now(),
        level: saved.level || 1,
        exp: saved.exp || 0,
        coins: saved.coins || 0,
        totalAnswered: saved.totalAnswered || 0,
        totalCorrect: saved.totalCorrect || 0,
        studyDays: saved.studyDays || 0,
        lastStudyDate: saved.lastStudyDate || null,
        ownedBadges: Array.isArray(saved.ownedBadges) ? saved.ownedBadges.filter((v) => typeof v === 'string') : [],
        activeBadge: typeof saved.activeBadge === 'string' ? saved.activeBadge : '',
        activeCardTitle: typeof saved.activeCardTitle === 'string' ? saved.activeCardTitle : '',
        activeLevelTitle: typeof saved.activeLevelTitle === 'string' ? saved.activeLevelTitle : '',
        ownedShopItems: Array.isArray(saved.ownedShopItems) ? saved.ownedShopItems.filter((v) => typeof v === 'string') : [],
        activeThemeSkin: typeof saved.activeThemeSkin === 'string' ? saved.activeThemeSkin : '',
        ...pickCompanionFields(saved),
        cardReview: normalizeCardReview(saved.cardReview),
        cardNotes: normalizeCardNotes(saved.cardNotes),
        dailyPlan: normalizeDailyPlan(saved.dailyPlan),
        themeMode: normalizeThemeMode(saved.themeMode),
        // 云同步/导入落地后同步刷新日帽，避免沿用同步前的旧额度
        repeatCoinDaily: normalizeRepeatCoinDaily(saved.repeatCoinDaily)
      })
      applyTheme(this.themeMode)
    },

    // 外观档位：写存档并立刻生效，不重启
    setThemeMode(mode) {
      this.themeMode = normalizeThemeMode(mode)
      applyTheme(this.themeMode)
      this.saveToStorage()
      return this.themeMode
    },

    // 重置用户数据（谨慎使用）
    resetAll() {
      this.userId = generateUserId()
      this.nickname = '时空探险家'
      this.avatar = ''
      this.level = 1
      this.exp = 0
      this.coins = 0
      this.totalAnswered = 0
      this.totalCorrect = 0
      this.studyDays = 0
      this.lastStudyDate = null
      this.ownedBadges = []
      this.activeBadge = ''
      this.activeCardTitle = ''
      this.activeLevelTitle = ''
      this.ownedShopItems = []
      this.activeThemeSkin = ''
      this.cardNotes = {}
      this.dailyPlan = normalizeDailyPlan(null)
      this.repeatCoinDaily = normalizeRepeatCoinDaily(null)
      this.saveToStorage()
    }
  }
})
