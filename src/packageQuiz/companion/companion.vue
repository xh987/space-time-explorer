<template>
  <view class="companion-page" :class="themeSkinClass">
    <view class="companion-body">
      <view class="companion-head">
        <image class="companion-head-avatar" src="/static/companion/guide-avatar.webp" mode="aspectFill" />
        <view class="companion-head-info">
          <text class="companion-name">星芽 · 学习伙伴</text>
          <text class="companion-sub">Lv.{{ userStore.companionLevel }} {{ companionLevelTitle }} · {{ companionMoodText }}</text>
          <text class="companion-sub2">金币 {{ userStore.coins }}</text>
        </view>
        <image class="companion-mood-face" :key="companionMoodFace" :src="companionMoodFace" mode="aspectFit" />
      </view>

      <view v-if="decayNotice" class="companion-notice">
        <text class="companion-notice-text">{{ decayNotice }}</text>
        <text class="companion-notice-close" @tap="decayNotice = ''">✕</text>
      </view>

      <view class="companion-hero-wrap" :class="{ 'is-away': outingUsed > 0 }" @tap="pokeHero">
        <view class="companion-hero" :class="{ 'is-poked': heroPoked }">
          <PartnerAvatar :w="327" :h="327" view="full" :mood="userStore.companionMood.value" :layers="previewLayers" />
        </view>
        <text v-if="heroPoked" class="companion-hero-heart">❤</text>
        <text v-if="wornOutfitName" class="companion-hero-tag">当前形象 · {{ wornOutfitName }}</text>
        <text class="companion-hero-status">{{ expeditionStatusText }}</text>
      </view>

      <view class="companion-bars">
        <view class="companion-bar-row">
          <image class="companion-bar-icon" src="/static/companion/icon-mood.webp" mode="aspectFit" />
          <text class="companion-bar-label">心情</text>
          <view class="companion-bar"><view class="companion-bar-fill mood" :style="{ width: userStore.companionMood.value + '%' }"></view></view>
          <text class="companion-bar-value">{{ userStore.companionMood.value }}/100</text>
        </view>
        <view class="companion-bar-row">
          <image class="companion-bar-icon" src="/static/companion/icon-exp.webp" mode="aspectFit" />
          <text class="companion-bar-label">升级</text>
          <view class="companion-bar"><view class="companion-bar-fill exp" :style="{ width: companionLevelPercent + '%' }"></view></view>
          <text class="companion-bar-value">{{ userStore.companionLevel >= 5 ? '已满级' : userStore.companionExp + '/' + companionNextExp }}</text>
        </view>
      </view>
      <text v-if="companionExpLeft > 0" class="companion-exp-hint">距 Lv.{{ userStore.companionLevel + 1 }} 还差 {{ companionExpLeft }} 经验</text>
      <view v-if="userStore.companionMood.value < 40" class="companion-warning">
        <text>心情低于 40：出游带回知识卡概率降到 40%，伴手礼概率升到 30%</text>
      </view>

      <view class="companion-actions-wrap">
        <image class="companion-actions-bg" src="/static/companion/scene-expedition.webp" mode="aspectFill" />
        <view class="companion-actions">
          <view class="companion-action" :class="{ disabled: !canFeed }" @tap="doFeed">
            <image class="companion-action-icon" src="/static/companion/icon-coin.webp" mode="aspectFit" />
            <text class="companion-action-title">喂饼干</text>
            <text class="companion-action-sub">{{ feedSubText }}</text>
          </view>
          <view class="companion-action" :class="{ disabled: !canOuting }" @tap="doOuting">
            <image class="companion-action-icon" src="/static/companion/icon-expedition.webp" mode="aspectFit" />
            <text class="companion-action-title">伙伴出游</text>
            <text class="companion-action-sub">{{ outingSubText }}</text>
          </view>
        </view>
      </view>

      <view class="companion-tip">
        <text>当日答题并喂食后才能出游；免费 1 次，付费 6 次共 300 金币（25/35/45/55/65/75）。</text>
      </view>
      <view class="companion-target">
        <text class="companion-target-label">保底定向</text>
        <picker class="companion-target-picker" :range="targetLabels" :value="targetIndex" @change="onTargetChange">
          <text class="companion-target-value">{{ targetGroupItem.short }} · {{ targetGroupItem.name }} ▾</text>
        </picker>
        <text class="companion-target-pity">{{ pityLeft > 0 ? '再 ' + pityLeft + ' 次付费必出' : '下次付费必出' }}</text>
      </view>

      <view class="companion-section">
        <view class="companion-section-head">
          <view class="companion-section-label">
            <image class="companion-section-icon" src="/static/companion/icon-card.webp" mode="aspectFit" />
            <text class="companion-section-title">知识卡片收集 {{ companionOwnedCount }}/{{ companionCardTotal }}</text>
          </view>
          <text class="companion-section-sub">答题解锁 · 重复卡转 20 金币</text>
        </view>
        <view class="companion-groups">
          <view v-for="group in companionUnlockGroups" :key="group.key" class="companion-group">
            <text class="companion-group-name">{{ group.short }}</text>
            <view class="companion-group-bar"><view class="companion-group-fill" :style="{ width: Math.min(100, group.owned * 20) + '%' }"></view></view>
            <text class="companion-group-count">{{ group.owned }}/5</text>
            <text class="companion-group-state">{{ group.unlocked ? '已解锁' : '未解锁' }}</text>
          </view>
        </view>
      </view>

      <view class="companion-section">
        <view class="companion-section-head">
          <view class="companion-section-label">
            <image class="companion-section-icon" src="/static/companion/icon-outfit.webp" mode="aspectFit" />
            <text class="companion-section-title">伙伴装扮</text>
          </view>
          <text class="companion-section-sub">一键套用 · 集齐 5 张不同卡或直购解锁</text>
        </view>
        <view class="companion-outfits">
          <view
            v-for="item in companionOutfits"
            :key="item.outfitId"
            class="companion-outfit"
            :class="{ locked: !item.owned, active: userStore.companionOutfits.wearing === item.outfitId }"
            @tap="item.owned ? wearOutfit(item) : goShop()"
          >
            <view class="companion-outfit-thumb">
              <image class="companion-outfit-img" :src="outfitImage(item.outfitId)" mode="widthFix" />
            </view>
            <image v-if="!item.owned" class="companion-outfit-lock" src="/static/companion/icon-lock.webp" mode="aspectFit" />
            <text class="companion-outfit-name">{{ item.name }}</text>
            <text class="companion-outfit-state">{{ item.owned ? (userStore.companionOutfits.wearing === item.outfitId ? '使用中' : '一键套用') : '去商店解锁' }}</text>
          </view>
        </view>
      </view>

      <!-- 自由搭配：7 个可购槽位，点已拥有立即穿，点未拥有先试穿再购买 -->
      <view class="companion-section">
        <view class="companion-section-head">
          <view class="companion-section-label">
            <image class="companion-section-icon" src="/static/companion/icon-outfit.webp" mode="aspectFit" />
            <text class="companion-section-title">自由搭配</text>
          </view>
          <view class="partner-mini">
            <text class="partner-mini-label">答题页预览</text>
            <PartnerAvatar :w="56" :h="80" view="head" :mood="userStore.companionMood.value" :layers="previewLayers" />
          </view>
        </view>
        <view v-if="tryOnCount > 0" class="partner-trybar">
          <view class="partner-trybar-info">
            <text class="partner-trybar-title">试穿 {{ tryOnCount }} 件 · 合计 {{ tryOnTotal }} 金币</text>
            <text v-if="tryOnMiniHint" class="partner-trybar-hint">{{ tryOnMiniHint }}</text>
          </view>
          <text class="partner-trybar-btn" @tap="buyAllTryOn">全部购买</text>
          <text class="partner-trybar-cancel" @tap="clearTryOn">清空试穿</text>
        </view>
        <view v-for="row in wardrobeRows" :key="row.slot" class="partner-slot">
          <text class="partner-slot-name">{{ row.name }}</text>
          <scroll-view scroll-x class="partner-slot-scroll">
            <view class="partner-chips">
              <view
                v-for="item in row.items"
                :key="item.id"
                class="partner-chip"
                :class="{
                  active: isWorn(row.slot, item.id),
                  owned: layerOwned(item.id),
                  trying: isTrying(row.slot, item.id),
                  hidden: isHiddenByTryOn(item.id)
                }"
                @tap="pickLayer(row.slot, item)"
              >
                <text v-if="isTrying(row.slot, item.id)" class="partner-chip-tag">试穿</text>
                <view class="partner-chip-thumb">
                  <view v-if="item.bg" class="partner-swatch" :style="{ backgroundImage: item.bg }"></view>
                  <view v-else-if="item.color" class="partner-swatch" :style="{ backgroundColor: item.color }"></view>
                  <image v-else class="partner-thumb-img" :src="item.thumb" :style="thumbStyle(item, 40)" mode="scaleToFill" />
                </view>
                <text class="partner-chip-name">{{ item.name }}</text>
                <text class="partner-chip-state">{{ chipState(row.slot, item) }}</text>
                <text v-if="item.minSize >= 72" class="partner-chip-hint">答题页不显示</text>
              </view>
            </view>
          </scroll-view>
        </view>
      </view>

      <view class="companion-section">
        <view class="companion-section-head">
          <view class="companion-section-label">
            <image class="companion-section-icon" src="/static/companion/icon-outfit.webp" mode="aspectFit" />
            <text class="companion-section-title">伙伴角色</text>
          </view>
          <text class="companion-section-sub">只影响性格与互动，不改变外观 · 学者 经验+10% / 侦察 出游金币+10%</text>
        </view>
        <view class="companion-outfits">
          <view
            v-for="item in companionCharacters"
            :key="item.id"
            class="companion-outfit"
            :class="{ locked: !item.owned, active: item.wearing }"
            @tap="pickCharacter(item)"
          >
            <view class="companion-outfit-thumb">
              <image class="companion-outfit-img" :src="characterImage(item.image)" mode="widthFix" />
            </view>
            <image v-if="!item.owned" class="companion-outfit-lock" src="/static/companion/icon-lock.webp" mode="aspectFit" />
            <text class="companion-outfit-name">{{ item.name }} · {{ item.tagline }}</text>
            <text class="companion-outfit-state">{{ item.owned ? (item.wearing ? '使用中' : '点击切换') : '已下架' }}</text>
          </view>
        </view>
      </view>

      <view class="companion-section">
        <view class="companion-section-head">
          <view class="companion-section-label">
            <image class="companion-section-icon" src="/static/companion/icon-passive.webp" mode="aspectFit" />
            <text class="companion-section-title">被动 · 陪读专注</text>
          </view>
          <text class="companion-section-sub">{{ passiveActive ? '生效中' : '未解锁' }}</text>
        </view>
        <text class="companion-passive">徽章「连击大师」：金币 +10%，Lv5 提升至 +20%；Lv3 +5%，佩戴角色 +5%，当前合计 +{{ coinBonusPercent }}%。</text>
        <text class="companion-passive">Lv2 出游出卡率 +5% · Lv4 心情日衰减 20→15 · 每关 +5、每答对 +1 伙伴经验。</text>
      </view>

      <view v-if="userStore.companionExpedition.last" class="companion-last">
        <text class="companion-last-title">上次出游</text>
        <text class="companion-last-text">{{ lastOutingText }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { useUserStore } from '../../stores/user'
import { THEME_CLASS } from '../../utils/shop'
import {
  OUTFIT_GROUPS,
  COMPANION_CHARACTERS,
  OUTING_COSTS,
  OUTING_MAX,
  LEVEL_THRESHOLDS,
  FEED_COST,
  FEED_MAX,
  groupProgress,
  getCardPool,
  getCardPackGroups,
  moodLabel,
  passiveBonus,
  applyFaceConflicts,
  composeTryOnLayers
} from '../../utils/companion'
import { WARDROBE_SLOTS, SLOT_NAMES, LEGACY_LAYER_ITEMS, itemsOfSlot, thumbStyle, layerOwnedBy } from '../../utils/partnerItems'
import { lookHasLayers } from '../../utils/partnerCatalog'
import PartnerAvatar from '../../components/PartnerAvatar.vue'

const store = useGameStore()
const userStore = useUserStore()
const themeSkinClass = computed(() => THEME_CLASS[userStore.activeThemeSkin] || '')

const todayKey = () => store.getTodayStr()
const hasComboMaster = computed(() => store.achievements.includes('combo_master'))
const LEVEL_TITLES = ['初识', '熟悉', '默契', '信赖', '同行']
const companionLevelTitle = computed(() => LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, userStore.companionLevel - 1)])
const companionMoodText = computed(() => moodLabel(userStore.companionMood.value))
const companionMoodFace = computed(() => {
  const v = userStore.companionMood.value
  if (v < 20) return '/static/companion/guide-tired.webp'
  if (v < 40) return '/static/companion/guide-low.webp'
  if (v >= 80) return '/static/companion/guide-happy.webp'
  return '/static/companion/guide-calm.webp'
})
const companionGroupState = computed(() => groupProgress(userStore))
const companionUnlockGroups = computed(() => OUTFIT_GROUPS.map((g) => {
  const item = companionGroupState.value[g.key] || { owned: 0, total: 0 }
  return { ...g, owned: item.owned, total: item.total, unlocked: item.owned >= 5 }
}))
const companionOutfits = computed(() => OUTFIT_GROUPS.map((g) => ({
  ...g,
  owned: userStore.companionOutfits.owned.includes(g.outfitId)
})))
const companionCharacters = computed(() => COMPANION_CHARACTERS.map((c) => ({
  ...c,
  owned: userStore.companionOutfits.owned.includes(c.id),
  wearing: userStore.companionOutfits.wearingCharacter === c.id
})))

