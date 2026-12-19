/* B07 · 生物001–010。自然物/标本的程序化结构；不使用旧2D图作为贴图。 */
import * as THREE from 'three'
import { add, box, sphere, torus, tube, extrudedShape } from './model-factory.mjs'

function mat(color,roughness=.86,metalness=0,extra={}){return new THREE.MeshStandardMaterial({color,roughness,metalness,...extra})}
const M={
 leaf:mat(0xd8c79b,.96,0,{side:THREE.DoubleSide}),leafDark:mat(0x8f7a4d,.96),leafGreen:mat(0x657b45,.92),
 board:mat(0xc7a66d,.9),boardEdge:mat(0x725336,.92),paper:mat(0xeee3c8,.98),
 insect:mat(0x385f4b,.76,.05),insectLight:mat(0x6f9470,.8),insectDark:mat(0x293d34,.86),
 wing:mat(0xb7cbb5,.72,0,{transparent:true,opacity:.72,side:THREE.DoubleSide,depthWrite:false}),
 feather:mat(0xeee5cf,.96,0,{side:THREE.DoubleSide}),featherShade:mat(0xcfc1a2,.96),
 bark:mat(0x66452d,.96),pine:mat(0x8b5d36,.94),pineLight:mat(0xb1804d,.92),pineDark:mat(0x553923,.96),
 stem:mat(0xd8c8a5,.94),mushroom:mat(0x8c6547,.94),mushroomLight:mat(0xb18a61,.92),mushroomDark:mat(0x604633,.96),
 soil:mat(0x4c3b2a,.98),moss:mat(0x5e8a4d,.96),mossLight:mat(0x86a85e,.94),
 burlap:mat(0xa98a58,.98),burlapDark:mat(0x76603e,.98),bean:mat(0x754b36,.9),corn:mat(0xd8aa43,.86),
 shell:mat(0xd48762,.88,0,{side:THREE.DoubleSide}),shellLight:mat(0xe8b18a,.88),shellRib:mat(0xb9684d,.9),
 wax:mat(0xd5a34a,.82),waxLight:mat(0xefc969,.78),waxDark:mat(0x8b642d,.9),
 butterfly:mat(0xd67b3d,.84,0,{side:THREE.DoubleSide}),butterflyDark:mat(0x3d3832,.9),butterflyCream:mat(0xf2e5c9,.92,0,{side:THREE.DoubleSide}),
 glass:mat(0xb6d9d5,.18,.02,{transparent:true,opacity:.12,roughness:.16,depthWrite:false}),
 metal:mat(0x87918b,.42,.45),metalDark:mat(0x5f6b66,.48,.4),water:mat(0x8fb9ae,.25,.02,{transparent:true,opacity:.18,roughness:.2,depthWrite:false}),
 stone:mat(0x8d8a78,.96)
}
function ellipsoid(g,r,m,x,y,z,s=[1,1,1],seg=20){return sphere(g,r,m,x,y,z,s,seg)}
function cyl(g,rt,rb,h,m,x,y,z,seg=28,rx=0,ry=0,rz=0,open=false){return add(g,new THREE.CylinderGeometry(rt,rb,h,seg,1,open),m,[x,y,z],[rx,ry,rz])}
function shapeMesh(g,points,depth,m,x=0,y=0,z=0,bevel=.015,curve=8){
 const s=new THREE.Shape();points.forEach(([px,py],i)=>i?s.lineTo(px,py):s.moveTo(px,py));s.closePath()
 return add(g,extrudedShape(s,depth,m,bevel,curve),m,[x,y,z])
}
function rod(g,a,b,r,m,seg=12){
 const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),d=end.clone().sub(start),len=d.length(),mid=start.clone().add(end).multiplyScalar(.5)
 const mesh=cyl(g,r,r*.9,len,m,mid.x,mid.y,mid.z,seg);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return mesh
}

