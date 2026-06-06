<template>
  <view class="profile">
    <!-- 用户信息卡片 -->
    <view class="user-card">
      <view class="avatar-section">
        <image
          v-if="wxAvatarUrl"
          class="avatar-img"
          :src="wxAvatarUrl"
          mode="aspectFill"
        />
        <text v-else class="avatar-icon">👤</text>
      </view>
      <text class="user-name">{{ wxNickname }}</text>
      <text class="user-level">Lv.{{ store.user.level }} 时空学徒</text>
      <view class="exp-section">
        <view class="exp-bar">
          <view class="exp-fill" :style="{ width: expPercent + '%' }"></view>
        </view>
        <text class="exp-text">{{ store.user.exp % 100 }} / 100 EXP</text>
      </view>
      <!-- 微信登录状态 -->
      <view class="login-status">
        <text v-if="isLoggedIn" class="login-badge logged-in">
          <text class="badge-dot">🟢</text> 已登录
        </text>
        <text v-else class="login-badge not-logged">
          <text class="badge-dot">⚪</text> 未登录
        </text>
      </view>
      <!-- 微信登录/退出按钮 -->
      <view class="login-actions">
        <view
          v-if="!isLoggedIn"
          class="wx-login-btn"
          @click="handleWxLogin"
        >
          <text class="wx-icon">💬</text>
          <text>微信登录</text>
        </view>
        <view
          v-else
          class="wx-logout-btn"
          @click="handleWxLogout"
        >
          <text>退出登录</text>
        </view>
      </view>
    </view>

    <!-- 资源统计 -->
    <view class="resources-card">
      <view class="resource-item">
        <text class="resource-icon">💎</text>
        <text class="resource-value">{{ store.user.coins }}</text>
        <text class="resource-label">金币</text>
      </view>
      <view class="resource-item">
        <text class="resource-icon">⭐</text>
        <text class="resource-value">{{ store.user.exp }}</text>
        <text class="resource-label">总经验</text>
      </view>
      <view class="resource-item">
        <text class="resource-icon">📝</text>
        <text class="resource-value">{{ store.wrongQuestions.length }}</text>
        <text class="resource-label">错题</text>
      </view>
    </view>

    <!-- 答题设置 -->
    <view class="settings-card">
      <text class="card-title">⚙️ 答题设置</text>
      <view class="settings-list">
        <view class="setting-item">
          <text class="setting-label">每轮题数</text>
          <view class="radio-group">
            <text class="radio-item" :class="{ active: questionCount === 5 }" @tap="questionCount = 5; saveSettings()">5题</text>
            <text class="radio-item" :class="{ active: questionCount === 10 }" @tap="questionCount = 10; saveSettings()">10题</text>
            <text class="radio-item" :class="{ active: questionCount === 15 }" @tap="questionCount = 15; saveSettings()">15题</text>
            <text class="radio-item" :class="{ active: questionCount === 20 }" @tap="questionCount = 20; saveSettings()">20题</text>
          </view>
        </view>
        <view class="setting-item">
          <text class="setting-label">题目难度</text>
          <view class="radio-group">
            <text class="radio-item" :class="{ active: difficulty === 0 }" @tap="difficulty = 0; saveSettings()">全部</text>
            <text class="radio-item" :class="{ active: difficulty === 1 }" @tap="difficulty = 1; saveSettings()">简单</text>
            <text class="radio-item" :class="{ active: difficulty === 2 }" @tap="difficulty = 2; saveSettings()">中等</text>
            <text class="radio-item" :class="{ active: difficulty === 3 }" @tap="difficulty = 3; saveSettings()">困难</text>
          </view>
        </view>
        <view class="setting-item">
          <text class="setting-label">题目类型</text>
          <view class="radio-group">
            <text class="radio-item" :class="{ active: questionType === '' }" @tap="questionType = ''; saveSettings()">全部</text>
            <text class="radio-item" :class="{ active: questionType === 'choice' }" @tap="questionType = 'choice'; saveSettings()">选择</text>
            <text class="radio-item" :class="{ active: questionType === 'judge' }" @tap="questionType = 'judge'; saveSettings()">判断</text>
          </view>
        </view>
        <view class="setting-item">
          <view class="checkbox-row" @tap="useAdaptive = !useAdaptive; saveSettings()">
            <text class="checkbox-icon" :class="{ checked: useAdaptive }">{{ useAdaptive ? '✅' : '⬜' }}</text>
            <text class="checkbox-text">启用自适应难度</text>
          </view>
          <text class="setting-hint">根据答题表现自动调整</text>
        </view>
      </view>
    </view>

    <!-- 功能菜单 -->
    <view class="menu-section">
      <view class="menu-item" @tap="showWrongQuestions">
        <text class="menu-icon-text">📇</text>
        <text class="menu-text">错题本</text>
        <text class="menu-badge" v-if="store.wrongQuestions.length > 0">{{ store.wrongQuestions.length }}</text>
        <text class="menu-arrow">></text>
      </view>
      <view class="menu-item" :class="{ disabled: store.wrongQuestions.length === 0 }" @tap="startWrongPractice">
        <text class="menu-icon-text">🔄</text>
        <text class="menu-text">错题重练</text>
        <text class="menu-arrow">></text>
      </view>
      <view class="menu-item" :class="{ disabled: store.wrongQuestions.length === 0 }" @tap="clearWrongQuestions">
        <text class="menu-icon-text">🗑️</text>
        <text class="menu-text">清除错题本</text>
        <text class="menu-arrow">></text>
      </view>
    </view>

    <!-- 错题本弹窗 -->
    <view class="popup-mask" v-if="showWrongList" @tap="showWrongList = false">
      <view class="popup-bottom" @tap.stop>
        <view class="popup-header">
          <text class="popup-title">错题本 ({{ store.wrongQuestions.length }})</text>
          <text class="practice-btn" @tap="startWrongPractice" v-if="store.wrongQuestions.length > 0">全部重练</text>
          <text class="close-btn" @tap="showWrongList = false">X</text>
        </view>
        <scroll-view scroll-y class="wrong-scroll">
          <view v-if="store.wrongQuestions.length === 0" class="empty-state">
            <text>还没有错题，继续保持！</text>
          </view>
          <view v-else>
            <view
              v-for="(question, index) in store.wrongQuestions"
              :key="question.id || index"
              class="wrong-item"
            >
              <view class="wrong-item-header">
                <text class="wrong-type-tag" :class="question.type">{{ typeLabel(question.type) }}</text>
                <text class="delete-btn" @tap="removeWrongQuestion(index)">X</text>
              </view>
              <text class="wrong-question">{{ question.content }}</text>
              <text class="wrong-answer">正确答案: {{ formatAnswer(question) }}</text>
              <text v-if="question.explanation" class="wrong-explanation">{{ question.explanation }}</text>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useGameStore } from '../../stores'
