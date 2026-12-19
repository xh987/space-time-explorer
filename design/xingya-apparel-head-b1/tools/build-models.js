import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const C = {
  cream: 0xfff3d8, white: 0xfffcf2, ink: 0x493d3c, navy: 0x38566b,
  gold: 0xc99b4e, goldLight: 0xe4c477, copper: 0xb9784d, wood: 0x9a6545,
  red: 0xdf5b58, redDark: 0xb94448, coral: 0xef8174, green: 0x5e9c68,
  greenLight: 0x8cbf79, blue: 0x73b8c8, blueDark: 0x477f9a,
  pink: 0xef9b9b, yellow: 0xf0c85e, purple: 0x9d83ba, pearl: 0xfff5df,
  lens: 0xbfe5e8, darkLens: 0x526c78, hair: 0x66483e
}
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.68, metalness: 0.02, ...o })
const M = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, mat(v)]))
M.gold = mat(C.gold, { metalness: 0.48, roughness: 0.34 })
M.goldLight = mat(C.goldLight, { metalness: 0.42, roughness: 0.36 })
M.pearl = mat(C.pearl, { roughness: 0.28, metalness: 0.04 })
M.lens = mat(C.lens, { transparent: true, opacity: 0.24, roughness: 0.16, metalness: 0, depthWrite: false, side: THREE.DoubleSide })
M.darkLens = mat(C.darkLens, { transparent: true, opacity: 0.34, roughness: 0.22, depthWrite: false, side: THREE.DoubleSide })

function add(parent, name, geometry, material, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = name
  mesh.position.set(...p)
  mesh.rotation.set(...r)
  mesh.scale.set(...s)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}
