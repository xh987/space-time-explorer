import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
window.validateGlb = async function(base64) {
  const binary=atob(base64), bytes=new Uint8Array(binary.length)
  for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i)
  const start=performance.now()
  const gltf=await new Promise((resolve,reject)=>new GLTFLoader().parse(bytes.buffer,'',resolve,reject))
  const parseMs=performance.now()-start
  let triangles=0,meshes=0,primitives=0,materials=new Set()
  const box=new (await import('three')).Box3().setFromObject(gltf.scene)
  gltf.scene.traverse(n=>{
    if(!n.isMesh)return
    meshes++;primitives++
    const g=n.geometry;triangles+=(g.index?g.index.count:g.attributes.position.count)/3
    const ms=Array.isArray(n.material)?n.material:[n.material];ms.forEach(m=>materials.add(m.uuid))
  })
  let rootUserData=null,rootName=null
  gltf.scene.traverse(n=>{if(n.userData?.collectibleId){rootUserData=n.userData;rootName=n.name}})
  return {parseMs:Math.round(parseMs*10)/10,triangles:Math.round(triangles),meshes,primitives,materials:materials.size,userData:rootUserData,rootName,boundsMin:box.min.toArray(),boundsMax:box.max.toArray()}
}
window.__validatorReady=true
