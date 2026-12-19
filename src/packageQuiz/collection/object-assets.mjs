/**
 * beta.9 收藏页形式 B：映射驱动的静态 3D 图 + 详情可选实时 3D。
 * Framework-neutral and uni-app safe: no window/document/fetch at module scope.
 *
 * 映射形状：collectible id -> { glb, list, detail, fit, camera, ... }
 * - glb / list.webp / list.png / detail.webp / detail.png 可写相对路径（拼到 root）或绝对 URL。
 * - list / detail 也可写字符串（按 WebP 处理），缺字段按 WebP -> PNG -> 原 2D -> 占位 回退。
 * - B01 十件按设计交付接入 256 列表图 / 768 详情图 / 统一机位（fov 35，yaw -18°，pitch 11°，
 *   每件独立 target/distance），其中 his-005 / his-009 已替换旧 286/512；
 *   challenge_star_300 与通用星印保留旧 286/512，不改尺寸。
 * - 新批次列表图省略 width/height 时默认按 256 接入，详情默认 512；容器只按 100% + aspectFit 自适应。
 */

export const OBJECT_VERSION = '1.1.0'
export const DEFAULT_OBJECT_ROOT = '/static/collection-3d/v1.1'
export const PLACEHOLDER_ASSET = '/static/collect/placeholder.webp'
export const DEFAULT_LIST_IMAGE_SIZE = 256
export const DEFAULT_DETAIL_IMAGE_SIZE = 512
export const EXISTING_LIST_IMAGE_SIZE = 286
export const B01_LIST_IMAGE_SIZE = 256
export const B01_DETAIL_IMAGE_SIZE = 768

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

function freezeCamera(camera) {
  return Object.freeze({
    ...camera,
    target: Object.freeze([...camera.target]),
    position: Object.freeze([...camera.position])
  })
}

function freezeSource(source) {
  return Object.freeze({
    ...source,
    sha256: Object.freeze({ ...source.sha256 })
  })
}

function b01Entry(id, { name, rarity, camera, source, legacyAsset }) {
  return Object.freeze({
    model: id,
    glb: `models/${id}.glb`,
    list: Object.freeze({
      webp: `images/list-256/${id}.webp`,
      width: B01_LIST_IMAGE_SIZE,
      height: B01_LIST_IMAGE_SIZE
    }),
    detail: Object.freeze({
      webp: `images/detail-768/${id}.webp`,
      width: B01_DETAIL_IMAGE_SIZE,
      height: B01_DETAIL_IMAGE_SIZE
    }),
    name,
    kind: 'collectible',
    sourceRarity: rarity,
    fit: 'preferred',
    live3d: 'h5-experimental-toggle-default-off',
    legacyAsset,
    camera: freezeCamera(camera),
    source: freezeSource(source)
  })
}

