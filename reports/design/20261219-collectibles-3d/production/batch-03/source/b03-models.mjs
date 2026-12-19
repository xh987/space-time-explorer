/* B03 · 地理001–010。统一自然/玩偶色板，不使用旧2D图作为贴图。 */
import * as THREE from 'three'
import { add, box, sphere, cylinder, torus, tube, extrudedShape, canvasTexture } from './model-factory.mjs'

export const B03_IDS=Array.from({length:10},(_,i)=>`geo-${String(i+1).padStart(3,'0')}`)
export const B03_NAMES={
 'geo-001':'椰枣','geo-002':'咖啡豆','geo-003':'橡胶块','geo-004':'羊毛线','geo-005':'茶叶罐',
 'geo-006':'香料包','geo-007':'荷兰木鞋','geo-008':'考拉玩偶','geo-009':'企鹅摆件','geo-010':'骆驼玩偶'
}
function mat(color,roughness=.86,metalness=0,extra={}){return new THREE.MeshStandardMaterial({color,roughness,metalness,...extra})}
const M={
 date:mat(0x9a542d,.9),dateLight:mat(0xc27a42,.88),dateDark:mat(0x65351f,.94),leaf:mat(0x5f7b45,.92),leafLight:mat(0x82985b,.9),stem:mat(0x6e5130,.94),
 coffee:mat(0x594032,.9),coffeeLight:mat(0x7b563d,.88),coffeeDark:mat(0x35271f,.96),
 rubber:mat(0xd8c79d,.94),rubberLight:mat(0xeadcb9,.94),rubberDark:mat(0xa8956e,.96),latex:mat(0xf3ead2,.82),
 wool:mat(0x8fb9c5,.98),woolLight:mat(0xb6d5db,.98),woolDark:mat(0x638e9c,.98),
 teal:mat(0x397d78,.72,.06),tealLight:mat(0x62a298,.68,.06),tealDark:mat(0x255a58,.78,.05),metal:mat(0xb7c5bf,.4,.38),gold:mat(0xc49a4a,.44,.32),
 cloth:mat(0xc6a06a,.96),clothLight:mat(0xe0c18c,.96),clothDark:mat(0x8d693e,.96),spiceRed:mat(0xa95136,.92),spiceGreen:mat(0x6f8050,.94),pepper:mat(0x574032,.96),
 wood:mat(0xc28b43,.86),woodLight:mat(0xd9a85c,.84),woodDark:mat(0x8c5c2d,.9),
 koala:mat(0x8d9692,.98),koalaLight:mat(0xc8ccc5,.98),koalaDark:mat(0x555e5b,.98),eucalyptus:mat(0x668565,.94),
 penguin:mat(0x3f4b50,.94),penguinLight:mat(0xf0eadb,.96),penguinDark:mat(0x293337,.96),orange:mat(0xd7953d,.88),scarf:mat(0xa94e3e,.94),
 camel:mat(0xc39a61,.96),camelLight:mat(0xe0bd85,.96),camelDark:mat(0x947044,.96),saddle:mat(0xa74c3b,.92),saddleBlue:mat(0x477f88,.9)
}
function shape(shapeObj,depth,m,bevel=.025,curve=12){return add(new THREE.Group(),new THREE.BufferGeometry(),m)} // unused compatibility marker
function extrude(g,s,depth,m,bevel=.025,curve=12){const mesh=add(g,extrudedShape(s,depth,m,bevel,curve),m);return mesh}
function ellipsoid(g,r,m,p,s,seg=24){return sphere(g,r,m,p[0],p[1],p[2],s,seg)}

function makeDates(){
 const g=new THREE.Group()
 // 椰枣成串：每颗有纵向浅槽，顶部有短枝和叶片。
 const positions=[[0,.42,.03],[-.34,.22,.08],[.34,.20,.02],[-.28,-.18,.12],[.25,-.20,.08],[0,-.50,.16],[.03,.04,-.20]]
 positions.forEach((p,i)=>{
  const d=ellipsoid(g,.31,i%2?M.dateLight:M.date,p,[.82,1.30,.78],24);d.rotation.z=(i-3)*.10
  const groove=tube(g,[[p[0],p[1]-.27,p[2]+.22],[p[0]+.025,p[1],p[2]+.245],[p[0],p[1]+.27,p[2]+.20]],.014,M.dateDark,14,5)
 })
 tube(g,[[0,1.13,-.03],[.03,.74,0],[0,.40,.02]],.045,M.stem,20,7)
 for(const side of [-1,1]) {
  const leafShape=new THREE.Shape();leafShape.moveTo(0,0);leafShape.bezierCurveTo(side*.26,.16,side*.63,.18,side*.88,.04);leafShape.bezierCurveTo(side*.61,-.10,side*.25,-.12,0,0)
  const leaf=extrudedShape(leafShape,.035,M.leaf,.008,14)
  const mesh=add(g,leaf,side<0?M.leafLight:M.leaf,[side*.04,1.02,-.04],[.18,side*.28,side*.30])
  tube(g,[[0,1.02,0],[side*.42,1.07,.02],[side*.76,1.05,.04]],.015,M.leafLight,14,5)
 }
 return g
}

