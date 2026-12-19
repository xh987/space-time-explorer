/**
 * beta.9 收藏页形式 B：映射驱动的静态 3D 图 + 详情可选实时 3D。
 * Framework-neutral and uni-app safe: no window/document/fetch at module scope.
 *
 * 映射形状：collectible id -> { glb, list, detail, fit, ... }
 * - glb / list.webp / list.png / detail.webp / detail.png 可写相对路径（拼到 root）或绝对 URL。
 * - list / detail 也可写字符串（按 WebP 处理），缺字段按 WebP -> PNG -> 原 2D -> 占位 回退。
 * - 现有 4 件 3D（bamboo / compass / achievement / locked）保留 286 列表图；
 *   新批次列表图省略 width/height 时默认按 256 接入，容器只按 100% + aspectFit 自适应。
 */

export const OBJECT_VERSION = '1.1.0'
export const DEFAULT_OBJECT_ROOT = '/static/collection-3d/v1.1'
export const PLACEHOLDER_ASSET = '/static/collect/placeholder.webp'
export const DEFAULT_LIST_IMAGE_SIZE = 256
export const DEFAULT_DETAIL_IMAGE_SIZE = 512
export const EXISTING_LIST_IMAGE_SIZE = 286

function existingList(model) {
  return Object.freeze({
    webp: `assets/list/${model}.webp`,
    png: `assets/list/${model}.png`,
    width: EXISTING_LIST_IMAGE_SIZE,
    height: EXISTING_LIST_IMAGE_SIZE
  })
}

function detailSet(model) {
  return Object.freeze({
    webp: `assets/rendered/${model}.webp`,
    png: `assets/rendered/${model}.png`,
    width: DEFAULT_DETAIL_IMAGE_SIZE,
    height: DEFAULT_DETAIL_IMAGE_SIZE
  })
}

export const OBJECT_3D_MAP = Object.freeze({
  'his-005': Object.freeze({
    model: 'bamboo',
    glb: 'models/bamboo.glb',
    list: existingList('bamboo'),
    detail: detailSet('bamboo'),
    kind: 'collectible',
    fit: 'detail-only',
    legacyAsset: '/static/collect/his-005.webp'
  }),
  'his-009': Object.freeze({
    model: 'compass',
    glb: 'models/compass.glb',
    list: existingList('compass'),
    detail: detailSet('compass'),
    kind: 'collectible',
    fit: 'preferred',
    legacyAsset: '/static/collect/his-009.webp'
  }),
  challenge_star_300: Object.freeze({
    model: 'achievement',
    glb: 'models/achievement.glb',
    list: existingList('achievement'),
    detail: detailSet('achievement'),
    kind: 'achievement',
    fit: 'achievement-detail-only',
    legacyAsset: null,
    ownership: 'achievement-only; never write companionCollection.owned'
  })
})

export const COLLECTION_OBJECT_MAP = OBJECT_3D_MAP

export const LOCKED_OBJECT = Object.freeze({
  model: 'locked',
  // 未获得只走静态通用星印：不提供 GLB，避免任何实时 3D 请求。
  glb: null,
  list: existingList('locked'),
  detail: detailSet('locked'),
  kind: 'locked',
  fit: 'generic-seal',
  name: '未发现',
  liveEligible: false,
  bindsToRealItem: false
})

let configuredRoot = DEFAULT_OBJECT_ROOT

export function configureObjectRoot(root) {
  const next = String(root || '').trim().replace(/\/+$/, '')
  if (next) configuredRoot = next
  return configuredRoot
}

export function getObjectRoot(root) {
  return String(root || configuredRoot || DEFAULT_OBJECT_ROOT).replace(/\/+$/, '')
}

function joinRoot(base, value) {
  if (!value) return null
  const raw = String(value)
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('/')) return raw
  return `${base}/${raw.replace(/^\/+/, '')}`
}

export function objectAssetUrl(model, context, format, root) {
  const base = getObjectRoot(root)
  const folder = context === 'list' ? 'list' : 'rendered'
  return `${base}/assets/${folder}/${model}.${format}`
}

export function objectModelUrl(model, root) {
  return `${getObjectRoot(root)}/models/${model}.glb`
}

function unique(values) {
  return [...new Set(values.filter(Boolean))]
}

function imageSetOf(mapping, context) {
  if (!mapping) return null
  const raw = context === 'list' ? mapping.list : mapping.detail
  if (!raw) return null
  if (typeof raw === 'string') return { webp: raw }
  if (typeof raw === 'object') return raw
  return null
}

function resolveImageSet(mapping, context, base) {
  const set = imageSetOf(mapping, context)
  if (!set) {
    return { webp: null, png: null, width: null, height: null }
  }
  return {
    webp: joinRoot(base, set.webp),
    png: joinRoot(base, set.png),
    width: Number(set.width) > 0 ? Number(set.width) : null,
    height: Number(set.height) > 0 ? Number(set.height) : null
  }
}

function resolveGlbUrl(mapping, glbBase) {
  if (!mapping || !mapping.glb) return null
  return joinRoot(glbBase, mapping.glb)
}

/**
 * 纯映射解析：显式字段 + 逐级回退 WebP -> PNG -> 原 2D -> PLACEHOLDER_ASSET。
 * 列表/详情缺省尺寸：现有 4 件为 286/512；新映射未写 width 时列表默认 256、详情 512。
 */
