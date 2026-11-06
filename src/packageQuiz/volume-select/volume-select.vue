<template>
  <view class="volume-select-page">
    <view class="select-content">
      <!-- 标题区 -->
      <view class="select-header">
        <text class="select-title">选择你的探险路线</text>
        <text class="select-subtitle">不同册别对应不同的历史时期</text>
      </view>

      <!-- 学科选择 -->
      <view class="subject-tabs">
        <view
          v-for="subject in availableSubjects"
          :key="subject.id"
          class="subject-tab"
          :class="{ active: currentSubject === subject.id }"
          @tap="switchSubject(subject.id)"
        >
          <text class="subject-icon">{{ subject.icon }}</text>
          <text class="subject-name">{{ subject.name }}</text>
        </view>
      </view>

      <!-- 加载中 -->
      <view v-if="isLoading" class="loading-state">
        <text class="loading-icon">⏳</text>
        <text class="loading-text">正在加载{{ subjectNames[currentSubject] }}数据...</text>
      </view>

      <!-- 册别网格 -->
      <view v-else class="volumes-grid">
        <view
          v-for="volume in volumes"
          :key="volume.id"
          class="volume-card"
          :class="{ locked: !volume.unlocked, current: volume.isCurrent, empty: volume.availability !== 'ready' }"
          @tap="selectVolume(volume)"
        >
          <!-- 册别图标 -->
          <view class="volume-icon-wrap">
            <text class="volume-icon">{{ volume.icon }}</text>
            <view v-if="!volume.unlocked" class="volume-lock">
              <view class="app-icon icon-lock volume-lock-icon"></view>
            </view>
          </view>

          <!-- 册别信息 -->
          <view class="volume-info">
            <text class="volume-name">{{ volume.name }}</text>
            <text class="volume-desc">{{ volume.desc }}</text>
          </view>

          <!-- 进度信息（有题目时才显示，否则显式标注内容准备中） -->
          <view v-if="volume.availability === 'ready'" class="volume-progress">
            <view class="progress-bar-wrap">
              <view class="progress-bar" :style="{ width: volume.progressPercent + '%' }"></view>
            </view>
            <text class="progress-text">{{ volume.completedLevels }}/{{ volume.totalLevels }}关</text>
          </view>
          <text v-else class="volume-empty-label">内容准备中</text>

          <!-- 星星统计 -->
          <view v-if="volume.availability === 'ready'" class="volume-stars">
            <view class="app-icon icon-star star-icon"></view>
            <text class="star-count">{{ volume.totalStars }}</text>
          </view>

          <!-- 当前标记 -->
          <view v-if="volume.isCurrent" class="current-badge">进行中</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import {
  loadVolumeChapterCounts,
  getUnitGroups,
  getChapterLevels,
  getVolumeConfig,
  getVolumeAvailability,
  subjects
} from '../quizKit/questionLoader'
import { getVisibleSubjects, isSubjectVisible, SUBJECT_UNAVAILABLE_TIP } from '../../utils/subjectVisibility'

const store = useGameStore()

// 各册「章节标签 → 题数」轻量统计（不再为算进度下载整册题库）
const chapterCounts = ref({})
const isLoading = ref(false)

// 用计数复现最小题目结构，让 getChapterLevels 的关卡数与进度口径保持不变
const questions = computed(() => {
  const result = []
  Object.keys(chapterCounts.value).forEach(tag => {
    const count = chapterCounts.value[tag] || 0
    for (let i = 0; i < count; i++) result.push({ tags: [tag] })
  })
  return result
})

// 当前学科
const currentSubject = ref('history')

// 学科名称映射
const subjectNames = {
  history: '历史',
  morality: '道德与法治',
  geography: '地理',
  biology: '生物',
  chemistry: '化学'
}

// 可用学科（生物、化学通过 subjectVisibility 开关隐藏，数据保留）
const availableSubjects = computed(() => getVisibleSubjects(Object.values(subjects)))

// 当前学科的单元组
const unitGroups = computed(() => getUnitGroups(currentSubject.value))

