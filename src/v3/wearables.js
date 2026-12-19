/** 3D 配件装配（由原型 src/v3/wearables.ts 转译，beta.8 接入 20 件 GLB 配饰）。 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ITEM_MAP, SLOT_RENDER_ORDER, resolveLook } from './catalog.js'

const VIEW_RANK = { head: 0, bust: 1, full: 2 }
const RIG_SLOTS = ['headwear', 'hairClip', 'glasses', 'mask', 'ear', 'iris', 'top', 'bottom', 'shoes', 'back', 'tool', 'badge', 'bg']
const GLB_BUFFERS = new Map()
const GLB_TEMPLATES = new Map()

function assetUrl(path) {
  try {
    if (typeof document !== 'undefined' && document.baseURI) return new URL(path, document.baseURI).href
  } catch (error) {
    /* 非浏览器环境回退原路径 */
  }
  return path
}

/** 解析单件 GLB（Node 测试可直接传入 fs 读出的 ArrayBuffer） */
export async function parseAccessoryGlb(buffer, item, topId) {
  const gltf = await new GLTFLoader().parseAsync(buffer, '')
  return decorateAccessoryScene(item, gltf.scene, topId)
}

/** 统一材质/阴影/渲染顺序，并按当前上衣设置奖章 outfitZ */
export function decorateAccessoryScene(item, root, topId) {
  const order = Number.isFinite(item.renderOrder)
    ? item.renderOrder
    : (SLOT_RENDER_ORDER[item.slot] ?? 0)
  // Phase 2 头饰：GLB 自带摆放未套用 v1 wrapper，这里按复验后的 placement 套用一次
  // （position / rotation / scale），之后再挂到 normalized avatar root。
  if (item.placement) {
    const pos = item.placement.position || [0, 0, 0]
    const rot = item.placement.rotation || [0, 0, 0]
    const scale = Number.isFinite(item.placement.scale) ? item.placement.scale : 1
    root.position.set(pos[0] || 0, pos[1] || 0, pos[2] || 0)
    root.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0)
    root.scale.setScalar(scale)
  }
  root.traverse((object) => {
    if (!object.isMesh) return
    object.castShadow = true
    object.receiveShadow = true
    object.renderOrder = order
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    materials.forEach((mat) => {
      if (!mat) return
      // 透明镜片不写深度，避免遮住更早渲染的 iris；双面由 GLB 自带声明决定。
      if (mat.transparent) {
        mat.depthWrite = false
        mat.needsUpdate = true
      }
    })
  })
  applyOutfitZ(item, root, topId)
  return root
}

export function applyOutfitZ(item, root, topId) {
  if (!item || !item.outfitZ || !root) return
  const node = root.getObjectByName(item.id)
  if (!node) return
  const z = typeof topId === 'string' && Number.isFinite(item.outfitZ[topId])
    ? item.outfitZ[topId]
    : item.outfitZ.clean
  if (Number.isFinite(z)) node.position.z = z
}

async function fetchAccessoryBuffer(item) {
  const key = item.model
  if (!GLB_BUFFERS.has(key)) {
    const url = assetUrl(key)
    const promise = fetch(url, { cache: 'force-cache' })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.arrayBuffer()
      })
      .catch((error) => {
        GLB_BUFFERS.delete(key)
        throw error
      })
    GLB_BUFFERS.set(key, promise)
  }
  return GLB_BUFFERS.get(key)
}

function markSharedScene(root) {
  root.traverse((object) => {
    if (!object.isMesh) return
    if (object.geometry) object.geometry.userData.sharedAsset = true
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    materials.forEach((mat) => {
      if (mat) mat.userData.sharedAsset = true
    })
  })
}

function loadAccessoryTemplate(item) {
  const key = `${item.id}|${item.model}`
  if (!GLB_TEMPLATES.has(key)) {
    const promise = fetchAccessoryBuffer(item)
      .then((buffer) => parseAccessoryGlb(buffer, item))
      .then((scene) => {
        markSharedScene(scene)
        return scene
      })
      .catch((error) => {
        GLB_TEMPLATES.delete(key)
        throw error
      })
    GLB_TEMPLATES.set(key, promise)
  }
  return GLB_TEMPLATES.get(key)
}

export async function loadAccessoryScene(item, topId) {
  // 同一件 GLB 只解析一次；每次佩戴克隆模板（几何/材质共享，场景释放时跳过）。
  const template = await loadAccessoryTemplate(item)
  const scene = template.clone(true)
  applyOutfitZ(item, scene, topId)
  return scene
}

function disposeSceneTree(root) {
  if (!root) return
  root.traverse((object) => {
    if (!object.isMesh) return
    if (!(object.geometry && object.geometry.userData && object.geometry.userData.sharedAsset)) {
      object.geometry?.dispose?.()
    }
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    materials.forEach((mat) => {
      if (mat && !(mat.userData && mat.userData.sharedAsset)) mat.dispose?.()
    })
  })
}

// 学科帽戴上进行帽座下压：帽兜是蛋形曲面，默认 4.02 的座面在帽檐半径处悬空，
// 下压后帽檐/帽带贴住帽兜；学士帽帽顶更扁（0.22 半高），压 0.06 会被帽兜吞掉半个帽体，
// 只压 0.02；贝雷帽是软帽型，压太多同样会被吞，给 0.03。
const HEADWEAR_SEAT = {
  'history-cap': -0.02,
  'geography-hat': -0.06,
  'biology-leafhat': -0.06,
  'morality-beret': -0.03,
  'chemistry-beret': -0.03
}

// 背视复核：这 4 个学科背包居中背负；morality-satchel 是侧挎设计，不参与居中。
const ACADEMIC_PACKS = ['history-scrollpack', 'geography-backpack', 'biology-leafpack', 'chemistry-flaskpack']