import { typeNames } from '../../utils/questionLoader'
import { doWxLogin, syncToCloud, syncFromCloud } from '../../utils/wxLogin'

const store = useGameStore()
const showWrongList = ref(false)
const questionCount = ref(10)
const difficulty = ref(0)
const questionType = ref('')
const useAdaptive = ref(false)

onMounted(() => {
  questionCount.value = store.questionCount || 10
  difficulty.value = store.difficulty || 0
  questionType.value = store.questionType || ''
  useAdaptive.value = store.useAdaptive || false
})

const expPercent = computed(() => store.user.exp % 100)

// 微信头像和昵称计算属性
const wxAvatarUrl = computed(() => {
  if (store.wxLoginInfo.isLoggedIn && store.wxLoginInfo.userInfo) {
    return store.wxLoginInfo.userInfo.avatarUrl || ''
  }
  return ''
})

const wxNickname = computed(() => {
  if (store.wxLoginInfo.isLoggedIn && store.wxLoginInfo.userInfo) {
    return store.wxLoginInfo.userInfo.nickName || store.user.nickname
  }
  return store.user.nickname
})

const isLoggedIn = computed(() => store.wxLoginInfo.isLoggedIn)

const typeLabel = (type) => typeNames[type] || type

const saveSettings = () => {
  store.questionCount = questionCount.value
  store.difficulty = difficulty.value
  store.questionType = questionType.value
  store.useAdaptive = useAdaptive.value
}

const showWrongQuestions = () => { showWrongList.value = true }

const formatAnswer = (question) => {
  if (question.type === 'choice') {
    const labels = ['A', 'B', 'C', 'D']
    return `${labels[question.answer]}. ${question.options[question.answer] || ''}`
  } else if (question.type === 'fill') {
    return Array.isArray(question.answer) ? question.answer.join(' / ') : String(question.answer)
  } else if (question.type === 'judge') {
    return question.answer ? '正确' : '错误'
  }
  return '-'
}

const removeWrongQuestion = (index) => { store.wrongQuestions.splice(index, 1) }

