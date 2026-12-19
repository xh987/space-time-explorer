/* B05 · 道德与法治001–010。教学化规则/公共生活器物，不使用旧2D图作贴图。 */
import * as THREE from 'three'
import { add, box, sphere, torus, tube, extrudedShape, canvasTexture } from './model-factory.mjs'

function mat(color,roughness=.82,metalness=0,extra={}){return new THREE.MeshStandardMaterial({color,roughness,metalness,...extra})}
const M={
 red:mat(0xa94438,.72,.04),redDark:mat(0x743029,.82,.03),redLight:mat(0xc65e49,.72,.03),
 gold:mat(0xd0a34d,.42,.42),goldLight:mat(0xe5c471,.38,.42),goldDark:mat(0x927032,.52,.35),
 blue:mat(0x3d6381,.76,.08),blueDark:mat(0x29465e,.82,.06),blueLight:mat(0x6688a0,.74,.06),
 cream:mat(0xeee3c8,.96),paper:mat(0xf2ead8,.98),paperShade:mat(0xd8cbb0,.98),ink:mat(0x53616a,.9),
 wood:mat(0x9b6334,.84),woodLight:mat(0xc18a4b,.8),woodDark:mat(0x674126,.9),
 green:mat(0x4f8a63,.82,.03),greenLight:mat(0x79a875,.86),white:mat(0xf5f0e3,.94),
 metal:mat(0xaab8b7,.35,.5),dark:mat(0x35434a,.82)
}
function ellipsoid(g,r,m,x,y,z,s=[1,1,1],seg=24){return sphere(g,r,m,x,y,z,s,seg)}
function cyl(g,rt,rb,h,m,x,y,z,seg=32,rx=0,ry=0,rz=0,open=false){
 return add(g,new THREE.CylinderGeometry(rt,rb,h,seg,1,open),m,[x,y,z],[rx,ry,rz])
}
function shapeMesh(g,points,depth,m,x=0,y=0,z=0,bevel=.02,curve=false){
 const s=new THREE.Shape();points.forEach(([px,py],i)=>i?s.lineTo(px,py):s.moveTo(px,py));s.closePath()
 const mesh=add(g,extrudedShape(s,depth,m,bevel,12),m,[x,y,z]);return mesh
}
function starPoints(outer,inner,n=5){const pts=[];for(let i=0;i<n*2;i++){const r=i%2?inner:outer,a=Math.PI/2+i*Math.PI/n;pts.push([Math.cos(a)*r,Math.sin(a)*r])}return pts}
function star(g,r,m,x,y,z){return shapeMesh(g,starPoints(r,r*.43),.035,m,x,y,z,.008)}
function heartShape(){
 const s=new THREE.Shape();s.moveTo(0,-.42)
 s.bezierCurveTo(-.68,-.02,-.60,.48,-.27,.50)
 s.bezierCurveTo(-.10,.51,-.02,.40,0,.30)
 s.bezierCurveTo(.02,.40,.10,.51,.27,.50)
 s.bezierCurveTo(.60,.48,.68,-.02,0,-.42)
 return s
}
function heart(g,scale,m,x,y,z){return add(g,extrudedShape(heartShape(),.10,m,.035,20),m,[x,y,z],[0,0,0],[scale,scale,1])}
function textPlane(g,text,x,y,z,w,h,options={}){
 const tex=canvasTexture((ctx,s)=>{
  ctx.clearRect(0,0,s,s);ctx.fillStyle=options.color||'#e5c471';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font=`700 ${options.fontSize||330}px "Noto Serif CJK SC","Songti SC",serif`
  ctx.fillText(text,s/2,s/2+12)
 },512)
 const material=new THREE.MeshStandardMaterial({map:tex,transparent:true,alphaTest:.04,roughness:.8,metalness:.05,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4})
 const mesh=add(g,new THREE.PlaneGeometry(w,h),material,[x,y,z]);mesh.renderOrder=4;return mesh
}

