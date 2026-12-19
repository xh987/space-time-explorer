/*
 * 旅途收藏 · 首批历史藏品程序化结构模板
 * Three.js r160 / glTF 2.0 / Y-up / +Z front
 * 仅用于本批设计资产生产；不进入 App 运行时依赖。
 */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const MODEL_IDS = ['his-001','his-002','his-003','his-004','his-005','his-006','his-009','his-011','his-014','his-018']
export const NAMES = {
  'his-001':'燧石火种','his-002':'彩陶罐','his-003':'甲骨片','his-004':'半两钱','his-005':'竹简',
  'his-006':'兵马俑残片','his-009':'指南针','his-011':'青铜鼎','his-014':'郑和宝船模型','his-018':'青铜爵'
}

function material(color, roughness = .8, metalness = 0, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })
}
const C = {
  stone: material(0x555650, .96, 0, { flatShading: true }),
  stoneWarm: material(0x777064, .94, 0, { flatShading: true }),
  stoneLight: material(0x9a8d78, .92, 0, { flatShading: true }),
  char: material(0x33291f, .98),
  wood: material(0x8a5729, .86),
  woodLight: material(0xb47a35, .82),
  woodDark: material(0x5d391c, .92),
  bamboo: material(0xb17a32, .82),
  bambooLight: material(0xc18b42, .8),
  bambooDark: material(0x81501f, .9),
  bone: material(0xd8c59f, .9),
  boneDark: material(0x9b8059, .94),
  pottery: material(0xb86743, .88),
  potteryDark: material(0x593b32, .9),
  potteryLight: material(0xd39365, .86),
  bronze: material(0xa8792e, .48, .48),
  bronzeLight: material(0xd2a34c, .4, .5),
  bronzeDark: material(0x654922, .6, .38),
  bronzeGreen: material(0x52756a, .82, .12),
  gold: material(0xd5a13a, .35, .55),
  terracotta: material(0xa96848, .92),
  terracottaLight: material(0xc1845c, .9),
  terracottaDark: material(0x754632, .95),
  armor: material(0x68513b, .88),
  sail: material(0xe6d5af, .96, 0, { side: THREE.DoubleSide }),
  sailSeam: material(0xb69b70, .96),
  red: material(0xa83e2e, .72),
  flameOuter: material(0xe77b28, .55, 0, { emissive: 0x8f2608, emissiveIntensity: .22 }),
  flameInner: material(0xf4c451, .5, 0, { emissive: 0xd78316, emissiveIntensity: .3 }),
  ink: material(0x493725, .95)
}

export function add(parent, geometry, mat, position = [0,0,0], rotation = [0,0,0], scale = [1,1,1]) {
  const mesh = new THREE.Mesh(geometry, mat)
  mesh.position.set(...position)
  mesh.rotation.set(...rotation)
  mesh.scale.set(...scale)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}
