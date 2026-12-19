/* B06 · 道德与法治011–020。标题性文字与通用符号；不含条文、签名或真实人物事迹。 */
import * as THREE from 'three'
import { add, box, sphere, torus, tube, extrudedShape, canvasTexture } from './model-factory.mjs'

function mat(color,roughness=.82,metalness=0,extra={}){return new THREE.MeshStandardMaterial({color,roughness,metalness,...extra})}
const M={
 red:mat(0xa94438,.74,.04),redDark:mat(0x743029,.84,.03),redLight:mat(0xc6604b,.74,.03),
 gold:mat(0xc79a43,.42,.45),goldLight:mat(0xe3c06b,.38,.46),goldDark:mat(0x88672f,.54,.36),
 blue:mat(0x3d6381,.78,.08),blueDark:mat(0x29465e,.84,.06),blueLight:mat(0x6c91a8,.76,.05),
 cream:mat(0xeee3c8,.96),paper:mat(0xf3ebd9,.98),paperShade:mat(0xd5c7a9,.98),ink:mat(0x52616b,.9),
 wood:mat(0x946035,.86),woodLight:mat(0xbc8548,.82),woodDark:mat(0x624027,.92),
 green:mat(0x508a63,.84),greenLight:mat(0x82aa73,.86),white:mat(0xf6f0e3,.94),
 metal:mat(0xaab7b5,.36,.52),metalDark:mat(0x59676a,.5,.38),dark:mat(0x35434a,.84),
 glass:mat(0xa9d4dc,.18,.05,{transparent:true,opacity:.30,roughness:.16,depthWrite:false}),
 purple:mat(0x80658e,.8),teal:mat(0x4d8b8b,.8),orange:mat(0xc48245,.8)
}
function ellipsoid(g,r,m,x,y,z,s=[1,1,1],seg=24){return sphere(g,r,m,x,y,z,s,seg)}
function cyl(g,rt,rb,h,m,x,y,z,seg=32,rx=0,ry=0,rz=0,open=false){return add(g,new THREE.CylinderGeometry(rt,rb,h,seg,1,open),m,[x,y,z],[rx,ry,rz])}
function shapeMesh(g,points,depth,m,x=0,y=0,z=0,bevel=.02){
 const s=new THREE.Shape();points.forEach(([px,py],i)=>i?s.lineTo(px,py):s.moveTo(px,py));s.closePath()
 return add(g,extrudedShape(s,depth,m,bevel,12),m,[x,y,z])
}
function starPoints(outer,inner,n=5){const pts=[];for(let i=0;i<n*2;i++){const r=i%2?inner:outer,a=Math.PI/2+i*Math.PI/n;pts.push([Math.cos(a)*r,Math.sin(a)*r])}return pts}
function star(g,r,m,x,y,z,inner=r*.43,bevel=.008){
 const s=new THREE.Shape();starPoints(r,inner).forEach(([px,py],i)=>i?s.lineTo(px,py):s.moveTo(px,py));s.closePath()
 return add(g,extrudedShape(s,.045,m,bevel,3),m,[x,y,z])
}
function textPlane(g,text,x,y,z,w,h,options={}){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=Math.max(64,Math.round(512*h/w))
 const ctx=canvas.getContext('2d');const cw=canvas.width,ch=canvas.height
 ctx.clearRect(0,0,cw,ch);ctx.fillStyle=options.color||'#53616b';ctx.textAlign='center';ctx.textBaseline='middle'
 const lines=String(text).split('\n')
 const fontSize=options.fontSize||Math.round(ch/(lines.length*1.35))
 const lineHeight=options.lineHeight||fontSize*1.18
 // 平面UV会把画布铺满；像素字号直接决定其占平面高度的比例。
 const scaledSize=fontSize,scaledLine=lineHeight
 ctx.font=`700 ${scaledSize}px "Noto Serif CJK SC","Songti SC",serif`
 lines.forEach((line,i)=>ctx.fillText(line,cw/2,ch/2+(i-(lines.length-1)/2)*scaledLine))
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4
 const material=new THREE.MeshStandardMaterial({map:tex,transparent:true,alphaTest:.03,roughness:.86,metalness:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4})
 const mesh=add(g,new THREE.PlaneGeometry(w,h),material,[x,y,z]);mesh.renderOrder=4;return mesh
}
function rodBetween(g,a,b,r,m,seg=16){
 const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),d=end.clone().sub(start),len=d.length(),mid=start.clone().add(end).multiplyScalar(.5)
 const mesh=cyl(g,r,r*.92,len,m,mid.x,mid.y,mid.z,seg);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return mesh
}
function ribbon(g,y=-.68,ribbonScale=1,colors=[M.red,M.blue]){
 const ribbonX=[-.20,.20]
 ribbonX.forEach((x,i)=>{
  const strip=shapeMesh(g,[[-.16,.30],[.16,.30],[.22,-.36],[0,-.23],[-.20,-.38]],.075,colors[i],x,y,-.07,.018)
  strip.scale.setScalar(ribbonScale)
 })
}
function medalBase(g,r=.66,centerY=.10,ribbonColors=[M.red,M.blue]){
 ribbon(g,-.64,1,ribbonColors)
 torus(g,.15,.035,M.goldDark,0,.88,-.05,[0,0,0],10,32)
 cyl(g,r,r,.15,M.goldDark,0,centerY,0,56,Math.PI/2,0,0)
 cyl(g,r*.91,r*.91,.17,M.gold,0,centerY,.035,56,Math.PI/2,0,0)
 torus(g,r*.84,.035,M.goldLight,0,centerY,.135,[0,0,0],10,56)
}