export function itemAnchor(slot, itemId) {
  // 满分铅笔按 items.json 交付为衣襟口袋固定位，不挂 handR（v1 左右手命名有陷阱）。
  if (slot === 'tool' && itemId === 'b6-tool-pencil') return 'pocket'
  const anchors = {
    headwear: 'crown', hairClip: 'hair-side', glasses: 'face', mask: 'face', ear: 'ear', iris: 'iris', top: 'torso',
    bottom: 'avatar-root', shoes: 'avatar-root',
    // cw2 手持 GLB 根已烘焙 v1 右手 +X 世界坐标，直接挂 avatar root，不套 handR 局部骨骼
    back: 'back', tool: 'right-hand', badge: 'chest', bg: 'stage'
  }
  return anchors[slot]
}

export function outfitColor(topId) {
  const colors = {
    'history-robe': '#5f9e83',
    'geography-jacket': '#5c9fbd',
    'morality-vest': '#d18475',
    'biology-coat': '#72a96b',
    'chemistry-robe': '#8c7eb6',
    'top-robe': '#7661b8',
    'top-jacket': '#d67b50'
  }
  return (topId && colors[topId]) || '#68ad91'
}

function standard(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.68, metalness: 0.03, ...options })
}

function add(parent, name, geometry, mat, position = [0, 0, 0]) {
  const object = new THREE.Mesh(geometry, mat)
  object.name = name
  object.position.set(...position)
  object.castShadow = true
  object.receiveShadow = true
  parent.add(object)
  return object
}

function sphere(parent, name, position, scale, mat) {
  const object = add(parent, name, new THREE.SphereGeometry(1, 22, 15), mat, position)
  object.scale.set(...scale)
  return object
}

function box(parent, name, position, size, mat) {
  return add(parent, name, new THREE.BoxGeometry(...size), mat, position)
}

function cylinder(parent, name, position, radiusTop, radiusBottom, height, mat, segments = 24) {
  return add(parent, name, new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), mat, position)
}

function tube(parent, points, radius, mat, name = 'soft-tube') {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)))
  return add(parent, name, new THREE.TubeGeometry(curve, 20, radius, 7, false), mat)
}

function ring(parent, name, position, radius, thickness, mat) {
  return add(parent, name, new THREE.TorusGeometry(radius, thickness, 8, 30), mat, position)
}

function iconLeaf(parent, color, position, scale = 1) {
  const leaf = sphere(parent, 'leaf-icon', position, [0.055 * scale, 0.115 * scale, 0.018 * scale], standard(color))
  leaf.rotation.z = -0.55
  return leaf
}

function buildHeadwear(item, color, deep) {
  const group = new THREE.Group()
  group.position.set(0, 4.02, 0)
  const cloth = standard(color)
  const dark = standard(deep)
  const gold = standard('#d3ad64', { metalness: 0.35, roughness: 0.4 })

  if (item.id === 'crown-cards' || item.id === 'crown-atlas' || item.id === 'headwear-fivecrown') {
    group.position.y = 4.16
    group.scale.setScalar(0.94)
    const crownGold = standard(item.id === 'crown-atlas' ? '#d8b45f' : '#e2b957', { metalness: 0.48, roughness: 0.3 })
    cylinder(group, 'crown-base', [0, -0.035, 0], 0.43, 0.46, 0.18, crownGold, 36)
    cylinder(group, 'crown-rim', [0, -0.12, 0], 0.465, 0.465, 0.065, gold, 36)
    // 原版为三尖王冠；三个宽尖齿沿前额排列，避免被帽兜吞掉。
    for (let index = 0; index < 3; index += 1) {
      const angle = -0.72 + index * 0.72
      const x = Math.sin(angle) * 0.35
      const z = Math.cos(angle) * 0.31
      const height = index === 1 ? 0.4 : 0.32
      const point = add(group, `crown-point-${index}`, new THREE.ConeGeometry(0.17, height, 4), crownGold, [x, 0.16, z])
      point.rotation.y = Math.PI / 4
      sphere(group, `crown-pearl-${index}`, [x, 0.16 + height / 2 + 0.025, z], [0.035, 0.035, 0.035], standard('#fff1c7', { metalness: 0.15 }))
    }
    const gemColors = item.id === 'headwear-fivecrown'
      ? ['#b66a46', '#4c91bd', '#8c74b5', '#5b9c68', '#c45d58']
      : item.id === 'crown-cards' ? ['#fff0bc', '#d86763', '#526f9e'] : ['#f4e6bd']
    gemColors.forEach((gemColor, index) => {
      const x = (index - (gemColors.length - 1) / 2) * 0.17
      const gem = add(group, `crown-gem-${index}`, new THREE.OctahedronGeometry(item.id === 'headwear-fivecrown' ? 0.055 : 0.085, 0), standard(gemColor, { metalness: 0.18, roughness: 0.25 }), [x, -0.035, 0.425])
      gem.scale.z = 0.45
    })
    if (item.id === 'crown-atlas') box(group, 'atlas-book-mark', [0, -0.025, 0.438], [0.18, 0.075, 0.025], standard('#f7eed7'))
  } else if (item.id === 'geography-hat') {
    cylinder(group, 'wide-brim', [0, 0, 0.02], 0.72, 0.76, 0.055, cloth, 40)
    cylinder(group, 'crown', [0, 0.13, 0], 0.34, 0.39, 0.24, cloth, 32)
    cylinder(group, 'hat-band', [0, 0.075, 0], 0.392, 0.397, 0.065, dark, 32)
    ring(group, 'compass-hat-pin', [0.25, 0.08, 0.35], 0.055, 0.012, gold)
  } else if (item.id === 'morality-beret' || item.id === 'chemistry-beret') {
    const beret = sphere(group, 'beret', [0.035, 0.055, 0], [0.57, 0.18, 0.51], cloth)
    beret.rotation.z = -0.08
    cylinder(group, 'beret-band', [0, -0.035, 0], 0.43, 0.45, 0.07, dark, 32)
    sphere(group, 'beret-stem', [0.08, 0.225, 0], [0.045, 0.045, 0.04], dark)
    if (item.id === 'chemistry-beret') {
      for (let axis = 0; axis < 3; axis += 1) {
        const orbit = ring(group, `atom-orbit-${axis}`, [0.27, 0.12, 0.43], 0.13, 0.009, gold)
        orbit.scale.y = 0.48
        orbit.rotation.z = axis * Math.PI / 3
      }
      sphere(group, 'atom-core', [0.27, 0.12, 0.44], [0.032, 0.032, 0.018], gold)
    } else {
      iconLeaf(group, '#e2bd68', [0.29, 0.09, 0.46], 0.8)
    }
  } else if (item.id === 'biology-leafhat') {
    sphere(group, 'soft-cap', [0, 0.04, 0], [0.55, 0.22, 0.5], cloth)
    cylinder(group, 'cap-brim', [0, -0.055, 0.28], 0.43, 0.46, 0.045, dark, 32).scale.z = 0.62
    iconLeaf(group, '#b8dc8d', [0.25, 0.25, 0.28], 1.35)
    iconLeaf(group, '#8ac875', [0.13, 0.22, 0.32], 0.9)
  } else {
    sphere(group, 'scholar-cap', [0, 0.035, 0], [0.57, 0.22, 0.52], cloth)
    cylinder(group, 'scholar-band', [0, -0.055, 0], 0.47, 0.48, 0.075, dark, 32)
    box(group, 'gold-cloud-base', [0, 0.035, 0.515], [0.19, 0.035, 0.025], gold)
    tube(group, [[-0.11, 0.06, 0.51], [-0.04, 0.12, 0.54], [0.03, 0.06, 0.54], [0.11, 0.11, 0.51]], 0.012, gold, 'cloud-scroll')
  }
  const seat = HEADWEAR_SEAT[item.id]
  if (seat) group.position.y += seat
  return group
}