const clearWrongQuestions = () => {
  if (store.wrongQuestions.length === 0) return
  uni.showModal({
    title: '确认清除',
    content: '确定要清除全部错题记录吗？',
    success: (res) => {
      if (res.confirm) store.wrongQuestions = []
    }
  })
}

const startWrongPractice = () => {
  if (store.wrongQuestions.length === 0) return
  showWrongList.value = false
  store.resetGame()
  uni.navigateTo({ url: '/pages/game/game?mode=wrong' })
}

// 微信登录
const handleWxLogin = async () => {
  uni.showLoading({ title: '登录中...' })
  try {
    const result = await doWxLogin()
    if (result.success) {
      store.setWxLoginInfo({
        isLoggedIn: true,
        openId: result.openId,
        code: result.code,
        userInfo: result.userInfo
      })

      // 尝试从云数据库同步数据
      const cloudData = await syncFromCloud(result.openId)
      if (cloudData) {
        store.mergeFromCloud(cloudData)
        uni.showToast({ title: '登录成功，已恢复云端数据', icon: 'none' })
      } else {
        // 首次登录，将本地数据同步到云数据库
        await syncToCloud(result.openId, {
          user: store.user,
          wrongQuestions: store.wrongQuestions,
          achievements: store.achievements,
          maxCombo: store.maxCombo,
          perfectRounds: store.perfectRounds,
          completedChapters: store.completedChapters,
          streakDays: store.streakDays,
          lastCheckInDate: store.lastCheckInDate,
          checkInDates: store.checkInDates,
          wrongPracticeCorrect: store.wrongPracticeCorrect,
          perfectAccuracyRounds: store.perfectAccuracyRounds,
          fastRounds: store.fastRounds,
          unlockedLevels: store.unlockedLevels,
          levelProgress: store.levelProgress,
          answerHistory: store.answerHistory,
          questionStats: store.questionStats
        })
        uni.showToast({ title: '登录成功，数据已备份到云端', icon: 'success' })
      }
    } else {
      uni.showToast({ title: '登录失败：' + result.error, icon: 'none' })
    }
  } catch (e) {
    uni.showToast({ title: '登录失败', icon: 'none' })
  } finally {
    uni.hideLoading()
  }
}

// 微信退出登录
const handleWxLogout = () => {
  uni.showModal({
    title: '确认退出',
    content: '退出登录后，本地数据仍会保留。是否继续？',
    success: (res) => {
      if (res.confirm) {
        store.wxLogout()
        uni.showToast({ title: '已退出登录', icon: 'success' })
      }
    }
  })
}
</script>

