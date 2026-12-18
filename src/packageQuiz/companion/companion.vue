<template>
  <view class="companion-page" :class="themeSkinClass">
    <view class="companion-body">
      <view class="companion-head">
        <image class="companion-head-avatar" :src="companionHeadAvatar" mode="aspectFill" />
        <view class="companion-head-info">
          <text class="companion-name">星芽 · 学习伙伴</text>
          <text class="companion-sub">Lv.{{ userStore.companionLevel }} {{ companionLevelTitle }} · {{ companionMoodText }}<text v-if="userStore.companionLevel >= 10"> · 已满级</text></text>
          <text class="companion-sub2">金币 {{ userStore.coins }}</text>
        </view>
        <image class="companion-mood-face" :key="companionMoodFace" :src="companionMoodFace" mode="aspectFit" />
      </view>

      <view v-if="decayNotice" class="companion-notice">
        <text class="companion-notice-text">{{ decayNotice }}</text>
        <text class="companion-notice-close" @tap="decayNotice = ''">✕</text>
      </view>

      <view class="companion-hero-wrap" :class="{ 'is-away': outingUsed > 0 }" @tap="onHeroTap">
        <view class="companion-hero" :class="{ 'is-poked': heroPoked }">
          <Xingya3DAvatar v-if="useLayered" :w="327" :h="327" view="full" :mood="userStore.companionMood.value" :layers="previewLayers" :theme="targetSubjectItem.id" :express="face3dPick" />
          <CompanionStage v-else :w="327" :h="327" view="full" :mood="userStore.companionMood.value" :layers="previewLayers" :express="facePick" :theme="figureTheme" />
        </view>
        <text v-if="useLayered && heroPoked" class="companion-hero-heart">❤</text>
        <text v-if="wornOutfitName" class="companion-hero-tag">当前形象 · {{ wornOutfitName }}</text>
        <text class="companion-hero-status">{{ expeditionStatusText }}</text>
      </view>
      <view v-if="!useLayered" class="companion-faces" :class="{ dim: figureTheme !== 'school' }">
        <text
          v-for="f in faceOptions"
          :key="f.key"
          class="companion-face-chip"
          :class="{ on: facePick === f.key }"
          @tap="facePick = facePick === f.key ? '' : f.key"
        >{{ f.label }}</text>
      </view>
      <view v-else class="companion-faces">
        <text
          v-for="f in face3dOptions"
          :key="f.key"
          class="companion-face-chip"
          :class="{ on: face3dPick === f.key }"
          @tap="face3dPick = face3dPick === f.key ? '' : f.key"
        >{{ f.label }}</text>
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
          <text class="companion-bar-value">{{ userStore.companionLevel >= 10 ? '已满级' : userStore.companionExp + '/' + companionNextExp }}</text>
        </view>
      </view>
      <text v-if="companionExpLeft > 0" class="companion-exp-hint">距 Lv.{{ userStore.companionLevel + 1 }} 还差 {{ companionExpLeft }} 经验</text>
      <view v-if="userStore.companionMood.value < 40" class="companion-warning">
        <text>心情低于 40：伙伴有点低落，喂饼干或答题可以回补，不影响收藏品产出。</text>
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
        <text>当日答题并喂食后才能出游；每天 3 次：免费 1 次，付费第 1 次 {{ outingCostOf(30) }} 金币、第 2 次 {{ outingCostOf(50) }} 金币。</text>
      </view>
      <view class="companion-target">
        <text class="companion-target-label">学科定向</text>
        <picker class="companion-target-picker" :range="targetLabels" :value="targetIndex" @change="onTargetChange">
          <text class="companion-target-value">{{ targetSubjectItem.name }} ▾</text>
        </picker>
        <text class="companion-target-pity">本周新发现 {{ weeklyState.newCount }} 件</text>
      </view>

      <view class="companion-section">
        <view class="companion-section-head">
          <view class="companion-section-label">
            <image class="companion-section-icon" src="/static/companion/icon-card.webp" mode="aspectFit" />
            <text class="companion-section-title">旅途收藏 {{ collectionOwned }}/{{ collectionTotal }}</text>
          </view>
          <text class="companion-section-sub" @tap="goCollection">查看收集册 ›</text>
        </view>
        <view class="collection-entry">
          <view v-for="item in collectionRecent" :key="item.id" class="collection-entry-item" @tap="goCollection">
            <image class="collection-entry-img" :src="collectionFailed[item.id] ? PLACEHOLDER_ASSET : item.asset" mode="aspectFit" @error="collectionImgError(item)" />
            <text class="collection-entry-name">{{ item.name }}</text>
          </view>
          <text v-if="!collectionRecent.length" class="collection-entry-empty">还没发现收藏品，出游带一件回来</text>
        </view>
        <view class="companion-tip">
          <text>每次出游按稀有度概率出新（普通 8% · 稀有 4.5% · 史诗 2% · 传说 0.4% · 神话 0.1%，合计 15%）；没出新不会给重复藏品，改为空手带回通用残片 ×2 与定向学科专属残片 +1。连续 15 次没出新必出一件。</text>
        </view>
      </view>

      <view class="companion-section">
        <view class="companion-section-head">
          <view class="companion-section-label">
            <image class="companion-section-icon" src="/static/companion/icon-card.webp" mode="aspectFit" />
            <text class="companion-section-title">知识卡片收集 {{ companionOwnedCount }}/{{ companionCardTotal }}</text>
          </view>
          <text class="companion-section-sub">闯关解锁 · 集齐 5 张赠指定单品</text>
        </view>
        <view class="companion-groups">
          <view v-for="group in companionUnlockGroups" :key="group.key" class="companion-group">
            <text class="companion-group-name">{{ group.short }}</text>
            <view class="companion-group-bar"><view class="companion-group-fill" :style="{ width: Math.min(100, group.owned * 20) + '%' }"></view></view>
            <text class="companion-group-count">{{ group.owned }}/5</text>
            <text class="companion-group-state">{{ group.unlocked ? '赠 ' + group.giftName : '未解锁' }}</text>
          </view>
        </view>
      </view>

      <!-- Lv9 专属外观入口：当前没有对应的可陈列单品，先不渲染空区块 -->

      <!-- 自由搭配：唯一外观路径，点已拥有立即穿，点未拥有先试穿再购买 -->
      <view class="companion-section partner-wardrobe" :class="{ 'has-trybar': tryOnCount > 0 }">
        <view class="companion-section-head">
          <view class="companion-section-label">
            <image class="companion-section-icon" src="/static/companion/icon-outfit.webp" mode="aspectFit" />
            <text class="companion-section-title">自由搭配</text>
          </view>
          <view class="partner-mini">
            <text class="partner-mini-label">答题页预览</text>
            <XingyaThumb v-if="useLayered" :w="56" :h="80" view="head" />
            <image v-else class="partner-ai-head" :src="companionMoodFace" mode="aspectFit" :style="{ width: '56px', height: '56px' }" />
          </view>
        </view>
        <!-- 吸顶小预览：只占固定高度，列表从它下方开始，不抢滑动起始点 -->
        <view class="partner-sticky">
          <view class="partner-sticky-main" @tap="openPreview">
            <XingyaThumb v-if="useLayered" :w="40" :h="56" view="head" />
            <image v-else class="partner-ai-head" :src="companionMoodFace" mode="aspectFit" :style="{ width: '44px', height: '44px' }" />
            <view class="partner-sticky-info">
              <text class="partner-sticky-title">{{ tryOnCount ? '试穿 ' + tryOnCount + ' 件' : '当前形象' }}</text>
              <text class="partner-sticky-sub">{{ tryOnCount ? '合计 ' + tryOnTotal + ' 金币' : (wornOutfitName || '点下方配饰开始搭配') }}</text>
            </view>
          </view>
          <text class="partner-sticky-btn" @tap="openPreview">放大</text>
        </view>
        <view class="partner-slot-list">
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
                    <image v-if="item.thumbImage" class="partner-thumb-fill" :src="item.thumbImage" mode="aspectFit" />
                    <view v-else-if="item.bg" class="partner-swatch" :style="{ backgroundImage: item.bg }"></view>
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
        <view v-if="tryOnCount > 0" class="partner-trybar partner-trybar-fixed">
          <view class="partner-trybar-info">
            <text class="partner-trybar-title">试穿 {{ tryOnCount }} 件 · 合计 {{ tryOnTotal }} 金币</text>
            <text v-if="tryOnMiniHint" class="partner-trybar-hint">{{ tryOnMiniHint }}</text>
          </view>
          <text class="partner-trybar-btn" @tap="buyAllTryOn">全部购买</text>
          <text class="partner-trybar-cancel" @tap="clearTryOn">清空试穿</text>
        </view>
      </view>

      <!-- 五学科 35 件正式外观：套装进度 + 逐件试穿/穿戴，复用上方 pickLayer 流程 -->
      <SubjectSuitPanel
        :owned="userStore.companionOutfits.owned"
        :achievements="store.achievements"
        :layers="lookLayers"
        :try-on="tryOnMap"
        @pick="pickLayer"
      />

      <view class="companion-section">
        <view class="companion-section-head">
          <view class="companion-section-label">
            <image class="companion-section-icon" src="/static/companion/icon-outfit.webp" mode="aspectFit" />
            <text class="companion-section-title">伙伴角色</text>
          </view>
          <text class="companion-section-sub">只影响性格与互动，不改变外观 · 学者 经验+10% / 侦察 出游消耗-10%</text>
        </view>
        <view class="companion-outfits">
          <view
            v-for="item in companionCharacters"
            :key="item.id"
            class="companion-outfit"
            :class="{ locked: !item.owned, active: item.wearing }"
            @tap="item.owned ? pickCharacter(item) : goShop()"
          >
            <view class="companion-outfit-thumb">
              <image class="companion-outfit-img" :src="characterImage(item.image)" mode="widthFix" />
            </view>
            <image v-if="!item.owned" class="companion-outfit-lock" src="/static/companion/icon-lock.webp" mode="aspectFit" />
            <text class="companion-outfit-name">{{ item.name }} · {{ item.tagline }}</text>
            <text class="companion-outfit-state">{{ item.owned ? (item.wearing ? '使用中' : '点击切换') : '去商店解锁' }}</text>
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
        <text class="companion-passive">Lv2 心情回补 +5% · Lv4 心情日衰减 20→15 · 每关 +5、每答对 +1 伙伴经验。</text>
      </view>

      <view v-if="userStore.companionExpedition.last" class="companion-last">
        <text class="companion-last-title">上次出游</text>
        <text class="companion-last-text">{{ lastOutingText }}</text>
      </view>
    </view>

    <!-- 右下角小预览：只占 64px 触控区，点开可看整体；不挡列表滑动 -->
    <view v-if="!previewOpen" class="partner-float" :class="{ 'with-trybar': tryOnCount > 0 }" @tap="openPreview">
      <XingyaThumb v-if="useLayered" :w="44" :h="60" view="head" />
      <image v-else class="partner-ai-head" :src="companionMoodFace" mode="aspectFit" :style="{ width: '48px', height: '48px' }" />
      <text v-if="tryOnCount" class="partner-float-tag">{{ tryOnCount }}</text>
    </view>
    <view v-if="previewOpen" class="partner-preview-mask" @tap="closePreview">
      <view class="partner-preview-panel" @tap.stop>
        <view class="partner-preview-close" @tap="closePreview">✕</view>
        <text class="partner-preview-title">{{ tryOnCount > 0 ? '当前试穿' : '当前形象' }}</text>
        <view class="partner-preview-stage">
          <!-- 分层模式：放大预览同样挂实时 3D 舞台，试穿/穿戴逐件反映；场景关闭即 dispose -->
          <Xingya3DAvatar
            v-if="useLayered"
            :w="300"
            :h="360"
            view="full"
            :mood="userStore.companionMood.value"
            :layers="previewLayers"
            :theme="targetSubjectItem.id"
          />
          <PartnerFigure v-else :w="260" :h="360" :mood="userStore.companionMood.value" :express="facePick" :theme="figureTheme" />
        </view>
        <text v-if="!useLayered" class="partner-preview-model">整体效果示意 · 按当前搭配展示对应整套立绘</text>
        <text class="partner-preview-meta">{{ tryOnCount ? ('试穿 ' + tryOnCount + ' 件 · 合计 ' + tryOnTotal + ' 金币') : (wornOutfitName || '还没有试穿，点配饰即可预览') }}</text>
        <text class="partner-preview-tip">点击空白处或右上角关闭</text>
      </view>
    </view>

    <!-- 新藏品庆祝层：只在真正出新件时渲染；pointer-events 交给页面，1-2 秒内自动收尾 -->
    <view
      v-if="outingShow"
      class="outing-stage"
      :class="[outingTierClass, { 'is-simple': outingSimple }]"
      aria-hidden="true"
    >
      <view class="outing-flash"></view>
      <view class="outing-halo"></view>
      <view class="outing-beam"></view>
      <view class="outing-burst"></view>
      <text
        v-for="n in outingParticles"
        :key="n"
        class="outing-particle"
        :style="outingParticleStyle(n)"
      ></text>
      <view class="outing-card">
        <image class="outing-card-img" :src="outingImage" mode="aspectFit" @error="outingImageFailed = true" />
        <view class="outing-shine"></view>
      </view>
      <view class="outing-copy">
        <text class="outing-title">{{ outingTitle }}</text>
        <text class="outing-sub">{{ outingSub }}</text>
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
  CARD_PACK_GROUPS,
  COMPANION_CHARACTERS,
  OUTING_COSTS,
  outingMaxFor,
  LEVEL_THRESHOLDS,
  COMPANION_MAX_LEVEL,
  feedCostFor,
  FEED_MAX,
  groupProgress,
  getCardPool,
  moodLabel,
  passiveBonus,
  applyFaceConflicts,
  composeTryOnLayers,
  cardSetGiftId,
  companionTitleFor,
  DECAY_MAX_DAYS
} from '../../utils/companion'
import { WARDROBE_SLOTS, SLOT_NAMES, thumbStyle, layerOwnedBy, itemById } from '../../utils/partnerItems'
import { shelfItemsOfSlot, shelfLegacyItemsOfSlot } from '../../utils/partnerShelf'
import { moodCurveOf, personaOutingCoinPercent } from '../../utils/companionPersona'
import { COLLECT_SUBJECTS, COLLECT_TOTAL, PLACEHOLDER_ASSET } from '../../data/collectibles'
import { collectibleById, collectionProgress, normalizeTargetSubject, rarityLabel, weeklyProgress } from '../../utils/collectibles'
import { playCardReveal } from '../../utils/sfx'
import { lookHasLayers } from '../../utils/partnerCatalog'
import { countOwnedCards } from '../../utils/cardUnlock'
import XingyaThumb from '../../components/XingyaThumb.vue'
import Xingya3DAvatar from '../../components/Xingya3DAvatar.vue'
import SubjectSuitPanel from '../../components/SubjectSuitPanel.vue'
import PartnerFigure from '../../components/PartnerFigure.vue'
import CompanionStage from '../../components/CompanionStage.vue'
import { getImageUrl } from '../../utils/questionConfig'
import { companionStyle, FIGURE_STYLE_LAYERED } from '../../utils/companionStyle'
import { resolveFigureTheme } from '../../utils/companionThemeMap'

