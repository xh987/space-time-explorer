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
          :class="{ locked: !volume.unlocked, current: volume.isCurrent }"
          @tap="selectVolume(volume)"
        >
          <!-- 册别图标 -->
          <view class="volume-icon-wrap">
            <text class="volume-icon">{{ volume.icon }}</text>
            <text v-if="!volume.unlocked" class="volume-lock">🔒</text>
          </view>

          <!-- 册别信息 -->
          <view class="volume-info">
            <text class="volume-name">{{ volume.name }}</text>
            <text class="volume-desc">{{ volume.desc }}</text>
          </view>

          <!-- 进度信息 -->
          <view class="volume-progress">
            <view class="progress-bar-wrap">
              <view class="progress-bar" :style="{ width: volume.progressPercent + '%' }"></view>
            </view>
            <text class="progress-text">{{ volume.completedLevels }}/{{ volume.totalLevels }}关</text>
          </view>

          <!-- 星星统计 -->
          <view class="volume-stars">
            <text class="star-icon">⭐</text>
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
import { useGameStore } from '../../stores'
import {
  loadQuestionsByVolume,
  getUnitGroups,
  getChapterLevels,
  getVolumeConfig,
  subjects
} from '../../utils/questionLoader'

const store = useGameStore()

// 题库数据
const questions = ref([])
const isLoading = ref(false)

// 当前学科
const currentSubject = ref('history')

// 学科名称映射
const subjectNames = {
  history: '历史',
  morality: '道德与法治',
  geography: '地理'
}

// 可用学科
const availableSubjects = computed(() => Object.values(subjects))

// 当前学科的单元组
const unitGroups = computed(() => getUnitGroups(currentSubject.value))

