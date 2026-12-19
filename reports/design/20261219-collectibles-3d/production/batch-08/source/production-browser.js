import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { normalizeAndMerge, LIGHTS } from './model-factory.mjs'
import { createB08, B08_NAMES as NAMES } from './b08-models.mjs'

const renderer = new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
renderer.setPixelRatio(1)
renderer.setSize(768,768,false)
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.04
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.setClearColor(0x000000,0)

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(35,1,.05,100)
const hemi = new THREE.HemisphereLight(LIGHTS.hemisphere.sky,LIGHTS.hemisphere.ground,LIGHTS.hemisphere.intensity)
scene.add(hemi)
const key = new THREE.DirectionalLight(LIGHTS.key.color,LIGHTS.key.intensity)
key.position.set(-2.2,6.5,4.2);key.castShadow=true
key.shadow.mapSize.set(1024,1024)
key.shadow.camera.left=-3;key.shadow.camera.right=3;key.shadow.camera.top=3;key.shadow.camera.bottom=-3
key.shadow.camera.near=.1;key.shadow.camera.far=15;key.shadow.bias=-.0008
scene.add(key)
const fill = new THREE.DirectionalLight(LIGHTS.fill.color,LIGHTS.fill.intensity);fill.position.set(...LIGHTS.fill.position);scene.add(fill)
const rim = new THREE.DirectionalLight(LIGHTS.rim.color,LIGHTS.rim.intensity);rim.position.set(...LIGHTS.rim.position);scene.add(rim)
const ground = new THREE.Mesh(new THREE.PlaneGeometry(20,20),new THREE.ShadowMaterial({color:0x493b2a,opacity:.15}))
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground)

let active = null
function clearModel() {
  if(active) {
    scene.remove(active)
    active.traverse(n=>{
      if(n.isMesh) {
        n.geometry?.dispose()
        const mats=Array.isArray(n.material)?n.material:[n.material]
        mats.forEach(m=>{m.map?.dispose();m.dispose()})
      }
    })
  }
  active=null
}

async function loadExisting(base64) {
  const binary=atob(base64), bytes=new Uint8Array(binary.length)
  for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i)
  const buffer=bytes.buffer
  return await new Promise((resolve,reject)=>new GLTFLoader().parse(buffer,'',g=>resolve(g.scene),reject))
}

function fitDistance(object, params) {
  const box=new THREE.Box3().setFromObject(object)
  const center=box.getCenter(new THREE.Vector3())
  const yaw=THREE.MathUtils.degToRad(-18),pitch=THREE.MathUtils.degToRad(11)
  const dir=new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).normalize()
  const corners=[]
  for(const x of [box.min.x,box.max.x]) for(const y of [box.min.y,box.max.y]) for(const z of [box.min.z,box.max.z]) corners.push(new THREE.Vector3(x,y,z))
  const project=d=>{
    camera.position.copy(center).addScaledVector(dir,d);camera.lookAt(center);camera.updateMatrixWorld();camera.updateProjectionMatrix()
    let maxAbs=0
    for(const p of corners) {const q=p.clone().project(camera);maxAbs=Math.max(maxAbs,Math.abs(q.x),Math.abs(q.y))}
    return maxAbs
  }
  let low=.2,high=100
  for(let i=0;i<55;i++) {const mid=(low+high)/2;if(project(mid)>.78) low=mid;else high=mid}
  const distance=(low+high)/2
  project(distance)
  return {...params,target:center.toArray().map(round),distance:round(distance),position:camera.position.toArray().map(round),near:.05,far:100,aspect:1,coverage:.78}
}
function round(n){return Math.round(n*100000)/100000}

function capTextureSizes(root,maxSize=512) {
  root.traverse(node=>{
    if(!node.isMesh) return
    const mats=Array.isArray(node.material)?node.material:[node.material]
    for(const mat of mats) {
      const texture=mat.map
      if(!texture?.image) continue
      const w=texture.image.width||texture.image.videoWidth, h=texture.image.height||texture.image.videoHeight
      if(!w||!h||Math.max(w,h)<=maxSize) continue
      const scale=maxSize/Math.max(w,h)
      const canvas=document.createElement('canvas');canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
      const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(texture.image,0,0,canvas.width,canvas.height)
      texture.image=canvas;texture.needsUpdate=true
    }
  })
}

function renderSize(size,quality) {
  const output=document.createElement('canvas');output.width=output.height=size
  const ctx=output.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
  ctx.drawImage(renderer.domElement,0,0,size,size)
  return output.toDataURL('image/webp',quality).split(',')[1]
}

