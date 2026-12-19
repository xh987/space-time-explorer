/* B08 · 生物011–020。自然物、标本与教学模型；不使用旧2D图作为贴图。 */
import * as THREE from 'three'
import { add, box, sphere, torus, tube, extrudedShape } from './model-factory.mjs'

function mat(color,roughness=.86,metalness=0,extra={}){return new THREE.MeshStandardMaterial({color,roughness,metalness,...extra})}
const M={
 coral:mat(0xc96f58,.9),coralLight:mat(0xe59a78,.88),coralDeep:mat(0x9f4d43,.94),reef:mat(0x817866,.98),
 board:mat(0x806044,.92),paper:mat(0xe9dfc6,.98),pin:mat(0x9ba49e,.4,.45),
 frog:mat(0x5f8d50,.9),frogLight:mat(0x91ad62,.9),frogDark:mat(0x344f38,.94),eye:mat(0x252b25,.7),
 scale:mat(0xcbd4c0,.72,.04,{transparent:true,opacity:.90,side:THREE.DoubleSide}),scaleRidge:mat(0x879b86,.9),scaleLight:mat(0xeff0d7,.82),
 nest:mat(0x8a633b,.98),nestLight:mat(0xb18a52,.96),nestDark:mat(0x5e442b,.98),egg:mat(0xe8ddbd,.94),leaf:mat(0x607f45,.94),
 rubbing:mat(0x4d514d,.98),rubbingEdge:mat(0x353a37,.98),chalk:mat(0xd8d2bd,.96),
 glass:mat(0xb7d9d4,.18,.02,{transparent:true,opacity:.15,roughness:.18,depthWrite:false}),frost:mat(0xdce5d9,.65,0,{transparent:true,opacity:.58}),
 stain:mat(0x6e9b55,.92),stainDark:mat(0x3f7046,.94),water:mat(0x83b9ae,.25,.02,{transparent:true,opacity:.20,roughness:.2,depthWrite:false}),
 soil:mat(0x4d3d2c,.98),stone:mat(0x817d6d,.96),stem:mat(0x4f7d45,.94),plant:mat(0x6c9b50,.94),plantLight:mat(0x94b866,.92),
 fish:mat(0xd58b43,.86),fishLight:mat(0xf0bd62,.86),snail:mat(0xa77b50,.9),
 bone:mat(0xe3d8b9,.9),boneShade:mat(0xbdaE8c,.94),base:mat(0x5f625b,.92),brass:mat(0xa88a4c,.45,.38),
 cellAnimal:mat(0xd88e7c,.82),cellAnimalLight:mat(0xf0b39c,.84),cellPlant:mat(0x7ca354,.86),cellPlantLight:mat(0xa9c778,.88),
 nucleus:mat(0x76536c,.84),nucleolus:mat(0xc47b72,.84),organelle:mat(0xc4874d,.86),organelleLight:mat(0xe0b765,.86),
 ER:mat(0x8c718e,.88),golgi:mat(0xb78368,.88),vacuole:mat(0x9fc8bd,.3,0,{transparent:true,opacity:.55,depthWrite:false}),
 chloroplast:mat(0x477c45,.9),labelGold:mat(0xb59a62,.5,.25)
}
function ellipsoid(g,r,m,x,y,z,s=[1,1,1],seg=16){return sphere(g,r,m,x,y,z,s,seg)}
function cyl(g,rt,rb,h,m,x,y,z,seg=12,rx=0,ry=0,rz=0,open=false){return add(g,new THREE.CylinderGeometry(rt,rb,h,seg,1,open),m,[x,y,z],[rx,ry,rz])}
function rod(g,a,b,r,m,seg=8){
 const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),d=end.clone().sub(start),len=d.length()
 if(len<1e-6)throw new Error('zero-length rod')
 const mid=start.clone().add(end).multiplyScalar(.5)
 const mesh=cyl(g,r,r*.92,len,m,mid.x,mid.y,mid.z,seg)
 mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return mesh
}
function shapeMesh(g,points,depth,m,x=0,y=0,z=0,bevel=.015,curve=6){
 const s=new THREE.Shape();points.forEach(([px,py],i)=>i?s.lineTo(px,py):s.moveTo(px,py));s.closePath()
 return add(g,extrudedShape(s,depth,m,bevel,curve),m,[x,y,z])
}
function tubePath(g,points,r,m,seg=18,radial=5){return tube(g,points,r,m,seg,radial)}
function labelPlane(g,text,w,h,x,y,z,bg,fg='#3d3a31'){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=Math.max(96,Math.round(512*h/w))
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height)
 ctx.fillStyle=bg;ctx.beginPath();ctx.roundRect(8,8,canvas.width-16,canvas.height-16,28);ctx.fill()
 ctx.fillStyle='#292b2d';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`700 ${Math.round(canvas.height*.60)}px "Noto Sans CJK SC","PingFang SC",sans-serif`
 ctx.fillText(text,canvas.width/2,canvas.height/2+2)
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4
 const material=new THREE.MeshStandardMaterial({map:tex,transparent:true,roughness:.9,depthWrite:false,side:THREE.DoubleSide})
 return add(g,new THREE.PlaneGeometry(w,h),material,[x,y,z],[-.12,0,0])
}

