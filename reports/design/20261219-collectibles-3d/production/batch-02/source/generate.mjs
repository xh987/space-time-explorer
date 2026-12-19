import fs from 'node:fs'
import path from 'node:path'
import puppeteer from '/tmp/ste3d/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js'
const sourceDir=path.dirname(new URL(import.meta.url).pathname)
const out=path.resolve(sourceDir,'..')
for(const p of ['models','images/list-256','images/detail-768']) fs.mkdirSync(path.join(out,p),{recursive:true})
const ids=['his-007','his-008','his-010','his-012','his-013','his-015','his-016','his-017','his-019','his-020']
const browser=await puppeteer.launch({executablePath:'/opt/google/chrome/chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const page=await browser.newPage();await page.setViewport({width:900,height:900,deviceScaleFactor:1})
const errors=[]
page.on('console',m=>{if(m.type()==='error')console.log('browser error:',m.text())})
page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)})
await page.goto('file://'+path.join(sourceDir,'render.html'),{waitUntil:'load',timeout:120000})
await page.waitForFunction('window.__ready===true',{timeout:120000})
const records=[]
for(const id of ids) {
 console.log('producing',id)
 const data=await page.evaluate(async id=>await window.produceOne(id),id)
 fs.writeFileSync(path.join(out,'models',id+'.glb'),Buffer.from(data.glb,'base64'))
 fs.writeFileSync(path.join(out,'images/list-256',id+'.webp'),Buffer.from(data.list,'base64'))
 fs.writeFileSync(path.join(out,'images/detail-768',id+'.webp'),Buffer.from(data.detail,'base64'))
 const {glb,list,detail,...meta}=data;records.push(meta)
 console.log(id,meta.metrics.triangles,'tri',meta.camera.distance,'distance')
}
fs.writeFileSync(path.join(out,'generation-records.json'),JSON.stringify(records,null,2))
await browser.close()
if(errors.length) throw new Error(errors.join('\n'))
console.log('done',out)