export const OBJECT_3D_MAP = Object.freeze({
  'his-001': b01Entry('his-001', {
    name: '燧石火种',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [-0.03156, 0, 0.03056], distance: 6.01821, position: [1.79401, 1.14833, 5.64906], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 2804, glbBytes: 277068, sha256: { glb: '455183df7e4c382c89c7d99de5a70f7f79ffaf7cf0f283f71e35287c1bc7cb84', list: '9b761cc9c90067fc86514b2f7c8e558f9e98741f15a9bf90e19de50662070077', detail: '35aee8ca4bfbdac27e1f90d26a2f5ca5a9f3ef44fe454abd8a6ad3092aa02117' } },
    legacyAsset: '/static/collect/his-001.webp'
  }),
  'his-002': b01Entry('his-002', {
    name: '彩陶罐',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 6.57039, position: [1.99306, 1.25369, 6.134], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 4720, glbBytes: 499288, sha256: { glb: 'a048f96c4d2b346f5c857624460d3aa86c18f0dcb3cef77a0418e724972f2d36', list: '82facf6fbdee75596d5bebc4ccb20e7a55bb8789f09eb691fef688f459e87121', detail: '3d1878442124959a8f86b76f9d1d98cd86471a0176828ec7894306de6459b5cf' } },
    legacyAsset: '/static/collect/his-002.webp'
  }),
  'his-003': b01Entry('his-003', {
    name: '甲骨片',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.20043, position: [1.57749, 0.99229, 4.85503], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 1724, glbBytes: 237504, sha256: { glb: '235c010e20f18954a8971da7534c834b118c2ede70771bf77a65b9d06828a2b9', list: 'aa23a9f886e665ffae72e5cfd61a489b3dd0e3167949e328ddc09d41fb82b0f0', detail: 'd4e9db7864353aa9ad68bc04377c9b33e89f9d8a28903cc49cd464fc67c43cc3' } },
    legacyAsset: '/static/collect/his-003.webp'
  }),
  'his-004': b01Entry('his-004', {
    name: '半两钱',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.47146, position: [1.65971, 1.044, 5.10807], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 6338, glbBytes: 627712, sha256: { glb: 'b604f37baaf8eebc8916bf3ced792cf8a4bc3c978de85588f803850ad15ee77e', list: '2334e3a1c60a20f5b0f7089a1855aecee44d06edefdcabac2773431f6b753290', detail: 'd73b6c934f03605a40f0d9be3acf1a7c65eb50f90806ca9cf91b8676cfe5548a' } },
    legacyAsset: '/static/collect/his-004.webp'
  }),
  'his-005': b01Entry('his-005', {
    name: '竹简',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.55184, position: [1.68409, 1.05934, 5.1831], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 4168, glbBytes: 405396, sha256: { glb: '1cca08a7264cd102f29ed11c04331352864b48d509a11612587e2b0761fa59d8', list: '03ed9547dd195d5c10879230ef116b78e326e1a303e197047d2996e83942bd67', detail: '07d6ab2107ecfcf0b0b2375a589636de0fdf0b3f5064cc9830ad1df3cd686249' } },
    legacyAsset: '/static/collect/his-005.webp'
  }),
  'his-006': b01Entry('his-006', {
    name: '兵马俑残片',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0.07523, -0.04782], distance: 5.45124, position: [1.65358, 1.11538, 5.04137], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 4348, glbBytes: 421452, sha256: { glb: '39211342541c8bd121b14502d75484f7f74e342093bc6d9c7546568a05ba399a', list: 'd86e652e5d289d6f6954b905ade93bafe4d75b6e72a3a0e64bc2823a141da145', detail: '6cf78b9545dac193cbb1da89689366ddb8329988fe913914d7da564d5e62e363' } },
    legacyAsset: '/static/collect/his-006.webp'
  }),
  'his-009': b01Entry('his-009', {
    name: '指南针',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.40949, position: [1.64091, 1.03218, 5.05021], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 6128, glbBytes: 677864, sha256: { glb: '98cff30883594eb819b8d997debc817928e29b1131fa77dd77ed5d5c40ef659f', list: '9adb37a000872ffc52a5245d224037055b3cfe5eb5d81327955fd89281bd7e25', detail: 'a1064c44cdb0069036d2a7c4eaadb6461e90319121f5107be410855c336ebb97' } },
    legacyAsset: '/static/collect/his-009.webp'
  }),
  'his-011': b01Entry('his-011', {
    name: '青铜鼎',
    rarity: 'rare',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 6.30979, position: [1.91401, 1.20396, 5.89071], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 7304, glbBytes: 704236, sha256: { glb: '03bb858bdec10a0ee32cd3ec1a088c3d21c51e96185af2cb16b4c70f2d54d548', list: 'e0047b4f34b9c6c8137541d0b0015a1f1cff729095b95df74c1e6906c6ba4b33', detail: '1f5ed321c4375add7f49252f52aba63a871f55b0c440cda87c608a441bdb831b' } },
    legacyAsset: '/static/collect/his-011.webp'
  }),
  'his-014': b01Entry('his-014', {
    name: '郑和宝船模型',
    rarity: 'rare',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.81638, position: [1.76434, 1.10982, 5.43008], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 7510, glbBytes: 737040, sha256: { glb: 'd9cf596514e9a3d6ac96dcbc39395d46ece20403735ecdcc9b24cfb5674fbc9f', list: '0af0ddd3ddcee9384240445841b7549cba26bc7ff2e4c79f1d2548d022a42b4c', detail: '9e65cabf08a7f53e3a2f5c09338eb159db961374bf20e4972bfa626b657c794b' } },
    legacyAsset: '/static/collect/his-014.webp'
  }),
  'his-018': b01Entry('his-018', {
    name: '青铜爵',
    rarity: 'epic',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0.00336, 0.0017], distance: 6.03544, position: [1.83079, 1.15497, 5.63629], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 5252, glbBytes: 507272, sha256: { glb: '90e140e3bb42e3b58aa67590b27f455f63682922f5221479b3ac45f5b2ff12b2', list: '38d3cdd98cca87ba803ecc5dbae8e35d794f264ef3cc8e9c19e2f7bf45a608ee', detail: '5efd4b938615615d5844db0d40422908608b4d09f2dc89823f20f0ac64f53168' } },
    legacyAsset: '/static/collect/his-018.webp'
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
      camera: null,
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
      camera: null,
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
      camera: mapping.camera || null,
      source: mapping.source || null,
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
    camera: null,
    source: null,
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
