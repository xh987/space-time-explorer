/* B10 · 化学011–020。静态教学器具与工业/历史藏品；不使用旧藏品PNG。 */
import * as THREE from 'three'
import { add, box, cylinder as rawCylinder, torus, tube, extrudedShape } from './model-factory.mjs'

function mat(color,roughness=.82,metalness=0,extra={}){return new THREE.MeshStandardMaterial({color,roughness,metalness,...extra})}
const M={
 glass:mat(0xb8dadd,.18,.02,{transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide}),
 glassEdge:mat(0x82adb5,.26,.06,{transparent:true,opacity:.52,depthWrite:false}),
 liquidBlue:mat(0x4e8fbd,.34,.02,{transparent:true,opacity:.72}),
 liquidGreen:mat(0x79ad72,.38,.02,{transparent:true,opacity:.74}),
 liquidPurple:mat(0x8263a9,.32,.04,{transparent:true,opacity:.78}),
 water:mat(0x6ca9bd,.28,.02,{transparent:true,opacity:.48}),
 paper:mat(0xefe8d3,.95),paperShade:mat(0xcfc5aa,.96),
 wood:mat(0x8a6039,.86),woodDark:mat(0x5c422b,.92),
 metal:mat(0x87938f,.4,.48),metalLight:mat(0xb8c0b7,.34,.55),metalDark:mat(0x4f5b58,.5,.45),
 gold:mat(0xc49a45,.34,.58),goldDark:mat(0x80602d,.46,.48),
 purple:mat(0x8065a2,.72),purpleDark:mat(0x57456e,.8),blue:mat(0x527fa9,.72),green:mat(0x7b9e62,.78),
 red:mat(0xb45749,.8),charcoal:mat(0x303938,.9),rubber:mat(0x3e4845,.88),
 stone:mat(0x777b72,.94,0,{flatShading:true}),
 atomC:mat(0x46545a,.52,.08),atomBlue:mat(0x5487b9,.46,.05),atomPurple:mat(0x9070b1,.48,.04),atomGreen:mat(0x83a958,.52,.03),atomPale:mat(0xd4e2dc,.48,.02),
 amber:mat(0x8a5b32,.25,.03,{transparent:true,opacity:.78,roughness:.24}),
 flame:mat(0xe7a044,.5,0,{emissive:0x8a4b10,emissiveIntensity:.12})
}
function sphere(g,r,m,x,y,z,s=[1,1,1],seg=18){return add(g,new THREE.SphereGeometry(r,seg,Math.max(10,seg/2)),m,[x,y,z],[0,0,0],s)}
function cyl(g,rt,rb,h,m,x,y,z,seg=24,rx=0,ry=0,rz=0,open=false){return add(g,new THREE.CylinderGeometry(rt,rb,h,seg,1,open),m,[x,y,z],[rx,ry,rz])}
function rod(g,a,b,r,m,seg=10){const s=new THREE.Vector3(...a),e=new THREE.Vector3(...b),d=e.clone().sub(s),len=d.length();if(len<1e-5)throw new Error('zero rod');const p=s.clone().add(e).multiplyScalar(.5),mesh=cyl(g,r,r*.96,len,m,p.x,p.y,p.z,seg);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return mesh}
function lathe(g,pts,m,seg=36){return add(g,new THREE.LatheGeometry(pts.map(([x,y])=>new THREE.Vector2(x,y)),seg),m)}
function curve(g,pts,r,m,seg=32,rad=8){return tube(g,pts,r,m,seg,rad)}
function canvasMat(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');draw(ctx,w,h);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return new THREE.MeshStandardMaterial({map:tex,transparent:true,roughness:.88,depthWrite:false,side:THREE.DoubleSide})}
function label(g,w,h,x,y,z,texW,texH,draw,rot=[0,0,0]){return add(g,new THREE.PlaneGeometry(w,h),canvasMat(texW,texH,draw),[x,y,z],rot)}
function chineseLabel(text,sub='',fg='#385552'){return (ctx,w,h)=>{ctx.clearRect(0,0,w,h);ctx.fillStyle='#ece7d7';ctx.fillRect(0,0,w,h);ctx.strokeStyle='rgba(72,83,73,.28)';ctx.lineWidth=8;ctx.strokeRect(6,6,w-12,h-12);ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`700 ${Math.round(h*.40)}px "Noto Sans CJK SC","PingFang SC",sans-serif`;ctx.fillText(text,w/2,sub?h*.40:h*.53);if(sub){ctx.font=`500 ${Math.round(h*.17)}px "Noto Sans CJK SC",sans-serif`;ctx.fillText(sub,w/2,h*.75)}}}

function molecular(){
 const g=new THREE.Group()
 const center=[0,0,0],atoms=[[-.78,-.42,.08,.34,M.atomBlue],[.78,-.40,.02,.34,M.atomGreen],[.04,.82,-.05,.32,M.atomPurple],[-.05,-.02,.65,.25,M.atomPale]]
 for(const [x,y,z,r,m] of atoms){rod(g,[0,0,0],[x*.82,y*.82,z*.82],.085,M.metalDark,12);sphere(g,r,m,x,y,z,[1,1,1],20)}
 sphere(g,.31,M.atomC,0,0,0,[1,1,1],20)
 // 小型连接环强调球杆模型，不写元素符号或分子式。
 torus(g,.34,.025,M.metalLight,0,0,-.02,[0,0,0],6,24)
 return g
}

function electrolysis(){
 const g=new THREE.Group()
 box(g,1.70,.14,1.12,M.metalDark,0,-1.08,0,.04)
 box(g,1.54,.86,1.00,M.glass,0,-.57,0,.035)
 box(g,1.40,.53,.86,M.water,0,-.68,0,.025)
 for(const x of [-.43,.43]){
  rod(g,[x,-.83,0],[x,.58,0],.055,x<0?M.charcoal:M.metalLight,10)
  box(g,.20,.16,.20,M.rubber,x,.53,0,.025)
  curve(g,[[x,.60,0],[x,.98,0],[x*.55,1.10,-.18],[x*.32,.86,-.35]],.026,M.rubber,24,6)
  for(let i=0;i<3;i++)sphere(g,.035+i*.006,M.bubble||M.glassEdge,x+(i-1)*.075,-.38+i*.14,.27,[1,1,.55],8)
 }
 box(g,.86,.36,.48,M.metalDark,0,.87,-.38,.045)
 label(g,.64,.20,0,.88,-.132,512,160,(ctx,w,h)=>{ctx.fillStyle='#dce4dc';ctx.fillRect(0,0,w,h);ctx.fillStyle='#344541';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`700 ${h*.42}px sans-serif`;ctx.fillText('DC  +  −',w/2,h*.53)})
 return g
}

function distillation(){
 const g=new THREE.Group()
 box(g,2.18,.13,.92,M.metalDark,0,-1.10,0,.035)
 // 左侧圆底烧瓶与瓶颈。
 sphere(g,.48,M.glass,-.68,-.55,.05,[1,.90,1],24)
 cyl(g,.14,.16,.66,M.glass,-.68,.08,.05,24)
 cyl(g,.37,.40,.30,M.liquidBlue,-.68,-.76,.05,28)
 torus(g,.15,.025,M.glassEdge,-.68,.42,.05,[Math.PI/2,0,0],8,24)
 // 支架与夹具。
 rod(g,[-.15,-1.03,-.34],[-.15,.85,-.34],.035,M.metalDark)
 rod(g,[-.15,.36,-.34],[-.53,.36,-.02],.030,M.metalDark)
 box(g,.18,.10,.16,M.metal,-.52,.35,.02,.018)
 // 斜置冷凝管与两端接头；内管和外管均为静态几何。
 const a=[-.53,.37,.06],b=[.67,-.02,.12]
 rod(g,a,b,.145,M.glass,20)
 rod(g,[...a],[...b],.055,M.glassEdge,12)
 for(const t of [.04,.94]){
  const p=a.map((v,i)=>v+(b[i]-a[i])*t)
  sphere(g,.16,M.glassEdge,...p,[1,.55,1],14)
 }
 curve(g,[[.67,-.02,.12],[.88,-.12,.16],[.88,-.35,.16]],.055,M.glassEdge,18,8)
 // 右侧接收瓶。
 cyl(g,.31,.25,.54,M.glass,.91,-.73,.16,28)
 cyl(g,.14,.15,.30,M.glass,.91,-.34,.16,22)
 torus(g,.15,.022,M.glassEdge,.91,-.18,.16,[Math.PI/2,0,0],8,24)
 cyl(g,.25,.23,.18,M.liquidGreen,.91,-.91,.16,24)
 return g
}

function balance(){
 const g=new THREE.Group()
 box(g,1.62,.18,.84,M.purpleDark,0,-1.02,0,.06)
 box(g,1.30,.10,.64,M.goldDark,0,-.88,0,.035)
 cyl(g,.11,.15,1.20,M.metal,0,-.28,0,18)
 box(g,1.78,.09,.12,M.gold,0,.35,0,.025)
 sphere(g,.14,M.gold,0,.43,0,[1,1,1],16)
 rod(g,[0,.34,.04],[0,.08,.28],.025,M.goldDark,8)
 for(const x of [-.73,.73]){
  rod(g,[x,.34,0],[x,.12,0],.022,M.metalDark,8)
  for(const z of [-.25,.25])rod(g,[x,.14,0],[x,.02,z],.014,M.metalDark,6)
  cyl(g,.34,.25,.09,M.gold,x,-.02,0,28)
  torus(g,.33,.025,M.goldLight||M.gold,x,.03,0,[Math.PI/2,0,0],8,28)
 }
 // 两个不同大小的砝码放在底座前侧，保持工具组完整。
 for(const [x,z,r,h] of [[-.36,.34,.14,.25],[.34,.35,.105,.20]]){
  cyl(g,r*.82,r,h,M.metalDark,x,-.73,z,18)
  cyl(g,r*.42,r*.48,.09,M.metal,x,-.56,z,14)
 }
 return g
}

function reagentBottle(){
 const g=new THREE.Group()
 const shell=[[0,-.98],[.40,-.98],[.49,-.90],[.51,-.74],[.51,.48],[.45,.62],[.28,.72],[.25,.91],[.29,.96],[.29,1.03],[.21,1.03],[.20,.94],[.21,.70],[.38,.58],[.43,.46],[.43,-.73],[.38,-.89],[0,-.91]]
 lathe(g,shell,M.amber,36)
 cyl(g,.28,.29,.25,M.glassEdge,0,1.02,0,28)
 torus(g,.27,.025,M.metalDark,0,.91,0,[Math.PI/2,0,0],8,28)
 box(g,.67,.62,.035,M.paper,0,-.15,.493,.035)
 // 标签只有色线，不写药品名、浓度、分子式或危险标识。
 box(g,.43,.045,.012,M.purple,0,-.03,.516,.006)
 box(g,.34,.026,.012,M.paperShade,0,-.18,.516,.004)
 box(g,.27,.026,.012,M.paperShade,0,-.27,.516,.004)
 return g
}

function combustionSpoon(){
 const g=new THREE.Group()
 rod(g,[-.83,-1.00,-.10],[.58,.77,.06],.045,M.metalDark,10)
 rod(g,[-.83,-1.00,-.10],[-.66,-.79,-.08],.067,M.wood,10)
 const center=[.61,.80,.06]
 cyl(g,.28,.18,.10,M.metalLight,...center,28)
 torus(g,.27,.026,M.metal,...[.61,.86,.06],[Math.PI/2,0,0],8,28)
 sphere(g,.13,M.charcoal,.61,.88,.06,[1,.45,1],12)
 // 无火焰；仅保留少量未点燃固体，不表示可燃或危险配方。
 return g
}

function filtration(){
 const g=new THREE.Group()
 box(g,1.55,.12,.86,M.metalDark,0,-1.08,0,.035)
 rod(g,[-.62,-1.02,-.30],[-.62,.94,-.30],.035,M.metalDark)
 rod(g,[-.62,.58,-.30],[-.12,.58,-.06],.030,M.metalDark)
 torus(g,.58,.032,M.metal,-.02,.55,0,[Math.PI/2,0,0],8,36)
 // 锥形漏斗、滤纸和短颈。
 const cone=new THREE.CylinderGeometry(.57,.12,.62,36,1,true)
 add(g,cone,M.glass,[0,.25,0])
 torus(g,.56,.026,M.glassEdge,0,.56,0,[Math.PI/2,0,0],8,36)
 add(g,new THREE.ConeGeometry(.49,.50,32,1,true),M.paper,[0,.28,0])
 cyl(g,.10,.11,.36,M.glass,0,-.22,0,20)
 cyl(g,.43,.35,.60,M.glass,.10,-.76,.08,30)
 cyl(g,.36,.31,.25,M.water,.10,-.91,.08,28)
 torus(g,.42,.023,M.glassEdge,.10,-.45,.08,[Math.PI/2,0,0],8,30)
 // 漏斗颈末端的一滴液体，无具体滤液或物质名称。
 sphere(g,.075,M.water,0,-.46,.02,[.75,1.25,.75],12)
 return g
}

function periodicBoard(){
 const g=new THREE.Group()
 box(g,1.94,1.54,.13,M.woodDark,0,.03,0,.055)
 box(g,1.80,1.40,.035,M.paper,0,.03,.079,.025)
 label(g,1.70,1.30,0,.03,.101,1024,768,(ctx,w,h)=>{
  ctx.fillStyle='#ece6d4';ctx.fillRect(0,0,w,h)
  ctx.fillStyle='#3f514b';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font=`700 ${Math.round(h*.085)}px "Noto Serif CJK SC","Noto Sans CJK SC",serif`
  ctx.fillText('门捷列夫周期表',w/2,h*.09)
  ctx.font=`500 ${Math.round(h*.032)}px "Noto Sans CJK SC",sans-serif`
  ctx.fillText('早期表格 · 教学示意（非1869年原件复刻）',w/2,h*.155)
  const cols=9,rows=5,x0=w*.075,y0=h*.22,cw=w*.85/cols,ch=h*.125
  const colors=['#9fb9c2','#b6c49b','#c4acc6','#d2bd8c']
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   // 留出少量空位，表现早期表格中的待补位置；不填写虚构元素数据。
   if((r===0&&c>7)||(r===4&&c>6))continue
   ctx.fillStyle=colors[(r+c)%colors.length];ctx.globalAlpha=.72
   ctx.fillRect(x0+c*cw+3,y0+r*ch+3,cw-6,ch-6);ctx.globalAlpha=1
   ctx.strokeStyle='rgba(63,81,75,.35)';ctx.lineWidth=2;ctx.strokeRect(x0+c*cw+3,y0+r*ch+3,cw-6,ch-6)
   ctx.fillStyle='rgba(53,68,62,.68)';ctx.font=`600 ${Math.round(ch*.28)}px sans-serif`
   ctx.fillText((r+c)%7===0?'?':'·',x0+(c+.5)*cw,y0+(r+.52)*ch)
  }
  ctx.font=`500 ${Math.round(h*.027)}px "Noto Sans CJK SC",sans-serif`;ctx.fillStyle='#6b6b5e'
  ctx.fillText('色块与空位仅用于展示表格结构，不提供元素位置或数据',w/2,h*.94)
 })
 for(const x of [-.70,.70]){
  rod(g,[x,-.68,-.02],[x,-.98,-.02],.055,M.goldDark)
  box(g,.38,.09,.46,M.woodDark,x,-1.02,.04,.025)
 }
 return g
}

