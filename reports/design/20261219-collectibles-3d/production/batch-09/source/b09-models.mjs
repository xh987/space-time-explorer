/* B09 · 化学001–010。通用教学器具与自然标本；不使用旧2D图作为贴图。 */
import * as THREE from 'three'
import { add, box, torus, tube, extrudedShape, stone } from './model-factory.mjs'

function mat(color,roughness=.86,metalness=0,extra={}){return new THREE.MeshStandardMaterial({color,roughness,metalness,...extra})}
const M={
 cube:mat(0xd7eaf0,.72),cubeEdge:mat(0x8caab5,.72),ink:mat(0x344b55,.86),
 glass:mat(0xb9dce0,.18,.02,{transparent:true,opacity:.20,roughness:.16,depthWrite:false,side:THREE.DoubleSide}),
 glassEdge:mat(0x8fbcc4,.28,.04,{transparent:true,opacity:.48,roughness:.2,depthWrite:false}),
 blueLiquid:mat(0x4f91c7,.34,.02,{transparent:true,opacity:.72,roughness:.28}),
 greenLiquid:mat(0x83b944,.42,.02,{transparent:true,opacity:.76,roughness:.32}),
 bubble:mat(0xd9f2f2,.2,.02,{transparent:true,opacity:.62,depthWrite:false}),
 crystal:mat(0xa7d2d8,.30,.03,{transparent:true,opacity:.82,roughness:.26,flatShading:true}),
 crystalLight:mat(0xd8ece8,.34,.02,{transparent:true,opacity:.84,roughness:.28,flatShading:true}),
 crystalDark:mat(0x6f9aa4,.42,.03,{flatShading:true}),matrix:mat(0x77756b,.98,0,{flatShading:true}),
 paper:mat(0xf1ecd9,.94),paperEdge:mat(0xc9c0a5,.96),red:mat(0xc95c4c,.85),orange:mat(0xdf8b45,.85),
 yellow:mat(0xd8bd4e,.86),green:mat(0x77a958,.86),blue:mat(0x548ebc,.86),purple:mat(0x8c6ca9,.86),
 metal:mat(0x899490,.42,.45),metalDark:mat(0x59645f,.5,.42),wick:mat(0x3d342b,.98),
 flameOuter:mat(0xe88b32,.55,0,{emissive:0x8f3508,emissiveIntensity:.20}),
 flameInner:mat(0xf4d15c,.5,0,{emissive:0xd99a19,emissiveIntensity:.26}),
 matchWood:mat(0xc3975c,.9),matchHead:mat(0xa94c3e,.86),matchBox:mat(0x80659c,.86),
 matchBoxLight:mat(0xd8cfe1,.9),striker:mat(0x4e4651,.96),
 carbon:mat(0x454d4a,.96,0,{flatShading:true}),carbonEdge:mat(0x68716b,.94,0,{flatShading:true}),pore:mat(0x1b211f,.98),
 card:mat(0xe7f0ed,.92),cardEdge:mat(0x8ca7a4,.9),white:mat(0xf8f7ef,.94),
 ore:mat(0x858985,.98,0,{flatShading:true}),oreDark:mat(0x626966,.98,0,{flatShading:true}),
 mineralBlue:mat(0x5f91bd,.5,.04,{flatShading:true}),mineralPurple:mat(0x9874b1,.5,.04,{flatShading:true}),
 mineralPale:mat(0xb8d8d6,.42,.04,{flatShading:true})
}
function ellipsoid(g,r,m,x,y,z,s=[1,1,1],seg=16){return add(g,new THREE.SphereGeometry(r,seg,Math.max(8,seg/2)),m,[x,y,z],[0,0,0],s)}
function cyl(g,rt,rb,h,m,x,y,z,seg=20,rx=0,ry=0,rz=0,open=false){return add(g,new THREE.CylinderGeometry(rt,rb,h,seg,1,open),m,[x,y,z],[rx,ry,rz])}
function rod(g,a,b,r,m,seg=8){const s=new THREE.Vector3(...a),e=new THREE.Vector3(...b),d=e.clone().sub(s),len=d.length();if(len<1e-6)throw new Error('zero rod');const mid=s.clone().add(e).multiplyScalar(.5);const mesh=cyl(g,r,r*.96,len,m,mid.x,mid.y,mid.z,seg);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return mesh}
function lathe(g,points,m,seg=36){return add(g,new THREE.LatheGeometry(points.map(([x,y])=>new THREE.Vector2(x,y)),seg),m)}
function textTexture(text,{sub='',size=512,height=512,bg=null,fg='#344b55',fontScale=.50,subScale=.17}={}){
 const c=document.createElement('canvas');c.width=size;c.height=height;const ctx=c.getContext('2d');ctx.clearRect(0,0,size,height)
 if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,size,height)}
 ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.font=`700 ${Math.round(height*fontScale)}px "Noto Sans CJK SC","PingFang SC",sans-serif`
 ctx.fillText(text,size/2,sub?height*.40:height*.52)
 if(sub){ctx.font=`600 ${Math.round(height*subScale)}px "Noto Sans CJK SC","PingFang SC",sans-serif`;ctx.fillText(sub,size/2,height*.74)}
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return tex
}
function textPlane(g,text,w,h,x,y,z,opts={}){
 const tex=textTexture(text,opts)
 const material=new THREE.MeshStandardMaterial({map:tex,transparent:true,roughness:.88,depthWrite:false,side:THREE.DoubleSide})
 return add(g,new THREE.PlaneGeometry(w,h),material,[x,y,z],opts.rotation||[0,0,0])
}

