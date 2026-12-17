#!/usr/bin/env node
/** 生成固定 socket 契约。worldPosition 是当前归一化根空间的静态参考值。 */
const fs = require('node:fs')
const path = require('node:path')

const OUT = path.join(__dirname, 'socket-map.json')
const DOC = path.join(__dirname, '基础模型v2点位规范.md')
const L = 1 // 角色左侧：面朝 +Z 时位于 +X，正面观察为画面右侧。
const R = -1

const definitions = []
function add(name, parent, world, options = {}) {
  definitions.push({ name, parent, world, ...options })
}
function pair(base, parent, yz, options = {}) {
  for (const [side, x] of [['L', L], ['R', R]]) {
    const row = typeof yz === 'function' ? yz(side, x) : yz
    const parentName = typeof parent === 'function' ? parent(side) : parent
    add(`${base}${side}`, parentName, [x * row.x, row.y, row.z], {
      ...options,
      side,
      mutexGroup: options.mutex ? `${options.mutex}-${side}` : null
    })
  }
}

add('root', null, [0, 0, 0], { kind: 'empty', confidence: 'measured', note: '脚底中心；当前 normalizeAvatar 后 y=0。' })
add('feet', 'root', [0, 0, 0], { kind: 'empty', confidence: 'measured', note: '成对鞋件兼容控制器；商品可分别读取 footL/footR。' })
add('hip', 'root', [0, 1.36, 0], { kind: 'bone', confidence: 'estimated', source: 'pelvis-or-hip-bone' })
add('waist', 'hip', [0, 1.44, 0.02], { kind: 'surface', confidence: 'estimated', source: 'waist-mesh-or-bone' })
add('spine', 'hip', [0, 1.55, 0], { kind: 'bone', confidence: 'estimated', source: 'spine-bone' })
add('chest', 'spine', [0, 2.18, 0.02], { kind: 'bone', confidence: 'nominal-body', source: 'chest-bone' })
add('neck', 'chest', [0, 2.72, 0.08], { kind: 'bone', confidence: 'nominal-body', source: 'neck-bone', note: '肩线口径约 2.70；neck 是颈根，不是瞳孔。' })
add('head', 'neck', [0, 2.82, 0.02], { kind: 'bone', confidence: 'estimated', source: 'head-bone-and-separate-head', note: '头部旋转枢轴的候选值，并非瞳孔点。' })
add('hood', 'head', [0, 3.88, -0.02], { kind: 'empty', confidence: 'blocked-source', source: 'separate-hood-mesh', note: '只有帽兜成为独立网格并可独立显隐后才可使用。' })
add('hat', 'head', [0, 4.00, 0.02], { kind: 'empty', confidence: 'nominal-head', mutex: 'headwear', note: '帽饰根；旧帽的帽顶/帽檐尺寸需按此点重烘焙。' })
add('hair', 'head', [0, 3.56, 0.06], { kind: 'empty', confidence: 'blocked-source', source: 'separate-hair-mesh', note: '发型挂载/显隐点，不是发丝骨骼。' })
add('sprout', 'head', [0.02, 4.04, -0.02], { kind: 'empty', confidence: 'measured-runtime-group', note: '与现有 star-accessories/sprout 一致；应独立于 hat，便于帽子声明避让。' })
add('face', 'head', [0, 3.10, 0.82], { kind: 'surface', confidence: 'nominal-pupil', source: 'head-face-surface', note: '面部配件基准；瞳孔 3.10 是既定口径，不是本次从贴图重新测得。' })
pair('eye', 'head', { x: 0.285, y: 3.10, z: 0.84 }, { kind: 'surface', confidence: 'nominal-pupil', source: 'eye-surface-or-head-uv' })
add('mouth', 'head', [0, 2.68, 0.84], { kind: 'surface', confidence: 'estimated', source: 'mouth-node-or-expression-contract', note: '现程序嘴约在 2.68；表情切换与下颌联动需另接。' })
pair('ear', 'head', (side) => ({ x: 0.64, y: 3.12, z: 0.43 }), { kind: 'surface', confidence: 'blocked-source', source: 'external-ear-or-explicit-hood-anchor', note: '当前 GLB 没有可辨认独立耳廓；数值是帽兜前外侧候选，不可当成真实耳骨。' })
add('glasses', 'head', [0, 3.10, 0.88], { kind: 'empty', confidence: 'nominal-pupil', mutex: 'eyewear', note: '位于双眼前方；镜片/镜腿子件仍需按脸和帽兜侧轮廓调整。' })
pair('earring', (side) => `ear${side}`, (side) => ({ x: side === 'L' ? 0.67 : -0.67, y: 3.08, z: 0.46 }), { kind: 'empty', confidence: 'blocked-source', mutex: 'earring', note: '父节点是 earL/earR；局部偏移只用于吊坠，不复制耳点。' })
add('necklace', 'chest', [0, 2.55, 0.53], { kind: 'empty', confidence: 'estimated', mutex: 'necklace', note: '胸前表面候选；需独立外套/胸部网格或表面射线复核。' })
pair('shoulder', 'chest', { x: 0.55, y: 2.68, z: 0.06 }, { kind: 'bone', confidence: 'nominal-body', source: 'clavicle-or-upperarm-bone' })
pair('upperArm', (side) => `shoulder${side}`, { x: 0.55, y: 2.68, z: 0.06 }, { kind: 'bone', confidence: 'estimated', source: 'upper-arm-bone', note: '与 shoulder 同点，供商品明确绑在上臂而非锁骨。' })
pair('elbow', (side) => `upperArm${side}`, { x: 0.73, y: 2.08, z: 0.14 }, { kind: 'bone', confidence: 'estimated', source: 'lower-arm-bone' })
pair('wrist', (side) => `elbow${side}`, { x: 0.63, y: 1.56, z: 0.36 }, { kind: 'bone', confidence: 'estimated', source: 'hand-or-lower-arm-bone', note: '当前双手在外套口袋附近，必须依据源骨架/真实手腕修正。' })
pair('hand', (side) => `wrist${side}`, { x: 0.60, y: 1.40, z: 0.46 }, { kind: 'bone', confidence: 'estimated', source: 'hand-bone' })
pair('ring', (side) => `hand${side}`, { x: 0.60, y: 1.39, z: 0.61 }, { kind: 'empty', confidence: 'blocked-source', source: 'finger-bone-or-accepted-hand-root', mutex: 'ring', note: '没有手指节点时只能作为手掌正面近似，不得声称戒指已正确戴在手指上。' })
pair('handheld', (side) => `hand${side}`, { x: 0.62, y: 1.43, z: 0.56 }, { kind: 'empty', confidence: 'estimated', mutex: 'handheld', note: '手持物根；握持旋转和手指姿态需按商品另行校准。' })
pair('thigh', 'hip', { x: 0.285, y: 1.34, z: 0.02 }, { kind: 'bone', confidence: 'estimated', source: 'thigh-bone' })
pair('knee', (side) => `thigh${side}`, { x: 0.30, y: 0.92, z: 0.03 }, { kind: 'bone', confidence: 'estimated', source: 'shin-bone' })
pair('ankle', (side) => `knee${side}`, { x: 0.32, y: 0.34, z: 0.08 }, { kind: 'bone', confidence: 'estimated', source: 'foot-bone' })
pair('foot', (side) => `ankle${side}`, { x: 0.32, y: 0.10, z: 0.14 }, { kind: 'bone', confidence: 'estimated-grounded', source: 'foot-bone', note: '鞋件以 footL/footR 为根，鞋底几何最低仍必须为 y=0（站姿）。' })
add('back', 'chest', [0, 2.30, -0.47], { kind: 'surface', confidence: 'estimated', source: 'back-surface-or-chest-bone', note: '背面为 −Z；是背包贴合面，不是包体中心。' })
add('backpack', 'back', [0, 2.29, -0.70], { kind: 'empty', confidence: 'estimated', mutex: 'back-accessory', note: '旧背包根参考；包体、口袋和肩带仍需分别适配。' })
add('cape', 'back', [0, 2.62, -0.50], { kind: 'empty', confidence: 'estimated', mutex: 'back-accessory', note: '披风肩背起点；布料/摆动不在首批静态契约内。' })