function makeCoral(){
 const g=new THREE.Group()
 ellipsoid(g,.52,M.reef,0,-1.00,0,[1.25,.34,.82],18)
 const branches=[
  [[0,-.86,0],[-.08,-.38,.02],[-.30,.08,.03],[-.39,.55,.06],[-.34,.88,.08]],
  [[-.12,-.40,.02],[-.43,-.10,.05],[-.65,.22,.08],[-.72,.48,.10]],
  [[.02,-.55,-.01],[.26,-.15,.01],[.39,.28,.04],[.54,.65,.07],[.66,.83,.08]],
  [[.25,-.13,.02],[.58,.04,.06],[.78,.28,.10]],
  [[-.02,-.66,-.05],[.18,-.35,-.17],[.29,-.02,-.22]]
 ]
 for(let i=0;i<branches.length;i++){
  const pts=branches[i];tubePath(g,pts,.095-i*.006,i%2?M.coralLight:M.coral,28,8)
  const end=pts[pts.length-1]
  ellipsoid(g,.135,M.coralLight,end[0],end[1],end[2],[1,1.08,1],14)
  ellipsoid(g,.035,M.coralDeep,end[0],end[1]+.035,end[2]+.112,[1,1,.35],8)
 }
 for(let i=0;i<7;i++){const a=i*2.399;ellipsoid(g,.055,M.coralLight,Math.cos(a)*.30,-.76,Math.sin(a)*.20,[1,.65,1],10)}
 return g
}

function makeFrogSpecimen(){
 const g=new THREE.Group()
 box(g,1.86,1.52,.12,M.board,0,-.02,-.13,.055)
 box(g,1.68,1.34,.035,M.paper,0,-.02,-.052,.025)
 // 固定板上的小型标本针。
 for(const x of [-.73,.73])for(const y of [-.57,.55]){cyl(g,.018,.018,.035,M.pin,x,y,.005,10,Math.PI/2,0,0);ellipsoid(g,.035,M.pin,x,y,.032,[1,1,.45],10)}
 ellipsoid(g,.43,M.frog,0,-.13,.13,[.86,1.12,.55],22)
 ellipsoid(g,.40,M.frog,0,.34,.16,[1.18,.70,.62],22)
 for(const side of [-1,1]){
  ellipsoid(g,.135,M.frogLight,side*.25,.57,.22,[1,.9,.75],16)
  ellipsoid(g,.083,M.eye,side*.25,.59,.31,[1,1,.55],14)
  ellipsoid(g,.025,M.paper,side*.25,.615,.365,[1,1,.4],8)
  // 前肢与后肢均连接身体；后肢折向两侧，趾端有固定针。
  tubePath(g,[[side*.28,.20,.17],[side*.48,.02,.16],[side*.54,-.24,.12]],.055,M.frog,16,6)
  ellipsoid(g,.075,M.frogLight,side*.55,-.28,.13,[1,.7,.6],12)
  tubePath(g,[[side*.28,-.34,.15],[side*.57,-.47,.14],[side*.73,-.30,.11]],.085,M.frog,18,7)
  tubePath(g,[[side*.72,-.30,.11],[side*.78,-.55,.12],[side*.66,-.65,.10]],.060,M.frog,16,6)
  for(let k=-1;k<=1;k++)rod(g,[side*.67,-.63,.12],[side*(.58+k*.075),-.76-Math.abs(k)*.02,.13],.018,M.frogDark,6)
  ellipsoid(g,.026,M.pin,side*.64,-.73,.17,[1,1,.45],8)
 }
 tubePath(g,[[- .13,.39,.38],[0,.37,.40],[.13,.39,.38]],.012,M.frogDark,10,4)
 return g
}

