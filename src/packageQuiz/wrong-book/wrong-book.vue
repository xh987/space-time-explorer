<template>
  <view class="page">
    <view class="hero">
      <text class="hero-title">错题本</text>
      <text class="hero-sub">原题 + 同类变式都答对才移出；再错自动回炉</text>
    </view>

    <view class="counts">
      <view class="count-item">
        <text class="count-num">{{ counts.mastered }}</text>
        <text class="count-label">已掌握</text>
      </view>
      <view class="count-item">
        <text class="count-num due">{{ counts.due }}</text>
        <text class="count-label">待复习</text>
      </view>
      <view class="count-item">
        <text class="count-num stubborn">{{ counts.stubborn }}</text>
        <text class="count-label">顽固</text>
      </view>
    </view>

    <view class="actions">
      <view class="action-btn primary" :class="{ disabled: counts.due === 0 }" @tap="startReview('due')">
        <text class="action-title">开始复习</text>
        <text class="action-desc">{{ counts.due > 0 ? '最多 ' + Math.min(counts.due * 2, REVIEW_SESSION_LIMIT) + ' 题 · 原题+变式' : '今日没有到期题' }}</text>
      </view>
      <view class="action-btn" :class="{ disabled: stubbornAvailable === 0 }" @tap="startReview('stubborn')">
        <text class="action-title">顽固强化</text>
        <text class="action-desc">{{ stubbornDesc }}</text>
      </view>
    </view>

    <view class="weak-entry" @tap="goWeakPoints">
      <view class="weak-entry-main">
        <text class="weak-entry-title">🎯 薄弱点重练</text>
        <text class="weak-entry-desc">按知识点错误率排序，从错得最多的知识点抽一轮</text>
      </view>
      <text class="weak-entry-arrow">›</text>
    </view>

    <view class="filters">
      <text
        v-for="tab in tabs"
        :key="tab.key"
        class="filter"
        :class="{ active: filter === tab.key }"
        @tap="filter = tab.key"
      >{{ tab.label }}</text>
    </view>

    <view class="chip-row">
      <text
        v-for="item in subjectOptions"
        :key="item.value"
        class="chip"
        :class="{ active: subjectFilter === item.value }"
        @tap="selectSubject(item.value)"
      >{{ item.label }}</text>
    </view>
    <view v-if="volumeOptions.length > 1" class="chip-row">
      <text
        v-for="item in volumeOptions"
        :key="item.value"
        class="chip"
        :class="{ active: volumeFilter === item.value }"
        @tap="selectVolume(item.value)"
      >{{ item.label }}</text>
    </view>
    <view v-if="lessonOptions.length > 1" class="chip-row">
      <text
        v-for="item in lessonOptions"
        :key="item.value"
        class="chip"
        :class="{ active: lessonFilter === item.value }"
        @tap="lessonFilter = item.value"
      >{{ item.label }}</text>
    </view>
    <view class="search-row">
      <input
        v-model="keyword"
        class="search-input"
        placeholder="搜知识点 / 题干"
        confirm-type="search"
      />
      <text v-if="keyword" class="search-clear" @tap="keyword = ''">清除</text>
    </view>

    <view v-if="loading" class="empty">
      <text class="empty-title">正在读取错题…</text>
    </view>
    <view v-else-if="visible.length === 0" class="empty">
      <text class="empty-emoji">📭</text>
      <text class="empty-title">{{ emptyTitle }}</text>
      <text class="empty-desc">{{ emptyDesc }}</text>
    </view>
    <view v-else class="list">
      <view v-for="item in visible" :key="item.key" class="row">
        <view class="row-head">
          <text class="row-book">{{ item.subjectName }} · {{ item.volumeName }}</text>
          <text class="row-type">{{ item.typeName }}</text>
          <text v-if="item.stubborn" class="row-stubborn">顽固</text>
          <text v-if="item.mastered" class="row-mastered">已掌握</text>
        </view>
        <text class="row-lesson">{{ item.lessonName }}<text v-if="item.pointName"> · {{ item.pointName }}</text></text>
        <text class="row-stem">{{ item.content || '题目内容待加载（题库里找不到原文）' }}</text>

        <view v-if="item.missing" class="row-missing">
          <text class="row-missing-text">题库已更新，这道题（{{ item.questionId }}）的原文找不到了。记录会保留，不影响其他错题。</text>
          <text class="row-missing-action" @tap="removeMissing(item)">移出错题本</text>
        </view>
        <template v-else>
          <view class="row-answers">
            <text class="row-answer wrong">你选了：{{ item.lastAnswerText || '未记录（换设备/旧记录）' }}</text>
            <text class="row-answer correct">正确答案：{{ item.answerText || '—' }}</text>
          </view>
          <view v-if="item.explanation" class="row-explanation">
            <text class="row-explanation-title">解析</text>
            <text class="row-explanation-text">{{ item.explanation }}</text>
          </view>
        </template>

        <view v-if="item.prereq" class="row-prereq" @tap="goPrereq(item)">
          <view class="row-prereq-main">
            <view class="row-prereq-top">
              <text class="row-prereq-text">前置：{{ item.prereq.chapterTag }}</text>
              <text class="row-prereq-name">{{ item.prereq.name }}</text>
            </view>
            <text v-if="item.prereq.mastery" class="row-prereq-mastery">要能说清：{{ item.prereq.mastery }}</text>
          </view>
          <text class="row-prereq-arrow">›</text>
        </view>

        <view class="row-foot">
          <text class="row-wrong">错 {{ item.w }} 次</text>
          <text v-if="item.lastWrongDate" class="row-last">最近 {{ item.lastWrongDate }}</text>
          <text class="row-diff">{{ item.difficultyName }}</text>
          <text class="row-progress">{{ progressText(item) }}</text>
          <text class="row-next">{{ nextText(item) }}</text>
        </view>
        <view class="row-actions">
          <text class="redo-btn" :class="{ disabled: item.missing }" @tap="openRedo(item)">重做这道题</text>
          <text v-if="item.correctNote" class="redo-note">{{ item.correctNote }}</text>
        </view>
      </view>
    </view>

    <view class="back" @tap="goBack">返回</view>

    <!-- 单题重做：覆盖层内完成作答与反馈，不改动正常答题流程 -->
    <view v-if="redoItem" class="redo-mask" @tap="closeRedo">
      <view class="redo-card" @tap.stop>
        <view class="redo-head">
          <view class="redo-head-main">
            <text class="redo-title">重做这道题</text>
            <text class="redo-sub">{{ redoItem.subjectName }} · {{ redoItem.volumeName }} · {{ redoItem.lessonName }}</text>
          </view>
          <text class="redo-close" @tap="closeRedo">✕</text>
        </view>

        <text class="redo-stem">{{ redoQuestion.content }}</text>
        <text v-if="redoItem.pointName" class="redo-point">知识点：{{ redoItem.pointName }}</text>

        <view v-if="redoQuestion.type === 'choice' && redoOptions.length" class="redo-options">
          <view
            v-for="(option, index) in redoOptions"
            :key="index"
            class="redo-option"
            :class="redoOptionClass(index)"
            @tap="selectRedoOption(index)"
          >
            <text class="redo-option-label">{{ ['A', 'B', 'C', 'D'][index] }}</text>
            <text class="redo-option-text">{{ option }}</text>
            <text v-if="redoResult && index === redoCorrectIndex" class="redo-option-icon">✓</text>
            <text v-if="redoResult && redoSelected === index && index !== redoCorrectIndex" class="redo-option-icon wrong">✗</text>
          </view>
        </view>

        <view v-else-if="redoQuestion.type === 'judge'" class="redo-options">
          <view
            v-for="(label, index) in ['正确', '错误']"
            :key="index"
            class="redo-option"
            :class="redoJudgeClass(index)"
            @tap="selectRedoOption(index)"
          >
            <text class="redo-option-text">{{ label }}</text>
          </view>
        </view>

        <view v-else class="redo-fill">
          <input v-model="redoFill" class="redo-input" placeholder="请输入答案" :disabled="!!redoResult" @confirm="submitRedoFill" />
          <text v-if="!redoResult" class="redo-submit" @tap="submitRedoFill">提交</text>
        </view>

        <view v-if="redoResult" class="redo-result">
          <text class="redo-result-mark" :class="{ ok: redoResult.correct, bad: !redoResult.correct }">
            {{ redoResult.correct ? '✓ 回答正确' : '✗ 回答错误' }}
          </text>
          <text class="redo-result-line">你选了：{{ redoResult.userText || '未作答' }}</text>
          <text class="redo-result-line">正确答案：{{ redoResult.correctText || '—' }}</text>
          <text v-if="redoResult.explanation" class="redo-result-explanation">解析：{{ redoResult.explanation }}</text>
          <text v-if="redoResult.correct" class="redo-result-tip">本次答对已计入该题正确率；移出错题本仍需复习里原题 + 变式都通过。</text>
          <text v-else class="redo-result-tip">本次答错已记入错题次数与最近错题时间。</text>
        </view>

        <view v-if="!redoResult" class="redo-foot">
          <text class="redo-tip">选择答案后立即判分，答错会累计错题次数。</text>
        </view>
        <view v-else class="redo-foot">
          <text class="redo-done" @tap="closeRedo">完成</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { loadQuestionsBySubject } from '../quizKit/questionLoader'
