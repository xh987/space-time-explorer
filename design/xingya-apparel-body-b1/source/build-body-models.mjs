import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ITEM_SPECS } from './catalog.mjs'

if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class { readAsArrayBuffer(blob) { blob.arrayBuffer().then(r => { this.result = r; this.onloadend?.() }).catch(e => this.onerror?.(e)) } }
}
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const OUT = path.join(ROOT, 'models')

function mat(color, options = {}) { return new THREE.MeshStandardMaterial({ color, roughness: .74, metalness: .025, side: THREE.DoubleSide, ...options }) }
function mesh(root, name, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const o = new THREE.Mesh(geometry, material); o.name = name; o.position.set(...position); o.rotation.set(...rotation); o.castShadow = true; o.receiveShadow = true; root.add(o); return o
}
function box(root, name, size, pos, material, radius = 0) {
  if (!radius) return mesh(root, name, new THREE.BoxGeometry(...size), material, pos)
  // Low-segment bevel via ExtrudeGeometry in XY, depth along Z.
  const [w, h, d] = size, r = Math.min(radius, w * .45, h * .45)
  const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2)
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSegments: 1, bevelSize: r * .35, bevelThickness: r * .35, curveSegments: 3 }); g.center()
  return mesh(root, name, g, material, pos)
}
function sphere(root, name, pos, scale, material, seg = 16) { const o = mesh(root, name, new THREE.SphereGeometry(1, seg, Math.max(8, seg / 2)), material, pos); o.scale.set(...scale); return o }
function cylinder(root, name, pos, rt, rb, height, material, rotation = [0, 0, 0], seg = 20) { return mesh(root, name, new THREE.CylinderGeometry(rt, rb, height, seg), material, pos, rotation) }
function tube(root, name, points, radius, material, segments = 18) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
  return mesh(root, name, new THREE.TubeGeometry(curve, segments, radius, 6, false), material)
}
function star(root, name, pos, scale, material, rotation = [0, 0, 0]) {
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .034 : .075, a = Math.PI / 2 + i * Math.PI / 5; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y) } s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: .014, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 1 }); const o = mesh(root, name, g, material, pos, rotation); o.scale.setScalar(scale); return o
}

function pants(root, spec) {
  const p = spec.palette, cloth = mat(p.cloth), deep = mat(p.deep), seam = mat(p.seam), accent = mat(p.accent)
  const wide = spec.id === 'b7-bottom-wide-denim', track = spec.id === 'b7-bottom-side-track', cord = spec.id === 'b7-bottom-corduroy', winter = spec.id === 'b7-bottom-winter-cargo'
  const hemY = winter ? .315 : .325
  cylinder(root, 'waist-closure', [0, .944, .005], 1, 1, .024, cloth).scale.set(.535, 1, .330)
  const waist = cylinder(root, 'waistband', [0, .936, .005], 1, 1, .066, deep, [0, 0, 0], 28); waist.scale.set(.555, 1, .348)
  for (const sign of [1, -1]) {
    const cx = sign * .285, side = sign > 0 ? 'L' : 'R'
    const topRx = .374, hemRx = wide ? .330 : winter ? .292 : track ? .244 : .258
    const hemRz = wide ? .305 : winter ? .278 : .246
    const rings = []
    for (let i = 0; i < 8; i++) {
      const t = i / 7, y = hemY + (.925 - hemY) * t
      rings.push({ y, cx: cx - sign * topRx * .10 * t * t, cz: .004, rx: hemRx + (topRx - hemRx) * t + Math.sin(t * Math.PI) * .012, rz: hemRz + (.296 - hemRz) * t })
    }
    loft(root, `leg-${side}`, rings, cloth, 24)
    if (track || winter) {
      const cuff = cylinder(root, `cuff-${side}`, [cx, hemY + .018, .004], hemRx + .010, hemRx + .006, .065, deep, [0, 0, 0], 24); cuff.scale.z = hemRz / hemRx
      for (let k = 0; k < 3; k++) tube(root, `cuff-rib-${side}-${k}`, [[cx - hemRx * .72, hemY + k * .018, hemRz * .72], [cx, hemY + k * .018, hemRz + .008], [cx + hemRx * .72, hemY + k * .018, hemRz * .72]], .004, seam, 10)
    } else {
      tube(root, `hem-stitch-${side}`, [[cx - hemRx * .75, hemY + .035, hemRz * .70], [cx, hemY + .035, hemRz + .006], [cx + hemRx * .75, hemY + .035, hemRz * .70]], .006, seam)
    }
    if (wide || cord) {
      for (const dz of [.278, -.245]) tube(root, `leg-seam-${side}-${dz > 0 ? 'front' : 'back'}`, [[cx, .38, dz], [cx + sign * .015, .62, dz * .98], [cx - sign * .015, .87, .275]], .005, seam, 12)
      box(root, `back-pocket-${side}`, [.205, .180, .025], [cx, .770, -.286], deep, .025)
    }
    if (wide) {
      box(root, `front-pocket-${side}`, [.160, .120, .022], [cx + sign * .055, .812, .304], deep, .018).rotation.x = -.12
      sphere(root, `denim-rivet-${side}`, [cx + sign * .118, .842, .321], [.012, .012, .007], accent, 10)
    }
    if (track) {
      for (const off of [-.018, .018]) tube(root, `side-stripe-${side}-${off}`, [[sign * (.285 + hemRx * .82) + off, .390, .125], [sign * .565 + off, .610, .145], [sign * .548 + off, .865, .165]], .010, seam, 14)
      star(root, `track-star-${side}`, [sign * .526, .705, .248], .45, accent, [0, sign * .60, 0])
    }
    if (cord) {
      for (let k = -2; k <= 2; k++) tube(root, `corduroy-wale-${side}-${k}`, [[cx + k * .040, .38, hemRz + .003], [cx + k * .040, .63, hemRz * .96 + .006], [cx + k * .040, .86, .296]], .003, seam, 10)
      box(root, `leather-waist-tag-${side}`, [.090, .055, .018], [sign * .390, .938, .345], deep, .010)
    }
    if (winter) {
      box(root, `cargo-thigh-${side}`, [.090, .225, .235], [sign * .588, .650, .020], deep, .025)
      box(root, `cargo-flap-${side}`, [.098, .060, .248], [sign * .594, .776, .020], cloth, .014)
      box(root, `cargo-buckle-${side}`, [.018, .034, .040], [sign * .648, .752, .020], accent, .006)
      box(root, `knee-reinforce-${side}`, [.330, .145, .026], [cx, .535, .260], deep, .025)
    }
  }
}