function sodaWorks(){
 const g=new THREE.Group()
 box(g,2.00,.16,1.20,M.stone,0,-1.04,0,.045)
 box(g,1.82,.08,1.04,M.goldDark,0,-.91,0,.025)
 box(g,1.12,.28,.12,M.metalDark,0,-1.01,.55,.025)
 const towers=[[-.60,-.28,.25,-.86,1.42,M.blue],[.02,-.12,.29,-.86,1.72,M.purple],[.65,-.34,.22,-.86,1.22,M.green]]
 for(const [x,z,r,bottom,h,m] of towers){
  const y=bottom+h/2
  cyl(g,r,r*.92,h,m,x,y,z,24)
  cyl(g,r*1.04,r*1.04,.09,M.metalDark,x,y+h/2,z,24)
  cyl(g,r*.72,r*.72,.12,M.metal,x,y+h/2+.09,z,20)
  for(const yy of [y-h*.25,y+h*.18])torus(g,r*1.01,.018,M.metalLight,x,yy,z,[Math.PI/2,0,0],6,24)
 }
 // 连接管、储罐和厂房体块概括制碱工艺场景，不表示精确流程。
 curve(g,[[-.60,.30,-.28],[-.60,.63,-.28],[-.10,.63,-.28],[-.10,.52,-.12]],.045,M.metalLight,24,8)
 curve(g,[[.02,.61,-.12],[.02,.83,-.12],[.65,.83,-.34],[.65,.30,-.34]],.045,M.metalLight,28,8)
 box(g,.54,.58,.56,M.metal,-.20,-.60,.34,.04)
 cyl(g,.23,.23,.56,M.metalDark,.48,-.61,.34,20,0,0,Math.PI/2)
 label(g,1.02,.22,0,-1.01,.616,512,128,chineseLabel('侯氏制碱','民族工业装置示意','#4c4432'))
 return g
}