import {
  getWrongBookEntries,
  countWrongBook,
  getQuestionSubjectId,
  getQuestionVolumeId,
  getStubbornReviewItems,
  getQuestionAnswerText,
  getQuestionUserAnswerText,
  REVIEW_SESSION_LIMIT
} from '../../utils/reviewQueue'
import { getQuestionLesson } from '../../utils/reviewVariant'
import { getPrimaryKnowledgePoint } from '../../utils/weakPoints'
import { difficultyNames } from '../../utils/questionConfig'
import { parseQuestionLesson } from '../../utils/masteryHeat'
import { loadPrereqHint, prereqCardUrl } from '../../utils/prereq'

const store = useGameStore()

const SUBJECT_NAMES = {
  history: '历史',
  morality: '道德与法治',
  geography: '地理',
  biology: '生物',
  chemistry: '化学'
}

const TYPE_NAMES = { choice: '选择', judge: '判断', fill: '填空' }
const GRADE_NAMES = { 7: '七', 8: '八', 9: '九' }

const tabs = [
  { key: 'all', label: '全部' },
  { key: 'due', label: '待复习' },
  { key: 'stubborn', label: '顽固' },
  { key: 'mastered', label: '已掌握' }
]

const filter = ref('all')
const subjectFilter = ref('all')
const volumeFilter = ref('all')
const lessonFilter = ref('all')
const keyword = ref('')
const loading = ref(true)
const counts = ref({ mastered: 0, due: 0, stubborn: 0, total: 0 })
// 顽固池当日可出题数：已扣掉单题每日 2 次的限制，入口题量按它算
const stubbornAvailable = ref(0)
const stubbornDesc = computed(() => {
  if (counts.value.stubborn === 0) return '暂无顽固错题'
  if (stubbornAvailable.value === 0) return '今日顽固题已达上限，明天再来'
  return '最多 ' + Math.min(stubbornAvailable.value * 2, REVIEW_SESSION_LIMIT) + ' 题 · 错 3 次以上'
})
const items = ref([])