// 册别定义（根据学科动态生成）
const volumeList = computed(() => {
  if (currentSubject.value === 'morality') {
    return [
      { id: 'upper', grade: '七年级', name: '七年级上册', shortName: '七上', icon: '📗', desc: '少年有梦 → 追求美好人生' },
      { id: 'lower', grade: '七年级', name: '七年级下册', shortName: '七下', icon: '📘', desc: '珍惜青春 → 法治社会' },
      { id: 'grade8a', grade: '八年级', name: '八年级上册', shortName: '八上', icon: '📙', desc: '即将开放' },
      { id: 'grade8b', grade: '八年级', name: '八年级下册', shortName: '八下', icon: '📕', desc: '即将开放' }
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
  return [
    { id: 'upper', grade: '七年级', name: '七年级上册', shortName: '七上', icon: '📗', desc: '史前时期 → 三国两晋南北朝' },
    { id: 'lower', grade: '七年级', name: '七年级下册', shortName: '七下', icon: '📘', desc: '隋唐时期 → 明清时期' },
    { id: 'grade8a', grade: '八年级', name: '八年级上册', shortName: '八上', icon: '📙', desc: '鸦片战争 → 抗日战争' },
    { id: 'grade8b', grade: '八年级', name: '八年级下册', shortName: '八下', icon: '📕', desc: '新中国成立 → 改革开放' },
    { id: 'grade9a', grade: '九年级', name: '九年级上册', shortName: '九上', icon: '📓', desc: '即将开放' },
    { id: 'grade9b', grade: '九年级', name: '九年级下册', shortName: '九下', icon: '📔', desc: '即将开放' }
  ]
})

// 册别到 volume 参数的映射
const mapVolumeToLoader = (subject, volume) => {
  if (subject === 'morality') {
    if (volume === 'upper') return 'morality7a'
    if (volume === 'lower') return 'morality7b'
    return volume
  }
  if (subject === 'geography') {
    if (volume === 'upper') return 'grade7a'
    if (volume === 'lower') return 'grade7b'
    if (volume === 'grade8a') return 'grade8a'
    if (volume === 'grade8b') return 'grade8b'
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
    if (vol.id === 'upper' || vol.id === 'lower' || vol.id === 'grade8a' || vol.id === 'grade8b') {
      unlocked = true
    }

    // 是否当前正在进行的册别（有进度但未完成）
    const isCurrent = completedLevels > 0 && completedLevels < totalLevels

    const progressPercent = totalLevels > 0 ? Math.round((completedLevels / totalLevels) * 100) : 0

    return {
      ...vol,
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
    // volume-select 页面需要加载当前学科的所有册别数据以计算进度
    // 但为了减少加载量，我们只加载已解锁的册别
    const allQuestions = []
    const volumeIds = currentSubject.value === 'morality'
      ? ['morality7a', 'morality7b']
      : ['grade7a', 'grade7b', 'grade8a', 'grade8b']

    for (const volId of volumeIds) {
      const data = await loadQuestionsByVolume(currentSubject.value, volId)
      if (Array.isArray(data)) {
        allQuestions.push(...data)
      }
    }
    questions.value = allQuestions
  } catch (e) {
    console.error('Failed to load questions:', e)
    questions.value = []
  } finally {
    isLoading.value = false
  }
}

// 切换学科
const switchSubject = async (subjectId) => {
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
  if (!volume.unlocked) {
    uni.showToast({
      title: '请先完成前一册的所有关卡',
      icon: 'none'
    })
    return
  }

  // 跳转到探险地图，传入学科和册别参数
  uni.navigateTo({
    url: `/pages/adventure-map/adventure-map?subject=${currentSubject.value}&volume=${volume.id}`
  })
}

// 返回
const goBack = () => {
  uni.switchTab({ url: '/pages/index/index' })
}

onMounted(async () => {
  try {
    await loadData()
  } catch (e) {
    console.error('Failed to load data on mount:', e)
    uni.showToast({ title: '数据加载失败', icon: 'none' })
  }
})
</script>

<style scoped>
.volume-select-page {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

/* 内容区 */
.select-content {
  padding: 20px 16px;
}

.select-header {
  text-align: center;
  margin-bottom: 24px;
}

.select-title {
  font-size: 22px;
  font-weight: bold;
  color: white;
  display: block;
  margin-bottom: 8px;
}

.select-subtitle {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.8);
}

/* 学科切换标签 */
.subject-tabs {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
  justify-content: center;
}

.subject-tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 20px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 24px;
  transition: all 0.3s ease;
}

.subject-tab.active {
  background: white;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.subject-icon {
  font-size: 20px;
}

.subject-name {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.9);
  font-weight: 500;
}

.subject-tab.active .subject-name {
  color: #333;
  font-weight: bold;
}

/* 加载中状态 */
.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  color: white;
}

.loading-icon {
  font-size: 48px;
  margin-bottom: 16px;
  display: block;
}

.loading-text {
  font-size: 16px;
  opacity: 0.9;
}

/* 册别网格 */
.volumes-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.volume-card {
  background: white;
  border-radius: 16px;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  position: relative;
  transition: transform 0.2s;
}

.volume-card:active {
  transform: scale(0.98);
}

.volume-card.locked {
  opacity: 0.6;
  background: #f5f5f5;
}

.volume-card.current {
  border: 2px solid #ffd700;
}

/* 图标 */
.volume-icon-wrap {
  position: relative;
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea, #764ba2);
  border-radius: 12px;
  flex-shrink: 0;
}

.volume-icon {
  font-size: 28px;
}

.volume-lock {
  position: absolute;
  top: -4px;
  right: -4px;
  font-size: 16px;
  background: white;
  border-radius: 50%;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 信息 */
.volume-info {
  flex: 1;
  min-width: 0;
}

.volume-name {
  font-size: 16px;
  font-weight: bold;
  color: #333;
  display: block;
  margin-bottom: 4px;
}

.volume-desc {
  font-size: 12px;
  color: #999;
  display: block;
}

/* 进度 */
.volume-progress {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  min-width: 80px;
}

.progress-bar-wrap {
  width: 60px;
  height: 6px;
  background: #e0e0e0;
  border-radius: 3px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  background: linear-gradient(90deg, #667eea, #764ba2);
  border-radius: 3px;
  transition: width 0.3s;
}

.progress-text {
  font-size: 11px;
  color: #999;
}

/* 星星 */
.volume-stars {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 40px;
  justify-content: flex-end;
}

.star-icon {
  font-size: 14px;
}

.star-count {
  font-size: 13px;
  color: #ff9500;
  font-weight: bold;
}

/* 当前标记 */
.current-badge {
  position: absolute;
  top: -8px;
  right: 12px;
  background: linear-gradient(90deg, #ffd700, #ffaa00);
  color: white;
  font-size: 10px;
  padding: 2px 10px;
  border-radius: 10px;
  font-weight: bold;
}
</style>