function buildGlasses(item, color, deep) {
  const group = new THREE.Group()
  const frame = standard(item.id.includes('goggles') ? deep : '#665348', { metalness: 0.28, roughness: 0.36 })
  const lens = standard(item.id.includes('goggles') ? color : '#d8eee8', {
    transparent: true, opacity: 0.28, roughness: 0.16, metalness: 0.08,
    side: THREE.DoubleSide, depthWrite: false
  })
  const isSquare = item.id === 'morality-glasses'
  const isLab = item.id === 'biology-goggles' || item.id === 'chemistry-goggles'
  if (item.id === 'glass-star') {
    const starGold = standard('#e8bd58', { metalness: 0.42, roughness: 0.3 })
    for (const side of [-1, 1]) {
      const shape = new THREE.Shape()
      for (let index = 0; index < 10; index += 1) {
        const radius = index % 2 === 0 ? 0.162 : 0.077
        const angle = Math.PI / 2 + index * Math.PI / 5
        const x = Math.cos(angle) * radius
        const y = Math.sin(angle) * radius
        if (index === 0) shape.moveTo(x, y)
        else shape.lineTo(x, y)
      }
      shape.closePath()
      const star = add(group, `star-frame-${side}`, new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 2 }), starGold, [side * 0.285, 3.19, 0.825])
      const gem = add(group, `star-lens-${side}`, new THREE.CircleGeometry(0.06, 20), standard('#bfe5df', { transparent: true, opacity: 0.7, roughness: 0.15 }), [side * 0.285, 3.19, 0.858])
      gem.scale.y = 1.05
      tube(group, [[side * 0.43, 3.2, 0.81], [side * 0.57, 3.22, 0.61], [side * 0.61, 3.18, 0.25]], 0.012, starGold, `star-temple-${side}`)
      star.rotation.z = side * 0.06
    }
    tube(group, [[-0.11, 3.22, 0.85], [0, 3.25, 0.87], [0.11, 3.22, 0.85]], 0.012, starGold, 'star-bridge')
    // 镜片中心 3.19 高于瞳孔实测 3.10：整组下移 0.11 让镜片压住瞳孔；
    // 星形外径同步收到 0.162，上尖落在 3.256，低于眉线 3.27，不再压眉。
    group.position.y = -0.11
    return group
  }
  for (const side of [-1, 1]) {
    const x = side * 0.285
    if (isSquare) {
      box(group, `square-lens-${side}`, [x, 3.18, 0.835], [0.235, 0.19, 0.018], lens)
      const top = box(group, `square-top-${side}`, [x, 3.28, 0.85], [0.26, 0.018, 0.022], frame)
      const bottom = box(group, `square-bottom-${side}`, [x, 3.08, 0.85], [0.26, 0.018, 0.022], frame)
      const outer = box(group, `square-outer-${side}`, [x + side * 0.125, 3.18, 0.85], [0.018, 0.2, 0.022], frame)
      const inner = box(group, `square-inner-${side}`, [x - side * 0.125, 3.18, 0.85], [0.018, 0.2, 0.022], frame)
      top.rotation.z = bottom.rotation.z = outer.rotation.z = inner.rotation.z = 0
    } else {
      const rim = ring(group, `round-rim-${side}`, [x, 3.18, 0.84], isLab ? 0.19 : 0.165, isLab ? 0.025 : 0.014, frame)
      rim.scale.y = isLab ? 0.82 : 1
      const glass = add(group, `lens-${side}`, new THREE.CircleGeometry(isLab ? 0.175 : 0.15, 30), lens, [x, 3.18, 0.842])
      glass.scale.y = isLab ? 0.82 : 1
    }
    tube(group, [[side * 0.43, 3.2, 0.81], [side * 0.57, 3.22, 0.61], [side * 0.61, 3.18, 0.25]], 0.012, frame, `temple-${side}`)
  }
  tube(group, [[-0.12, 3.2, 0.85], [0, 3.23, 0.875], [0.12, 3.2, 0.85]], 0.013, frame, 'glasses-bridge')
  if (isLab) {
    tube(group, [[-0.47, 3.22, 0.76], [-0.58, 3.28, 0.25], [-0.48, 3.32, -0.28]], 0.025, standard(color), 'goggle-strap-left')
    tube(group, [[0.47, 3.22, 0.76], [0.58, 3.28, 0.25], [0.48, 3.32, -0.28]], 0.025, standard(color), 'goggle-strap-right')
  }
  return group
}

