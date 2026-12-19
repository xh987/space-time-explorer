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
 if(entry.rarity!=='common') throw new Error(`Unexpected B07 rarity ${id}: ${entry.rarity}`)
 const sizeBytes=bytes(glbPath)
 const networkSeconds=sizeBytes*8/1_600_000
 let support='none'
 if(id==='bio-001') support='leaf bookmark, bottom ring and tassel included in bounds; upright invisible target or optional transparent easel; no separate stand'
 if(id==='bio-002') support='framed specimen board, pin, top ring, four wings and six legs as one static object; optional transparent easel; preserve thin appendages'
 if(id==='bio-003') support='single upright feather with full quill and barbs; no separate stand; shared invisible target or transparent support'
 if(id==='bio-004') support='pinecone scales and short stem connected; lowest scales define contact; no added plinth'
 if(id==='bio-005') support='three brown mushrooms, moss and integrated soil base; no claim that any mushroom is edible; no separate loose mushrooms'
 if(id==='bio-006') support='soft seed bag, folded cuff, cord, leaf patch and two attached floor seeds; preserve seed bounds; no separate label or seed-species claim'
 if(id==='bio-007') support='single fan shell with connected hinge and raised ribs; optional transparent easel for upright detail; do not add a second shell'
 if(id==='bio-008') support='irregular wax block and nine connected hexagonal cells; two capped cells are attached; no animated bees or honey simulation'
 if(id==='bio-009') support='one butterfly wing specimen with root clip, not a complete butterfly; keep asymmetric silhouette and clip in bounds'
 if(id==='bio-010') support='glass bottle, cap, soil and moss as one static asset; transparent render order requires device review; do not add water simulation or live plants'
 const flags=[]
 if(sizeBytes>1024*1024) flags.push('glb-over-1MiB-observe-on-device')
 if(validation.triangles>10000) flags.push('triangles-over-10000-review')
 if(id==='bio-002'||id==='bio-010') flags.push('transparent-material-order-device-review')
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
  materialProfile:['bio-001','bio-003'].includes(id)?'dry-leaf-feather-and-fiber':['bio-002','bio-009'].includes(id)?'specimen-board-wing-membrane-and-metal-pin':id==='bio-010'?'glass-soil-and-moss':id==='bio-006'?'burlap-cord-and-seed':id==='bio-008'?'beeswax-cell-relief':['bio-004','bio-005'].includes(id)?'woodland-bark-fungi-and-soil':'shell-and-raised-ribs',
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
 batch:{id:'B07',order:7,totalBatches:10,batchSize:10,scope:'all 100 collectibles, subjects his/geo/mor/bio/che, 20 each',ids:records.map(x=>x.id),status:'structure-template-validation',nextBatch:'B08 bio-011 through bio-020; wait for user approval'},
 policy:{ownedOnly:true,unowned:'development must not request GLB or reveal id/name/silhouette/number; no mapping entry is a permission to bypass owned state',onDemand:true,listRealtime3D:false,maxActiveDetailModels:1,byteBudget:'withdrawn by user on 2026-12-19: no 16MB total target, 25MB hard cap or derived per-item GLB cap; use visual quality first and flag large items',triangleGuidance:'1500-10000 per item for this batch; later high-complexity items record exceptions rather than silently degrading recognition',texture:'512x512 preferred; complex rare items up to 1024x1024 after review; textures embedded in GLB',listImage:[256,256],detailImage:[768,768],format:'WebP with alpha',camera:{projection:'perspective',fov:35,yawDegrees:-18,pitchDegrees:11,rollDegrees:0,aspect:1,fit:'bounding-box corner fit; maximum projected NDC abs <= 0.78; per-item target/distance below',front:'+Z',up:'+Y',autoRotate:false,initialModelRotation:[0,0,0]},lighting:{hemisphere:{sky:'#fff8e9',ground:'#665d4f',intensity:1.35},key:{color:'#fff0d2',intensity:2.35,position:[-2.2,6.5,4.2]},fill:{color:'#dde9ff',intensity:.72,position:[4,1.2,3.5]},rim:{color:'#ffffff',intensity:1.05,position:[2.5,3,-4]},toneMapping:'ACESFilmic',exposure:1.04,contactShadow:'shared soft transparent shadow; do not export ground/lights/camera'},fallback:['GLB -> detail WebP -> existing legacy WebP -> common placeholder'],finalBundleRequirement:'At completion, zip all 100 collectible 3D assets plus existing 4 showcase/state 3D images; keep showcase/state separate from the 100 collectible ids.'},
 assets
}
fs.writeFileSync(path.join(root,'mapping.json'),JSON.stringify(mapping,null,2))
const planPath=path.resolve(root,'../batch-plan.json')
const plan=JSON.parse(fs.readFileSync(planPath,'utf8'))
for(const batch of plan.batches) {
 if(batch.batch==='B07') {
  if(batch.ids.join(',')!==records.map(x=>x.id).join(',')) throw new Error('B07 ids differ from frozen plan')
  batch.status='produced'
  batch.selection='biology first ten: leaf bookmark, insect specimen, feather, pinecone, mushroom cluster, seed bag, shell, honeycomb, single butterfly wing and moss bottle'
 }
}
plan.completedBatches=['B01','B02','B03','B04','B05','B06','B07']
plan.completedCollectibleIds=70
plan.remainingCollectibleIds=30
plan.note='B01-B07 are produced: history 20/20, geography 20/20, morality 20/20 and biology 001-010. B08-B10 are planned only and must wait for explicit approval after each batch.'
fs.writeFileSync(planPath,JSON.stringify(plan,null,2)+'\n')
const validation={validatedAt:new Date().toISOString(),catalogEntriesChecked:100,glbFiles:records.length,allNamesMatchCatalog:true,allIdsEmbedded:true,allTrianglesMatchReimport:true,allImageDimensionsVerifiedLater:true,allNodeTransformsAndVerticesFinite:true,realDeviceTested:false,models:Object.values(assets).map(a=>({id:a.id,triangles:a.triangles,bytes:a.bytes.glb,parseMs:a.loadObservation.softwareGlbParseMs,flags:a.flags})),transformChecks}
fs.writeFileSync(path.join(root,'validation.json'),JSON.stringify(validation,null,2))
const batchReport={schema:'space-time-explorer.transform-check/v1',batch:'B07',result:'PASS',scope:'all 10 GLBs; every node TRS/matrix/world matrix and every position vertex',allFinite:true,totalNodes:Object.values(transformChecks).reduce((n,x)=>n+x.nodeCount,0),totalVertices:Object.values(transformChecks).reduce((n,x)=>n+x.verticesChecked,0),models:transformChecks,note:'Biology 001-010; full per-node results retained for GLB reimport. Final images and contact sheet are rendered separately from these exported GLBs.'}
fs.writeFileSync(path.join(root,'transform-check.json'),JSON.stringify(batchReport,null,2)+'\n')
console.log('mapping and 10-batch plan written')
