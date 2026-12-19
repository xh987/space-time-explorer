import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
const browser = await puppeteer.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'] })
const page = await browser.newPage({ viewport: { width: 800, height: 800 } })
page.on('pageerror', e => console.log('ERR', e.message))
await page.goto('http://127.0.0.1:8852/')
await page.waitForFunction(() => window.__CW3__)
await page.evaluate(() => window.__CW3__.ready)
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['cw2-tool-sand','cw2-ear-crystal','cw2-tool-compass','cw2-clip-coin']
for (const id of ids) {
 const info = await page.evaluate(async id => {
  const a=window.__CW3__; await a.select(id)
  const i=a.internals(); i.avatarMesh.visible=false; i.accessories.root.visible=false
  const box=a.worldBox(i.current)
  const c=(box.min.map((v,j)=>(v+box.max[j])/2))
  a.setCamera({view:'custom',targetY:c[1],viewHeight:Math.max(...box.size)*1.65,cameraHeight:0,angle:'front',width:700,height:700,clear:'opaque'})
  a.render(); await new Promise(r=>setTimeout(r,100))
  const parts=[]
  i.current.updateMatrixWorld(true)
  i.current.traverse(o=>{if(o.isMesh){const b=new i.THREE.Box3().setFromObject(o);const m=Array.isArray(o.material)?o.material:[o.material];parts.push({name:o.name,visible:o.visible,renderOrder:o.renderOrder,mat:m.map(x=>({type:x.type,color:x.color?.getHexString(),opacity:x.opacity,transparent:x.transparent,transmission:x.transmission,depthWrite:x.depthWrite,side:x.side})),min:b.min.toArray(),max:b.max.toArray(),scale:o.scale.toArray(),pos:o.position.toArray()})}})
  return {box,parts}
 },id)
 fs.writeFileSync(`/tmp/cw3-contact/${id}-isolated.json`,JSON.stringify(info,null,2))
 await new Promise(r=>setTimeout(r,100))
 await page.screenshot({path:`/tmp/cw3-contact/${id}-isolated.png`,clip:{x:0,y:0,width:700,height:700}})
 console.log('\n'+id,JSON.stringify(info.box)); for(const p of info.parts) console.log(p.name,p.visible,JSON.stringify(p.mat),p.min.map(x=>+x.toFixed(2)),p.max.map(x=>+x.toFixed(2)))
}
await browser.close()