function buildTop(item, color, deep) {
  const group = new THREE.Group()
  const cloth = standard(color)
  const dark = standard(deep)
  const cream = standard('#f6eddc')
  const gold = standard('#cba45d', { metalness: 0.25, roughness: 0.42 })
  if (item.id === 'morality-vest') {
    for (const side of [-1, 1]) {
      const panel = box(group, `vest-panel-${side}`, [side * 0.205, 2.43, 0.475], [0.28, 0.65, 0.055], cloth)
      panel.rotation.z = side * -0.055
    }
  }
  if (item.id === 'top-robe') {
    box(group, 'robe-center-panel', [0, 2.35, 0.535], [0.22, 0.78, 0.035], standard('#a18be0'))
    box(group, 'robe-collar-left', [-0.12, 2.68, 0.55], [0.16, 0.32, 0.035], standard('#584598')).rotation.z = -0.34
    box(group, 'robe-collar-right', [0.12, 2.68, 0.55], [0.16, 0.32, 0.035], standard('#584598')).rotation.z = 0.34
    for (let index = 0; index < 3; index += 1) sphere(group, `robe-gold-button-${index}`, [0.075, 2.52 - index * 0.2, 0.565], [0.023, 0.023, 0.012], gold)
  } else if (item.id === 'top-jacket') {
    for (const side of [-1, 1]) {
      box(group, `jacket-front-${side}`, [side * 0.16, 2.39, 0.525], [0.25, 0.67, 0.045], cloth)
      const lapel = box(group, `jacket-lapel-${side}`, [side * 0.19, 2.67, 0.555], [0.13, 0.28, 0.035], dark)
      lapel.rotation.z = side * 0.36
      box(group, `jacket-pocket-${side}`, [side * 0.2, 2.2, 0.557], [0.17, 0.12, 0.025], dark)
    }
    box(group, 'jacket-open-zip', [0, 2.36, 0.56], [0.025, 0.66, 0.018], standard('#f0c08b'))
  }
  tube(group, [[-0.28, 2.77, 0.48], [-0.17, 2.60, 0.52], [-0.055, 2.53, 0.51]], 0.035, item.id === 'history-robe' ? cream : cloth, 'collar-left')
  tube(group, [[0.28, 2.77, 0.48], [0.17, 2.60, 0.52], [0.055, 2.53, 0.51]], 0.035, item.id === 'history-robe' ? cream : cloth, 'collar-right')
  if (item.id === 'biology-coat' || item.id === 'chemistry-robe') {
    box(group, 'tie', [0, 2.55, 0.535], [0.065, 0.28, 0.025], item.id === 'biology-coat' ? dark : standard('#42577c'))
    for (let index = 0; index < 3; index += 1) sphere(group, `coat-button-${index}`, [0.17, 2.40 - index * 0.18, 0.51], [0.025, 0.025, 0.014], gold)
  } else if (item.id === 'geography-jacket') {
    box(group, 'orange-zip', [0, 2.38, 0.525], [0.025, 0.63, 0.022], standard('#e79b52'))
    box(group, 'map-pocket', [0.23, 2.25, 0.515], [0.2, 0.18, 0.045], dark)
  } else {
    for (let index = 0; index < 3; index += 1) sphere(group, `robe-button-${index}`, [-0.13, 2.48 - index * 0.19, 0.525], [0.027, 0.027, 0.014], gold)
  }
  return group
}