const byName = new Map(definitions.map(row => [row.name, row]))
if (byName.size !== definitions.length) throw new Error('socket 名称重复')
const world = {}
for (const row of definitions) world[row.name] = row.world

function worldOf(name) {
  const row = byName.get(name)
  if (!row) throw new Error(`缺少父节点 ${name}`)
  return row.world
}
const sockets = {}
for (const row of definitions) {
  const parentWorld = row.parent ? worldOf(row.parent) : [0, 0, 0]
  const local = row.parent ? row.world.map((v, i) => +(v - parentWorld[i]).toFixed(6)) : [0, 0, 0]
  sockets[row.name] = {
    parent: row.parent,
    kind: row.kind,
    localPosition: local,
    worldPosition: row.world,
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    orientation: 'bind-identity; +Z forward; +Y up; +X character-left',
    v1FallbackParent: 'normalized-avatar-root',
    v1FallbackPosition: row.world,
    mutexGroup: row.mutexGroup || null,
    confidence: row.confidence,
    source: row.source || null,
    note: row.note || ''
  }
}

const required = [
  'head', 'hat', 'hair', 'sprout', 'face', 'earL', 'earR', 'eyeL', 'eyeR', 'mouth', 'neck',
  'shoulderL', 'shoulderR', 'chest', 'back', 'waist', 'hip',
  'upperArmL', 'upperArmR', 'elbowL', 'elbowR', 'wristL', 'wristR', 'handL', 'handR',
  'thighL', 'thighR', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'footL', 'footR',
  'glasses', 'earringL', 'earringR', 'necklace', 'backpack', 'cape', 'handheldL', 'handheldR', 'ringL', 'ringR'
]
const missing = required.filter(name => !sockets[name])
if (missing.length) throw new Error(`缺少必需点位：${missing.join(', ')}`)