function makeTimeCapsule(){
 const g=new THREE.Group()
 cyl(g,.49,.54,1.40,M.blue,0,-.12,0,40)
 ellipsoid(g,.49,M.blueLight,0,.57,0,[1,.30,1],32)
 cyl(g,.54,.54,.18,M.gold,0,-.80,0,40)
 cyl(g,.51,.51,.12,M.goldDark,0,.58,0,40)
 cyl(g,.40,.46,.13,M.goldDark,0,-.94,0,36)
 // 顶部提环与连接座。
 torus(g,.22,.045,M.goldDark,0,.88,0,[0,0,0],12,36,Math.PI)
 box(g,.16,.16,.20,M.gold, -.22,.72,0,.03);box(g,.16,.16,.20,M.gold,.22,.72,0,.03)
 // 正面观察窗：金属圈、透明玻璃与里面的信纸。
 cyl(g,.35,.35,.07,M.goldLight,0,-.05,.49,40,Math.PI/2,0,0)
 cyl(g,.29,.29,.075,M.dark,0,-.05,.535,40,Math.PI/2,0,0)
 box(g,.34,.38,.025,M.paper,0,-.07,.58,.018)
 heartTiny(g,.10,M.red,0,-.08,.60)
 const glass=cyl(g,.285,.285,.025,M.glass,0,-.05,.61,40,Math.PI/2,0,0);glass.renderOrder=3
 // 底部时间刻度仅为装饰，不写具体年份。
 for(let i=0;i<5;i++) box(g,.035,.10,.025,M.goldLight,(i-2)*.13,-.57,.49,.006)
 return g
}
function heartTiny(g,r,m,x,y,z){
 const s=new THREE.Shape();s.moveTo(0,-r);s.bezierCurveTo(-r*1.5,-r*.2,-r*1.2,r*.8,0,r*.35);s.bezierCurveTo(r*1.2,r*.8,r*1.5,-r*.2,0,-r)
 add(g,extrudedShape(s,.025,m,.008,10),m,[x,y,z])
}

function makeClassScroll(){
 const g=new THREE.Group()
 // 支架与横向卷轴。
 box(g,1.16,.13,.55,M.blueDark,0,-1.04,0,.055)
 box(g,.16,.63,.18,M.blue,-.52,-.70,-.04,.035);box(g,.16,.63,.18,M.blue,.52,-.70,-.04,.035)
 box(g,1.20,.12,.16,M.goldDark,0,-.44,-.02,.025)
 box(g,1.52,.86,.075,M.paper,0,.18,0,.025)
 // 纸张上下卷边与左右轴。
 cyl(g,.075,.075,1.54,M.paperShade,0,.62,0,24,0,0,Math.PI/2);cyl(g,.075,.075,1.54,M.paperShade,0,-.27,0,24,0,0,Math.PI/2)
 for(const x of [-.83,.83]){
  cyl(g,.13,.13,1.02,M.blue, x,.18,0,28,0,0,0) // 临时竖向端轴，下面用旋转修正
 }
 // 上述端轴应为Y向的传统左右卷轴也可成立；保留端头并加金箍。
 for(const x of [-.83,.83]){
  cyl(g,.145,.145,.10,M.gold,x,.72,0,28);cyl(g,.145,.145,.10,M.gold,x,-.36,0,28)
 }
 textPlane(g,'班级公约',0,.36,.052,.92,.18,{fontSize:82,color:'#38546a'})
 for(let i=0;i<3;i++) box(g,.82-i*.08,.025,.018,M.paperShade,0,.10-i*.13,.052,.005)
 star(g,.105,M.red,0,-.20,.065)
 return g
}

