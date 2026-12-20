<template>
  <view
    class="small-card"
    :class="[`subject-${subject}`, locked ? 'is-locked' : ['is-owned', `rarity-${rarity}`]]"
    :aria-label="ariaLabel"
  >
    <view class="sc-rotor" aria-hidden="true">
      <view v-for="sheet in 3" :key="sheet" class="sc-sheet"></view>
      <view class="sc-face">
        <!-- K02 / Top10 #7：未获得卡不加载真实物件图、不露稀有度与品质色，只留带学科色的空白卡背 -->
        <view class="sc-window" :class="{ 'is-blank': locked }">
          <CollectionObjectImage
            v-if="!locked"
            :item="item"
            :owned="true"
            context="list"
            :root="root"
            :lazy-load="true"
            :dim-locked="false"
            @unavailable="$emit('unavailable', item)"
          />
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import CollectionObjectImage from './CollectionObjectImage.vue'

const props = defineProps({
  item: { type: Object, required: true },
  owned: { type: Boolean, default: true },
  root: { type: String, default: '' }
})

defineEmits(['unavailable'])

const RARITY = {
  common: '普通', rare: '稀有', epic: '史诗', legendary: '传说', mythic: '神话'
}
const SUBJECT = {
  his: '历史', geo: '地理', mor: '道法', bio: '生物', che: '化学'
}

const locked = computed(() => !props.owned || !!props.item.locked)
const subject = computed(() => props.item.subject || 'his')
const rarity = computed(() => props.item.rarity || 'common')
const ariaLabel = computed(() => {
  // K02：未获得状态不向读屏暴露稀有度/名称
  if (locked.value) return '未获得的藏品'
  const quality = RARITY[rarity.value] || '收藏'
  return `${quality}三维卡片，${props.item.name || ''}`
})
</script>

<style scoped>
/* 列表小厚卡：宽 124.4rpx，正面高 136rpx，含三层纸坯共 4rpx 厚，总高 140rpx。 */
.small-card {
  --rarity-soft: rgba(155, 153, 141, 0.28);
  --subject-soft: #f4e8d4;
  --subject-ink: #6b4a1e;
  position: relative;
  width: 124.4rpx;
  height: 140rpx;
  flex: none;
  box-sizing: border-box;
  -webkit-user-select: none;
  user-select: none;
}
.rarity-common { --rarity-soft: rgba(155, 153, 141, 0.32); }
.rarity-rare { --rarity-soft: rgba(76, 111, 168, 0.34); }
.rarity-epic { --rarity-soft: rgba(193, 138, 50, 0.38); }
.rarity-legendary { --rarity-soft: rgba(152, 112, 196, 0.38); }
.rarity-mythic { --rarity-soft: rgba(196, 119, 157, 0.4); }
.subject-his { --subject-soft: #f4e8d4; --subject-ink: #6b4a1e; }
.subject-geo { --subject-soft: #e1f1f2; --subject-ink: #255e66; }
.subject-mor { --subject-soft: #f7e7e4; --subject-ink: #77302f; }
.subject-bio { --subject-soft: #e5f2e9; --subject-ink: #2b5c46; }
.subject-che { --subject-soft: #eee9fa; --subject-ink: #413579; }
.sc-rotor {
  position: absolute;
  left: 0;
  top: 0;
  width: 124.4rpx;
  height: 136rpx;
}
/* 三层纸坯：自下而上偏移 1.33 / 2.67 / 4rpx，底边总厚度 4rpx。 */
.sc-sheet {
  position: absolute;
  left: 0;
  top: 0;
  width: 124.4rpx;
  height: 136rpx;
  box-sizing: border-box;
  border: 1rpx solid rgba(86, 67, 40, 0.16);
  border-radius: 15rpx;
  background: #e4dac8;
  box-shadow: inset 0 0 0 0.5rpx rgba(255, 255, 255, 0.28);
}
.sc-sheet:nth-child(1) { transform: translateY(1.33rpx); background: #e4dac8; }
.sc-sheet:nth-child(2) { transform: translateY(2.67rpx); background: #d6cbb7; }
.sc-sheet:nth-child(3) { transform: translateY(4rpx); background: #e8dfcf; }
.sc-face {
  position: absolute;
  z-index: 2;
  left: 0;
  top: 0;
  width: 124.4rpx;
  height: 136rpx;
  box-sizing: border-box;
  border-radius: 15rpx;
  overflow: hidden;
  border: 1rpx solid rgba(91, 72, 45, 0.24);
  background:
    radial-gradient(120% 75% at 12% 0%, rgba(255, 255, 255, 0.9), transparent 55%),
    linear-gradient(145deg, #fffdf8 0%, #f8f1e5 68%, #f1e7d6 100%);
  box-shadow:
    inset 0 0 0 1rpx rgba(255, 253, 247, 0.55),
    inset 0 0 0 2rpx var(--rarity-soft),
    0 2rpx 4rpx rgba(50, 39, 23, 0.14);
}
.sc-window {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 108.4rpx;
  height: 112rpx;
  transform: translate(-50%, -50%);
  box-sizing: border-box;
  border-radius: 10rpx;
  overflow: hidden;
  border: 1rpx solid rgba(91, 72, 45, 0.16);
  background: radial-gradient(82% 76% at 48% 38%, #fffaf0 0%, var(--subject-soft) 100%);
  box-shadow:
    inset 0 2rpx 4rpx rgba(60, 42, 20, 0.14),
    0 1rpx 0 rgba(255, 255, 255, 0.72);
}
.sc-window :deep(.collection-object-image) {
  width: 100%;
  height: 100%;
}
.is-locked .sc-face {
  border-color: rgba(112, 112, 101, 0.22);
  background: linear-gradient(145deg, #f8f6f1, #eeece6 72%, #e6e2da);
  box-shadow:
    inset 0 0 0 1rpx rgba(255, 253, 247, 0.5),
    inset 0 0 0 2rpx rgba(112, 112, 101, 0.18),
    0 2rpx 4rpx rgba(50, 39, 23, 0.1);
}
/* K02：空白卡背按学科色轻微区分，不暴露稀有度；尺寸与已获得卡一致 */
.is-locked .sc-window.is-blank {
  background: linear-gradient(150deg, #ffffff 0%, var(--subject-soft) 100%);
  border-color: rgba(91, 72, 45, 0.12);
  box-shadow: inset 0 2rpx 4rpx rgba(68, 52, 29, 0.06), 0 1rpx 0 rgba(255, 255, 255, 0.72);
}
.is-locked .sc-sheet {
  background: #ddd7cb;
}
.is-locked .sc-sheet:nth-child(2) { background: #d1cabd; }
.is-locked .sc-sheet:nth-child(3) { background: #e2dcd0; }
</style>
