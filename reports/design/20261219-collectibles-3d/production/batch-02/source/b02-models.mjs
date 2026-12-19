/*
 * B02 · 剩余历史藏品
 * 与 B01 共用 Three.js r160、彩塑材质和相机生产器；本文件只定义新造型。
 * 不使用外部模型或图片；文字/纹样为教学示意，不冒充真实文书、经文或官方徽章。
 */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const B02_IDS=['his-007','his-008','his-010','his-012','his-013','his-015','his-016','his-017','his-019','his-020']
export const B02_NAMES={
  'his-007':'丝绸卷','his-008':'青花瓷片','his-010':'老式电话机','his-012':'将军俑','his-013':'活字块',
  'his-015':'蒸汽机模型','his-016':'五四传单','his-017':'开国大典纪念章','his-019':'敦煌经卷','his-020':'东方红一号模型'
}

function mat(color,roughness=.82,metalness=0,extra={}) {return new THREE.MeshStandardMaterial({color,roughness,metalness,...extra})}
const M={
  silk:mat(0xe3c995,.96),silkLight:mat(0xf0ddb4,.96),silkRed:mat(0xa94d36,.9),
  porcelain:mat(0xf1eee3,.58),porcelainEdge:mat(0xcfc5b2,.78),cobalt:mat(0x315b91,.68),
  phone:mat(0x3e4242,.72,.08),phoneEdge:mat(0x626765,.62,.12),phoneDark:mat(0x252929,.8),
  brass:mat(0xb18437,.42,.5),brassLight:mat(0xd3a851,.38,.52),iron:mat(0x555b59,.55,.42),ironDark:mat(0x343a39,.66,.35),
  terracotta:mat(0xa96848,.92),terracottaLight:mat(0xc1845c,.9),terracottaDark:mat(0x754632,.95),
  armor:mat(0x765431,.82,.08),goldArmor:mat(0xc39745,.46,.38),cape:mat(0x873d32,.94),capeDark:mat(0x602d29,.96),
  clay:mat(0xa87843,.9),clayLight:mat(0xc39860,.88),ink:mat(0x3f352b,.95),
  paper:mat(0xeadbb8,.96),paperLight:mat(0xf3e8cc,.96),paperDark:mat(0xb49766,.96),
  red:mat(0xab3d30,.82),gold:mat(0xd4a33e,.4,.5),goldLight:mat(0xefc765,.36,.52),
  satellite:mat(0xc9cecb,.42,.55),satelliteLight:mat(0xe4e6df,.38,.48),satelliteDark:mat(0x7d8582,.52,.45),
  antenna:mat(0x9ba4a2,.4,.55),
  woodDark:mat(0x6d4726,.9),clayDark:mat(0x80552f,.92),ironLight:mat(0x858c88,.5,.42)
}
function add(g,geometry,material,p=[0,0,0],r=[0,0,0],s=[1,1,1]) {
 const n=new THREE.Mesh(geometry,material);n.position.set(...p);n.rotation.set(...r);n.scale.set(...s);n.castShadow=true;n.receiveShadow=true;g.add(n);return n
}
function box(g,w,h,d,m,x=0,y=0,z=0,r=0) {return add(g,r?new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/3,h/3,d/3)):new THREE.BoxGeometry(w,h,d),m,[x,y,z])}
function sph(g,r,m,x,y,z,s=[1,1,1],seg=24) {return add(g,new THREE.SphereGeometry(r,seg,Math.max(12,seg/2)),m,[x,y,z],[0,0,0],s)}
function cyl(g,rt,rb,h,m,x=0,y=0,z=0,seg=24,r=[0,0,0],open=false) {return add(g,new THREE.CylinderGeometry(rt,rb,h,seg,1,open),m,[x,y,z],r)}
function torus(g,r,t,m,x=0,y=0,z=0,rot=[0,0,0],rad=10,tub=40,arc=Math.PI*2) {return add(g,new THREE.TorusGeometry(r,t,rad,tub,arc),m,[x,y,z],rot)}
function tube(g,pts,r,m,seg=28,rad=7) {return add(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),seg,r,rad,false),m)}
function shapeMesh(g,shape,depth,mats,bevel=.025,curve=12) {
 const geo=new THREE.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:bevel>0,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel,curveSegments:curve});geo.translate(0,0,-depth/2);return add(g,geo,mats)
}
function texture(draw,size=512) {
 const c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');draw(ctx,size)
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.needsUpdate=true;return t
}
let seed=19
function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}