function box(parent,w,h,d,mat,x=0,y=0,z=0,radius=0) {
  const g = radius > 0 ? new RoundedBoxGeometry(w,h,d,2,Math.min(radius,w/3,h/3,d/3)) : new THREE.BoxGeometry(w,h,d)
  return add(parent,g,mat,[x,y,z])
}
function sphere(parent,r,mat,x,y,z,scale=[1,1,1],segments=24) {
  return add(parent,new THREE.SphereGeometry(r,segments,Math.max(12,segments/2)),mat,[x,y,z],[0,0,0],scale)
}
function cylinder(parent,rTop,rBottom,h,mat,x=0,y=0,z=0,segments=32,rotation=[0,0,0],open=false) {
  return add(parent,new THREE.CylinderGeometry(rTop,rBottom,h,segments,1,open),mat,[x,y,z],rotation)
}
function torus(parent,r,tube,mat,x=0,y=0,z=0,rotation=[0,0,0],radial=14,tubular=48,arc=Math.PI*2) {
  return add(parent,new THREE.TorusGeometry(r,tube,radial,tubular,arc),mat,[x,y,z],rotation)
}
function tube(parent,points,radius,mat,segments=32,radial=8) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
  return add(parent,new THREE.TubeGeometry(curve,segments,radius,radial,false),mat)
}
function extrudedShape(shape, depth, mat, bevel = .025, curveSegments = 12) {
  const g = new THREE.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:bevel>0,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel,curveSegments})
  g.translate(0,0,-depth/2)
  return g
}
function canvasTexture(draw, size = 512) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  draw(ctx,size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}
function uvFromXY(geometry) {
  geometry.computeBoundingBox()
  const b = geometry.boundingBox
  const sx = b.max.x-b.min.x || 1, sy = b.max.y-b.min.y || 1
  const p = geometry.attributes.position, uv = geometry.attributes.uv
  for (let i=0;i<p.count;i++) uv.setXY(i,(p.getX(i)-b.min.x)/sx,(p.getY(i)-b.min.y)/sy)
  uv.needsUpdate = true
}
function hash3(x,y,z) {
  const n = Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453
  return n-Math.floor(n)
}
function stone(parent, radius, mat, x,y,z, scale=[1,1,1]) {
  const g = new THREE.IcosahedronGeometry(radius,2)
  const p = g.attributes.position
  for(let i=0;i<p.count;i++) {
    const x0=p.getX(i),y0=p.getY(i),z0=p.getZ(i)
    const k=.86+hash3(x0,y0,z0)*.25
    p.setXYZ(i,x0*k,y0*k,z0*k)
  }
  g.computeVertexNormals()
  return add(parent,g,mat,[x,y,z],[hash3(x,y,z)*.6,hash3(z,x,y)*.8,0],scale)
}

function makeFire() {
  const g = new THREE.Group()
  cylinder(g,.075,.09,1.55,C.char,-.05,-.88,.05,12,[0,0,Math.PI/2.35])
  cylinder(g,.065,.085,1.4,C.woodDark,.12,-.87,-.08,12,[0,0,-Math.PI/2.5])
  stone(g,.54,C.stone,-.64,-.73,.12,[1.15,.62,.8])
  stone(g,.46,C.stoneWarm,.58,-.76,.18,[1.1,.58,.78])
  stone(g,.36,C.stoneLight,.05,-.86,.48,[1.2,.48,.65])
  const flame = new THREE.Shape()
  flame.moveTo(0,-.82)
  flame.bezierCurveTo(-.63,-.42,-.43,.12,-.13,.43)
  flame.bezierCurveTo(.08,.65,-.03,.98,.19,1.25)
  flame.bezierCurveTo(.28,.83,.63,.65,.55,.18)
  flame.bezierCurveTo(.91,-.25,.55,-.68,0,-.82)
  add(g,extrudedShape(flame,.22,C.flameOuter,.045,18),C.flameOuter,[0,0,-.08])
  const inner = new THREE.Shape()
  inner.moveTo(0,-.65)
  inner.bezierCurveTo(-.31,-.3,-.22,.05,-.03,.28)
  inner.bezierCurveTo(.12,.46,.08,.64,.18,.8)
  inner.bezierCurveTo(.36,.4,.43,.13,.31,-.15)
  inner.bezierCurveTo(.48,-.43,.28,-.63,0,-.65)
  add(g,extrudedShape(inner,.12,C.flameInner,.025,16),C.flameInner,[.02,0,.08])
  return g
}

