<template>
  <view
    class="card-face"
    :class="['tpl-' + detail.template, { 'cf-set': !!set }, frameClass, achFrameClass]"
    :style="set ? { '--set-accent': set.accent, '--set-ink': set.ink || set.accent } : null"
  >
    <!-- 套卡角标：只在卡面出现，列表课格不加 -->
    <text v-if="set" class="cf-set-badge">套</text>
    <!-- 卡头：课号标签位 + 收录状态 -->
    <view class="cf-top">
      <text class="cf-tag">{{ card.chapterTag }}</text>
      <text v-if="card.volumeName" class="cf-vol">{{ card.volumeName }}</text>
      <view class="cf-state">
        <text v-if="gold" class="cf-gold">挑战全对 · 金卡</text>
        <text v-else class="cf-stars">{{ starText }}</text>
        <text class="cf-collected">{{ gold ? '' : '已收录' }}</text>
      </view>
    </view>
    <text class="cf-name">{{ card.name }}</text>
    <text v-if="detail.era" class="cf-era">{{ detail.era }}</text>
    <text v-if="noteCount" class="cf-note-count">📝 本{{ unitWord }} {{ noteCount }} 条笔记</text>

    <!-- 默认层：核心考点 -->
    <view class="cf-block" data-block="p1" :class="{ 'cf-focus': focusBlock === 'p1' }">
      <view class="cf-lab">
        <text v-if="hasNote('p1')" class="cf-note-dot">●</text>核心考点
      </view>
      <text v-if="canNote" class="cf-note-btn" :class="{ on: hasNote('p1') }" @click.stop="askNote('p1')">记</text>
      <template v-if="core">
        <text class="cf-core">{{ core.title }}</text>
        <text v-if="core.detail" class="cf-core-detail">{{ core.detail }}</text>
      </template>
      <view v-else class="cf-empty">
        <text class="cf-empty-title">本{{ unitWord }}考点整理中</text>
        <text class="cf-empty-text">卡面文字由内容数据补齐，先看下面的易错点。</text>
      </view>
    </view>

    <!-- 默认层：关键结论 -->
    <view v-if="content.conclusion" class="cf-block" data-block="c1" :class="{ 'cf-focus': focusBlock === 'c1' }">
      <view class="cf-lab">
        <text v-if="hasNote('c1')" class="cf-note-dot">●</text>关键结论
      </view>
      <text v-if="canNote" class="cf-note-btn" :class="{ on: hasNote('c1') }" @click.stop="askNote('c1')">记</text>
      <view class="cf-concl"><text class="cf-concl-text">{{ content.conclusion }}</text></view>
    </view>

    <!-- 默认层：掌握标准（数据里有才出现，位于结论与易错点之间） -->
    <view v-if="detail.mastery.length" class="cf-block">
      <view class="cf-lab">掌握标准</view>
      <view class="cf-mastery">
        <view v-for="(line, index) in detail.mastery" :key="index" class="cf-mastery-item">
          <text class="cf-mastery-mark">✓</text>
          <text class="cf-mastery-text">{{ line }}</text>
        </view>
      </view>
    </view>

    <!-- 默认层：易错点 -->
    <view class="cf-block">
      <view class="cf-lab red">易错点</view>
      <view v-if="content.filePitfalls.length" class="cf-wrong">
        <view v-for="(item, index) in content.filePitfalls.slice(0, 3)" :key="index" class="cf-wi" :data-block="'e' + (index + 1)" :class="{ 'cf-focus': focusBlock === 'e' + (index + 1) }">
          <text class="cf-wi-label">
            <text v-if="hasNote('e' + (index + 1))" class="cf-note-dot">●</text>易错 {{ index + 1 }}
          </text>
          <text class="cf-wi-text">{{ item }}</text>
          <text v-if="canNote" class="cf-wi-note" :class="{ on: hasNote('e' + (index + 1)) }" @click.stop="askNote('e' + (index + 1))">记</text>
        </view>
      </view>
      <view v-else-if="content.pitfalls.length" class="cf-wrong">
        <view v-for="q in content.pitfalls.slice(0, 2)" :key="q.id" class="cf-wi">
          <text class="cf-wi-label">错题</text>
          <text class="cf-wi-text">{{ q.question }}<text v-if="q.answerText" class="cf-wi-ans"> → {{ q.answerText }}</text></text>
        </view>
      </view>
      <view v-else class="cf-empty cf-empty-slim">
        <text class="cf-empty-title">暂无错题</text>
      </view>
    </view>

    <!-- 前置知识：只出现在配置了跨章依赖的卡上，点击切到对应课卡 -->
    <view v-if="prereqs.length" class="cf-block">
      <view class="cf-lab">前置知识</view>
      <view class="cf-prereqs">
        <view
          v-for="item in prereqs"
          :key="item.id"
          class="cf-prereq"
          @click.stop="emit('open-card', item.id)"
        >
          <text class="cf-prereq-tag">{{ item.chapterTag }}</text>
          <text class="cf-prereq-name">{{ item.name }}</text>
          <text class="cf-prereq-arrow">›</text>
        </view>
      </view>
    </view>

    <!-- 其余字段收进展开区，展开入口由半屏底部固定显示 -->
    <view v-if="expanded" class="cf-more">
      <!-- 真实素材：非地理学科统一插图，图注与来源许可随图显示 -->
      <view v-if="detail.figure && detail.figure.src" class="cf-block">
        <view class="cf-lab">真实素材</view>
        <view class="cf-figure">
          <image class="cf-figure-img" :src="detail.figure.src" mode="aspectFit" @click.stop="previewFigure" />
          <text v-if="detail.figure.caption" class="cf-figure-cap">{{ detail.figure.caption }}</text>
          <text v-if="detail.figure.credit" class="cf-figure-credit">{{ detail.figure.credit }}</text>
        </view>
      </view>
      <!-- 历史 / 中国史：关键信息 → 演进线索 -->
      <template v-if="detail.template === 'history'">
        <view v-if="detail.facts.length" class="cf-block">
          <view class="cf-lab">关键信息</view>
          <view class="cf-facts">
            <view v-for="row in detail.facts" :key="row.label" class="cf-fact">
              <text class="cf-fact-label">{{ row.label }}</text>
              <text class="cf-fact-value">{{ row.value }}</text>
            </view>
          </view>
        </view>
        <view v-if="detail.rail.length" class="cf-block">
          <view class="cf-lab">演进线索</view>
          <view class="cf-rail">
            <view v-for="(node, index) in detail.rail" :key="index" class="cf-rail-item">
              <text class="cf-rail-dot"></text>
              <view class="cf-rail-body">
                <view class="cf-rail-line">
                  <text v-if="node.label" class="cf-rail-label">{{ node.label }}</text>
                  <text v-if="node.time" class="cf-rail-time">{{ node.time }}</text>
                </view>
                <text v-if="node.detail" class="cf-rail-detail">{{ node.detail }}</text>
              </view>
            </view>
          </view>
        </view>
      </template>

      <!-- 世界史：时间轴 → 关键信息 -->
      <template v-else-if="detail.template === 'world'">
        <view v-if="detail.rail.length" class="cf-block">
          <view class="cf-lab">时间轴</view>
          <view class="cf-rail">
            <view v-for="(node, index) in detail.rail" :key="index" class="cf-rail-item">
              <text class="cf-rail-dot"></text>
              <view class="cf-rail-body">
                <view class="cf-rail-line">
                  <text v-if="node.label" class="cf-rail-label">{{ node.label }}</text>
                  <text v-if="node.time" class="cf-rail-time">{{ node.time }}</text>
                </view>
                <text v-if="node.detail" class="cf-rail-detail">{{ node.detail }}</text>
              </view>
            </view>
          </view>
        </view>
        <view v-if="detail.facts.length" class="cf-block">
          <view class="cf-lab">关键信息</view>
          <view class="cf-facts">
            <view v-for="row in detail.facts" :key="row.label" class="cf-fact">
              <text class="cf-fact-label">{{ row.label }}</text>
              <text class="cf-fact-value">{{ row.value }}</text>
            </view>
          </view>
        </view>
      </template>

      <!-- 生物：结构对照 → 观察线索 -->
      <template v-else-if="detail.template === 'biology'">
        <view v-if="detail.pair.length" class="cf-block">
          <view class="cf-lab">结构对照</view>
          <view class="cf-pair">
            <view v-for="(item, index) in detail.pair" :key="index" class="cf-pair-item">
              <text v-if="item.title" class="cf-pair-title">{{ item.title }}</text>
              <text class="cf-pair-text">{{ item.text }}</text>
            </view>
          </view>
        </view>
        <view v-if="detail.steps.length" class="cf-block">
          <view class="cf-lab">观察线索</view>
          <view class="cf-steps">
            <view v-for="step in detail.steps" :key="step.no" class="cf-step">
              <text class="cf-step-no">{{ step.no }}</text>
              <text class="cf-step-text">{{ step.text }}</text>
            </view>
          </view>
        </view>
      </template>

      <!-- 化学：反应线索 → 安全 -->
      <template v-else-if="detail.template === 'chemistry'">
        <view v-if="detail.facts.length" class="cf-block">
          <view class="cf-lab">关键信息</view>
          <view class="cf-facts">
            <view v-for="row in detail.facts" :key="row.label" class="cf-fact">
              <text class="cf-fact-label">{{ row.label }}</text>
              <text class="cf-fact-value">{{ row.value }}</text>
            </view>
          </view>
        </view>
        <view v-if="detail.formulas.length" class="cf-block">
          <view class="cf-lab">反应线索</view>
          <view v-for="(line, index) in detail.formulas" :key="index" class="cf-formula">
            <text v-if="line.label" class="cf-formula-label">{{ line.label }}</text>
            <text class="cf-formula-text">{{ line.text }}</text>
          </view>
        </view>
        <view v-if="detail.safety" class="cf-safe">
          <text class="cf-safe-label">安全</text>
          <text class="cf-safe-text">{{ detail.safety }}</text>
        </view>
      </template>

      <!-- 地理：地图示例 → 读图步骤 -->
      <template v-else-if="detail.template === 'geography'">
        <view v-if="detail.map" class="cf-block">
          <view class="cf-lab">地图示例</view>
          <view class="cf-map">
            <image v-if="detail.map.src" class="cf-map-img" :src="detail.map.src" mode="aspectFill" />
            <text v-if="detail.map.label" class="cf-map-label">{{ detail.map.label }}</text>
          </view>
          <text v-if="detail.map.credit" class="cf-figure-credit">{{ detail.map.credit }}</text>
        </view>
        <view v-if="detail.steps.length" class="cf-block">
          <view class="cf-lab">{{ detail.steps.length >= 3 ? '读图三步' : '读图线索' }}</view>
          <view class="cf-steps">
            <view v-for="step in detail.steps" :key="step.no" class="cf-step">
              <text class="cf-step-no">{{ step.no }}</text>
              <text class="cf-step-text">{{ step.text }}</text>
            </view>
          </view>
        </view>
      </template>

      <!-- 道法：观点链 → 情境辨析 -->
      <template v-else-if="detail.template === 'politics'">
        <view v-if="detail.chips.length" class="cf-block">
          <view class="cf-lab">观点链</view>
          <view class="cf-chips">
            <text v-for="(chip, index) in detail.chips" :key="index" class="cf-chip">{{ chip }}</text>
          </view>
        </view>
        <view v-if="detail.judge.length" class="cf-block">
          <view class="cf-lab">情境辨析</view>
          <view class="cf-judge">
            <view v-for="(item, index) in detail.judge" :key="index" class="cf-judge-item" :class="{ bad: !item.ok }">
              <text class="cf-judge-mark">{{ item.ok ? '对' : '错' }}</text>
              <text class="cf-judge-text">{{ item.text }}</text>
            </view>
          </view>
        </view>
        <view v-else-if="detail.steps.length" class="cf-block">
          <view class="cf-lab">过程线索</view>
          <view class="cf-steps">
            <view v-for="step in detail.steps" :key="step.no" class="cf-step">
              <text class="cf-step-no">{{ step.no }}</text>
              <text class="cf-step-text">{{ step.text }}</text>
            </view>
          </view>
        </view>
      </template>

      <!-- 通用兜底：没有学科模板时也把已有字段展示出来 -->
      <template v-else>
        <view v-if="detail.facts.length" class="cf-block">
          <view class="cf-lab">关键信息</view>
          <view class="cf-facts">
            <view v-for="row in detail.facts" :key="row.label" class="cf-fact">
              <text class="cf-fact-label">{{ row.label }}</text>
              <text class="cf-fact-value">{{ row.value }}</text>
            </view>
          </view>
        </view>
        <view v-if="detail.steps.length" class="cf-block">
          <view class="cf-lab">过程线索</view>
          <view class="cf-steps">
            <view v-for="step in detail.steps" :key="step.no" class="cf-step">
              <text class="cf-step-no">{{ step.no }}</text>
              <text class="cf-step-text">{{ step.text }}</text>
            </view>
          </view>
        </view>
      </template>

      <!-- 其余考点：第一条已在默认层，剩余条目在这里展开 -->
      <view v-if="morePoints.length" class="cf-block">
        <view class="cf-lab">其余考点</view>
        <view class="cf-points">
          <view v-for="(point, index) in morePoints" :key="index" class="cf-point" :data-block="'p' + (index + 2)" :class="{ 'cf-focus': focusBlock === 'p' + (index + 2) }">
            <text class="cf-point-idx" :class="{ on: hasNote('p' + (index + 2)) }">{{ index + 2 }}</text>
            <view class="cf-point-body">
              <text class="cf-point-title">{{ point.title }}</text>
              <text v-if="point.detail" class="cf-point-detail">{{ point.detail }}</text>
            </view>
            <text v-if="canNote" class="cf-point-note" :class="{ on: hasNote('p' + (index + 2)) }" @click.stop="askNote('p' + (index + 2))">记</text>
          </view>
        </view>
      </view>

      <!-- 背景 / 原因 / 目的 / 结果 / 影响 -->
      <view v-if="detail.extra.length" class="cf-block">
        <view class="cf-lab">背景与影响</view>
        <view class="cf-extra">
          <view v-for="row in detail.extra" :key="row.label" class="cf-extra-row">
            <text class="cf-extra-label">{{ row.label }}</text>
            <text class="cf-extra-value">{{ row.value }}</text>
          </view>
        </view>
      </view>

      <!-- 错题明细 -->
      <view v-if="content.pitfalls.length" class="cf-block">
        <view class="cf-lab red">本{{ unitWord }}错题</view>
        <view class="cf-wrong">
          <view
            v-for="q in content.pitfalls"
            :key="q.id"
            :id="'pit-' + q.id"
            class="cf-pitfall"
            :class="{ hot: q.id === highlightId }"
          >
            <text class="cf-pitfall-q">{{ q.question }}</text>
            <text v-if="q.answerText" class="cf-pitfall-a">正确：{{ q.answerText }}</text>
            <text v-if="q.explanation" class="cf-pitfall-e">{{ q.explanation }}</text>
          </view>
        </view>
      </view>

      <!-- 关键词与相关 -->
      <view v-if="keywordTags.length || relatedNames.length" class="cf-block">
        <view class="cf-lab">关键词与相关</view>
        <view class="cf-chips">
          <text v-for="(tag, index) in keywordTags" :key="'t' + index" class="cf-chip">{{ tag }}</text>
          <text v-for="(item, index) in relatedNames" :key="'r' + index" class="cf-chip cf-chip-related">{{ item }}</text>
        </view>
      </view>

      <!-- 练习状态 -->
      <view class="cf-block">
        <view class="cf-lab">练习状态</view>
        <view class="cf-stats">
          <view class="cf-stat">
            <text class="cf-stat-num">{{ mastery ? mastery.text : '未复习' }}</text>
            <text class="cf-stat-label">掌握状态</text>
          </view>
          <view class="cf-stat">
            <text class="cf-stat-num">{{ content.wrongCount }}</text>
            <text class="cf-stat-label">待巩固题</text>
          </view>
          <view class="cf-stat">
            <text class="cf-stat-num">{{ gold ? '★★★' : starText }}</text>
            <text class="cf-stat-label">挑战关</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { getCardDetail, cardContentVersion } from '@/utils/cardContent'
