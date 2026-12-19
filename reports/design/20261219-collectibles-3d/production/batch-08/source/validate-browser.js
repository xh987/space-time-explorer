import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as THREE from 'three'
window.validateGlb = async function(base64) {
  const binary=atob(base64), bytes=new Uint8Array(binary.length)
  for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i)
  const start=performance.now()
  const gltf=await new Promise((resolve,reject)=>new GLTFLoader().parse(bytes.buffer,'',resolve,reject))
  const parseMs=performance.now()-start
  let triangles=0,meshes=0,primitives=0,materials=new Set(),vertices=0
  const transformNodes=[]
  gltf.scene.updateMatrixWorld(true)
  gltf.scene.traverse(n=>{
    const trs=[...n.position.toArray(),...n.scale.toArray(),...n.quaternion.toArray()]
    const matrix=n.matrix.elements,world=n.matrixWorld.elements
    const finite=[...trs,...matrix,...world].every(Number.isFinite)
    if(!finite) throw new Error(`non-finite node transform ${n.name||n.type}`)
    transformNodes.push({name:n.name||'',type:n.type,finite,position:n.position.toArray().map(x=>Math.round(x*100000)/100000),scale:n.scale.toArray().map(x=>Math.round(x*100000)/100000)})
    if(!n.isMesh)return
    meshes++;primitives++
    const g=n.geometry;triangles+=(g.index?g.index.count:g.attributes.position.count)/3
    const p=g.attributes.position;vertices+=p.count
    if(!p||p.count===0) throw new Error(`missing positions ${n.name}`)
    for(let i=0;i<p.count;i++) if(!Number.isFinite(p.getX(i))||!Number.isFinite(p.getY(i))||!Number.isFinite(p.getZ(i))) throw new Error(`non-finite vertex ${n.name||n.uuid} at ${i}`)
    const ms=Array.isArray(n.material)?n.material:[n.material];ms.forEach(m=>materials.add(m.uuid))
  })
  const box=new THREE.Box3().setFromObject(gltf.scene)
  if(box.isEmpty()||![...box.min.toArray(),...box.max.toArray()].every(Number.isFinite)) throw new Error('invalid GLB bounds')
  let rootUserData=null,rootName=null
  gltf.scene.traverse(n=>{if(n.userData?.collectibleId){rootUserData=n.userData;rootName=n.name}})
  return {parseMs:Math.round(parseMs*10)/10,triangles:Math.round(triangles),meshes,primitives,vertices,materials:materials.size,userData:rootUserData,rootName,boundsMin:box.min.toArray(),boundsMax:box.max.toArray(),transformCheck:{allFinite:true,nodeCount:transformNodes.length,nodes:transformNodes}}
}
window.__validatorReady=true