function makePottery() {
  const g = new THREE.Group()
  const tex = canvasTexture((ctx,s)=>{
    ctx.fillStyle='#b96845';ctx.fillRect(0,0,s,s)
    for(let i=0;i<1800;i++) {
      const a=Math.random()*.05
      ctx.fillStyle=`rgba(70,38,26,${a})`
      ctx.fillRect(Math.random()*s,Math.random()*s,2,2)
    }
    ctx.fillStyle='#51382f'
    ctx.fillRect(0,70,s,24);ctx.fillRect(0,116,s,8)
    ctx.fillRect(0,342,s,12);ctx.fillRect(0,390,s,28)
    ctx.strokeStyle='#53382e';ctx.lineWidth=12
    for(let x=-64;x<s+64;x+=96) {
      ctx.beginPath();ctx.moveTo(x,188);ctx.lineTo(x+48,246);ctx.lineTo(x,304);ctx.stroke()
      ctx.beginPath();ctx.moveTo(x+48,188);ctx.lineTo(x,246);ctx.lineTo(x+48,304);ctx.stroke()
    }
    ctx.strokeStyle='#e0a477';ctx.lineWidth=7
    ctx.beginPath();ctx.moveTo(0,151);ctx.lineTo(s,151);ctx.stroke()
    ctx.beginPath();ctx.moveTo(0,326);ctx.lineTo(s,326);ctx.stroke()
  })
  tex.wrapS=THREE.RepeatWrapping
  const painted = material(0xffffff,.88,0,{map:tex})
  const points = [
    [0,-.93],[.38,-.93],[.51,-.82],[.55,-.62],[.61,-.34],[.75,.06],[.76,.34],
    [.65,.61],[.47,.77],[.42,.91],[.48,1.0],[.47,1.06],[.37,1.06],[.34,.96]
  ].map(p=>new THREE.Vector2(p[0],p[1]))
  add(g,new THREE.LatheGeometry(points,72),painted)
  torus(g,.425,.055,C.potteryDark,0,1.025,0,[Math.PI/2,0,0],12,64)
  cylinder(g,.34,.34,.025,C.potteryDark,0,.94,0,48)
  torus(g,.48,.025,C.potteryLight,0,-.84,0,[Math.PI/2,0,0],10,56)
  return g
}

function makeOracle() {
  const g = new THREE.Group()
  const shape = new THREE.Shape()
  shape.moveTo(-.42,-1.12)
  shape.bezierCurveTo(-.72,-.92,-.64,-.45,-.78,-.12)
  shape.bezierCurveTo(-1.03,.4,-.86,.91,-.48,1.08)
  shape.bezierCurveTo(-.12,1.25,.34,1.17,.63,.94)
  shape.bezierCurveTo(.88,.73,.74,.34,.68,.05)
  shape.bezierCurveTo(.61,-.34,.62,-.75,.36,-1.0)
  shape.bezierCurveTo(.12,-1.2,-.18,-1.25,-.42,-1.12)
  const geo = extrudedShape(shape,.14,C.bone,.035,18)
  uvFromXY(geo)
  const tex = canvasTexture((ctx,s)=>{
    ctx.fillStyle='#d8c59f';ctx.fillRect(0,0,s,s)
    for(let i=0;i<1600;i++) {
      ctx.fillStyle=`rgba(104,77,43,${Math.random()*.07})`
      ctx.fillRect(Math.random()*s,Math.random()*s,2+Math.random()*3,2+Math.random()*3)
    }
    ctx.strokeStyle='rgba(83,58,34,.78)';ctx.lineCap='round';ctx.lineJoin='round'
    const glyphs = [
      [[150,145],[150,245],[105,290]],[[150,190],[205,160],[225,210]],
      [[310,130],[280,225],[335,285]],[[285,205],[365,195]],
      [[140,355],[215,355],[180,440],[130,465]],[[180,370],[180,475]],
      [[300,345],[355,390],[300,445],[270,400],[300,345]],
      [[115,90],[190,80]],[[330,315],[390,335]],[[230,300],[250,335],[235,365]]
    ]
    ctx.lineWidth=10
    for(const strokes of glyphs) {
      ctx.beginPath();strokes.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke()
    }
    ctx.strokeStyle='rgba(83,58,34,.42)';ctx.lineWidth=5
    ctx.beginPath();ctx.moveTo(245,60);ctx.lineTo(225,150);ctx.lineTo(250,220);ctx.lineTo(230,285);ctx.stroke()
    ctx.beginPath();ctx.moveTo(410,250);ctx.lineTo(365,300);ctx.lineTo(380,350);ctx.stroke()
  })
  const face = material(0xffffff,.94,0,{map:tex})
  add(g,geo,[face,C.boneDark])
  return g
}