function leafShape(){
 const s=new THREE.Shape();s.moveTo(0,-.82)
 s.bezierCurveTo(-.52,-.50,-.68,.10,-.35,.55)
 s.bezierCurveTo(-.20,.77,-.06,.94,0,1.04)
 s.bezierCurveTo(.06,.94,.20,.77,.35,.55)
 s.bezierCurveTo(.68,.10,.52,-.50,0,-.82)
 return s
}
function makeLeafBookmark(){
 const g=new THREE.Group()
 add(g,extrudedShape(leafShape(),.045,M.leaf,.012,18),M.leaf,[0,0,0])
 tube(g,[[0,-.76,.04],[.01,-.05,.055],[0,.94,.04]],.022,M.leafDark,30,6)
 for(let i=0;i<6;i++){
  const y=-.50+i*.23,w=.46-(i*.045)
  for(const side of [-1,1]) tube(g,[[0,y,.052],[side*w*.45,y+.13,.055],[side*w,y+.24,.045]],.011,M.leafDark,12,5)
 }
 torus(g,.105,.025,M.leafGreen,0,-.88,.015,[0,0,0],8,24)
 tube(g,[[0,-.96,.01],[-.04,-1.13,.02],[.02,-1.25,.03]],.022,M.insectLight,14,6)
 for(let i=0;i<4;i++) tube(g,[[0,-1.15,.02],[(i-1.5)*.035,-1.34,.025]],.011,M.insectLight,8,4)
 return g
}

function wingShape(side,upper=true){
 const s=new THREE.Shape()
 if(upper){
  s.moveTo(0,-.08);s.bezierCurveTo(side*.22,.10,side*.55,.52,side*.78,.43)
  s.bezierCurveTo(side*.98,.34,side*.82,-.10,side*.52,-.22)
  s.bezierCurveTo(side*.30,-.31,side*.10,-.24,0,-.08)
 }else{
  s.moveTo(0,-.12);s.bezierCurveTo(side*.24,-.20,side*.55,-.34,side*.50,-.58)
  s.bezierCurveTo(side*.44,-.82,side*.16,-.67,0,-.30)
 }
 return s
}
function makeInsectSpecimen(){
 const g=new THREE.Group()
 box(g,1.78,1.52,.13,M.boardEdge,0,-.03,-.13,.07)
 box(g,1.62,1.36,.055,M.paper,0,-.03,-.045,.035)
 // 标本针与顶部挂环。
 cyl(g,.025,.025,1.55,M.metal,0,.03,.055,12)
 torus(g,.12,.025,M.metal,0,.88,-.02,[0,0,0],8,26)
 // 四翅展开，翅脉贴在表面。
 for(const side of [-1,1]) for(const upper of [true,false]){
  const shape=wingShape(side,upper)
  add(g,extrudedShape(shape,.025,M.wing,.008,14),M.wing,[0,.06,.055])
  const root=upper?[side*.08,.08,.085]:[side*.06,-.08,.085]
  const ends=upper?[[side*.66,.34],[side*.60,.05],[side*.38,-.15]]:[[side*.39,-.48],[side*.30,-.30]]
  for(const [x,y] of ends) tube(g,[root,[x*.65,y*.7+.05,.09],[x,y,.08]],.009,M.insectDark,12,4)
 }
 ellipsoid(g,.16,M.insect,0,-.13,.16,[.78,1.75,.62],22)
 ellipsoid(g,.14,M.insectLight,0,.18,.17,[1,.9,.7],20)
 ellipsoid(g,.12,M.insectDark,0,.38,.17,[1,.9,.8],18)
 for(const y of [-.28,-.42]) torus(g,.105,.012,M.insectLight,0,y,.18,[Math.PI/2,0,0],6,24)
 for(const side of [-1,1]){
  for(let i=0;i<3;i++){const y=.12-i*.18;tube(g,[[side*.09,y,.15],[side*.28,y-.08,.14],[side*.40,y-.22,.10]],.014,M.insectDark,10,5)}
  tube(g,[[side*.06,.46,.17],[side*.18,.63,.15],[side*.31,.67,.12]],.011,M.insectDark,12,5)
  ellipsoid(g,.025,M.insectDark,side*.32,.68,.12, [1,1,1],10)
 }
 return g
}