function makeFishScale(){
 const g=new THREE.Group()
 const s=new THREE.Shape();s.moveTo(0,-.91)
 s.bezierCurveTo(-.36,-.66,-.83,-.23,-.88,.25)
 s.bezierCurveTo(-.93,.67,-.65,.91,-.35,.88)
 s.bezierCurveTo(-.19,1.02,-.06,.96,0,.91)
 s.bezierCurveTo(.08,.99,.22,1.01,.36,.88)
 s.bezierCurveTo(.67,.93,.93,.65,.88,.25)
 s.bezierCurveTo(.83,-.23,.36,-.66,0,-.91)
 add(g,extrudedShape(s,.075,M.scale,.025,20),M.scale,[0,0,0])
 for(let i=0;i<6;i++){
  const y=-.66+i*.23,w=.27+i*.095
  const pts=[]
  for(let j=0;j<=16;j++){const a=Math.PI*(.12+.76*j/16);pts.push([Math.cos(a)*w,y+Math.sin(a)*w*.55,.065])}
  tubePath(g,pts,.012,i%2?M.scaleLight:M.scaleRidge,22,4)
 }
 // 只用同心生长纹，避免放射肋造成扇贝壳误认。
 ellipsoid(g,.085,M.scaleLight,0,-.84,.08,[1.25,.55,.35],12)
 return g
}

function makeNest(){
 const g=new THREE.Group()
 // 一段树枝承托整个巢，不添加悬空鸟蛋。
 rod(g,[-1.16,-.72,0],[1.10,-.63,.04],.095,M.nestDark,10)
 rod(g,[.52,-.67,.02],[.87,-.39,.06],.045,M.nestDark,8)
 const profile=[[0,-.50],[.30,-.50],[.56,-.38],[.76,-.12],[.86,.20],[.83,.29],[.72,.30],[.63,.17],[.50,-.10],[.29,-.30],[0,-.35]].map(([x,y])=>new THREE.Vector2(x,y))
 add(g,new THREE.LatheGeometry(profile,32),M.nest)
 for(let j=0;j<7;j++){
  const y=-.39+j*.105,r=.36+j*.067
  const pts=[]
  for(let k=0;k<=32;k++){const a=k/32*Math.PI*2;pts.push([Math.cos(a)*(r+(k%2)*.018),y+Math.sin(a*3+j)*.018,Math.sin(a)*(r*.72)])}
  tubePath(g,pts,.026,j%2?M.nestLight:M.nest,32,5)
 }
 for(let i=0;i<12;i++){
  const a=i*2.399,r=.63
  tubePath(g,[[Math.cos(a)*r*.72,-.32,Math.sin(a)*r*.52],[Math.cos(a+.18)*r,.03,Math.sin(a+.18)*r*.70],[Math.cos(a+.34)*r*.92,.31,Math.sin(a+.34)*r*.65]],.018,M.nestLight,12,4)
 }
 const eggs=[[-.25,.25,.10,-.10],[.10,.29,.17,.08],[.34,.21,-.06,.14]]
 for(const [x,y,z,rz] of eggs){const e=ellipsoid(g,.19,M.egg,x,y,z,[.78,1.18,.78],16);e.rotation.z=rz}
 for(const [x,y,z] of [[.88,-.35,.12],[.98,-.28,.08]]){
  ellipsoid(g,.16,M.leaf,x,y,z,[1.5,.45,.7],12).rotation.z=.35
 }
 return g
}