function sole(root, spec, cx, side) {
  const p = spec.palette, out = mat(p.outsole), mid = mat(p.sole)
  const shape = new THREE.Shape(); const pts = [[0,-.270],[.125,-.250],[.195,-.180],[.180,-.060],[.185,.110],[.228,.300],[.220,.430],[.145,.520],[0,.548],[-.145,.520],[-.220,.430],[-.228,.300],[-.185,.110],[-.180,-.060],[-.195,-.180],[-.125,-.250]].map(([x,z]) => new THREE.Vector2(x, -z)); const curve = new THREE.CatmullRomCurve3(pts.map(v => new THREE.Vector3(v.x, v.y, 0)), true, 'centripetal'); shape.setFromPoints(curve.getPoints(40).map(v => new THREE.Vector2(v.x, v.y)))
  for (const [name, h, y, material, scale] of [['outsole', .060, .038, out, 1.02], ['midsole', .075, .100, mid, .97]]) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 1, curveSegments: 5 }); g.rotateX(-Math.PI / 2); const o = mesh(root, `${name}-${side}`, g, material, [cx, y - h / 2, .13]); o.scale.set(scale, 1, scale)
  }
  // Opaque inner welt fills the narrow gap between the designed sole and the
  // original v1 red foot.  It stays inside the outsole silhouette and is not a
  // global red-color replacement (which could affect iris/mouth pixels).
  cylinder(root, `inner-welt-${side}`, [cx, .105, .075], .218, .225, .145, out, [0, 0, 0], 24).scale.z = 1.55
}
function shoeUpper(root, name, cx, material) {
  const controls = [[-.270,.090,.245,.115],[-.215,.225,.245,.145],[-.105,.215,.235,.150],[.040,.218,.225,.142],[.205,.232,.215,.140],[.355,.242,.205,.138],[.465,.205,.195,.112],[.540,.115,.180,.070],[.565,.025,.170,.030]], seg = 20, pos = [], idx = []
  for (const [z, rx, cy, ry] of controls) for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; pos.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z) }
  const stride = seg + 1
  for (let r = 0; r < controls.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * stride + i, b = a + 1, c = a + stride, d = c + 1; idx.push(a,c,b,b,c,d) }
  const fc = pos.length / 3; pos.push(cx, controls[0][2], controls[0][0]); const lc = pos.length / 3; pos.push(cx, controls.at(-1)[2], controls.at(-1)[0]); const ls = (controls.length - 1) * stride
  for (let i = 0; i < seg; i++) { idx.push(fc, i, i + 1); idx.push(lc, ls + i + 1, ls + i) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return mesh(root, name, g, material)
}
function shoes(root, spec) {
  const p = spec.palette, cloth = mat(p.cloth), deep = mat(p.deep), accent = mat(p.accent, { metalness: .15, roughness: .46 })
  const mary = spec.id === 'b7-shoe-mary-jane', high = spec.id === 'b7-shoe-high-canvas', loafer = spec.id === 'b7-shoe-loafer', trail = spec.id === 'b7-shoe-trail'
  const topY = high ? .500 : trail ? .455 : .315
  for (const sign of [1, -1]) {
    const cx = sign * .320, side = sign > 0 ? 'L' : 'R'
    sole(root, spec, cx, side); shoeUpper(root, `upper-${side}`, cx, cloth); sphere(root, `toe-${side}`, [cx, .215, .405], [.220,.126,.172], cloth)
    if (mary || loafer) {
      const sock = mat('#f3ecd9'); cylinder(root, `instep-sock-${side}`, [cx,.285,-.025], .220,.215,.145,sock,[0,0,0],22).scale.z = 1.03
      if (mary) {
        box(root, `mary-strap-${side}`, [.430,.060,.075], [cx,.325,.100], deep, .022)
        star(root, `mary-buckle-${side}`, [cx + sign * .135,.329,.145], .40, accent, [0,0,0])
        tube(root, `mary-toe-seam-${side}`, [[cx-.190,.245,.330],[cx,.285,.365],[cx+.190,.245,.330]], .006, deep)
      } else {
        box(root, `loafer-saddle-${side}`, [.420,.052,.145], [cx,.300,.115], deep, .018)
        box(root, `loafer-bit-${side}`, [.115,.030,.035], [cx,.333,.185], accent, .008)
        box(root, `low-heel-${side}`, [.330,.065,.220], [cx,.020,-.135], deep, .018)
      }
    } else {
      const shaftH = topY - .225
      cylinder(root, `high-shaft-${side}`, [cx,.225+shaftH/2,.010], high ? .250 : .270, .225, shaftH, cloth, [0,0,0],24).scale.z = 1.10
      cylinder(root, `collar-${side}`, [cx,topY-.018,.010], high ? .258 : .278, high ? .252 : .270, .055, deep, [0,0,0],24).scale.z = 1.10
      for (let i = 0; i < (high ? 4 : 3); i++) {
        const y = .290 + i * .052
        box(root, `lace-${side}-${i}`, [.245-i*.010,.017,.026], [cx,y,.245-i*.018], i % 2 ? mat(p.lace) : seamMaterial(spec), .006)
        for (const sx of [-1,1]) sphere(root, `eyelet-${side}-${i}-${sx}`, [cx+sx*.130,y,.255-i*.018], [.014,.014,.008], accent, 10)
      }
      if (high) {
        box(root, `blue-sole-band-${side}`, [.445,.026,.690], [cx,.095,.130], deep, .045)
        star(root, `high-star-${side}`, [sign*(Math.abs(cx)+.228),.285,.070], .68, accent, [0,sign*Math.PI/2,0])
      } else {
        sphere(root, `toe-cap-${side}`, [cx,.205,.435], [.225,.105,.145], deep)
        for (let i=0;i<4;i++) box(root, `tread-${side}-${i}`, [.300,.025,.050], [cx,.006,-.145+i*.180], deep, .008)
        box(root, `heel-counter-${side}`, [.050,.145,.220], [cx,.230,-.220], deep, .018)
      }
    }
  }
}
function seamMaterial(spec) { return mat(spec.palette.seam || '#e8dfc8') }

