import fs from 'node:fs'
import path from 'node:path'
import puppeteer from '/tmp/ste3d/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js'

const sourceDir = path.dirname(new URL(import.meta.url).pathname)
const out = path.resolve(sourceDir, '..')
const models = path.join(out,'models'), lists=path.join(out,'images/list-256'), details=path.join(out,'images/detail-768')
for(const p of [models,lists,details]) fs.mkdirSync(p,{recursive:true})
const previous='/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/xingya-collection-3d-v1.1/models'
const ids=['his-001','his-002','his-003','his-004','his-005','his-006','his-009','his-011','his-014','his-018']
const previousName={'his-005':'bamboo','his-009':'compass'}
const browser=await puppeteer.launch({executablePath:'/opt/google/chrome/chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const page=await browser.newPage();await page.setViewport({width:900,height:900,deviceScaleFactor:1})
page.on('console',m=>console.log('browser:',m.type(),m.text()))
page.on('pageerror',e=>console.error('PAGEERROR',e.message))
await page.goto('file://'+path.join(sourceDir,'render.html'),{waitUntil:'load',timeout:120000})
await page.waitForFunction('window.__ready===true',{timeout:120000})
const records=[]
for(const id of ids) {
  const old=previousName[id]?fs.readFileSync(path.join(previous,previousName[id]+'.glb')).toString('base64'):null
  console.log('producing',id)
  const data=await page.evaluate(async (id,old)=>await window.produceOne(id,old),id,old)
  fs.writeFileSync(path.join(models,id+'.glb'),Buffer.from(data.glb,'base64'))
  fs.writeFileSync(path.join(lists,id+'.webp'),Buffer.from(data.list,'base64'))
  fs.writeFileSync(path.join(details,id+'.webp'),Buffer.from(data.detail,'base64'))
  const {glb,list,detail,...meta}=data
  records.push(meta)
  console.log(id,meta.metrics)
}
fs.writeFileSync(path.join(out,'generation-records.json'),JSON.stringify(records,null,2))
await browser.close()
console.log('done',out)