function makeFossilRubbing(){
 const g=new THREE.Group()
 const s=new THREE.Shape();s.moveTo(-.78,-1.02);s.lineTo(.73,-.98);s.lineTo(.82,.91);s.lineTo(.68,1.04);s.lineTo(-.72,1.00);s.lineTo(-.84,.84);s.closePath()
 add(g,extrudedShape(s,.065,M.rubbingEdge,.018,4),M.rubbing,[0,0,0])
 // 螺旋与放射状印痕模拟拓片的留白，不添加文字或真实物种名。
 const pts=[]
 for(let i=0;i<=72;i++){
  const t=i/72,a=.35+t*Math.PI*4.5,r=.07+t*.61
  pts.push([Math.cos(a)*r,Math.sin(a)*r*.84-.02,.065])
 }
 tubePath(g,pts,.032,M.chalk,56,5)
 for(let i=0;i<15;i++){
  const a=i/15*Math.PI*2,r1=.30,r2=.67+(i%3)*.055
  tubePath(g,[[Math.cos(a)*r1,Math.sin(a)*r1*.84-.02,.067],[Math.cos(a+.06)*(r1+r2)*.5,Math.sin(a+.06)*(r1+r2)*.42-.02,.068],[Math.cos(a+.10)*r2,Math.sin(a+.10)*r2*.84-.02,.066]],.018,M.chalk,10,4)
 }
 return g
}

function makeSlide(){
 const g=new THREE.Group()
 box(g,2.02,.82,.075,M.glass,0,0,0,.045)
 for(const x of [-.79,.79])box(g,.38,.70,.085,M.frost,x,0,.012,.025)
 box(g,.88,.64,.035,M.glass,0,0,.060,.025)
 box(g,.76,.53,.018,M.stain,0,0,.083,.018)
 // 植物组织的简化细胞格，不是显微镜级精确切片。
 for(let row=0;row<3;row++)for(let col=0;col<4;col++){
  const x=(col-1.5)*.17,y=(row-1)*.145
  const cell=add(g,new THREE.TorusGeometry(.058,.012,5,10),row%2?M.stainDark:M.plantLight,[x,y,.102])
  cell.scale.x=1.22
  ellipsoid(g,.018,M.nucleus,x+.015,y,.116,[1,1,.35],8)
 }
 return g
}

function makeEcoSphere(){
 const g=new THREE.Group()
 cyl(g,.56,.62,.16,M.base,0,-1.02,0,32)
 const profile=[[.30,.82],[.34,.68],[.48,.56],[.62,.30],[.68,-.04],[.63,-.40],[.48,-.68],[.28,-.80]].map(([x,y])=>new THREE.Vector2(x,y))
 add(g,new THREE.LatheGeometry(profile,40),M.glass)
 cyl(g,.35,.35,.16,M.brass,0,.88,0,32)
 torus(g,.35,.035,M.brass,0,.79,0,[Math.PI/2,0,0],8,32)
 cyl(g,.55,.50,.15,M.soil,0,-.73,0,32)
 for(let i=0;i<9;i++){const a=i*2.399,r=.36;ellipsoid(g,.09,i%2?M.stone:M.soil,Math.cos(a)*r,-.61,Math.sin(a)*r*.7,[1,.55,.8],10)}
 const water=cyl(g,.59,.55,.53,M.water,0,-.34,0,36);water.renderOrder=1
 for(let i=0;i<4;i++){
  const x=-.34+i*.20,z=-.12+(i%2)*.18,h=.45+(i%3)*.13
  rod(g,[x,-.61,z],[x+.04,-.28,z],.018,M.stem,7)
  for(let j=0;j<3;j++)ellipsoid(g,.105,M.plantLight,x+(j%2?.10:-.08),-.45+j*.14,z+.02,[.55,1.35,.30],10).rotation.z=j%2?-.65:.65
 }
 // 一条小型消费者和一只螺；分解者留在土层中，不做肉眼可见的虚构微生物。
 ellipsoid(g,.16,M.fish,.19,-.16,.28,[1.45,.72,.55],16)
 const tail=new THREE.Shape();tail.moveTo(-.02,0);tail.lineTo(-.18,.12);tail.lineTo(-.18,-.12);tail.closePath()
 add(g,extrudedShape(tail,.025,M.fishLight,.006,3),M.fish,[.40,-.16,.28])
 ellipsoid(g,.026,M.eye,.10,-.12,.385,[1,1,.45],8)
 ellipsoid(g,.10,M.snail,-.28,-.53,.31,[1.2,.65,.8],12)
 add(g,new THREE.TorusGeometry(.075,.025,6,14),M.nestDark,[-.30,-.48,.38])
 return g
}

