import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import puppeteer from '/tmp/ste3d/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js'

const sourceDir=path.dirname(new URL(import.meta.url).pathname)
const root=path.resolve(sourceDir,'..')
const dataDir=path.resolve(root,'../../../../../src/data')
const collectiblesText=fs.readFileSync(path.join(dataDir,'collectibles.js'),'utf8')
const records=JSON.parse(fs.readFileSync(path.join(root,'generation-records.json'),'utf8'))
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
const bytes=p=>fs.statSync(p).size
const idPattern=/\{ id: '([^']+)', subject: '([^']+)', subjectName: '([^']+)', rarity: '([^']+)', name: '([^']+)', intro: '([^']*)', asset: '([^']+)' \}/g
const catalog={}
for(const match of collectiblesText.matchAll(idPattern)) {
 const [,id,subject,subjectName,rarity,name,intro,asset]=match
 catalog[id]={id,subject,subjectName,rarity,name,intro,legacyAsset:asset}
}
if(Object.keys(catalog).length!==100) throw new Error('Expected 100 catalog entries, got '+Object.keys(catalog).length)
const browser=await puppeteer.launch({executablePath:'/opt/google/chrome/chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const page=await browser.newPage();await page.goto('file://'+path.join(sourceDir,'validate.html'));await page.waitForFunction('window.__validatorReady')
const assets={}
for(const rec of records) {
 const id=rec.id, entry=catalog[id]
 if(!entry) throw new Error('Missing catalog '+id)
 if(entry.name!==rec.name) throw new Error(`Name mismatch ${id}: ${entry.name} != ${rec.name}`)
 const glbPath=path.join(root,'models',id+'.glb'), listPath=path.join(root,'images/list-256',id+'.webp'), detailPath=path.join(root,'images/detail-768',id+'.webp')
 for(const p of [glbPath,listPath,detailPath]) if(!fs.existsSync(p)) throw new Error('Missing '+p)
 const validation=await page.evaluate(b64=>window.validateGlb(b64),fs.readFileSync(glbPath).toString('base64'))
 if(validation.triangles!==rec.metrics.triangles) throw new Error(`Triangle mismatch ${id}`)
 if(validation.userData.collectibleId!==id) throw new Error(`GLB userData id mismatch ${id}`)
 const sizeBytes=bytes(glbPath)
 const networkSeconds=sizeBytes*8/1_600_000
 let support='none'
 if(id==='his-012') support='complete standing general; integrated boots/cape; no separate pedestal'
 if(id==='his-016') support='thin paper sheet; use optional transparent easel or floating detail target; no heavy base'
 if(id==='his-019') support='two wooden rollers and curled paper; no glued pedestal'
 if(id==='his-017') support='medal and ribbon as one object; no stand required'
 if(id==='his-014') support='hull integrated; no separate stand; inspect keel contact at idle'
 if(id==='his-003'||id==='his-004'||id==='his-005'||id==='his-008'||id==='his-013'||id==='his-009') support='flat/upright artifact; use shared invisible target or optional transparent easel; no glued pedestal'
 if(id==='his-006') support='broken lower edge retained; do not add legs'
 const flags=[]
 if(sizeBytes>1024*1024) flags.push('glb-over-1MiB-observe-on-device')
 if(validation.triangles>10000) flags.push('triangles-over-10000-review')
 if(id==='his-016') flags.push('flat-paper-exception-below-1500-triangles-no-extra-subdivision')
 if(id==='his-008') flags.push('flat-porcelain-sherd-double-sided-artwork')
 assets[id]={
  ...entry,
  ownedResourceOnly:true,
  files:{glb:`models/${id}.glb`,list:`images/list-256/${id}.webp`,detail:`images/detail-768/${id}.webp`,legacyFallback:entry.legacyAsset},
  sha256:{glb:sha(glbPath),list:sha(listPath),detail:sha(detailPath)},
  bytes:{glb:sizeBytes,list:bytes(listPath),detail:bytes(detailPath)},
  triangles:validation.triangles,
  meshes:validation.meshes,
  materials:validation.materials,
  embeddedTextures:rec.metrics.embeddedTextures,
  maxTextureSize:512,
  camera:{...rec.camera,modelRoot:'preserve exported root; target and distance are in normalized model units',orbitTarget:rec.camera.target,modelRotation:[0,0,0]},
  materialProfile:['his-010','his-015','his-020'].includes(id)?'painted-metal':id==='his-012'?'general-terracotta-gold-armor':id==='his-008'?'blue-white-porcelain':['his-007','his-016','his-019'].includes(id)?'paper-silk-wood':id==='his-017'?'gold-red-ribbon':'painted-clay',
  support,
  loadObservation:{softwareGlbParseMs:validation.parseMs,estimatedSecondsAt1_6Mbps:Math.round(networkSeconds*100)/100,measurementNote:'Chromium software parse on the build machine; not mobile FPS, decode time or memory. Network estimate excludes CDN latency and decoding.'},
  flags,
  bounds:{min:validation.boundsMin.map(n=>Math.round(n*100000)/100000),max:validation.boundsMax.map(n=>Math.round(n*100000)/100000)},
  status:'design-validated-pending-user-and-device-review'
 }
 console.log(id,validation.triangles,sizeBytes,validation.parseMs+'ms')
}
await browser.close()
const mapping={
 schema:'space-time-explorer.collectible-3d-map/v1',
 batch:{id:'B02',order:2,totalBatches:10,batchSize:10,scope:'all 100 collectibles, subjects his/geo/mor/bio/che, 20 each',ids:records.map(x=>x.id),status:'structure-template-validation',nextBatch:'B03 geo-001 through geo-010; wait for user approval'},
 policy:{ownedOnly:true,unowned:'development must not request GLB or reveal id/name/silhouette/number; no mapping entry is a permission to bypass owned state',onDemand:true,listRealtime3D:false,maxActiveDetailModels:1,byteBudget:'withdrawn by user on 2026-12-19: no 16MB total target, 25MB hard cap or derived per-item GLB cap; use visual quality first and flag large items',triangleGuidance:'1500-10000 per item for this batch; later high-complexity items record exceptions rather than silently degrading recognition',texture:'512x512 preferred; complex rare items up to 1024x1024 after review; textures embedded in GLB',listImage:[256,256],detailImage:[768,768],format:'WebP with alpha',camera:{projection:'perspective',fov:35,yawDegrees:-18,pitchDegrees:11,rollDegrees:0,aspect:1,fit:'bounding-box corner fit; maximum projected NDC abs <= 0.78; per-item target/distance below',front:'+Z',up:'+Y',autoRotate:false,initialModelRotation:[0,0,0]},lighting:{hemisphere:{sky:'#fff8e9',ground:'#665d4f',intensity:1.35},key:{color:'#fff0d2',intensity:2.35,position:[-2.2,6.5,4.2]},fill:{color:'#dde9ff',intensity:.72,position:[4,1.2,3.5]},rim:{color:'#ffffff',intensity:1.05,position:[2.5,3,-4]},toneMapping:'ACESFilmic',exposure:1.04,contactShadow:'shared soft transparent shadow; do not export ground/lights/camera'},fallback:['GLB -> detail WebP -> existing legacy WebP -> common placeholder'],finalBundleRequirement:'At completion, zip all 100 collectible 3D assets plus existing 4 showcase/state 3D images; keep showcase/state separate from the 100 collectible ids.'},
 assets
}
fs.writeFileSync(path.join(root,'mapping.json'),JSON.stringify(mapping,null,2))
const ids=records.map(x=>x.id)
const batches=[]
const remaining=Object.keys(catalog).filter(id=>!ids.includes(id))
batches.push({batch:'B01',subject:'his',ids,selection:'high ownership + recognition + reusable structure; includes reused his-005/009'})
batches.push({batch:'B02',subject:'his',ids:remaining.filter(id=>id.startsWith('his-')),selection:'remaining history; legendary/mythic reserved after templates stable'})
let n=3
for(const subject of ['geo','mor','bio','che']) {
 const list=Object.values(catalog).filter(x=>x.subject===subject).map(x=>x.id)
 batches.push({batch:`B${String(n++).padStart(2,'0')}`,subject,part:1,ids:list.slice(0,10)})
 batches.push({batch:`B${String(n++).padStart(2,'0')}`,subject,part:2,ids:list.slice(10)})
}
fs.writeFileSync(path.resolve(root,'../batch-plan.json'),JSON.stringify({schema:'space-time-explorer.collectible-batch-plan/v1',total:100,batchCount:10,perBatch:10,note:'B01 is produced. B02-B10 are planned only and must wait for explicit approval after each batch.',batches},null,2))
const validation={validatedAt:new Date().toISOString(),catalogEntriesChecked:100,glbFiles:records.length,allNamesMatchCatalog:true,allIdsEmbedded:true,allTrianglesMatchReimport:true,allImageDimensionsVerifiedLater:true,realDeviceTested:false,models:Object.values(assets).map(a=>({id:a.id,triangles:a.triangles,bytes:a.bytes.glb,parseMs:a.loadObservation.softwareGlbParseMs,flags:a.flags}))}
fs.writeFileSync(path.join(root,'validation.json'),JSON.stringify(validation,null,2))
console.log('mapping and 10-batch plan written')