window.produceOne = async function(id,existingBase64=null) {
  clearModel()
  const raw=existingBase64?await loadExisting(existingBase64):createB08(id)
  let normalized
  if(existingBase64) {
    const result=normalizeAndMerge(raw,2.4)
    normalized=result.object
  } else {
    const result=normalizeAndMerge(raw,2.4)
    normalized=result.object || result
  }
  capTextureSizes(normalized,512)
  normalized.name=id
  normalized.userData={collectibleId:id,displayName:NAMES[id],up:'+Y',front:'+Z',batch:'2026-12-b08'}
  active=normalized;scene.add(active)
  const box=new THREE.Box3().setFromObject(active)
  const size=box.getSize(new THREE.Vector3())
  ground.position.y=box.min.y-.018
  key.shadow.camera.left=-Math.max(3,size.x);key.shadow.camera.right=Math.max(3,size.x)
  key.shadow.camera.top=Math.max(3,size.y);key.shadow.camera.bottom=-Math.max(3,size.y)
  key.target.position.copy(box.getCenter(new THREE.Vector3()));scene.add(key.target)
  const cameraParams=fitDistance(active,{fov:35,yawDegrees:-18,pitchDegrees:11,rollDegrees:0})
  if(!Number.isFinite(cameraParams.distance)||cameraParams.distance>12) throw new Error(`abnormal camera fit ${id}: ${cameraParams.distance}`)
  if(size.x>3.2||size.y>2.45||size.z>3.2) throw new Error(`abnormal normalized bounds ${id}: ${size.toArray()}`)
  active.traverse(n=>{
    if(!n.isMesh)return
    for(const v of [...n.position.toArray(),...n.scale.toArray(),...n.quaternion.toArray(),...n.matrixWorld.elements]) if(!Number.isFinite(v)) throw new Error(`non-finite exported node transform ${id}`)
  })
  renderer.render(scene,camera)
  const detail=renderSize(768,.91)
  const list=renderSize(256,.89)
  const glb=await new Promise((resolve,reject)=>new GLTFExporter().parse(active,result=>{
    const bytes=new Uint8Array(result);let binary='';const chunk=0x8000
    for(let i=0;i<bytes.length;i+=chunk) binary+=String.fromCharCode(...bytes.subarray(i,i+chunk))
    resolve(btoa(binary))
  },reject,{binary:true,onlyVisible:true,maxTextureSize:1024}))
  let triangles=0,meshes=0,materials=new Set(),textures=new Set()
  active.traverse(n=>{if(!n.isMesh)return;meshes++;const g=n.geometry;const count=g.index?g.index.count:g.attributes.position.count;triangles+=count/3;const ms=Array.isArray(n.material)?n.material:[n.material];ms.forEach(m=>{materials.add(m.uuid);if(m.map)textures.add(m.map.uuid)})})
  return {id,name:NAMES[id],glb,detail,list,camera:cameraParams,metrics:{triangles:Math.round(triangles),meshes,materials:materials.size,embeddedTextures:textures.size,boundsMin:box.min.toArray().map(round),boundsMax:box.max.toArray().map(round),size:size.toArray().map(round),source:existingBase64?'reused-v1.1':'procedural-b08'}}
}
window.debugB03=function(id){
 function scan(root,label){
  const bad=[]
  root.traverse(n=>{
   if(!n.isMesh)return
   const p=n.geometry.attributes.position
   let nan=0,first=-1
   for(let i=0;i<p.count;i++)if(!Number.isFinite(p.getX(i))||!Number.isFinite(p.getY(i))||!Number.isFinite(p.getZ(i))){nan++;if(first<0)first=i}
   if(nan)bad.push({label,type:n.geometry.type,nan,count:p.count,first,matrix:n.matrixWorld.elements,pos:n.position.toArray(),scale:n.scale.toArray()})
  })
  return bad
 }
 const raw=createB08(id)
 raw.updateMatrixWorld(true)
 const before=scan(raw,'raw')
 const badMatrices=[]
 raw.traverse(n=>{if(n.matrixWorld.elements.some(x=>!Number.isFinite(x)))badMatrices.push({name:n.name,type:n.type,pos:n.position.toArray(),scale:n.scale.toArray(),matrix:n.matrix.elements,world:n.matrixWorld.elements})})
 const rawBox=new THREE.Box3().setFromObject(raw)
 const origApply=THREE.BufferGeometry.prototype.applyMatrix4
 const applyBad=[]
 THREE.BufferGeometry.prototype.applyMatrix4=function(matrix){
  const result=origApply.call(this,matrix)
  const p=this.attributes.position
  let nan=0
  for(let i=0;i<p.count;i++)if(!Number.isFinite(p.getX(i)))nan++
  if(nan)applyBad.push({type:this.type,count:p.count,nan,matrix:matrix.elements.slice(),arrayLength:p.array.length})
  return result
 }
 const norm=normalizeAndMerge(raw,2.4)
 THREE.BufferGeometry.prototype.applyMatrix4=origApply
 const after=scan(norm.object,'merged')
 const box=new THREE.Box3().setFromObject(norm.object)
 return {before,after,badMatrices,rawBox:{min:rawBox.min.toArray(),max:rawBox.max.toArray()},applyBad:applyBad.slice(0,4),box:{min:box.min.toArray(),max:box.max.toArray()},normalizedScale:norm.object.scale.toArray()}
}
window.__ready=true