// 出游保底定向组：原生 picker 选择，写入 companionExpedition.targetGroup
const targetGroups = getCardPackGroups()
const targetLabels = targetGroups.map((g) => `${g.short} · ${g.name}`)
const targetIndex = computed(() => {
  const key = userStore.companionExpedition.targetGroup
  const idx = targetGroups.findIndex((g) => g.key === key)
  return idx < 0 ? 0 : idx
})
const targetGroupItem = computed(() => targetGroups[targetIndex.value])
const pityLeft = computed(() => {
  const pity = Number(userStore.companionExpedition.pity) || 0
  return Math.max(0, 3 - pity)
})
const onTargetChange = (e) => {
  const index = Number(e.detail.value) || 0
  userStore.setExpeditionTarget(targetGroups[index].key)
}
const companionOwnedCount = computed(() => userStore.companionCards.owned.length)
const companionCardTotal = getCardPool().length
const companionNextExp = computed(() => {
  const level = userStore.companionLevel
  return level >= 5 ? LEVEL_THRESHOLDS[4] : LEVEL_THRESHOLDS[level]
})
const companionLevelPercent = computed(() => {
  const level = userStore.companionLevel
  if (level >= 5) return 100
  const prev = LEVEL_THRESHOLDS[level - 1]
  const next = LEVEL_THRESHOLDS[level]
  if (!next || next <= prev) return 100
  return Math.max(0, Math.min(100, Math.round(((userStore.companionExp - prev) / (next - prev)) * 100)))
})
const outingUsed = computed(() => userStore.companionExpedition.freeUsed + userStore.companionExpedition.paidUsed)
const nextOutingCost = computed(() => OUTING_COSTS[Math.min(OUTING_COSTS.length - 1, outingUsed.value)] || 0)
const canFeed = computed(() => userStore.companionMood.feeds < FEED_MAX && userStore.coins >= FEED_COST)
const canOuting = computed(() => {
  if (outingUsed.value >= OUTING_MAX) return false
  if (userStore.lastStudyDate !== todayKey()) return false
  if (userStore.companionMood.feeds < 1) return false
  return userStore.coins >= nextOutingCost.value
})
const feedSubText = computed(() => {
  const feeds = userStore.companionMood.feeds
  if (feeds >= FEED_MAX) return `今日已喂完 · ${FEED_MAX}/${FEED_MAX}`
  if (userStore.coins < FEED_COST) return `金币不足 · 差 ${FEED_COST - userStore.coins}`
  if (userStore.companionMood.value >= 100) return '心情已满 · 仅得经验 +10'
  return `${FEED_COST} 金币 · 今日 ${feeds}/${FEED_MAX}`
})
const outingSubText = computed(() => {
  if (canOuting.value) return `${nextOutingCost.value === 0 ? '免费' : nextOutingCost.value + ' 金币'} · 今日 ${outingUsed.value}/${OUTING_MAX}`
  if (outingUsed.value >= OUTING_MAX) return '今日已用完'
  if (userStore.lastStudyDate !== todayKey()) return '先完成今日答题'
  if (userStore.companionMood.feeds < 1) return '先喂一次饼干'
  return `金币不足 · 差 ${nextOutingCost.value - userStore.coins}`
})
const passiveActive = computed(() => userStore.companionPassive.unlocked)
const coinBonusPercent = computed(() => Math.round(passiveBonus(userStore) * 100))
const outfitImage = (id) => `/static/companion/${id}.webp`
const characterImage = (image) => `/static/companion/${image}.webp`
const wornOutfitId = computed(() => userStore.companionOutfits.wearing || '')
const lookLayers = computed(() => userStore.companionOutfits.layers || {})
const lookActive = computed(() => lookHasLayers(lookLayers.value))
// 试穿：只存在本页内存，不写 layers / wearing，也不进存档与云同步；退出页面随组件销毁
const tryOnMap = ref({}) // slot -> { slot, item }
const tryOnItems = computed(() => Object.values(tryOnMap.value))
const tryOnCount = computed(() => tryOnItems.value.length)
const tryOnTotal = computed(() => tryOnItems.value.reduce((sum, entry) => sum + (Number(entry.item.price) || 0), 0))
const isTrying = (slot, id) => Boolean(tryOnMap.value[slot]) && tryOnMap.value[slot].item.id === id
// 试穿与已穿件叠成完整形象；互斥规则与正式穿戴同一份实现，逐件按加入顺序解析
const tryOnEntries = computed(() => tryOnItems.value.map((entry) => ({ slot: entry.slot, id: entry.item.id })))
const composedTryOn = computed(() => composeTryOnLayers(lookLayers.value, tryOnEntries.value))
const previewLayers = computed(() => composedTryOn.value.layers)
// 被试穿件按互斥规则暂时隐藏的已穿件：只用于界面标记，存储不变
const hiddenByTryOn = computed(() => new Set(composedTryOn.value.removed.map((r) => r.itemId)))
const isHiddenByTryOn = (id) => hiddenByTryOn.value.has(id)
const tryOnMiniHint = computed(() => {
  const small = tryOnItems.value.filter((entry) => entry.item.minSize >= 72).map((entry) => entry.item.name)
  return small.length ? `${small.join('、')} 答题页不显示` : ''
})
const chipState = (slot, item) => {
  if (isTrying(slot, item.id)) return `试穿中 · ${item.price} 金币`
  if (isWorn(slot, item.id)) return isHiddenByTryOn(item.id) ? '试穿中隐藏' : '使用中'
  if (layerOwned(item.id)) return '已拥有'
  return item.achievement ? '成就解锁' : item.price + ' 金币'
}
// 老档案迁走的 face-glasses / face-mask 只有拥有者才在 chip 里回显
const wardrobeRows = computed(() => WARDROBE_SLOTS.map((slot) => {
  const items = itemsOfSlot(slot).slice()
  LEGACY_LAYER_ITEMS.forEach((item) => {
    if (item.slot === slot && userStore.companionOutfits.owned.includes(item.id)) items.push(item)
  })
  return { slot, name: SLOT_NAMES[slot], items }
}))
// 已拥有 = 金币买过 ∪ 绑定成就已达成（成就型不出售）
const layerOwned = (id) => layerOwnedBy(id, userStore.companionOutfits.owned, store.achievements)
const isWorn = (slot, id) => lookLayers.value[slot] === id
// 穿戴/购买后统一提示：冲突件被自动摘下时一并说明，避免“两个都像在使用中”
const layerResultToast = (res, okText) => {
  if (!res || !res.ok) return
  const removed = res.removed || []
  const title = removed.length
    ? `${okText}，已自动摘下${removed.map((r) => r.name).join('、')}`
    : okText
  uni.showToast({ title, icon: 'none' })
}
const removeTryOn = (slot) => {
  if (!tryOnMap.value[slot]) return
  const next = { ...tryOnMap.value }
  delete next[slot]
  tryOnMap.value = next
}
const clearTryOn = () => {
  tryOnMap.value = {}
}
// 加入试穿：同槽替换，并按正式穿戴同一套互斥规则摘掉冲突的试穿件
const addTryOn = (slot, item) => {
  const next = { ...tryOnMap.value }
  delete next[slot]
  const probe = { ...lookLayers.value }
  Object.values(next).forEach((entry) => {
    applyFaceConflicts({ layers: probe }, entry.slot, entry.item.id)
    probe[entry.slot] = entry.item.id
  })
  const removed = applyFaceConflicts({ layers: probe }, slot, item.id)
  const dropped = []
  const hidden = []
  removed.forEach((r) => {
    const hit = Object.keys(next).find((key) => next[key].item.id === r.itemId)
    if (hit) {
      dropped.push(next[hit].item.name)
      delete next[hit]
    } else {
      hidden.push(r.name)
    }
  })
  next[slot] = { slot, item }
  tryOnMap.value = next
  const tips = []
  if (dropped.length) tips.push(`已替换试穿中的${dropped.join('、')}`)
  if (hidden.length) tips.push(`试穿时暂时隐藏${hidden.join('、')}，购买后才会真正摘下`)
  if (tips.length) uni.showToast({ title: tips.join('；'), icon: 'none' })
}
const pickLayer = (slot, item) => {
  if (isTrying(slot, item.id)) {
    removeTryOn(slot)
    return
  }
  if (isWorn(slot, item.id)) return
  if (!layerOwned(item.id)) {
    if (item.achievement) {
      uni.showToast({ title: `成就解锁 · ${item.condition}`, icon: 'none' })
      return
    }
    addTryOn(slot, item)
    return
  }
  const res = userStore.wearPartnerLayer(slot, item.id, layerOwned(item.id))
  removeTryOn(slot)
  layerResultToast(res, `已换上${item.name}`)
}
const poorToast = (price) => {
  uni.showToast({ title: `金币不足 · 差 ${price - userStore.coins}`, icon: 'none' })
}
// 全部购买：一次事务扣总价，整单成功或整单拒绝；成功后清空试穿态
const buyAllTryOn = () => {
  const entries = tryOnItems.value.map((entry) => ({ slot: entry.slot, id: entry.item.id }))
  if (!entries.length) return
  const total = tryOnTotal.value
  if (userStore.coins < total) {
    poorToast(total)
    return
  }
  const res = userStore.buyPartnerLayers(entries)
  if (!res.ok) {
    if (res.reason === 'poor') poorToast(res.cost || total)
    else if (res.reason === 'locked') uni.showToast({ title: '含成就解锁件，无法购买', icon: 'none' })
    else uni.showToast({ title: '购买未完成，金币未变', icon: 'none' })
    return
  }
  clearTryOn()
  const removed = res.removed || []
  const title = removed.length
    ? `已购入 ${res.count} 件 · ${res.cost} 金币，已自动摘下${removed.map((r) => r.name).join('、')}`
    : `已购入 ${res.count} 件 · ${res.cost} 金币`
  uni.showToast({ title, icon: 'none' })
}
const wornOutfitName = computed(() => {
  if (tryOnCount.value) return `试穿 ${tryOnCount.value} 件`
  if (lookActive.value) return '自由搭配'
  const group = OUTFIT_GROUPS.find((g) => g.outfitId === wornOutfitId.value)
  return group ? group.name : ''
})
const companionExpLeft = computed(() => Math.max(0, companionNextExp.value - userStore.companionExp))
const expeditionStatusText = computed(() => {
  if (outingUsed.value <= 0) return '今天还没出门 · 点我一下'
  const last = userStore.companionExpedition.last || {}
  if (last.id) return `今日已出游 ${outingUsed.value}/${OUTING_MAX} 次 · 最近带回 1 张卡`
  return `今日已出游 ${outingUsed.value}/${OUTING_MAX} 次`
})
// 点立绘：弹一下 + 冒一颗心，600ms 后复位
const heroPoked = ref(false)
let heroPokeTimer = null
const pokeHero = () => {
  heroPoked.value = true
  if (heroPokeTimer) clearTimeout(heroPokeTimer)
  heroPokeTimer = setTimeout(() => {
    heroPoked.value = false
    heroPokeTimer = null
  }, 600)
}
// 跨天结算只发生一次，进入页面时把结果讲给用户
const decayNotice = ref('')

