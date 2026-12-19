import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { ITEMS, CONSTRUCTION, SLOT_RULES, BATCH, COORDINATE_SPACE } from '../items.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const analysis = JSON.parse(fs.readFileSync(path.join(ROOT, 'qa/render-analysis.json'), 'utf8'))
const byId = new Map(analysis.report.map((entry) => [entry.id, entry]))
const SOCKETS = { hat: [0, 4, 0.02], face: [0, 3.12, 0.80], back: [0, 2.10, -0.43] }
const ORDER = { back: -20, hairClip: 34, ear: 36, mask: 40, headwear: 42, tool: 30 }
const isHead = (slot) => ['headwear', 'hairClip', 'ear', 'mask'].includes(slot)

function risks(item) {
  if (item.slot === 'tool') return ['Static palm-side carry sleeve/wrist loop; no articulated finger grip or functional navigation.', 'Alternate poses and hand-bone retargeting require runtime regression.']
  if (item.slot === 'back') return ['Default outfit static fit only; tops, capes, long hair and shoulder straps require outfitZ regression.', item.sourceId === 'geo-018' ? 'Transparent layers are fixed and sorted for the harness; mobile transparency must be rechecked.' : 'All surface particles and cord ends are fixed; no loose spice, scent or consumption interaction.']
  if (item.slot === 'hairClip') return ['New independent hairClip layer; alternate hairstyles, hoods and full-coverage helmets need depth/visibility regression.']
  return ['Static v1 fit; alternate hairstyles and accessories require runtime regression.']
}

const items = ITEMS.map((item) => {
  const rel = `models/${item.id}.glb`, bytes = fs.statSync(path.join(ROOT, rel)).size
  const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex')
  const a = byId.get(item.id)
  const head = isHead(item.slot)
  const socketKey = item.anchor === 'hat' ? 'hat' : item.anchor.startsWith('face') ? 'face' : item.slot === 'back' ? 'back' : null
  const socket = SOCKETS[socketKey]
  const local = socket ? item.defaultTransform.position.map((v, i) => +(v - socket[i]).toFixed(4)) : null
  return {
    id: item.id, name: item.name, batch: 4, collectionBatch: BATCH, category: item.slot, slot: item.slot,
    slotImplementation: item.slot === 'hairClip' ? 'new-independent-hairClip-layer-do-not-use-hairstyle-or-hair' : item.slot,
    v1Anchor: item.anchor, v1Socket: socket ? (socketKey === 'hat' ? 'hat' : item.slot) : 'avatar-root-world-transform',
    v1SocketParent: socket ? (socketKey === 'hat' ? 'head' : 'avatar-root') : 'avatar-root',
    v1SocketWorldReference: socket, v1LocalOffsetIfParentedToSocket: local,
    socketConversion: socket ? 'Identity socket: local=rootPosition-socketWorldPosition; do not apply baked world transform twice.' : 'No calibrated bone/socket; load in v1-normalized avatar-root coordinates. Do not invent a hand-bone transform.',
    transform: { position: item.defaultTransform.position, rotationEulerXYZ: item.defaultTransform.rotation, scale: item.defaultTransform.scale, rotationUnit: 'radians', space: COORDINATE_SPACE },
    rootPosition: item.defaultTransform.position, rootRotation: item.defaultTransform.rotation, rootScale: item.defaultTransform.scale, glbRootTransform: 'baked-default-world-transform',
    source: { id: item.sourceId, name: item.sourceName, pack: 'ste-collectibles-100-final-v1.zip', packSha256: 'b932d00b6f6f72e6b04b13e07f507372f1273b3d7822473d12b06e9d7e84d258', conversion: item.conversion, recognition: item.recognition, retainedSourceParts: item.construction.sourceParts, omittedSourceParts: item.construction.omittedSourceParts || [], contentReview: item.sourceId === 'mor-007' ? 'required-before-publish: preserve original flag texture/proportions; no distortion, damage, occlusion or commercial recoloring; price suggestion 0' : ['his-017', 'mor-020'].includes(item.sourceId) ? 'historical/official-theme content review required; no new claims or insignia' : null },
    construction: { ...CONSTRUCTION[item.id], measuredWorldBounds: a?.box || null, measuredSize: a?.size || null, measuredGeometry: a?.validation?.stats || null },
    safetyAndSemantics: ['All exposed edges, tips and loose decorative parts are rounded, fixed or enclosed.', item.sourceId === 'che-005' ? 'No pH values, measurement conclusions or real color-chart mapping.' : item.sourceId === 'bio-008' ? 'No bees, flowing honey, edible or medicinal claims.' : item.sourceId === 'geo-006' ? 'No scent, flavor or consumption claim.' : item.sourceId === 'his-009' ? 'No navigation or functional pointing behavior.' : 'Decorative static wearable only; no official certification or functional claim.'],
    unlock: { type: item.priceSuggestion ? 'coins-suggestion' : 'review-before-unlock', price: item.priceSuggestion, achievementId: null, suggestion: item.acquisitionSuggestion || null },
    price: item.priceSuggestion, acquisitionSuggestion: item.acquisitionSuggestion || null, achievement: null,
    mutexGroups: [item.slot],
    crossSlotRules: item.slot === 'hairClip' ? ['Same-slot replace with all b2/b3/b4 clips.', 'Coexist with ordinary headwear except covering hood/helmet exceptions; hide under helm-diver.'] : item.slot === 'mask' ? ['R1 unequips glasses; no mouth/beard clearing unless full coverage.'] : [],
    eyeCoverage: 'not-applicable', mouthCoverage: 'not-applicable', renderOrderHint: ORDER[item.slot], camera: item.camera, hideSprout: item.hideSprout,
    knownRisks: risks(item),
    validation: { status: 'static-design-review', triangles: a?.validation?.stats?.triangles ?? null, bounds: a?.box ?? null, quizSafe: head ? a?.validation?.quiz?.outsideRect === 0 && a?.validation?.quiz?.outsideCircle === 0 : 'not-applicable-full-body-slot', hero327Safe: head ? a?.validation?.quiz?.heroOver === 0 : 'not-applicable-full-body-slot', glbBytes: bytes, glbSha256: hash, under1MiB: bytes < 1048576, avatarSizes: head ? [36, 48, 64] : [] },
    assets: { model: rel, thumbnail176: `thumbs/${item.id}-176.webp`, tryOn430: `tryon/${item.id}-430.png`, tryOn375: `tryon/${item.id}-375.png`, front520: `screenshots/${item.id}-front520.png`, quarter520: `screenshots/${item.id}-quarter520.png`, side520: `screenshots/${item.id}-side520.png`, ...(!head ? { back520: `screenshots/${item.id}-back520.png` } : {}), ...(head ? { hero327: `tryon/${item.id}-hero327.png`, avatar36: `avatars/${item.id}-36.png`, avatar48: `avatars/${item.id}-48.png`, avatar64: `avatars/${item.id}-64.png`, 'avatar36@2x': `avatars/${item.id}-36@2x.png`, 'avatar48@2x': `avatars/${item.id}-48@2x.png`, 'avatar64@2x': `avatars/${item.id}-64@2x.png` } : {}) }
  }
})