import { getCardPool } from '@/utils/companion'
import { countCardNotes } from '@/utils/cardNotes'
import { useUserStore } from '@/stores/user'
import { useGameStore } from '@/stores'
import { CARD_FRAME_CLASS } from '@/utils/shop'
import { bestFrameClass } from '@/utils/cardFrames'

// 卡面典藏外框：只在该学科边框已购买时加 class，未购与老存档表现不变
const CARD_FRAME_BY_SUBJECT = {
  history: 'frame-history',
  biology: 'frame-biology',
  geography: 'frame-geography',
  morality: 'frame-morality',
  chemistry: 'frame-chemistry'
}

let cardNameMap = null
function resolveRelated(list) {
  if (!list.length) return []
  if (!cardNameMap) {
    cardNameMap = {}
    getCardPool().forEach((card) => {
      cardNameMap[card.id] = card.name
    })
  }
  return list.map((item) => cardNameMap[item] || item)
}

const props = defineProps({
  card: { type: Object, required: true },
  content: { type: Object, default: () => ({ points: [], conclusion: '', filePitfalls: [], pitfalls: [], wrongCount: 0 }) },
  gold: { type: Boolean, default: false },
  set: { type: Object, default: null },
  stars: { type: Number, default: 0 },
  mastery: { type: Object, default: null },
  highlightId: { type: String, default: '' },
  expanded: { type: Boolean, default: false },
  // 本卡笔记：{ [blockId]: { text, at } }；canNote=false 时不出现「记」
  notes: { type: Object, default: () => ({}) },
  canNote: { type: Boolean, default: false },
  focusBlock: { type: String, default: '' },
  // 前置知识卡：[{ id, chapterTag, name }]，空数组时整块不出现
  prereqs: { type: Array, default: () => [] }
})