<style scoped>
.profile { min-height: 100vh; background: #f5f5f5; padding-bottom: 80rpx; }

.user-card {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 64rpx 40rpx; text-align: center; color: white;
}
.avatar-section { margin-bottom: 32rpx; }
.avatar-icon { font-size: 160rpx; }
.avatar-img { width: 160rpx; height: 160rpx; border-radius: 50%; border: 4rpx solid rgba(255,255,255,0.5); }
.user-name { font-size: 48rpx; font-weight: bold; display: block; margin-bottom: 16rpx; }
.user-level { font-size: 32rpx; opacity: 0.9; display: block; margin-bottom: 40rpx; }
.exp-section { max-width: 300rpx; margin: 0 auto; }
.exp-bar { height: 20rpx; background: rgba(255,255,255,0.3); border-radius: 10rpx; overflow: hidden; margin-bottom: 16rpx; }
.exp-fill { height: 100%; background: #2ecc71; border-radius: 10rpx; transition: width 0.3s ease; }
.exp-text { font-size: 28rpx; opacity: 0.9; }

/* 登录状态 */
.login-status { margin-top: 20rpx; }
.login-badge { font-size: 26rpx; padding: 8rpx 24rpx; border-radius: 24rpx; display: inline-flex; align-items: center; gap: 8rpx; }
.login-badge.logged-in { background: rgba(46, 204, 113, 0.2); color: #2ecc71; }
.login-badge.not-logged { background: rgba(255,255,255,0.2); color: rgba(255,255,255,0.8); }
.badge-dot { font-size: 20rpx; }

/* 登录按钮 */
.login-actions { margin-top: 24rpx; }
.wx-login-btn {
  display: inline-flex; align-items: center; gap: 12rpx;
  background: #07C160; color: white;
  padding: 16rpx 48rpx; border-radius: 40rpx;
  font-size: 30rpx; font-weight: bold;
  border: none;
}
.wx-login-btn::after { border: none; }
.wx-icon { font-size: 32rpx; }
.wx-logout-btn {
  display: inline-flex; align-items: center;
  background: rgba(255,255,255,0.2); color: white;
  padding: 16rpx 48rpx; border-radius: 40rpx;
  font-size: 28rpx;
  border: none;
}
.wx-logout-btn::after { border: none; }

.resources-card {
  display: flex; justify-content: space-around;
  background: white; padding: 48rpx 32rpx;
  margin: -20rpx 32rpx 32rpx; border-radius: 32rpx;
  box-shadow: 0 4rpx 24rpx rgba(0,0,0,0.1);
}
.resource-item { text-align: center; }
.resource-icon { font-size: 64rpx; display: block; }
.resource-value { font-size: 48rpx; font-weight: bold; color: #333; display: block; margin: 16rpx 0 8rpx; }
.resource-label { font-size: 28rpx; color: #999; display: block; }

.settings-card { background: white; border-radius: 32rpx; padding: 40rpx; margin: 32rpx; box-shadow: 0 4rpx 24rpx rgba(0,0,0,0.1); }
.card-title { font-size: 32rpx; font-weight: bold; color: #333; margin-bottom: 32rpx; display: block; }
.settings-list { display: flex; flex-direction: column; gap: 32rpx; }
.setting-item { display: flex; flex-direction: column; gap: 16rpx; }
.setting-label { font-size: 28rpx; color: #666; }
.setting-hint { font-size: 24rpx; color: #999; margin-left: 48rpx; }
.radio-group { display: flex; gap: 24rpx; flex-wrap: wrap; }
.radio-item {
  padding: 12rpx 32rpx; background: #f0f0f0; border-radius: 32rpx;
  font-size: 26rpx; color: #666;
}
.radio-item.active { background: #667eea; color: white; }
.checkbox-row { display: flex; align-items: center; gap: 16rpx; }
.checkbox-icon { font-size: 36rpx; }
.checkbox-text { font-size: 28rpx; color: #333; }

.menu-section { padding: 0 32rpx; }
.menu-item {
  display: flex; align-items: center; gap: 24rpx;
  background: white; padding: 40rpx 32rpx; margin-bottom: 2rpx;
}
.menu-item:first-child { border-radius: 24rpx 24rpx 0 0; }
.menu-item:last-child { border-radius: 0 0 24rpx 24rpx; margin-bottom: 0; }
.menu-item.disabled { opacity: 0.5; }
.menu-icon-text { font-size: 40rpx; }
.menu-text { flex: 1; font-size: 30rpx; color: #333; }
.menu-badge { background: #e74c3c; color: white; font-size: 24rpx; padding: 4rpx 16rpx; border-radius: 20rpx; }
.menu-arrow { color: #ccc; font-size: 28rpx; }

/* 弹窗 */
.popup-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5); z-index: 999;
  display: flex; align-items: flex-end;
}
.popup-bottom { width: 100%; height: 80vh; background: white; border-radius: 48rpx 48rpx 0 0; }
.popup-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 32rpx 40rpx; border-bottom: 2rpx solid #eee;
}
.popup-title { font-size: 36rpx; font-weight: bold; }
.practice-btn { font-size: 28rpx; color: #667eea; font-weight: bold; margin-right: 32rpx; }
.close-btn { font-size: 40rpx; color: #999; }
.wrong-scroll { height: calc(80vh - 60rpx); }
.empty-state { padding: 120rpx; text-align: center; color: #999; }

.wrong-item { background: #f8f9fa; border-radius: 24rpx; padding: 32rpx; margin: 32rpx; }
.wrong-item-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20rpx; }
.wrong-type-tag {
  display: inline-block; padding: 4rpx 16rpx; border-radius: 16rpx;
  font-size: 22rpx; font-weight: bold; color: white;
}
.wrong-type-tag.choice { background: #667eea; }
.wrong-type-tag.fill { background: #2ecc71; }
.wrong-type-tag.judge { background: #e67e22; }
.delete-btn { color: #ccc; padding: 8rpx; font-size: 28rpx; }
.wrong-question { font-size: 30rpx; color: #333; margin-bottom: 16rpx; line-height: 1.5; display: block; }
.wrong-answer { font-size: 28rpx; color: #2ecc71; font-weight: bold; margin-bottom: 12rpx; display: block; }
.wrong-explanation {
  font-size: 26rpx; color: #888; line-height: 1.5; padding: 16rpx 24rpx;
  background: #f0f3ff; border-radius: 16rpx; border-left: 6rpx solid #667eea; display: block;
}
</style>