function buildBack(item, color, deep) {
  const group = new THREE.Group()
  const cloth = standard(color)
  const dark = standard(deep)
  const leather = standard('#806047')
  const cream = standard('#f2e7cd')
  group.position.set(0.18, 2.42, -0.36)
  if (ACADEMIC_PACKS.includes(item.id)) {
    // 原 x=0.18 的偏置让包体偏右、上沿被帽兜咬掉一截；居中并下移 0.18、外移 0.05，
    // 背视包体完整、肩带仍压在肩背曲面上。
    group.position.set(0, 2.24, -0.69)
  } else if (item.id === 'morality-satchel') {
    // 侧挎设计保留右侧偏置，只把包体贴近背部曲面。
    group.position.set(0.18, 2.42, -0.64)
  }

  if (item.id === 'back-cape') {
    // 原 z=-0.64 让披风整体离背、侧视像悬空细杆；收 0.06 贴住背部曲面，
    // 顶边下移到 2.81 与肩点齐平（原 2.87 高于肩线）。
    group.position.set(0, 2.46, -0.58)
    const shape = new THREE.Shape()
    shape.moveTo(-0.31, 0.35)
    shape.lineTo(0.31, 0.35)
    shape.lineTo(0.57, -0.68)
    shape.lineTo(0.31, -0.82)
    shape.lineTo(0, -0.72)
    shape.lineTo(-0.31, -0.82)
    shape.lineTo(-0.57, -0.68)
    shape.closePath()
    const cape = add(group, 'cape-cloth', new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.01, bevelSegments: 2 }), standard('#5d477f', { side: THREE.DoubleSide, roughness: 0.86 }))
    cape.rotation.x = -0.08
    for (const x of [-0.28, 0, 0.28]) tube(group, [[x * 0.7, 0.27, 0.05], [x, -0.25, 0.07], [x * 1.45, -0.67, 0.06]], 0.012, standard('#7d64a0'), 'cape-fold')
    cylinder(group, 'cape-collar', [0, 0.36, 0.08], 0.34, 0.34, 0.09, standard('#493664'), 30)
  } else if (item.id === 'back-halo') {
    // 嫩芽叶片顶到 4.52，光环中心 4.5、半高 0.14 会与叶片穿插；
    // 上移到叶片顶部以上并压扁，前视叶片完整落在环下方，侧视环与茎叶前后分离。
    group.position.set(0, 4.62, -0.28)
    const halo = standard('#f3c85d', { emissive: '#d79b2f', emissiveIntensity: 0.55, metalness: 0.25, roughness: 0.28 })
    const ringMesh = ring(group, 'halo-ring', [0, 0, 0], 0.4, 0.045, halo)
    ringMesh.scale.y = 0.24
    const inner = ring(group, 'halo-inner-light', [0, 0, 0.01], 0.4, 0.012, standard('#fff0a6', { emissive: '#ffd875', emissiveIntensity: 0.8 }))
    inner.scale.y = 0.24
    for (let index = 0; index < 8; index += 1) {
      const angle = index * Math.PI / 4
      sphere(group, `halo-spark-${index}`, [Math.cos(angle) * 0.5, Math.sin(angle) * 0.135, 0], [0.025, 0.025, 0.025], halo)
    }
  } else if (item.id === 'back-expedition') {
    // 原 x=0.18 使包体偏右、z=-0.64 在侧视里与背部留空；居中并贴近背部曲面（y 2.4 处背面 z≈-0.53）。
    group.position.set(0, 2.38, -0.56)
    box(group, 'expedition-body', [0, 0, 0], [0.78, 0.82, 0.32], standard('#8a6040'))
    box(group, 'expedition-top', [0, 0.31, 0.18], [0.8, 0.22, 0.09], standard('#4f8176'))
    box(group, 'expedition-pocket', [0, -0.15, 0.21], [0.36, 0.34, 0.11], standard('#6d4932'))
    box(group, 'expedition-flap', [0, 0.03, 0.27], [0.39, 0.13, 0.05], leather)
    box(group, 'expedition-clasp', [0, 0.04, 0.31], [0.09, 0.16, 0.035], standard('#d9b45e', { metalness: 0.35 }))
    for (const side of [-1, 1]) {
      box(group, `expedition-side-pocket-${side}`, [side * 0.32, -0.09, 0.19], [0.16, 0.45, 0.1], standard('#426d63'))
      tube(group, [[side * 0.19, 0.4, 0.08], [side * 0.18, 0.59, 0.06], [0, 0.63, 0.05]], 0.032, leather, `expedition-handle-${side}`)
    }
  } else if (item.id === 'history-scrollpack') {
    box(group, 'scroll-pack-body', [0, 0, 0], [0.72, 0.78, 0.25], cloth)
    box(group, 'scroll-pack-flap', [0, 0.28, 0.15], [0.75, 0.25, 0.08], dark)
    for (const side of [-1, 1]) {
      const roll = cylinder(group, `scroll-roll-${side}`, [side * 0.23, 0.03, -0.18], 0.09, 0.09, 0.92, cream, 20)
      roll.rotation.z = 0.08 * side
      cylinder(group, `scroll-end-${side}`, [side * 0.23, 0.50, -0.18], 0.095, 0.095, 0.035, leather, 20)
    }
  } else if (item.id === 'geography-backpack') {
    box(group, 'hiking-pack', [0, 0, 0], [0.72, 0.82, 0.34], cloth)
    box(group, 'pack-pocket', [0, -0.19, 0.20], [0.5, 0.3, 0.12], dark)
    const bedroll = cylinder(group, 'bedroll', [0, 0.49, 0], 0.14, 0.14, 0.76, cream, 24)
    bedroll.rotation.z = Math.PI / 2
    tube(group, [[-0.3, 0.32, 0.19], [0.3, 0.32, 0.19]], 0.025, leather, 'pack-strap')
  } else if (item.id === 'morality-satchel') {
    const bag = box(group, 'messenger-bag', [0.43, -0.15, 0.04], [0.46, 0.43, 0.2], leather)
    bag.rotation.z = -0.08
    box(group, 'satchel-flap', [0.43, 0.01, 0.16], [0.47, 0.18, 0.06], cloth)
    tube(group, [[-0.3, 0.43, 0.18], [0.02, 0.12, 0.28], [0.36, -0.03, 0.23]], 0.025, leather, 'messenger-strap')
  } else if (item.id === 'biology-leafpack') {
    box(group, 'specimen-frame', [0, 0, 0], [0.67, 0.76, 0.2], dark)
    box(group, 'observation-box', [0, 0.02, 0.14], [0.51, 0.55, 0.08], standard('#cfe8d5', { transparent: true, opacity: 0.55, roughness: 0.2 }))
    iconLeaf(group, '#9bd17f', [0, 0.03, 0.21], 1.8)
    cylinder(group, 'specimen-tube', [0.39, -0.02, 0.02], 0.055, 0.055, 0.52, cream, 16)
  } else {
    box(group, 'reagent-rack', [0, 0, 0], [0.76, 0.65, 0.25], cloth)
    for (const side of [-1, 0, 1]) {
      const flask = cylinder(group, `tube-${side}`, [side * 0.22, 0.06, 0.17], 0.065, 0.075, 0.4, standard(side === 0 ? '#9ed9ce' : '#c5b4e3', { transparent: true, opacity: 0.75 }), 18)
      cylinder(group, `tube-cap-${side}`, [side * 0.22, 0.29, 0.17], 0.07, 0.07, 0.06, dark, 18)
      flask.rotation.z = side * 0.06
    }
  }
  for (const side of [-1, 1]) {
    // 肩带只覆盖肩背到腋下，不能沿帽兜延伸到头顶。
    tube(group, [[side * 0.25, 0.34, 0.10], [side * 0.34, 0.04, 0.22], [side * 0.31, -0.28, 0.18]], 0.024, leather, `shoulder-strap-${side}`)
  }
  return group
}