function makeSilk() {
 const g=new THREE.Group()
 cyl(g,.37,.37,1.78,M.silk,0,.03,0,40,[0,0,Math.PI/2])
 cyl(g,.385,.385,.09,M.silkRed,-.52,.03,0,36,[0,0,Math.PI/2])
 cyl(g,.385,.385,.09,M.silkRed,.52,.03,0,36,[0,0,Math.PI/2])
 // 右端螺旋和木轴芯，清楚表达“卷”而不是普通布包。
 cyl(g,.10,.10,.08,M.woodDark,.93,.03,0,24,[0,0,Math.PI/2])
 const pts=[]
 for(let i=0;i<70;i++) {const t=i/69,a=t*Math.PI*5.2,r=.07+t*.27;pts.push([.925,.03+Math.cos(a)*r,Math.sin(a)*r])}
 tube(g,pts,.018,M.silkRed,64,6)
 // 下方展开的一段织物和柔软折边。
 const geo=new THREE.PlaneGeometry(1.62,.72,16,8),p=geo.attributes.position
 for(let i=0;i<p.count;i++) {const x=p.getX(i),y=p.getY(i);p.setZ(i,.035*Math.sin(x*7)+.018*Math.cos(y*12))}
 geo.computeVertexNormals()
 add(g,geo,M.silkLight,[0,-.35,.10],[-.18,0,0])
 box(g,1.68,.10,.56,M.silk,0,-.35,-.10,.04)
 return g
}

function makePorcelain() {
 const g=new THREE.Group()
 const s=new THREE.Shape()
 s.moveTo(-.65,-.92);s.lineTo(.20,-1.03);s.bezierCurveTo(.52,-.96,.55,-.66,.72,-.42);s.lineTo(.91,.20);s.bezierCurveTo(.82,.56,.52,.72,.35,.98);s.lineTo(-.28,.87);s.bezierCurveTo(-.52,.75,-.58,.46,-.79,.25);s.lineTo(-.91,-.35);s.bezierCurveTo(-.86,-.65,-.72,-.72,-.65,-.92)
 const tex=texture((ctx,S)=>{
  ctx.fillStyle='#f1eee3';ctx.fillRect(0,0,S,S)
  ctx.strokeStyle='#315b91';ctx.lineCap='round';ctx.lineJoin='round'
  ctx.lineWidth=18;ctx.beginPath();ctx.moveTo(132,408);ctx.bezierCurveTo(210,320,255,230,350,116);ctx.stroke()
  ctx.lineWidth=11
  for(const [x,y,rot] of [[205,322,-.7],[267,246,.6],[321,174,-.5],[166,365,.7]]) {
   ctx.save();ctx.translate(x,y);ctx.rotate(rot);ctx.beginPath();ctx.ellipse(0,0,45,18,0,0,Math.PI*2);ctx.stroke();ctx.restore()
  }
  for(const [x,y,r] of [[340,260,34],[390,310,24],[285,170,24]]) {
   ctx.beginPath();for(let i=0;i<6;i++){const a=i*Math.PI/3;ctx.ellipse(x+Math.cos(a)*r*.65,y+Math.sin(a)*r*.65,r*.42,r*.24,a,0,Math.PI*2)}ctx.stroke()
   ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fillStyle='#315b91';ctx.fill()
  }
  ctx.globalAlpha=.25;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(110,140);ctx.lineTo(160,180);ctx.lineTo(145,235);ctx.stroke()
 })
 const face=mat(0xffffff,.58,0,{map:tex}),edge=M.porcelainEdge
 shapeMesh(g,s,.16,[face,edge],.035,18)
 return g
}