const store = useGameStore()
const userStore = useUserStore()
const themeSkinClass = computed(() => THEME_CLASS[userStore.activeThemeSkin] || '')

// 表情手动切换（空字符串 = 跟随心情）
const facePick = ref('')
const faceOptions = [
  { key: 'happy', label: '开心' },
  { key: 'thinking', label: '思考' },
  { key: 'surprised', label: '惊讶' },
  { key: 'sad', label: '低落' }
]
// 3D 形象只复用 v1 四档嘴型，键名与 mood 枚举一致；空字符串 = 跟随心情
const face3dPick = ref('')
const face3dOptions = [
  { key: 'calm', label: '平静' },
  { key: 'think', label: '思考' },
  { key: 'happy', label: '开心' },
  { key: 'surprise', label: '惊讶' }
]
// 形象开关（内容包热更）：ai = 新 AI 立绘，layered = 旧分层 2D
const useLayered = computed(() => companionStyle.value === FIGURE_STYLE_LAYERED)
// 旧形象点立绘：弹一下 + 冒一颗心，600ms 后复位；AI 立绘的手势由 CompanionStage 接管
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
const onHeroTap = () => {
  if (useLayered.value) pokeHero()
}

const todayKey = () => store.getTodayStr()
const hasComboMaster = computed(() => store.achievements.includes('combo_master'))
const companionLevelTitle = computed(() => companionTitleFor(userStore.companionLevel))
const companionMoodText = computed(() => {
  // Lv8 专属心情反馈：只改文案，不改数值与表情资源
  if (userStore.companionLevel >= 8) {
    if (userStore.companionMood.value < 40) return '有点低落 · 我陪你慢慢来'
    if (userStore.companionMood.value >= 80) return '心情很好 · 今天也一起冲'
  }
  return moodLabel(userStore.companionMood.value)
})
const companionHeadAvatar = computed(() => (
  useLayered.value ? '/static/xingya-front-face.png' : getImageUrl('partner-art/head-happy.webp')
))
const companionMoodFace = computed(() => {
  const v = userStore.companionMood.value
  // 旧形象使用原来那套 guide 表情，保证切回后与旧版一致
  if (useLayered.value) {
    if (v < 20) return '/static/companion/guide-tired.webp'
    if (v < 40) return '/static/companion/guide-low.webp'
    if (v >= 80) return '/static/companion/guide-happy.webp'
    return '/static/companion/guide-calm.webp'
  }
  if (v < 40) return getImageUrl('partner-art/head-sad.webp')
  if (v >= 80) return getImageUrl('partner-art/head-happy.webp')
  return getImageUrl('partner-art/head-thinking.webp')
})
const companionGroupState = computed(() => groupProgress(userStore))
const companionUnlockGroups = computed(() => CARD_PACK_GROUPS.map((g) => {
  const item = companionGroupState.value[g.key] || { owned: 0, total: 0 }
  const gift = itemById(cardSetGiftId(g.key))
  return { ...g, owned: item.owned, total: item.total, unlocked: item.owned >= 5, giftName: (gift && gift.name) || '指定单品' }
}))
const companionCharacters = computed(() => COMPANION_CHARACTERS.map((c) => ({
  ...c,
  owned: userStore.companionOutfits.owned.includes(c.id),
  wearing: userStore.companionOutfits.wearingCharacter === c.id
})))