const lastOutingText = computed(() => {
  const last = userStore.companionExpedition.last
  if (!last) return ''
  const card = last.id ? getCardPool().find((c) => c.id === last.id) : null
  const name = card ? card.name : '知识卡'
  if (last.result === 'card') return `带回「${name}」`
  if (last.result === 'dup') return `重复卡「${name}」转 ${last.coins} 金币`
  if (last.result === 'souvenir') return `带回伴手礼：+${last.coins} 金币，心情 +${last.mood}`
  return `心情 +${last.mood}`
})

onLoad((options) => {
  // 从已滚动的个人页进入时，H5 会保留 window 滚动位置，先回到顶部
  uni.pageScrollTo({ scrollTop: 0, duration: 0 })
  const res = userStore.settleCompanion(todayKey(), hasComboMaster.value)
  const result = (res && res.result) || {}
  // 个人页 onShow 已结算过时，用入口带过来的数值回放提示
  const dayDiff = result.decayed > 0 ? result.dayDiff : Number(options && options.dd) || 0
  const decayed = result.decayed > 0 ? result.decayed : Number(options && options.dc) || 0
  if (decayed > 0) {
    decayNotice.value = `离开 ${dayDiff || 1} 天，心情 -${decayed}（每天 -20，最多 5 天），今日次数已重置`
  }
  // 首次打开且未指定定向组：默认第一组，保证保底目标明确
  if (!userStore.companionExpedition.targetGroup) {
    userStore.setExpeditionTarget(targetGroups[0].key)
  }
})

