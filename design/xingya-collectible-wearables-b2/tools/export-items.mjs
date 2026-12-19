import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { ITEMS, SLOT_RULES, BATCH, COORDINATE_SPACE } from '../items.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const renderAnalysis = JSON.parse(fs.readFileSync(path.join(ROOT, 'qa/render-analysis.json'), 'utf8'))
const byId = new Map(renderAnalysis.report.map((entry) => [entry.id, entry]))
const SOCKETS = {
  hat: [0, 4, 0.02],
  face: [0, 3.12, 0.80],
  back: [0, 2.10, -0.43]
}
const RENDER_ORDER = { back: -20, hairClip: 34, ear: 36, mask: 40, headwear: 42, tool: 30 }

const items = ITEMS.map((item, index) => {
  const modelRel = `models/${item.id}.glb`
  const modelBytes = fs.statSync(path.join(ROOT, modelRel)).size
  const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, modelRel))).digest('hex')
  const analysis = byId.get(item.id)
  const transform = item.defaultTransform
  const socket = SOCKETS[item.anchor === 'hat' ? 'hat' : item.anchor.startsWith('face') ? 'face' : item.slot === 'back' ? 'back' : null]
  const localOffset = socket ? transform.position.map((value, axis) => +(value - socket[axis]).toFixed(4)) : null
  const isHead = ['headwear', 'hairClip', 'ear', 'mask'].includes(item.slot)
  const eyeCoverage = item.slot === 'mask' ? 'none' : 'not-applicable'
  return {
    id: item.id,
    name: item.name,
    batch: 2,
    collectionBatch: BATCH,
    category: item.slot,
    slot: item.slot,
    slotImplementation: item.slot === 'hairClip'
      ? 'new-independent-hairClip-layer-do-not-use-hairstyle-or-hair'
      : item.slot,
    v1Anchor: item.anchor,
    v1Socket: socket ? (item.anchor === 'hat' ? 'hat' : item.slot) : 'avatar-root-world-transform',
    v1SocketParent: socket ? (item.anchor === 'hat' ? 'head' : 'avatar-root') : 'avatar-root',
    v1SocketWorldReference: socket,
    v1LocalOffsetIfParentedToSocket: localOffset,
    socketConversion: socket
      ? 'Identity socket rotation/scale only: local = rootPosition - socketWorldPosition. The GLB already has rootPosition baked in; choose either baked-world loading or socket parenting, not both.'
      : 'No calibrated bone/socket exists for this proposed slot. Load in v1-normalized avatar-root coordinates exactly as supplied; do not invent a hand bone transform.',
    transform: {
      position: transform.position,
      rotationEulerXYZ: transform.rotation,
      scale: transform.scale,
      rotationUnit: 'radians',
      space: COORDINATE_SPACE,
      units: 'normalized-v1-character-height-4.15'
    },
    rootPosition: transform.position,
    rootRotation: transform.rotation,
    rootScale: transform.scale,
    glbRootTransform: 'baked-default-world-transform',
    source: {
      id: item.sourceId,
      name: item.sourceName,
      pack: 'ste-collectibles-100-final-v1.zip',
      packSha256: 'b932d00b6f6f72e6b04b13e07f507372f1273b3d7822473d12b06e9d7e84d258',
      conversion: item.conversion,
      recognition: item.recognition
    },
    unlock: { type: 'coins-suggestion', price: item.priceSuggestion, achievementId: null, suggestion: item.acquisitionSuggestion },
    price: item.priceSuggestion,
    acquisitionSuggestion: item.acquisitionSuggestion,
    achievement: null,
    mutexGroups: [item.slot],
    crossSlotRules: item.slot === 'mask'
      ? ['R1: unequip glasses when this face accessory is equipped.', 'Does not cover eyes or mouth; do not clear beard or mouth.', 'Full-face masks still use existing full-face override rules.']
      : item.slot === 'hairClip'
        ? ['May coexist with headwear and earrings except full-coverage helmets/hoods; hide with full-face headwear.', 'Mutually exclusive with other hairClip items.']
        : [],
    eyeCoverage,
    mouthCoverage: 'none',
    renderOrderHint: RENDER_ORDER[item.slot] || 0,
    camera: item.camera,
    hideSprout: item.hideSprout,
    knownRisks: item.slot === 'tool'
      ? ['v1 default hands are in pockets; this is a visible palm-side carry grip with wrist loop, not articulated finger gripping.', 'Dynamic arm poses and alternate outfits require runtime regression.']
      : item.slot === 'back'
        ? ['Static back/side fit checked; alternate tops and capes require outfitZ/render-order adjustment.', 'Knitting needles are short fixed components, not removable props.']
        : item.slot === 'ear'
          ? ['v1 hood covers anatomical ears; hooks are placed on the outer hood edge and may need alternate-hairstyle adjustment.']
          : item.slot === 'hairClip'
            ? ['New hairClip layer required; long/alternate hairstyles and full helmets need depth-order regression.']
            : item.slot === 'mask'
              ? ['Side-cheek piece avoids eyes and mouth in base hood; glasses are still unequipped under current R1.']
              : ['Static v1 fit checked; alternate hairstyles, hats and facial expressions need runtime regression.'],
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
  schema: 'xingya-wearable-design-handoff/v2',
  exportedAt: new Date().toISOString(),
  sourcePack: {
    file: 'ste-collectibles-100-final-v1.zip', bytes: 10416225,
    sha256: 'b932d00b6f6f72e6b04b13e07f507372f1273b3d7822473d12b06e9d7e84d258',
    manifestRows: 100
  },
  status: 'design-candidate-only-not-registered-in-production-commerce',
  coordinateSystem: COORDINATE_SPACE,
  avatar: { base: 'xingya-base.glb', sha256: 'c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51', normalizedHeight: 4.15, front: '+Z' },
  slotRules: SLOT_RULES,
  files: items.map((item) => ({ id: item.id, ...item.assets })),
  items
}
fs.writeFileSync(path.join(ROOT, 'items.json'), JSON.stringify(output, null, 2) + '\n')
fs.writeFileSync(path.join(ROOT, 'fit-parameters.json'), JSON.stringify(items.map((item) => ({
  id: item.id, name: item.name, slot: item.slot, anchor: item.v1Anchor,
  rootPosition: item.rootPosition, rootRotation: item.rootRotation, rootScale: item.rootScale,
  v1SocketWorldReference: item.v1SocketWorldReference, localOffsetIfParentedToSocket: item.v1LocalOffsetIfParentedToSocket,
  note: item.socketConversion
})), null, 2) + '\n')
console.log('wrote items.json and fit-parameters.json for', items.length, 'items')