function makeUnityBadge(){
 const g=new THREE.Group();medalBase(g,.69,.12,[M.red,M.blue])
 cyl(g,.55,.55,.055,M.red,0,.12,.145,48,Math.PI/2,0,0)
 // 五色抽象拉手花瓣围成环，不指称具体民族服饰。
 const colors=[M.redLight,M.goldLight,M.greenLight,M.blueLight,M.purple]
 for(let i=0;i<5;i++){
  const a=Math.PI/2+i*Math.PI*2/5,x=Math.cos(a)*.35,y=.12+Math.sin(a)*.35
  ellipsoid(g,.115,colors[i],x,y,.205,[1,1.20,.48],18)
 }
 torus(g,.35,.025,M.goldLight,0,.12,.19,[0,0,0],8,48)
 star(g,.18,M.white,0,.12,.245)
 return g
}

function makeProtectionBook(){
 const g=new THREE.Group()
 box(g,1.28,1.66,.24,M.blueDark,0,-.03,0,.065)
 box(g,1.18,1.55,.10,M.blue,0,.02,.145,.045)
 box(g,1.06,1.40,.075,M.paper,0,-.03,-.09,.025)
 box(g,.16,1.58,.27,M.goldDark,-.57,-.02,0,.035)
 box(g,1.20,.12,.27,M.gold,0,.73,0,.035)
 textPlane(g,'未成年人\n保护手册',0,.59,.205,.98,.34,{fontSize:82,lineHeight:96,color:'#f0d58b'})
 // 白色盾牌与红星，左右对称且轮廓不自交。
 const shield=new THREE.Shape();shield.moveTo(0,-.47)
 shield.bezierCurveTo(-.30,-.30,-.42,-.08,-.40,.30)
 shield.lineTo(0,.49)
 shield.lineTo(.40,.30)
 shield.bezierCurveTo(.42,-.08,.30,-.30,0,-.47)
 add(g,extrudedShape(shield,.055,M.white,.022,16),M.white,[0,-.19,.22],[0,0,0],[.88,.88,1])
 star(g,.17,M.red,0,-.16,.295)
 heartTiny(g,.08,M.redLight,0,-.39,.30)
 return g
}

function makeNetworkBookmark(){
 const g=new THREE.Group()
 shapeMesh(g,[[-.36,.91],[.36,.91],[.36,-.77],[0,-1.08],[-.36,-.77]],.11,M.blue,0,0,0,.045)
 box(g,.74,.16,.13,M.gold,0,.83,0,.035)
 // WiFi弧线：以底部圆点为圆心的三段弧线。
 for(const r of [.18,.31,.44]){
  const pts=[];for(let i=0;i<=20;i++){const a=Math.PI*.20+i/20*Math.PI*.60;pts.push([Math.cos(a)*r,.28+Math.sin(a)*r,.075])}
  tube(g,pts.map(([x,y,z])=>[x,y,z]),.025,M.white,24,6)
 }
 ellipsoid(g,.055,M.goldLight,0,.30,.105,[1,1,.5],14)
 // 小盾牌与对勾，表达理性/安全，不使用平台标志。
 const s=new THREE.Shape();s.moveTo(0,-.35);s.lineTo(-.25,-.20);s.lineTo(-.23,.10);s.lineTo(0,.22);s.lineTo(.23,.10);s.lineTo(.25,-.20);s.closePath()
 add(g,extrudedShape(s,.035,M.white,.012,10),M.white,[0,-.39,.075])
 tube(g,[[-.11,-.39,.13],[-.02,-.47,.13],[.13,-.29,.13]],.025,M.green,14,6)
 cyl(g,.045,.045,.12,M.goldDark,0,-1.05,0,12)
 tube(g,[[0,-1.08,0],[.02,-1.23,.02]],.022,M.goldDark,10,5)
 return g
}