function makeTelephone() {
 const g=new THREE.Group()
 box(g,1.82,.56,1.06,M.phone,0,-.83,0,.12)
 box(g,1.62,.16,.91,M.phoneEdge,0,-.54,-.03,.06)
 // 前置拨号盘：真实孔洞用深色凹点和金属环表达。
 const dial=cyl(g,.43,.43,.09,M.phoneDark,0,-.79,.56,48,[Math.PI/2,0,0])
 torus(g,.34,.035,M.brass,0,-.79,.615,[0,0,0],10,48)
 cyl(g,.12,.12,.10,M.brass,0,-.79,.63,28,[Math.PI/2,0,0])
 for(let i=0;i<10;i++) {const a=i/10*Math.PI*2;cyl(g,.047,.047,.025,M.phoneEdge,Math.sin(a)*.265,-.79+Math.cos(a)*.265,.63,14,[Math.PI/2,0,0])}
 // 托架和听筒。
 for(const x of [-.57,.57]) {box(g,.18,.46,.22,M.phoneDark,x,-.20,-.06,.06);box(g,.30,.12,.30,M.phoneEdge,x,.02,.02,.05)}
 cyl(g,.13,.13,1.22,M.phone,0,.35,.04,24,[0,0,Math.PI/2])
 for(const x of [-.72,.72]) {cyl(g,.24,.20,.30,M.phoneDark,x,.35,.04,28,[0,0,Math.PI/2]);cyl(g,.25,.25,.07,M.phoneEdge,x+Math.sign(x)*.17,.35,.04,28,[0,0,Math.PI/2])}
 // 左侧卷线，不做大量高分辨率螺旋。
 const pts=[]
 for(let i=0;i<54;i++) {const t=i/53;pts.push([-.88-t*.30,-.62+t*.70+.055*Math.sin(t*Math.PI*12),.30+.04*Math.cos(t*Math.PI*12)])}
 tube(g,pts,.022,M.phoneDark,48,6)
 return g
}

function makeGeneral() {
 const g=new THREE.Group()
 // 披风在身体后方，完整站姿与 B01 残俑明确区分。
 const capeShape=new THREE.Shape();capeShape.moveTo(-.48,.60);capeShape.lineTo(.48,.60);capeShape.bezierCurveTo(.68,.10,.64,-.58,.78,-1.10);capeShape.lineTo(.36,-1.18);capeShape.lineTo(0,-1.08);capeShape.lineTo(-.36,-1.18);capeShape.lineTo(-.78,-1.10);capeShape.bezierCurveTo(-.64,-.58,-.68,.10,-.48,.60)
 shapeMesh(g,capeShape,.07,M.cape,.025,14).position.z=-.34
 for(const x of [-.22,.22]) {cyl(g,.19,.22,.70,M.terracottaDark,x,-1.00,0,18);box(g,.34,.18,.48,M.terracottaDark,x,-1.31,.12,.05)}
 cyl(g,.43,.54,.90,M.terracotta,0,-.47,0,24)
 box(g,.86,.20,.50,M.goldArmor,0,-.02,0,.035)
 box(g,.82,.66,.45,M.armor,0,.25,.02,.06)
 for(let row=0;row<4;row++) for(let col=0;col<5;col++) {
  const x=(col-2)*.15,y=.47-row*.145
  box(g,.125,.112,.055,row===0?M.goldArmor:(row+col)%2?M.armor:M.terracottaDark,x,y,.265,0)
 }
 for(let col=0;col<6;col++) box(g,.115,.20,.055,M.goldArmor,(col-2.5)*.135,-.26,.25,0)
 box(g,.94,.12,.53,M.goldArmor,0,-.13,0,.02)
 // 完整双臂、护手与手。
 for(const side of [-1,1]) {
  sph(g,.23,M.goldArmor,side*.53,.43,0,[1.2,.78,1],20)
  cyl(g,.14,.17,.58,M.terracotta,side*.61,.06,.02,18,[0,0,side*.10])
  cyl(g,.16,.17,.25,M.armor,side*.64,-.30,.06,18,[.12,0,side*.05])
  sph(g,.12,M.terracottaLight,side*.65,-.51,.13,[.85,1.05,.8],18)
 }
 cyl(g,.17,.19,.20,M.terracotta,0,.75,0,20)
 sph(g,.32,M.terracottaLight,0,1.02,.03,[.88,1.10,.88],26)
 // 将军盔：金色盔沿、顶饰和红色盔缨。
 sph(g,.34,M.armor,0,1.20,-.01,[1.03,.62,1.02],24)
 torus(g,.31,.045,M.goldArmor,0,1.10,.02,[Math.PI/2,0,0],8,40)
 cyl(g,.07,.10,.18,M.goldArmor,0,1.43,-.01,16)
 sph(g,.095,M.red,0,1.57,-.02,[.8,1.45,.8],16)
 for(let i=0;i<3;i++) tube(g,[[0,1.55,-.02],[(-.10+i*.10),1.72,-.08],[(-.18+i*.18),1.60,-.18]],.035,M.red,16,6)
 sphereFace(g)
 return g
}
function sphereFace(g) {
 sph(g,.052,M.terracottaDark,0,1.01,.305,[.7,1.25,.7],12)
 box(g,.20,.025,.025,M.terracottaDark,0,.86,.30,0)
 for(const side of [-1,1]) box(g,.09,.02,.02,M.terracottaDark,side*.11,.1+ .96,.285,0)
}

