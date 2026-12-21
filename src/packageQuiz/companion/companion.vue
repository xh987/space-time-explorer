<template>
  <view class="companion-page" :class="themeSkinClass">
    <view class="companion-body">
      <view class="companion-head">
        <!-- 头部小头像同样接当前 look，避免与下方 3D 形象新旧不一致 -->
        <view class="companion-head-avatar">
          <XingyaThumb v-if="useLayered" :w="40" :h="40" view="head" round :layers="lookLayers" :mood="userStore.companionMood.value" :theme="targetSubjectItem.id" />
          <image v-else class="companion-head-avatar-img" :src="companionHeadAvatar" mode="aspectFill" />
        </view>
        <view class="companion-head-info">
          <text class="companion-name">星芽 · 学习伙伴</text>
          <text class="companion-sub">Lv.{{ userStore.companionLevel }} {{ companionLevelTitle }} · {{ companionMoodText }}<text v-if="userStore.companionLevel >= 10"> · 已满级</text></text>
          <text class="companion-sub2">金币 {{ userStore.coins }}</text>
        </view>
      </view>

      <view v-if="decayNotice" class="companion-notice">
        <text class="companion-notice-text">{{ decayNotice }}</text>
        <text class="companion-notice-close" @tap="decayNotice = ''">✕</text>
      </view>

      <view class="companion-hero-wrap" :class="{ 'is-away': outingUsed > 0 }" @tap="onHeroTap">
        <view class="companion-hero" :class="{ 'is-poked': heroPoked }">
          <view ref="heroHomeRef" class="companion-hero-slot">
            <view ref="heroMoverRef" class="companion-hero-mover">
              <Xingya3DAvatar v-if="useLayered" :w="previewOpen ? 300 : 300" :h="previewOpen ? 360 : 300" view="full" :mood="userStore.companionMood.value" :layers="previewLayers" :theme="targetSubjectItem.id" :express="heroExpress" />
              <CompanionStage v-else :w="300" :h="300" view="full" :mood="userStore.companionMood.value" :layers="previewLayers" :express="facePick" :theme="figureTheme" />
            </view>
          </view>
        </view>
        <text v-if="useLayered && heroPoked" class="companion-hero-heart">❤</text>
        <text v-if="wornOutfitName" class="companion-hero-tag">当前形象 · {{ wornOutfitName }}</text>
        <text class="companion-hero-status">{{ expeditionStatusText }}</text>
      </view>

      <!-- C01：舞台下方固定三入口（衣橱 / 收藏 / 商店），首屏一键直达 -->
      <view class="companion-quick" data-role="quick-entries">
        <view class="companion-quick-item is-primary" data-action="wardrobe" @tap="scrollToWardrobe">
          <image class="companion-quick-ico" src="/static/companion/icon-outfit.webp" mode="aspectFit" />
          <text class="companion-quick-text">衣橱</text>
        </view>
        <view class="companion-quick-item" data-action="collection" @tap="goCollection">
          <image class="companion-quick-ico" src="/static/companion/icon-card.webp" mode="aspectFit" />
          <text class="companion-quick-text">收藏</text>
        </view>
        <view class="companion-quick-item" data-action="shop" @tap="openShopEntry">
          <image class="companion-quick-ico" src="/static/companion/icon-coin.webp" mode="aspectFit" />
          <text class="companion-quick-text">商店</text>
        </view>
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

      <!-- C01：心情与升级合并为一张双行进度卡，等级/经验/还差多少收进标题行 -->
      <view class="companion-vital" data-role="vital-card">
        <view class="companion-vital-head">
          <text class="companion-vital-lv">Lv.{{ userStore.companionLevel }} {{ companionLevelTitle }}<text v-if="userStore.companionLevel >= 10"> · 已满级</text></text>
          <text class="companion-vital-exp">{{ userStore.companionLevel >= COMPANION_MAX_LEVEL ? '累计 ' + userStore.companionExp + ' 经验' : ('经验 ' + userStore.companionExp + '/' + companionNextExp + (companionExpLeft > 0 ? ' · 还差 ' + companionExpLeft : '')) }}</text>
        </view>
        <view class="companion-vital-row">
          <text class="companion-vital-label">升级</text>
          <view class="companion-vital-bar"><view class="companion-vital-fill exp" :style="{ width: companionLevelPercent + '%' }"></view></view>
          <text class="companion-vital-val">{{ companionLevelPercent }}%</text>
        </view>
        <view class="companion-vital-row">
          <text class="companion-vital-label">心情</text>
          <view class="companion-vital-bar"><view class="companion-vital-fill mood" :style="{ width: userStore.companionMood.value + '%' }"></view></view>
          <text class="companion-vital-val">{{ userStore.companionMood.value }}/100</text>
        </view>
      </view>
      <view v-if="userStore.companionMood.value < 40" class="companion-warning">
        <text>心情低于 40：伙伴有点低落，喂饼干或答题可以回补，不影响收藏品产出。</text>
      </view>

      <view class="companion-actions-wrap">
        <image class="companion-actions-bg" src="/static/companion/scene-expedition.webp" mode="aspectFill" />
        <view class="companion-actions">
          <view class="companion-action" :class="{ 'is-disabled': !canFeed }" data-action="feed" @tap="doFeed">
            <image class="companion-action-icon" src="/static/companion/icon-coin.webp" mode="aspectFit" />
            <view class="companion-action-head">
              <text class="companion-action-title">喂饼干</text>
              <text v-if="feedNeedsStudy" class="companion-action-link" data-action="go-study" @tap.stop="goStudy">去答题 ›</text>
            </view>
            <text class="companion-action-sub">{{ feedSubText }}</text>
          </view>
          <view class="companion-action" :class="{ 'is-disabled': !canOuting }" data-action="outing" @tap="doOuting">
            <image class="companion-action-icon" src="/static/companion/icon-expedition.webp" mode="aspectFit" />
            <view class="companion-action-head">
              <text class="companion-action-title">伙伴出游</text>
              <text v-if="outingNeedsStudy" class="companion-action-link" data-action="go-study" @tap.stop="goStudy">去答题 ›</text>
            </view>
            <text class="companion-action-sub">{{ outingSubText }}</text>
          </view>
        </view>
      </view>

      <!-- C01：详细规则收进「?」弹层，主界面只保留入口 -->
      <view class="companion-rule-entry" data-action="rules" @tap="rulesOpen = true">
        <text class="companion-rule-entry-text">出游次数、喂食与收藏概率规则</text>
        <text class="companion-rule-q">?</text>
      </view>
      <view class="companion-target">
        <text class="companion-target-label">学科定向</text>
        <picker class="companion-target-picker" :range="targetLabels" :value="targetIndex" @change="onTargetChange">
          <text class="companion-target-value">{{ targetSubjectItem.name }} ▾</text>
        </picker>
        <text class="companion-target-pity">本周新发现 {{ weeklyState.newCount }} 件</text>
      </view>

      <!-- 自由搭配：唯一外观路径，点已拥有立即穿，点未拥有先试穿再购买；C01 上移到首屏/第二屏可达 -->
      <view ref="wardrobeRef" class="companion-section partner-wardrobe">
        <view class="companion-section-head">
          <view class="companion-section-label">
            <image class="companion-section-icon" src="/static/companion/icon-outfit.webp" mode="aspectFit" />
            <text class="companion-section-title">自由搭配</text>
          </view>
          <view class="partner-mini">
            <text class="partner-mini-label">答题页预览</text>
            <XingyaThumb v-if="useLayered" :w="56" :h="80" view="head" framing="quiz" :layers="lookLayers" :mood="userStore.companionMood.value" :theme="targetSubjectItem.id" />
            <image v-else class="partner-ai-head" :src="companionMoodFace" mode="aspectFit" :style="{ width: '56px', height: '56px' }" />
          </view>
        </view>
        <!-- 吸顶小预览：W03 顶部只显示“试穿中 N 件”，金额汇总留给底部条 -->
        <view class="partner-sticky">
          <view class="partner-sticky-main" @tap="openPreview">
            <XingyaThumb v-if="useLayered" :w="40" :h="56" view="head" :layers="previewLayers" :mood="userStore.companionMood.value" :theme="targetSubjectItem.id" />
            <image v-else class="partner-ai-head" :src="companionMoodFace" mode="aspectFit" :style="{ width: '44px', height: '44px' }" />
            <view class="partner-sticky-info">
              <text class="partner-sticky-title">{{ tryOnCount ? '试穿中 ' + tryOnCount + ' 件' : '当前形象' }}</text>
              <text class="partner-sticky-sub">{{ tryOnCount ? '预览不保存，购买后自动穿上' : (wornOutfitName || '点下方配饰开始搭配') }}</text>
            </view>
          </view>
          <text class="partner-sticky-btn" @tap="openPreview">放大</text>
        </view>
        <!-- beta.13 A 方案：单开手风琴分类衣橱，试穿与商店共用数据口径与偏好 -->
        <PartnerWardrobe
          mode="tryon"
          :owned="userStore.companionOutfits.owned"
          :achievements="store.achievements"
          :layers="lookLayers"
          :try-on-map="tryOnMap"
          :coins="userStore.coins"
          @tryon="pickLayer"
          @wear="onWardrobeWear"
          @remove="onWardrobeRemove"
          @clear-tryon="clearTryOn"
          @buy-all="buyAllTryOn"
        />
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
            <image class="companion-section-icon" src="/static/companion/icon-card.webp" mode="aspectFit" />
            <text class="companion-section-title">旅途收藏 {{ collectionOwned }}/{{ collectionTotal }}</text>
          </view>
          <view class="companion-section-right">
            <text class="companion-help-btn" data-action="rules" @tap="rulesOpen = true">?</text>
            <text class="companion-section-sub" @tap="goCollection">查看收集册 ›</text>
          </view>
        </view>
        <view class="collection-entry">
          <view v-for="item in collectionRecent" :key="item.id" class="collection-entry-item" @tap="goCollection">
            <CollectionObjectImage class="collection-entry-img" :item="item" :owned="true" context="list" :lazy-load="false" />
            <text class="collection-entry-name">{{ item.name }}</text>
          </view>
          <text v-if="!collectionRecent.length" class="collection-entry-empty">还没发现收藏品，出游带一件回来</text>
        </view>
      </view>

      <view class="companion-section">
        <view class="companion-section-head">
          <view class="companion-section-label">
            <image class="companion-section-icon" src="/static/companion/icon-card.webp" mode="aspectFit" />
            <text class="companion-section-title">知识卡片收集 {{ companionOwnedCount }}/{{ companionCardTotal }}</text>
          </view>
          <text class="companion-section-sub">闯关解锁 · 集齐 5 张成套</text>
        </view>
        <view class="companion-groups">
          <view v-for="group in companionUnlockGroups" :key="group.key" class="companion-group">
            <text class="companion-group-name">{{ group.short }}</text>
            <view class="companion-group-bar"><view class="companion-group-fill" :style="{ width: Math.min(100, group.owned * 20) + '%' }"></view></view>
            <text class="companion-group-count">{{ group.owned }}/5</text>
            <text class="companion-group-state">{{ group.unlocked ? '已集齐' : '未解锁' }}</text>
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
        <text class="companion-passive">徽章「连击大师」：金币 +10%，Lv5 提升至 +20%；Lv3 +5%，当前合计 +{{ coinBonusPercent }}%。</text>
        <text class="companion-passive">Lv2 心情回补 +5% · Lv4 心情日衰减 20→15 · 每关 +5、每答对 +1 伙伴经验。</text>
      </view>

      <view v-if="userStore.companionExpedition.last" class="companion-last">
        <text class="companion-last-title">上次出游</text>
        <text class="companion-last-text">{{ lastOutingText }}</text>
      </view>
    </view>

    <!-- 2.1.7：试穿页滚动浮动小预览。始终位于右下角、高于衣橱内容但低于底部 dock 与弹层，
         显示当前 look 的全身快照（实时跟随试穿换装）；点击打开试穿放大弹层，
         不改变页面 scrollY，关闭后留在当前选款位置继续挑下一件。 -->
    <view v-if="!previewOpen" class="partner-float" :style="floatLift ? { bottom: floatLift + 'px' } : null" data-role="tryon-float" role="button" aria-label="放大查看当前试穿" @tap="openPreview">
      <XingyaThumb v-if="useLayered" :w="56" :h="70" view="full" :layers="previewLayers" :mood="userStore.companionMood.value" :theme="targetSubjectItem.id" />
      <image v-else class="partner-ai-head" :src="companionMoodFace" mode="aspectFit" :style="{ width: '48px', height: '48px' }" />
      <text v-if="tryOnCount" class="partner-float-tag">{{ tryOnCount }}</text>
    </view>
    <view v-if="previewOpen" class="partner-preview-mask" @tap="closePreview">
      <view class="partner-preview-panel" @tap.stop>
        <view class="partner-preview-close" @tap="closePreview">✕</view>
        <text class="partner-preview-title">{{ tryOnCount > 0 ? '当前试穿' : '当前形象' }}</text>
        <view ref="previewStageRef" class="partner-preview-stage">
          <!-- 分层模式：复用首页同一个实时 3D 舞台（打开时把节点搬进来并放大），
               不再新建第二个 WebGL 上下文/场景；非分层仍用静态整体立绘 -->
          <PartnerFigure v-if="!useLayered" :w="260" :h="360" :mood="userStore.companionMood.value" :express="facePick" :theme="figureTheme" />
        </view>
        <text v-if="!useLayered" class="partner-preview-model">整体效果示意 · 按当前搭配展示对应整套立绘</text>
        <text class="partner-preview-meta">{{ tryOnCount ? ('已选 ' + tryOnCount + ' 件 · 合计 ' + tryOnTotal + '；预览不保存，购买后自动穿上') : (wornOutfitName || '还没有试穿，点配饰即可预览') }}</text>
        <text class="partner-preview-tip">点击空白处或右上角关闭</text>
      </view>
    </view>

    <!-- C01：出游/喂食/收藏概率详细规则收进「?」弹层 -->
    <view v-if="rulesOpen" class="companion-rules-mask" data-modal="rules" @tap="rulesOpen = false">
      <view class="companion-rules-panel" @tap.stop>
        <view class="companion-rules-head">
          <text class="companion-rules-title">玩法与概率说明</text>
          <text class="companion-rules-close" data-action="close-rules" @tap="rulesOpen = false">✕</text>
        </view>
        <view class="companion-rules-body">
          <text class="companion-rules-h">喂食与出游</text>
          <text class="companion-rules-p">当日答题并喂食后才能出游；每天 3 次：免费 1 次，付费第 1 次 {{ outingCostOf(30) }} 金币、第 2 次 {{ outingCostOf(50) }} 金币。</text>
          <text class="companion-rules-h">收藏品概率与保底</text>
          <text class="companion-rules-p">每次出游按稀有度概率出新（普通 8% · 稀有 4.5% · 史诗 2% · 传说 0.4% · 神话 0.1%，合计 15%）；没出新不会给重复藏品，改为空手带回通用残片 ×2 与定向学科专属残片 +1。连续 15 次没出新必出一件。</text>
        </view>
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
import { ref, computed, nextTick, onMounted, onUnmounted, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { useUserStore } from '../../stores/user'
import { THEME_CLASS } from '../../utils/shop'
import {
  CARD_PACK_GROUPS,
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
  companionTitleFor,
  DECAY_MAX_DAYS
} from '../../utils/companion'
import { WARDROBE_SLOTS, layerOwnedBy, itemById } from '../../utils/partnerItems'
import { itemAccessState } from '../../utils/wardrobeCategories'
import { moodCurveOf, personaOutingCoinPercent } from '../../utils/companionPersona'
import { COLLECT_SUBJECTS, COLLECT_TOTAL, PLACEHOLDER_ASSET } from '../../data/collectibles'
import { collectibleById, collectionProgress, normalizeTargetSubject, rarityLabel, weeklyProgress } from '../../utils/collectibles'
import { playCardReveal } from '../../utils/sfx'
import { lookHasLayers } from '../../utils/partnerCatalog'
import { countOwnedCards } from '../../utils/cardUnlock'
import XingyaThumb from '../../components/XingyaThumb.vue'
import Xingya3DAvatar from '../../components/Xingya3DAvatar.vue'
import CollectionObjectImage from '../collection/CollectionObjectImage.vue'
import { normalizeExpression } from '../../v3/look-adapter.js'
import SubjectSuitPanel from '../../components/SubjectSuitPanel.vue'
import PartnerWardrobe from '../../components/PartnerWardrobe.vue'
import PartnerFigure from '../../components/PartnerFigure.vue'
import CompanionStage from '../../components/CompanionStage.vue'
import { getImageUrl } from '../../utils/questionConfig'
import { companionStyle, FIGURE_STYLE_LAYERED } from '../../utils/companionStyle'
import { resolveFigureTheme } from '../../utils/companionThemeMap'
import { preloadXingya3D } from '../../v3/preload.js'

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
// 3D 形象只保留 calm / happy / surprise 三档嘴型；空字符串 = 跟随心情。
// 2.1.6：「思考」与「平静」是同一张脸，下架思考并隐藏入口；旧值统一回退平静。
const face3dPick = ref('')
const heroExpress = computed(() => normalizeExpression(face3dPick.value))
const face3dOptions = [
  { key: 'calm', label: '平静' },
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
  return { ...g, owned: item.owned, total: item.total, unlocked: item.owned >= 5 }
}))
// 伙伴角色已下架（学者 / 侦察）：入口与选择器同步移除，老档 wearingCharacter 字段保留读取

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
// C02：禁用态保留原因可读，可通过答题改善时给出「去答题」入口
const feedNeedsStudy = computed(() => feedsToday.value < FEED_MAX && userStore.coins < feedCost.value)
const outingNeedsStudy = computed(() => !canOuting.value && outingUsed.value < outingMax.value && userStore.lastStudyDate !== todayKey())
const goStudy = () => {
  uni.switchTab({ url: '/pages/index/index' })
}
const rulesOpen = ref(false)
const scrollToWardrobe = () => {
  if (typeof document === 'undefined') return
  const el = document.querySelector('.partner-wardrobe')
  if (!el) return
  const top = Math.max(0, el.getBoundingClientRect().top + (window.scrollY || document.documentElement.scrollTop || 0) - 8)
  if (typeof uni !== 'undefined' && uni.pageScrollTo) uni.pageScrollTo({ scrollTop: top, duration: 240 })
  else window.scrollTo({ top, behavior: 'smooth' })
}
// 2.1.6：浮动小预览避让底部 dock。dock 吸底时用 88px 基础位；滚到衣橱末尾 dock
// 回到文档底部时，按 dock 实时位置抬高小预览，保证始终可见且不压住「清空 / 购买并穿戴」。
const floatLift = ref(0)
let floatRaf = 0
let floatObserver = null
const updateFloatLayout = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const dock = document.querySelector('.pw-dock')
  if (!dock) { floatLift.value = 0; return }
  const rect = dock.getBoundingClientRect()
  const vh = window.innerHeight || document.documentElement.clientHeight || 0
  if (!vh || rect.bottom <= 0 || rect.top >= vh) { floatLift.value = 0; return }
  const needed = Math.max(88, Math.ceil(vh - rect.top + 12))
  if (needed !== floatLift.value) floatLift.value = needed
}
const scheduleFloatLayout = () => {
  if (typeof window === 'undefined') return
  if (floatRaf) return
  const raf = window.requestAnimationFrame || ((fn) => setTimeout(fn, 16))
  floatRaf = raf(() => { floatRaf = 0; updateFloatLayout() })
}
const openShopEntry = () => {
  try { uni.setStorageSync('ste.pending-open-shop', '1') } catch (error) { /* 忽略存储异常 */ }
  uni.switchTab({ url: '/pages/profile/profile' })
}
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
const heroHomeRef = ref(null)
const heroMoverRef = ref(null)
const previewStageRef = ref(null)
const domOf = (refVal) => (refVal && (refVal.$el || refVal)) || null
const restoreHeroStage = () => {
  const mover = domOf(heroMoverRef.value)
  const home = domOf(heroHomeRef.value)
  if (mover && home && mover.parentNode !== home) home.appendChild(mover)
}
const readScrollY = () => (typeof window !== 'undefined' ? (window.scrollY || document.documentElement.scrollTop || 0) : 0)
const keepScrollY = (y) => {
  if (typeof window === 'undefined') return
  const restore = () => {
    if (Math.abs((window.scrollY || 0) - y) > 1) window.scrollTo(0, y)
  }
  if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(restore)
  else restore()
}
const openPreview = async () => {
  // 2.1.7：在当前滚动位置打开试穿放大弹层；只切弹层与复用 3D 舞台，不碰筛选/试穿状态
  const keepY = readScrollY()
  previewOpen.value = true
  await nextTick()
  if (useLayered.value) {
    const mover = domOf(heroMoverRef.value)
    const stage = domOf(previewStageRef.value)
    if (mover && stage) stage.appendChild(mover)
  }
  keepScrollY(keepY)
}
const closePreview = () => {
  const keepY = readScrollY()
  restoreHeroStage()
  previewOpen.value = false
  keepScrollY(keepY)
}
const tryOnMap = ref({}) // slot -> { slot, item }
const tryOnItems = computed(() => Object.values(tryOnMap.value))
const tryOnCount = computed(() => tryOnItems.value.length)
watch(tryOnCount, () => { nextTick(scheduleFloatLayout) }, { flush: 'post' })
// 试穿结算口径（beta.13）：只有未拥有的金币件计入可购件数与金额；
// 成就/审核/待定/套装件只算预览，不参与批量购买事务。
const tryOnBuyableEntries = computed(() => tryOnItems.value.filter((entry) => (
  itemAccessState(entry.item) === 'coins'
  && !layerOwnedBy(entry.item.id, userStore.companionOutfits.owned, store.achievements)
)))
const tryOnBuyableCount = computed(() => tryOnBuyableEntries.value.length)
const tryOnTotal = computed(() => tryOnBuyableEntries.value.reduce((sum, entry) => sum + (Number(entry.item.price) || 0), 0))
const isTrying = (slot, id) => Boolean(tryOnMap.value[slot]) && tryOnMap.value[slot].item.id === id
// 试穿与已穿件叠成完整形象；互斥规则与正式穿戴同一份实现，逐件按加入顺序解析
const tryOnEntries = computed(() => tryOnItems.value.map((entry) => ({ slot: entry.slot, id: entry.item.id })))
const composedTryOn = computed(() => composeTryOnLayers(lookLayers.value, tryOnEntries.value))
const previewLayers = computed(() => composedTryOn.value.layers)
// 整套立绘主题：槽位→主题映射由内容包配置驱动（utils/companionThemeMap + companion-theme-map.json），
// 同一件物品只归属一个主题；同时命中按 themePriority 取第一个，未命中回落校服
const figureTheme = computed(() => resolveFigureTheme(previewLayers.value))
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
    if (item.contentHold) {
      uni.showToast({ title: '试穿预览 · 内容审核中，审核通过并达成成就后发放', icon: 'none' })
    } else if (item.achievement) {
      uni.showToast({ title: `试穿预览 · 达成成就后解锁：${item.condition}`, icon: 'none' })
    } else if (item.achievementPending) {
      uni.showToast({ title: `试穿预览 · 成就待产品定义，暂不可获得：${item.condition}`, icon: 'none' })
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
// 衣橱正式穿戴：只换指定槽位并清掉该槽试穿；互斥冲突已在组件确认层确认
const onWardrobeWear = (slot, item) => {
  if (!item) return
  const res = userStore.wearPartnerLayer(slot, item.id, layerOwned(item.id))
  removeTryOn(slot)
  layerResultToast(res, `已换上${item.name}`)
}
// 取下当前件：只清该槽，拥有权保留；不自动恢复之前被互斥摘下的件
const onWardrobeRemove = (slot, item) => {
  const res = userStore.removePartnerLayer(slot)
  if (!res || !res.ok) return
  removeTryOn(slot)
  uni.showToast({ title: `已取下${(item && item.name) || '当前件'}；拥有权已保留`, icon: 'none' })
}
// 全部购买：只提交未拥有的金币件，一次事务扣总价；成功后只移除已购件的试穿态，
// 成就/审核/待定等仅预览件保留（仍不写存档、不计入金额）。
const buyAllTryOn = () => {
  const entries = tryOnBuyableEntries.value.map((entry) => ({ slot: entry.slot, id: entry.item.id }))
  if (!entries.length) return
  const total = tryOnTotal.value
  if (userStore.coins < total) {
    poorToast(total)
    return
  }
  const res = userStore.buyPartnerLayers(entries)
  if (!res.ok) {
    if (res.reason === 'poor') poorToast(res.cost || total)
    else if (res.reason === 'locked') uni.showToast({ title: '含内容审核中或已锁定的件，无法购买', icon: 'none' })
    else uni.showToast({ title: '购买未完成，金币未变', icon: 'none' })
    return
  }
  const boughtIds = new Set(entries.map((entry) => entry.id))
  const next = { ...tryOnMap.value }
  Object.keys(next).forEach((slotKey) => {
    const entry = next[slotKey]
    if (entry && entry.item && boughtIds.has(entry.item.id)) delete next[slotKey]
  })
  tryOnMap.value = next
  const lockedLeft = Object.keys(next).length
  const keptText = lockedLeft ? `；另有 ${lockedLeft} 件仅预览保留` : ''
  const removed = res.removed || []
  const title = removed.length
    ? `已购入 ${res.count} 件 · ${res.cost} 金币，已自动摘下${removed.map((r) => r.name).join('、')}${keptText}`
    : `已购入 ${res.count} 件 · ${res.cost} 金币${keptText}`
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
  // 进页先预热 3D 资源（可能已在 App 启动时预热过，幂等），避免首帧回退
  preloadXingya3D({ delay: 0 })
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

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('scroll', scheduleFloatLayout, { passive: true })
    window.addEventListener('resize', scheduleFloatLayout)
  }
  if (typeof ResizeObserver !== 'undefined' && typeof document !== 'undefined') {
    const ward = document.querySelector('.partner-wardrobe')
    if (ward) {
      floatObserver = new ResizeObserver(scheduleFloatLayout)
      floatObserver.observe(ward)
    }
  }
  nextTick(scheduleFloatLayout)
})

