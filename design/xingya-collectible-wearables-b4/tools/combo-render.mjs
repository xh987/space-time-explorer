import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'qa/combinations')
fs.mkdirSync(OUT, { recursive: true })
const browser = await puppeteer.launch({
  executablePath: '/opt/google/chrome/chrome', headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage']
})
const page = await browser.newPage({ viewport: { width: 760, height: 760 } })
page.on('pageerror', (error) => console.error('PAGEERROR', error.message))
await page.goto('http://127.0.0.1:8853/', { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.__CW4__)
await page.evaluate(() => window.__CW4__.ready)

const combos = [
  { id: 'combo-clip-paperboat-glasses', base: 'cw3-clip-oracle', legacy: ['hat-paper-boat', 'b6-glass-bolt'], camera: 'head', note: 'hairClip + ordinary headwear + glasses; no mask' },
  { id: 'combo-eco-antenna-ear', base: 'cw3-clip-eco', legacy: ['b6-hat-antenna'], camera: 'head', extraEar: true, note: 'hairClip + b6 headwear + shell ears' },
  { id: 'combo-letter-raincloud', base: 'cw3-clip-letter', legacy: ['hat-rain-cloud'], camera: 'head', note: 'left-side letter clip + rain cloud' },
  { id: 'combo-scale-no-glasses', base: 'cw3-mask-scale', legacy: ['b6-glass-bolt'], removeGlasses: true, camera: 'head', note: 'R1 preview: glasses unequipped when mask worn' },
  { id: 'combo-shell-moon-mask-no-glasses', base: 'cw3-ear-shell', legacy: ['b6-mask-moon-blindfold'], camera: 'head', note: 'ear + opaque mask; glasses removed by R1; no mouth/beard in base' },
  { id: 'combo-feather-magnifier', base: 'cw3-hat-feather', legacy: ['hat-magnifier'], sameSlot: true, camera: 'head', note: 'INVALID same-slot pair rendered only as negative control; resolver must keep one headwear' },
  { id: 'combo-diver-hides-clip-ear', base: 'cw3-clip-element', legacy: ['helm-diver'], hideBase: true, camera: 'head', note: 'Diver helmet suppresses clip and clears ear/glasses/mask; not a valid visible combination' },
  { id: 'combo-seedbag-full', base: 'cw3-back-seedbag', camera: 'full', note: 'back with default coat, pants and boots; alternate tops/cape remain untested' },
  { id: 'combo-gavel-full', base: 'cw3-tool-gavel', camera: 'full', note: 'tool with default coat, pants and boots; pencil/other tools same-slot exclusive' }
]

const report = []
for (const combo of combos) {
  const data = await page.evaluate(async (combo) => {
    const api = window.__CW4__
    await api.select(combo.base)
    const i = api.internals()
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
    const loader = new GLTFLoader()
    i.itemRoot.clear()
    const loaded = []
    async function addLegacy(id) {
      const gltf = await loader.loadAsync(`/harness/legacy/${id}.glb`)
      const root = gltf.scene
      root.name = `legacy-${id}`
      const wraps = {
        'hat-paper-boat': [0, 3.1, 0, 0.955],
        'hat-magnifier': [0, 3.1, 0, 0.955],
        'hat-rain-cloud': [0, 3.1, 0, 0.955],
        'hat-moon-cradle': [0, 3.1, 0, 0.955],
        'helm-diver': [0, 3.1, 0, 0.99],
        // b6 GLBs already contain their approved world transform in geometry.
        'b6-hat-antenna': null,
        'b6-glass-bolt': null,
        'b6-mask-moon-blindfold': null
      }
      const wrap = wraps[id]
      if (wrap) {
        const [x, y, z, s] = wrap
        root.position.set(x, y, z)
        root.scale.setScalar(s)
      }
      i.itemRoot.add(root)
      loaded.push(id)
    }
    // Reload the selected b3 item after clearing the preview root.
    const gltf = await loader.loadAsync(`/models/${combo.base}.glb`)
    const current = gltf.scene
    i.itemRoot.add(current)
    i.current = current
    if (combo.hideBase) current.visible = false
    for (const id of combo.legacy || []) {
      if (combo.removeGlasses && id === 'b6-glass-bolt') continue
      await addLegacy(id)
    }
    if (combo.extraEar) {
      const ear = await loader.loadAsync('/models/cw3-ear-shell.glb')
      i.itemRoot.add(ear.scene)
    }
    i.accessories.root.getObjectByName('sprout').visible = !['cw3-hat-feather', 'hat-paper-boat', 'hat-magnifier', 'hat-rain-cloud', 'hat-moon-cradle', 'helm-diver', 'b6-hat-antenna'].some((id) => (combo.legacy || []).includes(id)) && combo.base !== 'cw3-hat-feather'
    api.setCamera({ view: combo.camera, angle: 'front', width: 520, height: 520, clear: 'opaque' })
    api.render()
    await new Promise((resolve) => setTimeout(resolve, 120))
    return { box: api.worldBox(i.itemRoot), loaded }
  }, combo)
  await page.screenshot({ path: path.join(OUT, `${combo.id}.png`), clip: { x: 0, y: 0, width: 520, height: 520 } })
  report.push({ ...combo, ...data })
  console.log('combo', combo.id)
}
fs.writeFileSync(path.join(OUT, 'render-report.json'), JSON.stringify({ generatedAt: new Date().toISOString(), note: 'Representative static model overlays. Invalid/negative controls are labelled. Legacy transforms are design-package wrappers; no production resolver is executed.', report }, null, 2))
await browser.close()