const today = store.getTodayStr()

function volumeName(volumeId) {
  const matched = /grade(\d)-(complete|lower|upper)/.exec(String(volumeId || ''))
  if (!matched) return volumeId || '未分册'
  const term = matched[2] === 'lower' ? '下册' : '上册'
  return `${GRADE_NAMES[matched[1]] || matched[1]}年级${term}`
}

function subjectName(subjectId) {
  return SUBJECT_NAMES[subjectId] || (subjectId ? subjectId : '未分科')
}

function progressText(item) {
  if (item.mastered) return '原题 ✓ · 变式 ✓'
  return `原题 ${item.o ? '✓' : '—'} · 变式 ${item.vr ? '✓' : '—'}`
}

function nextText(item) {
  if (item.mastered) return '已移出'
  if (!item.nextDate) return '待安排'
  if (item.nextDate <= today) return '今日到期'
  return `下次 ${item.nextDate}`
}

function passSubjectFilter(item) {
  return subjectFilter.value === 'all' || item.subjectName === subjectFilter.value
}

function passVolumeFilter(item) {
  return volumeFilter.value === 'all' || item.volumeId === volumeFilter.value
}

function passLessonFilter(item) {
  return lessonFilter.value === 'all' || item.lessonName === lessonFilter.value
}

function passKeyword(item) {
  const word = String(keyword.value || '').trim()
  if (!word) return true
  const text = [item.pointName, item.lessonName, item.content, item.answerText, item.explanation].join(' ')
  return text.indexOf(word) >= 0
}

const statusFiltered = computed(() => {
  if (filter.value === 'due') return items.value.filter(item => !item.mastered && item.nextDate && item.nextDate <= today)
  if (filter.value === 'stubborn') return items.value.filter(item => item.stubborn)
  if (filter.value === 'mastered') return items.value.filter(item => item.mastered)
  return items.value
})

const scopedItems = computed(() => statusFiltered.value.filter(item =>
  passSubjectFilter(item) && passVolumeFilter(item) && passLessonFilter(item) && passKeyword(item)
))

const visible = computed(() => scopedItems.value)