function coffeeBean(g,x,y,z,rot=0,scale=1){
 const group=new THREE.Group();group.position.set(x,y,z);group.rotation.z=rot;group.scale.setScalar(scale);g.add(group)
 ellipsoid(group,.43,M.coffee,[0,0,0],[.82,1.18,.55],28)
 const pts=[[.025,-.39,.225],[-.055,-.20,.245],[.055,0,.25],[-.045,.20,.24],[.018,.40,.215]]
 tube(group,pts,.038,M.coffeeDark,24,7)
 tube(group,pts.map(p=>[p[0]+.018,p[1],p[2]+.025]),.012,M.coffeeLight,24,5)
}
function makeCoffee(){
 const g=new THREE.Group()
 coffeeBean(g,-.38,.25,.05,-.42,1.02)
 coffeeBean(g,.38,.18,.02,.48,.96)
 coffeeBean(g,-.10,-.43,.16,.12,.92)
 coffeeBean(g,.10,.65,-.18,1.1,.72)
 // 一颗小咖啡果与叶，提示“从果实到种子”。
 ellipsoid(g,.20,M.spiceRed??M.date,[.55,.73,-.05],[1,1,1],18)
 return g
}

function makeRubber(){
 const g=new THREE.Group()
 // 凝固橡胶块：圆角厚块和切面，不用矿石式尖锐棱角。
 box(g,1.55,1.05,1.12,M.rubber,0,-.18,0,.16)
 box(g,1.38,.16,.96,M.rubberLight,0,.40,-.02,.07)
 box(g,1.22,.035,.80,M.rubberLight,-.03,.50,.02,.015)
 // 侧面叠放的小片与一滴乳胶。
 box(g,.82,.24,.70,M.rubberLight,-.30,-.72,.10,.08)
 const drop=new THREE.Shape();drop.moveTo(0,.34);drop.bezierCurveTo(.20,.08,.26,-.06,.18,-.20);drop.bezierCurveTo(.08,-.36,-.15,-.32,-.22,-.16);drop.bezierCurveTo(-.28,0,-.12,.16,0,.34)
 const geo=extrudedShape(drop,.10,M.latex,.025,16)
 add(g,geo,M.latex,[.53,-.10,.61],[0,0,-.12])
 for(let i=0;i<3;i++) torus(g,.16+i*.055,.012,M.rubberDark,0,.515,0,[Math.PI/2,0,0],6,32,Math.PI*.75)
 return g
}

function makeWool(){
 const g=new THREE.Group()
 ellipsoid(g,.86,M.wool,[0,0,0],[1,1,.94],32)
 // 多方向缠绕的毛线，曲线贴在球体表面。
 for(let i=0;i<9;i++){
  const pts=[];const tilt=i*Math.PI/9
  for(let j=0;j<48;j++){
   const t=j/48*Math.PI*2,a=t
   const x=Math.cos(a)*.87,y=Math.sin(a)*.87*Math.cos(tilt),z=Math.sin(a)*.87*Math.sin(tilt)
   const yy=y*Math.cos(tilt)-z*Math.sin(tilt),zz=y*Math.sin(tilt)+z*Math.cos(tilt)
   pts.push([x,yy,zz])
  }
  tube(g,pts,.027,i%3===0?M.woolLight:M.wool,48,6)
 }
 // 垂下的一段线和织针。
 const pts=[[.68,-.45,.36],[.98,-.70,.42],[.86,-1.02,.48],[.48,-1.08,.50],[.35,-.91,.48]]
 tube(g,pts,.032,M.woolDark,30,6)
 cylinder(g,.025,.035,1.60,M.woodLight,.50,.05,-.18,12,[0,0,-.50])
 sphere(g,.065,M.woodLight,.90,.75,-.18,[1,1,1],14)
 return g
}