// 出游学科定向：原生 picker 选择，写入 companionExpedition.targetGroup（值为学科 id）
const targetSubjects = COLLECT_SUBJECTS
const targetLabels = targetSubjects.map((item) => item.name)
const targetIndex = computed(() => {
  const key = normalizeTargetSubject(userStore.companionExpedition.targetGroup)
  const idx = targetSubjects.findIndex((item) => item.id === key)
  return idx < 0 ? 0 : idx
})
const targetSubjectItem = computed(() => targetSubjects[targetIndex.value])
// 当周新发现进度：与出游/兑换写入同一口径（本地自然周、上限 3）
const weeklyState = computed(() => weeklyProgress(userStore.companionCollection, todayKey()))
const onTargetChange = (e) => {
  const index = Number(e.detail.value) || 0
  userStore.setExpeditionTarget(targetSubjects[index].id)
}

// 旅途收藏入口：最近 3 件 + 总数；破图不报错，直接隐藏该缩略图
const collectionState = computed(() => collectionProgress(userStore.companionCollection))
const collectionOwned = computed(() => collectionState.value.subjects.reduce((sum, item) => sum + item.owned, 0))
const collectionTotal = COLLECT_TOTAL
const collectionFailed = ref({})
const collectionRecent = computed(() => {
  const collection = userStore.companionCollection || {}
  const owned = collection.owned || []
  const seq = collection.ownedSeq || {}
  // 最近 3 件按获得序号取；老档全为 0（没有序号）时按原顺序回退，
  // 序号相同也按原顺序，避免用 id 排序打乱「最近」语义
  const items = owned.map((id, index) => ({ id, seq: Number(seq[id]) || 0, index }))
  if (items.some((item) => item.seq > 0)) {
    items.sort((a, b) => (b.seq - a.seq) || (a.index - b.index))
  }
  return items.slice(0, 3).map((item) => collectibleById(item.id)).filter(Boolean)
})
const collectionImgError = (item) => {
  if (!item) return
  collectionFailed.value = { ...collectionFailed.value, [item.id]: true }
}
const goCollection = () => {
  uni.navigateTo({ url: '/packageQuiz/collection/collection' })
}
// 与图鉴/成就同一口径：去重、旧 id 映射、只认仍在卡池里的卡
const companionOwnedCount = computed(() => countOwnedCards(userStore.companionCards.owned))
const companionCardTotal = getCardPool().length
const companionNextExp = computed(() => {
  const level = userStore.companionLevel
  return level >= COMPANION_MAX_LEVEL ? LEVEL_THRESHOLDS[COMPANION_MAX_LEVEL - 1] : LEVEL_THRESHOLDS[level]
})
const companionLevelPercent = computed(() => {
  const level = userStore.companionLevel
  if (level >= COMPANION_MAX_LEVEL) return 100
  const prev = LEVEL_THRESHOLDS[level - 1]
  const next = LEVEL_THRESHOLDS[level]
  if (!next || next <= prev) return 100
  return Math.max(0, Math.min(100, Math.round(((userStore.companionExp - prev) / (next - prev)) * 100)))
})
const outingMax = computed(() => outingMaxFor(userStore.companionLevel))
// 只在日键是今天时认次数：跨天后即使还没走到结算，也不会把昨天的次数显示成今天
const feedsToday = computed(() => {
  const mood = userStore.companionMood
  return mood && mood.date === todayKey() ? (mood.feeds || 0) : 0
})
const outingUsed = computed(() => {
  const exp = userStore.companionExpedition
  return exp && exp.date === todayKey() ? (exp.freeUsed || 0) + (exp.paidUsed || 0) : 0
})
// 侦察：出游消耗 -10%，与 stores/user.js 的扣费口径保持一致
const outingDiscountPercent = computed(() => personaOutingCoinPercent(userStore.companionOutfits.wearingCharacter))
const outingCostOf = (base) => {
  const pct = outingDiscountPercent.value
  return pct > 0 && base > 0 ? base - Math.round(base * pct / 100) : base
}
const nextOutingCost = computed(() => outingCostOf(OUTING_COSTS[Math.min(OUTING_COSTS.length - 1, outingUsed.value)] || 0))
// 今日经验帽已满时喂养免费：展示与事务共用 feedCostFor，避免按钮写 10 币却不扣
const feedCost = computed(() => feedCostFor(userStore, todayKey()))
const canFeed = computed(() => feedsToday.value < FEED_MAX && userStore.coins >= feedCost.value)
const canOuting = computed(() => {
  if (outingUsed.value >= outingMax.value) return false
  if (userStore.lastStudyDate !== todayKey()) return false
  if (feedsToday.value < 1) return false
  return userStore.coins >= nextOutingCost.value
})
const feedSubText = computed(() => {
  const feeds = feedsToday.value
  if (feeds >= FEED_MAX) return `今日已喂完 · ${FEED_MAX}/${FEED_MAX}`
  if (userStore.coins < feedCost.value) return `金币不足 · 差 ${feedCost.value - userStore.coins}`
  if (feedCost.value === 0) return `经验已满 · 免费喂 · 今日 ${feeds}/${FEED_MAX}`
  if (userStore.companionMood.value >= 100) return '心情已满 · 仅得经验 +10'
  return `${feedCost.value} 金币 · 今日 ${feeds}/${FEED_MAX}`
})
const outingSubText = computed(() => {
  if (canOuting.value) return `${nextOutingCost.value === 0 ? '免费' : nextOutingCost.value + ' 金币'} · 今日 ${outingUsed.value}/${outingMax.value}`
  if (outingUsed.value >= outingMax.value) return '今日已用完'
  if (userStore.lastStudyDate !== todayKey()) return '先完成今日答题'
  if (feedsToday.value < 1) return '先喂一次饼干'
  return `金币不足 · 差 ${nextOutingCost.value - userStore.coins}`
})
const passiveActive = computed(() => userStore.companionPassive.unlocked)
const coinBonusPercent = computed(() => Math.round(passiveBonus(userStore) * 100))
const characterImage = (image) => `/static/companion/${image}.webp`
const lookLayers = computed(() => userStore.companionOutfits.layers || {})
// 旧 15 槽的已知 ID 走 partnerCatalog 校验；五学科 35 件使用 tool/badge 等扩展槽，
// 由正式目录 itemById 判定，否则只穿新件时放大预览底部会误报「还没有试穿」。
const lookActive = computed(() => {
  const layers = lookLayers.value
  if (lookHasLayers(layers)) return true
  return WARDROBE_SLOTS.some((slot) => {
    const id = layers[slot]
    return Boolean(id) && Boolean(itemById(id))
  })
})
// 试穿：只存在本页内存，不写 layers / wearing，也不进存档与云同步；退出页面随组件销毁
const previewOpen = ref(false)
const openPreview = () => { previewOpen.value = true }
const closePreview = () => { previewOpen.value = false }
const tryOnMap = ref({}) // slot -> { slot, item }
const tryOnItems = computed(() => Object.values(tryOnMap.value))
const tryOnCount = computed(() => tryOnItems.value.length)
const tryOnTotal = computed(() => tryOnItems.value.reduce((sum, entry) => sum + (Number(entry.item.price) || 0), 0))
const isTrying = (slot, id) => Boolean(tryOnMap.value[slot]) && tryOnMap.value[slot].item.id === id
// 试穿与已穿件叠成完整形象；互斥规则与正式穿戴同一份实现，逐件按加入顺序解析
const tryOnEntries = computed(() => tryOnItems.value.map((entry) => ({ slot: entry.slot, id: entry.item.id })))
const composedTryOn = computed(() => composeTryOnLayers(lookLayers.value, tryOnEntries.value))
const previewLayers = computed(() => composedTryOn.value.layers)
// 整套立绘主题：槽位→主题映射由内容包配置驱动（utils/companionThemeMap + companion-theme-map.json），
// 同一件物品只归属一个主题；同时命中按 themePriority 取第一个，未命中回落校服
const figureTheme = computed(() => resolveFigureTheme(previewLayers.value))
// 被试穿件按互斥规则暂时隐藏的已穿件：只用于界面标记，存储不变
const hiddenByTryOn = computed(() => new Set(composedTryOn.value.removed.map((r) => r.itemId)))
const isHiddenByTryOn = (id) => hiddenByTryOn.value.has(id)
const tryOnMiniHint = computed(() => {
  const small = tryOnItems.value.filter((entry) => entry.item.minSize >= 72).map((entry) => entry.item.name)
  return small.length ? `${small.join('、')} 答题页不显示` : ''
})
const chipState = (slot, item) => {
  if (isTrying(slot, item.id)) {
    if (item.achievement) return '试穿中 · 成就解锁'
    if (item.suitUnlock) return '试穿中 · 套装解锁'
    return `试穿中 · ${item.price} 金币`
  }
  if (isWorn(slot, item.id)) return isHiddenByTryOn(item.id) ? '试穿中隐藏' : '使用中'
  if (layerOwned(item.id)) return '已拥有'
  if (item.achievement) return '成就解锁'
  if (item.suitUnlock) return '集满本科解锁'
  return item.price + ' 金币'
}
// 老档案迁走的 face-glasses / face-mask 原本只对拥有者回显；
// 调试期货架展示层统一过滤旧配饰，穿戴与渲染仍读原 layers。
const wardrobeRows = computed(() => WARDROBE_SLOTS.map((slot) => {
  const items = shelfItemsOfSlot(slot)
  shelfLegacyItemsOfSlot(slot, userStore.companionOutfits.owned).forEach((item) => items.push(item))
  return { slot, name: SLOT_NAMES[slot], items }
}).filter((row) => row.items.length > 0))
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
    // 金币、成就与套装解锁件都可先预览；试穿只存在本页内存，不写拥有权。
    // 成就/套装件不能购买，正式穿戴必须等 layerOwnedBy 校验通过。
    addTryOn(slot, item)
    if (item.achievement) {
      uni.showToast({ title: `试穿预览 · 达成成就后解锁：${item.condition}`, icon: 'none' })
    } else if (item.suitUnlock) {
      uni.showToast({ title: `试穿预览 · ${item.condition || '集满本学科 6 件后解锁'}`, icon: 'none' })
    }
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
    else if (res.reason === 'locked') uni.showToast({ title: '含成就/套装解锁件，无法购买', icon: 'none' })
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
  // 整套已下架：外观只剩自由搭配
  if (lookActive.value) return '自由搭配'
  return ''
})
const companionExpLeft = computed(() => Math.max(0, companionNextExp.value - userStore.companionExp))
// 残片文案带上学科简称，直接看出定向有没有生效
const subjectShortOf = (subjectId) => {
  const item = COLLECT_SUBJECTS.find((s) => s.id === subjectId)
  return item ? item.short : ''
}
const expeditionStatusText = computed(() => {
  if (outingUsed.value <= 0) return '今天还没出门 · 点我一下'
  const last = userStore.companionExpedition.last || {}
  // 空手残片不是新发现：明确说这次没带回藏品
  if (last.result === 'fragments') return `今日已出游 ${outingUsed.value}/${outingMax.value} 次 · 最近空手带回残片`
  // 老存档的重复件结果：按旧口径描述
  if (last.result === 'dup') return `今日已出游 ${outingUsed.value}/${outingMax.value} 次 · 最近带回重复件`
  if (last.id) return `今日已出游 ${outingUsed.value}/${outingMax.value} 次 · 最近发现 1 件收藏`
  return `今日已出游 ${outingUsed.value}/${outingMax.value} 次`
})
// 跨天结算只发生一次，进入页面时把结果讲给用户
const decayNotice = ref('')