onUnmounted(() => {
  if (heroPokeTimer) clearTimeout(heroPokeTimer)
  // 试穿只在本页内存，离开页面即清空
  clearTryOn()
})

const doFeed = () => {
  if (!canFeed.value) {
    if (userStore.companionMood.feeds >= FEED_MAX) uni.showToast({ title: `今日已喂完 ${FEED_MAX}/${FEED_MAX}`, icon: 'none' })
    else uni.showToast({ title: `金币不足 · 差 ${FEED_COST - userStore.coins}`, icon: 'none' })
    return
  }
  userStore.settleCompanion(todayKey(), hasComboMaster.value)
  const beforeMood = userStore.companionMood.value
  const beforeLevel = userStore.companionLevel
  const res = userStore.feedCompanion(todayKey())
  const result = (res && res.result) || {}
  if (result.ok) {
    const gained = Math.max(0, userStore.companionMood.value - beforeMood)
    const parts = [gained > 0 ? `心情 +${gained}` : '心情已满', '经验 +10']
    if (userStore.companionLevel > beforeLevel) parts.push(`升到 Lv.${userStore.companionLevel}`)
    uni.showToast({ title: parts.join('，'), icon: 'none' })
  } else if (result.reason === 'duplicate') {
    uni.showToast({ title: '这一份已经被喂过', icon: 'none' })
  } else if (result.reason === 'poor') {
    uni.showToast({ title: `金币不足 · 差 ${FEED_COST - userStore.coins}`, icon: 'none' })
  } else {
    uni.showToast({ title: `今日已喂完 ${FEED_MAX}/${FEED_MAX}`, icon: 'none' })
  }
}