const emit = defineEmits(['note', 'open-card'])

const noteCount = computed(() => countCardNotes(props.notes))
// 生物/化学的课次单位是「节」，卡面文字跟随学科，避免与页面的「节」混用
const unitWord = computed(() => {
  const subject = props.card && props.card.subject
  return subject === 'biology' || subject === 'chemistry' ? '节' : '课'
})
function hasNote(blockId) {
  const note = props.notes && props.notes[blockId]
  return !!(note && note.text)
}
function askNote(blockId) {
  emit('note', blockId)
}
function previewFigure() {
  const src = detail.value.figure && detail.value.figure.src
  if (!src) return
  uni.previewImage({ urls: [src], current: src })
}

const detail = computed(() => {
  // 依赖分片加载版本：异步内容到位后卡面自动补齐
  cardContentVersion.value
  return getCardDetail(props.card)
})
const core = computed(() => (props.content.points && props.content.points.length ? props.content.points[0] : null))
const morePoints = computed(() => (props.content.points || []).slice(1))
const relatedNames = computed(() => resolveRelated(detail.value.related))
const keywordTags = computed(() => (detail.value.template === 'politics' ? [] : detail.value.tags))
const starText = computed(() => {
  const stars = Math.max(0, Math.min(3, Number(props.stars) || 0))
  return '★'.repeat(stars) + '☆'.repeat(3 - stars)
})
const userStore = useUserStore()
const gameStore = useGameStore()
const frameClass = computed(() => {
  const itemId = CARD_FRAME_BY_SUBJECT[props.card && props.card.subject]
  if (!itemId || !userStore.hasShopItem(itemId)) return ''
  return CARD_FRAME_CLASS[itemId] || ''
})
// 成就边框是独立内圈，与学科外框并存；同时解锁多条取优先级最高的一条
const achFrameClass = computed(() => bestFrameClass(gameStore.achievements))
</script>