const subjectOptions = computed(() => {
  const names = [...new Set(items.value.map(item => item.subjectName))]
  return [{ value: 'all', label: '全部科目' }, ...names.map(name => ({ value: name, label: name }))]
})

const volumeOptions = computed(() => {
  const list = items.value.filter(passSubjectFilter)
  const ids = [...new Set(list.map(item => item.volumeId).filter(Boolean))]
  if (ids.length <= 1) return [{ value: 'all', label: '全部册别' }]
  return [{ value: 'all', label: '全部册别' }, ...ids.map(id => ({ value: id, label: volumeName(id) }))]
})

const lessonOptions = computed(() => {
  const list = items.value.filter(item => passSubjectFilter(item) && passVolumeFilter(item))
  const names = [...new Set(list.map(item => item.lessonName).filter(Boolean))]
  if (names.length <= 1) return [{ value: 'all', label: '全部课' }]
  return [{ value: 'all', label: '全部课' }, ...names.map(name => ({ value: name, label: name }))]
})

const emptyTitle = computed(() => {
  if (filter.value === 'due') return '今日没有到期错题'
  if (filter.value === 'stubborn') return '暂无顽固错题'
  if (filter.value === 'mastered') return '还没有已掌握的错题'
  return '这里还没有错题'
})

const emptyDesc = computed(() => {
  if (filter.value === 'all') return '答错的题会自动进来；答对原题和同类变式后移出'
  if (filter.value === 'mastered') return '原题和同类变式都答对后会移到这里'
  return '切到「全部」可以看到所有错题，或换个科目/课筛选'
})

function selectSubject(value) {
  subjectFilter.value = value
  volumeFilter.value = 'all'
  lessonFilter.value = 'all'
}

function selectVolume(value) {
  volumeFilter.value = value
  lessonFilter.value = 'all'
}

// 筛选项变化后，已选中的册/课若不存在则回到全部，避免空列表无解释
watch([items, subjectFilter], () => {
  if (volumeFilter.value !== 'all' && !volumeOptions.value.some(item => item.value === volumeFilter.value)) {
    volumeFilter.value = 'all'
  }
})
watch([items, subjectFilter, volumeFilter], () => {
  if (lessonFilter.value !== 'all' && !lessonOptions.value.some(item => item.value === lessonFilter.value)) {
    lessonFilter.value = 'all'
  }
})

// 前置提示按需单独拉取：只读配置与卡面，不写题库/复习队列；取不到时整块前置不出现
async function attachPrereqs(list) {
  const hints = await Promise.all(
    list.map((item) => (item.cardId ? loadPrereqHint(item.cardId) : Promise.resolve(null)))
  )
  return list.map((item, index) => (
    hints[index] ? { ...item, prereq: { ...hints[index].card, mastery: hints[index].mastery } } : item
  ))
}

const buildItems = (rawList) => {
  const subjects = [...new Set(rawList.map(item => item.s || getQuestionSubjectId(item.q)).filter(Boolean))]
  return Promise.all(subjects.map(id => loadQuestionsBySubject(id)))
    .then((lists) => {
      const byId = new Map()
      lists.forEach((list) => {
        (list || []).forEach((q) => {
          if (q && q.id) byId.set(q.id, q)
        })
      })
      const snapById = new Map()
      ;(store.wrongQuestions || []).forEach((q) => {
        if (q && q.id) snapById.set(q.id, q)
      })
      // 题库正文改过而错题快照还是旧文：按 id 用题库校正快照，避免「列表新正文、快照旧正文」
      const snapKey = (q) => JSON.stringify([q && q.content, q && q.options, q && q.answer, q && q.explanation])
      let snapshotChanged = false
      const nextSnapshots = (store.wrongQuestions || []).map((q) => {
        const fresh = q && byId.get(q.id)
        if (!fresh || snapKey(fresh) === snapKey(q)) return q
        snapshotChanged = true
        return {
          ...q,
          type: fresh.type,
          content: fresh.content,
          options: fresh.options,
          answer: fresh.answer,
          explanation: fresh.explanation,
          tags: fresh.tags,
          difficulty: fresh.difficulty
        }
      })
      if (snapshotChanged) {
        store.wrongQuestions = nextSnapshots
        store.saveToStorage()
      }
      return rawList.map((raw) => {
        const fresh = byId.get(raw.q) || null
        const snapshot = snapById.get(raw.q) || null
        // 题库更新后旧题号查不到题面时，用错题快照兜底；快照也没有就显示旧题号并给「移出」出口
        const question = fresh || snapshot
        const subjectId = raw.s || getQuestionSubjectId(raw.q)
        const volumeId = raw.v || getQuestionVolumeId(raw.q)
        const lastUserAnswerText = (snapshot && snapshot.lastUserAnswerText)
          || (snapshot ? getQuestionUserAnswerText(snapshot, snapshot.lastUserAnswer) : '')
        return {
          key: raw.key,
          questionId: raw.q,
          cardId: question ? parseQuestionLesson(question.id, question.tags, question.lesson) : parseQuestionLesson(raw.q),
          subjectName: subjectName(subjectId),
          volumeId,
          volumeName: volumeName(volumeId),
          lessonName: question ? (getQuestionLesson(question) || '未分课') : '未分课',
          pointName: question ? getPrimaryKnowledgePoint(question) : '',
          typeName: question ? (TYPE_NAMES[question.type] || question.type) : '题目',
          difficultyName: question ? (difficultyNames[question.difficulty] || '未标注') : '',
          content: question ? question.content : '',
          answerText: question ? getQuestionAnswerText(question) : '',
          explanation: question ? (question.explanation || '') : '',
          lastAnswerText: lastUserAnswerText,
          lastWrongDate: raw.x || '',
          missing: !fresh,
          question,
          o: !!raw.o,
          vr: !!raw.vr,
          w: Number(raw.w) || 0,
          mastered: !!raw.g,
          stubborn: !!raw.stubborn,
          nextDate: raw.d || '',
          prereq: null,
          correctNote: ''
        }
      })
    })
    .then(attachPrereqs)
}