function makeFeather(){
 const g=new THREE.Group()
 const s=new THREE.Shape();s.moveTo(0,-1.08)
 s.bezierCurveTo(-.35,-.72,-.48,-.05,-.30,.48)
 s.bezierCurveTo(-.20,.78,-.07,1.00,0,1.10)
 s.bezierCurveTo(.10,.94,.28,.68,.35,.36)
 s.bezierCurveTo(.48,-.18,.28,-.76,0,-1.08)
 add(g,extrudedShape(s,.035,M.feather,.012,18),M.feather,[0,0,0])
 tube(g,[[0,-1.20,.045],[.015,-.25,.06],[0,1.05,.045]],.025,M.featherShade,28,6)
 for(let i=0;i<10;i++){
  const y=-.80+i*.18,span=.26+Math.sin((i+1)/11*Math.PI)*.10
  for(const side of [-1,1]) tube(g,[[0,y,.055],[side*span*.55,y+.13,.06],[side*span,y+.26,.045]],.008,M.featherShade,10,4)
 }
 return g
}

function makePinecone(){
 const g=new THREE.Group()
 ellipsoid(g,.50,M.pineDark,0,-.08,0,[.78,1.38,.76],24)
 for(let row=0;row<8;row++){
  const y=.78-row*.235
  const taper=Math.sin((row+1)/9*Math.PI)
  const radius=.20+taper*.25,count=row===0||row===7?6:8
  for(let i=0;i<count;i++){
   const a=i*Math.PI*2/count+row*.31,x=Math.cos(a)*radius,z=Math.sin(a)*radius
   const scale=shapeMesh(g,[[-.13,.10],[0,.16],[.15,.08],[.12,-.08],[0,-.20],[-.12,-.08]],.10,i%2?M.pine:M.pineLight,x,y,z,.018,3)
   scale.rotation.y=-a+Math.PI/2;scale.rotation.x=.10*Math.sin(a)
  }
 }
 rod(g,[0,.93,0],[.06,1.15,.02],.065,M.bark,12)
 return g
}

function mushroom(x,y,z,r,height){
 const g=new THREE.Group();g.position.set(x,y,z)
 cyl(g,r*.25,r*.34,height,M.stem,0,height/2,0,20)
 ellipsoid(g,r*.30,M.stem,0,.06,0,[1,.65,1],16)
 const capGeo=new THREE.SphereGeometry(r,24,10,0,Math.PI*2,0,Math.PI/2)
 add(g,capGeo,M.mushroom,[0,height,0])
 cyl(g,r*.91,r*.91,.055,M.mushroomLight,0,height-.015,0,28)
 for(let i=0;i<5;i++){
  const a=i*Math.PI*2/5
  ellipsoid(g,r*.105,M.mushroomLight,Math.cos(a)*r*.46,height+r*.48,Math.sin(a)*r*.46,[1,.28,1],10)
 }
 return g
}
function makeMushrooms(){
 const g=new THREE.Group()
 ellipsoid(g,.66,M.soil,0,-.91,0,[1.35,.25,.85],20)
 for(let i=0;i<9;i++){const a=i*2.399,r=.48;ellipsoid(g,.11,i%2?M.moss:M.mossLight,Math.cos(a)*r,-.76,Math.sin(a)*r*.55,[1.3,.55,1],10)}
 g.add(mushroom(0,-.80,0,.53,.88))
 g.add(mushroom(-.52,-.82,.12,.31,.54))
 g.add(mushroom(.48,-.82,-.04,.36,.66))
 return g
}