function makeCoin() {
  const g = new THREE.Group()
  const shape = new THREE.Shape()
  shape.absarc(0,0,1.12,0,Math.PI*2,false)
  const hole = new THREE.Path()
  hole.moveTo(-.34,-.34);hole.lineTo(-.34,.34);hole.lineTo(.34,.34);hole.lineTo(.34,-.34);hole.closePath()
  shape.holes.push(hole)
  add(g,extrudedShape(shape,.18,C.bronze,.035,64),C.bronze)
  torus(g,1.02,.045,C.bronzeLight,0,0,.115,[0,0,0],12,72)
  torus(g,1.02,.035,C.bronzeDark,0,0,-.105,[0,0,0],10,64)
  for(const [x,y,w,h] of [[-.39,0,.045,.78],[.39,0,.045,.78],[0,.39,.78,.045],[0,-.39,.78,.045]]) {
    box(g,w,h,.035,C.bronzeLight,x,y,.115,.008)
  }
  const tex = canvasTexture((ctx,s)=>{
    ctx.clearRect(0,0,s,s)
    ctx.fillStyle='#5c421f';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='700 132px "Noto Serif CJK SC","Songti SC",serif'
    ctx.fillText('半',354,256);ctx.fillText('两',158,256)
  })
  const letterMat = new THREE.MeshStandardMaterial({map:tex,transparent:true,alphaTest:.05,roughness:.6,metalness:.25,depthWrite:false})
  const letters = new THREE.Mesh(new THREE.PlaneGeometry(1.9,1.9),letterMat)
  letters.position.z=.145;g.add(letters)
  return g
}

function makeSoldier() {
  const g = new THREE.Group()
  // 残片：保留头、肩、甲片；不做完整双腿与双手。
  cylinder(g,.40,.47,.72,C.terracotta,0,-.15,0,20)
  box(g,.77,.58,.39,C.armor,0,.02,.025,.055)
  for(let row=0;row<4;row++) for(let col=0;col<4;col++) {
    const x=(col-1.5)*.175, y=.22-row*.145
    box(g,.145,.115,.045,row%2?C.terracottaDark:C.armor,x,y,.235,0)
  }
  box(g,.84,.11,.44,C.terracottaDark,0,-.43,0,.018)
  // 不规则断口和散落的小块仍与躯干相连，避免变成完整站姿。
  const shards=[[-.31,-.57,.03,.22],[-.05,-.62,.10,.28],[.23,-.56,.02,.20],[.39,-.49,-.06,.14]]
  for(const [x,y,z,s] of shards) stone(g,s,C.terracottaDark,x,y,z,[.85,1.45,.8])
  // 左肩保留，左上臂在中段断失；右臂只保留一小段。
  sphere(g,.19,C.armor,-.47,.20,0,[1.15,.8,.9],16)
  cylinder(g,.13,.14,.34,C.terracotta,-.52,-.08,.03,14,[0,0,.13])
  cylinder(g,.115,.13,.055,C.terracottaLight,-.54,-.26,.035,12)
  sphere(g,.18,C.armor,.47,.20,0,[1.15,.8,.9],16)
  cylinder(g,.13,.14,.25,C.terracotta,.52,-.02,.03,14,[0,0,-.1])
  cylinder(g,.11,.12,.05,C.terracottaLight,.53,-.16,.04,12)
  cylinder(g,.16,.18,.18,C.terracotta,0,.40,0,18)
  sphere(g,.30,C.terracottaLight,0,.69,.035,[.88,1.12,.88],24)
  sphere(g,.19,C.terracottaDark,0,.96,-.03,[1.05,.62,1],16)
  cylinder(g,.18,.21,.15,C.terracottaDark,0,.99,-.02,18)
  sphere(g,.10,C.terracottaDark,.03,1.12,-.04,[1,1.15,1],12)
  sphere(g,.05,C.terracottaDark,0,.69,.29,[.7,1.25,.7],10)
  box(g,.19,.024,.024,C.terracottaDark,0,.55,.295,0)
  for(const side of [-1,1]) box(g,.085,.018,.018,C.terracottaDark,side*.105,.78,.275,0)
  // 断面上的浅色陶胎。
  box(g,.20,.035,.16,C.terracottaLight,-.54,-.285,.035,.008)
  return g
}