function makeBookmark(){
 const g=new THREE.Group()
 // 长书签、顶部金色夹头、星形与打开的书；不复制具体宪法条文。
 box(g,.70,1.70,.105,M.red,0,.12,0,.065)
 box(g,.73,.22,.12,M.gold,0,.84,0,.045)
 box(g,.54,.055,.125,M.goldLight,0,.70,0,.015)
 star(g,.145,M.goldLight,0,.40,.075)
 const left=shapeMesh(g,[[0,-.12],[-.25,-.06],[-.25,.13],[0,.07]],.025,M.cream,0,0,.075,.006)
 const right=shapeMesh(g,[[0,-.12],[.25,-.06],[.25,.13],[0,.07]],.025,M.cream,0,0,.075,.006)
 box(g,.025,.22,.035,M.gold,0,-.02,.095,.004)
 // 底部开口与流苏。
 cyl(g,.055,.055,.10,M.gold,0,-.77,0,16)
 tube(g,[[0,-.80,0],[0,-.98,.02],[.03,-1.10,.03]],.025,M.goldDark,16,6)
 for(let i=0;i<5;i++) tube(g,[[0,-1.02,.02],[(i-2)*.035,-1.23,.03+(i%2)*.02]],.012,M.redLight,10,5)
 return g
}

function makeBalance(){
 const g=new THREE.Group()
 box(g,1.30,.17,.62,M.blueDark,0,-1.05,0,.07)
 box(g,.92,.13,.46,M.blue,0,-.90,0,.045)
 cyl(g,.10,.13,1.58,M.gold,0,-.10,0,24)
 cyl(g,.22,.28,.16,M.blue,0,.66,0,24)
 sphere(g,.15,M.goldLight,0,.83,0,[1,1,1],20)
 box(g,1.78,.10,.13,M.blue,0,.61,0,.035)
 sphere(g,.09,M.gold,-.91,.61,0,[1,1,1],16);sphere(g,.09,M.gold,.91,.61,0,[1,1,1],16)
 for(const side of [-1,1]){
  const x=side*.77
  for(const dx of [-.22,0,.22]) tube(g,[[x,.57,0],[x+dx,-.02,.02]],.014,M.goldDark,10,5)
  // 半球形托盘：用扁圆柱与上沿表达，不做完全封闭球。
  cyl(g,.34,.22,.12,M.gold,x,-.08,.02,32)
  torus(g,.34,.035,M.goldLight,x,-.015,.02,[Math.PI/2,0,0],10,40)
  cyl(g,.23,.20,.035,M.goldDark,x,-.15,.02,28)
 }
 return g
}

function makeVolunteerBadge(){
 const g=new THREE.Group()
 // 蓝色底托与红色心形徽章，背面别针不突出正面。
 const base=shapeMesh(g,[[-.43,-.52],[.43,-.52],[.34,-.83],[-.34,-.83]],.12,M.blue,0,.10,-.08,.04)
 heart(g,1.02,M.redDark,0,-.01,-.03)
 heart(g,.96,M.red,0,.02,.02)
 star(g,.23,M.white,0,.20,.16)
 box(g,.46,.07,.035,M.goldLight,0,-.57,.03,.018)
 // 背面的圆形别针扣，旋转查看时仍有结构。
 cyl(g,.16,.16,.08,M.metal,0,.05,-.15,24,Math.PI/2,0,0)
 return g
}

function makeFamilyPlaque(){
 const g=new THREE.Group()
 // 房屋轮廓：红顶、蓝牌、金色“信”。
 shapeMesh(g,[[- .68,.40],[0,.91],[.68,.40],[.68,-.83],[-.68,-.83]],.12,M.blueDark,0,0,0,.045)
 shapeMesh(g,[[- .76,.40],[0,1.00],[.76,.40],[.66,.28],[0,.78],[-.66,.28]],.14,M.red,0,0,.035,.035)
 box(g,1.12,1.10,.035,M.blue,0,-.20,.075,.025)
 textPlane(g,'信',0,-.18,.125,.66,.66,{fontSize:330})
 box(g,.70,.045,.035,M.goldLight,0,.30,.11,.01)
 torus(g,.11,.025,M.gold,0,.91,.02,[0,0,0],8,28)
 return g
}

function makeSeal(){
 const g=new THREE.Group()
 box(g,.92,.45,.72,M.redDark,0,-.76,0,.07)
 box(g,.82,.66,.64,M.red,0,-.25,0,.075)
 box(g,.88,.13,.70,M.gold,0,.10,0,.035)
 cyl(g,.25,.29,.30,M.redDark,0,.30,0,24)
 ellipsoid(g,.28,M.blue,0,.59,0,[1,1.05,.9],24)
 textPlane(g,'信',0,-.26,.372,.46,.46,{fontSize:320,color:'#f2dfb0'})
 // 底面印槽仅用浅色细线暗示，不生成镜像伪造印文。
 box(g,.66,.025,.48,M.redLight,0,-1.00,0,.015)
 return g
}