function buildTool(item, color, deep) {
  const group = new THREE.Group()
  group.position.set(0.72, 1.78, 0.42)
  group.rotation.z = -0.12
  const gold = standard('#c89d52', { metalness: 0.4, roughness: 0.36 })
  const cream = standard('#fff2d7')
  const dark = standard(deep)
  const glass = standard('#bfe6e1', { transparent: true, opacity: 0.62, roughness: 0.16 })

  if (item.id === 'history-scroll') {
    const paper = box(group, 'open-scroll', [0, 0.03, 0], [0.43, 0.57, 0.025], cream)
    paper.rotation.z = 0.06
    for (const y of [-0.28, 0.34]) {
      const rod = cylinder(group, 'scroll-rod', [0, y, 0.01], 0.035, 0.035, 0.54, gold, 16)
      rod.rotation.z = Math.PI / 2
    }
    for (let line = 0; line < 4; line += 1) box(group, `scroll-text-${line}`, [0, 0.16 - line * 0.09, 0.02], [0.28 - (line % 2) * 0.07, 0.012, 0.008], standard('#9c8a68'))
  } else if (item.id === 'geography-compass') {
    add(group, 'compass-body', new THREE.CylinderGeometry(0.22, 0.22, 0.07, 32), gold).rotation.x = Math.PI / 2
    add(group, 'compass-face', new THREE.CircleGeometry(0.18, 32), cream, [0, 0, 0.041])
    ring(group, 'compass-ring', [0, 0, 0.05], 0.195, 0.018, gold)
    const needle = box(group, 'compass-needle', [0, 0, 0.06], [0.035, 0.25, 0.012], standard(color))
    needle.rotation.z = -0.55
    ring(group, 'compass-handle', [0, 0.27, 0], 0.055, 0.014, gold)
  } else if (item.id === 'morality-book') {
    box(group, 'notebook', [0, 0, 0], [0.4, 0.54, 0.09], standard(color))
    box(group, 'book-pages', [0.025, -0.015, 0.052], [0.34, 0.47, 0.025], cream)
    tube(group, [[-0.14, 0.13, 0.075], [-0.03, 0.13, 0.078], [0.08, 0.13, 0.075]], 0.009, gold, 'book-title-line')
    for (let line = 0; line < 3; line += 1) box(group, `book-line-${line}`, [0.02, 0.04 - line * 0.08, 0.071], [0.23, 0.012, 0.008], standard('#ac9d83'))
  } else if (item.id === 'biology-lens') {
    cylinder(group, 'microscope-base', [0, -0.28, 0], 0.22, 0.25, 0.08, dark, 24)
    tube(group, [[0, -0.24, 0], [0.12, -0.02, 0], [0.08, 0.23, 0]], 0.045, standard(color), 'microscope-arm')
    const barrel = cylinder(group, 'microscope-barrel', [-0.04, 0.18, 0.04], 0.065, 0.085, 0.3, cream, 20)
    barrel.rotation.z = -0.35
    cylinder(group, 'microscope-lens', [-0.09, 0.02, 0.04], 0.04, 0.05, 0.09, gold, 18)
    box(group, 'specimen-stage', [-0.03, -0.04, 0.03], [0.25, 0.035, 0.18], dark)
  } else {
    const flask = add(group, 'conical-flask', new THREE.ConeGeometry(0.19, 0.43, 26), glass, [0, -0.05, 0])
    flask.rotation.x = Math.PI
    cylinder(group, 'flask-neck', [0, 0.22, 0], 0.065, 0.075, 0.2, glass, 20)
    cylinder(group, 'flask-rim', [0, 0.33, 0], 0.08, 0.08, 0.035, gold, 20)
    add(group, 'star-potion', new THREE.SphereGeometry(0.07, 16, 12), standard('#8f7ac8', { emissive: '#6d5aa8', emissiveIntensity: 0.3 }), [0, -0.12, 0.03])
  }
  return group
}

function buildBadge(item, color) {
  const group = new THREE.Group()
  group.position.set(0.22, 2.34, 0.64)
  group.scale.setScalar(1.2)
  const gold = standard('#cba35c', { metalness: 0.42, roughness: 0.35 })
  const enamel = standard(color)
  add(group, 'badge-disc', new THREE.CylinderGeometry(0.13, 0.13, 0.035, 28), gold).rotation.x = Math.PI / 2
  add(group, 'badge-enamel', new THREE.CircleGeometry(0.102, 28), enamel, [0, 0, 0.021])
  if (item.id === 'history-badge') {
    ring(group, 'bronze-time-ring', [0, 0, 0.032], 0.065, 0.009, gold)
    box(group, 'clock-hand', [0.018, 0.018, 0.038], [0.012, 0.085, 0.009], gold).rotation.z = -0.5
  } else if (item.id === 'geography-badge') {
    for (const [side, x, height] of [[-1, -0.035, 0.085], [1, 0.035, 0.115]]) {
      const peak = add(group, `mountain-peak-${side < 0 ? 'left' : 'right'}`, new THREE.ConeGeometry(0.047, height, 3), gold, [x, -0.005, 0.035])
      peak.rotation.z = Math.PI
      peak.rotation.y = side * 0.18
    }
    tube(group, [[-0.07, -0.052, 0.04], [0, -0.035, 0.04], [0.07, -0.052, 0.04]], 0.006, gold, 'contour-line')
  } else if (item.id === 'morality-badge') {
    box(group, 'scale-post', [0, -0.005, 0.035], [0.011, 0.105, 0.011], gold)
    box(group, 'scale-beam', [0, 0.04, 0.035], [0.14, 0.011, 0.011], gold)
    box(group, 'scale-base', [0, -0.058, 0.035], [0.085, 0.012, 0.012], gold)
    for (const side of [-1, 1]) {
      const label = side < 0 ? 'left' : 'right'
      tube(group, [[side * 0.059, 0.036, 0.038], [side * 0.059, -0.018, 0.038]], 0.005, gold, `scale-chain-${label}`)
      const pan = ring(group, `scale-pan-${label}`, [side * 0.059, -0.03, 0.04], 0.026, 0.007, gold)
      pan.scale.y = 0.38
    }
  } else if (item.id === 'biology-badge') {
    iconLeaf(group, '#d7e8b3', [0, 0, 0.04], 0.8)
  } else {
    for (let axis = 0; axis < 3; axis += 1) {
      const orbit = ring(group, `atom-badge-orbit-${axis}`, [0, 0, 0.035], 0.067, 0.007, gold)
      orbit.scale.y = 0.43
      orbit.rotation.z = axis * Math.PI / 3
    }
  }
  return group
}