function skullShape(scale=1){
 const s=new THREE.Shape();s.moveTo(-.48,-.18)
 s.lineTo(-.55,.12);s.bezierCurveTo(-.52,.44,-.18,.56,.12,.46)
 s.lineTo(.35,.34);s.lineTo(.48,.12);s.lineTo(.43,-.10);s.lineTo(.20,-.18)
 s.lineTo(.12,-.32);s.lineTo(-.28,-.32);s.lineTo(-.34,-.20);s.closePath()
 const hole=new THREE.Path();hole.absellipse(-.20,.13,.105,.12,0,Math.PI*2,true);s.holes.push(hole)
 return s
}
function makeDinosaur(){
 const g=new THREE.Group()
 box(g,2.18,.16,.62,M.base,0,-1.10,0,.045)
 // 连续颈椎、背椎与长尾，避免头骨和身体之间出现悬空。
 const neck=[[-.39,.55,.02],[-.25,.55,.02],[-.10,.50,.02],[.06,.41,.02],[.22,.31,.02],[.38,.23,.02]]
 tubePath(g,neck,.047,M.boneShade,22,6)
 for(const [x,y,z] of neck)ellipsoid(g,.070,M.bone,x,y,z,[1.05,.90,.90],10)
 const spine=[]
 for(let i=0;i<13;i++){
  const t=i/12,x=.34+t*1.25,y=.20-Math.sin(t*Math.PI)*.08-t*.10
  spine.push([x,y,0]);ellipsoid(g,.075,M.bone,x,y,.02,[1.15,.85,.9],10)
 }
 tubePath(g,spine,.035,M.boneShade,30,5)
 // 头骨、下颌与牙齿，朝向 -X；不指定具体恐龙物种。
 add(g,extrudedShape(skullShape(),.24,M.bone,.025,12),M.bone,[-.72,.48,.02])
 ellipsoid(g,.085,M.bone,-.36,.53,.02,[1,1,1],10)
 rod(g,[-1.12,.25,.02],[-.43,.25,.02],.045,M.bone,8)
 for(let i=0;i<5;i++){
  const x=-1.06+i*.13
  add(g,new THREE.ConeGeometry(.025,.09,6),M.bone,[x,.20,.15],[Math.PI,0,0])
 }
 // 胸廓与肩带。
 for(let i=0;i<5;i++){
  const x=.36+i*.13
  tubePath(g,[[x,.17,.02],[x+.02,-.16,.08],[x+.10,-.39,.10],[x+.22,-.43,.04]],.027,M.bone,16,5)
 }
 rod(g,[.30,.18,0],[.22,-.30,.04],.055,M.bone,8)
 rod(g,[.93,.12,0],[1.02,-.28,.03],.060,M.bone,8)
 // 骨盆与两条弯曲后肢；脚掌落在底座上，不使用斜穿身体的直杆。
 ellipsoid(g,.20,M.bone,.78,.06,0,[1.3,.65,.8],12)
 for(const [hip,knee,ankle,z] of [[.72,-.08,.38,.14],[.94,.24,.65,-.10]]){
  rod(g,[hip,.08,z*.2],[knee,-.43,z],.075,M.bone,8)
  ellipsoid(g,.075,M.bone,knee,-.43,z,[1,1,1],8)
  rod(g,[knee,-.43,z],[ankle,-.94,z+.04],.055,M.bone,8)
  ellipsoid(g,.055,M.bone,ankle,-.94,z+.04,[1,1,1],8)
  rod(g,[ankle,-.98,z+.06],[ankle-.25,-1.01,z+.14],.040,M.bone,8)
  for(let k=-1;k<=1;k++)rod(g,[ankle-.10,-1.00,z+.10],[ankle-.30+k*.07,-1.015,z+.20+k*.04],.018,M.bone,6)
 }
 rod(g,[.34,.04,.04],[.16,-.35,.12],.040,M.bone,7)
 rod(g,[.16,-.35,.12],[.02,-.48,.16],.030,M.bone,7)
 // 博物馆金属支撑杆与底座连接。
 rod(g,[-.10,-1.02,-.16],[.40,-.10,-.10],.025,M.brass,8)
 rod(g,[.72,-1.02,-.16],[.86,.02,-.10],.025,M.brass,8)
 return g
}