function makeDing() {
  const g = new THREE.Group()
  const profile = [[0,-.48],[.42,-.48],[.58,-.38],[.68,-.12],[.77,.25],[.78,.48],[.72,.57],[.64,.57],[.64,.48]]
  add(g,new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),40),C.bronze)
  torus(g,.72,.055,C.bronzeLight,0,.54,0,[Math.PI/2,0,0],8,40)
  torus(g,.68,.025,C.bronzeDark,0,-.37,0,[Math.PI/2,0,0],8,32)
  // 三只足，前两后一，略外撇
  for(const [x,z,rz] of [[-.43,.28,.10],[.43,.28,-.10],[0,-.43,0]]) {
    cylinder(g,.15,.21,.83,C.bronzeDark,x,-.86,z,16,[0,0,rz])
    cylinder(g,.19,.19,.12,C.bronze,x,-.49,z,16)
  }
  // 双立耳
  for(const side of [-1,1]) {
    torus(g,.25,.055,C.bronze,side*.50,.79,0,[0,0,0],8,28,Math.PI)
    box(g,.09,.25,.12,C.bronze,side*.25,.64,0,.015)
    box(g,.09,.25,.12,C.bronze,side*.75,.64,0,.015)
  }
  // 正面简化饕餮纹：对称卷纹与乳钉
  for(const side of [-1,1]) {
    const pts=[]
    for(let i=0;i<28;i++) {
      const t=i/27*Math.PI*1.65
      const r=.20-i/27*.115
      pts.push([side*(.20+Math.cos(t)*r),.05+Math.sin(t)*r,.735])
    }
    tube(g,pts,.025,C.bronzeLight,20,6)
    sphere(g,.065,C.bronzeDark,side*.26,.28,.735,[1,.75,.45],16)
  }
  for(let i=0;i<7;i++) sphere(g,.045,C.bronzeLight,(i-3)*.17,-.22,.66,[1,1,.55],12)
  return g
}