function makeElementBlock(){
 const g=new THREE.Group()
 box(g,1.46,1.46,1.46,M.cube,0,0,0,.075)
 // 三面分别为碳、氧、铁；原子序数经过核对，不虚构元素。
 const faces=[
  {symbol:'C',number:'6',pos:[0,0,.739],rot:[0,0,0],color:'#344b55'},
  {symbol:'O',number:'8',pos:[.739,0,0],rot:[0,Math.PI/2,0],color:'#3e6f8d'},
  {symbol:'Fe',number:'26',pos:[0,.739,0],rot:[-Math.PI/2,0,0],color:'#8a6544'}
 ]
 for(const f of faces){
  const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');ctx.clearRect(0,0,512,512)
  ctx.fillStyle=f.color;ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='700 258px "Noto Sans CJK SC",sans-serif';ctx.fillText(f.symbol,256,270)
  ctx.font='700 70px "Noto Sans CJK SC",sans-serif';ctx.textAlign='left';ctx.fillText(f.number,48,78)
  ctx.strokeStyle=f.color;ctx.globalAlpha=.30;ctx.lineWidth=10;ctx.strokeRect(34,34,444,444);ctx.globalAlpha=1
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4
  const material=new THREE.MeshStandardMaterial({map:tex,transparent:true,roughness:.8,depthWrite:false})
  add(g,new THREE.PlaneGeometry(1.16,1.16),material,f.pos,f.rot)
 }
 return g
}

function makeTestTube(){
 const g=new THREE.Group()
 const shell=[[0,-1.08],[.18,-1.06],[.28,-.96],[.32,-.80],[.32,.94],[.35,1.00],[.35,1.06],[.28,1.06],[.27,.98],[.26,-.79],[.22,-.91],[.14,-.98],[0,-1.00]]
 lathe(g,shell,M.glass,36)
 torus(g,.315,.026,M.glassEdge,0,1.035,0,[Math.PI/2,0,0],8,36)
 cyl(g,.255,.255,.50,M.blueLiquid,0,-.63,0,28)
 ellipsoid(g,.255,M.blueLiquid,0,-.86,0,[1,.56,1],20)
 cyl(g,.257,.257,.018,M.blue,0,-.375,0,28)
 for(const [x,y,z,r] of [[-.09,-.70,.20,.045],[.08,-.55,.22,.032],[.03,-.82,.23,.026]])ellipsoid(g,r,M.bubble,x,y,z,[1,1,.55],10)
 // 三条很短的容量刻线，不标数值。
 for(let i=0;i<3;i++)box(g,.12,.018,.012,M.glassEdge,.15,.18+i*.18,.286,.004)
 return g
}

