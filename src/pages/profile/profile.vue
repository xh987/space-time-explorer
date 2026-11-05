<template>
  <view class="profile">
    <!-- 用户信息卡片 -->
    <view class="user-card">
      <view class="avatar-section">
        <text class="avatar-icon">👤</text>
      </view>
      <text class="user-name">{{ store.user.nickname }}</text>
      <text class="user-level">Lv.{{ store.user.level }} 时空学徒</text>
      <view class="exp-section">
        <view class="exp-bar">
          <view class="exp-fill" :style="{ width: expPercent + '%' }"></view>
        </view>
        <text class="exp-text">{{ store.user.exp - store.expAtCurrentLevel(store.user.level) }} / {{ store.expNeededForNextLevel(store.user.level) }} EXP</text>
      </view>
      <!-- 学习统计 -->
      <view class="study-stats">
        <text class="stat-item">📚 学习 {{ userStore.studyDays }} 天</text>
        <text class="stat-item">🎯 正确率 {{ userStore.accuracy }}%</text>
      </view>
    </view>

    <!-- 当前称号（按最近打开的一册累计星数） -->
    <view class="title-card">
      <text class="card-title">🏅 当前称号</text>
      <view class="title-main">
        <text class="title-name">{{ volumeTitleState.title }}</text>
        <view class="title-meta">
          <text class="title-book">{{ volumeTitleState.label }}</text>
          <text v-if="volumeTitleState.maxStars > 0" class="title-stars">{{ volumeTitleState.stars }}/{{ volumeTitleState.maxStars }} 星</text>
        </view>
      </view>
    </view>

    <!-- 资源统计 -->
    <view class="resources-card">
      <view class="resource-item">
        <view class="app-icon icon-coin resource-icon"></view>
        <text class="resource-value">{{ store.user.coins }}</text>
        <text class="resource-label">金币</text>
      </view>
      <view class="resource-item">
        <view class="app-icon icon-star resource-icon resource-icon-star"></view>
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

    <!-- 账号同步（登录后跨设备同步答题数据） -->
    <!-- #ifdef H5 || MP-WEIXIN -->
    <view class="settings-card">
      <text class="card-title">☁️ 账号同步</text>

      <!-- 未登录：账号密码登录（账号由管理员发放，无注册入口） -->
      <view v-if="!syncState.loggedIn" class="cloud-form">
        <text class="cloud-hint">登录后答题记录、闯关进度会加密同步到云端，换设备登录同一账号即可恢复。不登录也能正常单机使用。本机首次登录某账号时以云端数据为准，原有本机数据会保留一份备份。</text>

        <view class="field">
          <text class="field-label">账号</text>
          <input class="field-input" type="text" v-model="account" placeholder="向管理员领取账号" :disabled="submitting" />
        </view>

        <view class="field">
          <text class="field-label">密码</text>
          <input class="field-input" password v-model="password" placeholder="请输入密码" :disabled="submitting" />
        </view>

        <text v-if="formError" class="field-error">{{ formError }}</text>

        <view class="cloud-submit" :class="{ disabled: submitting }" @tap="onSubmit">
          <text class="cloud-submit-text">{{ submitting ? '登录中…' : '登录' }}</text>
        </view>

        <text class="cloud-footnote">账号由管理员统一发放，不支持自助注册。忘记密码请联系管理员重置。</text>
      </view>

      <!-- 已登录 -->
      <view v-else class="cloud-logged">
        <view class="cloud-status-row">
          <text class="cloud-status-label">账号</text>
          <text class="cloud-status-value">{{ syncState.user && syncState.user.account ? syncState.user.account : '已登录' }}</text>
        </view>
        <view class="cloud-status-row">
          <text class="cloud-status-label">上次同步</text>
          <text class="cloud-status-value">{{ lastSyncText }}</text>
        </view>
        <view class="cloud-status-row" v-if="syncState.pending.length > 0">
          <text class="cloud-status-label">待同步</text>
          <text class="cloud-status-value">{{ syncState.pending.length }} 项</text>
        </view>
        <view class="cloud-login-btns">
          <view class="cloud-btn sync" @tap="onSyncNow">
            <text class="cloud-btn-text">立即同步</text>
          </view>
          <view class="cloud-btn logout" @tap="onSignOut">
            <text class="cloud-btn-text">退出登录</text>
          </view>
        </view>
      </view>

      <text v-if="syncState.lastError" class="cloud-error">{{ syncState.lastError }}</text>
    </view>
    <!-- #endif -->

    <!-- 数据管理 -->
    <view class="menu-section">
      <text class="section-title">💾 数据管理</text>
      <view class="menu-item" @tap="exportData">
        <text class="menu-icon-text">📤</text>
        <text class="menu-text">导出备份</text>
        <text class="menu-arrow">></text>
      </view>
      <view class="menu-item" @tap="showImportDialog">
        <text class="menu-icon-text">📥</text>
        <text class="menu-text">导入备份</text>
        <text class="menu-arrow">></text>
      </view>
      <view class="menu-item" @tap="showDataStats">
        <text class="menu-icon-text">📊</text>
        <text class="menu-text">数据统计</text>
        <text class="menu-arrow">></text>
      </view>
    </view>

    <!-- 功能菜单 -->
    <view class="menu-section">
      <text class="section-title">📚 学习功能</text>
      <view class="menu-item" @tap="openKnowledgeAtlas">
        <view class="app-icon icon-atlas menu-icon-text"></view>
        <text class="menu-text">知识图鉴</text>
        <text class="menu-badge atlas-badge">已收录 {{ atlasCollected }}/{{ ATLAS_TOTAL }}</text>
        <text class="menu-arrow">></text>
      </view>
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
      <view class="menu-item" @tap="showDebugInput">
        <text class="menu-icon-text">🔧</text>
        <text class="menu-text">调试模式</text>
        <text class="menu-arrow">></text>
      </view>
    </view>

    <!-- 调试模式面板 -->
    <view v-if="isDebugMode" class="debug-panel">
      <text class="debug-panel-title">调试模式</text>
      <view class="debug-row">
        <text class="debug-label">当前日期：{{ debugDateStr }}</text>
        <view class="btn-debug" @tap="advanceOneDay">
          <text class="btn-debug-text">过一天</text>
        </view>
      </view>
      <view class="debug-row">
        <text class="debug-label">连续过天</text>
        <view class="btn-debug" @tap="advanceSevenDays">
          <text class="btn-debug-text">过七天</text>
        </view>
      </view>
      <view class="debug-row">
        <view class="btn-debug btn-debug-exit" @tap="exitDebugMode">
          <text class="btn-debug-text">退出调试</text>
        </view>
      </view>
    </view>

    <!-- 调试密码输入弹窗 -->
    <view v-if="showDebugDialog" class="debug-overlay" @tap="cancelDebug">
      <view class="debug-dialog" @tap.stop>
        <text class="debug-dialog-title">输入管理员密码</text>
        <input class="debug-dialog-input" type="text" password placeholder="请输入密码" v-model="debugPassword" />
        <view class="debug-dialog-btns">
          <view class="debug-dialog-btn cancel" @tap="cancelDebug">
            <text class="debug-dialog-btn-text">取消</text>
          </view>
          <view class="debug-dialog-btn confirm" @tap="verifyDebugPassword">
            <text class="debug-dialog-btn-text">确认</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 数据导入弹窗 -->
    <view v-if="showImportPanel" class="popup-mask" @tap="showImportPanel = false">
      <view class="popup-bottom" @tap.stop>
        <view class="popup-header">
          <text class="popup-title">导入备份数据</text>
          <text class="close-btn" @tap="showImportPanel = false">X</text>
        </view>
        <view class="import-content">
          <textarea class="import-textarea" v-model="importText" placeholder="请粘贴备份JSON数据" />
          <view class="import-btns">
            <view class="import-btn merge" @tap="doImport(true)">
              <text>合并导入</text>
            </view>
            <view class="import-btn replace" @tap="doImport(false)">
              <text>覆盖导入</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 数据统计弹窗 -->
    <view v-if="showStatsPanel" class="popup-mask" @tap="showStatsPanel = false">
      <view class="popup-bottom" @tap.stop>
        <view class="popup-header">
          <text class="popup-title">数据统计</text>
          <text class="close-btn" @tap="showStatsPanel = false">X</text>
        </view>
        <scroll-view scroll-y class="stats-scroll">
          <view class="stats-grid">
            <view class="stat-card">
              <text class="stat-num">{{ store.answerHistory.length }}</text>
              <text class="stat-label">总答题数</text>
            </view>
            <view class="stat-card">
              <text class="stat-num">{{ store.completedChapters.length }}</text>
              <text class="stat-label">已完成章节</text>
            </view>
            <view class="stat-card">
              <text class="stat-num">{{ Object.keys(store.levelProgress).length }}</text>
              <text class="stat-label">已闯关数</text>
            </view>
            <view class="stat-card">
              <text class="stat-num">{{ store.achievements.length }}</text>
              <text class="stat-label">获得成就</text>
            </view>
            <view class="stat-card">
              <text class="stat-num">{{ store.wrongQuestions.length }}</text>
              <text class="stat-label">待攻克错题</text>
            </view>
            <view class="stat-card">
              <text class="stat-num">{{ store.user.coins }}</text>
              <text class="stat-label">金币总数</text>
            </view>
          </view>
          <view class="stats-detail">
            <text class="detail-title">📈 答题趋势（最近7天）</text>
            <view class="trend-bars">
              <view v-for="(day, i) in last7Days" :key="i" class="trend-bar">
                <view class="trend-fill" :style="{ height: day.percent + '%' }"></view>
                <text class="trend-label">{{ day.label }}</text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>

    <!-- 错题本弹窗 -->
    <view class="popup-mask" v-if="showWrongList" @tap="showWrongList = false">
      <view class="popup-bottom" @tap.stop>
        <view class="popup-header">
          <text class="popup-title">错题本 ({{ store.wrongQuestions.length }})</text>
          <text class="practice-btn" @tap="startWrongPractice()" v-if="store.wrongQuestions.length > 0">全部重练</text>
          <text class="close-btn" @tap="showWrongList = false">X</text>
        </view>
        <scroll-view scroll-y class="wrong-scroll">
          <view v-if="store.wrongQuestions.length === 0" class="empty-state">
            <EmptyState compact emoji="📭" title="还没有错题" desc="继续保持，答对更多题目" />
          </view>
          <view v-else>
            <view v-for="group in wrongGroups" :key="group.chapter" class="wrong-group">
              <view class="wrong-group-header">
                <text class="wrong-group-title">{{ group.chapter }} · {{ group.questions.length }} 题</text>
                <text class="practice-btn" @tap="startWrongPractice(group)">重练本课</text>
              </view>
              <view
                v-for="(question, index) in group.questions"
                :key="question.id || index"
                class="wrong-item"
              >
                <view class="wrong-item-header">
                  <text class="wrong-type-tag" :class="question.type">{{ typeLabel(question.type) }}</text>
                  <text class="delete-btn" @tap="removeWrongQuestion(question.id)">X</text>
                </view>
                <text class="wrong-question">{{ question.content }}</text>
                <text class="wrong-answer">正确答案: {{ formatAnswer(question) }}</text>
                <text v-if="question.explanation" class="wrong-explanation">{{ question.explanation }}</text>
                <view class="wrong-item-actions">
                  <text class="streak-info">连对 {{ store.wrongReplayStreaks[question.id] || 0 }}/2</text>
                  <text class="master-btn" @tap="markMastered(question)">✓ 已掌握</text>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { useSettingsStore } from '../../stores/settings'