function buildBackground(item, color) {
  const group = new THREE.Group()
  const accent = standard(color, {
    transparent: true, opacity: 0.2, depthWrite: false,
    side: THREE.DoubleSide, roughness: 1
  })
  const gold = standard('#b99b58', {
    transparent: true, opacity: 0.24, depthWrite: false,
    side: THREE.DoubleSide, roughness: 1
  })
  const pale = standard('#f6f0dc', {
    transparent: true, opacity: 0.34, depthWrite: false,
    side: THREE.DoubleSide, roughness: 1
  })
  const backdrop = (object) => {
    object.castShadow = false
    object.receiveShadow = false
    object.renderOrder = -10
    return object
  }
  const addBackdrop = (name, geometry, material, position) => backdrop(add(group, name, geometry, material, position))

  if (item.id === 'history-bg') {
    addBackdrop('backdrop-scroll', new THREE.BoxGeometry(0.58, 2.35, 0.025), pale, [-1.32, 2.55, -1.7])
    for (const x of [-1.63, -1.01]) addBackdrop('scroll-rod', new THREE.CylinderGeometry(0.035, 0.035, 2.5, 12), gold, [x, 2.55, -1.68])
    for (let index = 0; index < 4; index += 1) {
      addBackdrop('scroll-ink-line', new THREE.BoxGeometry(0.34 - index * 0.035, 0.018, 0.012), accent, [-1.32, 3.1 - index * 0.28, -1.66])
    }
    addBackdrop('distant-city', new THREE.BoxGeometry(1.25, 0.48, 0.04), accent, [1.12, 0.62, -1.55])
    for (let index = 0; index < 4; index += 1) {
      addBackdrop('city-crenel', new THREE.BoxGeometry(0.16, 0.18, 0.04), accent, [0.62 + index * 0.32, 0.94, -1.54])
    }
    tube(group, [[0.35, 1.1, -1.62], [0.75, 1.55, -1.62], [1.1, 1.18, -1.62], [1.55, 1.68, -1.62]], 0.018, accent, 'distant-mountain')
  } else if (item.id === 'geography-bg') {
    for (let line = 0; line < 5; line += 1) {
      const points = []
      for (let step = 0; step <= 8; step += 1) {
        const x = -1.8 + step * 0.45
        points.push([x, 1.15 + line * 0.52 + Math.sin(step * 0.85 + line) * 0.16, -1.65])
      }
      const contour = tube(group, points, 0.009, accent, line === 0 ? 'backdrop-contours' : `contour-${line}`)
      backdrop(contour)
    }
    for (const [x, height] of [[-1.1, 0.9], [1.12, 1.2]]) {
      const mountain = addBackdrop('distant-peak', new THREE.ConeGeometry(0.48, height, 3), accent, [x, 0.65 + height / 2, -1.72])
      mountain.rotation.y = 0.35
    }
    tube(group, [[-1.45, 3.55, -1.5], [-0.7, 3.85, -1.5], [0.1, 3.55, -1.5], [0.9, 3.78, -1.5], [1.48, 3.42, -1.5]], 0.012, gold, 'flight-route')
  } else if (item.id === 'morality-bg') {
    addBackdrop('backdrop-arch', new THREE.BoxGeometry(0.11, 2.65, 0.08), accent, [-1.02, 2.05, -1.65])
    addBackdrop('arch-column-right', new THREE.BoxGeometry(0.11, 2.65, 0.08), accent, [1.02, 2.05, -1.65])
    const arch = addBackdrop('arch-top', new THREE.TorusGeometry(1.02, 0.05, 8, 36, Math.PI), accent, [0, 3.32, -1.65])
    arch.rotation.z = 0
    for (const x of [-1.02, 1.02]) {
      addBackdrop('arch-base', new THREE.BoxGeometry(0.34, 0.12, 0.12), gold, [x, 0.72, -1.62])
    }
    for (const side of [-1, 1]) {
      tube(group, [[side * 1.28, 1.1, -1.45], [side * 1.42, 1.75, -1.45], [side * 1.3, 2.35, -1.45]], 0.018, gold, 'olive-branch')
      for (let index = 0; index < 3; index += 1) {
        const leaf = sphere(group, 'olive-leaf', [side * (1.23 + index * 0.055), 1.4 + index * 0.28, -1.43], [0.055, 0.13, 0.018], accent)
        leaf.rotation.z = side * 0.65
        backdrop(leaf)
      }
    }
  } else if (item.id === 'biology-bg') {
    for (const [x, y, scale, rotation] of [[-1.38, 2.55, 1.8, -0.5], [1.38, 1.65, 1.45, 0.55], [1.25, 3.55, 1.1, -0.25]]) {
      const leaf = sphere(group, x < 0 ? 'backdrop-leaves' : 'specimen-leaf', [x, y, -1.62], [0.16 * scale, 0.42 * scale, 0.025], accent)
      leaf.rotation.z = rotation
      backdrop(leaf)
      tube(group, [[x, y - 0.34 * scale, -1.57], [x, y + 0.34 * scale, -1.57]], 0.009, gold, 'leaf-vein')
    }
    for (const [x, y, radius] of [[-1.22, 3.72, 0.22], [1.35, 2.85, 0.17]]) {
      backdrop(ring(group, 'cell-membrane', [x, y, -1.55], radius, 0.012, gold))
      backdrop(sphere(group, 'cell-nucleus', [x + 0.04, y - 0.02, -1.53], [radius * 0.28, radius * 0.28, 0.018], accent))
    }
  } else if (item.id === 'chemistry-bg') {
    for (let index = 0; index < 7; index += 1) {
      addBackdrop(index === 0 ? 'backdrop-grid' : 'grid-vertical', new THREE.BoxGeometry(0.009, 3.8, 0.012), accent, [-1.65 + index * 0.55, 2.45, -1.75])
    }
    for (let index = 0; index < 6; index += 1) {
      addBackdrop('grid-horizontal', new THREE.BoxGeometry(3.35, 0.009, 0.012), accent, [0, 0.75 + index * 0.62, -1.75])
    }
    for (const [x, y, scale] of [[-1.3, 2.95, 1], [1.32, 3.45, 0.75]]) {
      for (let axis = 0; axis < 3; axis += 1) {
        const orbit = ring(group, 'background-atom-orbit', [x, y, -1.55], 0.25 * scale, 0.009, gold)
        orbit.rotation.x = axis * Math.PI / 3
        backdrop(orbit)
      }
    }
    addBackdrop('distant-flask-neck', new THREE.BoxGeometry(0.12, 0.42, 0.04), pale, [1.3, 1.22, -1.5])
    const flask = addBackdrop('distant-flask-body', new THREE.ConeGeometry(0.3, 0.55, 4), pale, [1.3, 0.83, -1.5])
    flask.rotation.z = Math.PI
  }
  return group
}

