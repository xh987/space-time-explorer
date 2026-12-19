/**
 * v1.1 presentation mapping for beta.8.
 * Framework-neutral and uni-app safe: no window/document/fetch at module scope.
 *
 * The 100-item collection has exactly two remapped collectible IDs:
 * his-005 and his-009. challenge_star_300 belongs to the achievement wall.
 */

export const OBJECT_VERSION = '1.1.0'
export const DEFAULT_OBJECT_ROOT = '/static/collection-3d/v1.1'
export const PLACEHOLDER_ASSET = '/static/collect/placeholder.webp'

export const OBJECT_3D_MAP = Object.freeze({
  'his-005': Object.freeze({
    model: 'bamboo',
    kind: 'collectible',
    fit: 'detail-only',
    legacyAsset: '/static/collect/his-005.webp'
  }),
  'his-009': Object.freeze({
    model: 'compass',
    kind: 'collectible',
    fit: 'preferred',
    legacyAsset: '/static/collect/his-009.webp'
  }),
  challenge_star_300: Object.freeze({
    model: 'achievement',
    kind: 'achievement',
    fit: 'achievement-detail-only',
    legacyAsset: null,
    ownership: 'achievement-only; never write companionCollection.owned'
  })
})

export const LOCKED_OBJECT = Object.freeze({
  model: 'locked',
  kind: 'locked',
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

/**
 * Returns a pure description of the visual to render.
 *
 * @param {object} options
 * @param {{id?: string, asset?: string}|null} options.item Original collection item.
 * @param {boolean} [options.owned] Read from companionCollection.owned by the caller.
 * @param {'list'|'detail'} [options.context] Selects 286px list or 512px detail images.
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
    legacyFailed = false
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
      liveEligible: false
    }
  }

  if (!owned && lockedSeal) {
    const sources = unique([
      objectAssetUrl('locked', safeContext, 'webp', base),
      objectAssetUrl('locked', safeContext, 'png', base),
      PLACEHOLDER_ASSET
    ])
    return {
      kind: 'locked',
      model: 'locked',
      sources,
      src: sources[0],
      glbUrl: null,
      liveEligible: false,
      bindsToRealItem: false,
      // Keep the original item for rarity/fragments/exchange; never expose its asset.
      displayName: '未发现'
    }
  }

  const mapping = owned ? OBJECT_3D_MAP[item.id] : null
  if (mapping && mapping.model !== 'locked') {
    const legacy = item.asset || mapping.legacyAsset
    const sources = unique([
      objectAssetUrl(mapping.model, safeContext, 'webp', base),
      objectAssetUrl(mapping.model, safeContext, 'png', base),
      legacyFailed ? null : legacy,
      PLACEHOLDER_ASSET
    ])
    return {
      kind: 'mapped',
      model: mapping.model,
      objectKind: mapping.kind,
      sources,
      src: sources[0],
      legacySrc: legacy,
      glbUrl: objectModelUrl(mapping.model, glbBase),
      // Achievement has a separate entry. Collection detail only gets his-005/009.
      liveEligible: safeContext === 'detail' &&
        (mapping.kind === 'collectible' || (mapping.kind === 'achievement' && allowAchievementLive)),
      displayName: item.name
    }
  }

  const legacy = item.asset || PLACEHOLDER_ASSET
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
