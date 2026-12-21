import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8')

test('2.1.7 浮动小预览点击打开试穿放大弹层，不再滚回顶部', () => {
  const source = read('src/packageQuiz/companion/companion.vue')
  const floatTag = source.match(/<view v-if="!previewOpen" class="partner-float"[\s\S]*?<\/view>/)?.[0] || ''
  assert.ok(floatTag.includes('@tap="openPreview"'))
  assert.ok(floatTag.includes('data-role="tryon-float"'))
  assert.ok(floatTag.includes('aria-label="放大查看当前试穿"'))
  assert.equal(floatTag.includes('scrollToHero'), false)
  assert.equal(floatTag.includes('回到顶部'), false)
  assert.equal(source.includes('const scrollToHero'), false)
  assert.equal(/window\.scrollTo\(0,\s*0\)/.test(source), false, '不得有把页面送回顶部的逻辑')
})

test('2.1.7 试穿弹层复用当前 look 实时 3D 舞台，开/关保持 scrollY 与筛选/试穿状态', () => {
  const source = read('src/packageQuiz/companion/companion.vue')
  // 弹层结构与关闭入口
  assert.ok(source.includes('v-if="previewOpen" class="partner-preview-mask"'))
  assert.ok(source.includes('class="partner-preview-panel"'))
  assert.ok(source.includes('class="partner-preview-close" @tap="closePreview"'))
  assert.ok(source.includes('当前试穿'))
  assert.ok(source.includes('ref="previewStageRef" class="partner-preview-stage"'))
  // 复用同一个 3D 舞台节点（当前 look / 试穿实时状态），不是静态旧图
  const openFn = source.match(/const openPreview = async \(\) => \{[\s\S]*?\n\}/)?.[0] || ''
  const closeFn = source.match(/const closePreview = \(\) => \{[\s\S]*?\n\}/)?.[0] || ''
  assert.ok(openFn.includes('readScrollY()'))
  assert.ok(openFn.includes('keepScrollY(keepY)'))
  assert.ok(openFn.includes('stage.appendChild(mover)'))
  assert.ok(closeFn.includes('restoreHeroStage()'))
  assert.ok(closeFn.includes('keepScrollY(keepY)'))
  // 不触碰筛选/试穿/存档状态
  for (const fn of [openFn, closeFn]) {
    assert.equal(/tryOnMap|clearTryOn|pickLayer|lookLayers|companionOutfits|saveToStorage|setData/.test(fn), false)
    assert.equal(/scrollTop\s*=|pageScrollTo|scrollToWardrobe/.test(fn), false)
  }
  // 浮窗仍避让 dock，层级别仍低于 dock/弹层
  const floatCss = source.match(/\.partner-float \{[^}]*\}/)?.[0] || ''
  assert.match(floatCss, /z-index:\s*24/)
  assert.match(floatCss, /bottom:\s*calc\(88px/)
  assert.ok(source.includes("document.querySelector('.pw-dock')"))
  assert.ok(source.includes('vh - rect.top + 12'))
  // 商店页仍无浮窗
  assert.equal(read('src/components/PartnerWardrobe.vue').includes('partner-float'), false)
  assert.equal(read('src/pages/profile/profile.vue').includes('partner-float'), false)
})

test('2.1.7 版本四文件统一 2.1.7 / 2030，contentVersion 保持 2026121503', () => {
  const pkg = JSON.parse(read('package.json'))
  const manifest = JSON.parse(read('src/manifest.json'))
  const versionJson = JSON.parse(read('updates/version.json'))
  const gradle = read('android/app/build.gradle')
  assert.equal(pkg.version, '2.1.7')
  assert.equal(manifest.versionName, '2.1.7')
  assert.equal(String(manifest.versionCode), '2030')
  assert.match(gradle, /versionCode\s+2030/)
  assert.match(gradle, /versionName\s+"2\.1\.7"/)
  assert.equal(versionJson.apkVersion, 2030)
  assert.equal(versionJson.apkVersionName, '2.1.7')
  assert.equal(String(manifest.versionCode), '2030')
  assert.equal(versionJson.contentVersion, 2026121503)
})