function makeTypeBlock() {
 const g=new THREE.Group()
 box(g,1.52,1.52,.54,M.clay,0,0,0,.10)
 box(g,1.30,1.30,.07,M.clayLight,0,0,.29,.055)
 box(g,1.44,.08,.10,M.clayDark,0,.68,.30,.015)
 box(g,1.44,.08,.10,M.terracottaDark,0,-.68,.30,.015)
 const tex=texture((ctx,S)=>{
  ctx.clearRect(0,0,S,S);ctx.fillStyle='#5d4328';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='700 330px "Noto Serif CJK SC","Songti SC",serif'
  // 镜像字形，提示泥活字的反刻字面；不作为文字学字样。
  ctx.save();ctx.translate(256,0);ctx.scale(-1,1);ctx.fillText('字',0,280);ctx.restore()
  ctx.globalAlpha=.22;ctx.fillStyle='#f0d39b';ctx.fillText('字',246,270)
 })
 const face=mat(0xffffff,.9,0,{map:tex,transparent:true,alphaTest:.04,depthWrite:false})
 add(g,new THREE.PlaneGeometry(1.12,1.12),face,[0,0,.337])
 // 侧面的两个定位刻槽。
 for(const y of [-.38,.38]) box(g,.20,.055,.035,M.ink,.77,y,0,.008)
 return g
}

function makeSteam() {
 const g=new THREE.Group()
 box(g,2.12,.22,1.02,M.ironDark,0,-1.10,0,.055)
 box(g,1.92,.10,.88,M.brass,0,-.94,0,.025)
 // 锅炉横轴、烟箱、烟囱和汽包。
 cyl(g,.43,.43,1.28,M.iron,-.20,-.43,0,36,[0,0,Math.PI/2])
 cyl(g,.46,.46,.16,M.ironDark,-.91,-.43,0,36,[0,0,Math.PI/2])
 for(const x of [-.66,.25]) torus(g,.435,.035,M.brass,x,-.43,0,[0,Math.PI/2,0],8,40)
 cyl(g,.15,.19,.54,M.ironDark,-.62,.20,-.03,20)
 cyl(g,.23,.23,.10,M.iron,-.62,.50,-.03,20)
 cyl(g,.20,.24,.30,M.brass,.04,.05,0,24)
 sph(g,.22,M.brassLight,.04,.23,0,[1,.55,1],20)
 // 飞轮在正面，六根辐条与偏心连杆。
 const wx=.67,wy=-.34,wz=.51
 torus(g,.55,.065,M.ironDark,wx,wy,wz,[0,0,0],10,56)
 torus(g,.43,.026,M.brass,wx,wy,wz+.012,[0,0,0],8,48)
 cyl(g,.11,.11,.16,M.brassLight,wx,wy,wz+.04,24,[Math.PI/2,0,0])
 for(let i=0;i<6;i++) {const a=i/6*Math.PI*2;cyl(g,.026,.026,.48,M.iron,wx+Math.cos(a)*.23,wy+Math.sin(a)*.23,wz,10,[0,0,a-Math.PI/2])}
 cyl(g,.15,.15,.56,M.brass,-.35,-.82,.36,24,[0,0,Math.PI/2])
 cyl(g,.17,.17,.10,M.ironDark,-.66,-.82,.36,24,[0,0,Math.PI/2])
 tube(g,[[-.06,-.82,.48],[.27,-.73,.55],[wx+.31,wy+.25,.57]],.045,M.ironLight,24,8)
 sph(g,.075,M.brassLight,wx+.31,wy+.25,.58,[1,1,.5],16)
 // 前部压力管与小阀门。
 tube(g,[[-.18,-.02,.36],[-.18,.30,.40],[.28,.30,.40]],.035,M.brass,20,7)
 torus(g,.13,.025,M.red,.30,.30,.43,[0,0,0],8,28)
 return g
}

function curvedPaper(width,height,tex) {
 const geo=new THREE.PlaneGeometry(width,height,10,14),p=geo.attributes.position
 for(let i=0;i<p.count;i++) {const x=p.getX(i),y=p.getY(i);p.setZ(i,.035*Math.sin((x/width+.5)*Math.PI*1.4)+.018*Math.sin((y/height+.5)*Math.PI*2))}
 geo.computeVertexNormals()
 return add(gSafe(),geo,mat(0xffffff,.96,0,{map:tex,side:THREE.DoubleSide}))
}
let gSafe=()=>new THREE.Group()