// 册别定义（根据学科动态生成）
const volumeList = computed(() => {
  if (currentSubject.value === 'morality') {
    return [
      { id: 'upper', grade: '七年级', name: '七年级上册', shortName: '七上', icon: '📗', desc: '少年有梦 → 追求美好人生' },
      { id: 'lower', grade: '七年级', name: '七年级下册', shortName: '七下', icon: '📘', desc: '珍惜青春 → 法治社会' },
      { id: 'grade8a', grade: '八年级', name: '八年级上册', shortName: '八上', icon: '📙', desc: '社会生活 → 国家利益与安全' },
      { id: 'grade8b', grade: '八年级', name: '八年级下册', shortName: '八下', icon: '📕', desc: '宪法至上 → 法治中国' },
      { id: 'grade9a', grade: '九年级', name: '九年级上册', shortName: '九上', icon: '📒', desc: '富强创新 → 和谐与梦想' },
      { id: 'grade9b', grade: '九年级', name: '九年级下册', shortName: '九下', icon: '📓', desc: '共同世界 → 走向未来' }
    ]
  }
  if (currentSubject.value === 'geography') {
    return [
      { id: 'upper', grade: '七年级', name: '七年级上册', shortName: '七上', icon: '📗', desc: '地球与地图 → 发展与合作' },
      { id: 'lower', grade: '七年级', name: '七年级下册', shortName: '七下', icon: '📘', desc: '我们生活的大洲 → 极地地区' },
      { id: 'grade8a', grade: '八年级', name: '八年级上册', shortName: '八上', icon: '📙', desc: '从世界看中国 → 中国的经济发展' },
      { id: 'grade8b', grade: '八年级', name: '八年级下册', shortName: '八下', icon: '📕', desc: '中国的地理差异 → 中国在世界中' }
    ]
  }
  if (currentSubject.value === 'biology') {
    return [
      { id: 'upper', grade: '七年级', name: '七年级生物上册', shortName: '七上', icon: '📗', desc: '生命基本单位 → 植物动物 → 分类与多样性' },
      { id: 'lower', grade: '七年级', name: '七年级生物下册', shortName: '七下', icon: '📘', desc: '结构层次 → 动植物与微生物的生殖' },
      { id: 'grade8b', grade: '八年级', name: '八年级生物下册', shortName: '八下', icon: '📕', desc: '运动保健 → 消化循环 → 呼吸排泄' },
      { id: 'grade9a', grade: '九年级', name: '九年级生物上册', shortName: '九上', icon: '�', desc: '神经激素调节 → 行为感应 → 起源进化与遗传' },
      { id: 'grade9b', grade: '九年级', name: '九年级生物下册', shortName: '九下', icon: '�', desc: '演化与遗传 → 生态系统 → 人体健康' }
    ]
  }
  if (currentSubject.value === 'chemistry') {
    return [
      { id: 'lower', grade: '七年级', name: '七年级化学下册', shortName: '七下', icon: '📘', desc: '微观世界 → 分子原子 → 化学式与物质性质' },
      { id: 'grade8a', grade: '八年级', name: '八年级化学上册', shortName: '八上', icon: '�', desc: '生活中的水溶液' },
      { id: 'grade8b', grade: '八年级', name: '八年级化学下册', shortName: '八下', icon: '📕', desc: '空气成分 → 燃烧奥秘 → 质量守恒' },
      { id: 'grade9a', grade: '九年级', name: '九年级化学上册', shortName: '九上', icon: '�', desc: '酸碱性 → 酸、碱、盐的性质与变化' }
    ]
  }
  return [
    { id: 'upper', grade: '七年级', name: '七年级上册', shortName: '七上', icon: '📗', desc: '史前时期 → 三国两晋南北朝' },
    { id: 'lower', grade: '七年级', name: '七年级下册', shortName: '七下', icon: '📘', desc: '隋唐时期 → 明清时期' },
    { id: 'grade8a', grade: '八年级', name: '八年级上册', shortName: '八上', icon: '📙', desc: '鸦片战争 → 人民解放战争' },
    { id: 'grade8b', grade: '八年级', name: '八年级下册', shortName: '八下', icon: '📕', desc: '新中国成立 → 中国特色社会主义新时代' },
    { id: 'grade9a', grade: '九年级', name: '九年级上册', shortName: '九上', icon: '🌍', desc: '古代文明 → 工业革命与马克思主义' },
    { id: 'grade9b', grade: '九年级', name: '九年级下册', shortName: '九下', icon: '🌐', desc: '殖民地斗争 → 和平发展的世界' }
  ]
})

// 册别到 volume 参数的映射
const mapVolumeToLoader = (subject, volume) => {
  if (subject === 'morality') {
    if (volume === 'upper') return 'morality7a'
    if (volume === 'lower') return 'morality7b'
    if (volume === 'grade8a') return 'morality8a'
    if (volume === 'grade8b') return 'morality8b'
    if (volume === 'grade9a') return 'morality9a'
    if (volume === 'grade9b') return 'morality9b'
    return volume
  }
  if (subject === 'geography') {
    if (volume === 'upper') return 'grade7a'
    if (volume === 'lower') return 'grade7b'
    if (volume === 'grade8a') return 'grade8a'
    if (volume === 'grade8b') return 'grade8b'
    return volume
  }
  // biology / chemistry：volume 与 loader key 基本一致（upper/lower -> grade7a/grade7b）
  if (subject === 'biology' || subject === 'chemistry') {
    if (volume === 'upper') return 'grade7a'
    if (volume === 'lower') return 'grade7b'
    return volume
  }
  // history
  if (volume === 'upper') return 'grade7a'
  if (volume === 'lower') return 'grade7b'
  if (volume === 'grade8a') return 'grade8a'
  if (volume === 'grade8b') return 'grade8b'
  return volume
}