function makeShip() {
  const g = new THREE.Group()
  // 自定义剖面船体：X 为船长，Z 为船宽，+Y 向上。
  const sections=[
    {x:-1.46,w:.10,top:.20,bottom:-.12},
    {x:-1.18,w:.39,top:.18,bottom:-.36},
    {x:-.55,w:.48,top:.16,bottom:-.48},
    {x:.45,w:.46,top:.17,bottom:-.45},
    {x:1.16,w:.32,top:.22,bottom:-.28},
    {x:1.43,w:.08,top:.30,bottom:-.08}
  ]
  const verts=[],indices=[]
  for(const s of sections) {
    verts.push(s.x,s.top,s.w, s.x,s.top,-s.w, s.x,s.bottom,s.w*.56, s.x,s.bottom,-s.w*.56, s.x,s.bottom-.13,0)
  }
  for(let i=0;i<sections.length-1;i++) for(let k=0;k<4;k++) {
    const a=i*5+k,b=i*5+(k+1)%5,c=(i+1)*5+k,d=(i+1)*5+(k+1)%5
    indices.push(a,c,b,b,c,d)
  }
  indices.push(0,1,2,0,2,3,0,3,4);const last=(sections.length-1)*5
  indices.push(last,last+2,last+1,last+1,last+2,last+3,last+1,last+3,last+4)
  const hullGeo=new THREE.BufferGeometry()
  hullGeo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3))
  hullGeo.setIndex(indices);hullGeo.computeVertexNormals()
  const hullMat=C.woodDark.clone();hullMat.side=THREE.DoubleSide
  add(g,hullGeo,hullMat)
  box(g,2.36,.10,.75,C.wood,0,.20,0,.025)
  for(const side of [-1,1]) {
    box(g,2.22,.10,.07,C.woodLight,0,.34,side*.40,.018)
    for(let i=0;i<7;i++) cylinder(g,.025,.03,.34,C.woodDark,-1.05+i*.34,.38,side*.40,6)
  }
  // 船尾楼与舵
  box(g,.48,.36,.62,C.wood,-1.03,.43,0,.04)
  box(g,.56,.08,.70,C.woodLight,-1.03,.64,0,.025)
  box(g,.10,.56,.34,C.woodDark,-1.38,-.18,0,.02)
  cylinder(g,.035,.04,1.05,C.woodDark,-1.26,.12,0,10,[0,0,0])
  const sailTex=canvasTexture((ctx,s)=>{
    ctx.fillStyle='#e5d3aa';ctx.fillRect(0,0,s,s)
    for(let y=0;y<s;y+=5) {ctx.fillStyle='rgba(112,84,45,.035)';ctx.fillRect(0,y,s,1)}
    for(let x=0;x<s;x+=7) {ctx.fillStyle='rgba(255,255,255,.035)';ctx.fillRect(x,0,1,s)}
    ctx.strokeStyle='rgba(116,86,46,.28)';ctx.lineWidth=8;ctx.strokeRect(8,8,s-16,s-16)
  })
  const sailMat=material(0xffffff,.96,0,{map:sailTex,side:THREE.DoubleSide})
  const masts=[{x:-.76,h:1.72,w:.78,y:.98},{x:.10,h:2.12,w:.94,y:1.19},{x:.86,h:1.55,w:.68,y:.89}]
  for(const [i,m] of masts.entries()) {
    cylinder(g,.045,.065,m.h,C.woodDark,m.x,.28+m.h/2,0,8)
    const sailH=m.h*.65, sailY=.36+m.h*.57
    const geo=new THREE.PlaneGeometry(m.w,sailH,6,6)
    const p=geo.attributes.position
    for(let j=0;j<p.count;j++) {
      const nx=p.getX(j)/(m.w/2), ny=p.getY(j)/(sailH/2)
      p.setZ(j,.055*(1-nx*nx)+.018*Math.sin(ny*Math.PI))
    }
    geo.computeVertexNormals()
    add(g,geo,sailMat,[m.x+.06,sailY,.055])
    for(let b=0;b<5;b++) {
      const yy=sailY-sailH/2+b*sailH/4
      box(g,m.w+.09,.027,.035,C.woodDark,m.x+.06,yy,.105,.006)
    }
    tube(g,[[m.x,.3+m.h,0],[m.x+.55,.35,.32]],.012,C.woodDark,12,6)
  }
  // 小旗，不含文字
  const flag=new THREE.Shape();flag.moveTo(0,0);flag.lineTo(.42,-.10);flag.lineTo(0,-.24);flag.closePath()
  add(g,extrudedShape(flag,.025,C.red,.006,4),C.red,[-1.26,1.23,.02])
  return g
}

function makeJue() {
  const g = new THREE.Group()
  const profile=[[.20,-.43],[.34,-.39],[.46,-.20],[.53,.12],[.55,.42],[.50,.53],[.43,.53],[.43,.43]]
  add(g,new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),56),C.bronze)
  cylinder(g,.42,.42,.025,C.bronzeDark,0,.45,0,48)
  torus(g,.48,.04,C.bronzeLight,0,.51,0,[Math.PI/2,0,0],12,56)
  // 流（左）与尾（右）
  cylinder(g,.15,.31,.72,C.bronze,-.66,.43,0,28,[0,0,Math.PI/2],true).scale.z=.68
  const tail=new THREE.ConeGeometry(.27,.62,28,1,false)
  add(g,tail,C.bronze,[.68,.43,0],[0,0,-Math.PI/2],[1,.8,.62])
  // 两柱与菌形柱帽
  for(const x of [-.25,.25]) {
    cylinder(g,.045,.055,.40,C.bronzeDark,x,.73,0,14)
    cylinder(g,.13,.10,.075,C.bronzeLight,x,.96,0,20)
  }
  // 三足外撇
  for(const [x,z,rz,rx] of [[-.34,.25,.13,.05],[.34,.25,-.13,.05],[0,-.34,0,-.12]]) {
    cylinder(g,.105,.16,.91,C.bronzeDark,x,-.86,z,20,[rx,0,rz])
  }
  // 鋬：后侧把手
  torus(g,.31,.055,C.bronzeDark,0,.08,.48,[0,0,0],12,40,Math.PI*1.55)
  for(let i=0;i<5;i++) sphere(g,.038,C.bronzeLight,(i-2)*.15,.08,.51,[1,1,.55],12)
  return g
}