<style scoped>
.card-face {
  --accent: #5a67d8;
  --accent-soft: #eef0ff;
  --accent-ink: #39406b;
  position: relative;
  background: var(--c-surface);
  border-radius: 24rpx;
  padding: 24rpx;
  box-sizing: border-box;
  color: var(--c-ink);
}
/* 卡套：外框 + 角标；金卡背是底、卡套是框，可共存 */
.cf-set {
  box-shadow: 0 0 0 3rpx var(--set-accent);
}
.cf-set-badge {
  position: absolute;
  top: 0;
  right: 0;
  min-width: 40rpx;
  padding: 4rpx 12rpx;
  border-radius: 0 24rpx 0 12rpx;
  background: var(--set-ink, var(--set-accent));
  color: #fff;
  font-size: 24rpx;
  line-height: 1.3;
  text-align: center;
}
.cf-set .cf-state {
  margin-right: 40rpx;
}
.tpl-world {
  --accent: #b4762a;
  --accent-soft: #fbf2e3;
  --accent-ink: #6b4a1e;
}
.tpl-biology {
  --accent: #2e9e6b;
  --accent-soft: #e9f6ef;
  --accent-ink: #2b5c46;
}
.tpl-chemistry {
  --accent: #7a5af8;
  --accent-soft: #f1edff;
  --accent-ink: #413579;
}
.tpl-geography {
  --accent: #0e8f9e;
  --accent-soft: #e6f5f7;
  --accent-ink: #255e66;
}
.tpl-politics {
  --accent: #c2413f;
  --accent-soft: #fbedec;
  --accent-ink: #77302f;
}

