<template>
  <view
    class="card-object"
    :class="[`subject-${subject}`, kindClass, locked ? 'is-locked' : 'is-owned']"
    data-fixed-view="7/-22/0"
    :data-card-id="model || item.id"
    :aria-label="ariaLabel"
    @tap="$emit('open', item)"
  >
    <view class="card-scene" aria-hidden="true">
      <view class="card-ground-shadow"></view>
      <view class="card-rotor">
        <view v-for="sheet in 8" :key="sheet" class="paper-sheet" :style="{ '--i': sheet }"></view>
        <view class="card-face">
          <view class="face-grain"></view>
          <view class="face-foil"></view>
          <view class="face-corner tl"></view>
          <view class="face-corner br"></view>
          <view v-if="isAchievement" class="achievement-ribbon">荣誉成就</view>
          <view class="card-top">
            <text class="subject-name">{{ isAchievement ? '荣誉档案馆' : subjectName }}</text>
            <text class="rarity-tab"><text class="diamond">◆</text>{{ rarityTab }}</text>
          </view>
          <view class="card-window">
            <view class="window-grid"></view>
            <view class="window-sun"></view>
            <text class="window-emboss">{{ isAchievement ? '誉' : subjectName.slice(0, 1) }}</text>
            <view v-if="isAchievement" class="achievement-laurel"></view>
            <view class="object-layer">
              <CollectionObjectImage
                :item="item"
                :owned="owned && !locked"
                :context="imageContext"
                :root="objectRoot"
                :dim-locked="false"
              />
            </view>
            <text class="artifact-caption">{{ caption }}</text>
          </view>
          <view class="card-copy">
            <view class="card-title-row">
              <text class="card-title">{{ locked ? '未发现' : item.name }}</text>
              <text class="title-mark">{{ locked ? '◇' : isAchievement ? '✦' : '◆' }}</text>
            </view>
            <text class="card-subtitle">{{ displaySubtitle }}</text>
          </view>
          <view class="foil-stamp"></view>
          <view class="card-bottom">
            <text class="rarity-name">{{ footerRarity }}</text>
            <text class="card-serial">{{ serial }}</text>
          </view>
          <view v-if="locked" class="lock-badge">?</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import CollectionObjectImage from './CollectionObjectImage.vue'
import { OBJECT_3D_MAP } from './object-assets.mjs'

const props = defineProps({
  item: { type: Object, required: true },
  owned: { type: Boolean, default: true },
  fragments: { type: Number, default: 0 },
  cost: { type: Number, default: 0 },
  subtitle: { type: String, default: '' },
  serial: { type: String, default: '' },
  objectRoot: { type: String, default: '' },
  imageContext: { type: String, default: 'detail' }
})

defineEmits(['open'])

const RARITY = {
  common: '普通', rare: '稀有', epic: '史诗', legendary: '传说', mythic: '神话'
}
const SUBJECT = {
  his: '历史', geo: '地理', mor: '道法', bio: '生物', che: '化学'
}

const locked = computed(() => !props.owned || !!props.item.locked)
const isAchievement = computed(() => props.item.kind === 'achievement' || props.item.id === 'challenge_star_300')
const subject = computed(() => props.item.subject || 'his')
const subjectName = computed(() => props.item.subjectName || SUBJECT[subject.value] || '收藏')
const rarityName = computed(() => RARITY[props.item.rarity] || '收藏')
const model = computed(() => {
  if (locked.value) return 'locked'
  return (OBJECT_3D_MAP[props.item.id] && OBJECT_3D_MAP[props.item.id].model) || ''
})
const kindClass = computed(() => isAchievement.value
  ? 'kind-achievement'
  : `kind-collectible rarity-${props.item.rarity || 'common'}`)
const rarityTab = computed(() => isAchievement.value ? '成就' : rarityName.value)
const displaySubtitle = computed(() => {
  if (locked.value) return `专属残片 ${props.fragments}/${props.cost || 0}`
  return props.subtitle || props.item.subtitle || ''
})
const footerRarity = computed(() => locked.value
  ? '未获得'
  : isAchievement.value ? `${rarityName.value}成就` : `${rarityName.value}藏品`)
const serial = computed(() => {
  if (locked.value) return 'NO. ???'
  if (props.serial) return props.serial
  if (isAchievement.value) return 'ACH / 300★'
  return `NO. ${String(props.item.id || '').replace('-', '—').toUpperCase()}`
})
const caption = computed(() => locked.value
  ? 'SEALED SPECIMEN'
  : isAchievement.value ? 'ACHIEVEMENT OBJECT' : `${subjectName.value.toUpperCase()} · 3D OBJECT`)
const ariaLabel = computed(() => locked.value
  ? `未获得的${rarityName.value}藏品，专属残片 ${props.fragments}/${props.cost || 0}`
  : `${rarityName.value}三维卡片，${props.item.name || ''}`)
</script>

<style scoped src="./card-shell.css"></style>

<style scoped>
.card-object {
  --card-w: 150px;
  --card-h: 218px;
}
@media (max-width: 640px) {
  .card-object {
    --card-w: 142px;
    --card-h: 206px;
  }
}
.object-layer {
  position: absolute;
  z-index: 3;
  left: 50%;
  top: 48%;
  width: 12.8em;
  height: 12.8em;
  transform: translate(-50%, -50%);
  filter: drop-shadow(0 0.7em 0.38em rgba(55, 43, 26, 0.18));
  pointer-events: none;
}
.object-layer :deep(.collection-object-image) {
  width: 100%;
  height: 100%;
}
.is-locked .object-layer {
  opacity: 0.52;
  filter: grayscale(0.85) drop-shadow(0 0.6em 0.35em rgba(55, 43, 26, 0.10));
}
</style>