const lastOutingText = computed(() => {
  const last = userStore.companionExpedition.last
  if (!last) return ''
  // 新口径的空手结果没有藏品 id，也要能展示
  if (last.result === 'fragments') {
    const parts = []
    if (last.fragments) parts.push(`通用残片 +${last.fragments}`)
    if (last.exclusive) {
      const target = last.exclusiveId ? collectibleById(last.exclusiveId) : null
      const subject = target ? subjectShortOf(target.subject) : ''
      parts.push(`${subject ? subject + '·' : ''}${target ? `「${target.name}」` : ''}专属残片 +${last.exclusive}`)
    }
    return `没有发现新藏品${parts.length ? ' · ' + parts.join(' · ') : ''} · 经验 +${last.exp || 0}`
  }
  if (!last.id) return ''
  const item = collectibleById(last.id)
  const name = item ? item.name : '收集品'
  if (last.result === 'new') return `发现「${name}」· 经验 +${last.exp || 0}`
  // 老存档的重复件结果：按旧口径展示
  if (last.result === 'dup') {
    const parts = []
    if (last.fragments) parts.push(`通用残片 +${last.fragments}`)
    if (last.exclusive) {
      const target = last.exclusiveId ? collectibleById(last.exclusiveId) : null
      parts.push(`${target ? `「${target.name}」` : ''}专属 +${last.exclusive}`)
    }
    return parts.length ? parts.join(' · ') : `重复「${name}」`
  }
  // 老存档旧结果不展示金币口径，只保留中性文案
  return `带回「${name}」`
})

// 跨天刷新：应用整夜不重启时，App 的跨天广播会在这里重新结算当天次数
const onDayChange = () => {
  userStore.settleCompanion(todayKey(), hasComboMaster.value)
}