function makeLaborTools(){
 const g=new THREE.Group()
 box(g,1.48,.17,.66,M.woodDark,0,-1.08,0,.07)
 box(g,1.20,.12,.50,M.wood,0,-.94,0,.045)
 // 两把工具的柄均插入底座，交叉处用铆钉连接。
 rodBetween(g,[-.48,-.91,0],[.43,.78,0],.065,M.woodLight,18)
 rodBetween(g,[.48,-.91,-.08],[-.36,.67,-.08],.055,M.metalDark,18)
 // 锄头：横向金属刃与连接套。
 rodBetween(g,[.35,.70,0],[.53,.91,0],.09,M.metalDark,16)
 box(g,.62,.18,.16,M.metal,.53,.91,.02,.035).rotation.z=-.12
 box(g,.16,.25,.18,M.metalDark,.34,.76,0,.025)
 // 扳手：头部圆环与开口夹块。
 torus(g,.22,.065,M.metal,-.39,.83,-.08,[0,0,0],10,32,Math.PI*1.55)
 box(g,.13,.24,.13,M.metal,-.55,.98,-.08,.02).rotation.z=.45
 box(g,.13,.24,.13,M.metal,-.24,1.00,-.08,.02).rotation.z=-.45
 cyl(g,.09,.09,.18,M.gold,0,.03,.10,20,Math.PI/2,0,0)
 return g
}

function makeComic(){
 const g=new THREE.Group()
 box(g,1.40,1.62,.23,M.redDark,0,-.02,0,.065)
 box(g,1.30,1.51,.09,M.red,0,.02,.14,.04)
 box(g,1.17,1.37,.08,M.paper,0,-.03,-.09,.02)
 box(g,.13,1.53,.25,M.redLight,-.62,-.01,0,.03)
 textPlane(g,'故事',0,.59,.195,.80,.20,{fontSize:150,color:'#f1d177'})
 star(g,.31,M.goldLight,0,.15,.22)
 // 抽象山峦与朝阳，不描绘真实人物或具体战役。
 const sun=cyl(g,.16,.16,.025,M.goldLight,.34,-.20,.205,32,Math.PI/2,0,0)
 shapeMesh(g,[[-.53,-.53],[-.18,-.19],[.04,-.39],[.28,-.12],[.54,-.53]],.035,M.goldDark,0,0,.195,.012)
 box(g,.88,.075,.035,M.cream,0,-.62,.205,.018)
 return g
}

function makeCivilScroll(){
 const g=new THREE.Group()
 // 竖版卷轴，与班级横向支架卷轴区分。
 box(g,1.25,1.62,.09,M.blueDark,0,-.03,-.03,.035)
 box(g,1.08,1.43,.065,M.paper,0,-.02,.045,.02)
 for(const y of [.82,-.87]){
  cyl(g,.105,.105,1.42,M.red,0,y,0,28,0,0,Math.PI/2)
  for(const x of [-.75,.75]) ellipsoid(g,.14,M.gold,x,y,0,[1,.85,1],20)
 }
 textPlane(g,'民法典',0,.45,.095,.82,.22,{fontSize:104,color:'#334f65'})
 // 简化天平线稿与装饰边框，不放条文。
 torus(g,.19,.018,M.goldDark,0,-.05,.10,[0,0,0],8,40)
 rodBetween(g,[0,-.27,.10],[0,.15,.10],.018,M.goldDark,10)
 rodBetween(g,[-.25,.08,.10],[.25,.08,.10],.016,M.goldDark,10)
 for(const x of [-.22,.22]){
  tube(g,[[x-.10,-.02,.10],[x,-.13,.10],[x+.10,-.02,.10]],.014,M.goldDark,12,5)
 }
 box(g,.70,.025,.018,M.goldLight,0,-.43,.10,.004)
 box(g,.56,.025,.018,M.paperShade,0,-.54,.10,.004)
 box(g,.30,.30,.035,M.red,0,-.69,.105,.015)
 star(g,.11,M.cream,0,-.68,.135)
 return g
}