.cf-top {
  display: flex;
  align-items: center;
}
.cf-tag {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--accent-ink);
  background: var(--accent-soft);
  border-radius: 10rpx;
  padding: 2rpx 12rpx;
  letter-spacing: 0.02em;
}
.cf-vol {
  margin-left: 8rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.cf-state {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.cf-stars {
  color: var(--c-gold);
  letter-spacing: 2rpx;
}
.cf-gold {
  color: var(--c-gold-ink);
  font-weight: 600;
}
.cf-collected {
  color: var(--c-ink-3);
}

.cf-name {
  display: block;
  margin-top: 12rpx;
  font-size: 32rpx;
  line-height: 1.25;
  font-weight: 700;
  color: var(--c-ink);
  letter-spacing: -0.01em;
}
.cf-era {
  display: block;
  margin-top: 4rpx;
  font-size: 24rpx;
  line-height: 1.45;
  color: var(--c-ink-3);
}
.cf-note-count {
  display: block;
  margin-top: 4rpx;
  font-size: 24rpx;
  color: var(--c-gold-ink);
}

/* 卡面笔记：块右侧「记」与已有笔记标记，不改变块高 */
.cf-note-btn {
  position: absolute;
  right: 0;
  top: -6rpx;
  font-size: 24rpx;
  line-height: 1.5;
  /* 浅色 gold-ink 在 gold-soft 上只有 4.4；paper-ink 深色仍是同色值，深色档不变 */
  color: var(--c-paper-ink);
  background: var(--c-gold-soft);
  border-radius: 8rpx;
  padding: 0 10rpx;
}
.cf-note-btn.on {
  color: #ffffff;
  background: var(--c-gold);
}
/* 视觉标签不变，透明热区外扩到 44×44 */
.cf-note-btn::after {
  content: '';
  position: absolute;
  left: -12px;
  right: -12px;
  top: -15px;
  bottom: -15px;
}
.cf-note-dot {
  color: #e0a83a;
  font-size: 24rpx;
}
.cf-wi-note,
.cf-point-note {
  position: relative;
  align-self: flex-start;
  margin-left: 8rpx;
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--c-paper-ink);
  background: var(--c-gold-soft);
  border-radius: 8rpx;
  padding: 0 8rpx;
}
/* 行内「记」：标签视觉不变，透明热区外扩到 44×44 */
.cf-wi-note::after,
.cf-point-note::after {
  content: '';
  position: absolute;
  left: -13px;
  right: -13px;
  top: -15px;
  bottom: -15px;
}
.cf-wi-note.on,
.cf-point-note.on {
  color: #ffffff;
  background: var(--c-gold);
}
.cf-point-idx.on {
  background: var(--c-gold-soft);
  color: var(--c-gold-ink);
}
.cf-focus {
  outline: 2rpx solid var(--c-gold);
  outline-offset: 2rpx;
  border-radius: 8rpx;
}

.cf-block {
  position: relative;
  margin-top: 18rpx;
}
.cf-lab {
  display: flex;
  align-items: center;
  gap: 10rpx;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--accent);
  letter-spacing: 0.05em;
}
.cf-lab::after {
  content: '';
  flex: 1;
  height: 1rpx;
  background: var(--c-line);
}
.cf-lab.red {
  color: var(--c-error-text);
}
.cf-core {
  display: block;
  margin-top: 8rpx;
  font-size: 40rpx;
  line-height: 1.4;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--c-ink);
}
.cf-core-detail {
  display: block;
  margin-top: 6rpx;
  font-size: 26rpx;
  line-height: 1.55;
  color: var(--c-ink-3);
}