function makeTeaCaddy(){
 const g=new THREE.Group()
 cylinder(g,.67,.62,1.45,M.teal,0,-.12,0,48)
 cylinder(g,.69,.69,.13,M.tealDark,0,-.82,0,48)
 cylinder(g,.73,.70,.18,M.metal,0,.66,0,48)
 cylinder(g,.55,.60,.12,M.tealLight,0,.80,0,40)
 box(g,.30,.10,.24,M.metal,0,.92,0,.04)
 // 正面茶叶徽章与金属边框。
 torus(g,.48,.025,M.gold,0,-.10,.635,[0,0,0],8,56)
 const leafShape=new THREE.Shape();leafShape.moveTo(0,-.34);leafShape.bezierCurveTo(.38,-.10,.34,.26,.05,.40);leafShape.bezierCurveTo(-.28,.24,-.34,-.10,0,-.34)
 add(g,extrudedShape(leafShape,.035,M.leaf,.012,18),M.leafLight,[0,-.08,.655])
 tube(g,[[0,-.37,.69],[.01,-.08,.70],[.02,.25,.69]],.014,M.gold,18,5)
 for(const side of [-1,1]) tube(g,[[0,-.06,.70],[side*.17,.08,.70],[side*.22,.20,.69]],.012,M.gold,14,5)
 return g
}

function makeSpiceBag(){
 const g=new THREE.Group()
 const s=new THREE.Shape();s.moveTo(-.52,.56);s.bezierCurveTo(-.68,.20,-.74,-.38,-.67,-.88);s.bezierCurveTo(-.28,-1.02,.30,-1.02,.68,-.88);s.bezierCurveTo(.74,-.36,.66,.20,.51,.56);s.closePath()
 extrude(g,s,.48,M.cloth,.05,18)
 // 袋口折边、束绳与结。
 box(g,1.08,.18,.52,M.clothLight,0,.50,0,.06)
 torus(g,.53,.035,M.clothDark,0,.37,0,[Math.PI/2,0,0],8,40)
 tube(g,[[-.48,.40,.28],[-.72,.20,.38],[-.62,-.12,.40]],.035,M.clothDark,20,6)
 tube(g,[[.48,.40,.28],[.74,.22,.36],[.66,-.06,.40]],.035,M.clothDark,20,6)
 ellipsoid(g,.10,M.clothDark,[-.55,.36,.34],[1.3,.7,.7],16)
 // 袋面八角香料与胡椒粒。
 for(const [x,y,r] of [[-.25,-.22,.16],[.23,-.37,.13],[.20,.02,.11]]){
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;ellipsoid(g,.055,M.spiceRed,[x+Math.cos(a)*r,y+Math.sin(a)*r,.285],[1.5,.65,.45],8)}
  sphere(g,.065,M.spiceDark??M.pepper,x,y,.32,[1,1,.55],14)
 }
 for(const [x,y] of [[-.27,.12],[-.05,-.56],[.38,-.64]]) sphere(g,.065,M.pepper,x,y,.29,[1,1,.55],12)
 return g
}

function makeClog(){
 const g=new THREE.Group()
 // 水平穿着方向：X=鞋宽，Y=高度，Z=鞋长，+Z 为鞋头。
 for(const [x,z,rot] of [[-.37,.06,.10],[.37,-.10,-.08]]){
  const shoe=new THREE.Group();shoe.position.set(x,0,z);shoe.rotation.y=rot;g.add(shoe)
  box(shoe,.66,.28,1.48,M.woodDark,0,-.79,0,.11)
  box(shoe,.62,.30,1.36,M.wood,0,-.61,.02,.13)
  ellipsoid(shoe,.34,M.wood,[0,-.53,.56],[1.0,.66,1.20],24)
  ellipsoid(shoe,.31,M.wood,[0,-.49,-.26],[1.0,.67,1.22],24)
  // 鞋口朝上，深色内凹与低鞋帮；圆环只保留细边。
  ellipsoid(shoe,.23,M.woodDark,[0,-.28,-.34],[1.0,.10,1.35],24)
  const rim=torus(shoe,.235,.022,M.woodLight,0,-.255,-.34,[Math.PI/2,0,0],8,40)
  rim.scale.z=1.35
  tube(shoe,[[-.27,-.36,.02],[0,-.28,.11],[.27,-.36,.02]],.032,M.woodLight,18,7)
  box(shoe,.54,.07,.10,M.woodDark,0,-.88,-.55,.02)
 }
 return g
}

function animalEye(g,x,y,z,r=.045){sphere(g,r,M.penguinDark,x,y,z,[1,1,.65],14)}
function makeKoala(){
 const g=new THREE.Group()
 // 坐姿、大耳、黑鼻和桉树枝。
 ellipsoid(g,.58,M.koala,[0,-.48,0],[.88,1.05,.72],28)
 ellipsoid(g,.37,M.koalaLight,[0,-.50,.37],[.80,1.05,.35],24)
 for(const x of [-.40,.40]) ellipsoid(g,.24,M.koala,[x,-.91,.20],[1.25,.62,.9],20)
 ellipsoid(g,.56,M.koala,[0,.48,.04],[1.03,.94,.90],30)
 for(const x of [-.48,.48]){
  sphere(g,.34,M.koalaDark,x,.76,-.02,[1,1,.55],26)
  sphere(g,.24,M.koalaLight,x,.76,.12,[1,1,.42],24)
 }
 animalEye(g,-.20,.57,.53,.055);animalEye(g,.20,.57,.53,.055)
 ellipsoid(g,.16,M.koalaDark,[0,.40,.55],[.78,1.25,.58],20)
 for(const x of [-.47,.47]) ellipsoid(g,.18,M.koala,[x,-.35,.34],[.62,1.35,.62],20).rotation.z=x<0?-.35:.35
 // 右侧桉树枝与叶片。
 tube(g,[[.48,-.73,.36],[.76,-.20,.42],[.83,.45,.36]],.035,M.stem,22,6)
 for(const [x,y,z,rz] of [[.75,-.10,.47,-.6],[.86,.13,.47,.5],[.82,.36,.43,-.4]]){
  const leaf=ellipsoid(g,.16,M.eucalyptus,[x,y,z],[.52,1.45,.25],18);leaf.rotation.z=rz
 }
 return g
}