function makeGavel(){
 const g=new THREE.Group()
 box(g,1.36,.20,.62,M.blueDark,0,-1.04,0,.08)
 box(g,1.08,.12,.48,M.blue,0,-.88,0,.05)
 cyl(g,.30,.34,.20,M.woodDark,0,-.71,0,32)
 // 槌头沿X轴，手柄向右下倾斜。
 cyl(g,.25,.25,.86,M.wood,0,.36,0,32,0,0,Math.PI/2)
 cyl(g,.27,.27,.12,M.gold,-.31,.36,0,32,0,0,Math.PI/2)
 cyl(g,.27,.27,.12,M.gold,.31,.36,0,32,0,0,Math.PI/2)
 // 从槌头中心到握持端，按端点向量定位；旋转 z=−atan2(dx,dy) 使局部+Y指向终点。
 const start=new THREE.Vector3(0,.36,.02),end=new THREE.Vector3(.58,-.63,.02)
 const delta=end.clone().sub(start),handleLength=delta.length()
 const mid=start.clone().add(end).multiplyScalar(.5)
 const handle=cyl(g,.095,.125,handleLength,M.woodLight,mid.x,mid.y,mid.z,20)
 handle.rotation.z=-Math.atan2(delta.x,delta.y)
 sphere(g,.125,M.woodDark,end.x,end.y,end.z,[1,.9,1],18)
 return g
}

