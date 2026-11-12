<template>
  <view class="page">
    <view class="head">
      <text class="head-title">本周任务</text>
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
          <text class="task-num">{{ t.current }}/{{ t.target }}</text>
          <text v-if="t.claimed" class="state claimed">已领取</text>
          <view v-else-if="t.done" class="state btn" @tap="claim(t)">领取</view>
          <text v-else class="state">进行中</text>
        </view>
      </view>
    </view>

    <text class="tip">每周一 00:00 重置，进度按本周作答与通关记录统计</text>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { buildWeeklyList } from '../../utils/weeklyTasks'

const store = useGameStore()
const view = ref(buildWeeklyList(store))

onShow(() => {
  store.refreshWeekly()
  view.value = buildWeeklyList(store)
})

const tasks = computed(() => view.value.tasks)
const weekRange = computed(() => view.value.weekRange)
const doneCount = computed(() => tasks.value.filter((t) => t.done).length)
const claimedCoins = computed(() => tasks.value.filter((t) => t.claimed).reduce((s, t) => s + t.reward, 0))

const claim = (task) => {
  if (!task.done || task.claimed) return
  const ok = store.claimWeeklyTask(task.id)
  if (ok) uni.showToast({ title: `+${task.reward} 金币`, icon: 'none' })
  view.value = buildWeeklyList(store)
}
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: $c-bg;
  padding-bottom: $spr-40;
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
  font-size: 22rpx;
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
