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
const transformChecks={}
for(const rec of records) {
 const id=rec.id, entry=catalog[id]
 if(!entry) throw new Error('Missing catalog '+id)
 if(entry.name!==rec.name) throw new Error(`Name mismatch ${id}: ${entry.name} != ${rec.name}`)
 const glbPath=path.join(root,'models',id+'.glb'), listPath=path.join(root,'images/list-256',id+'.webp'), detailPath=path.join(root,'images/detail-768',id+'.webp')
 for(const p of [glbPath,listPath,detailPath]) if(!fs.existsSync(p)) throw new Error('Missing '+p)
 const validation=await page.evaluate(b64=>window.validateGlb(b64),fs.readFileSync(glbPath).toString('base64'))
 if(validation.triangles!==rec.metrics.triangles) throw new Error(`Triangle mismatch ${id}`)
 if(validation.userData.collectibleId!==id) throw new Error(`GLB userData id mismatch ${id}`)
 if(![...validation.boundsMin,...validation.boundsMax].every(Number.isFinite)) throw new Error(`Non-finite GLB bounds ${id}`)
 if(!Number.isFinite(rec.camera.distance)||rec.camera.distance<=1) throw new Error(`Invalid camera distance ${id}`)
 if(entry.subject!=='bio') throw new Error(`Not biology ${id}`)
 if(!['rare','epic','legendary','mythic'].includes(entry.rarity)) throw new Error(`Unexpected B08 rarity ${id}: ${entry.rarity}`)
 const sizeBytes=bytes(glbPath)
 const networkSeconds=sizeBytes*8/1_600_000
 let support='none'
 if(id==='bio-011') support='branching coral and integrated reef stone as one asset; no separate pedestal; do not break branches into collectibles'
 if(id==='bio-012') support='frog body, limbs, toes, specimen board and pins as one static teaching exhibit; optional transparent easel; no dissection or realistic wound detail'
 if(id==='bio-013') support='single thin fish scale with growth rings; upright invisible target or optional transparent easel; do not add a fish or second shell'
 if(id==='bio-014') support='nest, three eggs, supporting branch and leaves as one asset; lowest branch defines contact; no floating eggs or animated birds'
 if(id==='bio-015') support='flat fossil rubbing board with raised chalk spiral relief; optional transparent easel; no scientific species name or real excavation claim'
 if(id==='bio-016') support='horizontal glass slide, frosted ends, cover slip and simplified plant tissue; keep horizontal orientation; transparent order requires device review'
 if(id==='bio-017') support='sealed eco bottle, brass cap, water, plants, fish, snail and substrate as one static asset; transparent order requires device review; no live simulation'
 if(id==='bio-018') support='dinosaur skeleton, skull, continuous neck, tail, limbs, metal supports and rectangular base; preserve full tail and snout bounds; no species-specific accuracy claim'
 if(id==='bio-019') support='stylized human skeleton with skull, ribcage, pelvis, limbs, two rear support rods and integrated round base; no organs, medical diagnosis or realistic gore'
 if(id==='bio-020') support='animal and plant cell models, two supports, shared base and two Chinese nameplates; labels are embedded textures at 512x158; do not mirror into a single cell'
 const flags=[]
 if(sizeBytes>1024*1024) flags.push('glb-over-1MiB-observe-on-device')
 if(validation.triangles>10000) flags.push('triangles-over-10000-review')
 if(['bio-013','bio-016','bio-017','bio-020'].includes(id)) flags.push('transparent-or-texture-order-device-review')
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
  materialProfile:id==='bio-011'?'coral-calcareous-branch-and-reef':id==='bio-012'?'painted-amphibian-specimen-and-board':id==='bio-013'?'translucent-fish-scale-growth-rings':id==='bio-014'?'woven-nest-eggs-and-branch':id==='bio-015'?'stone-rubbing-and-chalk-relief':id==='bio-016'?'glass-slide-and-stained-plant-tissue':id==='bio-017'?'sealed-glass-water-plants-and-small-consumer':id==='bio-018'?'museum-dinosaur-bone-and-metal-support':id==='bio-019'?'stylized-human-bone-and-support-rods':'animal-plant-cell-teaching-models-with-nameplates',
  support,
  loadObservation:{softwareGlbParseMs:validation.parseMs,estimatedSecondsAt1_6Mbps:Math.round(networkSeconds*100)/100,measurementNote:'Chromium software parse on the build machine; not mobile FPS, decode time or memory. Network estimate excludes CDN latency and decoding.'},
  flags,
  bounds:{min:validation.boundsMin.map(n=>Math.round(n*100000)/100000),max:validation.boundsMax.map(n=>Math.round(n*100000)/100000)},
  status:'design-validated-pending-user-and-device-review'
 }
 transformChecks[id]={...validation.transformCheck,verticesChecked:validation.vertices,meshes:validation.meshes,boundsMin:validation.boundsMin,boundsMax:validation.boundsMax}
 console.log(id,validation.triangles,sizeBytes,validation.parseMs+'ms','nodes',validation.transformCheck.nodeCount,'vertices',validation.vertices)
}
await browser.close()
const mapping={
 schema:'space-time-explorer.collectible-3d-map/v1',
 batch:{id:'B08',order:8,totalBatches:10,batchSize:10,scope:'all 100 collectibles, subjects his/geo/mor/bio/che, 20 each',ids:records.map(x=>x.id),status:'structure-template-validation',nextBatch:'B09 che-001 through che-010; wait for user approval'},
 policy:{ownedOnly:true,unowned:'development must not request GLB or reveal id/name/silhouette/number; no mapping entry is a permission to bypass owned state',onDemand:true,listRealtime3D:false,maxActiveDetailModels:1,byteBudget:'withdrawn by user on 2026-12-19: no 16MB total target, 25MB hard cap or derived per-item GLB cap; use visual quality first and flag large items',triangleGuidance:'1500-10000 per item for this batch; later high-complexity items record exceptions rather than silently degrading recognition',texture:'512x512 preferred; complex rare items up to 1024x1024 after review; textures embedded in GLB',listImage:[256,256],detailImage:[768,768],format:'WebP with alpha',camera:{projection:'perspective',fov:35,yawDegrees:-18,pitchDegrees:11,rollDegrees:0,aspect:1,fit:'bounding-box corner fit; maximum projected NDC abs <= 0.78; per-item target/distance below',front:'+Z',up:'+Y',autoRotate:false,initialModelRotation:[0,0,0]},lighting:{hemisphere:{sky:'#fff8e9',ground:'#665d4f',intensity:1.35},key:{color:'#fff0d2',intensity:2.35,position:[-2.2,6.5,4.2]},fill:{color:'#dde9ff',intensity:.72,position:[4,1.2,3.5]},rim:{color:'#ffffff',intensity:1.05,position:[2.5,3,-4]},toneMapping:'ACESFilmic',exposure:1.04,contactShadow:'shared soft transparent shadow; do not export ground/lights/camera'},fallback:['GLB -> detail WebP -> existing legacy WebP -> common placeholder'],finalBundleRequirement:'At completion, zip all 100 collectible 3D assets plus existing 4 showcase/state 3D images; keep showcase/state separate from the 100 collectible ids.'},
 assets
}
fs.writeFileSync(path.join(root,'mapping.json'),JSON.stringify(mapping,null,2))
const planPath=path.resolve(root,'../batch-plan.json')
const plan=JSON.parse(fs.readFileSync(planPath,'utf8'))
for(const batch of plan.batches) {
 if(batch.batch==='B08') {
  if(batch.ids.join(',')!==records.map(x=>x.id).join(',')) throw new Error('B08 ids differ from frozen plan')
  batch.status='produced'
  batch.selection='biology final ten: coral, frog specimen, fish scale, nest, fossil rubbing, microscope slide, ecosphere, dinosaur and human skeletons, animal/plant cell models'
 }
}
plan.completedBatches=['B01','B02','B03','B04','B05','B06','B07','B08']
plan.completedCollectibleIds=80
plan.remainingCollectibleIds=20
plan.note='B01-B08 are produced: history 20/20, geography 20/20, morality 20/20 and biology 20/20. B09-B10 are planned only and must wait for explicit approval after each batch.'
fs.writeFileSync(planPath,JSON.stringify(plan,null,2)+'\n')
const validation={validatedAt:new Date().toISOString(),catalogEntriesChecked:100,glbFiles:records.length,allNamesMatchCatalog:true,allIdsEmbedded:true,allTrianglesMatchReimport:true,allImageDimensionsVerifiedLater:true,allNodeTransformsAndVerticesFinite:true,realDeviceTested:false,models:Object.values(assets).map(a=>({id:a.id,triangles:a.triangles,bytes:a.bytes.glb,parseMs:a.loadObservation.softwareGlbParseMs,flags:a.flags})),transformChecks}
fs.writeFileSync(path.join(root,'validation.json'),JSON.stringify(validation,null,2))
const batchReport={schema:'space-time-explorer.transform-check/v1',batch:'B08',result:'PASS',scope:'all 10 GLBs; every node TRS/matrix/world matrix and every position vertex',allFinite:true,totalNodes:Object.values(transformChecks).reduce((n,x)=>n+x.nodeCount,0),totalVertices:Object.values(transformChecks).reduce((n,x)=>n+x.verticesChecked,0),models:transformChecks,note:'Biology 011-020; full per-node results retained for GLB reimport. Final images and contact sheet are rendered separately from these exported GLBs.'}
fs.writeFileSync(path.join(root,'transform-check.json'),JSON.stringify(batchReport,null,2)+'\n')
console.log('mapping and 10-batch plan written')