const doOuting = () => {
  if (!canOuting.value) {
    uni.showToast({ title: outingSubText.value, icon: 'none' })
    return
  }
  userStore.settleCompanion(todayKey(), hasComboMaster.value)
  const beforeLevel = userStore.companionLevel
  const res = userStore.companionOuting(todayKey())
  const result = (res && res.result) || {}
  if (!result.ok) {
    const map = {
      noStudy: '先完成今日答题',
      noFeed: '先喂一次饼干',
      rollback: '检测到日期回拨，今日免费次数按已用',
      poor: `金币不足 · 差 ${nextOutingCost.value - userStore.coins}`,
      duplicate: '这一次已经结算过',
      max: '今日次数已用完'
    }
    uni.showToast({ title: map[result.reason] || '暂时不能出游', icon: 'none' })
    return
  }
  let title = ''
  if (result.outfitUnlocked) {
    const outfit = OUTFIT_GROUPS.find((g) => g.outfitId === result.outfitUnlocked)
    title = `集齐 5 张，解锁${outfit ? outfit.name : '新装扮'}`
  } else if (result.outcome === 'card') {
    const progress = result.card ? groupProgress(userStore)[result.card.group] : null
    title = `${result.guaranteed ? '保底' : ''}带回「${result.card ? result.card.name : '知识卡'}」`
    if (progress) title += ` · 该组 ${Math.min(progress.owned, 5)}/5`
    title += ` · 经验 +${result.exp}`
  } else if (result.outcome === 'dup') {
    title = `重复卡转 ${result.coins} 金币 · 经验 +${result.exp}`
  } else if (result.outcome === 'souvenir') {
    title = `伴手礼：+${result.coins} 金币 · 心情 +${result.mood}`
  } else {
    title = `心情 +${result.mood}`
  }
  if (userStore.companionLevel > beforeLevel) title += ` · 升到 Lv.${userStore.companionLevel}`
  uni.showToast({ title, icon: 'none' })
}