export function createProcedural(id) {
  return {
    'his-001':makeFire,'his-002':makePottery,'his-003':makeOracle,'his-004':makeCoin,
    'his-006':makeSoldier,'his-011':makeDing,'his-014':makeShip,'his-018':makeJue
  }[id]()
}

export function normalizeAndMerge(root, targetSize = 2.4) {
  root.updateMatrixWorld(true)
  root.traverse(node=>{
    if(!node.isMesh) return
    const values=[...node.position.toArray(),...node.scale.toArray(),...node.quaternion.toArray()]
    if(values.some(v=>!Number.isFinite(v))) throw new Error(`non-finite node transform before normalize: ${node.name||node.geometry.type} values=${JSON.stringify(values)} material=${node.material?.color?.getHexString?.()}`)
    const p=node.geometry.attributes.position
    for(let i=0;i<p.count;i++) if(!Number.isFinite(p.getX(i))||!Number.isFinite(p.getY(i))||!Number.isFinite(p.getZ(i))) throw new Error(`non-finite source geometry: ${node.geometry.type}`)
  })
  let bounds = new THREE.Box3().setFromObject(root)
  if(bounds.isEmpty() || ![bounds.min.x,bounds.min.y,bounds.min.z,bounds.max.x,bounds.max.y,bounds.max.z].every(Number.isFinite)) throw new Error('invalid normalized source bounds')
  const size=bounds.getSize(new THREE.Vector3()), center=bounds.getCenter(new THREE.Vector3())
  const scale=targetSize/Math.max(size.x,size.y)
  root.scale.setScalar(scale)
  root.position.set(-center.x*scale,-center.y*scale,-center.z*scale)
  root.updateMatrixWorld(true)
  bounds=new THREE.Box3().setFromObject(root)
  root.updateMatrixWorld(true)
  // 按材质合批，保留法线、UV 与内嵌贴图。
  const buckets=new Map()
  root.traverse(node=>{
    if(!node.isMesh) return
    let geom=node.geometry.clone()
    if(geom.index) geom=geom.toNonIndexed()
    // 关键回归保护：非索引几何的顶点数必须等于 position.count。
    // 旧实现若在 clone 前用 index.count 估算，会在合并时写入越界 NaN。
    if(!geom.attributes.position || geom.attributes.position.count===0) throw new Error('empty position geometry')
    for(const name of ['normal','uv']) if(!geom.attributes[name]) {
      if(name==='uv') geom.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(geom.attributes.position.count*2),2))
    }
    geom.clearGroups();geom.applyMatrix4(node.matrixWorld)
    const mats=Array.isArray(node.material)?node.material:[node.material]
    // 多材质挤出几何先按 group 拆开；本批只有甲骨使用双材质。
    if(Array.isArray(node.material) && node.geometry.groups.length) {
      const source=node.geometry
      for(const group of source.groups) {
        let g=source.clone()
        const start=group.start,count=group.count
        g.clearGroups()
        // toNonIndexed 后 group 的 start/count 仍对应索引；直接用原始索引范围重建较繁琐，
        // 因此甲骨的正面/侧面在导出前不合并多材质，特殊路径见下方保留原节点。
        g.dispose()
      }
    }
    const mat=Array.isArray(node.material)?node.material[0]:node.material
    if(!buckets.has(mat.uuid)) buckets.set(mat.uuid,{material:mat,geometries:[]})
    buckets.get(mat.uuid).geometries.push(geom)
  })
  // 多材质对象不进入通用合批，避免甲骨侧面错误使用正面贴图。
  const hasMulti=[]
  root.traverse(n=>{if(n.isMesh&&Array.isArray(n.material))hasMulti.push(n)})
  if(hasMulti.length) {
    const wrapper=new THREE.Group()
    wrapper.add(root.clone(true))
    return wrapper
  }
  const merged=new THREE.Group()
  for(const {material,geometries} of buckets.values()) {
    const geom=mergeGeometriesSimple(geometries)
    if(geom) add(merged,geom,material)
    geometries.forEach(g=>g.dispose())
  }
  merged.updateMatrixWorld(true)
  const box=new THREE.Box3().setFromObject(merged)
  return {object:merged,bounds:box}
}