export function resolveMappedImageSources(options = {}) {
  const {
    mapping,
    context = 'list',
    root = '',
    legacyAsset = '',
    legacyFailed = false
  } = options
  const safeContext = context === 'detail' ? 'detail' : 'list'
  const base = getObjectRoot(root)
  const image = resolveImageSet(mapping, safeContext, base)
  const legacy = legacyFailed ? null : (legacyAsset || (mapping && mapping.legacyAsset) || null)
  const sources = unique([image.webp, image.png, legacy, PLACEHOLDER_ASSET])
  const fallbackSize = safeContext === 'list' ? DEFAULT_LIST_IMAGE_SIZE : DEFAULT_DETAIL_IMAGE_SIZE
  const width = image.width || fallbackSize
  const height = image.height || width
  return {
    sources,
    src: sources[0] || PLACEHOLDER_ASSET,
    legacySrc: legacy,
    imageWidth: width,
    imageHeight: height
  }
}

/**
 * Returns a pure description of the visual to render.
 *
 * @param {object} options
 * @param {{id?: string, asset?: string}|null} options.item Original collection item.
 * @param {boolean} [options.owned] Read from companionCollection.owned by the caller.
 * @param {'list'|'detail'} [options.context] Selects list (286/256) or detail (512) images.
 * @param {string} [options.root] Versioned image root, local or CDN.
 * @param {string} [options.modelRoot] Optional separate GLB CDN root; defaults to root.
 * @param {boolean} [options.lockedSeal] Use the generic seal for every unowned item.
 * @param {boolean} [options.allowAchievementLive] Only the independent achievement entry may enable this.
 * @param {boolean} [options.legacyFailed] Skip a known-broken original 2D asset.
 */
export function resolveCollectionObject(options = {}) {
  const {
    item,
    owned = false,
    context = 'list',
    root = '',
    modelRoot = '',
    lockedSeal = true,
    allowAchievementLive = false,
    legacyFailed = false,
    objectMap = OBJECT_3D_MAP
  } = options
  const safeContext = context === 'detail' ? 'detail' : 'list'
  const base = getObjectRoot(root)
  const glbBase = modelRoot ? getObjectRoot(modelRoot) : base

  if (!item) {
    return {
      kind: 'placeholder',
      model: null,
      sources: [PLACEHOLDER_ASSET],
      src: PLACEHOLDER_ASSET,
      glbUrl: null,
      liveEligible: false,
      fit: null,
      imageWidth: DEFAULT_LIST_IMAGE_SIZE,
      imageHeight: DEFAULT_LIST_IMAGE_SIZE
    }
  }

  if (!owned && lockedSeal) {
    const locked = resolveMappedImageSources({ mapping: LOCKED_OBJECT, context: safeContext, root: base })
    return {
      kind: 'locked',
      model: 'locked',
      sources: locked.sources,
      src: locked.src,
      glbUrl: null,
      liveEligible: false,
      bindsToRealItem: false,
      fit: LOCKED_OBJECT.fit,
      imageWidth: locked.imageWidth,
      imageHeight: locked.imageHeight,
      // Keep the original item for rarity/fragments/exchange; never expose its asset/name.
      displayName: '未发现'
    }
  }

  const mapping = owned ? objectMap[item.id] : null
  const hasMappingResource = Boolean(mapping && mapping.model !== 'locked' && (mapping.glb || mapping.list || mapping.detail))
  if (hasMappingResource) {
    const legacy = mapping.legacyAsset || item.asset || ''
    const resolved = resolveMappedImageSources({
      mapping,
      context: safeContext,
      root: base,
      legacyAsset: legacy,
      legacyFailed
    })
    const glbUrl = resolveGlbUrl(mapping, glbBase)
    const objectKind = mapping.kind || 'collectible'
    return {
      kind: 'mapped',
      model: mapping.model || null,
      objectKind,
      fit: mapping.fit || 'preferred',
      sources: resolved.sources,
      src: resolved.src,
      legacySrc: resolved.legacySrc,
      glbUrl,
      imageWidth: resolved.imageWidth,
      imageHeight: resolved.imageHeight,
      // 新批次映射最小只需 { glb, list, detail, fit }；成就入口额外限制。
      liveEligible: safeContext === 'detail' && Boolean(glbUrl) &&
        (objectKind !== 'achievement' || allowAchievementLive),
      displayName: item.name
    }
  }

  const legacy = item.asset || (mapping && mapping.legacyAsset) || PLACEHOLDER_ASSET
  const sources = unique([
    legacyFailed ? PLACEHOLDER_ASSET : legacy,
    PLACEHOLDER_ASSET
  ])
  return {
    kind: owned ? 'legacy-2d' : 'placeholder',
    model: null,
    sources,
    src: sources[0],
    legacySrc: legacy,
    glbUrl: null,
    liveEligible: false,
    fit: null,
    imageWidth: null,
    imageHeight: null,
    displayName: owned ? item.name : '未发现'
  }
}

/** Advance through WebP -> PNG -> original 2D -> placeholder without loops. */
export function nextImageSource(visual, currentSrc) {
  if (!visual || !Array.isArray(visual.sources)) return null
  const index = visual.sources.indexOf(currentSrc)
  if (index < 0) return visual.sources[0] || null
  return visual.sources[index + 1] || null
}