const doc = {
  schema: 'xingya-wearable-design-handoff/v4', exportedAt: new Date().toISOString(), batch: 4,
  sourcePack: { file: 'ste-collectibles-100-final-v1.zip', bytes: 10416225, sha256: 'b932d00b6f6f72e6b04b13e07f507372f1273b3d7822473d12b06e9d7e84d258', selection: 'remaining-NEXT-12' },
  status: 'design-candidate-only-not-registered-in-production-commerce; mor-007 requires explicit content/compliance approval before any publication',
  coordinateSystem: COORDINATE_SPACE,
  avatar: { base: 'xingya-base.glb', sha256: 'c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51', normalizedHeight: 4.15, front: '+Z' },
  slotRules: SLOT_RULES, compatibility: 'compatibility-rules.json', files: items.map((x) => ({ id: x.id, ...x.assets })), items
}
fs.writeFileSync(path.join(ROOT, 'items.json'), JSON.stringify(doc, null, 2) + '\n')
fs.writeFileSync(path.join(ROOT, 'fit-parameters.json'), JSON.stringify(items.map((x) => ({ id: x.id, name: x.name, slot: x.slot, anchor: x.v1Anchor, rootPosition: x.rootPosition, rootRotation: x.rootRotation, rootScale: x.rootScale, measuredWorldBounds: x.construction.measuredWorldBounds, measuredSize: x.construction.measuredSize, scaling: x.construction.scaling, connectors: x.construction.connectors, materials: x.construction.materials, recognitionPoints: x.construction.recognitionPoints, retainedSourceParts: x.source.retainedSourceParts, omittedSourceParts: x.source.omittedSourceParts, v1SocketWorldReference: x.v1SocketWorldReference, localOffsetIfParentedToSocket: x.v1LocalOffsetIfParentedToSocket, note: x.socketConversion })), null, 2) + '\n')
console.log('exported', items.length)