.cf-concl {
  margin-top: 8rpx;
  background: var(--accent-soft);
  border-radius: 14rpx;
  padding: 12rpx 16rpx;
}
.cf-concl-text {
  font-size: 26rpx;
  line-height: 1.55;
  color: var(--accent-ink);
}

/* 掌握标准：逐条可核对的短句，勾选符号不随内容换行缩进 */
.cf-mastery {
  margin-top: 8rpx;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.cf-mastery-item {
  display: flex;
  gap: 10rpx;
  line-height: 1.5;
}
.cf-mastery-mark {
  flex: 0 0 auto;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--accent);
}
.cf-mastery-text {
  flex: 1;
  min-width: 0;
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--c-ink-2);
}

.cf-wrong {
  margin-top: 8rpx;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.cf-wi {
  position: relative;
  display: flex;
  gap: 12rpx;
  background: var(--c-error-bg);
  border-left: 6rpx solid var(--c-error);
  border-radius: 0 14rpx 14rpx 0;
  padding: 10rpx 14rpx;
  line-height: 1.45;
}
.cf-wi-label {
  flex: 0 0 auto;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--c-error-text);
  line-height: 1.7;
}
.cf-wi-text {
  flex: 1;
  font-size: 26rpx;
  color: var(--c-ink-2);
}
.cf-wi-ans {
  color: var(--c-success-text);
}

.cf-empty {
  margin-top: 10rpx;
  background: var(--c-surface-2);
  border: 1rpx dashed var(--c-line);
  border-radius: 14rpx;
  padding: 22rpx;
  text-align: center;
}
.cf-empty-slim {
  padding: 14rpx;
}
.cf-empty-title {
  display: block;
  font-size: 24rpx;
  font-weight: 600;
  color: var(--c-ink-3);
}
.cf-empty-text {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: var(--c-ink-4);
  line-height: 1.5;
}

.cf-more {
  margin-top: 4rpx;
}

/* 前置知识：卡面默认层可见，与易错点同宽，点击切卡 */
.cf-prereqs {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  margin-top: 8rpx;
}
.cf-prereq {
  display: flex;
  align-items: center;
  gap: 12rpx;
  min-height: 88rpx;
  box-sizing: border-box;
  padding: 0 16rpx;
  background: var(--accent-soft);
  border-radius: 14rpx;
}
.cf-prereq:active { opacity: 0.82; }
.cf-prereq-tag {
  flex-shrink: 0;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--accent-ink);
}
.cf-prereq-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 24rpx;
  color: var(--c-ink-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cf-prereq-arrow {
  flex-shrink: 0;
  font-size: 30rpx;
  line-height: 1;
  color: var(--accent);
}

/* 关键信息 */
.cf-facts {
  margin-top: 8rpx;
}
.cf-fact {
  display: flex;
  gap: 14rpx;
  line-height: 1.55;
  padding: 2rpx 0;
}
.cf-fact-label {
  flex: 0 0 64rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.cf-fact-value {
  flex: 1;
  font-size: 24rpx;
  color: var(--c-ink-2);
}

/* 线索轨 */
.cf-rail {
  margin-top: 4rpx;
}
.cf-rail-item {
  position: relative;
  display: flex;
  padding: 8rpx 0 8rpx 32rpx;
}
.cf-rail-item:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 12rpx;
  top: 32rpx;
  bottom: -8rpx;
  width: 2rpx;
  background: var(--c-line);
}
.cf-rail-dot {
  position: absolute;
  left: 6rpx;
  top: 18rpx;
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 0 5rpx var(--accent-soft);
}
.cf-rail-body {
  flex: 1;
  min-width: 0;
}
.cf-rail-line {
  display: flex;
  gap: 14rpx;
  align-items: baseline;
}
.cf-rail-label {
  flex: 0 0 auto;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--c-ink);
}
.cf-rail-time {
  flex: 0 0 auto;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.cf-rail-detail {
  display: block;
  margin-top: 2rpx;
  font-size: 24rpx;
  line-height: 1.45;
  color: var(--c-ink-2);
}

/* 结构对照 */
.cf-pair {
  display: flex;
  gap: 12rpx;
  margin-top: 8rpx;
}
.cf-pair-item {
  flex: 1;
  min-width: 0;
  background: var(--c-surface-2);
  border-radius: 14rpx;
  padding: 10rpx 14rpx;
}
.cf-pair-title {
  display: block;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--accent);
  margin-bottom: 2rpx;
}
.cf-pair-text {
  font-size: 24rpx;
  line-height: 1.45;
  color: var(--c-ink-2);
}

