import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

const wardrobe = read('src/components/PartnerWardrobe.vue')
const suitPanel = read('src/components/SubjectSuitPanel.vue')
const index = read('src/pages/index/index.vue')

test('QA-B14-01 .pw-action 视觉保持 38px，伪元素把可点击热区补到 44px 且不改布局', () => {
  const action = wardrobe.slice(wardrobe.indexOf('.pw-action {'), wardrobe.indexOf('.pw-action.is-gold'))
  assert.match(action, /position:\s*relative;/)
  assert.match(action, /height:\s*38px;/)
  assert.match(action, /min-height:\s*38px;/)
  assert.match(action, /overflow:\s*visible;/)
  const after = wardrobe.slice(wardrobe.indexOf('.pw-action::after'), wardrobe.indexOf('.pw-action.is-gold'))
  assert.match(after, /content:\s*'';/)
  assert.match(after, /position:\s*absolute;/)
  assert.match(after, /left:\s*0;/)
  assert.match(after, /right:\s*0;/)
  assert.match(after, /top:\s*-3px;/)
  assert.match(after, /height:\s*44px;/)
})

test('QA-B14-02 375 档 .ssp-piece-state / .ssp-reward 抬到 22rpx（11px）；430 不变', () => {
  assert.match(suitPanel, /\.ssp-reward\s*\{[^}]*font-size:\s*21rpx;/)
  assert.match(suitPanel, /\.ssp-piece-state\s*\{[^}]*font-size:\s*20rpx;/)
  const media = suitPanel.slice(suitPanel.indexOf('@media screen and (max-width: 400px)'))
  assert.match(media, /\.ssp-reward,\s*\.ssp-piece-state\s*\{[^}]*font-size:\s*22rpx;/)
})

test('QA-B14-03 375 档「闯关」缩短为“差N关”并保持单行；430 仍显示原“还差N关”', () => {
  assert.match(index, /status:\s*book\.clearedToday \? '今日已闯' : `还差\$\{remaining\}关`/)
  assert.match(index, /statusShort:\s*book\.clearedToday \? '今日已闯' : `差\$\{remaining\}关`/)
  assert.match(index, /class="four-status-full">\{\{ item\.meta \}\} · \{\{ item\.status \}\}/)
  assert.match(index, /class="four-status-short">\{\{ item\.meta \}\} · \{\{ item\.statusShort \|\| item\.status \}\}/)
  assert.match(index, /\.four-status-short\s*\{\s*display:\s*none;\s*\}/)
  const media = index.slice(index.indexOf('@media screen and (max-width: 400px)'))
  assert.match(media, /\.four-item\s*\{[^}]*padding-left:\s*6rpx;[^}]*padding-right:\s*6rpx;/)
  assert.match(media, /\.four-status\s*\{\s*white-space:\s*nowrap;\s*\}/)
  assert.match(media, /\.four-status-full\s*\{\s*display:\s*none;\s*\}/)
  assert.match(media, /\.four-status-short\s*\{\s*display:\s*inline;\s*\}/)
})
