/** 星芽基础模型归一化 + 嫩芽/领结/罗盘/嘴型（由原型 src/v3/model-character.ts 转译）。 */
import * as THREE from 'three'

const SKIN = 0xf0c3a7
const GOLD = 0xc79a4e
const MINT = 0x6fb59a
const TEAL = 0x347f6d
const CREAM = 0xfff4dc
const DARK = 0x68474a

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.02, ...options })
}

function mesh(parent, name, geometry, mat, position) {
  const object = new THREE.Mesh(geometry, mat)
  object.name = name
  object.position.set(...position)
  object.castShadow = true
  object.receiveShadow = true
  parent.add(object)
  return object
}

export function normalizeAvatar(source, height = 4.15) {
  const wrapper = new THREE.Group()
  wrapper.name = 'normalized-avatar'
  wrapper.add(source)
  source.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(source)
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const scale = height / size.y
  source.scale.multiplyScalar(scale)
  source.position.x = (source.position.x - center.x) * scale
  source.position.z = (source.position.z - center.z) * scale
  source.position.y = (source.position.y - box.min.y) * scale
  source.updateMatrixWorld(true)
  wrapper.updateMatrixWorld(true)
  const aligned = new THREE.Box3().setFromObject(source)
  source.position.y -= aligned.min.y
  source.updateMatrixWorld(true)
  wrapper.updateMatrixWorld(true)
  return wrapper
}

function tube(parent, points, radius, mat) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)))
  return mesh(parent, 'smile-line', new THREE.TubeGeometry(curve, 16, radius, 6, false), mat, [0, 0, 0])
}

export function buildStarSproutAccessories() {
  const root = new THREE.Group()
  root.name = 'star-accessories'

  const sprout = new THREE.Group()
  sprout.name = 'sprout'
  sprout.position.set(0.02, 4.04, -0.02)
  root.add(sprout)
  tube(sprout, [[0, 0, 0], [0.015, 0.13, 0.01], [0.065, 0.23, 0.025]], 0.017, material(TEAL))
  const leafMaterial = material(0x78bd88, { side: THREE.DoubleSide })
  const lightLeafMaterial = material(0x9bd49d, { side: THREE.DoubleSide })
  const leftLeaf = mesh(sprout, 'leaf-left', new THREE.SphereGeometry(1, 20, 14), leafMaterial, [-0.10, 0.22, 0.03])
  leftLeaf.scale.set(0.085, 0.18, 0.026)
  leftLeaf.rotation.z = 0.86
  leftLeaf.rotation.x = 0.16
  const rightLeaf = mesh(sprout, 'leaf-right', new THREE.SphereGeometry(1, 20, 14), lightLeafMaterial, [0.15, 0.26, 0.015])
  rightLeaf.scale.set(0.095, 0.195, 0.027)
  rightLeaf.rotation.z = -0.82
  rightLeaf.rotation.x = -0.1

  const bow = new THREE.Group()
  bow.name = 'leaf-bow'
  bow.position.set(0, 2.72, 0.43)
  root.add(bow)
  for (const side of [-1, 1]) {
    const leaf = mesh(bow, `bow-leaf-${side}`, new THREE.SphereGeometry(1, 20, 12), material(side < 0 ? MINT : 0x8acbab), [side * 0.105, 0.015, 0])
    leaf.scale.set(0.13, 0.066, 0.035)
    leaf.rotation.z = side * 0.36
  }
  mesh(bow, 'bow-knot', new THREE.SphereGeometry(0.045, 16, 12), material(GOLD, { metalness: 0.25, roughness: 0.42 }), [0, 0, 0.025])

  const compass = new THREE.Group()
  compass.name = 'seed-compass'
  compass.position.set(-0.35, 2.16, 0.47)
  compass.rotation.z = -0.12
  root.add(compass)
  mesh(compass, 'compass-body', new THREE.CylinderGeometry(0.17, 0.17, 0.045, 32), material(GOLD, { metalness: 0.5, roughness: 0.35 }), [0, 0, 0]).rotation.x = Math.PI / 2
  mesh(compass, 'compass-face', new THREE.CircleGeometry(0.137, 32), material(CREAM), [0, 0, 0.027])
  mesh(compass, 'compass-ring', new THREE.TorusGeometry(0.15, 0.015, 8, 32), material(0xe0c17b, { metalness: 0.4, roughness: 0.36 }), [0, 0, 0.034])
  const needleShape = new THREE.Shape()
  needleShape.moveTo(0, 0.095)
  needleShape.lineTo(0.027, 0)
  needleShape.lineTo(0, -0.088)
  needleShape.lineTo(-0.027, 0)
  needleShape.closePath()
  mesh(compass, 'compass-needle', new THREE.ShapeGeometry(needleShape), material(TEAL), [0, 0, 0.043])
  mesh(compass, 'compass-pin', new THREE.SphereGeometry(0.023, 14, 10), material(GOLD), [0, 0, 0.052])
  mesh(compass, 'compass-loop', new THREE.TorusGeometry(0.04, 0.011, 7, 18), material(GOLD), [0, 0.19, 0])
  tube(root, [[0.23, 2.66, 0.40], [0.03, 2.45, 0.45], [-0.18, 2.29, 0.48], [-0.34, 2.33, 0.48]], 0.017, material(0x76523e))

  // 嘴部位置由基础模型的脸部比例确定；使用独立的三维小嘴，避免改坏 UV 贴图。
  const mouths = {}
  for (const mood of ['calm', 'happy', 'think', 'surprise']) {
    const mouth = new THREE.Group()
    mouth.name = `mouth-${mood}`
    mouth.position.set(0, 2.68, 0.835)
    root.add(mouth)
    mouths[mood] = mouth
    if (mood === 'calm') {
      tube(mouth, [[-0.052, 0.006, 0], [0, -0.009, 0.008], [0.052, 0.006, 0]], 0.008, material(DARK))
    } else if (mood === 'happy') {
      const open = mesh(mouth, 'happy-mouth', new THREE.SphereGeometry(1, 20, 14), material(0x75434a), [0, -0.018, 0.006])
      open.scale.set(0.082, 0.057, 0.014)
      const tongue = mesh(mouth, 'happy-tongue', new THREE.SphereGeometry(1, 16, 10), material(0xe58d91), [0, -0.041, 0.018])
      tongue.scale.set(0.047, 0.022, 0.007)
      tube(mouth, [[-0.085, 0.012, 0.006], [-0.04, 0.033, 0.012], [0, 0.026, 0.014], [0.04, 0.033, 0.012], [0.085, 0.012, 0.006]], 0.007, material(DARK))
    } else if (mood === 'think') {
      tube(mouth, [[-0.045, -0.004, 0], [0.006, -0.014, 0.008], [0.052, 0.009, 0]], 0.008, material(DARK))
    } else {
      const open = mesh(mouth, 'surprised-mouth', new THREE.SphereGeometry(1, 18, 12), material(0x75434a), [0, -0.012, 0.008])
      open.scale.set(0.037, 0.052, 0.014)
    }
    mouth.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = false
        child.receiveShadow = false
        child.renderOrder = 4
      }
    })
  }

  return {
    root,
    mouths,
    setMood(mood) {
      for (const [name, mouth] of Object.entries(mouths)) mouth.visible = name === mood
    }
  }
}

export const xingyaFaceMaterials = { SKIN, CREAM }