const refresh = () => {
  loading.value = true
  const rawList = getWrongBookEntries(store.reviewQueue, today)
  counts.value = countWrongBook(store.reviewQueue, today)
  stubbornAvailable.value = getStubbornReviewItems(store.reviewQueue, today, Infinity).length
  buildItems(rawList)
    .then((list) => {
      items.value = list
      loading.value = false
    })
    .catch(async (err) => {
      console.warn('[WrongBook] 题库读取失败，按题号展示:', err)
      const fallback = rawList.map(raw => ({
        key: raw.key,
        questionId: raw.q,
        cardId: parseQuestionLesson(raw.q),
        subjectName: subjectName(raw.s || getQuestionSubjectId(raw.q)),
        volumeId: raw.v || getQuestionVolumeId(raw.q),
        volumeName: volumeName(raw.v || getQuestionVolumeId(raw.q)),
        lessonName: '未分课',
        pointName: '',
        typeName: '题目',
        difficultyName: '',
        content: '',
        answerText: '',
        explanation: '',
        lastAnswerText: '',
        lastWrongDate: raw.x || '',
        missing: true,
        question: null,
        o: !!raw.o,
        vr: !!raw.vr,
        w: Number(raw.w) || 0,
        mastered: !!raw.g,
        stubborn: !!raw.stubborn,
        nextDate: raw.d || '',
        prereq: null,
        correctNote: ''
      }))
      items.value = await attachPrereqs(fallback)
      loading.value = false
    })
}

// 复习结束回到本页时刷新三个计数与进度
onShow(refresh)

const startReview = (pool) => {
  if (pool === 'due' && counts.value.due === 0) return
  if (pool === 'stubborn' && stubbornAvailable.value === 0) return
  const url = pool === 'stubborn'
    ? '/packageQuiz/game/game?mode=review&pool=stubborn'
    : '/packageQuiz/game/game?mode=review&pool=wrong'
  store.resetGame()
  uni.navigateTo({ url })
}

const goWeakPoints = () => {
  uni.navigateTo({ url: '/packageQuiz/weak-points/weak-points' })
}

const goPrereq = (item) => {
  const prereq = item && item.prereq
  if (!prereq) return
  uni.navigateTo({ url: prereqCardUrl(prereq) })
}

const removeMissing = (item) => {
  uni.showModal({
    title: '移出错题本？',
    content: '题库里已找不到这道题，移出后不再显示；其他错题不受影响。',
    confirmText: '移出',
    cancelText: '保留',
    success: (res) => {
      if (!res.confirm) return
      store.markQuestionMastered(item.questionId)
      refresh()
    }
  })
}

// ==================== 单题重做 ====================
const redoItem = ref(null)
const redoSelected = ref(null)
const redoFill = ref('')
const redoResult = ref(null)
const redoStartedAt = ref(0)

const redoQuestion = computed(() => (redoItem.value && redoItem.value.question) || {})
const redoOptions = computed(() => (Array.isArray(redoQuestion.value.options) ? redoQuestion.value.options : []))
const redoCorrectIndex = computed(() => {
  const q = redoQuestion.value
  if (q.type === 'judge') return q.answer === true || q.answer === 'true' || q.answer === 1 || q.answer === '正确' ? 0 : 1
  return Number(q.answer)
})

