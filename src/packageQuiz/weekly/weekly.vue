<template>
  <view class="page">
    <view class="head">
      <text class="head-title">周常任务</text>
      <text class="head-range">{{ weekRange }}</text>
      <text class="head-sub">已完成 {{ doneCount }}/{{ tasks.length }} · 已领 {{ claimedCoins }} 金币</text>
    </view>

    <view class="list">
      <view v-for="t in tasks" :key="t.id" class="task" :class="{ done: t.done }">
        <view class="task-top">
          <text class="task-title">{{ t.title }}</text>
          <text class="task-reward">+{{ t.reward }} 金币</text>
        </view>
        <text class="task-desc">{{ t.desc }}</text>
        <view class="track">
          <view class="fill" :style="{ width: t.percent + '%' }"></view>
        </view>
        <view class="task-foot">
          <text class="task-num">{{ t.insufficient ? '未达 ' + t.minAnswers + ' 题' : t.current + '/' + t.target }}</text>
          <text v-if="t.claimed" class="state claimed">已领取</text>
          <text v-else-if="t.capBlocked" class="state capped">本周额度已满</text>
          <view v-else-if="t.done" class="state btn" @tap="claim(t)">领取</view>
          <text v-else class="state">进行中</text>
        </view>
      </view>
    </view>

    <text class="tip">每周一 00:00 重置，进度按本周作答与通关记录统计</text>
  </view>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { buildWeeklyList } from '../../utils/weeklyTasks'
import { onLocalDayChange } from '../../utils/dayRollover'

const store = useGameStore()
const view = ref(buildWeeklyList(store))

onShow(() => {
  store.refreshWeekly()
  view.value = buildWeeklyList(store)
})

// 页面整夜挂着不刷新时，跨到新一周后同步重建列表
const stopDayWatch = onLocalDayChange(() => {
  store.refreshWeekly()
  view.value = buildWeeklyList(store)
})
onUnmounted(stopDayWatch)

const tasks = computed(() => view.value.tasks)
const weekRange = computed(() => view.value.weekRange)
const doneCount = computed(() => tasks.value.filter((t) => t.done).length)
// 已领金币含旧版 legacy：换版当周不会因为任务 id 换了而显示偏低
const claimedCoins = computed(() => view.value.claimedCoins)

const claim = async (task) => {
  if (!task.done || task.claimed || task.capBlocked) return
  // 时钟回拨已由 refreshWeekly / claimWeeklyTask 归一到当前周，这里不再拦截
  const result = await store.claimWeeklyTask(task.id)
  view.value = buildWeeklyList(store)
  if (result === true) {
    uni.showToast({ title: `+${task.reward} 金币`, icon: 'none' })
  } else if (result === 'already-claimed') {
    // 账本里有但页面状态没跟上：刷新列表让按钮变「已领取」，避免点了没反应
    uni.showToast({ title: '已领取过', icon: 'none' })
  } else if (result === 'recorded') {
    // 账本已发过：补记已领并计入额度，按钮已随列表刷新变「已领取」，不再额外提示
  } else if (result === 'cap') {
    uni.showToast({ title: '本周额度已满', icon: 'none' })
  } else if (result === 'not-done') {
    uni.showToast({ title: '任务还没完成', icon: 'none' })
  } else {
    // 领取失败且本条已被总额封顶：给出明确原因，避免按钮点了没反应
    const fresh = view.value.tasks.find((t) => t.id === task.id)
    if (fresh && fresh.capBlocked) uni.showToast({ title: '本周额度已满', icon: 'none' })
  }
}
</script>

<style lang="scss" scoped>
.page {
  min-height: calc(100 * var(--vh1));
  background: $c-bg;
  padding-bottom: calc(#{$spr-40} + env(safe-area-inset-bottom));
}

.head {
  background: $c-brand;
  padding: $spr-32 $spr-32 $spr-40;
  display: flex;
  flex-direction: column;
}

.head-title {
  font-size: $fsr-32;
  font-weight: bold;
  color: $c-white;
}

.head-range {
  margin-top: $spr-8;
  font-size: $fsr-24;
  color: $c-white;
}

.head-sub {
  margin-top: $spr-8;
  font-size: $fsr-24;
  color: $c-white;
}

.list {
  padding: $spr-24;
}

.task {
  background: $c-surface;
  border-radius: $rr-16;
  padding: $spr-24;
  margin-bottom: $spr-16;
  box-shadow: $shadow-1;
}

.task-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.task-title {
  flex: 1;
  font-size: $fsr-28;
  font-weight: bold;
  color: $c-gray-900;
}

.task-reward {
  font-size: $fsr-24;
  color: $c-warning;
}

.task-desc {
  display: block;
  margin-top: 6rpx;
  font-size: $fsr-24;
  color: $c-gray-500;
}

.track {
  margin-top: $spr-16;
  height: 12rpx;
  border-radius: 6rpx;
  background: $c-gray-100;
  overflow: hidden;
}

.fill {
  height: 100%;
  background: $c-brand;
}

.task-foot {
  margin-top: $spr-16;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.task-num {
  font-size: $fsr-24;
  color: $c-gray-500;
}

.state {
  font-size: $fsr-24;
  color: $c-gray-400;
}

.state.claimed {
  color: $c-gray-400;
}

.state.capped {
  color: $c-warning;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 88rpx;
  padding: 0 32rpx;
  border-radius: 999rpx;
  background: $c-brand;
  color: $c-white;
  font-size: $fsr-28;
  font-weight: bold;
}

.tip {
  display: block;
  text-align: center;
  font-size: 24rpx;
  color: $c-gray-400;
}

</style>

<style>
/* H5 页面转场：仅本页生效，opacity 不影响布局与 fixed 定位 */
@media (prefers-reduced-motion: no-preference) {
  @keyframes page-fade-in { from { opacity: 0.88; } to { opacity: 1; } }
  :global(uni-page[data-page="packageQuiz/weekly/weekly"]) { animation: page-fade-in 150ms ease-out; }
}
</style>