function makePenguin(){
 const g=new THREE.Group()
 ellipsoid(g,.61,M.penguin,[0,-.35,0],[.92,1.28,.80],30)
 ellipsoid(g,.43,M.penguinLight,[0,-.40,.43],[.82,1.18,.35],28)
 sphere(g,.49,M.penguin,0,.65,.04,[1,1,.94],30)
 ellipsoid(g,.34,M.penguinLight,[0,.57,.43],[.86,.90,.30],24)
 animalEye(g,-.17,.73,.47,.052);animalEye(g,.17,.73,.47,.052)
 const beak=new THREE.ConeGeometry(.10,.28,18);add(g,beak,M.orange,[0,.57,.61],[Math.PI/2,0,0],[1,.7,1])
 for(const x of [-.55,.55]) ellipsoid(g,.18,M.penguinDark,[x,-.35,.03],[.52,1.55,.45],20).rotation.z=x<0?.20:-.20
 for(const x of [-.25,.25]) ellipsoid(g,.23,M.orange,[x,-1.08,.25],[1.35,.40,.90],20)
 // 围巾与垂尾，增加玩偶感。
 torus(g,.43,.075,M.scarf,0,.25,.03,[Math.PI/2,0,0],10,44)
 box(g,.18,.58,.09,M.scarf,.28,-.02,.48,.035).rotation.z=-.12
 for(let i=0;i<3;i++) box(g,.035,.12,.045,M.scarf,.22+i*.06,-.36,.50,0)
 return g
}

function makeCamel(){
 const g=new THREE.Group()
 // 双峰、长腿、长颈和头部；坐姿玩偶也保留清晰双峰。
 ellipsoid(g,.66,M.camel,[0,-.45,0],[1.35,.80,.78],28)
 for(const x of [-.34,.30]) ellipsoid(g,.36,M.camel,[x,.12,-.02],[.92,1.10,.82],24)
 for(const x of [-.48,.48]) for(const z of [-.28,.28]){
  cylinder(g,.11,.14,.66,M.camelDark,x,-.96,z,16)
  ellipsoid(g,.18,M.camelDark,[x,-1.28,z+.08],[1.25,.45,1.0],18)
 }
 // 颈部向前弯曲，头部 +Z。
 tube(g,[[.65,-.30,.08],[.78,.18,.16],[.78,.68,.28],[.93,.91,.43]],.18,M.camel,30,12)
 ellipsoid(g,.30,M.camel,[1.00,.91,.55],[1.25,.72,.82],24)
 ellipsoid(g,.19,M.camelLight,[1.04,.82,.78],[1.25,.60,.85],20)
 for(const x of [.84,1.10]) {
  const ear=ellipsoid(g,.10,M.camelDark,[x,1.15,.45],[.60,1.4,.45],16);ear.rotation.z=x<.95?-.25:.25
 }
 animalEye(g,.86,1.00,.76,.04);animalEye(g,1.13,1.00,.74,.04)
 // 红蓝鞍毯覆盖双峰之间，正面和侧面都能看见。
 box(g,.76,.15,.76,M.saddle,-.03,.25,.02,.06)
 box(g,.64,.42,.08,M.saddle,0,-.12,.52,.035)
 box(g,.50,.07,.09,M.saddleBlue,0,-.29,.565,.015)
 for(const x of [-.22,0,.22]) sphere(g,.045,M.gold,x,-.12,.575,[1,1,.45],12)
 return g
}

export function createB03(id){
 const makers={'geo-001':makeDates,'geo-002':makeCoffee,'geo-003':makeRubber,'geo-004':makeWool,'geo-005':makeTeaCaddy,'geo-006':makeSpiceBag,'geo-007':makeClog,'geo-008':makeKoala,'geo-009':makePenguin,'geo-010':makeCamel}
 if(!makers[id])throw new Error('Not B03 '+id)
 return makers[id]()
}