function back(root, spec) {
  const p = spec.palette, cloth = mat(p.cloth), deep = mat(p.deep), seam = mat(p.seam), accent = mat(p.accent, { metalness: .12, roughness: .5 })
  if (spec.id === 'b7-back-orbit-pack') {
    const g = new THREE.Group(); g.name='back-anchor'; g.position.set(0,2.23,-.585); root.add(g)
    box(g,'pack-body',[.690,.735,.285],[0,0,0],cloth,.105)
    box(g,'pack-flap',[.710,.230,.075],[0,.265,-.160],deep,.055)
    box(g,'front-pocket',[.410,.300,.105],[0,-.180,-.185],deep,.055)
    box(g,'pocket-zip',[.290,.022,.025],[0,-.070,-.245],accent,.006)
    for (const sign of [-1,1]) {
      box(g,`side-pocket-${sign}`,[.125,.300,.185],[sign*.365,-.125,.015],deep,.040)
      tube(g,`shoulder-strap-${sign}`,[[sign*.220,.330,.075],[sign*.300,.500,.260],[sign*.330,.330,.470],[sign*.300,-.230,.455],[sign*.235,-.340,.170]],.035,deep,22)
      box(g,`strap-buckle-${sign}`,[.075,.065,.035],[sign*.295,-.245,.468],accent,.010)
    }
    const ring = mesh(g,'orbit-badge-ring',new THREE.TorusGeometry(.105,.012,6,28),accent,[0,.105,-.247]); ring.scale.y=.62
    star(g,'orbit-badge-star',[0,.105,-.258],.65,accent,[0,Math.PI,0])
    const roll = cylinder(g,'top-bedroll',[0,.465,-.015],.115,.115,.660,seam,[0,0,Math.PI/2],20)
    for (const x of [-.215,.215]) cylinder(g,`roll-strap-${x}`,[x,.465,-.015],.119,.119,.035,deep,[0,0,Math.PI/2],20)
  } else {
    const g = new THREE.Group(); g.name='back-anchor'; g.position.set(0,2.61,-.535); root.add(g)
    const shape = new THREE.Shape(); shape.moveTo(-.310,.220); shape.quadraticCurveTo(0,.390,.310,.220); shape.lineTo(.535,-.450)
    for (let i=0;i<5;i++) { const x=.535-i*.2675, y=-.565-(i%2)*.055; if(i===0) shape.lineTo(x,y); else shape.quadraticCurveTo(x+.08,y+.075,x,y) }
    shape.lineTo(-.535,-.450); shape.closePath()
    const geo = new THREE.ExtrudeGeometry(shape,{depth:.035,bevelEnabled:true,bevelSize:.014,bevelThickness:.010,bevelSegments:1,curveSegments:5}); const cape=mesh(g,'cloud-cape-cloth',geo,cloth,[0,0,-.035]); cape.rotation.x=-.055
    for (const x of [-.270,0,.270]) tube(g,`cape-fold-${x}`,[[x*.65,.145,.020],[x,-.160,.040],[x*1.35,-.480,.030]],.010,deep,14)
    // Scallops sit on the outward/back face of the cloth, not through it.
    for (let i=0;i<5;i++) { const x=-.430+i*.215; sphere(g,`cloud-hem-${i}`,[x,-.555-(i%2)*.030,-.065],[.125,.068,.024],seam,14) }
    cylinder(g,'collar',[0,.245,.040],.310,.330,.085,deep,[0,0,0],26)
    star(g,'collar-star',[0,.245,.135],.60,accent)
    for (const sign of [-1,1]) tube(g,`shoulder-chain-${sign}`,[[sign*.250,.260,.055],[sign*.310,.340,.250],[sign*.285,.285,.440]],.025,deep,12)
  }
}