const openRedo = (item) => {
  if (!item || !item.question) {
    uni.showToast({ title: '题库已更新，找不到这道题的原文', icon: 'none' })
    return
  }
  redoItem.value = item
  redoSelected.value = null
  redoFill.value = ''
  redoResult.value = null
  redoStartedAt.value = Date.now()
}

const closeRedo = () => {
  redoItem.value = null
  redoResult.value = null
  redoSelected.value = null
  redoFill.value = ''
  refresh()
}

const redoOptionClass = (index) => {
  if (!redoResult.value) return { selected: redoSelected.value === index }
  return {
    correct: index === redoCorrectIndex.value,
    wrong: redoSelected.value === index && index !== redoCorrectIndex.value,
    dim: index !== redoCorrectIndex.value && redoSelected.value !== index
  }
}

const redoJudgeClass = (index) => {
  if (!redoResult.value) return { selected: redoSelected.value === index }
  return {
    correct: index === redoCorrectIndex.value,
    wrong: redoSelected.value === index && index !== redoCorrectIndex.value,
    dim: index !== redoCorrectIndex.value && redoSelected.value !== index
  }
}

const commitRedo = (userAnswer, isCorrect) => {
  const q = redoQuestion.value
  const timeSpent = Math.max(1, Math.round((Date.now() - redoStartedAt.value) / 1000))
  // 走正常作答入口：写题目统计、复习队列与错题次数，知识点错误率随之更新
  store.answerQuestion(isCorrect, timeSpent, q, userAnswer)
  redoResult.value = {
    correct: isCorrect,
    userText: getQuestionUserAnswerText(q, userAnswer),
    correctText: getQuestionAnswerText(q),
    explanation: q.explanation || ''
  }
  if (isCorrect) {
    const item = redoItem.value
    if (item) item.correctNote = '刚答对 · 正确率已更新'
  }
}

const selectRedoOption = (index) => {
  if (redoResult.value) return
  redoSelected.value = index
  const q = redoQuestion.value
  if (q.type === 'judge') {
    const userAns = index === 0
    const truth = redoCorrectIndex.value === 0
    commitRedo(userAns, userAns === truth)
    return
  }
  commitRedo(index, index === Number(q.answer))
}