// 计算每个册别的进度
const volumes = computed(() => {
  return volumeList.value.map(vol => {
    // 获取该册别对应的单元组
    const units = unitGroups.value.filter(u => u.volume === vol.id)
    const chapters = units.flatMap(u => u.chapters)

    // 题库内容状态：ready=有题；empty=数据为空；missing=未注册
    const availability = getVolumeAvailability(
      currentSubject.value,
      mapVolumeToLoader(currentSubject.value, vol.id)
    )

    // 计算关卡数
    let totalLevels = 0
    let completedLevels = 0
    let totalStars = 0

    chapters.forEach(ch => {
      const levels = getChapterLevels(ch, questions.value, currentSubject.value)
      totalLevels += levels.length
      levels.forEach(l => {
        const progress = store.levelProgress[l.id]
        if (progress?.completed) {
          completedLevels++
          totalStars += progress.stars || 0
        }
      })
    })

    // 判断是否解锁：已开发的册别默认解锁
    let unlocked = false
    if (['upper', 'lower', 'grade8a', 'grade8b', 'grade9a', 'grade9b'].includes(vol.id)) {
      unlocked = true
    }

    // 是否当前正在进行的册别（有进度但未完成）
    const isCurrent = completedLevels > 0 && completedLevels < totalLevels

    const progressPercent = totalLevels > 0 ? Math.round((completedLevels / totalLevels) * 100) : 0

    return {
      ...vol,
      availability,
      totalLevels,
      completedLevels,
      totalStars,
      progressPercent,
      unlocked,
      isCurrent
    }
  })
})

// 加载数据
const loadData = async () => {
  isLoading.value = true
  try {
    // 选册页只为显示关卡数与进度：每册只取几十~几百字节的章节计数索引，
    // 不再把当前学科所有整册题库下载下来。
    const volumeIds = currentSubject.value === 'morality'
      ? ['morality7a', 'morality7b', 'morality8a', 'morality8b', 'morality9a', 'morality9b']
      : (currentSubject.value === 'biology'
        ? ['grade7a', 'grade7b', 'grade8b', 'grade9a', 'grade9b']
        : (currentSubject.value === 'chemistry'
          ? ['grade7b', 'grade8a', 'grade8b', 'grade9a']
          : (currentSubject.value === 'geography'
            ? ['grade7a', 'grade7b', 'grade8a', 'grade8b']
            : ['grade7a', 'grade7b', 'grade8a', 'grade8b', 'grade9a', 'grade9b'])))

    const countsList = await Promise.all(
      volumeIds.map(volId => loadVolumeChapterCounts(currentSubject.value, volId))
    )
    const merged = {}
    countsList.forEach(counts => {
      if (!counts || typeof counts !== 'object') return
      Object.keys(counts).forEach(tag => {
        merged[tag] = (merged[tag] || 0) + (counts[tag] || 0)
      })
    })
    chapterCounts.value = merged
  } catch (e) {
    console.error('Failed to load chapter counts:', e)
    chapterCounts.value = {}
  } finally {
    isLoading.value = false
  }
}

// 切换学科
const switchSubject = async (subjectId) => {
  if (!isSubjectVisible(subjectId)) {
    uni.showToast({ title: SUBJECT_UNAVAILABLE_TIP, icon: 'none' })
    return
  }
  try {
    currentSubject.value = subjectId
    await loadData()
  } catch (e) {
    console.error('Failed to switch subject:', e)
    uni.showToast({ title: '切换学科失败', icon: 'none' })
  }
}

// 选择册别
const selectVolume = (volume) => {
  if (volume.availability !== 'ready') {
    uni.showToast({
      title: '该册内容准备中，敬请期待',
      icon: 'none'
    })
    return
  }

  if (!volume.unlocked) {
    uni.showToast({
      title: '请先完成前一册的所有关卡',
      icon: 'none'
    })
    return
  }

  // 跳转到探险地图，传入学科和册别参数
  uni.navigateTo({
    url: `/packageQuiz/adventure-map/adventure-map?subject=${currentSubject.value}&volume=${volume.id}`
  })
}

// 返回
const goBack = () => {
  uni.switchTab({ url: '/pages/index/index' })
}

onLoad((options) => {
  if (options && options.subject && !isSubjectVisible(options.subject)) {
    uni.showToast({ title: SUBJECT_UNAVAILABLE_TIP, icon: 'none' })
    currentSubject.value = 'history'
  }
})

