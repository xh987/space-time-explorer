import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { ITEMS, CONSTRUCTION, SLOT_RULES, BATCH, COORDINATE_SPACE } from '../items.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const renderAnalysis = JSON.parse(fs.readFileSync(path.join(ROOT, 'qa/render-analysis.json'), 'utf8'))
const byId = new Map(renderAnalysis.report.map((entry) => [entry.id, entry]))
const SOCKETS = { hat: [0, 4, 0.02], face: [0, 3.12, 0.80], back: [0, 2.10, -0.43] }
const RENDER_ORDER = { back: -20, hairClip: 34, ear: 36, mask: 40, headwear: 42, tool: 30 }

function risks(item) {
  if (item.slot === 'tool') return [
    'v1 default hands are in pockets; this is a visible palm-side carry grip with wrist loop, not articulated finger gripping.',
    'Static pose checked; dynamic arm poses, alternate outfits and hand-bone retargeting require runtime regression.',
    item.sourceId === 'mor-006' ? 'Mallet head and handle are fixed and rounded; no striking animation, sound effect or damage semantics are included.' : 'Stopper and decorative inner core are fixed; no recipe, efficacy, drinking, pouring or potion-use behavior is included.'
  ]
  if (item.slot === 'back') return [
    'Static back/side fit checked; alternate tops and capes require outfitZ/render-order adjustment and shoulder-strap review.',
    'All seeds and rope ends are attached relief/fixed components; no loose pieces, planting or consumption interaction.'
  ]
  if (item.slot === 'ear') return ['v1 hood covers anatomical ears; hooks are placed on the outer hood edge and may need alternate-hairstyle adjustment.']
  if (item.slot === 'hairClip') return ['New independent hairClip layer required; long/alternate hairstyles, hoods and full-coverage helmets need depth-order regression.']
  if (item.slot === 'mask') return ['Side-cheek piece avoids eyes and mouth in base hood; glasses are still unequipped under current R1. Mask straps and large earrings need combination review.']
  return ['Static v1 fit checked; alternate hairstyles, hats and facial expressions need runtime regression.']
}