import { useUserStore } from '../../stores/user'
import { dataManager } from '../../utils/dataManager'
import { typeNames } from '../../utils/questionConfig'
import { getVolumeLabel, getVolumeTitle, getLastVolumeTitle } from '../../utils/volumeTitle'
import { ATLAS_TOTAL, countAtlasCollected } from '../../utils/knowledgeAtlas'
import EmptyState from '../../components/EmptyState.vue'
// #ifdef H5 || MP-WEIXIN
import { getSyncState, onSyncStateChange, signIn, signOut, syncNow } from '../../utils/cloudSync'
// #endif

const store = useGameStore()
const settingsStore = useSettingsStore()
const userStore = useUserStore()
const showWrongList = ref(false)

// 个人页称号：读最近打开册的快照；无记录时显示最基础一级
const DEFAULT_TITLE = {
  label: getVolumeLabel('history', 'upper'),
  title: getVolumeTitle(0, 0),
  stars: 0,
  maxStars: 0
}
const volumeTitleState = ref(getLastVolumeTitle() || DEFAULT_TITLE)
const refreshVolumeTitle = () => {
  volumeTitleState.value = getLastVolumeTitle() || DEFAULT_TITLE
}
onShow(refreshVolumeTitle)

// 知识图鉴：纯派生计数，不写存档
const atlasCollected = computed(() => countAtlasCollected(store.levelProgress))
const openKnowledgeAtlas = () => {
  uni.navigateTo({ url: '/packageQuiz/knowledge-atlas/knowledge-atlas' })
}