function sphere(parent, name, material, p, s = [1, 1, 1], seg = 20) {
  return add(parent, name, new THREE.SphereGeometry(1, seg, Math.max(10, Math.round(seg * 0.65))), material, p, [0, 0, 0], s)
}
function rbox(parent, name, material, p, size, radius = 0.03, r = [0, 0, 0]) {
  return add(parent, name, new RoundedBoxGeometry(size[0], size[1], size[2], 3, radius), material, p, r)
}
function cylinder(parent, name, material, p, rt, rb, h, r = [0, 0, 0], seg = 20) {
  return add(parent, name, new THREE.CylinderGeometry(rt, rb, h, seg, 1, false), material, p, r)
}
function tube(parent, name, material, points, radius = 0.025, segments = 20, radial = 7) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  return add(parent, name, new THREE.TubeGeometry(curve, segments, radius, radial, false), material)
}
function torus(parent, name, material, p, radius, tubeRadius, r = [0, 0, 0], scale = [1, 1, 1], seg = 28) {
  return add(parent, name, new THREE.TorusGeometry(radius, tubeRadius, 8, seg), material, p, r, scale)
}
function roundedShape(points, radius = 0.04) {
  const vec = points.map((p) => new THREE.Vector2(p[0], p[1]))
  const shape = new THREE.Shape()
  for (let i = 0; i < vec.length; i += 1) {
    const prev = vec[(i + vec.length - 1) % vec.length]
    const cur = vec[i]
    const next = vec[(i + 1) % vec.length]
    const a = prev.clone().sub(cur)
    const b = next.clone().sub(cur)
    const distance = Math.min(radius, a.length() * 0.35, b.length() * 0.35)
    a.normalize().multiplyScalar(distance)
    b.normalize().multiplyScalar(distance)
    const start = cur.clone().add(a)
    const end = cur.clone().add(b)
    if (i === 0) shape.moveTo(start.x, start.y)
    else shape.lineTo(start.x, start.y)
    shape.quadraticCurveTo(cur.x, cur.y, end.x, end.y)
  }
  shape.closePath()
  return shape
}
function plate(parent, name, material, points, p, depth = 0.07, radius = 0.035, r = [0, 0, 0]) {
  const geometry = new THREE.ExtrudeGeometry(roundedShape(points, radius), {
    depth, bevelEnabled: true, bevelSegments: 3, steps: 1,
    bevelSize: Math.min(0.018, radius * 0.45), bevelThickness: 0.014, curveSegments: 8
  })
  geometry.translate(0, 0, -depth / 2)
  return add(parent, name, geometry, material, p, r)
}
function roundedRectPoints(w, h, r, segments = 3) {
  const points = []
  const corners = [
    [w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, Math.PI / 2],
    [-w / 2 + r, -h / 2 + r, Math.PI], [w / 2 - r, -h / 2 + r, Math.PI * 1.5]
  ]
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= segments; i += 1) {
      const a = start + i / segments * Math.PI / 2
      points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
    }
  }
  return points
}
function ovalPoints(rx, ry, segments = 32) {
  return Array.from({ length: segments }, (_, i) => {
    const a = i / segments * Math.PI * 2
    return [Math.cos(a) * rx, Math.sin(a) * ry]
  })
}
function lensRing(parent, name, shapePoints, p, frameMaterial = M.gold, frame = true, lens = true) {
  const group = new THREE.Group(); group.name = name; group.position.set(...p); parent.add(group)
  if (lens) {
    const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(shapePoints.map(([x, y]) => new THREE.Vector2(x * 0.91, y * 0.88))), {
      depth: 0.014, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 4
    })
    geometry.translate(0, 0, -0.007)
    add(group, `${name}-transparent-lens`, geometry, M.lens, [0, 0, 0.006])
  }
  if (frame) {
    // Low-count polygons are rounded once. Densely sampled ovals are already smooth.
    const outer = shapePoints.length <= 8
      ? roundedShape(shapePoints, 0.050)
      : new THREE.Shape(shapePoints.map(([x, y]) => new THREE.Vector2(x, y)))
    const innerPoints = shapePoints.map(([x, y]) => new THREE.Vector2(x * 0.86, y * 0.83)).reverse()
    outer.holes.push(new THREE.Path(innerPoints))
    const geometry = new THREE.ExtrudeGeometry(outer, { depth: 0.040, bevelEnabled: true, bevelSize: 0.009, bevelThickness: 0.009, bevelSegments: 2, curveSegments: 4 })
    geometry.translate(0, 0, -0.020)
    add(group, `${name}-rounded-rim`, geometry, frameMaterial)
  }
  return group
}
function glassesBase(root, id, opts = {}) {
  const group = new THREE.Group(); group.name = id; root.add(group)
  const shape = opts.shape || roundedRectPoints(0.54, 0.42, 0.11)
  for (const side of [-1, 1]) {
    const cx = side * 0.31
    lensRing(group, `${side < 0 ? 'L' : 'R'}-lens`, shape, [cx, 0, 0.04], opts.frameMaterial || M.gold, opts.frame !== false, opts.lens !== false)
    tube(group, `${side < 0 ? 'L' : 'R'}-temple-rounded-outside`, opts.templeMaterial || M.navy, [
      [side * 0.55, 0.035, 0.025], [side * 0.79, 0.055, -0.025],
      [side * 1.00, 0.025, -0.15], [side * 1.06, -0.005, -0.34], [side * 1.04, -0.055, -0.43]
    ], 0.022, 22, 7)
    sphere(group, `${side < 0 ? 'L' : 'R'}-temple-tip`, opts.templeMaterial || M.navy, [side * 1.04, -0.055, -0.43], [0.030, 0.030, 0.045], 14)
    sphere(group, `${side < 0 ? 'L' : 'R'}-nose-pad`, M.pearl, [side * 0.09, -0.095, 0.075], [0.030, 0.050, 0.020], 14)
  }
  tube(group, 'rounded-bridge', opts.frameMaterial || M.gold, [[-0.09, 0.055, 0.035], [0, 0.095, 0.065], [0.09, 0.055, 0.035]], 0.022, 14, 7)
  return group
}
function softHatSeat(root, color = C.navy, radius = 1) {
  const matSeat = mat(color, { roughness: 0.86 })
  sphere(root, 'soft-cap-seat-intentional-hair-contact', matSeat, [0, -0.13, -0.035], [0.62 * radius, 0.18, 0.51 * radius], 24)
  torus(root, 'rounded-hat-band', M.gold, [0, -0.205, -0.035], 0.59 * radius, 0.025, [Math.PI / 2, 0, 0], [1, 0.83, 1], 32)
}
function clipBacking(root, color = C.gold) {
  rbox(root, 'hidden-duckbill-clip-connector', mat(color), [0, -0.015, -0.075], [0.13, 0.30, 0.055], 0.025, [0.08, 0, 0])
  sphere(root, 'soft-hair-grip-pad-intentional-contact', mat(C.wood), [0, -0.02, -0.112], [0.075, 0.16, 0.025], 14)
}
function earHook(root, side, material = M.gold) {
  tube(root, `${side < 0 ? 'L' : 'R'}-rounded-ear-hook`, material, [
    [side * 0.98, 3.03, 0.19], [side * 1.07, 2.98, 0.25],
    [side * 1.06, 2.88, 0.31], [side * 1.00, 2.84, 0.33]
  ], 0.018, 18, 7)
  torus(root, `${side < 0 ? 'L' : 'R'}-jump-ring`, material, [side * 1.00, 2.80, 0.33], 0.052, 0.014, [0, 0, 0], [1, 1, 1], 20)
}