onLoad((options) => {
  // 从已滚动的个人页进入时，H5 会保留 window 滚动位置，先回到顶部
  uni.pageScrollTo({ scrollTop: 0, duration: 0 })
  uni.$on('ste:day-change', onDayChange)
  const res = userStore.settleCompanion(todayKey(), hasComboMaster.value)
  const result = (res && res.result) || {}
  // 个人页 onShow 已结算过时，用入口带过来的数值回放提示
  const dayDiff = result.decayed > 0 ? result.dayDiff : Number(options && options.dd) || 0
  const decayed = result.decayed > 0 ? result.decayed : Number(options && options.dc) || 0
  if (decayed > 0) {
    // 与 settleCompanion 同一算法：角色曲线 18/22，Lv4 少 5、Lv7 再少 2，不能写死 20
    const relief = (userStore.companionLevel >= 4 ? 5 : 0) + (userStore.companionLevel >= 7 ? 2 : 0)
    const perDay = Math.max(0, moodCurveOf(userStore.companionOutfits.wearingCharacter).decay - relief)
    decayNotice.value = `离开 ${dayDiff || 1} 天，心情 -${decayed}（每天 -${perDay}，最多 ${DECAY_MAX_DAYS} 天），今日次数已重置`
  }
  // 首次打开或旧版卡组键：默认第一个学科，保证定向目标明确
  if (!normalizeTargetSubject(userStore.companionExpedition.targetGroup)) {
    userStore.setExpeditionTarget(targetSubjects[0].id)
  }
})

onUnmounted(() => {
  if (outingTimer) clearTimeout(outingTimer)
  uni.$off('ste:day-change', onDayChange)
  // 试穿只在本页内存，离开页面即清空
  clearTryOn()
})

const doFeed = () => {
  if (!canFeed.value) {
    if (feedsToday.value >= FEED_MAX) uni.showToast({ title: `今日已喂完 ${FEED_MAX}/${FEED_MAX}`, icon: 'none' })
    else uni.showToast({ title: `金币不足 · 差 ${feedCost.value - userStore.coins}`, icon: 'none' })
    return
  }
  userStore.settleCompanion(todayKey(), hasComboMaster.value)
  const beforeMood = userStore.companionMood.value
  const beforeLevel = userStore.companionLevel
  const res = userStore.feedCompanion(todayKey())
  const result = (res && res.result) || {}
  if (result.ok) {
    const gained = Math.max(0, userStore.companionMood.value - beforeMood)
    const parts = [gained > 0 ? `心情 +${gained}` : '心情已满', `经验 +${result.exp}`]
    if (result.capped) parts.push('今日经验已达上限')
    if (userStore.companionLevel > beforeLevel) parts.push(`升到 Lv.${userStore.companionLevel}`)
    uni.showToast({ title: parts.join('，'), icon: 'none' })
  } else if (result.reason === 'duplicate') {
    uni.showToast({ title: '这一份已经被喂过', icon: 'none' })
  } else if (result.reason === 'poor') {
    uni.showToast({ title: `金币不足 · 差 ${feedCost.value - userStore.coins}`, icon: 'none' })
  } else {
    uni.showToast({ title: `今日已喂完 ${FEED_MAX}/${FEED_MAX}`, icon: 'none' })
  }
}

// 出游演出：结算先完成，动画只读结果；档位由真实抽取结果驱动，不写死。
// 五档时长：普通 1.2s / 稀有 1.8s / 史诗 2.8s / 传说 3.6s / 神话 4.6s。
const lowEnd = (() => {
  try {
    const info = uni.getSystemInfoSync()
    const level = Number(info.benchmarkLevel)
    return Number.isFinite(level) && level > 0 && level < 10
  } catch (e) {
    return false
  }
})()
// 系统开启「减少动态效果」：时长不变，只去掉粒子与震动
const prefersReducedMotion = (() => {
  try {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    }
  } catch (e) {
    return false
  }
  return false
})()
const outingSimple = lowEnd || prefersReducedMotion
// 新藏品庆祝：一两秒内自动收尾，不接管触摸、不打断后续操作。
// 高稀有度稍长一档，普通/稀有保持克制。
const OUTING_DURATION = { common: 1200, rare: 1400, epic: 1700, legendary: 1900, mythic: 2100 }
const OUTING_PARTICLES = { common: 0, rare: 4, epic: 8, legendary: 12, mythic: 16 }
const outingShow = ref(false)
const outingResult = ref({})
const outingImageFailed = ref(false)
let outingTimer = null
const outingTierClass = computed(() => `tier-${outingResult.value.rarity || 'common'}`)
const outingParticles = computed(() => (outingSimple ? 0 : OUTING_PARTICLES[outingResult.value.rarity] || 0))
// 粒子只做确定性分布，避免每帧随机导致重排
const outingParticleStyle = (n) => ({
  left: `${((n * 37) % 88) + 6}%`,
  top: `${((n * 53) % 64) + 12}%`,
  width: `${12 + (n % 3) * 6}rpx`,
  height: `${12 + (n % 3) * 6}rpx`,
  animationDelay: `${((n * 7) % 10) / 10}s`
})
const outingImage = computed(() => {
  if (outingImageFailed.value) return PLACEHOLDER_ASSET
  const item = outingResult.value.collectible
  return item && item.asset ? item.asset : PLACEHOLDER_ASSET
})
const outingTitle = computed(() => {
  const result = outingResult.value
  const item = result.collectible
  if (item) return `发现「${item.name}」`
  // 没出新时明确告诉玩家「这次空手」，只带回残片
  if (result.fragmentsGained || result.exclusiveGained) return '这次没有发现新藏品'
  return '这次没有带回东西'
})
const outingSub = computed(() => {
  const result = outingResult.value
  const parts = []
  if (result.rarity) parts.push(rarityLabel(result.rarity))
  if (result.isNew) {
    if (result.guaranteed === 'pity') parts.push('保底出新')
    if (result.guaranteed === 'epic') parts.push('史诗保底')
    parts.push(`本周第 ${result.newCount || 1} 件`)
  } else {
    if (result.fragmentsGained) parts.push(`通用残片 ×${result.fragmentsGained}`)
    if (result.exclusiveGained && result.exclusiveTarget) {
      const subject = subjectShortOf(result.exclusiveTarget.subject)
      parts.push(`${subject ? subject + '·' : ''}「${result.exclusiveTarget.name}」专属残片 +${result.exclusiveGained}`)
    }
  }
  parts.push(`经验 +${result.exp || 0}`)
  if (result.expCapped) parts.push('今日经验已达上限')
  if (result.levelUp) parts.push(`升到 Lv.${userStore.companionLevel}`)
  return parts.join(' · ')
})
const closeOuting = () => {
  if (outingTimer) clearTimeout(outingTimer)
  outingTimer = null
  outingShow.value = false
}
// 重复/空手：不触发庆祝，只给一条不挡操作的轻提示，保留残片与经验反馈
const notifyNoNew = (result) => {
  if (!result || result.ok === false) return
  if (!result.isNew && result.collectible) {
    uni.showToast({ title: '已拥有该藏品，未重复计入', icon: 'none', duration: 1600 })
    return
  }
  const parts = []
  if (result.fragmentsGained) parts.push(`通用残片 +${result.fragmentsGained}`)
  if (result.exclusiveGained && result.exclusiveTarget) {
    const subject = subjectShortOf(result.exclusiveTarget.subject)
    parts.push(`${subject ? subject + '·' : ''}「${result.exclusiveTarget.name}」专属碎片 +${result.exclusiveGained}`)
  }
  parts.push(`经验 +${result.exp || 0}`)
  uni.showToast({ title: `没有新藏品 · ${parts.join(' · ')}`, icon: 'none', duration: 1800 })
}
const playOuting = (result) => {
  // 严格判定：只有本次真正新入册（isNew 且带 collectible）才庆祝；
  // 重复获得、收藏册里已点亮、空手残片都不触发。
  const isNew = !!(result && result.isNew === true && result.collectible)
  if (!isNew) {
    notifyNoNew(result)
    return
  }
  outingResult.value = result
  outingImageFailed.value = false
  outingShow.value = true
  // 翻卡即按稀有度出声，与收集页共用同一套抽卡音效接口；音量跟随设置里的音效开关
  playCardReveal(result.rarity)
  if (outingTimer) clearTimeout(outingTimer)
  const duration = OUTING_DURATION[result.rarity] || OUTING_DURATION.common
  outingTimer = setTimeout(closeOuting, duration)
}