function makeFlyer() {
 const g=new THREE.Group();gSafe=()=>g
 const tex=texture((ctx,S)=>{
  ctx.fillStyle='#f1e5c8';ctx.fillRect(0,0,S,S)
  for(let i=0;i<1200;i++){ctx.fillStyle=`rgba(94,72,40,${rnd()*.05})`;ctx.fillRect(rnd()*S,rnd()*S,2,2)}
  ctx.fillStyle='#3e3930';ctx.textAlign='center';ctx.font='700 92px "Noto Serif CJK SC",serif';ctx.fillText('五 四',256,126)
  ctx.font='500 34px "Noto Serif CJK SC",serif';ctx.fillText('1919 · 学生印刷品',256,180)
  ctx.strokeStyle='rgba(54,50,42,.65)';ctx.lineWidth=9;ctx.lineCap='round'
  for(let y=238;y<=390;y+=38) {ctx.beginPath();ctx.moveTo(92,y);ctx.lineTo(420-(y%3)*35,y);ctx.stroke()}
  ctx.lineWidth=6
  for(let y=428;y<=466;y+=38) {ctx.beginPath();ctx.moveTo(92,y);ctx.lineTo(350,y);ctx.stroke()}
  ctx.fillStyle='#a94434';ctx.globalAlpha=.82;ctx.beginPath();ctx.arc(380,420,54,0,Math.PI*2);ctx.fill()
  ctx.globalAlpha=1;ctx.fillStyle='#f0d9b0';ctx.font='700 54px serif';ctx.fillText('★',380,439)
 })
 const back=curvedPaper(1.34,1.80,tex);back.position.set(.08,-.02,-.08);back.rotation.z=.07;back.material.color.set(0xd8c9a9)
 const front=curvedPaper(1.34,1.80,tex);front.position.set(-.04,.02,.04);front.rotation.z=-.045
 // 折起的右下角。
 const fold=new THREE.Shape();fold.moveTo(.67,-.90);fold.lineTo(.35,-.90);fold.lineTo(.67,-.58);fold.closePath()
 shapeMesh(g,fold,.018,M.paperDark,.004,4).position.set(-.04,.02,.10)
 return g
}

function starShape(outer=.42,inner=.19,points=5) {
 const s=new THREE.Shape()
 for(let i=0;i<points*2;i++) {const a=-Math.PI/2+i*Math.PI/points,r=i%2?inner:outer,x=Math.cos(a)*r,y=Math.sin(a)*r;i?s.lineTo(x,y):s.moveTo(x,y)}
 s.closePath();return s
}
function makeMedal() {
 const g=new THREE.Group()
 const ribbon=new THREE.Shape();ribbon.moveTo(-.43,1.15);ribbon.lineTo(.43,1.15);ribbon.lineTo(.34,.30);ribbon.lineTo(0,.48);ribbon.lineTo(-.34,.30);ribbon.closePath()
 shapeMesh(g,ribbon,.09,M.red,.018,6)
 box(g,.16,.78,.035,M.capeDark,0,.76,.075,.008)
 cyl(g,.10,.10,.12,M.gold,0,.34,.03,20,[Math.PI/2,0,0])
 const medal=cyl(g,.73,.73,.18,M.gold,0,-.39,0,64,[Math.PI/2,0,0])
 torus(g,.65,.055,M.goldLight,0,-.39,.11,[0,0,0],10,64)
 torus(g,.51,.022,M.brass,0,-.39,.125,[0,0,0],8,56)
 shapeMesh(g,starShape(.40,.18),.075,M.goldLight,.018,6).position.set(0,-.31,.17)
 const tex=texture((ctx,S)=>{
  ctx.clearRect(0,0,S,S);ctx.fillStyle='#76501d';ctx.textAlign='center';ctx.font='700 54px Georgia,serif';ctx.fillText('1949',256,420)
  ctx.font='42px serif';ctx.fillText('★  ★  ★',256,108)
 })
 const face=mat(0xffffff,.5,.35,{map:tex,transparent:true,alphaTest:.04,depthWrite:false})
 add(g,new THREE.PlaneGeometry(1.08,1.08),face,[0,-.39,.145])
 return g
}