function makeFlask(){
 const g=new THREE.Group()
 const shell=[[0,-1.03],[.58,-1.03],[.69,-.96],[.73,-.82],[.70,-.65],[.48,-.10],[.29,.28],[.24,.52],[.24,.96],[.29,1.02],[.29,1.09],[.21,1.09],[.20,1.00],[.20,.53],[.25,.30],[.43,-.06],[.64,-.63],[.66,-.82],[.61,-.93],[.53,-.96],[0,-.96]]
 lathe(g,shell,M.glass,40)
 torus(g,.25,.027,M.glassEdge,0,1.055,0,[Math.PI/2,0,0],8,36)
 cyl(g,.62,.67,.43,M.greenLiquid,0,-.735,0,36)
 cyl(g,.49,.62,.035,M.greenLiquid,0,-.505,0,36)
 ellipsoid(g,.16,M.bubble,-.18,-.72,.53,[1,1,.45],10)
 ellipsoid(g,.09,M.bubble,.17,-.82,.59,[1,1,.45],10)
 for(let i=0;i<3;i++)box(g,.13,.018,.012,M.glassEdge,.37,-.18+i*.17,.48,.004)
 return g
}

function makeAlum(){
 const g=new THREE.Group()
 stone(g,.54,M.matrix,0,-.91,0,[1.25,.43,.88])
 const crystals=[
  [0,-.15,.03,.58,1.30,0.2,.3],
  [-.45,-.43,.08,.36,1.05,-.25,-.3],
  [.43,-.42,.02,.39,1.12,.28,.45],
  [.20,-.46,-.35,.32,.95,.1,.8],
  [-.18,-.50,.36,.29,.9,-.15,.1]
 ]
 for(let i=0;i<crystals.length;i++){
  const [x,y,z,r,sy,rz,ry]=crystals[i]
  const mesh=add(g,new THREE.OctahedronGeometry(r,0),i%2?M.crystalLight:M.crystal,[x,y,z],[.12,ry,rz],[1,sy,1])
  mesh.castShadow=true
 }
 return g
}

function makePhPaper(){
 const g=new THREE.Group()
 box(g,.53,1.80,.065,M.paper,0,0,0,.025)
 box(g,.55,.10,.075,M.paperEdge,0,.86,0,.018)
 textPlane(g,'pH',.38,.20,0,.61,.041,{fontScale:.58,fg:'#526460',height:256})
 const colors=[M.red,M.orange,M.yellow,M.green,M.blue,M.purple]
 colors.forEach((m,i)=>box(g,.31,.135,.018,m,0,.30-i*.18,.041,.012))
 return g
}

function flameShape(){
 const s=new THREE.Shape();s.moveTo(0,-.30)
 s.bezierCurveTo(-.30,-.08,-.23,.22,-.05,.43)
 s.bezierCurveTo(.03,.54,.02,.68,.10,.80)
 s.bezierCurveTo(.22,.55,.36,.36,.30,.12)
 s.bezierCurveTo(.40,-.10,.24,-.27,0,-.30);return s
}
function makeAlcoholLamp(){
 const g=new THREE.Group()
 const body=[[0,-1.02],[.43,-1.02],[.59,-.94],[.66,-.77],[.65,-.54],[.55,-.30],[.36,-.12],[.25,-.04],[.24,.18],[.30,.23],[.30,.31],[.18,.34],[0,.34]]
 lathe(g,body,M.glass,40)
 cyl(g,.55,.59,.43,M.blueLiquid,0,-.72,0,36)
 cyl(g,.24,.24,.18,M.metal,0,.24,0,28)
 torus(g,.25,.035,M.metalDark,0,.16,0,[Math.PI/2,0,0],8,28)
 cyl(g,.075,.085,.20,M.wick,0,.42,0,12)
 add(g,extrudedShape(flameShape(),.10,M.flameOuter,.018,12),M.flameOuter,[0,.68,.02])
 const inner=flameShape();add(g,extrudedShape(inner,.06,M.flameInner,.012,10),M.flameInner,[0,.61,.085],[0,0,0],[.55,.62,.6])
 // 灯帽置于右侧，开口朝下；不表现倾倒或点火动作。
 cyl(g,.20,.24,.40,M.metalDark,.83,-.82,.03,24)
 ellipsoid(g,.205,M.metal,.83,-.60,.03,[1,.38,1],16)
 cyl(g,.10,.12,.10,M.metal,.83,-.51,.03,18)
 return g
}