const output = {
  schema: 'xingya.base-socket-map/v2-draft',
  status: 'blocked-by-source-mesh; no nodes or bones were written to xingya-base.glb',
  coordinateSystem: {
    units: 'model-unit; not asserted as meter',
    root: 'feet center y=0',
    forward: '+Z',
    up: '+Y',
    characterLeft: '+X',
    handedness: 'right-handed three.js',
    rotation: 'Euler XYZ radians; all bind rotations identity',
    scale: 'socket nodes must remain [1,1,1]; item scale belongs to item root',
    worldPosition: 'reference in normalized-avatar root at height 4.15; not parent-local',
    localPosition: 'translation relative to virtual parent in bind pose',
    nominalLandmarks: { pupilY: 3.10, shoulderY: 2.70, hoodTopNominalY: 4.09, glbMeshTopAfterCurrentNormalizationY: 4.15 },
    discrepancy: 'handoff hood top 4.09 and current GLB mesh max 4.15 differ by 0.06; source owner must confirm measurement landmark/version.'
  },
  parentRules: {
    'head/face/hat/hair/sprout/ears/glasses/mouth': 'head; facial surface anchors may be direct head-mesh measurements but runtime representation is an empty node',
    'chest/back/necklace/shoulders': 'spine/chest or chest surface; never parent accessories to geometry vertices',
    'arm chain': 'shoulder -> upperArm -> elbow -> wrist -> hand -> ring/handheld',
    'leg chain': 'hip -> thigh -> knee -> ankle -> foot',
    'back chain': 'chest -> back -> backpack/cape',
    v1: 'all sockets may be baked as root-space empty transforms only for the current static pose; do not claim skeletal following'
  },
  mutexRules: {
    eyewear: 'glasses and full-face masks must resolve one visible face-wear layer; mask hidesGlasses declaration alone is insufficient',
    'back-accessory': 'backpack and cape share back space; default one unless explicit layering approval',
    headwear: 'hat and hood/hair visibility must be resolved per item; sprout is independent and never hidden implicitly by hat socket',
    handheld: 'one item per hand; ring and handheld may coexist only after grip/finger validation',
    expression: 'mouth, beard and full-face mask share expression/jaw policy; not a transform-only mutex'
  },
  sourceRequirements: [
    'Original .blend preferred, or FBX/glTF with separately named Head/Hair/Hood/Body/UpperClothes/LowerClothes/HandL/R/FootL/R objects and exact bind transforms.',
    'For animation: skin weights and at least head/neck, upper/lower arm, hand, thigh/shin/foot bones; for ring and grip, individual finger bones or explicit hand-root fallback approval.',
    'For ears: separate external ear geometry or an explicitly approved hood/ear attachment surface; current estimated ear points are not anatomy.',
    'Keep original UVs and 2048 diffuse/ORM/normal textures unless new UVs/material slots are delivered; any cut must be on a real hidden seam with cap/inner surface, not a guessed triangle boundary.',
    'Confirm whether hood top is 4.09 or 4.15 and confirm eye/mouth landmarks; current values are design-contract/reference values.'
  ],
  counts: { sockets: Object.keys(sockets).length, required: required.length, actualBonesIncluded: 0, actualNodesWrittenToGlb: 0 },
  sockets
}
const serialized = JSON.stringify(output, null, 2) + '\n'
fs.writeFileSync(OUT, serialized)
fs.writeFileSync(path.join(__dirname, '../../src/v3/base-socket-map.js'), `// 由 design/xingya-base-v2/build-socket-map.cjs 生成，请勿手改。\nexport default ${serialized}`)

if (fs.existsSync(DOC)) {
  const start = '<!-- SOCKET_TABLE_START -->'
  const end = '<!-- SOCKET_TABLE_END -->'
  const rows = definitions.map(row => {
    const s = sockets[row.name]
    return `| \`${row.name}\` | ${row.parent ? `\`${row.parent}\`` : '—'} | \`[${s.localPosition.join(', ')}]\` | \`[${s.worldPosition.join(', ')}]\` | ${s.kind} | ${s.mutexGroup || '—'} | ${s.confidence} |`
  })
  const table = ['| 点位 | 父节点 | 父局部 position | 根空间参考 worldPosition | 类型 | 互斥组 | 可信度/阻塞 |', '| --- | --- | --- | --- | --- | --- | --- |', ...rows].join('\n')
  const text = fs.readFileSync(DOC, 'utf8')
  const next = text.replace(new RegExp(`${start}[\\s\\S]*?${end}`), `${start}\n${table}\n${end}`)
  fs.writeFileSync(DOC, next)
}
console.log(`socket-map: ${Object.keys(sockets).length} points; required ${required.length}; no GLB nodes written`)