function makeDunhuang() {
 const g=new THREE.Group()
 const tex=texture((ctx,S)=>{
  ctx.fillStyle='#e6d4aa';ctx.fillRect(0,0,S,S)
  for(let i=0;i<1800;i++){ctx.fillStyle=`rgba(91,63,31,${rnd()*.07})`;ctx.fillRect(rnd()*S,rnd()*S,2+rnd()*3,2)}
  ctx.strokeStyle='rgba(69,52,34,.67)';ctx.lineCap='round';ctx.lineWidth=7
  // 竖向、不可释读的笔墨节奏；不是经文转录。
  for(let col=0;col<6;col++) {
   const x=105+col*60
   for(let row=0;row<6;row++) {
    const y=80+row*61
    const variant=(row*3+col)%4
    ctx.beginPath();ctx.moveTo(x-12,y);ctx.lineTo(x+10,y+3);ctx.moveTo(x-4,y+7);ctx.lineTo(x-7,y+30)
    if(variant===0){ctx.moveTo(x-13,y+18);ctx.lineTo(x+13,y+17)}
    if(variant===1){ctx.moveTo(x-11,y+24);ctx.lineTo(x+9,y+12)}
    if(variant===2){ctx.moveTo(x-13,y+13);ctx.lineTo(x+12,y+23);ctx.moveTo(x+5,y+5);ctx.lineTo(x+8,y+29)}
    ctx.stroke()
   }
  }
  ctx.fillStyle='rgba(157,55,40,.72)';ctx.fillRect(390,390,48,48);ctx.fillStyle='rgba(230,212,170,.7)';ctx.font='28px serif';ctx.fillText('印',414,423)
 })
 const paperMat=mat(0xffffff,.96,0,{map:tex,side:THREE.DoubleSide})
 const geo=new THREE.PlaneGeometry(1.64,1.12,12,8),p=geo.attributes.position
 for(let i=0;i<p.count;i++){const x=p.getX(i);p.setZ(i,.035*Math.sin(x*8))}
 geo.computeVertexNormals();add(g,geo,paperMat,[0,0,.03])
 for(const x of [-.88,.88]) {
  cyl(g,.075,.075,1.34,M.woodDark,x,0,0,20)
  for(const y of [-.72,.72]) sph(g,.105,M.brass,x,y,0,[1,1,1],16)
 }
 // 右侧卷起的纸层，和丝绸卷的横向轴方向不同。
 cyl(g,.19,.19,1.10,M.paperDark,.72,0,-.03,28)
 cyl(g,.20,.20,.055,M.paper,.72,.56,0,28)
 cyl(g,.20,.20,.055,M.paper,.72,-.56,0,28)
 return g
}

function makeSatellite() {
 const g=new THREE.Group()
 // 多面球体：低分段平面着色，呼应72面卫星的教学印象，但不声称精确拓扑。
 const body=new THREE.IcosahedronGeometry(.67,1)
 add(g,body,M.satellite,[0,.08,0],[.12,.18,0])
 torus(g,.676,.025,M.satelliteDark,0,.08,0,[Math.PI/2,0,0],8,48)
 torus(g,.681,.018,M.gold,0,.08,0,[0,0,0],8,48,Math.PI*1.35)
 // 四根天线从球体伸出，端部小球保持小图可辨。
 const dirs=[[-.85,.65,.20],[.85,.65,.20],[-.72,-.50,.35],[.72,-.50,.35]]
 for(const d of dirs) {
  const v=new THREE.Vector3(...d).normalize(),start=v.clone().multiplyScalar(.57).add(new THREE.Vector3(0,.08,0)),end=v.clone().multiplyScalar(1.40).add(new THREE.Vector3(0,.08,0))
  tube(g,[start.toArray(),end.toArray()],.026,M.antenna,8,6)
  sph(g,.075,M.goldLight,end.x,end.y,end.z,[1,1,1],14)
 }
 // 底部短小的仪器接口，不添加独立展示底座。
 cyl(g,.20,.25,.16,M.satelliteDark,0,-.61,0,20)
 for(let i=0;i<6;i++){const a=i/6*Math.PI*2;sph(g,.035,M.gold,Math.cos(a)*.36,.08+Math.sin(a)*.36,.57,[1,1,.55],10)}
 return g
}

export function createB02(id) {
 const makers={
  'his-007':makeSilk,'his-008':makePorcelain,'his-010':makeTelephone,'his-012':makeGeneral,'his-013':makeTypeBlock,
  'his-015':makeSteam,'his-016':makeFlyer,'his-017':makeMedal,'his-019':makeDunhuang,'his-020':makeSatellite
 }
 if(!makers[id]) throw new Error('Not a B02 id: '+id)
 seed=19+Number(id.slice(-3))
 return makers[id]()
}
