/* B04 · 地理011–020。教学化地标/自然样本/器物，不使用旧2D图作贴图。 */
import * as THREE from 'three'
import { add, box, sphere, cylinder, torus, tube, extrudedShape, canvasTexture, stone } from './model-factory.mjs'

function mat(color,roughness=.82,metalness=0,extra={}){return new THREE.MeshStandardMaterial({color,roughness,metalness,...extra})}
const M={
 wood:mat(0x9a672f,.86),woodLight:mat(0xc39250,.82),woodDark:mat(0x654323,.92),
 plaster:mat(0xd7cfb8,.94),plasterShade:mat(0xa9b5aa,.94),roof:mat(0x536e72,.88),
 sail:mat(0xe9ddc1,.96,0,{side:THREE.DoubleSide}),sailStripe:mat(0x9c7644,.92),
 carpetRed:mat(0x9f493c,.98),carpetBlue:mat(0x315f70,.96),carpetCream:mat(0xddc590,.98),carpetGold:mat(0xc0924d,.9),fringe:mat(0xd8c7a1,1),
 fox:mat(0xe8e8df,.98),foxShade:mat(0xc6d0cf,.98),foxWhite:mat(0xf7f3e8,.98),foxDark:mat(0x39474a,.96),metal:mat(0xaebdbb,.38,.45),
 coral:mat(0xd77861,.9),coralLight:mat(0xe9a083,.88),coralDeep:mat(0xa95352,.92),reef:mat(0x8b8068,.96),
 leaf:mat(0x4f7d45,.92),leafLight:mat(0x78985a,.9),leafDark:mat(0x315b38,.94),paper:mat(0xe3d8bc,.98),
 hair:mat(0x4e443b,.98),hairLight:mat(0x716252,.98),hairDark:mat(0x332d29,.98),fiberBand:mat(0x477a75,.92),
 glass:mat(0xbcdde0,.18,0,{transparent:true,opacity:.30,depthWrite:false,side:THREE.DoubleSide}),sand:mat(0xd6ad68,.96),sandLight:mat(0xe6c987,.96),sandDark:mat(0xb9894d,.96),
 ice:mat(0x9ed4df,.26,0,{transparent:true,opacity:.58,roughness:.18,depthWrite:false}),iceWhite:mat(0xe4f2ef,.5,.0,{transparent:true,opacity:.8}),iceBlue:mat(0x5ca9bd,.4,0,{transparent:true,opacity:.72}),
 crystal:mat(0xe7efea,.34,.05,{transparent:true,opacity:.88,flatShading:true}),crystalShade:mat(0xa9c7c6,.42,.06,{flatShading:true}),
 bronze:mat(0x9c793c,.4,.52),gold:mat(0xd3aa55,.32,.58),compassFace:mat(0xe7dcc0,.94),compassGreen:mat(0x47786e,.6,.18),ink:mat(0x425653,.8),red:mat(0xa94d3d,.7,.12),blue:mat(0x527e91,.65,.15)
}
function ellipsoid(g,r,m,p,s=[1,1,1],seg=24){return sphere(g,r,m,p[0],p[1],p[2],s,seg)}
function shapeMesh(g,points,depth,m,bevel=.025){const s=new THREE.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return add(g,extrudedShape(s,depth,m,bevel,10),m)}
function starPoints(outer,inner,n=8){const pts=[];for(let i=0;i<n*2;i++){const r=i%2?inner:outer,a=Math.PI/2+i*Math.PI/n;pts.push([Math.cos(a)*r,Math.sin(a)*r])}return pts}

function makeWindmill(){
 const g=new THREE.Group()
 cylinder(g,.43,.70,1.68,M.plaster,0,-.38,0,8)
 cylinder(g,.47,.47,.12,M.woodDark,0,.40,0,8)
 add(g,new THREE.ConeGeometry(.58,.62,8),M.roof,[0,.76,0])
 box(g,.28,.48,.06,M.woodDark,0,-.89,.60,.025)
 box(g,.20,.28,.045,M.woodLight,0,-.15,.49,.018)
 // 四片帆位于塔身前方，留出旋转安全框。
 const rotor=new THREE.Group();rotor.position.set(0,.48,.61);rotor.rotation.z=.12;g.add(rotor)
 for(let i=0;i<4;i++){
  const arm=new THREE.Group();arm.rotation.z=i*Math.PI/2;rotor.add(arm)
  box(arm,.065,1.38,.055,M.woodDark,0,.69,0,.012)
  box(arm,.38,.93,.035,M.sail,.18,.88,.015,.015)
  for(let j=0;j<4;j++) box(arm,.42,.035,.045,M.woodLight,.18,.52+j*.23,.045,.004)
  box(arm,.035,.96,.045,M.woodLight,.02,.88,.04,.004)
 }
 cylinder(rotor,.16,.16,.18,M.gold,0,0,.08,24,[Math.PI/2,0,0])
 sphere(rotor,.105,M.woodDark,0,0,.19,[1,1,.65],18)
 return g
}