function makeMatches(){
 const g=new THREE.Group()
 box(g,1.48,.66,.44,M.matchBox,-.18,-.73,0,.055)
 box(g,1.30,.49,.035,M.matchBoxLight,-.18,-.73,.232,.025)
 box(g,1.16,.11,.045,M.striker,-.18,-.93,.257,.012)
 box(g,1.48,.12,.46,M.matchBoxLight,-.18,-.38,0,.025)
 // 四根未点燃火柴平放在盒盖上，不穿过封闭盒体。
 for(let i=0;i<4;i++){
  const z=-.15+i*.13
  rod(g,[-.72,-.285,z],[.30,-.285,z],.030,M.matchWood,7)
  ellipsoid(g,.067,M.matchHead,.37,-.285,z,[1.15,.85,1],10)
 }
 // 一根斜靠在盒前，所有火柴头均无火焰。
 rod(g,[.35,-.98,.31],[.94,.23,.30],.040,M.matchWood,8)
 ellipsoid(g,.088,M.matchHead,.98,.31,.30,[1,1.25,1],10)
 return g
}

function makeActivatedCarbon(){
 const g=new THREE.Group()
 const pieces=[[-.43,-.48,.02,.56,.92,1.05,.78],[.38,-.43,-.05,.61,1.0,.9,.82],[-.02,.30,-.10,.58,.95,1.0,.82]]
 for(let i=0;i<pieces.length;i++){
  const [x,y,z,r,sx,sy,sz]=pieces[i]
  stone(g,r,i===1?M.carbon:M.carbonEdge,x,y,z,[sx,sy,sz])
  // 正面的孔洞用深色凹点与浅孔缘表现，不使用贴图。
  const pores=[[-.16,.12,.48,.09],[.13,.18,.51,.07],[.02,-.12,.54,.105],[.25,-.13,.45,.055],[-.24,-.18,.43,.05]]
  for(const [px,py,pz,pr] of pores){
   ellipsoid(g,pr,M.pore,x+px,y+py,z+pz,[1,1,.16],12)
  }
 }
 return g
}

function makeColorCard(){
 const g=new THREE.Group()
 box(g,1.58,1.88,.10,M.cardEdge,0,0,0,.065)
 box(g,1.48,1.78,.035,M.card,0,0,.061,.045)
 textPlane(g,'比色卡',1.02,.25,0,.68,.086,{fontScale:.56,height:256,fg:'#365852'})
 const colors=[M.red,M.orange,M.yellow,M.green,M.blue,M.purple]
 colors.forEach((m,i)=>{
  const col=i%2,row=Math.floor(i/2)
  box(g,.43,.24,.025,m,-.36+col*.48,.30-row*.31,.091,.025)
 })
 // 空白比对圆，不填写pH数值。
 cyl(g,.205,.205,.018,M.white,.43,-.57,.10,32,Math.PI/2,0,0)
 torus(g,.208,.018,M.cardEdge,.43,-.57,.116,[0,0,0],6,28)
 box(g,.48,.075,.018,M.paperEdge,-.30,-.58,.095,.018)
 return g
}

function makeOre(){
 const g=new THREE.Group()
 stone(g,.86,M.ore,0,-.08,0,[1.16,1.02,.74])
 stone(g,.34,M.oreDark,-.60,-.53,.12,[1.1,.65,.8])
 const minerals=[[-.34,.20,.57,.20,M.mineralBlue,-.10],[.35,.30,.50,.17,M.mineralPurple,.16],[.10,-.35,.61,.22,M.mineralPale,.05]]
 for(const [x,y,z,r,m,rz] of minerals){
  const mesh=cyl(g,r,r*.92,.15,m,x,y,z,6,Math.PI/2,0,rz)
  ellipsoid(g,r*.72,m,x,y,z+.085,[1,1,.30],6)
 }
 return g
}

export const B09_NAMES={
 'che-001':'元素方块','che-002':'试管','che-003':'烧瓶','che-004':'明矾晶体','che-005':'pH 试纸',
 'che-006':'酒精灯','che-007':'火柴','che-008':'活性炭','che-009':'比色卡','che-010':'矿石标本'
}
export function createB09(id){
 const makers={
  'che-001':makeElementBlock,'che-002':makeTestTube,'che-003':makeFlask,'che-004':makeAlum,'che-005':makePhPaper,
  'che-006':makeAlcoholLamp,'che-007':makeMatches,'che-008':makeActivatedCarbon,'che-009':makeColorCard,'che-010':makeOre
 }
 if(!makers[id])throw new Error('Not B09 '+id)
 return makers[id]()
}