onUnmounted(() => {
  if (outingTimer) clearTimeout(outingTimer)
  if (typeof window !== 'undefined') {
    window.removeEventListener('scroll', scheduleFloatLayout)
    window.removeEventListener('resize', scheduleFloatLayout)
  }
  if (floatObserver) { floatObserver.disconnect(); floatObserver = null }
  uni.$off('ste:day-change', onDayChange)
  restoreHeroStage()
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
  background: $c-surface; border-radius: $r-lg;
  padding: 14px 16px; margin-bottom: 12px;
  box-shadow: $shadow-token;
}
.companion-head-avatar {
  width: 44px; height: 44px; border-radius: $r-card;
  margin-right: 12px; background: $c-brand-soft;
  display: flex; align-items: center; justify-content: center;
  overflow: hidden;
}
.companion-head-avatar-img { width: 100%; height: 100%; }
.companion-head-info { flex: 1; min-width: 0; }
.companion-name { font-size: 17px; line-height: 24px; font-weight: bold; color: $c-gray-900; display: block; }
.companion-sub { font-size: 13px; line-height: 18px; color: #596173; display: block; margin-top: 2px; }
.companion-sub2 { font-size: 13px; line-height: 18px; color: $c-warning-text; display: block; margin-top: 2px; }
.companion-notice {
  display: flex; align-items: flex-start; justify-content: space-between;
  background: $c-brand-soft; border-radius: $r-card; padding: $spr-16 $spr-24;
  margin-bottom: 12px;
}
.companion-notice-text { flex: 1; font-size: 24rpx; color: $c-brand-ink; line-height: 1.5; }
.companion-notice-close {
  display: flex; align-items: center; justify-content: center;
  width: 44px; height: 44px;
  font-size: 24rpx; color: $c-gray-400;
}
/* C01：默认首屏 3D 舞台压缩到 300×300（原 360×360），给状态卡与三入口让出首屏 */
.companion-hero-wrap {
  position: relative; width: 100%; max-width: 300px; height: 300px;
  margin: 0 auto 12px; padding-top: 0;
  border-radius: $r-lg; overflow: hidden;
  background: radial-gradient(130% 95% at 50% 12%, var(--c-paper-0) 0%, var(--c-paper-2) 55%, var(--c-paper-3) 100%);
  box-shadow: inset 0 0 0 2rpx rgba(35, 34, 31, 0.08);
}
/* C01：舞台下方固定三入口 */
.companion-quick {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px; margin-bottom: 12px;
}
.companion-quick-item {
  min-height: 52px; padding: 0 8px; border-radius: $r-card;
  display: flex; align-items: center; justify-content: center; gap: 6px;
  background: $c-surface; border: $border-token;
  color: $c-gray-900; box-shadow: $shadow-token;
}
.companion-quick-item.is-primary { background: $c-brand-soft; border-color: rgba(90, 103, 216, .18); color: $c-brand-ink; }
.companion-quick-ico { width: 24px; height: 24px; flex: none; }
.companion-quick-text { font-size: 15px; font-weight: bold; line-height: 1; }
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
  position: absolute; left: 8px; bottom: 8px; max-width: 54%;
  background: rgba(0, 0, 0, 0.55); color: $c-white;
  font-size: 11px; line-height: 16px; padding: 3px 8px; border-radius: $rr-pill;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.companion-hero-tag {
  position: absolute; right: 8px; bottom: 8px; max-width: 44%;
  background: rgba(0, 0, 0, 0.55); color: $c-white;
  font-size: 11px; line-height: 16px; padding: 3px 8px; border-radius: $rr-pill;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.companion-faces {
  display: flex; justify-content: center; gap: 6px;
  width: fit-content; margin: 0 auto 10px; padding: 3px;
  border-radius: $rr-pill; background: var(--c-paper-2);
  box-shadow: inset 0 0 0 2rpx rgba(35, 34, 31, 0.06);
}
.companion-face-chip {
  font-size: 13px; color: var(--c-ink-3);
  padding: 5px 14px; border-radius: $rr-pill;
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
/* C01：等级+心情合并为一张双行进度卡 */
.companion-vital {
  background: $c-surface; border-radius: $r-lg; padding: 12px 14px;
  margin-bottom: 12px; box-shadow: $shadow-token;
}
.companion-vital-head {
  display: flex; align-items: baseline; justify-content: space-between; gap: 8px;
  margin-bottom: 8px;
}
.companion-vital-lv { font-size: 15px; line-height: 21px; font-weight: bold; color: $c-gray-900; }
.companion-vital-exp { font-size: 12px; line-height: 16px; color: #596173; text-align: right; }
.companion-vital-row { display: flex; align-items: center; gap: 8px; }
.companion-vital-row + .companion-vital-row { margin-top: 8px; }
.companion-vital-label { font-size: 12px; line-height: 16px; color: #596173; width: 28px; flex: none; }
.companion-vital-bar { flex: 1; height: 6px; background: $c-gray-100; border-radius: $rr-pill; overflow: hidden; }
.companion-vital-fill { height: 100%; border-radius: $rr-pill; transition: width $motion-base; }
.companion-vital-fill.exp { background: $c-brand; }
.companion-vital-fill.mood { background: #e9705f; }
.companion-vital-val { font-size: 12px; line-height: 16px; color: #596173; width: 48px; text-align: right; font-variant-numeric: tabular-nums; flex: none; }
.companion-warning {
  background: $c-warning-bg; border-radius: $r-card; padding: $spr-16 $spr-24;
  margin-bottom: 12px;
}
.companion-warning text { font-size: 13px; color: $c-warning-text; line-height: 1.5; }
/* C02：喂食/出游 84px 主次按钮；禁用态不整卡降透明度，保留可读原因与「去答题」 */
.companion-actions-wrap {
  position: relative; overflow: hidden; border-radius: $r-lg;
  background: $c-gray-50;
}
.companion-actions-bg {
  position: absolute; top: 0; left: 0; right: 0; bottom: 0;
  width: 100%; height: 100%; opacity: 0.16;
}
.companion-actions { position: relative; display: flex; gap: 12px; padding: 8px; }
.companion-action {
  flex: 1; min-width: 0; min-height: 80px; box-sizing: border-box;
  background: $c-brand-soft; border: 1px solid rgba(90, 103, 216, 0.14); border-radius: $r-card;
  padding: 8px 6px; display: flex; flex-direction: column; align-items: center; justify-content: center;
}
.companion-action-head { display: flex; align-items: baseline; justify-content: center; gap: 4px; max-width: 100%; }
.companion-action.is-disabled {
  background: #F2F4F8; border-color: #E2E6EF;
}
.companion-action-icon { width: 24px; height: 24px; margin-bottom: 4px; }
.companion-action.is-disabled .companion-action-icon { opacity: 0.5; filter: grayscale(0.35); }
.companion-action-title { font-size: 15px; line-height: 21px; font-weight: bold; color: $c-brand-ink; }
.companion-action.is-disabled .companion-action-title { color: #596173; }
.companion-action-sub { font-size: 13px; line-height: 18px; color: #596173; margin-top: 2px; text-align: center; }
/* 报告中 #6B7280 在 #F2F4F8 上实测对比 4.39:1，微调为 #686F7C 达到 4.59:1（验收 ≥4.5） */
.companion-action.is-disabled .companion-action-sub { color: #686F7C; }
.companion-action-link { font-size: 12px; line-height: 16px; font-weight: bold; color: $c-brand-ink; white-space: nowrap; }
.companion-rule-entry {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  min-height: 44px; margin-top: 10px; padding: 0 8px 0 12px;
  background: $c-surface; border: $border-token; border-radius: $r-card;
}
.companion-rule-entry-text { font-size: 13px; line-height: 18px; color: #596173; }
.companion-rule-q {
  width: 28px; height: 28px; flex: none; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  border: 1.5px solid $c-brand; color: $c-brand-ink; font-size: 14px; font-weight: bold;
}
.companion-help-btn {
  width: 36px; height: 36px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  border: 1px solid $c-line; color: $c-brand-ink; font-size: 15px; font-weight: bold;
  background: $c-surface;
}
.companion-section-right { display: flex; align-items: center; gap: 6px; }
.companion-target { display: flex; align-items: center; gap: 12rpx; margin-top: $spr-16; padding: $spr-16; background: $c-gray-50; border-radius: $spr-16; }
.companion-target { border-radius: $r-card; }
.companion-target-label { font-size: 13px; line-height: 18px; color: #596173; }
.companion-target-picker { flex: 1; }
.companion-target-value { font-size: 15px; line-height: 21px; color: $c-gray-900; font-weight: bold; }
.companion-target-pity { font-size: 13px; line-height: 18px; color: $c-warning-text; }
.companion-section { margin-top: 24px; }
.companion-section-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.companion-section-label { display: flex; align-items: center; gap: $spr-8; min-width: 0; }
.companion-section-icon { width: 20px; height: 20px; flex: none; }
.companion-section-title { font-size: 17px; line-height: 24px; font-weight: bold; color: $c-gray-900; }
.companion-section-sub { font-size: 13px; line-height: 18px; color: #596173; }
.companion-groups { display: flex; flex-direction: column; gap: 8px; }
.companion-group { display: flex; align-items: center; gap: 10px; }
.companion-group-name { font-size: 13px; line-height: 18px; color: #596173; width: 64px; flex: none; }
.companion-group-bar { flex: 1; height: 6px; background: $c-gray-100; border-radius: $rr-pill; overflow: hidden; }
.companion-group-fill { height: 100%; background: $c-brand; border-radius: $rr-pill; }
.companion-group-count { font-size: 13px; line-height: 18px; color: #596173; width: 28px; text-align: right; flex: none; }
.companion-group-state { font-size: 13px; line-height: 18px; color: #596173; width: 84px; text-align: right; flex: none; }
/* 自由搭配：横向 chips + 44×64 小预览 */
.partner-mini { display: flex; align-items: center; gap: 8rpx; }
.partner-ai-head { display: block; border-radius: 50%; background: $c-surface; }
/* 吸顶预览：固定 64px 高，纯 sticky，不读滚动位置、不触发布局重排；
   beta.13 衣橱操作栏收进 PartnerWardrobe 底部 dock，不再额外留固定浮条高度 */
/* 2.1.6：衣橱不再抬升为独立层（原 z17 会把 z16 的浮动小预览盖住，滚动选款时小预览消失）。
   浮动小预览 z24 高于网格与吸顶预览、低于底部 dock（z25）与弹层（z1200+）；同时始终停在
   dock 上方，滚动到列表底部也不压住「清空 / 购买并穿戴」按钮。 */
.partner-wardrobe { position: relative; padding-bottom: 0; }
.partner-sticky {
  position: sticky; top: var(--window-top, 0px); z-index: 14;
  height: 64px; box-sizing: border-box;
  display: flex; align-items: center; justify-content: space-between;
  padding: 4px 6px 4px 8px; margin-bottom: 8px;
  background: $c-surface; border-radius: $r-card;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}
.partner-sticky-main { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; height: 100%; }
.partner-sticky-info { display: flex; flex-direction: column; min-width: 0; }
.partner-sticky-title { font-size: 15px; line-height: 20px; font-weight: bold; color: $c-gray-900; }
.partner-sticky-sub {
  font-size: 12px; line-height: 16px; color: #596173;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.partner-sticky-btn {
  flex: none; min-width: 44px; min-height: 44px;
  display: flex; align-items: center; justify-content: center;
  padding: 0 12px; box-sizing: border-box;
  font-size: 13px; color: $c-white; background: $c-brand; border-radius: $rr-pill;
}
/* 2.1.6：右下角浮动小预览（全身快照，随试穿实时更新）
   底部留出 64px dock + 安全区 + 24px 间距，不遮挡底部「清空 / 购买并穿戴」操作区 */
.partner-float {
  position: fixed; right: 12px; bottom: calc(88px + env(safe-area-inset-bottom));
  z-index: 24; width: 64px; height: 80px; padding: 3px 4px; box-sizing: border-box;
  display: flex; align-items: center; justify-content: center;
  background: $c-surface; border-radius: 16px;
  border: 2rpx solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.18);
}
.partner-float::after {
  content: ''; position: absolute; left: 50%; bottom: 3px; width: 14px; height: 3px;
  margin-left: -7px; border-radius: 2px; background: rgba(89, 97, 115, 0.35);
}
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
  background: $c-surface; border-radius: $r-sheet;
}
.partner-preview-close {
  position: absolute; top: 2px; right: 2px;
  width: 44px; height: 44px;
  display: flex; align-items: center; justify-content: center;
  font-size: 20px; color: $c-gray-500;
}
.partner-preview-title { font-size: 17px; font-weight: bold; color: $c-gray-900; }
.partner-preview-stage { height: 360px; display: flex; align-items: center; justify-content: center; }
.partner-preview-meta { font-size: 13px; line-height: 19px; color: #596173; margin-top: 8px; text-align: center; }
.partner-preview-tip { font-size: 12px; color: #6B7280; margin-top: 6px; }
.partner-preview-model { font-size: 12px; color: #6B7280; margin-top: 6px; text-align: center; }
.partner-mini-label { font-size: 12px; color: #6B7280; }
.companion-passive { display: block; font-size: 15px; line-height: 1.6; color: #596173; }
.companion-passive + .companion-passive { margin-top: 4px; }
.companion-last { margin-top: $spr-32; background: $c-gray-50; border-radius: $r-lg; padding: $spr-24; }
.companion-last-title { font-size: 13px; color: #596173; display: block; margin-bottom: 4rpx; }
.companion-last-text { font-size: 15px; color: $c-gray-900; }
/* C01：规则「?」弹层 */
.companion-rules-mask {
  position: fixed; left: 0; top: 0; right: 0; bottom: 0; z-index: 1300;
  background: rgba(15, 20, 35, .48); display: flex; align-items: center; justify-content: center;
  padding: 20px; box-sizing: border-box;
}
.companion-rules-panel {
  width: 100%; max-width: 380px; max-height: 80vh; overflow-y: auto;
  background: $c-surface; border-radius: $r-sheet; padding: 16px 18px calc(18px + env(safe-area-inset-bottom));
  box-sizing: border-box; box-shadow: 0 24px 70px rgba(15, 20, 35, .28);
}
.companion-rules-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.companion-rules-title { font-size: 17px; font-weight: bold; color: $c-gray-900; }
.companion-rules-close {
  width: 44px; height: 44px; margin-right: -10px;
  display: flex; align-items: center; justify-content: center;
  font-size: 18px; color: #596173;
}
.companion-rules-body { display: flex; flex-direction: column; gap: 6px; }
.companion-rules-h { font-size: 15px; font-weight: bold; color: $c-gray-900; margin-top: 8px; }
.companion-rules-p { font-size: 15px; line-height: 1.65; color: #596173; }

/* 旅途收藏入口：最近 3 件 48px 图标 */
.collection-entry { display: flex; align-items: center; margin-top: $spr-16; }
.collection-entry-item { width: 33.33%; display: flex; flex-direction: column; align-items: center; }
.collection-entry-img { width: 96rpx; height: 96rpx; }
.collection-entry-name {
  margin-top: 4rpx; max-width: 100%;
  font-size: 13px; color: #596173;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.collection-entry-empty { font-size: 13px; color: #596173; line-height: 1.6; }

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