function mergeGeometriesSimple(geometries) {
  if(!geometries.length) return null
  let vertexCount=0
  for(const g of geometries) vertexCount+=g.attributes.position.count
  const positions=new Float32Array(vertexCount*3),normals=new Float32Array(vertexCount*3),uvs=new Float32Array(vertexCount*2)
  let offset=0
  for(const g of geometries) {
    const n=g.attributes.position.count
    positions.set(g.attributes.position.array,offset*3)
    normals.set(g.attributes.normal.array,offset*3)
    uvs.set(g.attributes.uv.array,offset*2)
    offset+=n
  }
  const out=new THREE.BufferGeometry()
  out.setAttribute('position',new THREE.BufferAttribute(positions,3))
  out.setAttribute('normal',new THREE.BufferAttribute(normals,3))
  out.setAttribute('uv',new THREE.BufferAttribute(uvs,2))
  out.computeBoundingBox();out.computeBoundingSphere()
  return out
}

export function cameraFit(object, fov=35, coverage=.78) {
  const box=new THREE.Box3().setFromObject(object)
  const center=box.getCenter(new THREE.Vector3())
  const yaw=THREE.MathUtils.degToRad(-18),pitch=THREE.MathUtils.degToRad(11)
  const dir=new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).normalize()
  const camera=new THREE.PerspectiveCamera(fov,1,.05,100)
  let distance=4.5
  const corners=[]
  for(const x of [box.min.x,box.max.x]) for(const y of [box.min.y,box.max.y]) for(const z of [box.min.z,box.max.z]) corners.push(new THREE.Vector3(x,y,z))
  for(let i=0;i<40;i++) {
    camera.position.copy(center).addScaledVector(dir,distance)
    camera.lookAt(center);camera.updateMatrixWorld();camera.updateProjectionMatrix()
    let maxAbs=0
    for(const p of corners) {
      const q=p.clone().project(camera)
      maxAbs=Math.max(maxAbs,Math.abs(q.x),Math.abs(q.y))
    }
    if(maxAbs<=coverage) break
    distance*=1.06
  }
  return {fov,yawDegrees:-18,pitchDegrees:11,target:center.toArray().map(round),distance:round(distance),coverage}
}
function round(n){return Math.round(n*100000)/100000}

export { box, sphere, cylinder, torus, tube, extrudedShape, canvasTexture, stone }

export const LIGHTS = {
  hemisphere:{sky:'#fff8e9',ground:'#665d4f',intensity:1.35},
  key:{color:'#fff0d2',intensity:2.35,position:[-3.5,4.5,5.5]},
  fill:{color:'#dde9ff',intensity:.72,position:[4,1.2,3.5]},
  rim:{color:'#ffffff',intensity:1.05,position:[2.5,3,-4]},
  renderer:{toneMapping:'ACESFilmic',exposure:1.08,outputColorSpace:'SRGB',alpha:true,antialias:true},
  shadow:{enabled:true,type:'PCFSoft',planeY:'bounds.min.y - 0.025',opacity:.16,mapSize:1024}
}