const submitRedoFill = () => {
  if (redoResult.value) return
  const q = redoQuestion.value
  const userAns = String(redoFill.value || '').trim()
  if (!userAns) {
    uni.showToast({ title: '先写下答案', icon: 'none' })
    return
  }
  const answers = Array.isArray(q.answer) ? q.answer : [String(q.answer)]
  const normalize = (text) => String(text == null ? '' : text)
    .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/[\s\u3000]/g, '')
    .replace(/[，。、；：？！“”‘’·—…《》〈〉【】（）()［］[\]{}「」『』,.;:?!'"`~@#$%^&*_+=|\\/<>-]/g, '')
    .toLowerCase()
  const isCorrect = answers.some(ans => normalize(ans) === normalize(userAns))
  commitRedo(userAns, isCorrect)
}

const goBack = () => {
  uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/profile/profile' }) })
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 16px 16px calc(32px + env(safe-area-inset-bottom));
  background: var(--c-page);
  box-sizing: border-box;
}
.hero { margin-bottom: 14px; }
.hero-title { display: block; font-size: 22px; font-weight: bold; color: var(--c-ink); }
.hero-sub { display: block; margin-top: 4px; font-size: 12px; color: var(--c-ink-3); }
.counts {
  display: flex;
  background: var(--c-surface);
  border-radius: 14px;
  padding: 14px 0;
  margin-bottom: 12px;
}
.count-item { flex: 1; display: flex; flex-direction: column; align-items: center; }
.count-num { font-size: 24px; font-weight: bold; color: var(--c-ink); }
.count-num.due { color: var(--c-brand-ink); }
.count-num.stubborn { color: var(--c-error-text); }
.count-label { margin-top: 2px; font-size: 12px; color: var(--c-ink-3); }
.actions { display: flex; gap: 10px; margin-bottom: 10px; }
.action-btn {
  flex: 1;
  padding: 12px;
  border-radius: 12px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}
.action-btn.primary { background: var(--c-brand); border-color: var(--c-brand-ink); }
.action-btn.disabled { opacity: 0.45; }
.action-title { display: block; font-size: 14px; font-weight: bold; color: var(--c-ink); }
/* 品牌底上的白字是跨主题固定前景，不随明暗切换 */
.action-btn.primary .action-title { color: #fff; }
.action-desc { display: block; margin-top: 3px; font-size: 12px; color: var(--c-ink-3); }
.action-btn.primary .action-desc { color: rgba(255, 255, 255, 0.82); }
.weak-entry {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--c-brand-soft);
}
.weak-entry-main { flex: 1; min-width: 0; }
.weak-entry-title { display: block; font-size: 14px; font-weight: bold; color: var(--c-brand-ink); }
.weak-entry-desc { display: block; margin-top: 3px; font-size: 12px; color: var(--c-ink-3); }
.weak-entry-arrow { flex-shrink: 0; font-size: 20px; color: var(--c-brand-ink); }
.filters { display: flex; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
.filter {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 0 14px;
  border-radius: 20px;
  font-size: 12px;
  color: var(--c-ink-2);
  background: var(--c-surface);
}
.filter.active { background: var(--c-brand); color: #fff; }
.chip-row {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
  overflow-x: auto;
  white-space: nowrap;
  scrollbar-width: none;
}
.chip-row::-webkit-scrollbar { display: none; }
.chip {
  flex-shrink: 0;
  padding: 6px 12px;
  border-radius: 16px;
  font-size: 12px;
  color: var(--c-ink-2);
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}
.chip.active { background: var(--c-brand); border-color: var(--c-brand); color: #fff; }
.search-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding: 0 12px;
  height: 40px;
  border-radius: 12px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}
.search-input { flex: 1; min-width: 0; height: 40px; font-size: 13px; color: var(--c-ink); }
.search-clear { flex-shrink: 0; font-size: 12px; color: var(--c-brand-ink); }
.empty { padding: 60px 20px; text-align: center; }
.empty-emoji { display: block; font-size: 32px; margin-bottom: 8px; }
.empty-title { display: block; font-size: 15px; font-weight: bold; color: var(--c-ink-2); }
.empty-desc { display: block; margin-top: 6px; font-size: 12px; color: var(--c-ink-4); }
.list { display: flex; flex-direction: column; gap: 10px; }
.row { background: var(--c-surface); border-radius: 12px; padding: 12px 14px; }
.row-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.row-book { font-size: 12px; font-weight: bold; color: var(--c-ink-2); }
.row-type {
  font-size: 12px;
  padding: 1px 6px;
  border-radius: 8px;
  background: var(--c-surface-3);
  color: var(--c-ink-2);
}
.row-stubborn { font-size: 12px; padding: 1px 6px; border-radius: 8px; background: var(--c-error-bg); color: var(--c-error-text); }
.row-mastered { font-size: 12px; padding: 1px 6px; border-radius: 8px; background: var(--c-success-bg); color: var(--c-success-text); }
.row-lesson { display: block; margin-top: 6px; font-size: 12px; color: var(--c-ink-3); }
.row-stem {
  display: block;
  margin-top: 6px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--c-ink);
}
.row-answers {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--c-surface-2, var(--c-surface-3));
}
.row-answer { font-size: 12px; line-height: 1.5; }
.row-answer.wrong { color: var(--c-error-text); }
.row-answer.correct { color: var(--c-success-text); }
.row-explanation {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--c-brand-soft);
}
.row-explanation-title { display: block; font-size: 12px; font-weight: bold; color: var(--c-brand-ink); }
.row-explanation-text { display: block; margin-top: 3px; font-size: 12px; line-height: 1.55; color: var(--c-ink-2); }
.row-missing {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--c-error-bg);
}
.row-missing-text { display: block; font-size: 12px; line-height: 1.5; color: var(--c-error-text); }
.row-missing-action { display: inline-block; margin-top: 6px; font-size: 12px; font-weight: bold; color: var(--c-brand-ink); }
.row-prereq {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  box-sizing: border-box;
  margin-top: 8px;
  padding: 6px 12px;
  border-radius: 10px;
  background: var(--c-brand-soft);
}
.row-prereq-main { flex: 1; min-width: 0; }
.row-prereq-top { display: flex; align-items: center; gap: 8px; min-width: 0; }
.row-prereq-text {
  flex-shrink: 0;
  font-size: 12px;
  font-weight: bold;
  color: var(--c-brand-ink);
}
.row-prereq-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--c-ink-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.row-prereq-mastery {
  display: -webkit-box;
  margin-top: 3px;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.45;
  color: var(--c-ink-3);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.row-prereq-arrow {
  flex-shrink: 0;
  font-size: 16px;
  line-height: 1;
  color: var(--c-brand-ink);
}
.row-prereq:active { opacity: 0.82; }
.row-foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--c-line);
  font-size: 12px;
  color: var(--c-ink-3);
}
.row-wrong { color: var(--c-error-text); }
.row-last { color: var(--c-ink-3); }
.row-progress { color: var(--c-success-text); }
.row-next { margin-left: auto; color: var(--c-brand-ink); }
.row-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
}
.redo-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  padding: 0 14px;
  border-radius: 17px;
  font-size: 12px;
  font-weight: bold;
  color: var(--c-brand-ink);
  background: var(--c-brand-soft);
}
.redo-btn.disabled { opacity: 0.45; }
.redo-note { font-size: 12px; color: var(--c-success-text); }
.back {
  margin-top: 20px;
  height: 42px;
  line-height: 42px;
  text-align: center;
  border-radius: 12px;
  background: var(--c-surface);
  color: var(--c-ink-2);
  font-size: 14px;
}