function makeHumanSkeleton(){
 const g=new THREE.Group()
 // 大脚骨与低矮一体化接地座，不添加器官或医学标注。
 ellipsoid(g,.30,M.base,0,-1.17,0,[1.65,.20,.95],16)
 ellipsoid(g,.34,M.bone,0,.83,.03,[.86,1.03,.78],20)
 ellipsoid(g,.25,M.bone,0,.55,.01,[.72,.48,.62],16)
 for(const x of [-.115,.115])ellipsoid(g,.075,M.eye,x,.88,.285,[1.15,1.25,.35],12)
 shapeMesh(g,[[0,.73],[-.045,.64],[.045,.64]],.025,M.eye,0,0,.292,0,2)
 tubePath(g,[[- .13,.59,.28],[0,.565,.30],[.13,.59,.28]],.014,M.boneShade,10,4)
 for(let i=0;i<6;i++)ellipsoid(g,.055,M.bone,0,.43-i*.115,.02,[.85,1.1,.8],10)
 // 胸廓：五对肋骨与胸骨。
 for(let i=0;i<5;i++){
  const y=.34-i*.115,w=.34-i*.025
  for(const side of [-1,1])tubePath(g,[[0,y,.02],[side*w*.55,y+.035,.09],[side*w,y-.07,.08],[side*w*.72,y-.18,.06],[side*.10,y-.17,.09]],.022,M.bone,18,5)
 }
 rod(g,[0,.34,.11],[0,-.20,.11],.032,M.boneShade,8)
 // 骨盆。
 for(const side of [-1,1]){
  const p=add(g,new THREE.TorusGeometry(.18,.052,6,16,Math.PI*1.35),M.bone,[side*.15,-.34,.04],[0,0,side*.25])
  p.scale.set(.85,1.05,.75)
 }
 rod(g,[0,-.24,.03],[0,-.48,.03],.045,M.bone,8)
 // 手臂：肩、上臂、肘、前臂和简化手掌。
 for(const side of [-1,1]){
  ellipsoid(g,.075,M.bone,side*.37,.34,0,[1,1,1],10)
  rod(g,[side*.38,.31,0],[side*.51,-.05,.03],.038,M.bone,8)
  ellipsoid(g,.052,M.bone,side*.51,-.06,.03,[1,1,1],8)
  rod(g,[side*.51,-.09,.03],[side*.57,-.43,.06],.030,M.bone,8)
  rod(g,[side*.55,-.10,.02],[side*.61,-.42,.02],.018,M.bone,6)
  ellipsoid(g,.080,M.bone,side*.58,-.51,.07,[.72,1.15,.42],10)
  for(let k=0;k<3;k++)rod(g,[side*(.54+k*.035),-.56,.08],[side*(.52+k*.045),-.69,.09],.012,M.bone,5)
  // 腿：股骨、膝、胫腓骨和脚。
  rod(g,[side*.16,-.43,.02],[side*.20,-.79,.04],.052,M.bone,8)
  ellipsoid(g,.060,M.bone,side*.20,-.80,.05,[1,.8,1],8)
  rod(g,[side*.20,-.83,.04],[side*.22,-1.08,.05],.038,M.bone,8)
  rod(g,[side*.25,-.83,.01],[side*.27,-1.07,.02],.020,M.bone,6)
  ellipsoid(g,.115,M.bone,side*.22,-1.11,.15,[.85,.42,1.65],12)
 }
 rod(g,[-.36,-1.10,-.12],[-.20,.28,-.12],.018,M.brass,7)
 rod(g,[.36,-1.10,-.12],[.20,.28,-.12],.018,M.brass,7)
 return g
}