function makeSeedBag(){
 const g=new THREE.Group()
 const pts=[[0,-1.04],[.28,-1.04],[.43,-.96],[.51,-.60],[.50,-.30],[.46,.02],[.40,.32],[.30,.50],[.28,.62],[.34,.69],[.40,.72]].map(([x,y])=>new THREE.Vector2(x,y))
 add(g,new THREE.LatheGeometry(pts,32),M.burlap)
 // 束紧的袋颈与外翻布袋口，避免轮廓像硬瓶/罐。
 const cuff=cyl(g,.49,.35,.24,M.burlap,0,.73,0,28,0,0,0,true);cuff.scale.z=.92
 torus(g,.45,.035,M.burlap,0,.84,0,[Math.PI/2,0,0],8,32)
 torus(g,.335,.042,M.burlapDark,0,.58,0,[Math.PI/2,0,0],8,32)
 // 袋口露出的种子，不写具体品名。
 for(let i=0;i<10;i++){
  const a=i*2.4,r=.25*(i%3)/2
  ellipsoid(g,.105,i%3===0?M.corn:M.bean,Math.cos(a)*r,.84+(i%2)*.035,Math.sin(a)*r,[1.25,.72,.85],12)
 }
 // 麻绳结与两个短绳头。
 torus(g,.11,.025,M.burlapDark,.33,.57,.03,[0,0,0],8,20)
 tube(g,[[.36,.56,.05],[.53,.43,.08],[.48,.25,.10]],.022,M.burlapDark,12,5)
 tube(g,[[.34,.55,.05],[.26,.38,.10],[.31,.22,.12]],.018,M.burlapDark,12,5)
 // 正面叶形布标。
 const s=new THREE.Shape();s.moveTo(0,-.25);s.bezierCurveTo(-.28,-.08,-.24,.22,0,.31);s.bezierCurveTo(.24,.22,.28,-.08,0,-.25)
 add(g,extrudedShape(s,.025,M.leafGreen,.01,12),M.leafGreen,[0,-.13,.515])
 rod(g,[0,-.30,.548],[0,.18,.548],.012,M.leaf,8)
 for(const x of [-.25,.26]) ellipsoid(g,.10,x<0?M.bean:M.corn,x,-1.00,.42,[1.3,.7,.9],12)
 return g
}

function makeShell(){
 const g=new THREE.Group()
 const s=new THREE.Shape();s.moveTo(0,-.91)
 s.bezierCurveTo(-.28,-.66,-.77,-.18,-.88,.27)
 s.bezierCurveTo(-1.00,.72,-.55,1.03,-.16,.93)
 s.bezierCurveTo(-.06,1.03,.06,1.03,.16,.93)
 s.bezierCurveTo(.55,1.03,1.00,.72,.88,.27)
 s.bezierCurveTo(.77,-.18,.28,-.66,0,-.91)
 add(g,extrudedShape(s,.11,M.shell,.035,18),M.shell,[0,0,0])
 for(let i=-4;i<=4;i++){
  const x=i*.17,ex=i*.20,y=.82-Math.abs(i)*.055
  tube(g,[[0,-.80,.075],[x*.45,-.05,.10],[ex,y,.07]],.022,M.shellRib,22,6)
 }
 ellipsoid(g,.18,M.shellLight,0,-.83,.09,[1.35,.65,.55],18)
 return g
}

function hexShape(r,hole=false){
 const s=new THREE.Shape()
 for(let i=0;i<6;i++){const a=Math.PI/6+i*Math.PI/3,x=Math.cos(a)*r,y=Math.sin(a)*r;i?s.lineTo(x,y):s.moveTo(x,y)}
 s.closePath()
 if(hole){const p=new THREE.Path();for(let i=5;i>=0;i--){const a=Math.PI/6+i*Math.PI/3,x=Math.cos(a)*r*.76,y=Math.sin(a)*r*.76;i===5?p.moveTo(x,y):p.lineTo(x,y)}p.closePath();s.holes.push(p)}
 return s
}
function makeHoneycomb(){
 const g=new THREE.Group()
 // 不规则蜡块背板。
 shapeMesh(g,[[-.79,-.63],[.58,-.72],[.82,-.42],[.75,.60],[.45,.77],[-.67,.69],[-.84,.38]],.20,M.waxDark,0,0,-.10,.05)
 const cells=[[0,0],[.39,.225],[.39,-.225],[0,.45],[0,-.45],[-.39,.225],[-.39,-.225],[.78,0],[-.78,0]]
 for(let i=0;i<cells.length;i++){
  const [x,y]=cells[i]
  add(g,extrudedShape(hexShape(.245),.055,M.waxDark,.008,3),M.waxDark,[x,y,.035])
  add(g,extrudedShape(hexShape(.245,true),.14,M.waxLight,.018,3),i%3===0?M.wax:M.waxLight,[x,y,.09])
  if(i===2||i===6){
   add(g,extrudedShape(hexShape(.18),.025,M.wax,.006,3),M.wax,[x,y,.10])
  }
 }
 return g
}