function makeCarpet(){
 const g=new THREE.Group()
 // 略微掀起的织物：细分平面形成柔和波浪，厚度由背面提供。
 const w=1.62,h=1.86,geo=new THREE.PlaneGeometry(w,h,16,18)
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i)
  p.setZ(i,.045*Math.sin((y+h/2)*4.2)+.025*Math.cos(x*6))
 }
 geo.computeVertexNormals()
 add(g,geo,M.carpetRed,[0,0,0],[0,0,0])
 box(g,1.48,1.70,.035,M.carpetBlue,0,0,-.025,.015)
 box(g,1.30,1.51,.04,M.carpetRed,0,0,.005,.01)
 // 边框与几何纹样用薄几何，不使用文字或真实家族纹章。
 for(const x of [-.73,.73]) box(g,.075,1.78,.035,M.carpetCream,x,0,.035,.008)
 for(const y of [-.84,.84]) box(g,1.52,.075,.035,M.carpetCream,0,y,.035,.008)
 for(let i=0;i<3;i++){
  const y=(i-1)*.48
  const diamond=shapeMesh(g,[[0,.25],[.34,0],[0,-.25],[-.34,0]],.035,i===1?M.carpetGold:M.carpetCream,.012)
  diamond.position.set(0,y,.065)
  const inner=shapeMesh(g,[[0,.13],[.17,0],[0,-.13],[-.17,0]],.035,M.carpetBlue,.008);inner.position.set(0,y,.095)
 }
 for(const x of [-.48,.48]) for(const y of [-.62,.62]) sphere(g,.055,M.carpetGold,x,y,.07,[1,1,.35],10)
 for(let side of [-1,1]) for(let i=0;i<11;i++){
  const x=-.72+i*.144
  tube(g,[[x,side*.91,0],[x+side*.015,side*1.06,.01],[x+side*.02,side*1.15,.02]],.014,M.fringe,8,5)
 }
 return g
}

function makeFoxPendant(){
 const g=new THREE.Group()
 // 顶部挂环与短链，明确“挂件”而不是写实北极狐。
 torus(g,.20,.035,M.metal,0,1.07,0,[0,0,0],10,36)
 cylinder(g,.025,.025,.20,M.metal,0,.86,0,10)
 ellipsoid(g,.11,M.metal,[0,.77,0],[1,1,1],14)
 ellipsoid(g,.58,M.fox,[0,.25,.02],[1.02,.88,.82],28)
 for(const x of [-.37,.37]){
  const ear=shapeMesh(g,[[0,.34],[.25,-.22],[-.25,-.18]],.22,M.fox,.035);ear.position.set(x,.69,-.01);ear.rotation.z=x<0?.18:-.18
  const inner=shapeMesh(g,[[0,.19],[.13,-.12],[-.13,-.10]],.025,M.foxShade,.012);inner.position.set(x,.70,.125);inner.rotation.z=x<0?.18:-.18
 }
 ellipsoid(g,.36,M.foxWhite,[0,.12,.43],[1.15,.72,.34],24)
 for(const x of [-.20,.20]) sphere(g,.048,M.foxDark,x,.36,.49,[1,1,.6],14)
 ellipsoid(g,.09,M.foxDark,[0,.17,.60],[1.15,.8,.7],16)
 tube(g,[[-.10,.04,.58],[0,0,.61],[.10,.04,.58]],.014,M.foxDark,12,5)
 // 小爪与尾巴，保持玩偶感。
 for(const x of [-.28,.28]) ellipsoid(g,.17,M.foxShade,[x,-.28,.25],[1.25,.55,.8],18)
 const tail=tube(g,[[.43,-.16,-.05],[.70,-.30,.02],[.67,-.55,.18],[.43,-.57,.28]],.145,M.fox,24,12)
 return g
}

function makeCoral(){
 const g=new THREE.Group()
 stone(g,.43,M.reef,0,-.98,0,[1.35,.48,1.0])
 const branches=[
  [[0,-.83,0],[-.08,-.35,.02],[-.30,.10,.04],[-.38,.55,.08]],
  [[-.12,-.35,.02],[-.48,-.05,.06],[-.65,.28,.10]],
  [[.02,-.50,0],[.28,-.10,.02],[.38,.35,.04],[.55,.76,.08]],
  [[.24,-.04,.02],[.61,.12,.08],[.76,.40,.12]],
  [[-.02,-.62,-.04],[.18,-.30,-.18],[.30,.02,-.24]]
 ]
 for(const [i,pts] of branches.entries()){
  tube(g,pts,.105-i*.008,i%2?M.coralLight:M.coral,28,9)
  const end=pts[pts.length-1]
  ellipsoid(g,.145,M.coralLight,end,[1,1.12,1],16)
  // 圆头枝端的浅色口点，不做多孔高模。
  sphere(g,.043,M.coralDeep,end[0],end[1]+.035,end[2]+.115,[1,1,.45],10)
 }
 for(let i=0;i<5;i++){const a=i/5*Math.PI*2;sphere(g,.055,M.coralLight,Math.cos(a)*.28,-.71,Math.sin(a)*.20,[1,.6,1],10)}
 return g
}