/* 单题重做覆盖层 */
.redo-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: flex-end;
  background: rgba(0, 0, 0, 0.45);
}
.redo-card {
  width: 100%;
  max-height: 88vh;
  overflow-y: auto;
  padding: 16px 16px calc(18px + env(safe-area-inset-bottom));
  border-radius: 18px 18px 0 0;
  background: var(--c-surface);
  box-sizing: border-box;
}
.redo-head { display: flex; align-items: flex-start; gap: 10px; }
.redo-head-main { flex: 1; min-width: 0; }
.redo-title { display: block; font-size: 17px; font-weight: bold; color: var(--c-ink); }
.redo-sub { display: block; margin-top: 3px; font-size: 12px; color: var(--c-ink-3); }
.redo-close { flex-shrink: 0; padding: 4px 6px; font-size: 16px; color: var(--c-ink-3); }
.redo-stem { display: block; margin-top: 14px; font-size: 15px; line-height: 1.6; color: var(--c-ink); }
.redo-point { display: block; margin-top: 6px; font-size: 12px; color: var(--c-brand-ink); }
.redo-options { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
.redo-option {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2, var(--c-surface-3));
}
.redo-option.selected { border-color: var(--c-brand); background: var(--c-brand-soft); }
.redo-option.correct { border-color: var(--c-success-text); background: var(--c-success-bg); }
.redo-option.wrong { border-color: var(--c-error-text); background: var(--c-error-bg); }
.redo-option.dim { opacity: 0.55; }
.redo-option-label { flex-shrink: 0; font-size: 12px; font-weight: bold; color: var(--c-ink-3); }
.redo-option-text { flex: 1; min-width: 0; font-size: 13px; line-height: 1.45; color: var(--c-ink); }
.redo-option-icon { flex-shrink: 0; font-size: 15px; font-weight: bold; color: var(--c-success-text); }
.redo-option-icon.wrong { color: var(--c-error-text); }
.redo-fill { display: flex; align-items: center; gap: 8px; margin-top: 14px; }
.redo-input {
  flex: 1;
  min-width: 0;
  height: 42px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2, var(--c-surface-3));
  font-size: 13px;
  color: var(--c-ink);
}
.redo-submit {
  flex-shrink: 0;
  padding: 0 16px;
  height: 42px;
  line-height: 42px;
  border-radius: 10px;
  background: var(--c-brand);
  color: #fff;
  font-size: 13px;
  font-weight: bold;
}
.redo-result {
  margin-top: 14px;
  padding: 12px;
  border-radius: 12px;
  background: var(--c-surface-2, var(--c-surface-3));
}
.redo-result-mark { display: block; font-size: 16px; font-weight: bold; }
.redo-result-mark.ok { color: var(--c-success-text); }
.redo-result-mark.bad { color: var(--c-error-text); }
.redo-result-line { display: block; margin-top: 6px; font-size: 13px; line-height: 1.5; color: var(--c-ink-2); }
.redo-result-explanation { display: block; margin-top: 8px; font-size: 12px; line-height: 1.55; color: var(--c-ink-2); }
.redo-result-tip { display: block; margin-top: 8px; font-size: 12px; line-height: 1.5; color: var(--c-ink-3); }
.redo-foot { margin-top: 16px; }
.redo-tip { font-size: 12px; color: var(--c-ink-3); }
.redo-done {
  display: block;
  height: 42px;
  line-height: 42px;
  text-align: center;
  border-radius: 12px;
  background: var(--c-brand);
  color: #fff;
  font-size: 14px;
  font-weight: bold;
}
</style>
