import puppeteer from 'puppeteer-core'
const browser=await puppeteer.launch({executablePath:'/opt/google/chrome/chrome',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const page=await browser.newPage(); await page.goto('http://127.0.0.1:8853/'); await page.waitForFunction(()=>window.__CW4__); await page.evaluate(()=>window.__CW4__.ready)
const result=await page.evaluate(()=>{
 const a=window.__CW4__,i=a.internals(); a.clearItem(); i.avatar.updateMatrixWorld(true)
 const meshes=[]
 i.avatar.traverse(o=>{if(o.isMesh){const b=new i.THREE.Box3().setFromObject(o); meshes.push({name:o.name,min:b.min.toArray(),max:b.max.toArray(),verts:o.geometry.attributes.position.count})}})
 const ray=new i.THREE.Raycaster(); const hits=[]
 for(const y of [1.2,1.5,1.8,2.1,2.4,2.6]) for(const x of [0,.25,.4]) {ray.set(new i.THREE.Vector3(x,y,3),new i.THREE.Vector3(0,0,-1));const h=ray.intersectObject(i.avatarMesh,false);if(h.length)hits.push({x,y,z:h[0].point.z})}
 return {box:a.worldBox(i.avatar),meshes,hits}
})
console.log(JSON.stringify(result,null,2)); await browser.close()