const wearOutfit = (item) => {
  if (!item.owned) {
    uni.showToast({ title: '集齐 5 张不同卡解锁', icon: 'none' })
    return
  }
  userStore.wearCompanionOutfit(item.outfitId)
  uni.showToast({ title: `已套用${item.name}，可继续微调`, icon: 'none' })
}

// 伙伴角色：立绘已下架，只保留已购用户的性格切换；不再清空分层装扮
const pickCharacter = (item) => {
  if (!item.owned) {
    uni.showToast({ title: '角色立绘已下架', icon: 'none' })
    return
  }
  if (item.wearing) return
  userStore.buyCompanionCharacter(item.id)
  uni.showToast({ title: `已切换性格 · ${item.name}`, icon: 'none' })
}

// 未拥有的装扮/角色：回个人页并打开金币商店，消费入口仍然只有一处
const goShop = () => {
  uni.$emit('ste:open-shop')
  uni.navigateBack()
}
</script>

<style lang="scss" scoped>
.companion-page {
  min-height: 100vh;
  background: $c-bg;
  padding-bottom: calc(#{$spr-64} + env(safe-area-inset-bottom));
  box-sizing: border-box;
}
.companion-body {
  max-width: 720px;
  margin: 0 auto;
  padding: $spr-24 $spr-32 0;
}
.companion-head {
  display: flex; align-items: center;
  background: $c-surface; border-radius: $rr-32;
  padding: $spr-24; margin-bottom: $spr-24;
}
.companion-head-avatar {
  width: 80rpx; height: 80rpx; border-radius: $rr-24;
  margin-right: $spr-24; background: $c-brand-soft;
}
.companion-head-info { flex: 1; min-width: 0; }
.companion-name { font-size: $fsr-32; font-weight: bold; color: $c-gray-900; display: block; }
.companion-sub { font-size: $fsr-24; color: $c-gray-500; display: block; margin-top: 4rpx; }
.companion-sub2 { font-size: $fsr-24; color: $c-warning-text; display: block; margin-top: 4rpx; }
.companion-mood-face {
  width: 76rpx; height: 76rpx; margin-right: $spr-8;
  border-radius: 50%; background: $c-brand-soft;
  box-shadow: inset 0 0 0 2rpx rgba(35, 34, 31, 0.08);
  animation: companion-face-fade 200ms ease-out;
}
.companion-notice {
  display: flex; align-items: flex-start; justify-content: space-between;
  background: $c-brand-soft; border-radius: $rr-24; padding: $spr-16 $spr-24;
  margin-bottom: $spr-24;
}
.companion-notice-text { flex: 1; font-size: 24rpx; color: $c-brand; line-height: 1.5; }
.companion-notice-close {
  display: flex; align-items: center; justify-content: center;
  width: 44px; height: 44px;
  font-size: 24rpx; color: $c-gray-400;
}
.companion-hero-wrap {
  position: relative; width: 100%; max-width: 360px;
  margin: 0 auto $spr-24; padding-top: 100%;
  border-radius: $rr-24; overflow: hidden;
  background: radial-gradient(130% 95% at 50% 12%, var(--c-paper-0) 0%, var(--c-paper-2) 55%, var(--c-paper-3) 100%);
  box-shadow: inset 0 0 0 2rpx rgba(35, 34, 31, 0.08);
}
.companion-hero {
  position: absolute; left: 0; top: 0; width: 100%; height: 100%;
  display: flex; align-items: center; justify-content: center;
  animation: companion-face-fade 220ms ease-out;
}
.companion-hero.is-poked { animation: companion-hero-poke 500ms ease-out; }
/* 出游过：立绘轻轻来回摆，表示刚跑完一趟 */
.companion-hero-wrap.is-away .companion-hero:not(.is-poked) {
  animation: companion-face-fade 220ms ease-out, companion-hero-away 4.2s ease-in-out infinite;
}
.companion-hero-heart {
  position: absolute; left: 50%; top: 42%;
  transform: translate(-50%, 0);
  font-size: 28rpx; color: var(--c-red);
  animation: companion-hero-heart 600ms ease-out forwards;
}
.companion-hero-status {
  position: absolute; left: $spr-16; bottom: $spr-16;
  background: rgba(0, 0, 0, 0.55); color: $c-white;
  font-size: 24rpx; padding: 6rpx $spr-16; border-radius: $rr-pill;
}
.companion-hero-tag {
  position: absolute; right: $spr-16; bottom: $spr-16;
  background: rgba(0, 0, 0, 0.55); color: $c-white;
  font-size: 24rpx; padding: 6rpx $spr-16; border-radius: $rr-pill;
}
@keyframes companion-hero-poke {
  0%, 100% { transform: translateY(0) scale(1); }
  40% { transform: translateY(-2%) scale(1.05); }
  70% { transform: translateY(0) scale(0.99); }
}
@keyframes companion-hero-away {
  0%, 100% { transform: rotate(0deg) translateY(0); }
  50% { transform: rotate(-1.5deg) translateY(-1%); }
}
@keyframes companion-hero-heart {
  0% { opacity: 0; transform: translate(-50%, 6rpx) scale(0.7); }
  35% { opacity: 1; transform: translate(-50%, -10rpx) scale(1.1); }
  100% { opacity: 0; transform: translate(-50%, -40rpx) scale(1); }
}
@keyframes companion-face-fade {
  0% { opacity: 0; }
  100% { opacity: 1; }
}
.companion-bars { display: flex; flex-direction: column; gap: $spr-16; margin-bottom: $spr-16; }
.companion-warning {
  background: $c-warning-bg; border-radius: $rr-16; padding: $spr-16 $spr-24;
  margin-bottom: $spr-24;
}
.companion-warning text { font-size: 24rpx; color: $c-warning-text; line-height: 1.5; }
.companion-bar-row { display: flex; align-items: center; gap: $spr-16; }
.companion-bar-icon { width: 32rpx; height: 32rpx; }
.companion-bar-label { font-size: $fsr-24; color: $c-gray-500; width: 56rpx; }
.companion-bar { flex: 1; height: 16rpx; background: $c-gray-100; border-radius: $rr-pill; overflow: hidden; }
.companion-bar-fill { height: 100%; border-radius: $rr-pill; transition: width $motion-base; }
.companion-bar-fill.mood { background: $grad-brand; }
.companion-bar-fill.exp { background: $c-brand; }
.companion-bar-value { font-size: $fsr-24; color: $c-gray-500; width: 120rpx; text-align: right; }
.companion-exp-hint {
  display: block; margin-top: $spr-8;
  font-size: 24rpx; color: $c-gray-500;
}
.companion-actions-wrap {
  position: relative; overflow: hidden; border-radius: $rr-24;
  background: $c-gray-50;
}
.companion-actions-bg {
  position: absolute; top: 0; left: 0; right: 0; bottom: 0;
  width: 100%; height: 100%; opacity: 0.16;
}
.companion-actions { position: relative; display: flex; gap: $spr-24; padding: $spr-16; }
.companion-action {
  flex: 1; background: $c-brand-soft; border-radius: $rr-24;
  padding: $spr-24; display: flex; flex-direction: column; align-items: center;
}
.companion-action.disabled { opacity: 0.5; }
.companion-action-icon { width: 56rpx; height: 56rpx; margin-bottom: $spr-8; }
.companion-action-title { font-size: $fsr-28; font-weight: bold; color: $c-brand; }
.companion-action-sub { font-size: 24rpx; color: $c-gray-500; margin-top: 4rpx; }
.companion-tip { margin-top: $spr-16; }
.companion-tip text { font-size: 24rpx; color: $c-gray-400; line-height: 1.5; }
.companion-target { display: flex; align-items: center; gap: 12rpx; margin-top: $spr-16; padding: $spr-16; background: $c-gray-50; border-radius: $spr-16; }
.companion-target-label { font-size: 24rpx; color: $c-gray-500; }
.companion-target-picker { flex: 1; }
.companion-target-value { font-size: 24rpx; color: $c-gray-900; font-weight: bold; }
.companion-target-pity { font-size: 24rpx; color: $c-warning-text; }
.companion-section { margin-top: $spr-40; }
.companion-section-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: $spr-16; }
.companion-section-label { display: flex; align-items: center; gap: $spr-8; }
.companion-section-icon { width: 36rpx; height: 36rpx; }
.companion-section-title { font-size: $fsr-28; font-weight: bold; color: $c-gray-900; }
.companion-section-sub { font-size: 24rpx; color: $c-gray-400; }
.companion-groups { display: flex; flex-direction: column; gap: $spr-16; }
.companion-group { display: flex; align-items: center; gap: $spr-16; }
.companion-group-name { font-size: $fsr-24; color: $c-gray-600; width: 140rpx; }
.companion-group-bar { flex: 1; height: 12rpx; background: $c-gray-100; border-radius: $rr-pill; overflow: hidden; }
.companion-group-fill { height: 100%; background: $c-brand; border-radius: $rr-pill; }
.companion-group-count { font-size: 24rpx; color: $c-gray-500; width: 48rpx; text-align: right; }
.companion-group-state { font-size: 24rpx; color: $c-gray-400; width: 72rpx; text-align: right; }
.companion-outfits { display: grid; grid-template-columns: repeat(4, 1fr); gap: $spr-16; }
.companion-outfit {
  position: relative; background: $c-gray-50; border-radius: $rr-24; padding: $spr-16;
  display: flex; flex-direction: column; align-items: center; text-align: center;
  border: 2rpx solid transparent;
}
.companion-outfit-lock {
  position: absolute; top: 50%; left: 50%; width: 40rpx; height: 40rpx;
  transform: translate(-50%, -120%);
}
.companion-outfit.locked { opacity: 0.45; }
.companion-outfit.active { border-color: $c-brand; background: $c-brand-soft; }
.companion-outfit-thumb {
  width: 100%; height: 148rpx; overflow: hidden;
  border-radius: $rr-16;
  background: radial-gradient(140% 90% at 50% 0%, var(--c-paper-0) 0%, var(--c-paper-2) 70%, var(--c-paper-3) 100%);
  box-shadow: inset 0 0 0 1rpx rgba(35, 34, 31, 0.10);
}
.companion-outfit-img { width: 100%; display: block; }
.companion-outfit-name { font-size: 24rpx; color: $c-gray-900; margin-top: $spr-8; }
.companion-outfit-state { font-size: 24rpx; color: $c-gray-500; margin-top: 4rpx; }
/* 自由搭配：横向 chips + 44×64 小预览 */
.partner-mini { display: flex; align-items: center; gap: 8rpx; }
.partner-mini-label { font-size: 20rpx; color: $c-gray-400; }
.partner-trybar {
  display: flex; align-items: center; gap: 12rpx;
  background: $c-brand-soft; border-radius: $rr-16;
  padding: 12rpx 16rpx; margin-bottom: 12rpx;
}
.partner-trybar-info { flex: 1; display: flex; flex-direction: column; }
.partner-trybar-title { font-size: 22rpx; color: $c-brand; }
.partner-trybar-hint { font-size: 18rpx; color: $c-warning-text; margin-top: 2rpx; }
.partner-trybar-btn {
  background: $c-brand; color: $c-white; font-size: 22rpx;
  padding: 8rpx 20rpx; border-radius: $rr-pill;
}
.partner-trybar-cancel { font-size: 22rpx; color: $c-gray-400; padding: 8rpx; }
.partner-slot { margin-top: 16rpx; }
.partner-slot-name { display: block; font-size: 22rpx; color: $c-gray-500; margin-bottom: 8rpx; }
.partner-slot-scroll { width: 100%; white-space: nowrap; }
.partner-chips { display: inline-flex; gap: 12rpx; padding-bottom: 4rpx; }
.partner-chip {
  position: relative;
  width: 56px; flex: none; display: flex; flex-direction: column; align-items: center;
  border: 2rpx solid transparent; border-radius: $rr-16; padding: 8rpx 4rpx;
  background: $c-gray-50;
}
.partner-chip.active { border-color: $c-brand; background: $c-brand-soft; }
/* 试穿件：虚线框 + 角标，明确不是已拥有 */
.partner-chip.trying { border-style: dashed; border-color: $c-brand; background: $c-brand-soft; }
.partner-chip-tag {
  position: absolute; top: -8rpx; right: -4rpx; z-index: 1;
  font-size: 16rpx; line-height: 1.5; color: $c-white; background: $c-brand;
  border-radius: $rr-pill; padding: 0 8rpx;
}
.partner-chip.hidden .partner-chip-state { color: $c-warning-text; }
.partner-chip-thumb {
  position: relative; width: 40px; height: 40px; overflow: hidden;
  border-radius: 8px; background: $c-surface;
}
.partner-thumb-img { position: absolute; display: block; max-width: none; }
.partner-swatch { width: 100%; height: 100%; border-radius: 8px; }
.partner-chip-name { font-size: 20rpx; color: $c-gray-900; margin-top: 4rpx; }
.partner-chip-state { font-size: 18rpx; color: $c-gray-400; }
.partner-chip-hint { font-size: 18rpx; color: $c-warning-text; }
.companion-passive { font-size: $fsr-24; color: $c-gray-500; line-height: 1.5; }
.companion-last { margin-top: $spr-32; background: $c-gray-50; border-radius: $rr-24; padding: $spr-24; }
.companion-last-title { font-size: $fsr-24; color: $c-gray-500; display: block; margin-bottom: 4rpx; }
.companion-last-text { font-size: $fsr-28; color: $c-gray-900; }
</style>