// 出游：store 内含 500ms 连点防抖，重复点击不会再扣第二档
const doOuting = () => {
  if (!canOuting.value) {
    uni.showToast({ title: outingSubText.value, icon: 'none' })
    return
  }
  userStore.settleCompanion(todayKey(), hasComboMaster.value)
  const beforeLevel = userStore.companionLevel
  const res = userStore.companionOuting(todayKey())
  const result = (res && res.result) || {}
  if (result.reason === 'throttled') return
  if (!result.ok) {
    const map = {
      noStudy: '先完成今日答题',
      noFeed: '先喂一次饼干',
      poor: `金币不足 · 差 ${nextOutingCost.value - userStore.coins}`,
      duplicate: '这一次已经结算过',
      max: '今日次数已用完'
    }
    uni.showToast({ title: map[result.reason] || '暂时不能出游', icon: 'none' })
    return
  }
  result.levelUp = userStore.companionLevel > beforeLevel
  playOuting({ ...result })
}

// 伙伴角色：只切换性格与行为加成，不清空分层装扮；未拥有走商店购买
const pickCharacter = (item) => {
  if (!item.owned || item.wearing) return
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
  min-height: calc(100 * var(--vh1));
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
.companion-notice-text { flex: 1; font-size: 24rpx; color: $c-brand-ink; line-height: 1.5; }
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
.companion-faces {
  display: flex; justify-content: center; gap: $spr-8;
  width: fit-content; margin: 0 auto $spr-16; padding: 6rpx;
  border-radius: $rr-pill; background: var(--c-paper-2);
  box-shadow: inset 0 0 0 2rpx rgba(35, 34, 31, 0.06);
}
.companion-face-chip {
  font-size: 22rpx; color: var(--c-ink-3);
  padding: 6rpx 18rpx; border-radius: $rr-pill;
  transition: background 0.18s ease, color 0.18s ease;
}
.companion-face-chip.on { background: var(--c-brand); color: #fff; }
.companion-faces.dim .companion-face-chip { opacity: 0.4; }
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
.companion-action-title { font-size: $fsr-28; font-weight: bold; color: $c-brand-ink; }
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
.companion-outfit.active { border-color: $c-brand-ink; background: $c-brand-soft; }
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
.partner-ai-head { display: block; border-radius: 50%; background: $c-surface; }
/* 吸顶预览：固定 64px 高，纯 sticky，不读滚动位置、不触发布局重排 */
.partner-wardrobe { padding-bottom: 110px; }
.partner-wardrobe.has-trybar { padding-bottom: 176px; }
.partner-sticky {
  position: sticky; top: var(--window-top, 0px); z-index: 14;
  height: 64px; box-sizing: border-box;
  display: flex; align-items: center; justify-content: space-between;
  padding: 4px 6px 4px 8px; margin-bottom: 8px;
  background: $c-surface; border-radius: $rr-16;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}
.partner-sticky-main { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; height: 100%; }
.partner-sticky-info { display: flex; flex-direction: column; min-width: 0; }
.partner-sticky-title { font-size: 24rpx; font-weight: bold; color: $c-gray-900; }
.partner-sticky-sub {
  font-size: 24rpx; color: $c-gray-500;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.partner-sticky-btn {
  flex: none; min-width: 44px; min-height: 44px;
  display: flex; align-items: center; justify-content: center;
  padding: 0 12px; box-sizing: border-box;
  font-size: 24rpx; color: $c-white; background: $c-brand; border-radius: $rr-pill;
}
/* 小预览浮层：收起时只占右下 64px 圆钮 */
.partner-float {
  position: fixed; right: 16px; bottom: calc(24px + env(safe-area-inset-bottom));
  z-index: 16; width: 64px; height: 64px;
  display: flex; align-items: center; justify-content: center;
  background: $c-surface; border-radius: 50%;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.18);
}
.partner-float.with-trybar { bottom: calc(88px + env(safe-area-inset-bottom)); }
.partner-float-tag {
  position: absolute; top: 0; right: 0; min-width: 20px; height: 20px; line-height: 20px;
  text-align: center; border-radius: $rr-pill;
  background: $c-brand; color: $c-white; font-size: 24rpx; padding: 0 4px; box-sizing: border-box;
}
.partner-preview-mask {
  position: fixed; left: 0; top: 0; right: 0; bottom: 0; z-index: 1000;
  display: flex; align-items: center; justify-content: center;
  padding: 24px; box-sizing: border-box;
  background: rgba(0, 0, 0, 0.55);
}
.partner-preview-panel {
  position: relative; width: 100%; max-width: 360px; max-height: calc(86 * var(--vh1));
  display: flex; flex-direction: column; align-items: center;
  padding: 16px; box-sizing: border-box; overflow: auto;
  background: $c-surface; border-radius: $rr-32;
}
.partner-preview-close {
  position: absolute; top: 2px; right: 2px;
  width: 44px; height: 44px;
  display: flex; align-items: center; justify-content: center;
  font-size: 20px; color: $c-gray-500;
}
.partner-preview-title { font-size: $fsr-28; font-weight: bold; color: $c-gray-900; }
.partner-preview-stage { height: 360px; display: flex; align-items: center; justify-content: center; }
.partner-preview-meta { font-size: 24rpx; color: $c-gray-600; margin-top: 8px; text-align: center; }
.partner-preview-tip { font-size: 24rpx; color: $c-gray-400; margin-top: 6px; }
.partner-preview-model { font-size: 22rpx; color: $c-gray-400; margin-top: 6px; text-align: center; }
.partner-mini-label { font-size: 24rpx; color: $c-gray-400; }
.partner-trybar {
  display: flex; align-items: center; gap: 12rpx;
  background: $c-brand-soft; border-radius: $rr-16;
  padding: 12rpx 16rpx; margin-bottom: 12rpx;
}
/* 试穿浮条固定在底部：浮层抬高，不与小预览互相遮挡 */
.partner-trybar-fixed {
  position: fixed; left: 0; right: 0; bottom: calc(12px + env(safe-area-inset-bottom));
  z-index: 17; width: calc(100% - 32px); max-width: 688px;
  min-height: 60px; margin: 0 auto; box-sizing: border-box;
  padding: 8px 12px;
  background: $c-brand-soft; border-radius: $rr-24;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16);
}
.partner-trybar-fixed .partner-trybar-info { min-width: 0; }
.partner-trybar-fixed .partner-trybar-title {
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.partner-trybar-fixed .partner-trybar-btn { min-height: 44px; display: flex; align-items: center; }
.partner-trybar-fixed .partner-trybar-cancel { min-height: 44px; display: flex; align-items: center; padding: 0 12px; }
.partner-trybar-info { flex: 1; display: flex; flex-direction: column; }
.partner-trybar-title { font-size: 24rpx; color: $c-brand-ink; }
.partner-trybar-hint { font-size: 24rpx; color: $c-warning-text; margin-top: 2rpx; }
.partner-trybar-btn {
  background: $c-brand; color: $c-white; font-size: 24rpx;
  padding: 8rpx 20rpx; border-radius: $rr-pill;
}
.partner-trybar-cancel { font-size: 24rpx; color: $c-gray-400; padding: 8rpx; }
.partner-slot { margin-top: 16rpx; }
.partner-slot-name { display: block; font-size: 24rpx; color: $c-gray-500; margin-bottom: 8rpx; }
.partner-slot-scroll { width: 100%; white-space: nowrap; }
.partner-chips { display: inline-flex; gap: 12rpx; padding-bottom: 4rpx; }
.partner-chip {
  position: relative;
  width: 56px; flex: none; display: flex; flex-direction: column; align-items: center;
  border: 2rpx solid transparent; border-radius: $rr-16; padding: 8rpx 4rpx;
  background: $c-gray-50;
}
.partner-chip.active { border-color: $c-brand-ink; background: $c-brand-soft; }
/* 试穿件：虚线框 + 角标，明确不是已拥有 */
.partner-chip.trying { border-style: dashed; border-color: $c-brand-ink; background: $c-brand-soft; }
.partner-chip-tag {
  position: absolute; top: -8rpx; right: -4rpx; z-index: 1;
  font-size: 24rpx; line-height: 1.5; color: $c-white; background: $c-brand;
  border-radius: $rr-pill; padding: 0 8rpx;
}
.partner-chip.hidden .partner-chip-state { color: $c-warning-text; }
.partner-chip-thumb {
  position: relative; width: 40px; height: 40px; overflow: hidden;
  border-radius: 8px; background: $c-surface;
}
.partner-thumb-img { position: absolute; display: block; max-width: none; }
.partner-thumb-fill { display: block; width: 100%; height: 100%; }
.partner-swatch { width: 100%; height: 100%; border-radius: 8px; }
.partner-chip-name { font-size: 24rpx; color: $c-gray-900; margin-top: 4rpx; }
.partner-chip-state { font-size: 24rpx; color: $c-gray-400; }
.partner-chip-hint { font-size: 24rpx; color: $c-warning-text; }
.companion-passive { font-size: $fsr-24; color: $c-gray-500; line-height: 1.5; }
.companion-last { margin-top: $spr-32; background: $c-gray-50; border-radius: $rr-24; padding: $spr-24; }
.companion-last-title { font-size: $fsr-24; color: $c-gray-500; display: block; margin-bottom: 4rpx; }
.companion-last-text { font-size: $fsr-28; color: $c-gray-900; }

/* 旅途收藏入口：最近 3 件 48px 图标 */
.collection-entry { display: flex; align-items: center; margin-top: $spr-16; }
.collection-entry-item { width: 33.33%; display: flex; flex-direction: column; align-items: center; }
.collection-entry-img { width: 96rpx; height: 96rpx; }
.collection-entry-name {
  margin-top: 4rpx; max-width: 100%;
  font-size: 24rpx; color: $c-gray-500;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.collection-entry-empty { font-size: $fsr-24; color: $c-gray-500; line-height: 1.6; }

/* 新藏品庆祝：普通 1.2s / 稀有 1.4s / 史诗 1.7s / 传说 1.9s / 神话 2.1s（--dur 只驱动特效）。
   只做一层透明浮层，pointer-events: none —— 不挡点击、不锁滚动、不压暗页面；
   只动 transform/opacity；低端机与「减少动态效果」走 is-simple（去粒子与震动）。 */
.outing-stage {
  position: fixed; left: 0; top: 0; right: 0; bottom: 0; z-index: 1010;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  background: transparent;
  pointer-events: none;
  overflow: hidden;
  --dur: 1200ms;
  animation: outing-fade 160ms ease-out both;
}
.tier-rare { --dur: 1400ms; }
.tier-epic { --dur: 1700ms; }
.tier-legendary { --dur: 1900ms; }
.tier-mythic { --dur: 2100ms; }
.tier-epic { animation: outing-fade 200ms ease-out both, outing-shake-soft var(--dur) ease-out both; }
.tier-legendary { animation: outing-fade 200ms ease-out both, outing-shake var(--dur) ease-out both; }
.tier-mythic { animation: outing-fade 200ms ease-out both, outing-shake var(--dur) ease-out both; }

.outing-halo {
  position: absolute; left: 0; right: 0; top: 0; bottom: 0; margin: auto;
  width: 620rpx; height: 620rpx; border-radius: 50%;
  background: radial-gradient(circle, rgba(90, 103, 216, 0.35) 0%, rgba(90, 103, 216, 0) 68%);
  animation: outing-halo var(--dur) ease-out both;
}
.tier-rare .outing-halo {
  background: radial-gradient(circle, rgba(110, 120, 255, 0.5) 0%, rgba(110, 120, 255, 0) 68%);
}
.tier-epic .outing-halo {
  width: 720rpx; height: 720rpx;
  background: radial-gradient(circle, rgba(245, 158, 11, 0.6) 0%, rgba(245, 158, 11, 0) 70%);
}
.tier-legendary .outing-halo {
  width: 900rpx; height: 900rpx;
  background: radial-gradient(circle, rgba(192, 132, 252, 0.55) 0%, rgba(192, 132, 252, 0) 72%);
}
.tier-mythic .outing-halo {
  width: 1100rpx; height: 1100rpx;
  background: radial-gradient(circle, rgba(255, 235, 255, 0.62) 0%, rgba(240, 171, 252, 0.18) 45%, rgba(240, 171, 252, 0) 72%);
}

/* 光柱：史诗起出现，传说/神话逐级加宽 */
.outing-beam {
  position: absolute; left: 0; right: 0; margin: 0 auto; top: 0; bottom: 0; width: 8rpx; opacity: 0;
  background: linear-gradient(180deg, rgba(245, 158, 11, 0) 0%, rgba(245, 158, 11, 0.9) 45%, rgba(245, 158, 11, 0) 100%);
  transform: scaleY(0);
}
.tier-epic .outing-beam { animation: outing-beam var(--dur) ease-out both; }
.tier-legendary .outing-beam {
  width: 14rpx;
  background: linear-gradient(180deg, rgba(192, 132, 252, 0) 0%, rgba(216, 180, 254, 0.95) 45%, rgba(192, 132, 252, 0) 100%);
  animation: outing-beam var(--dur) ease-out both;
}
.tier-mythic .outing-beam {
  width: 22rpx;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0) 0%, rgba(255, 240, 255, 0.98) 45%, rgba(255, 255, 255, 0) 100%);
  animation: outing-beam-wide var(--dur) ease-out both;
}

/* 神话白闪进场 */
/* 神话档闪光：暖金中心光而不是整屏纯白，峰值压到 0.7，避免近白闪刺眼 */
.outing-flash { position: absolute; left: 0; top: 0; right: 0; bottom: 0; background: radial-gradient(circle at 50% 45%, rgba(255, 231, 166, 0.92) 0%, rgba(255, 198, 92, 0.6) 38%, rgba(255, 198, 92, 0) 72%); opacity: 0; }
.tier-mythic .outing-flash { animation: outing-flash var(--dur) ease-out both; }

/* 爆点：史诗起，卡片翻开的瞬间向外扩散一圈 */
.outing-burst {
  position: absolute; left: 0; right: 0; top: 0; bottom: 0; margin: auto;
  width: 120rpx; height: 120rpx; border-radius: 50%;
  border: 4rpx solid rgba(255, 214, 102, 0.9); opacity: 0;
}
.tier-epic .outing-burst { animation: outing-burst var(--dur) ease-out both; }
.tier-legendary .outing-burst {
  border-color: rgba(216, 180, 254, 0.9);
  animation: outing-burst-wide var(--dur) ease-out both;
}
.tier-mythic .outing-burst {
  border-color: rgba(255, 255, 255, 0.95);
  animation: outing-burst-wide var(--dur) ease-out both;
}

.outing-card {
  position: relative; width: 300rpx; height: 380rpx;
  display: flex; align-items: center; justify-content: center;
  border-radius: $rr-32; background: $c-surface;
  border: 4rpx solid $c-gray-200;
  transform-origin: center;
  animation: outing-card-flip var(--dur) cubic-bezier(0.2, 0.7, 0.3, 1) both;
}
.tier-rare .outing-card { border-color: #6e78ff; }
.tier-epic .outing-card { border-color: $c-warning; animation-name: outing-card-epic; }
.tier-legendary .outing-card {
  border-color: #c084fc; box-shadow: 0 0 40rpx rgba(192, 132, 252, 0.65);
  animation-name: outing-card-legendary;
}
.tier-mythic .outing-card {
  border-color: #f0abfc; box-shadow: 0 0 60rpx rgba(240, 171, 252, 0.85);
  animation-name: outing-card-mythic;
}
.outing-card-img { width: 200rpx; height: 200rpx; }
.outing-shine { position: absolute; left: 0; top: 0; right: 0; bottom: 0; border-radius: inherit; overflow: hidden; }
.outing-shine::after {
  content: ''; position: absolute; top: -40%; left: -60%; width: 40%; height: 180%;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0));
  transform: rotate(18deg);
  animation: outing-shine calc(var(--dur) * 0.5) ease-out both;
}
.tier-rare .outing-shine::after {
  background: linear-gradient(90deg, rgba(110, 120, 255, 0), rgba(150, 160, 255, 0.7), rgba(110, 120, 255, 0));
}
.tier-epic .outing-shine::after {
  background: linear-gradient(90deg, rgba(245, 158, 11, 0), rgba(255, 214, 102, 0.8), rgba(245, 158, 11, 0));
  animation-duration: calc(var(--dur) * 0.4);
}
.tier-legendary .outing-shine::after,
.tier-mythic .outing-shine::after {
  background: linear-gradient(90deg, rgba(255, 255, 255, 0), rgba(255, 240, 255, 0.85), rgba(255, 255, 255, 0));
  animation-duration: calc(var(--dur) * 0.35);
}

