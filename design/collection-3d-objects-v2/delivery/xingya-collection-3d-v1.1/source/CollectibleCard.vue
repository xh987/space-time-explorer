<template>
  <div
    class="card-object"
    :class="[`subject-${subject}`, kindClass, locked ? 'is-locked' : 'is-owned']"
    role="button"
    tabindex="0"
    :aria-label="ariaLabel"
    :data-card-id="model || item.id"
    data-fixed-view="7/-22/0"
    @click="$emit('open', item)"
    @keydown.enter.prevent="$emit('open', item)"
    @keydown.space.prevent="$emit('open', item)"
  >
    <div class="card-scene" aria-hidden="true">
      <div class="card-ground-shadow"></div>
      <div class="card-rotor">
        <span v-for="sheet in 8" :key="sheet" class="paper-sheet" :style="{ '--i': sheet }"></span>
        <article class="card-face">
          <span class="face-grain"></span><span class="face-foil"></span>
          <span class="face-corner tl"></span><span class="face-corner br"></span>
          <span v-if="isAchievement" class="achievement-ribbon">荣誉成就</span>
          <header class="card-top">
            <span class="subject-name">{{ isAchievement ? '荣誉档案馆' : subjectName }}</span>
            <span class="rarity-tab"><span class="diamond">◆</span>{{ rarityTab }}</span>
          </header>
          <div class="card-window">
            <span class="window-grid"></span><span class="window-sun"></span>
            <span class="window-emboss">{{ isAchievement ? '誉' : subjectName.slice(0, 1) }}</span>
            <span v-if="isAchievement" class="achievement-laurel"></span>
            <div class="object-layer">
              <slot name="object" :item="item" :locked="locked" :model="model">
                <CollectionObjectImage
                  :item="item"
                  :owned="owned"
                  :context="imageContext"
                  :root="objectRoot"
                  :dim-locked="false"
                />
              </slot>
            </div>
            <span class="artifact-caption">{{ caption }}</span>
          </div>
          <div class="card-copy">
            <div class="card-title-row">
              <h3 class="card-title">{{ locked ? '未发现' : item.name }}</h3>
              <span class="title-mark">{{ locked ? '◇' : isAchievement ? '✦' : '◆' }}</span>
            </div>
            <span class="card-subtitle">{{ displaySubtitle }}</span>
          </div>
          <span class="foil-stamp"></span>
          <footer class="card-bottom">
            <span class="rarity-name">{{ footerRarity }}</span>
            <span class="card-serial">{{ serial }}</span>
          </footer>
          <span v-if="locked" class="lock-badge">?</span>
        </article>
      </div>
    </div>
  </div>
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
const model = computed(() => (props.owned ? OBJECT_3D_MAP[props.item.id]?.model : 'locked') || '')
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
  if (props.serial) return props.serial
  if (isAchievement.value) return 'ACH / 300★'
  if (locked.value) return 'NO. ???'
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
.object-layer :deep(img),
.object-layer :deep(image) {
  width: 100%;
  height: 100%;
}
.is-locked .object-layer {
  opacity: 0.52;
  filter: grayscale(0.85) drop-shadow(0 0.6em 0.35em rgba(55, 43, 26, 0.10));
}
</style>