function buildAccessoryPlaceholder(item) {
  const object = new THREE.Group()
  object.userData.accessoryModel = item.model
  object.userData.renderOrder = Number.isFinite(item.renderOrder)
    ? item.renderOrder
    : (SLOT_RENDER_ORDER[item.slot] ?? 0)
  object.userData.outfitZ = item.outfitZ || null
  return object
}

export function buildWearable(item, context = {}) {
  let object
  if (item.coatUvOnly) {
    // 身体服饰 B1 上衣只走衣身 role=1 UV 配色/图案，不生成程序化上衣网格
    object = new THREE.Group()
  } else if (item.model) {
    // beta.8 GLB 配饰：根矩阵已含默认 transform，加载后直接挂到 normalized avatar root。
    object = buildAccessoryPlaceholder(item)
  } else {
    const color = item.color || context.themeColor || (item.slot === 'top' ? outfitColor(item.id) : '#cba45d')
    const deep = context.themeDeep || color
    switch (item.slot) {
      case 'headwear': object = buildHeadwear(item, color, deep); break
      case 'glasses': case 'mask': object = buildGlasses(item, color, deep); break
      case 'top': object = buildTop(item, color, deep); break
      case 'back': object = buildBack(item, color, deep); break
      case 'tool': object = buildTool(item, color, deep); break
      case 'badge': object = buildBadge(item, color); break
      case 'bg': object = buildBackground(item, color); break
      default: object = new THREE.Group()
    }
  }
  object.name = `wear-${item.id}`
  object.userData.itemId = item.id
  object.userData.slot = item.slot
  object.userData.visibility = item.visibility
  return object
}

export class WearableRig {
  constructor(options = {}) {
    this.root = new THREE.Group()
    this.root.name = 'wardrobe-wearables'
    this.view = 'full'
    this.look = {}
    this.loading = new Set()
    this.disposed = false
    this.loadAccessory = options.loadAccessory || loadAccessoryScene
  }

  applyLook(look) {
    if (this.disposed) return
    this.look = resolveLook(look)
    for (const slot of RIG_SLOTS) {
      const id = this.look[slot]
      const item = id ? ITEM_MAP.get(id) : undefined
      const previous = this.root.children.find((child) => child.userData.slot === slot)
      if (previous && (!item || previous.userData.itemId !== item.id)) this.remove(previous)
      if (!item) continue
      let object = this.root.children.find((child) => child.userData.slot === slot)
      if (!object) {
        object = buildWearable(item, { themeColor: item.color, themeDeep: item.color })
        this.root.add(object)
        if (item.model) this.startAccessoryLoad(object, item)
      }
      if (item.outfitZ) applyOutfitZ(item, object, this.look.top)
      object.visible = VIEW_RANK[item.visibility] <= VIEW_RANK[this.view]
    }
  }

  startAccessoryLoad(object, item) {
    const token = Symbol('accessory-load')
    object.userData.loadToken = token
    const job = Promise.resolve(this.loadAccessory(item, this.look?.top))
      .then((scene) => {
        if (!scene) return
        const stale = this.disposed
          || object.userData.loadToken !== token
          || !this.root.children.includes(object)
        if (stale) {
          disposeSceneTree(scene)
          return
        }
        // 加载完成前可能已经换过上衣，按当前 look.top 再对齐一次徽章 z
        applyOutfitZ(item, scene, this.look?.top)
        object.add(scene)
        object.userData.loaded = true
      })
      .catch((error) => {
        console.warn(`[xingya] 配饰模型加载失败 ${item.id}:`, error)
      })
      .finally(() => {
        this.loading.delete(job)
      })
    this.loading.add(job)
  }

  /** 等待当前所有 GLB 配饰加载完成（快照渲染前调用，避免截到空配饰） */
  async whenReady() {
    while (this.loading.size && !this.disposed) {
      await Promise.allSettled([...this.loading])
    }
  }

  setView(view) {
    this.view = view
    this.root.children.forEach((object) => {
      const visibility = object.userData.visibility
      if (visibility) object.visible = VIEW_RANK[visibility] <= VIEW_RANK[view]
    })
  }

  getBackgroundTheme() {
    const id = this.look.bg
    return id ? ITEM_MAP.get(id)?.theme : undefined
  }

  remove(child) {
    child.userData.loadToken = null
    child.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      if (!(object.geometry && object.geometry.userData && object.geometry.userData.sharedAsset)) {
        object.geometry?.dispose?.()
      }
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((mat) => {
        if (mat && !(mat.userData && mat.userData.sharedAsset)) mat.dispose?.()
      })
    })
    this.root.remove(child)
  }

  clear() {
    [...this.root.children].forEach((child) => this.remove(child))
  }

  dispose() {
    this.disposed = true
    this.clear()
    this.loading.clear()
  }
}