function makeButterflyWing(){
 const g=new THREE.Group()
 // 单片翅，根部在左；暗色外缘＋橙色内面＋翅脉与白点。
 const s=new THREE.Shape();s.moveTo(-.58,.02)
 s.bezierCurveTo(-.30,.45,.18,.95,.59,.83)
 s.bezierCurveTo(.98,.72,.91,.20,.61,-.05)
 s.bezierCurveTo(.88,-.38,.65,-.83,.27,-.77)
 s.bezierCurveTo(-.10,-.71,-.38,-.35,-.58,.02)
 add(g,extrudedShape(s,.065,M.butterflyDark,.025,18),M.butterflyDark,[0,0,0])
 const inner=new THREE.Shape();inner.moveTo(-.45,.02)
 inner.bezierCurveTo(-.20,.37,.17,.74,.48,.66)
 inner.bezierCurveTo(.72,.59,.68,.23,.45,.04)
 inner.bezierCurveTo(.65,-.24,.48,-.59,.23,-.55)
 inner.bezierCurveTo(-.06,-.50,-.29,-.26,-.45,.02)
 add(g,extrudedShape(inner,.035,M.butterfly,.012,18),M.butterfly,[0,0,.055])
 for(const [x,y] of [[.48,.56],[.63,.39],[.65,.19],[.51,-.48],[.34,-.61]]) ellipsoid(g,.065,M.butterflyCream,x,y,.09,[1,.8,.30],14)
 for(const [x,y] of [[.35,.50],[.43,.25],[.34,-.28]]) tube(g,[[-.43,.02,.095],[x*.45,y*.55,.10],[x,y,.09]],.014,M.butterflyDark,16,5)
 // 根部小夹扣，明确它是藏品翅片而不是完整蝴蝶。
 box(g,.16,.28,.16,M.metal,-.56,.01,.02,.035)
 return g
}

function makeMossBottle(){
 const g=new THREE.Group()
 // 玻璃轮廓为旋转体，瓶口有真实厚度；内部内容独立可见。
 const profile=[[.43,-1.00],[.53,-.91],[.56,-.68],[.56,.47],[.50,.67],[.38,.77],[.37,.91]].map(([x,y])=>new THREE.Vector2(x,y))
 add(g,new THREE.LatheGeometry(profile,48),M.glass)
 cyl(g,.38,.38,.055,M.glass,0,-.98,0,40)
 cyl(g,.43,.40,.10,M.soil,0,-.87,0,36)
 cyl(g,.46,.44,.10,M.stone,0,-.78,0,36)
 for(let i=0;i<15;i++){
  const a=i*2.399,r=.36*Math.sqrt((i%7)/7),x=Math.cos(a)*r,z=Math.sin(a)*r
  ellipsoid(g,.16,i%3?M.moss:M.mossLight,x,-.66+(i%3)*.035,z,[1.25,.68,1.1],14)
 }
 for(let i=0;i<5;i++){
  const a=i*1.7,x=Math.cos(a)*.28,z=Math.sin(a)*.28
  rod(g,[x,-.63,z],[x+.04,-.30-(i%2)*.10,z],.014,M.leafGreen,8)
  ellipsoid(g,.085,M.mossLight,x+.06,-.34-(i%2)*.10,z,[.55,1.25,.35],12).rotation.z=-.5
 }
 const water=cyl(g,.49,.49,.16,M.water,0,-.70,0,36);water.renderOrder=1
 cyl(g,.43,.43,.18,M.metal,0,.94,0,40)
 torus(g,.43,.035,M.metalDark,0,.85,0,[Math.PI/2,0,0],8,40)
 torus(g,.43,.025,M.metalDark,0,1.03,0,[Math.PI/2,0,0],8,40)
 return g
}

export const B07_NAMES={'bio-001':'叶脉书签','bio-002':'昆虫标本','bio-003':'鸟羽','bio-004':'松果','bio-005':'蘑菇标本','bio-006':'种子袋','bio-007':'贝壳','bio-008':'蜂巢块','bio-009':'蝴蝶翅','bio-010':'苔藓瓶'}
export function createB07(id){
 const makers={'bio-001':makeLeafBookmark,'bio-002':makeInsectSpecimen,'bio-003':makeFeather,'bio-004':makePinecone,'bio-005':makeMushrooms,'bio-006':makeSeedBag,'bio-007':makeShell,'bio-008':makeHoneycomb,'bio-009':makeButterflyWing,'bio-010':makeMossBottle}
 if(!makers[id])throw new Error('Not B07 '+id)
 return makers[id]()
}