function makeLeaf(){
 const g=new THREE.Group()
 // 标本卡纸略向后，叶片有厚度与弯曲；不是把旧图贴到平面。
 box(g,1.48,1.86,.055,M.paper,0,0,-.09,.035)
 box(g,1.31,1.68,.025,mat(0xeee6d2,.98),0,0,-.052,.018)
 const shape=new THREE.Shape();shape.moveTo(0,-.80)
 shape.bezierCurveTo(-.68,-.46,-.74,.28,-.12,.83)
 shape.bezierCurveTo(-.04,.91,.04,.91,.12,.83)
 shape.bezierCurveTo(.74,.28,.68,-.46,0,-.80)
 const geo=extrudedShape(shape,.075,M.leaf,.025,20)
 add(g,geo,M.leaf,[0,-.03,.03],[0,0,-.10])
 tube(g,[[0,-.83,.10],[.015,-.20,.12],[0,.72,.11]],.025,M.leafLight,28,7)
 for(let i=0;i<6;i++){
  const y=-.50+i*.20,len=.48-i*.045
  for(const side of [-1,1]) tube(g,[[0,y,.12],[side*len*.48,y+.16,.13],[side*len,y+.30,.10]],.014,M.leafLight,14,5)
 }
 // 两条固定胶带，不含文字。
 for(const y of [-.66,.67]) box(g,.43,.10,.025,mat(0xc9b78d,.96,0,{transparent:true,opacity:.72}),0,y,.17,.008).rotation.z=.06
 return g
}

function makeYakHair(){
 const g=new THREE.Group()
 // 成束牦牛毛：多股自然下垂，中部用束带固定，底部有纤维尖。
 cylinder(g,.25,.30,.32,M.woodDark,0,.78,0,18)
 torus(g,.28,.045,M.fiberBand,0,.63,0,[Math.PI/2,0,0],8,32)
 for(let i=0;i<18;i++){
  const a=i/18*Math.PI*2,r=.20+(i%3)*.055,x=Math.cos(a)*r,z=Math.sin(a)*r*.60
  const len=1.25+(i%4)*.10
  tube(g,[[x,.68,z],[x*1.20,.15,z+.03],[x*1.32,-.48,z+.08],[x*1.10,-.82-(i%3)*.08,z+.12]],.035+(i%2)*.008,i%3===0?M.hairLight:M.hair,24,6)
 }
 box(g,.70,.16,.43,M.fiberBand,0,.40,.03,.05)
 // 底部仅保留收拢的纤维，不添加突出木柄。
 return g
}

function makeSandBottle(){
 const g=new THREE.Group()
 // 瓶体用旋转轮廓，沙层在瓶内可见；正面宽标签无文字。
 const pts=[[0,-.88],[.42,-.88],[.55,-.72],[.60,-.30],[.57,.22],[.43,.52],[.23,.68],[.21,.91],[.27,.96],[.27,1.04],[.18,1.08]]
 add(g,new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(...p)),48),M.glass)
 cylinder(g,.19,.20,.17,M.woodDark,0,1.06,0,24)
 cylinder(g,.51,.48,.56,M.sand,0,-.57,0,40)
 // 三层不同沙色，顶面略有起伏。
 cylinder(g,.535,.52,.18,M.sandLight,0,-.29,0,40)
 cylinder(g,.50,.52,.13,M.sandDark,0,-.15,0,40)
 cylinder(g,.54,.54,.035,M.sandLight,0,-.065,0,40)
 torus(g,.235,.035,M.gold,0,.94,0,[Math.PI/2,0,0],8,32)
 const label=box(g,.67,.38,.025,mat(0xe3d3a9,.96),0,.15,.535,.035)
 // 标签上的简化沙丘线。
 tube(g,[[-.28,.08,.557],[-.10,.18,.56],[.08,.10,.56],[.25,.16,.557]],.018,M.sandDark,18,5)
 return g
}