function tool(root, spec) {
  const p=spec.palette, paper=mat(p.cloth), leather=mat(p.deep), gold=mat(p.accent,{metalness:.18,roughness:.45}), lens=mat(p.lens||'#8fd3d5',{roughness:.25,metalness:.08,emissive:p.lens||'#000000',emissiveIntensity:.08})
  if (spec.id==='b7-tool-star-chart') {
    const g=new THREE.Group();g.name='right-hand-anchor';g.position.set(.735,1.155,.405);g.rotation.set(-.10,-.30,-.12);root.add(g)
    cylinder(g,'grip',[0,-.030,0],.043,.043,.245,leather,[0,0,0],16)
    cylinder(g,'roll-bottom',[0,.105,0],.073,.073,.330,paper,[0,0,Math.PI/2],20)
    cylinder(g,'roll-top',[0,.455,.010],.065,.065,.300,paper,[0,0,Math.PI/2],20)
    const backing=box(g,'chart-leather-back',[.345,.385,.014],[0,.280,.012],leather,.020);backing.rotation.x=.06
    const sheet=box(g,'chart-sheet',[.309,.349,.018],[0,.280,.026],paper,.014);sheet.rotation.x=.06
    for(let i=0;i<7;i++){const x=-.110+(i%3)*.105,y=.180+Math.floor(i/3)*.090;star(g,`chart-star-${i}`,[x,y,.043],.27+(i%2)*.09,gold)}
    tube(g,'chart-orbit',[[-.115,.215,.045],[-.030,.335,.050],[.095,.330,.045],[.120,.225,.045]],.006,gold,18)
    for(const x of [-.170,.170]) cylinder(g,`roll-end-${x}`,[x,.105,0],.077,.077,.025,leather,[0,0,Math.PI/2],16)
  } else {
    const g=new THREE.Group();g.name='right-hand-anchor';g.position.set(.735,1.185,.405);g.rotation.set(-.28,.10,-.20);root.add(g)
    cylinder(g,'grip',[0,-.055,0],.066,.072,.245,leather,[0,0,0],20)
    cylinder(g,'scope-body',[0,.145,0],.092,.080,.300,mat(p.cloth),[0,0,0],24)
    cylinder(g,'scope-front-ring',[0,.305,0],.112,.108,.075,gold,[0,0,0],24)
    cylinder(g,'scope-lens',[0,.347,0],.088,.088,.012,lens,[0,0,0],24)
    cylinder(g,'eyepiece',[0,-.035,0],.060,.065,.080,gold,[0,0,0],20)
    for(const y of [.065,.225]) cylinder(g,`leather-band-${y}`,[0,y,0],.094,.094,.030,leather,[0,0,0],20)
    tube(g,'wrist-strap',[[.055,-.100,0],[.190,-.190,.020],[.175,-.340,.015],[.045,-.285,0]],.014,leather,18)
  }
}