onMounted(async () => {
  if (!isSubjectVisible(currentSubject.value)) currentSubject.value = 'history'
  try {
    await loadData()
  } catch (e) {
    console.error('Failed to load data on mount:', e)
    uni.showToast({ title: '数据加载失败', icon: 'none' })
  }
})
</script>

<style lang="scss" scoped>
.volume-select-page {
  min-height: 100vh;
  background: $c-brand;
}

/* 内容区 */
.select-content {
  padding: $sp-20 $sp-16;
}

.select-header {
  text-align: center;
  margin-bottom: $sp-24;
}

.select-title {
  font-size: $fs-24;
  font-weight: bold;
  color: $c-white;
  display: block;
  margin-bottom: $sp-8;
}

.select-subtitle {
  font-size: $fs-14;
  color: $c-white;
}

/* 学科切换标签 */
.subject-tabs {
  display: flex;
  gap: $sp-12;
  margin-bottom: $sp-20;
  justify-content: center;
  flex-wrap: nowrap;
}

.subject-tab {
  display: flex;
  align-items: center;
  gap: $sp-8;
  padding: $sp-12 $sp-20;
  background: transparent;
  border: 1px solid $c-white;
  border-radius: $r-pill;
  transition: all $motion-slow ease;
}

.subject-tab.active {
  background: $c-white;
  box-shadow: $shadow-1;
}

.subject-icon {
  font-size: $fs-20;
}

.subject-name {
  font-size: $fs-14;
  color: $c-white;
  font-weight: 500;
  white-space: nowrap;
}

.subject-tab.active .subject-name {
  color: $c-gray-900;
  font-weight: bold;
}

/* 加载中状态 */
.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px $sp-20;
  color: $c-white;
}

.loading-icon {
  font-size: $fs-32;
  margin-bottom: $sp-16;
  display: block;
}

.loading-text {
  font-size: $fs-16;
  color: $c-white;
}

/* 册别网格 */
.volumes-grid {
  display: flex;
  flex-direction: column;
  gap: $sp-16;
}

.volume-card {
  background: $c-white;
  border-radius: $r-16;
  padding: $sp-16;
  display: flex;
  align-items: center;
  gap: $sp-12;
  box-shadow: $shadow-2;
  position: relative;
  transition: transform $motion-base;
}

.volume-card:active {
  transform: scale(0.98);
}

.volume-card.locked {
  background: $c-gray-100;
}

.volume-card.locked .volume-name {
  color: $c-gray-600;
}

.volume-card.locked .volume-desc,
.volume-card.locked .progress-text,
.volume-card.locked .star-count {
  color: $c-gray-400;
}

.volume-card.empty {
  background: $c-gray-50;
}

.volume-empty-label {
  font-size: $fs-12;
  color: $c-gray-500;
  min-width: 80px;
  text-align: right;
}

.volume-card.current {
  border: 2px solid $c-warning;
}

/* 图标 */
.volume-icon-wrap {
  position: relative;
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: $grad-brand-diag;
  border-radius: $r-12;
  flex-shrink: 0;
}

.volume-card.locked .volume-icon-wrap,
.volume-card.empty .volume-icon-wrap {
  background: $c-gray-300;
}

.volume-icon {
  font-size: 28px;
}

.volume-lock {
  position: absolute;
  top: -4px;
  right: -4px;
  background: $c-white;
  border-radius: 50%;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.volume-lock-icon {
  width: 14px;
  height: 14px;
  color: $c-gray-400;
}

/* 信息 */
.volume-info {
  flex: 1;
  min-width: 0;
}

.volume-name {
  font-size: $fs-16;
  font-weight: bold;
  color: $c-gray-900;
  display: block;
  margin-bottom: $sp-4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.volume-desc {
  font-size: $fs-12;
  color: $c-gray-500;
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 进度 */
.volume-progress {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: $sp-4;
  min-width: 64px;
}

.progress-bar-wrap {
  width: 52px;
  height: 6px;
  background: $c-gray-200;
  border-radius: $r-6;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  background: $grad-brand;
  border-radius: $r-6;
  transition: width $motion-slow;
}

.progress-text {
  font-size: $fs-12;
  color: $c-gray-500;
}

/* 星星 */
.volume-stars {
  display: flex;
  align-items: center;
  gap: $sp-4;
  min-width: 32px;
  justify-content: flex-end;
}

.star-icon {
  width: 14px;
  height: 14px;
  color: $c-warning;
}

.star-count {
  font-size: $fs-14;
  color: $c-warning-text;
  font-weight: bold;
}

/* 当前标记 */
.current-badge {
  position: absolute;
  top: $sp-8;
  right: $sp-8;
  background: $c-warning-bg;
  color: $c-warning-text;
  font-size: $fs-12;
  padding: 2px $sp-8;
  border-radius: $r-pill;
  font-weight: bold;
}
</style>