// 错题按课次分组，供本课重练；同课次连续排列
const wrongGroups = computed(() => {
  const groups = []
  const map = new Map()
  store.wrongQuestions.forEach(q => {
    const key = (q.tags && q.tags[0]) || '其他'
    if (!map.has(key)) {
      map.set(key, [])
      groups.push(key)
    }
    map.get(key).push(q)
  })
  return groups.map(chapter => ({ chapter, questions: map.get(chapter) }))
})

// 设置
const questionCount = ref(10)
const difficulty = ref(0)
const questionType = ref('')
const useAdaptive = ref(false)

// 导入
const showImportPanel = ref(false)
const importText = ref('')

// 统计
const showStatsPanel = ref(false)

// ==================== 账号同步（账号由管理员发放） ====================
// #ifdef H5 || MP-WEIXIN
const syncState = ref({ loggedIn: false, user: null, lastSyncAt: null, pending: [], lastError: null })
let unsubscribeSync = null

const account = ref('')
const password = ref('')
const formError = ref('')
const submitting = ref(false)

const lastSyncText = computed(() => {
  if (!syncState.value.lastSyncAt) return '尚未同步'
  const d = new Date(syncState.value.lastSyncAt)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`
})

const onSubmit = async () => {
  if (submitting.value) return
  formError.value = ''
  if (!account.value) {
    formError.value = '请填写账号'
    return
  }
  if (!password.value) {
    formError.value = '请填写密码'
    return
  }
  submitting.value = true
  const r = await signIn(account.value, password.value)
  submitting.value = false

  if (!r.success) {
    formError.value = r.error || '登录失败'
    return
  }
  password.value = ''
  uni.showToast({ title: '登录成功', icon: 'success' })
}

const onSyncNow = async () => {
  const r = await syncNow()
  uni.showToast({ title: r.success ? '同步完成' : (r.error || '同步失败'), icon: 'none' })
}

const onSignOut = () => {
  uni.showModal({
    title: '退出登录',
    content: '退出后将停止云端同步，本地数据仍可正常使用。确定退出吗？',
    success: async (res) => {
      if (res.confirm) await signOut()
    }
  })
}
// #endif

onMounted(() => {
  questionCount.value = store.questionCount || 10
  difficulty.value = store.difficulty || 0
  questionType.value = store.questionType || ''
  useAdaptive.value = store.useAdaptive || false
  // #ifdef H5 || MP-WEIXIN
  syncState.value = getSyncState()
  unsubscribeSync = onSyncStateChange((s) => { syncState.value = s })
  // #endif
})

onUnmounted(() => {
  // #ifdef H5 || MP-WEIXIN
  if (unsubscribeSync) unsubscribeSync()
  // #endif
})

const expPercent = computed(() => {
  const needed = store.expNeededForNextLevel(store.user.level)
  const base = store.expAtCurrentLevel(store.user.level)
  const current = store.user.exp - base
  return Math.min(Math.round((current / needed) * 100), 100)
})

// 最近7天答题统计
const last7Days = computed(() => {
  const days = []
  const today = new Date()
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const dateStr = d.toISOString().split('T')[0]
    const count = store.answerHistory.filter(h => {
      const hDate = new Date(h.timestamp).toISOString().split('T')[0]
      return hDate === dateStr
    }).length
    days.push({
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      count,
      percent: Math.min(100, count * 10)
    })
  }
  return days
})

const typeLabel = (type) => typeNames[type] || type

const saveSettings = () => {
  settingsStore.updateSettings({
    questionCount: questionCount.value,
    difficulty: difficulty.value,
    questionType: questionType.value,
    useAdaptive: useAdaptive.value
  })
}

const showWrongQuestions = () => { showWrongList.value = true }

const formatAnswer = (question) => {
  if (question.type === 'choice') {
    const labels = ['A', 'B', 'C', 'D', 'E', 'F']
    if (question.answer >= labels.length) {
      return String(question.answer)
    }
    return `${labels[question.answer]}. ${question.options[question.answer] || ''}`
  } else if (question.type === 'fill') {
    return Array.isArray(question.answer) ? question.answer.join(' / ') : String(question.answer)
  } else if (question.type === 'judge') {
    return question.answer ? '正确' : '错误'
  }
  return '-'
}

const removeWrongQuestion = (questionId) => {
  store.wrongQuestions = store.wrongQuestions.filter(q => q.id !== questionId)
  if (store.wrongReplayStreaks) delete store.wrongReplayStreaks[questionId]
  store.saveToStorage()
}

// 标记已掌握：移出错题本并持久化，之后答错同一题会自动退出已掌握名单
const markMastered = (question) => {
  if (!question || !question.id) return
  store.markQuestionMastered(question.id)
  uni.showToast({ title: '已移出错题本', icon: 'success', duration: 1200 })
}

const clearWrongQuestions = () => {
  if (store.wrongQuestions.length === 0) return
  uni.showModal({
    title: '确认清除',
    content: '确定要清除全部错题记录吗？',
    success: (res) => {
      if (res.confirm) {
        store.wrongQuestions = []
        store.wrongReplayStreaks = {}
        store.saveToStorage()
      }
    }
  })
}

const startWrongPractice = (group) => {
  if (store.wrongQuestions.length === 0) return
  showWrongList.value = false
  store.resetGame()
  const chapterTag = group && group.chapter ? group.chapter : ''
  const params = ['mode=wrong']
  if (chapterTag) params.push('chapter=' + encodeURIComponent(chapterTag))
  uni.navigateTo({ url: '/packageQuiz/game/game?' + params.join('&') })
}

// ==================== 数据管理 ====================

const exportData = () => {
  const result = dataManager.exportToFile()
  if (result.success) {
    uni.showModal({
      title: '备份成功',
      content: `文件已保存：${result.fileName || result.filePath}\n请妥善保管备份文件，可用于数据恢复或换机迁移。`,
      showCancel: false
    })
  } else {
    uni.showToast({ title: '导出失败：' + result.error, icon: 'none' })
  }
}

const showImportDialog = () => {
  importText.value = ''
  showImportPanel.value = true
}

const doImport = (merge) => {
  if (!importText.value.trim()) {
    uni.showToast({ title: '请输入备份数据', icon: 'none' })
    return
  }
  try {
    const data = JSON.parse(importText.value.trim())
    uni.showModal({
      title: merge ? '确认合并导入' : '确认覆盖导入',
      content: merge ? '合并模式：保留本地数据，导入数据补充' : '覆盖模式：将完全替换当前所有数据',
      success: (res) => {
        if (res.confirm) {
          const result = dataManager.importFromData(data, { merge })
          if (result.success) {
            // 重新加载所有 store
            store.loadFromStorage()
            userStore.loadFromStorage()
            uni.showToast({ title: '导入成功，请重启应用', icon: 'success' })
            showImportPanel.value = false
          } else {
            uni.showToast({ title: '导入失败：' + result.error, icon: 'none' })
          }
        }
      }
    })
  } catch (e) {
    uni.showToast({ title: '数据格式错误', icon: 'none' })
  }
}

const showDataStats = () => {
  showStatsPanel.value = true
}

// ===== 调试模式 =====
var DEBUG_PASSWORD = '123'
var showDebugDialog = ref(false)
var debugPassword = ref('')

var isDebugMode = computed(function() {
  return store.isDebugMode
})

var debugDateStr = computed(function() {
  return store.getTodayStr()
})

function showDebugInput() {
  if (isDebugMode.value) return
  debugPassword.value = ''
  showDebugDialog.value = true
}

function cancelDebug() {
  showDebugDialog.value = false
  debugPassword.value = ''
}

function verifyDebugPassword() {
  if (debugPassword.value === DEBUG_PASSWORD) {
    store.enterDebugMode()
    showDebugDialog.value = false
    debugPassword.value = ''
    uni.showToast({ title: '已进入调试模式', icon: 'none' })
  } else {
    uni.showToast({ title: '密码错误', icon: 'none' })
  }
}

function advanceOneDay() {
  _advanceDays(1)
}

function advanceSevenDays() {
  _advanceDays(7)
}

function _advanceDays(days) {
  store.advanceDebugDays(days)

  var plans = store.bookPlans || {}
  var hasPlan = false
  for (var bookId in plans) {
    var plan = plans[bookId]
    if (!plan) continue
    hasPlan = true

    var nextDateStr = store.getTodayStr()

    if (plan.todayDate && plan.todayDate !== nextDateStr) {
      if (plan.todayNewPoints && plan.todayNewPoints.length > 0) {
        plan.yesterdayNewPoints = plan.todayNewPoints.slice()
      } else {
        plan.yesterdayNewPoints = []
      }
      plan.todayNewPoints = []
    }

    plan.todayDate = nextDateStr
    plan.todayCompleted = 0
    plan.todayNewCompleted = 0
    plan.todayReviewCompleted = 0
    plan.extraToday = 0
  }
  if (hasPlan) {
    store.bookPlans = plans
    store.saveToStorage()
  }

  uni.showToast({ title: '已过' + days + '天：' + debugDateStr.value, icon: 'none' })
}

function exitDebugMode() {
  store.exitDebugMode()
  uni.showToast({ title: '已退出调试模式', icon: 'none' })
}
</script>

<style lang="scss" scoped>
.profile { min-height: 100vh; background: $c-bg; padding-bottom: $spr-64; }

.user-card {
  background: $c-brand;
  padding: $spr-64 $spr-40; text-align: center; color: $c-white;
}
.avatar-section { margin-bottom: $spr-32; }
.avatar-icon { font-size: 160rpx; }
.user-name { font-size: $fsr-48; font-weight: bold; display: block; margin-bottom: $spr-16; }
.user-level { font-size: $fsr-32; color: $c-white; display: block; margin-bottom: $spr-40; }
.exp-section { max-width: 300rpx; margin: 0 auto; }
.exp-bar { height: 20rpx; background: rgba(255,255,255,0.3); border-radius: $rr-pill; overflow: hidden; margin-bottom: $spr-16; }
.exp-fill { height: 100%; background: $grad-brand; border-radius: $rr-pill; transition: width $motion-slow ease; }
.exp-text { font-size: $fsr-28; color: $c-white; }
.study-stats { margin-top: $spr-24; display: flex; justify-content: center; gap: $spr-32; }
.stat-item { font-size: $fsr-28; color: $c-white; }

.title-card {
  background: $c-white; margin: $spr-40; padding: $spr-32;
  border-radius: $rr-32; box-shadow: $shadow-1;
}
.title-main { display: flex; align-items: center; justify-content: space-between; }
.title-name { font-size: $fsr-40; font-weight: bold; color: $c-brand; }
.title-meta { display: flex; flex-direction: column; align-items: flex-end; gap: $spr-8; }
.title-book { font-size: $fsr-28; color: $c-gray-500; }
.title-stars { font-size: $fsr-24; color: $c-gray-500; }

.resources-card {
  display: flex; justify-content: space-around;
  background: $c-white; margin: $spr-40; padding: $spr-32;
  border-radius: $rr-32; box-shadow: $shadow-1;
}
.resource-item { text-align: center; }
.resource-icon { font-size: $fsr-48; display: block; width: 48rpx; height: 48rpx; margin: 0 auto; color: $c-warning-text; }
.resource-icon-star { color: $c-warning; }
.resource-value { font-size: $fsr-40; font-weight: bold; color: $c-gray-900; display: block; margin: $spr-8 0; }
.resource-label { font-size: $fsr-24; color: $c-gray-500; }

.settings-card {
  background: $c-white; margin: $spr-40; padding: $spr-32;
  border-radius: $rr-32; box-shadow: $shadow-1;
}
.card-title { font-size: $fsr-32; font-weight: bold; color: $c-gray-900; margin-bottom: $spr-24; display: block; }
.settings-list { display: flex; flex-direction: column; gap: $spr-24; }
.setting-item { display: flex; flex-direction: column; gap: $spr-24; }
.setting-label { font-size: $fsr-28; color: $c-gray-500; }
.radio-group { display: flex; gap: $spr-16; flex-wrap: wrap; }
.radio-item {
  padding: $spr-24 $spr-48; border-radius: $rr-pill;
  background: $c-gray-100; color: $c-gray-500; font-size: $fsr-28;
  transition: all $motion-base;
}
.radio-item.active { background: $c-brand; color: $c-white; }
.checkbox-row { display: flex; align-items: center; gap: $spr-24; }
.checkbox-icon { font-size: $fsr-32; }
.checkbox-text { font-size: $fsr-28; color: $c-gray-900; }
.setting-hint { font-size: $fsr-24; color: $c-gray-500; margin-left: 44rpx; }

.menu-section {
  background: $c-white; margin: $spr-40; padding: $spr-24 $spr-32;
  border-radius: $rr-32; box-shadow: $shadow-1;
}
.section-title { font-size: $fsr-32; font-weight: bold; color: $c-gray-900; margin-bottom: $spr-16; display: block; }
.menu-item {
  display: flex; align-items: center; padding: $spr-24 0;
  border-bottom: 1rpx solid $c-gray-100;
}
.menu-item:last-child { border-bottom: none; }
.menu-item.disabled { opacity: 0.4; }
.menu-icon-text { font-size: $fsr-36; margin-right: $spr-40; width: 48rpx; height: 48rpx; text-align: center; color: $c-gray-600; }
.menu-text { flex: 1; font-size: $fsr-32; color: $c-gray-900; }
.menu-badge {
  background: $c-error-text; color: $c-white; font-size: $fsr-24;
  padding: 4rpx 14rpx; border-radius: $rr-pill; margin-right: $spr-16;
}
.atlas-badge { background: $c-brand; }
.menu-arrow { font-size: $fsr-28; color: $c-gray-300; }

/* 弹窗 */
.popup-mask { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); z-index: 999; }
.popup-bottom {
  position: absolute; bottom: 0; left: 0; right: 0;
  background: $c-white; border-radius: $rr-32 $rr-32 0 0;
  max-height: 80vh;
}
.popup-header {
  display: flex; align-items: center; padding: $spr-32;
  border-bottom: 1rpx solid $c-gray-100;
}
.popup-title { flex: 1; font-size: $fsr-32; font-weight: bold; color: $c-gray-900; }
.practice-btn { color: $c-brand; font-size: $fsr-28; margin-right: $spr-24; }
.close-btn { font-size: $fsr-32; color: $c-gray-500; padding: $spr-8; }
.wrong-scroll { max-height: 60vh; padding: $spr-24; }
.empty-state { padding: $spr-16 0; }
.wrong-group { margin-bottom: $spr-40; }
.wrong-group-header { display: flex; justify-content: space-between; align-items: center; margin: $spr-24 0; }
.wrong-group-title { font-size: $fsr-28; color: $c-gray-600; font-weight: bold; }
.wrong-item { background: $c-gray-50; border-radius: $rr-24; padding: $spr-24; margin-bottom: $spr-16; }
.wrong-item-header { display: flex; justify-content: space-between; margin-bottom: $spr-24; }
.wrong-type-tag { font-size: $fsr-24; padding: 4rpx 12rpx; border-radius: $rr-16; }
.wrong-type-tag.choice { background: $c-brand-soft; color: $c-brand; }
.wrong-type-tag.judge { background: $c-warning-bg; color: $c-warning-text; }
.wrong-type-tag.fill { background: $c-success-bg; color: $c-success-text; }
.delete-btn { color: $c-error-text; font-size: $fsr-28; padding: 4rpx 12rpx; }
.wrong-question { font-size: $fsr-28; color: $c-gray-900; display: block; margin-bottom: $spr-24; line-height: 1.5; }
.wrong-answer { font-size: $fsr-28; color: $c-success-text; display: block; margin-bottom: $spr-8; }
.wrong-explanation { font-size: $fsr-24; color: $c-gray-500; display: block; line-height: 1.4; }
.wrong-item-actions { display: flex; justify-content: space-between; align-items: center; margin-top: $spr-16; }
.streak-info { font-size: $fsr-24; color: $c-gray-500; }
.master-btn {
  font-size: $fsr-24; color: $c-success-text; padding: 6rpx $spr-40;
  border: 1px solid $c-success-text; border-radius: $rr-pill;
}

/* 导入 */
.import-content { padding: $spr-24; }
.import-textarea {
  width: 100%; height: 300rpx; border: 1rpx solid $c-gray-300;
  border-radius: $rr-24; padding: $spr-16; font-size: $fsr-24;
  box-sizing: border-box;
}
.import-btns { display: flex; gap: $spr-24; margin-top: $spr-24; }
.import-btn { flex: 1; text-align: center; padding: $spr-24; border-radius: $rr-24; font-size: $fsr-28; }
.import-btn.merge { background: $c-brand; color: $c-white; }
.import-btn.replace { background: $c-error-text; color: $c-white; }

/* 统计 */
.stats-scroll { max-height: 70vh; padding: $spr-24; }
.stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: $spr-16; margin-bottom: $spr-32; }
.stat-card { background: $c-gray-50; border-radius: $rr-24; padding: $spr-24; text-align: center; }
.stat-num { font-size: $fsr-40; font-weight: bold; color: $c-brand; display: block; }
.stat-label { font-size: $fsr-24; color: $c-gray-500; margin-top: $spr-8; display: block; }
.stats-detail { margin-top: $spr-24; }
.detail-title { font-size: $fsr-28; font-weight: bold; color: $c-gray-900; margin-bottom: $spr-16; display: block; }
.trend-bars { display: flex; align-items: flex-end; justify-content: space-around; height: 200rpx; }
.trend-bar { display: flex; flex-direction: column; align-items: center; flex: 1; }
.trend-fill { width: 40rpx; background: $grad-brand-diag; border-radius: $rr-16 $rr-16 0 0; min-height: 4rpx; }
.trend-label { font-size: $fsr-24; color: $c-gray-500; margin-top: $spr-8; }

/* 调试 */
.debug-panel { background: $c-white; margin: $spr-40; padding: $spr-24; border-radius: $rr-32; }
.debug-panel-title { font-size: $fsr-28; font-weight: bold; color: $c-gray-900; margin-bottom: $spr-16; display: block; }
.debug-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: $spr-16; }
.debug-label { font-size: $fsr-28; color: $c-gray-500; }
.btn-debug { background: $c-brand; color: $c-white; padding: $spr-24 $spr-48; border-radius: $rr-16; }
.btn-debug-exit { background: $c-error-text; }
.btn-debug-text { font-size: $fsr-28; }
.debug-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 9999; }
.debug-dialog { background: $c-white; border-radius: $rr-32; padding: $spr-40; width: 80%; max-width: 500rpx; }
.debug-dialog-title { font-size: $fsr-32; font-weight: bold; text-align: center; margin-bottom: $spr-24; display: block; }
.debug-dialog-input { border: 1rpx solid $c-gray-300; border-radius: $rr-16; padding: $spr-16; font-size: $fsr-28; margin-bottom: $spr-24; }
.debug-dialog-btns { display: flex; gap: $spr-24; }
.debug-dialog-btn { flex: 1; text-align: center; padding: $spr-40; border-radius: $rr-16; }
.debug-dialog-btn.cancel { background: $c-gray-100; color: $c-gray-500; }
.debug-dialog-btn.confirm { background: $c-brand; color: $c-white; }
.debug-dialog-btn-text { font-size: $fsr-28; }

/* 云同步 */
.cloud-login { display: flex; flex-direction: column; gap: $spr-40; }
.cloud-hint { font-size: $fsr-24; color: $c-gray-500; line-height: 1.5; }
.cloud-footnote { font-size: $fsr-24; color: $c-gray-500; line-height: 1.5; }
.cloud-login-btns { display: flex; gap: $spr-40; }
.cloud-btn { flex: 1; text-align: center; padding: $spr-40 0; border-radius: $rr-24; }
.cloud-btn.wechat { background: $c-success-text; }
.cloud-btn.phone { background: $c-brand; }
.cloud-btn.sync { background: $c-brand; }
.cloud-btn.logout { background: $c-gray-100; }
.cloud-btn-text { font-size: $fsr-28; color: $c-white; }
.cloud-btn.logout .cloud-btn-text { color: $c-gray-500; }
.cloud-logged { display: flex; flex-direction: column; gap: $spr-16; }
.cloud-status-row { display: flex; justify-content: space-between; align-items: center; }
.cloud-status-label { font-size: $fsr-28; color: $c-gray-500; }
.cloud-status-value { font-size: $fsr-28; color: $c-gray-900; }
.cloud-error { font-size: $fsr-24; color: $c-error-text; margin-top: $spr-24; display: block; }

/* 账号表单 */
.cloud-form { display: flex; flex-direction: column; gap: $spr-40; }
.field { display: flex; flex-direction: column; gap: $spr-16; }
.field-label { font-size: $fsr-28; color: $c-gray-500; }
.field-input {
  border: 1rpx solid $c-gray-200;
  border-radius: $rr-24;
  padding: $spr-40 $spr-24;
  font-size: $fsr-28;
  background: $c-gray-50;
  box-sizing: border-box;
  width: 100%;
  height: 84rpx;
  line-height: 44rpx;
}
.code-row { display: flex; gap: $spr-16; align-items: center; }
.code-input { flex: 1; }
.code-btn {
  background: $c-brand; padding: $spr-40 $spr-48; border-radius: $rr-24;
  min-width: 180rpx; text-align: center; flex-shrink: 0;
}
.code-btn.disabled { background: $c-gray-300; }
.code-btn-text { font-size: $fsr-28; color: $c-white; }
.field-error { font-size: $fsr-24; color: $c-error-text; line-height: 1.4; }
.cloud-submit {
  background: $c-brand;
  border-radius: $rr-24; padding: $spr-24 0; text-align: center;
}
.cloud-submit.disabled { opacity: 0.6; }
.cloud-submit-text { font-size: $fsr-32; color: $c-white; font-weight: 600; }
.cloud-switch { font-size: $fsr-24; color: $c-brand; text-align: center; padding: $spr-8 0; }
</style>