// Same elliptical loft as batch 1, included to keep this build reproducible independently.
function loft(root,name,rings,material,segments=24,caps=false){const positions=[],uvs=[],indices=[];for(let r=0;r<rings.length;r++){const ring=rings[r];for(let i=0;i<=segments;i++){const a=i/segments*Math.PI*2;positions.push(ring.cx+Math.cos(a)*ring.rx,ring.y,(ring.cz||0)+Math.sin(a)*ring.rz);uvs.push(i/segments,r/(rings.length-1))}}const stride=segments+1;for(let r=0;r<rings.length-1;r++)for(let i=0;i<segments;i++){const a=r*stride+i,b=a+1,c=a+stride,d=c+1;indices.push(a,c,b,b,c,d)}if(caps){for(const [ri,top] of [[0,false],[rings.length-1,true]]){const ring=rings[ri],center=positions.length/3;positions.push(ring.cx,ring.y,ring.cz||0);uvs.push(.5,.5);const start=ri*stride;for(let i=0;i<segments;i++){if(top)indices.push(center,start+i+1,start+i);else indices.push(center,start+i,start+i+1)}}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();return mesh(root,name,g,material)}
function count(root){let triangles=0;root.traverse(o=>{if(o.isMesh)triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3});return Math.round(triangles)}

async function main(){
 await fs.mkdir(OUT,{recursive:true});const report=[]
 for(const spec of ITEM_SPECS.filter(x=>x.slot!=='top')){
  const root=new THREE.Group();root.name=spec.id;root.userData={designId:spec.id,slot:spec.slot,anchor:spec.anchor||'root',coordinates:'normalized-v1-root; feet y=0; +Z face; +X character-left',rootTransform:'identity',baseGlbModified:false}
  if(spec.slot==='bottom')pants(root,spec);else if(spec.slot==='shoes')shoes(root,spec);else if(spec.slot==='back')back(root,spec);else tool(root,spec)
  root.updateMatrixWorld(true);const buffer=await new GLTFExporter().parseAsync(root,{binary:true,onlyVisible:true,trs:false});const file=path.join(OUT,`${spec.id}.glb`);await fs.writeFile(file,Buffer.from(buffer));const box3=new THREE.Box3().setFromObject(root);const bytes=(await fs.stat(file)).size;const triangles=count(root);report.push({id:spec.id,slot:spec.slot,bytes,triangles,bounds:{min:box3.min.toArray(),max:box3.max.toArray(),size:box3.getSize(new THREE.Vector3()).toArray()}});console.log(spec.id,triangles,bytes)
 }
 await fs.writeFile(path.join(ROOT,'qa/geometry-report.json'),JSON.stringify({generatedAt:new Date().toISOString(),items:report},null,2))
}
main().catch(e=>{console.error(e);process.exitCode=1})