/* 步骤 */
.cf-steps {
  display: flex;
  gap: 8rpx;
  margin-top: 8rpx;
}
.cf-step {
  flex: 1;
  min-width: 0;
  text-align: center;
  background: var(--c-surface-2);
  border-radius: 12rpx;
  padding: 10rpx 4rpx;
}
.cf-step-no {
  display: block;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--accent);
}
.cf-step-text {
  display: block;
  margin-top: 2rpx;
  font-size: 24rpx;
  color: var(--c-ink-2);
  line-height: 1.35;
}

/* 化学反应线索 */
.cf-formula {
  margin-top: 8rpx;
  background: var(--c-surface-2);
  border: 1rpx dashed var(--c-line);
  border-radius: 14rpx;
  padding: 10rpx 16rpx;
  display: flex;
  gap: 12rpx;
  flex-wrap: wrap;
  align-items: baseline;
}
.cf-formula-label {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--accent);
}
.cf-formula-text {
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--c-ink-2);
  letter-spacing: 0.02em;
}
/* 化学实验安全提示：仅安全字段有值时出现 */
.cf-safe {
  margin-top: 10rpx;
  background: var(--c-warning-bg);
  border-radius: 14rpx;
  padding: 10rpx 16rpx;
  display: flex;
  gap: 12rpx;
  align-items: baseline;
}
.cf-safe-label {
  flex: 0 0 auto;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--c-warning-text);
}
.cf-safe-text {
  font-size: 24rpx;
  line-height: 1.45;
  color: var(--c-ink-2);
}
/* 地图 */
.cf-map {
  position: relative;
  margin-top: 8rpx;
  border-radius: 14rpx;
  overflow: hidden;
  background: var(--art-plate);
}
.cf-map-img {
  display: block;
  width: 100%;
  height: 148rpx;
}
.cf-map-label {
  position: absolute;
  left: 16rpx;
  bottom: 10rpx;
  font-size: 24rpx;
  color: #255e66;
  background: rgba(255, 255, 255, 0.82);
  border-radius: 8rpx;
  padding: 2rpx 10rpx;
}
/* 真实素材：实物照片 + 图注 + 来源许可 */
.cf-figure {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  margin-top: 8rpx;
}
.cf-figure-img {
  display: block;
  width: 100%;
  height: 320rpx;
  border-radius: 14rpx;
  background: var(--art-plate);
}
.cf-figure-cap {
  font-size: 24rpx;
  line-height: 1.55;
  color: var(--c-ink-2);
}
.cf-figure-credit {
  font-size: 20rpx;
  line-height: 1.4;
  color: var(--c-ink-3);
}

/* 观点链 */
.cf-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 8rpx;
}
.cf-chip {
  font-size: 24rpx;
  line-height: 1.4;
  color: var(--accent);
  background: var(--accent-soft);
  border-radius: 999rpx;
  padding: 4rpx 16rpx;
}
.cf-chip-related {
  color: var(--c-ink-3);
  background: var(--c-surface-2);
}

/* 情境辨析 */
.cf-judge {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  margin-top: 8rpx;
}
.cf-judge-item {
  display: flex;
  gap: 12rpx;
  background: var(--c-surface-2);
  border-radius: 12rpx;
  padding: 8rpx 14rpx;
}
.cf-judge-mark {
  flex: 0 0 auto;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--c-success-text);
  line-height: 1.7;
}
.cf-judge-item.bad .cf-judge-mark {
  color: var(--c-error-text);
}
.cf-judge-text {
  flex: 1;
  font-size: 24rpx;
  line-height: 1.45;
  color: var(--c-ink-2);
}

/* 其余考点 */
.cf-points {
  margin-top: 6rpx;
}
.cf-point {
  position: relative;
  display: flex;
  padding: 8rpx 0;
}
.cf-point-idx {
  flex: 0 0 auto;
  width: 36rpx;
  height: 36rpx;
  line-height: 36rpx;
  text-align: center;
  border-radius: 50%;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 24rpx;
  font-weight: 700;
  margin-right: 12rpx;
}
.cf-point-body {
  flex: 1;
  min-width: 0;
}
.cf-point-title {
  display: block;
  font-size: 24rpx;
  line-height: 1.45;
  color: var(--c-ink);
}
.cf-point-detail {
  display: block;
  margin-top: 4rpx;
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--c-ink-3);
}