const items = ITEMS.map((item) => {
  const modelRel = `models/${item.id}.glb`
  const modelBytes = fs.statSync(path.join(ROOT, modelRel)).size
  const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, modelRel))).digest('hex')
  const analysis = byId.get(item.id)
  const transform = item.defaultTransform
  const socketKey = item.anchor === 'hat' ? 'hat' : item.anchor.startsWith('face') ? 'face' : item.slot === 'back' ? 'back' : null
  const socket = SOCKETS[socketKey]
  const localOffset = socket ? transform.position.map((value, axis) => +(value - socket[axis]).toFixed(4)) : null
  const isHead = ['headwear', 'hairClip', 'ear', 'mask'].includes(item.slot)
  const eyeCoverage = item.slot === 'mask' ? item.eyeCoverage || 'none' : 'not-applicable'
  const construction = CONSTRUCTION[item.id]
  if (!construction) throw new Error(`Missing construction contract: ${item.id}`)
  return {
    id: item.id,
    name: item.name,
    batch: 3,
    collectionBatch: BATCH,
    category: item.slot,
    slot: item.slot,
    slotImplementation: item.slot === 'hairClip' ? 'new-independent-hairClip-layer-do-not-use-hairstyle-or-hair' : item.slot,
    v1Anchor: item.anchor,
    v1Socket: socket ? (socketKey === 'hat' ? 'hat' : item.slot) : 'avatar-root-world-transform',
    v1SocketParent: socket ? (socketKey === 'hat' ? 'head' : 'avatar-root') : 'avatar-root',
    v1SocketWorldReference: socket,
    v1LocalOffsetIfParentedToSocket: localOffset,
    socketConversion: socket
      ? 'Identity socket rotation/scale only: local = rootPosition - socketWorldPosition. The GLB already has rootPosition baked in; choose either baked-world loading or socket parenting, not both.'
      : 'No calibrated bone/socket exists for this proposed slot. Load in v1-normalized avatar-root coordinates exactly as supplied; do not invent a hand bone transform.',
    transform: {
      position: transform.position, rotationEulerXYZ: transform.rotation, scale: transform.scale,
      rotationUnit: 'radians', space: COORDINATE_SPACE, units: 'normalized-v1-character-height-4.15'
    },
    rootPosition: transform.position,
    rootRotation: transform.rotation,
    rootScale: transform.scale,
    glbRootTransform: 'baked-default-world-transform',
    source: {
      id: item.sourceId, name: item.sourceName, pack: 'ste-collectibles-100-final-v1.zip',
      packSha256: 'b932d00b6f6f72e6b04b13e07f507372f1273b3d7822473d12b06e9d7e84d258',
      retainedSourceParts: construction.sourceParts,
      omittedSourceParts: construction.omitted || item.omittedSourceParts || [],
      conversion: item.conversion, recognition: item.recognition,
      slotAdjustment: item.slotAdjustment || null
    },
    construction: {
      ...construction,
      measuredWorldBounds: analysis?.box || null,
      measuredSize: analysis?.size || null,
      measuredGeometry: analysis?.validation?.stats || null,
      note: 'sourceParts indices are direct mesh descendants in the extracted source order; reference-only rebuilds are explicitly marked. Scaling text describes design targets; measured bounds and root transform are authoritative for integration.'
    },
    safetyAndSemantics: item.sourceId === 'his-003'
      ? ['Edges rounded; existing glyph texture retained without deciphering, rewriting or adding purported oracle-bone inscriptions.']
      : item.sourceId === 'mor-009'
        ? ['Generic environmental-leaf commemorative design; no official volunteer or environmental-organization emblem is claimed.']
        : item.sourceId === 'che-001'
          ? ['Only existing C/O faces and atomic numbers retained; no added elements, periodic-table completion or altered reference data.']
          : item.sourceId === 'che-020'
            ? ['Purple decorative inner core only; no potion name, formula, efficacy or consumption interaction.']
            : item.sourceId === 'mor-006'
              ? ['De-functionalized static gavel; no striking action, sound, damage or weapon-use interaction.']
              : ['All exposed tips, edges and loose small parts are rounded, fixed or attached as relief.'],
    unlock: { type: 'coins-suggestion', price: item.priceSuggestion, achievementId: null, suggestion: item.acquisitionSuggestion },
    price: item.priceSuggestion,
    acquisitionSuggestion: item.acquisitionSuggestion,
    achievement: null,
    mutexGroups: [item.slot],
    crossSlotRules: item.slot === 'mask'
      ? ['R1: unequip glasses when this mask is equipped.', 'No eye or mouth coverage; do not clear beard or mouth for this item.', 'Existing full-coverage masks still execute R2.']
      : item.slot === 'hairClip'
        ? ['May coexist with ordinary headwear, earrings, glasses and side-cheek masks except full-coverage helmets/hoods or a specific clip-covering exception.', 'Mutually exclusive with other hairClip items.']
        : [],
    eyeCoverage,
    mouthCoverage: item.mouthCoverage || 'none',
    renderOrderHint: RENDER_ORDER[item.slot] || 0,
    camera: item.camera,
    hideSprout: item.hideSprout,
    knownRisks: risks(item),
    validation: {
      status: 'static-design-review',
      triangles: analysis?.validation?.stats?.triangles ?? null,
      bounds: analysis?.validation?.box ?? analysis?.box ?? null,
      quizSafe: !isHead ? 'not-applicable-full-body-slot' : analysis?.validation?.quiz ? analysis.validation.quiz.outsideRect === 0 && analysis.validation.quiz.outsideCircle === 0 : null,
      hero327Safe: !isHead ? 'not-applicable-full-body-slot' : analysis?.validation?.quiz ? analysis.validation.quiz.heroOver === 0 : null,
      avatarCrop: isHead ? 'v1-head-bust-360-full-frame-36-48-64' : null,
      glbBytes: modelBytes,
      glbSha256: hash,
      under1MiB: modelBytes < 1048576,
      avatarSizes: isHead ? [36, 48, 64] : []
    },
    assets: {
      model: `models/${item.id}.glb`,
      thumbnail176: `thumbs/${item.id}-176.webp`,
      tryOn430: `tryon/${item.id}-430.png`,
      tryOn375: `tryon/${item.id}-375.png`,
      front520: `screenshots/${item.id}-front520.png`,
      quarter520: `screenshots/${item.id}-quarter520.png`,
      side520: `screenshots/${item.id}-side520.png`,
      ...(item.slot === 'back' || item.slot === 'tool' ? { back520: `screenshots/${item.id}-back520.png` } : {}),
      ...(isHead ? {
        hero327: `tryon/${item.id}-hero327.png`,
        avatar36: `avatars/${item.id}-36.png`,
        avatar48: `avatars/${item.id}-48.png`,
        avatar64: `avatars/${item.id}-64.png`,
        'avatar36@2x': `avatars/${item.id}-36@2x.png`,
        'avatar48@2x': `avatars/${item.id}-48@2x.png`,
        'avatar64@2x': `avatars/${item.id}-64@2x.png`
      } : {})
    }
  }
})

const output = {
  schema: 'xingya-wearable-design-handoff/v3',
  exportedAt: new Date().toISOString(),
  sourcePack: {
    file: 'ste-collectibles-100-final-v1.zip', bytes: 10416225,
    sha256: 'b932d00b6f6f72e6b04b13e07f507372f1273b3d7822473d12b06e9d7e84d258',
    manifestRows: 100, selection: 'NEXT-24', selected: 12
  },
  status: 'design-candidate-only-not-registered-in-production-commerce',
  coordinateSystem: COORDINATE_SPACE,
  avatar: { base: 'xingya-base.glb', sha256: 'c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51', normalizedHeight: 4.15, front: '+Z' },
  slotRules: SLOT_RULES,
  compatibility: 'compatibility-rules.json',
  files: items.map((item) => ({ id: item.id, ...item.assets })),
  items
}
fs.writeFileSync(path.join(ROOT, 'items.json'), JSON.stringify(output, null, 2) + '\n')
fs.writeFileSync(path.join(ROOT, 'fit-parameters.json'), JSON.stringify(items.map((item) => ({
  id: item.id, name: item.name, slot: item.slot, anchor: item.v1Anchor,
  rootPosition: item.rootPosition, rootRotation: item.rootRotation, rootScale: item.rootScale,
  measuredWorldBounds: item.construction.measuredWorldBounds,
  measuredSize: item.construction.measuredSize,
  scaling: item.construction.scaling,
  connectors: item.construction.connectors,
  materials: item.construction.materials,
  recognitionPoints: item.construction.recognitionPoints,
  retainedSourceParts: item.source.retainedSourceParts,
  omittedSourceParts: item.source.omittedSourceParts,
  v1SocketWorldReference: item.v1SocketWorldReference, localOffsetIfParentedToSocket: item.v1LocalOffsetIfParentedToSocket,
  note: item.socketConversion
})), null, 2) + '\n')
console.log('wrote items.json and fit-parameters.json for', items.length, 'items')