const BUILDERS = {
  'ah1-hat-crane'(root) {
    softHatSeat(root, C.blueDark, 0.92)
    plate(root, 'crane-left-rounded-wing', M.white, [[-0.05, 0.05], [-0.55, 0.28], [-0.68, 0.20], [-0.45, -0.02], [-0.12, -0.08]], [-0.03, 0.14, 0.02], 0.075, 0.045, [0.03, 0.08, -0.05])
    plate(root, 'crane-right-rounded-wing', M.cream, [[0.04, 0.04], [0.40, 0.34], [0.57, 0.30], [0.44, 0.04], [0.15, -0.08]], [0.02, 0.12, -0.01], 0.075, 0.045, [-0.02, -0.10, 0.03])
    plate(root, 'crane-body-fold', M.blue, [[-0.23, -0.06], [0.12, -0.02], [0.25, 0.12], [0.02, 0.20], [-0.20, 0.10]], [0, 0.08, 0.09], 0.10, 0.035)
    tube(root, 'crane-short-neck-blunt', M.white, [[0.15, 0.16, 0.08], [0.26, 0.31, 0.10], [0.37, 0.32, 0.12]], 0.045, 14, 8)
    sphere(root, 'crane-rounded-head', M.white, [0.39, 0.32, 0.12], [0.075, 0.060, 0.060], 16)
    plate(root, 'crane-blunt-beak', M.yellow, [[0, 0.025], [0.15, 0], [0, -0.025]], [0.48, 0.315, 0.12], 0.045, 0.018)
    plate(root, 'crane-tail-fold', M.blueDark, [[-0.17, 0.04], [-0.40, 0.12], [-0.31, -0.08], [-0.12, -0.10]], [-0.03, 0.04, -0.08], 0.06, 0.025)
  },
  'ah1-hat-windmill'(root) {
    softHatSeat(root, C.green, 0.86)
    cylinder(root, 'windmill-short-fixed-post', M.wood, [0, 0.02, -0.02], 0.035, 0.045, 0.40, [0, 0, 0], 16)
    const hub = new THREE.Group(); hub.name = 'windmill-fixed-hub'; hub.position.set(0, 0.22, 0.10); root.add(hub)
    for (let i = 0; i < 4; i += 1) {
      const blade = new THREE.Group(); blade.name = `rounded-blade-${i}`; blade.rotation.z = i * Math.PI / 2 + 0.18; hub.add(blade)
      rbox(blade, 'cream-rounded-sail', i % 2 ? M.cream : M.blue, [0, 0.20, 0], [0.19, 0.31, 0.055], 0.055, [0, 0, -0.10])
      rbox(blade, 'windmill-blade-spar', M.wood, [0, 0.17, -0.033], [0.030, 0.29, 0.025], 0.012)
    }
    cylinder(hub, 'windmill-round-front-button', M.gold, [0, 0, 0.055], 0.085, 0.085, 0.06, [Math.PI / 2, 0, 0], 20)
    sphere(hub, 'windmill-button-dome', M.coral, [0, 0, 0.095], [0.060, 0.060, 0.030], 16)
  },
  'ah1-hat-strawberry'(root) {
    softHatSeat(root, C.green, 0.90)
    sphere(root, 'strawberry-rounded-fruit', M.red, [0, 0.08, 0.01], [0.36, 0.34, 0.32], 24)
    sphere(root, 'strawberry-lower-round-tip', M.redDark, [0, -0.16, 0.02], [0.20, 0.13, 0.20], 20)
    for (let i = 0; i < 6; i += 1) {
      const a = i / 6 * Math.PI * 2
      sphere(root, `strawberry-calyx-leaf-${i}`, M.green, [Math.cos(a) * 0.18, 0.34, Math.sin(a) * 0.15], [0.09, 0.18, 0.035], 16, ).rotation.set(0.25, -a, -a + Math.PI / 2)
    }
    cylinder(root, 'strawberry-blunt-stem', M.green, [0.03, 0.48, 0], 0.035, 0.045, 0.18, [0, 0, -0.14], 14)
    const seeds = [[-.17,.17,.285],[.02,.20,.323],[.18,.13,.28],[-.23,.00,.25],[-.05,.02,.33],[.14,-.03,.29],[-.13,-.12,.26],[.06,-.13,.30]]
    seeds.forEach((p, i) => sphere(root, `rounded-seed-${i}`, M.yellow, p, [0.022, 0.034, 0.012], 12))
  },
  'ah1-hat-acorn'(root) {
    softHatSeat(root, C.wood, 0.90)
    sphere(root, 'acorn-rounded-body', M.copper, [0, 0.00, 0.01], [0.32, 0.34, 0.30], 24)
    sphere(root, 'acorn-cap-dome', M.wood, [0, 0.23, 0.00], [0.38, 0.20, 0.35], 24)
    torus(root, 'acorn-cap-rounded-rim', M.gold, [0, 0.17, 0], 0.335, 0.025, [Math.PI / 2, 0, 0], [1, 0.91, 1], 28)
    for (let row = 0; row < 2; row += 1) {
      for (let i = 0; i < 6; i += 1) {
        const x = -0.25 + i * 0.10 + row * 0.035
        const y = 0.27 + row * 0.075
        const z = Math.sqrt(Math.max(0.02, 1 - (x / 0.39) ** 2)) * 0.31
        sphere(root, `acorn-cap-low-scale-${row}-${i}`, M.copper, [x, y, z], [0.045, 0.030, 0.018], 12)
      }
    }
    cylinder(root, 'acorn-blunt-stem', M.wood, [0.04, 0.47, 0], 0.040, 0.052, 0.19, [0, 0, -0.18], 14)
    sphere(root, 'acorn-stem-rounded-end', M.wood, [0.057, 0.558, 0], [0.041, 0.035, 0.041], 14)
  },
  'ah1-hat-teapot'(root) {
    softHatSeat(root, C.blueDark, 0.94)
    sphere(root, 'teapot-round-body', M.blue, [0, 0.00, 0], [0.39, 0.31, 0.33], 24)
    cylinder(root, 'teapot-foot-ring', M.blueDark, [0, -0.25, 0], 0.24, 0.25, 0.07, [0, 0, 0], 24)
    cylinder(root, 'teapot-lid', M.cream, [0, 0.28, 0], 0.22, 0.25, 0.075, [0, 0, 0], 24)
    sphere(root, 'teapot-lid-dome', M.cream, [0, 0.33, 0], [0.20, 0.075, 0.19], 20)
    sphere(root, 'teapot-lid-knob', M.gold, [0, 0.42, 0], [0.065, 0.055, 0.065], 16)
    torus(root, 'teapot-rounded-handle', M.blueDark, [-0.42, 0.04, 0], 0.18, 0.047, [0, 0, 0], [0.82, 1.12, 1], 24)
    tube(root, 'teapot-short-blunt-spout', M.blue, [[0.30, -0.03, 0.02], [0.47, 0.02, 0.03], [0.57, 0.15, 0.04]], 0.070, 16, 9)
    sphere(root, 'teapot-spout-rounded-lip', M.cream, [0.58, 0.16, 0.04], [0.082, 0.065, 0.075], 16)
  },
  'ah1-hat-kite'(root) {
    softHatSeat(root, C.purple, 0.84)
    const kite = new THREE.Group(); kite.name = 'kite-side-fixed-group'; kite.position.set(-0.08, 0.13, 0.08); kite.rotation.z = -0.12; root.add(kite)
    plate(kite, 'kite-rounded-diamond', M.yellow, [[0, 0.43], [0.34, 0.05], [0, -0.36], [-0.34, 0.05]], [0, 0, 0], 0.065, 0.055)
    plate(kite, 'kite-left-color-panel', M.coral, [[0, 0.36], [-0.27, 0.04], [0, -0.03]], [0, 0, 0.045], 0.018, 0.025)
    plate(kite, 'kite-right-color-panel', M.blue, [[0, 0.36], [0.27, 0.04], [0, -0.03]], [0, 0, 0.047], 0.018, 0.025)
    rbox(kite, 'kite-vertical-spar', M.wood, [0, 0.01, 0.068], [0.024, 0.68, 0.020], 0.009)
    rbox(kite, 'kite-horizontal-spar', M.wood, [0, 0.04, 0.070], [0.55, 0.022, 0.020], 0.008)
    tube(root, 'kite-short-fixed-tail', M.purple, [[-0.12, -0.22, 0.02], [-0.23, -0.34, 0.06], [-0.18, -0.43, 0.10]], 0.018, 14, 6)
    for (const [i, p] of [[-0.22, -0.32, 0.08], [-0.18, -0.42, 0.11]].entries()) {
      sphere(root, `kite-tail-bow-left-${i}`, M.coral, p, [0.065, 0.035, 0.025], 12).rotation.z = 0.4
      sphere(root, `kite-tail-bow-right-${i}`, M.coral, [p[0] + 0.07, p[1] + 0.01, p[2]], [0.065, 0.035, 0.025], 12).rotation.z = -0.4
    }
  },

  'ah1-glass-hex'(root) {
    glassesBase(root, 'hex-glasses', { shape: [[0, .30], [.27, .15], [.27, -.15], [0, -.30], [-.27, -.15], [-.27, .15]], frameMaterial: M.goldLight })
  },
  'ah1-glass-browline'(root) {
    const g = glassesBase(root, 'browline-glasses', { frameMaterial: M.gold, shape: roundedRectPoints(0.55, 0.42, 0.12, 2) })
    for (const side of [-1, 1]) {
      tube(g, `${side < 0 ? 'L' : 'R'}-thick-upper-brow`, M.navy, [[side * 0.08, 0.17, 0.075], [side * 0.30, 0.21, 0.075], [side * 0.52, 0.15, 0.065]], 0.040, 16, 8)
    }
  },
  'ah1-glass-rimless'(root) {
    const g = glassesBase(root, 'rimless-glasses', { frame: false, shape: ovalPoints(0.27, 0.205), frameMaterial: M.goldLight })
    for (const side of [-1, 1]) {
      for (const [dx, dy] of [[-.20,.12],[.20,.12],[-.20,-.12],[.20,-.12]]) {
        sphere(g, `rimless-fixed-point-${side}-${dx}-${dy}`, M.goldLight, [side * .31 + dx, dy, .075], [.025,.025,.018], 12)
      }
    }
  },
  'ah1-glass-shutter'(root) {
    const g = glassesBase(root, 'rounded-shutter-glasses', { lens: false, frameMaterial: M.navy, templeMaterial: M.navy, shape: roundedRectPoints(0.57, 0.43, 0.10) })
    for (const side of [-1, 1]) {
      for (let row = 0; row < 3; row += 1) {
        rbox(g, `${side < 0 ? 'L' : 'R'}-shutter-rounded-slit-${row}`, row === 1 ? M.blueDark : M.navy,
          [side * .31, -.11 + row * .115, .078], [.47, .055, .050], .024)
      }
    }
  },

  'ah1-clip-music'(root) {
    clipBacking(root)
    const g = new THREE.Group(); g.name = 'music-note-motif'; root.add(g)
    sphere(g, 'music-left-note-head', M.coral, [-.12,-.15,.02], [.085,.065,.040], 16).rotation.z = -.25
    sphere(g, 'music-right-note-head', M.coral, [.11,-.10,.02], [.085,.065,.040], 16).rotation.z = -.25
    rbox(g, 'music-left-rounded-stem', M.coral, [-.055,.035,.015], [.040,.34,.045], .018)
    rbox(g, 'music-right-rounded-stem', M.coral, [.175,.085,.015], [.040,.34,.045], .018)
    rbox(g, 'music-top-beam', M.coral, [.065,.225,.015], [.28,.075,.050], .025, [0,0,-.18])
  },
  'ah1-clip-bow'(root) {
    clipBacking(root)
    sphere(root, 'bow-left-rounded-loop', M.pink, [-.14,.05,.02], [.19,.13,.065], 20).rotation.z = .25
    sphere(root, 'bow-right-rounded-loop', M.pink, [.14,.05,.02], [.19,.13,.065], 20).rotation.z = -.25
    sphere(root, 'bow-center-knot', M.coral, [0,.04,.085], [.075,.085,.060], 16)
    plate(root, 'bow-left-short-tail', M.coral, [[-.13,-.03],[-.02,-.04],[-.04,-.25],[-.11,-.20],[-.18,-.24]], [-.02,0,-.005], .04, .025, [0,0,.08])
    plate(root, 'bow-right-short-tail', M.coral, [[.13,-.03],[.02,-.04],[.04,-.25],[.11,-.20],[.18,-.24]], [.02,0,-.005], .04, .025, [0,0,-.08])
  },
  'ah1-clip-daisy'(root) {
    clipBacking(root, C.green)
    sphere(root, 'daisy-green-backing', M.green, [0,0,-.005], [.23,.23,.045], 20)
    for (let i = 0; i < 6; i += 1) {
      const a = i / 6 * Math.PI * 2
      sphere(root, `daisy-rounded-petal-${i}`, M.white, [Math.cos(a)*.135, Math.sin(a)*.135, .045], [.075,.125,.035], 16).rotation.z = a - Math.PI / 2
    }
    sphere(root, 'daisy-gold-center', M.yellow, [0,0,.09], [.090,.090,.050], 18)
    for (let i = 0; i < 5; i += 1) {
      const a = i / 5 * Math.PI * 2
      sphere(root, `daisy-center-dot-${i}`, M.gold, [Math.cos(a)*.038,Math.sin(a)*.038,.132], [.012,.012,.008], 10)
    }
  },
  'ah1-clip-pearl'(root) {
    clipBacking(root, C.goldLight)
    tube(root, 'pearl-curved-gold-pin', M.gold, [[-.20,-.10,-.015],[-.06,-.02,.01],[.13,.035,.01],[.22,.12,-.01]], .022, 16, 7)
    sphere(root, 'pearl-large', M.pearl, [-.12,.015,.065], [.105,.105,.080], 20)
    sphere(root, 'pearl-medium', M.pearl, [.075,.075,.070], [.085,.085,.068], 18)
    sphere(root, 'pearl-small', M.pearl, [.215,.16,.055], [.065,.065,.052], 16)
  },
  'ah1-clip-key'(root) {
    clipBacking(root)
    torus(root, 'key-round-bow', M.gold, [0,.17,.025], .105, .030, [0,0,0], [1,1,1], 24)
    rbox(root, 'key-short-rounded-shaft', M.gold, [0,-.075,.025], [.055,.30,.055], .022)
    rbox(root, 'key-first-blunt-tooth', M.gold, [.065,-.18,.025], [.15,.055,.055], .020)
    rbox(root, 'key-second-blunt-tooth', M.gold, [.045,-.265,.025], [.11,.050,.050], .018)
    sphere(root, 'key-shaft-rounded-end', M.gold, [0,-.235,.025], [.030,.030,.030], 12)
  },
  'ah1-clip-brush'(root) {
    clipBacking(root, C.wood)
    const g = new THREE.Group(); g.name = 'paintbrush-motif'; g.rotation.z = -.24; root.add(g)
    rbox(g, 'paintbrush-wood-handle', M.wood, [0,-.07,.025], [.075,.30,.060], .032)
    sphere(g, 'paintbrush-rounded-handle-end', M.wood, [0,-.235,.025], [.039,.045,.032], 14)
    rbox(g, 'paintbrush-gold-ferrule', M.gold, [0,.105,.030], [.105,.105,.070], .022)
    sphere(g, 'paintbrush-blue-rounded-bristle', M.blue, [0,.225,.030], [.070,.115,.045], 18)
    for (const x of [-.032,0,.032]) tube(g, `paintbrush-bristle-groove-${x}`, M.blueDark, [[x,.16,.073],[x,.23,.075],[x*.7,.29,.065]], .007, 8, 5)
  },

  'ah1-ear-cherry'(root) {
    for (const side of [-1, 1]) {
      earHook(root, side)
      tube(root, `${side < 0 ? 'L' : 'R'}-cherry-short-stem`, M.green, [[side*1.00,2.79,.33],[side*.98,2.68,.35],[side*1.02,2.61,.36]], .018, 12, 6)
      sphere(root, `${side < 0 ? 'L' : 'R'}-cherry-rounded-fruit`, M.red, [side*1.02,2.55,.37], [.135,.130,.120], 20)
      sphere(root, `${side < 0 ? 'L' : 'R'}-cherry-small-leaf`, M.green, [side*.94,2.68,.36], [.090,.042,.026], 14).rotation.z = side * .45
      sphere(root, `${side < 0 ? 'L' : 'R'}-cherry-highlight`, M.pink, [side*.98,2.59,.475], [.030,.040,.014], 12)
    }
  },
  'ah1-ear-bell'(root) {
    for (const side of [-1, 1]) {
      earHook(root, side, M.goldLight)
      const points = [
        new THREE.Vector2(.035,.13), new THREE.Vector2(.065,.115), new THREE.Vector2(.075,.06),
        new THREE.Vector2(.095,-.035), new THREE.Vector2(.135,-.105), new THREE.Vector2(.130,-.135),
        new THREE.Vector2(.095,-.150), new THREE.Vector2(.050,-.140)
      ]
      add(root, `${side < 0 ? 'L' : 'R'}-rounded-bell-body`, new THREE.LatheGeometry(points, 20), M.gold, [side*1.00,2.64,.34])
      torus(root, `${side < 0 ? 'L' : 'R'}-bell-rounded-rim`, M.goldLight, [side*1.00,2.50,.34], .112, .018, [Math.PI/2,0,0], [1,1,1], 22)
      sphere(root, `${side < 0 ? 'L' : 'R'}-bell-fixed-clapper`, M.copper, [side*1.00,2.47,.34], [.038,.045,.038], 14)
      torus(root, `${side < 0 ? 'L' : 'R'}-bell-top-loop`, M.gold, [side*1.00,2.79,.34], .045, .013, [0,0,0], [1,1,1], 18)
    }
  }
}

export function buildItem(item) {
  const root = new THREE.Group()
  root.name = item.id
  const t = item.defaultTransform
  root.position.set(...t.position)
  root.rotation.set(...t.rotation)
  root.scale.set(...t.scale)
  const builder = BUILDERS[item.id]
  if (!builder) throw new Error(`No builder for ${item.id}`)
  builder(root)
  return root
}