function alchemyFlask(){
 const g=new THREE.Group()
 // 低矮金色支座承托圆底瓶，不添加粒子或动画。
 torus(g,.48,.055,M.goldDark,0,-.79,0,[Math.PI/2,0,0],10,36)
 for(let i=0;i<3;i++){const a=i*Math.PI*2/3;rod(g,[Math.cos(a)*.40,-.82,Math.sin(a)*.40],[Math.cos(a)*.48,-1.06,Math.sin(a)*.48],.045,M.goldDark,8)}
 sphere(g,.65,M.glass,0,-.22,0,[1,1,1],28)
 cyl(g,.19,.22,.72,M.glass,0,.57,0,26)
 torus(g,.21,.035,M.gold,0,.95,0,[Math.PI/2,0,0],8,28)
 cyl(g,.24,.24,.15,M.goldDark,0,1.04,0,20)
 sphere(g,.10,M.gold,0,1.16,0,[1,.8,1],14)
 sphere(g,.56,M.liquidPurple,0,-.36,0,[1,.72,1],24)
 cyl(g,.50,.50,.20,M.liquidPurple,0,-.20,0,26)
 // 金色环饰和两颗静态星芒，强化神话藏品而非真实实验器皿。
 torus(g,.65,.025,M.gold,0,-.20,0,[Math.PI/2,0,0],8,40)
 for(const [x,y,z,s] of [[-.40,.04,.51,.11],[.38,-.44,.47,.075]]){
  const shape=new THREE.Shape();shape.moveTo(0,s);shape.lineTo(s*.28,s*.28);shape.lineTo(s,0);shape.lineTo(s*.28,-s*.28);shape.lineTo(0,-s);shape.lineTo(-s*.28,-s*.28);shape.lineTo(-s,0);shape.lineTo(-s*.28,s*.28);shape.closePath()
  add(g,extrudedShape(shape,.025,M.gold,.006,4),M.gold,[x,y,z])
 }
 return g
}

export const B10_NAMES={
 'che-011':'分子模型','che-012':'电解装置','che-013':'蒸馏装置','che-014':'天平砝码','che-015':'试剂瓶',
 'che-016':'燃烧匙','che-017':'过滤漏斗','che-018':'门捷列夫周期表','che-019':'侯氏制碱模型','che-020':'炼金瓶'
}
export function createB10(id){
 const makers={'che-011':molecular,'che-012':electrolysis,'che-013':distillation,'che-014':balance,'che-015':reagentBottle,'che-016':combustionSpoon,'che-017':filtration,'che-018':periodicBoard,'che-019':sodaWorks,'che-020':alchemyFlask}
 if(!makers[id])throw new Error('Not B10 '+id)
 return makers[id]()
}