function makeFlagBadge(){
 const g=new THREE.Group()
 // 金属旗杆与独立旗帜；旗面使用程序纹理，五星布局按国旗左上区域。
 cyl(g,.045,.055,2.28,M.goldDark,-.83,0,0,16)
 sphere(g,.10,M.goldLight,-.83,1.20,0,[1,1,1],18)
 const tex=canvasTexture((ctx,s)=>{
  ctx.fillStyle='#b5342c';ctx.fillRect(0,0,s,s)
  ctx.fillStyle='#f2cf55'
  const star=(cx,cy,r,rot)=>{ctx.beginPath();for(let i=0;i<10;i++){const rr=i%2?r*.40:r,a=-Math.PI/2+rot+i*Math.PI/5;const x=cx+Math.cos(a)*rr,y=cy+Math.sin(a)*rr;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();ctx.fill()}
  // 先在30×20旗面坐标绘制，再映射到3:2模型，避免五星被横向拉宽。
  ctx.save();ctx.scale(s/30,s/20)
  star(5,5,3,0)
  const small=[[10,2],[12,4],[12,7],[10,9]]
  for(const [x,y] of small) star(x,y,1,Math.atan2(5-y,5-x)+Math.PI/2)
  ctx.restore()
 },512)
 const flagMat=new THREE.MeshStandardMaterial({map:tex,roughness:.84,side:THREE.DoubleSide})
 const geo=new THREE.PlaneGeometry(1.58,1.05,18,12);const p=geo.attributes.position
 for(let i=0;i<p.count;i++){const x=p.getX(i);p.setZ(i,.055*Math.sin((x+.8)*5.2))}
 geo.computeVertexNormals()
 add(g,geo,flagMat,[.02,.55,.03])
 // 旗面下缘的金色细边不改变五星位置。
 tube(g,[[-.76,.02,.02],[-.20,.01,.07],[.36,.02,.05],[.81,.03,0]],.018,M.goldDark,20,5)
 return g
}

function makeCommunityMap(){
 const g=new THREE.Group()
 box(g,1.66,1.25,.10,M.blueDark,0,0,-.03,.055)
 const tex=canvasTexture((ctx,s)=>{
  ctx.fillStyle='#eee5cf';ctx.fillRect(0,0,s,s)
  ctx.strokeStyle='#d4c7aa';ctx.lineWidth=42;ctx.lineCap='round'
  ctx.beginPath();ctx.moveTo(-20,350);ctx.bezierCurveTo(150,270,260,430,540,260);ctx.bezierCurveTo(680,180,790,210,1050,120);ctx.stroke()
  ctx.strokeStyle='#f8f2e4';ctx.lineWidth=24;ctx.stroke()
  ctx.strokeStyle='#d4c7aa';ctx.lineWidth=36
  ctx.beginPath();ctx.moveTo(250,-20);ctx.lineTo(310,240);ctx.lineTo(260,530);ctx.lineTo(380,1050);ctx.stroke();ctx.strokeStyle='#f8f2e4';ctx.lineWidth=19;ctx.stroke()
  ctx.fillStyle='#91b28a';ctx.fillRect(610,500,260,220)
  ctx.fillStyle='#8db6bd';ctx.beginPath();ctx.ellipse(190,760,150,85,-.3,0,Math.PI*2);ctx.fill()
  ctx.fillStyle='#d2b36d';for(const [x,y] of [[410,170],[470,190],[420,250],[650,300],[720,330],[520,650],[570,700]])ctx.fillRect(x,y,58,48)
  ctx.strokeStyle='#b6a786';ctx.lineWidth=8;ctx.strokeRect(18,18,s-36,s-36)
 },1024)
 const mapMat=new THREE.MeshStandardMaterial({map:tex,roughness:.96})
 add(g,new THREE.PlaneGeometry(1.52,1.11),mapMat,[0,0,.031])
 // 红色定位针是突出表面的实体，不标真实地名。
 const pin=new THREE.Group();pin.position.set(.10,.10,.16);g.add(pin)
 const cone=add(pin,new THREE.ConeGeometry(.14,.34,20),M.red,[0,-.15,0],[Math.PI,0,0])
 ellipsoid(pin,.19,M.red,0,.05,0,[1,1,1],22)
 ellipsoid(pin,.075,M.cream,0,.075,.15,[1,1,.45],16)
 return g
}

function makeEcoBadge(){
 const g=new THREE.Group()
 cyl(g,.75,.75,.14,M.goldDark,0,0,0,56,Math.PI/2,0,0)
 cyl(g,.68,.68,.16,M.green,0,0,.035,56,Math.PI/2,0,0)
 torus(g,.68,.035,M.goldLight,0,0,.135,[0,0,0],10,56)
 // 白色叶片与叶脉，底部小蓝托沿用旧徽章。
 const leaf=new THREE.Shape();leaf.moveTo(0,-.46);leaf.bezierCurveTo(-.47,-.18,-.40,.35,0,.53);leaf.bezierCurveTo(.40,.35,.47,-.18,0,-.46)
 add(g,extrudedShape(leaf,.055,M.white,.018,20),M.white,[0,.06,.14])
 tube(g,[[0,-.34,.205],[.01,-.02,.215],[0,.37,.205]],.018,M.green,20,6)
 for(const side of [-1,1]) for(const y of [-.08,.09]) tube(g,[[0,y,.215],[side*.18,y+.12,.21]],.012,M.green,10,5)
 shapeMesh(g,[[-.34,-.55],[.34,-.55],[.27,-.79],[-.27,-.79]],.10,M.blue,0,0,-.02,.03)
 return g
}

function makeGratitudeLetter(){
 const g=new THREE.Group()
 // 信纸从信封中露出，信封有真实厚度与折面。
 box(g,1.54,1.00,.11,M.paperShade,0,-.15,0,.045)
 box(g,1.40,.88,.055,M.paper,0,-.17,.065,.025)
 box(g,1.20,.72,.035,M.cream,0,.26,-.015,.025)
 for(let i=0;i<3;i++) box(g,.74-i*.10,.035,.025,M.paperShade,0,.39-i*.15,.015,.008)
 // 左右折页与下折页。
 shapeMesh(g,[[-.75,.32],[0,-.15],[-.75,-.65]],.035,M.cream,0,0,.105,.012)
 shapeMesh(g,[[.75,.32],[0,-.15],[.75,-.65]],.035,M.cream,0,0,.105,.012)
 shapeMesh(g,[[-.75,-.62],[0,-.12],[.75,-.62],[.68,-.69],[-.68,-.69]],.045,M.paper,0,0,.14,.015)
 heart(g,.31,M.red,0,-.19,.20)
 return g
}

export const B05_NAMES={'mor-001':'宪法书签','mor-002':'天平模型','mor-003':'志愿徽章','mor-004':'家风木牌','mor-005':'诚信印章','mor-006':'法槌模型','mor-007':'国旗徽章','mor-008':'社区地图','mor-009':'环保徽章','mor-010':'感恩信'}
export function createB05(id){
 const makers={'mor-001':makeBookmark,'mor-002':makeBalance,'mor-003':makeVolunteerBadge,'mor-004':makeFamilyPlaque,'mor-005':makeSeal,'mor-006':makeGavel,'mor-007':makeFlagBadge,'mor-008':makeCommunityMap,'mor-009':makeEcoBadge,'mor-010':makeGratitudeLetter}
 if(!makers[id])throw new Error('Not B05 '+id)
 return makers[id]()
}