function makeDoveBadge(){
 const g=new THREE.Group();medalBase(g,.70,.10,[M.blue,M.green])
 cyl(g,.57,.57,.055,M.blueDark,0,.10,.145,52,Math.PI/2,0,0)
 torus(g,.53,.025,M.blueLight,0,.10,.19,[0,0,0],8,52)
 // 鸽子身体、头、喙和翅膀均贴合徽章正面。
 ellipsoid(g,.31,M.white,-.08,.05,.235,[1.30,.78,.34],28)
 ellipsoid(g,.145,M.white,.28,.30,.25,[1,1,.42],22)
 add(g,new THREE.ConeGeometry(.07,.18,16),M.goldLight,[.43,.29,.25],[0,0,-Math.PI/2])
 ellipsoid(g,.025,M.dark,.33,.34,.315,[1,1,.45],12)
 const wing=new THREE.Shape();wing.moveTo(-.28,.08);wing.bezierCurveTo(-.10,.45,.20,.43,.23,.19);wing.bezierCurveTo(.10,.12,-.03,-.02,-.16,-.15);wing.closePath()
 add(g,extrudedShape(wing,.045,M.cream,.018,14),M.white,[-.08,.08,.31])
 for(let i=0;i<3;i++){
  const f=shapeMesh(g,[[0,0],[-.36-i*.03,-.08-i*.03],[-.08,-.18],[.06,-.08]],.035,M.white,-.27,.02-i*.055,.25,.01);f.rotation.z=.18
 }
 // 橄榄枝与叶。
 tube(g,[[.34,-.40,.25],[.48,-.25,.26],[.51,-.05,.26]],.018,M.green,16,6)
 for(const [x,y,r] of [[.40,-.31,-.5],[.48,-.20,.5],[.50,-.08,-.4]]) ellipsoid(g,.075,M.greenLight,x,y,.285,[.48,1,.22],14).rotation.z=r
 return g
}

function makeRepublicMedal(){
 const g=new THREE.Group()
 // 红色绶带、金挂环，以及多层星芒/月桂，非官方纹样复刻。
 ribbon(g,-.66,1.18,[M.red,M.redDark])
 for(const x of [-.23,.23]) box(g,.055,.66,.025,M.goldLight,x,-.66,.015,.006)
 torus(g,.17,.045,M.goldDark,0,.88,-.03,[0,0,0],12,36)
 // 放射状短金条，增加神话级层次但不使用国徽。
 for(let i=0;i<16;i++){
  const a=i*Math.PI*2/16,r=.70
  const ray=box(g,.075,.20,.065,M.goldDark,Math.cos(a)*r,.08+Math.sin(a)*r,0,0)
  ray.rotation.z=a-Math.PI/2
 }
 star(g,.73,M.gold,0,.08,.07,.53)
 star(g,.57,M.goldLight,0,.08,.13,.48)
 cyl(g,.36,.36,.10,M.redDark,0,.08,.19,48,Math.PI/2,0,0)
 torus(g,.36,.035,M.goldLight,0,.08,.25,[0,0,0],10,48)
 star(g,.25,M.goldLight,0,.08,.285)
 // 两侧简约金色叶枝。
 for(const side of [-1,1]) for(let i=0;i<5;i++){
  const a=side*(.95+i*.16),x=side*(.53+i*.035),y=-.35+i*.16
  ellipsoid(g,.09,M.goldLight,x,y,.17,[.50,1,.28],14).rotation.z=a
 }
 return g
}

export const B06_NAMES={'mor-011':'时间胶囊','mor-012':'班级公约卷轴','mor-013':'民族团结徽章','mor-014':'未成年人保护手册','mor-015':'网络文明书签','mor-016':'劳动工具模型','mor-017':'红色故事连环画','mor-018':'民法典卷轴','mor-019':'和平鸽徽章','mor-020':'共和国勋章模型'}
export function createB06(id){
 const makers={'mor-011':makeTimeCapsule,'mor-012':makeClassScroll,'mor-013':makeUnityBadge,'mor-014':makeProtectionBook,'mor-015':makeNetworkBookmark,'mor-016':makeLaborTools,'mor-017':makeComic,'mor-018':makeCivilScroll,'mor-019':makeDoveBadge,'mor-020':makeRepublicMedal}
 if(!makers[id])throw new Error('Not B06 '+id)
 return makers[id]()
}