/* 粒子：稀少量、史诗起变多；简化版整段不渲染 */
.outing-particle {
  position: absolute; border-radius: 50%; opacity: 0;
  background: rgba(255, 255, 255, 0.85);
  animation: outing-particle var(--dur) ease-out both;
}
.tier-rare .outing-particle { background: rgba(150, 160, 255, 0.9); }
.tier-epic .outing-particle { background: rgba(255, 214, 102, 0.95); }
.tier-legendary .outing-particle {
  background: rgba(216, 180, 254, 0.95);
  animation-name: outing-particle-orbit;
}
.tier-mythic .outing-particle {
  background: rgba(255, 240, 255, 0.98);
  box-shadow: 0 0 10rpx rgba(255, 255, 255, 0.9);
}

.outing-copy {
  position: relative; margin-top: $spr-40;
  display: flex; flex-direction: column; align-items: center;
  text-align: center;
  padding: 14rpx 32rpx;
  max-width: 84%;
  border-radius: 28rpx;
  background: rgba(12, 16, 24, 0.72);
  animation: outing-copy-in 220ms ease-out both;
  animation-delay: 180ms;
}
.outing-title { max-width: 620rpx; font-size: $fsr-36; font-weight: bold; color: $c-white; word-break: break-all; }
.outing-sub { margin-top: $spr-8; max-width: 620rpx; font-size: $fsr-24; color: rgba(255, 255, 255, 0.86); word-break: break-all; }

