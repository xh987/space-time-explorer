<template>
  <view
    class="card-face"
    :class="['tpl-' + detail.template, { 'cf-set': !!set }]"
    :style="set ? { '--set-accent': set.accent } : null"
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
    <text v-if="noteCount" class="cf-note-count">📝 本课 {{ noteCount }} 条笔记</text>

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
        <text class="cf-empty-title">本课考点整理中</text>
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

    <!-- 其余字段收进展开区，展开入口由半屏底部固定显示 -->
    <view v-if="expanded" class="cf-more">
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
        <view class="cf-lab red">本课错题</view>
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
  focusBlock: { type: String, default: '' }
})

const emit = defineEmits(['note'])

const noteCount = computed(() => countCardNotes(props.notes))
function hasNote(blockId) {
  const note = props.notes && props.notes[blockId]
  return !!(note && note.text)
}
function askNote(blockId) {
  emit('note', blockId)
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
</script>

<style scoped>
.card-face {
  --accent: #5a67d8;
  --accent-soft: #eef0ff;
  --accent-ink: #39406b;
  position: relative;
  background: #fff;
  border-radius: 24rpx;
  padding: 24rpx;
  box-sizing: border-box;
  color: #2d3436;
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
  background: var(--set-accent);
  color: #fff;
  font-size: 18rpx;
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
  font-size: 22rpx;
  font-weight: 700;
  color: var(--accent);
  background: var(--accent-soft);
  border-radius: 10rpx;
  padding: 2rpx 12rpx;
  letter-spacing: 0.02em;
}
.cf-vol {
  margin-left: 8rpx;
  font-size: 20rpx;
  color: #a9b2c0;
}
.cf-state {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6rpx;
  font-size: 22rpx;
  color: #a9b2c0;
}
.cf-stars {
  color: #e0b24a;
  letter-spacing: 2rpx;
}
.cf-gold {
  color: #a5731a;
  font-weight: 600;
}
.cf-collected {
  color: #a9b2c0;
}

.cf-name {
  display: block;
  margin-top: 12rpx;
  font-size: 32rpx;
  line-height: 1.25;
  font-weight: 700;
  color: #2d3436;
  letter-spacing: -0.01em;
}
.cf-era {
  display: block;
  margin-top: 4rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #8a94a6;
}
.cf-note-count {
  display: block;
  margin-top: 4rpx;
  font-size: 21rpx;
  color: #a5731a;
}

/* 卡面笔记：块右侧「记」与已有笔记标记，不改变块高 */
.cf-note-btn {
  position: absolute;
  right: 0;
  top: -6rpx;
  font-size: 21rpx;
  line-height: 1.5;
  color: #a5731a;
  background: #fdf4e3;
  border-radius: 8rpx;
  padding: 0 10rpx;
}
.cf-note-btn.on {
  color: #ffffff;
  background: #e0a83a;
}
.cf-note-dot {
  color: #e0a83a;
  font-size: 16rpx;
}
.cf-wi-note,
.cf-point-note {
  align-self: flex-start;
  margin-left: 8rpx;
  font-size: 20rpx;
  line-height: 1.5;
  color: #a5731a;
  background: #fdf4e3;
  border-radius: 8rpx;
  padding: 0 8rpx;
}
.cf-wi-note.on,
.cf-point-note.on {
  color: #ffffff;
  background: #e0a83a;
}
.cf-point-idx.on {
  background: #f6e3b8;
  color: #a5731a;
}
.cf-focus {
  outline: 2rpx solid #e0a83a;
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
  font-size: 21rpx;
  font-weight: 700;
  color: var(--accent);
  letter-spacing: 0.05em;
}
.cf-lab::after {
  content: '';
  flex: 1;
  height: 1rpx;
  background: #eceef5;
}
.cf-lab.red {
  color: #b4272c;
}
.cf-core {
  display: block;
  margin-top: 8rpx;
  font-size: 40rpx;
  line-height: 1.4;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: #2d3436;
}
.cf-core-detail {
  display: block;
  margin-top: 6rpx;
  font-size: 26rpx;
  line-height: 1.55;
  color: #5d6675;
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
  background: #fdedee;
  border-left: 6rpx solid #e5484d;
  border-radius: 0 14rpx 14rpx 0;
  padding: 10rpx 14rpx;
  line-height: 1.45;
}
.cf-wi-label {
  flex: 0 0 auto;
  font-size: 21rpx;
  font-weight: 700;
  color: #b4272c;
  line-height: 1.7;
}
.cf-wi-text {
  flex: 1;
  font-size: 26rpx;
  color: #6b3a3d;
}
.cf-wi-ans {
  color: #0f766e;
}

.cf-empty {
  margin-top: 10rpx;
  background: #fafbfe;
  border: 1rpx dashed #e2e8f0;
  border-radius: 14rpx;
  padding: 22rpx;
  text-align: center;
}
.cf-empty-slim {
  padding: 14rpx;
}
.cf-empty-title {
  display: block;
  font-size: 23rpx;
  font-weight: 600;
  color: #718096;
}
.cf-empty-text {
  display: block;
  margin-top: 6rpx;
  font-size: 20rpx;
  color: #a0aec0;
  line-height: 1.5;
}

.cf-more {
  margin-top: 4rpx;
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
  font-size: 23rpx;
  color: #98a2b3;
}
.cf-fact-value {
  flex: 1;
  font-size: 24rpx;
  color: #3a4256;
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
  background: #dde2f5;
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
  color: #2d3436;
}
.cf-rail-time {
  flex: 0 0 auto;
  font-size: 23rpx;
  color: #8a94a6;
}
.cf-rail-detail {
  display: block;
  margin-top: 2rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #4a5265;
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
  background: #f7f8fc;
  border-radius: 14rpx;
  padding: 10rpx 14rpx;
}
.cf-pair-title {
  display: block;
  font-size: 21rpx;
  font-weight: 700;
  color: var(--accent);
  margin-bottom: 2rpx;
}
.cf-pair-text {
  font-size: 23rpx;
  line-height: 1.45;
  color: #4a5265;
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
  background: #f7f8fc;
  border-radius: 12rpx;
  padding: 10rpx 4rpx;
}
.cf-step-no {
  display: block;
  font-size: 20rpx;
  font-weight: 700;
  color: var(--accent);
}
.cf-step-text {
  display: block;
  margin-top: 2rpx;
  font-size: 22rpx;
  color: #4a5265;
  line-height: 1.35;
}

/* 化学反应线索 */
.cf-formula {
  margin-top: 8rpx;
  background: #f7f8fc;
  border: 1rpx dashed #dde2f5;
  border-radius: 14rpx;
  padding: 10rpx 16rpx;
  display: flex;
  gap: 12rpx;
  flex-wrap: wrap;
  align-items: baseline;
}
.cf-formula-label {
  font-size: 21rpx;
  font-weight: 700;
  color: var(--accent);
}
.cf-formula-text {
  font-size: 23rpx;
  line-height: 1.5;
  color: #3a4256;
  letter-spacing: 0.02em;
}
/* 化学实验安全提示：仅安全字段有值时出现 */
.cf-safe {
  margin-top: 10rpx;
  background: #fff7e8;
  border-radius: 14rpx;
  padding: 10rpx 16rpx;
  display: flex;
  gap: 12rpx;
  align-items: baseline;
}
.cf-safe-label {
  flex: 0 0 auto;
  font-size: 21rpx;
  font-weight: 700;
  color: #b4762a;
}
.cf-safe-text {
  font-size: 22rpx;
  line-height: 1.45;
  color: #7a5a22;
}
/* 地图 */
.cf-map {
  position: relative;
  margin-top: 8rpx;
  border-radius: 14rpx;
  overflow: hidden;
  background: linear-gradient(135deg, #e6f5f7 0%, #f7fbfc 100%);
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
  font-size: 20rpx;
  color: #255e66;
  background: rgba(255, 255, 255, 0.82);
  border-radius: 8rpx;
  padding: 2rpx 10rpx;
}

/* 观点链 */
.cf-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 8rpx;
}
.cf-chip {
  font-size: 22rpx;
  line-height: 1.4;
  color: var(--accent);
  background: var(--accent-soft);
  border-radius: 999rpx;
  padding: 4rpx 16rpx;
}
.cf-chip-related {
  color: #5d6675;
  background: #f2f4f8;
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
  background: #f7f8fc;
  border-radius: 12rpx;
  padding: 8rpx 14rpx;
}
.cf-judge-mark {
  flex: 0 0 auto;
  font-size: 21rpx;
  font-weight: 700;
  color: #2e9e6b;
  line-height: 1.7;
}
.cf-judge-item.bad .cf-judge-mark {
  color: #c2413f;
}
.cf-judge-text {
  flex: 1;
  font-size: 23rpx;
  line-height: 1.45;
  color: #4a5265;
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
  font-size: 19rpx;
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
  color: #2d3748;
}
.cf-point-detail {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  line-height: 1.5;
  color: #718096;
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
  font-size: 23rpx;
  color: #98a2b3;
}
.cf-extra-value {
  flex: 1;
  font-size: 23rpx;
  color: #4a5265;
}

/* 错题 */
.cf-pitfall {
  padding: 10rpx 0;
  border-bottom: 1rpx dashed #edf0f7;
}
.cf-pitfall.hot {
  background: #fff8f0;
  border-radius: 10rpx;
  padding: 10rpx 12rpx;
}
.cf-pitfall-q {
  display: block;
  font-size: 24rpx;
  line-height: 1.5;
  color: #2d3748;
}
.cf-pitfall-a {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: #0f766e;
}
.cf-pitfall-e {
  display: block;
  margin-top: 4rpx;
  font-size: 21rpx;
  line-height: 1.5;
  color: #8c92a4;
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
  font-size: 19rpx;
  color: #8c92a4;
}
</style>