/* 背景与影响 */
.cf-extra {
  margin-top: 6rpx;
}
.cf-extra-row {
  display: flex;
  gap: 14rpx;
  padding: 4rpx 0;
  line-height: 1.5;
}
.cf-extra-label {
  flex: 0 0 64rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.cf-extra-value {
  flex: 1;
  font-size: 24rpx;
  color: var(--c-ink-2);
}

/* 错题 */
.cf-pitfall {
  padding: 10rpx 0;
  border-bottom: 1rpx dashed var(--c-line);
}
.cf-pitfall.hot {
  background: var(--c-warning-bg);
  border-radius: 10rpx;
  padding: 10rpx 12rpx;
}
.cf-pitfall-q {
  display: block;
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--c-ink);
}
.cf-pitfall-a {
  display: block;
  margin-top: 4rpx;
  font-size: 24rpx;
  color: var(--c-success-text);
}
.cf-pitfall-e {
  display: block;
  margin-top: 4rpx;
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--c-ink-3);
}

/* 练习状态 */
.cf-stats {
  display: flex;
  margin-top: 10rpx;
}
.cf-stat {
  flex: 1;
  text-align: center;
}
.cf-stat-num {
  display: block;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--accent);
}
.cf-stat-label {
  display: block;
  margin-top: 2rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}

/* 深色档：卡面转深底，学科强调色统一提亮，保证小字 ≥4.5:1 */
html[data-theme='dark'] .card-face {
  --accent: #a3aef5;
  --accent-soft: #252a3c;
  --accent-ink: #c7cff5;
}
html[data-theme='dark'] .tpl-world {
  --accent: #e0b062;
  --accent-soft: #2e2718;
  --accent-ink: #e8c68a;
}
html[data-theme='dark'] .tpl-biology {
  --accent: #5fd38f;
  --accent-soft: #16291f;
  --accent-ink: #a7e6bf;
}
html[data-theme='dark'] .tpl-chemistry {
  --accent: #9d8bf8;
  --accent-soft: #241f3d;
  --accent-ink: #c8befb;
}
html[data-theme='dark'] .tpl-geography {
  --accent: #4fd0d8;
  --accent-soft: #132b2e;
  --accent-ink: #a6e6ea;
}
html[data-theme='dark'] .tpl-politics {
  --accent: #f08b89;
  --accent-soft: #31191a;
  --accent-ink: #f7bcba;
}
html[data-theme='dark'] .cf-note-btn.on,
html[data-theme='dark'] .cf-wi-note.on,
html[data-theme='dark'] .cf-point-note.on {
  color: #231a08;
}

/* ===== 卡面典藏外框：已购学科边框才加，纯描边，不动排版 ===== */
.card-frame-history { box-shadow: 0 0 0 4rpx #b4762a, 0 0 0 8rpx rgba(180, 118, 42, 0.18); }
.card-frame-biology { box-shadow: 0 0 0 4rpx #2e9e6b, 0 0 0 8rpx rgba(46, 158, 107, 0.18); }
.card-frame-geography { box-shadow: 0 0 0 4rpx #0e8f9e, 0 0 0 8rpx rgba(14, 143, 158, 0.18); }
.card-frame-morality { box-shadow: 0 0 0 4rpx #c46a6a, 0 0 0 8rpx rgba(196, 106, 106, 0.18); }
.card-frame-chemistry { box-shadow: 0 0 0 4rpx #7a5af8, 0 0 0 8rpx rgba(122, 90, 248, 0.18); }
/* 套卡描边与外框同时存在时，外框退到更外层，避免互相覆盖 */
.cf-set.card-frame-history,
.cf-set.card-frame-biology,
.cf-set.card-frame-geography,
.cf-set.card-frame-morality,
.cf-set.card-frame-chemistry {
  box-shadow: 0 0 0 3rpx var(--set-accent), 0 0 0 7rpx var(--set-accent), 0 0 0 11rpx rgba(0, 0, 0, 0.06);
}

/* ===== 成就卡面内圈：纯 CSS，0 图片，与外框并存 ===== */
.card-ach-line::after,
.card-ach-page::after,
.card-ach-dawn::after,
.card-ach-weave::after,
.card-ach-scroll::after {
  content: '';
  position: absolute;
  inset: 8rpx;
  border-radius: 18rpx;
  pointer-events: none;
}
.card-ach-line::after {
  border: 2rpx solid rgba(90, 103, 216, 0.45);
}
.card-ach-page::after {
  border: 3rpx double #c9a86a;
}
.card-ach-dawn::after {
  border: 2rpx solid #e8b45a;
  box-shadow: inset 0 0 10rpx rgba(255, 190, 110, 0.35);
}
.card-ach-weave::after {
  border: 4rpx solid transparent;
  border-image: repeating-linear-gradient(45deg, #7f9cc9 0 6rpx, transparent 6rpx 12rpx) 1;
}
.card-ach-scroll::after {
  border: 3rpx solid #b4762a;
  box-shadow: inset 0 0 0 2rpx rgba(196, 150, 80, 0.35);
}
</style>