function makeIceCore(){
 const g=new THREE.Group()
 cylinder(g,.53,.58,.16,M.woodDark,0,-1.02,0,40)
 cylinder(g,.43,.43,1.70,M.ice,0,-.10,0,48)
 // 深浅相间的年层环绕冰芯，保持透明间隙。
 const layers=[[-.76,.16,M.iceBlue],[-.43,.07,M.iceWhite],[-.09,.20,M.iceWhite],[.29,.08,M.iceBlue],[.52,.18,M.iceWhite]]
 for(const [y,h,m] of layers) cylinder(g,.435,.435,h,m,0,y,0,48)
 for(let i=0;i<5;i++){
  const a=i/5*Math.PI*2
  tube(g,[[Math.cos(a)*.445,-.85,Math.sin(a)*.445],[Math.cos(a)*.445,.65,Math.sin(a)*.445]],.012,M.iceWhite,12,5)
 }
 cylinder(g,.46,.43,.10,M.iceWhite,0,.79,0,40)
 torus(g,.20,.035,M.gold,0,.99,0,[0,0,0],8,32)
 cylinder(g,.025,.025,.16,M.gold,0,.87,0,10)
 return g
}

function makeSaltCrystal(){
 const g=new THREE.Group()
 // 多个独立晶柱组成晶簇，不做整块普通石头。
 const specs=[[0,-.48,0,.34,1.20,.12],[-.43,-.65,.08,.23,.72,-.22],[.43,-.60,.02,.26,.88,.20],[-.18,-.76,-.30,.20,.58,-.10],[.25,-.78,-.26,.18,.50,.16]]
 for(const [i,[x,y,z,r,h,rz]] of specs.entries()){
  const group=new THREE.Group();group.position.set(x,y,z);group.rotation.z=rz;g.add(group)
  cylinder(group,r*.82,r,h,i%2?M.crystal:M.crystalShade,0,0,0,8)
  add(group,new THREE.ConeGeometry(r*.83,r*.38,8),M.crystal,[0,h/2+r*.19,0])
  // 晶体正面的浅色生长面，增加可辨别的折面。
  box(group,r*.18,h*.70,.018,M.iceWhite,-r*.30,0,r*.84,.004)
 }
 stone(g,.35,M.crystalShade,0,-.98,0,[1.55,.35,1.1])
 return g
}

function makeCompass(){
 const g=new THREE.Group()
 // 万向外环、厚实罗盘体和正面星形罗盘花。
 torus(g,.98,.095,M.bronze,0,0,0,[0,0,0],14,64)
 torus(g,.84,.035,M.gold,0,0,.035,[0,0,0],10,56)
 cylinder(g,.88,.88,.24,M.compassGreen,0,0,0,64,[Math.PI/2,0,0])
 cylinder(g,.79,.79,.035,M.compassFace,0,0,.14,64,[Math.PI/2,0,0])
 for(let i=0;i<16;i++){
  const a=i/16*Math.PI*2,r1=i%4===0?.64:.70,r2=.755
  tube(g,[[Math.sin(a)*r1,Math.cos(a)*r1,.18],[Math.sin(a)*r2,Math.cos(a)*r2,.18]],i%4===0?.018:.010,M.ink,4,5)
 }
 const star=shapeMesh(g,starPoints(.58,.19,8),.045,M.compassGreen,.012);star.position.z=.19
 const needleN=shapeMesh(g,[[0,.52],[.13,0],[0,-.08],[-.13,0]],.04,M.red,.008);needleN.position.z=.24
 const needleS=shapeMesh(g,[[0,-.52],[.13,0],[0,.08],[-.13,0]],.04,M.blue,.008);needleS.position.z=.235
 sphere(g,.09,M.gold,0,0,.30,[1,1,.55],18)
 // 顶部挂环和两侧万向轴；不写真实经度、航海文字或地图。
 torus(g,.20,.045,M.gold,0,1.10,0,[0,0,0],10,36)
 cylinder(g,.055,.055,.20,M.bronze,0,.96,0,14)
 for(const x of [-.98,.98]) cylinder(g,.075,.075,.18,M.gold,x,0,0,16,[0,0,Math.PI/2])
 return g
}

export const B04_NAMES={'geo-011':'风车模型','geo-012':'波斯地毯','geo-013':'北极狐挂件','geo-014':'大堡礁珊瑚','geo-015':'亚马孙树叶标本','geo-016':'青藏牦牛毛','geo-017':'撒哈拉沙瓶','geo-018':'极地冰芯模型','geo-019':'死海盐晶','geo-020':'环球航海罗盘'}

export function createB04(id){
 const makers={'geo-011':makeWindmill,'geo-012':makeCarpet,'geo-013':makeFoxPendant,'geo-014':makeCoral,'geo-015':makeLeaf,'geo-016':makeYakHair,'geo-017':makeSandBottle,'geo-018':makeIceCore,'geo-019':makeSaltCrystal,'geo-020':makeCompass}
 if(!makers[id])throw new Error('Not B04 '+id)
 return makers[id]()
}