/* 简化版：去掉粒子、光柱与震动，只保留淡入与缩放 */
.is-simple { animation: outing-fade 160ms ease-out both; }
.is-simple .outing-particle,
.is-simple .outing-beam,
.is-simple .outing-burst,
.is-simple .outing-flash { display: none; }
.is-simple .outing-card { animation: outing-card-simple var(--dur) ease-out both; }
.is-simple .outing-copy { animation-delay: 120ms; }

@keyframes outing-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes outing-halo {
  0% { opacity: 0; transform: scale(0.6); }
  30% { opacity: 1; transform: scale(1); }
  100% { opacity: 0.85; transform: scale(1.06); }
}
@keyframes outing-beam {
  0% { opacity: 0; transform: scaleY(0); }
  20% { opacity: 1; transform: scaleY(1); }
  60% { opacity: 0.9; transform: scaleY(1); }
  100% { opacity: 0; transform: scaleY(1); }
}
@keyframes outing-beam-wide {
  0% { opacity: 0; transform: scaleY(0) scaleX(0.6); }
  18% { opacity: 1; transform: scaleY(1) scaleX(1.4); }
  55% { opacity: 0.95; transform: scaleY(1) scaleX(1); }
  100% { opacity: 0; transform: scaleY(1) scaleX(1); }
}
@keyframes outing-flash {
  0% { opacity: 0.7; }
  14% { opacity: 0.34; }
  32% { opacity: 0; }
  100% { opacity: 0; }
}
@keyframes outing-shine {
  0% { left: -60%; }
  100% { left: 120%; }
}
@keyframes outing-particle {
  0% { opacity: 0; transform: translateY(20rpx) scale(0.6); }
  25% { opacity: 1; }
  100% { opacity: 0; transform: translateY(-60rpx) scale(1); }
}
@keyframes outing-particle-orbit {
  0% { opacity: 0; transform: rotate(0deg) translateY(30rpx) scale(0.6); }
  25% { opacity: 1; }
  100% { opacity: 0; transform: rotate(300deg) translateY(-30rpx) scale(1); }
}
@keyframes outing-burst {
  0%, 14% { opacity: 0; transform: scale(0.2); }
  18% { opacity: 1; transform: scale(0.6); }
  34% { opacity: 0; transform: scale(2.6); }
  100% { opacity: 0; transform: scale(2.6); }
}
@keyframes outing-burst-wide {
  0%, 12% { opacity: 0; transform: scale(0.2); }
  16% { opacity: 1; transform: scale(0.7); }
  40% { opacity: 0; transform: scale(4); }
  100% { opacity: 0; transform: scale(4); }
}
@keyframes outing-shake-soft {
  0%, 18%, 100% { transform: translate3d(0, 0, 0); }
  20% { transform: translate3d(-4rpx, 0, 0); }
  23% { transform: translate3d(4rpx, 0, 0); }
  26% { transform: translate3d(-3rpx, 0, 0); }
  29% { transform: translate3d(0, 0, 0); }
}
@keyframes outing-shake {
  0%, 16%, 100% { transform: translate3d(0, 0, 0); }
  18% { transform: translate3d(-8rpx, 2rpx, 0); }
  21% { transform: translate3d(8rpx, -2rpx, 0); }
  24% { transform: translate3d(-6rpx, 1rpx, 0); }
  27% { transform: translate3d(4rpx, 0, 0); }
  30% { transform: translate3d(0, 0, 0); }
}
@keyframes outing-card-flip {
  0% { transform: perspective(1000rpx) rotateY(90deg) scale(0.94); opacity: 0; }
  22% { transform: perspective(1000rpx) rotateY(0deg) scale(1); opacity: 1; }
  70% { transform: translateY(0) scale(1); opacity: 1; }
  86% { transform: translateY(-8rpx) scale(1.04); opacity: 1; }
  100% { transform: translateY(0) scale(1); opacity: 1; }
}
@keyframes outing-card-epic {
  0% { transform: perspective(1000rpx) rotateY(90deg) scale(0.92); opacity: 0; }
  16% { transform: perspective(1000rpx) rotateY(0deg) scale(1.06); opacity: 1; }
  28% { transform: translateY(0) scale(1); opacity: 1; }
  52% { transform: translateY(-8rpx) scale(1.04); opacity: 1; }
  100% { transform: translateY(0) scale(1); opacity: 1; }
}
@keyframes outing-card-legendary {
  0% { transform: perspective(1000rpx) rotateY(90deg) scale(0.9); opacity: 0; }
  18% { transform: perspective(1000rpx) rotateY(0deg) scale(1.02); opacity: 1; }
  42% { transform: translateY(-14rpx) scale(1.08); opacity: 1; }
  72% { transform: translateY(-10rpx) scale(1.08); opacity: 1; }
  100% { transform: translateY(0) scale(1); opacity: 1; }
}
@keyframes outing-card-mythic {
  0% { transform: perspective(1000rpx) rotateY(90deg) scale(0.86); opacity: 0; }
  14% { transform: perspective(1000rpx) rotateY(0deg) scale(1.02); opacity: 1; }
  24% { transform: translateY(-10rpx) scale(1.12); opacity: 1; }
  58% { transform: translateY(-12rpx) scale(1.14); opacity: 1; }
  78% { transform: translateY(-8rpx) scale(1.08); opacity: 1; }
  100% { transform: translateY(0) scale(1); opacity: 1; }
}
@keyframes outing-card-simple {
  0% { transform: scale(0.94); opacity: 0; }
  18% { transform: scale(1); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}
@keyframes outing-copy-in {
  from { opacity: 0; transform: translateY(12rpx); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