function makeAnimalCell(){
 const g=new THREE.Group()
 ellipsoid(g,.58,M.cellAnimalLight,0,0,0,[1,1.10,.34],24)
 ellipsoid(g,.53,M.cellAnimal,0,0,.055,[.96,1.05,.25],22)
 ellipsoid(g,.18,M.nucleus,.08,.10,.25,[1,1.05,.60],18)
 ellipsoid(g,.065,M.nucleolus,.10,.12,.35,[1,1,.45],12)
 for(const [x,y,rz] of [[-.28,.25,.5],[-.27,-.27,-.4],[.29,-.24,.7]]){
  const m=ellipsoid(g,.105,M.organelle,x,y,.24,[1.65,.72,.55],12);m.rotation.z=rz
  tubePath(g,[[x-.07,y,.31],[x,y+.025,.32],[x+.07,y,.31]],.010,M.organelleLight,8,4)
 }
 for(let i=0;i<3;i++){
  const y=.26-i*.09
  tubePath(g,[[-.06+xOff(y),y,.27],[.08,y+.035,.29],[.20,y,.27]],.018,M.ER,10,4)
 }
 for(let i=0;i<3;i++)ellipsoid(g,.045,M.golgi,.27,.30-i*.075,.25,[1.5,.45,.45],10)
 for(const [x,y] of [[-.34,.02],[.32,.02],[-.12,.39],[.12,-.40]])ellipsoid(g,.035,M.vacuole,x,y,.25,[1,1,.45],10)
 return g
}
function xOff(y){return y*.12}
function makePlantCell(){
 const g=new THREE.Group()
 box(g,1.12,1.30,.34,M.cellPlant,0,0,0,.14)
 box(g,.98,1.16,.20,M.cellPlantLight,0,0,.09,.10)
 ellipsoid(g,.28,M.vacuole,-.10,-.05,.22,[1.15,1.40,.28],16)
 ellipsoid(g,.14,M.nucleus,.28,.24,.28,[1,1,.55],16)
 ellipsoid(g,.050,M.nucleolus,.30,.25,.36,[1,1,.4],10)
 for(const [x,y,rz] of [[-.33,.39,-.5],[.34,-.32,.5],[-.34,-.39,.3],[.35,.43,-.4]]){
  ellipsoid(g,.105,M.chloroplast,x,y,.25,[1.55,.72,.50],12).rotation.z=rz
  rod(g,[x-.06,y,.32],[x+.06,y,.32],.010,M.plantLight,5)
 }
 for(let i=0;i<3;i++)ellipsoid(g,.075,M.organelle,.27,-.05-i*.10,.27,[1.4,.65,.5],10)
 return g
}
function makeCells(){
 const g=new THREE.Group()
 box(g,2.22,.13,.62,M.labelGold,0,-1.08,0,.045)
 makeAnimalCell().children.forEach(c=>g.add(c.clone()))
 // 左细胞整体平移；克隆保留源局部变换。
 const left=g.children.filter(c=>c!==g.children[0])
 left.forEach(c=>{c.position.x-=.61;c.position.y=.10})
 const plant=makePlantCell();plant.position.set(.61,.08,0);g.add(plant)
 rod(g,[-.62,-1.02,-.12],[-.62,-.67,-.04],.025,M.brass,8)
 rod(g,[.62,-1.02,-.12],[.62,-.67,-.04],.025,M.brass,8)
 labelPlane(g,'动物细胞',.78,.24,-.61,-.91,.33,'#f2d8c9')
 labelPlane(g,'植物细胞',.78,.24,.61,-.91,.33,'#e1e8c8')
 return g
}

export const B08_NAMES={
 'bio-011':'珊瑚枝','bio-012':'蛙类标本','bio-013':'鱼鳞片','bio-014':'鸟巢模型','bio-015':'化石拓片',
 'bio-016':'显微切片','bio-017':'生态瓶','bio-018':'恐龙化石模型','bio-019':'人体骨骼模型','bio-020':'细胞模型'
}
export function createB08(id){
 const makers={
  'bio-011':makeCoral,'bio-012':makeFrogSpecimen,'bio-013':makeFishScale,'bio-014':makeNest,'bio-015':makeFossilRubbing,
  'bio-016':makeSlide,'bio-017':makeEcoSphere,'bio-018':makeDinosaur,'bio-019':makeHumanSkeleton,'bio-020':makeCells
 }
 if(!makers[id])throw new Error('Not B08 '+id)
 return makers[id]()
}
