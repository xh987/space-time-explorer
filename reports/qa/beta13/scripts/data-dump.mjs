// beta.13 数据契约导出（供 QA 断言与报告引用）
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { WARDROBE_SLOTS, SLOT_NAMES, SLOT_ITEMS } from '../../../../src/utils/partnerItems.js'
import { shelfItemsOfSlot } from '../../../../src/utils/partnerShelf.js'
import { buildWardrobeViewModel, itemAccessState, WARDROBE_CATEGORY_ORDER } from '../../../../src/utils/wardrobeCategories.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const NEW = JSON.parse(fs.readFileSync(path.join(ROOT, 'reports/qa/beta12/data/new-items.json'), 'utf-8')).all
const vm = buildWardrobeViewModel({})
const registered = WARDROBE_SLOTS.reduce((sum, slot) => sum + (SLOT_ITEMS[slot] || []).length, 0)
const shelfAll = WARDROBE_SLOTS.flatMap((slot) => shelfItemsOfSlot(slot))
const categories = vm.categories.map((c) => ({
  itemIds: c.items.map((it) => it.id), stateCounts: c.items.reduce((m, it) => { const k = itemAccessState(it); m[k] = (m[k] || 0) + 1; return m }, {}),
  key: c.key, name: c.name, groupKey: c.groupKey, total: c.total, ownedCount: c.ownedCount, missingCount: c.missingCount,
  coinCount: c.coinCount, coinMin: c.coinMin, coinMax: c.coinMax, reviewCount: c.reviewCount, reviewPendingCount: c.reviewPendingCount,
  pendingCount: c.pendingCount, suitCount: c.suitCount, achievementCount: c.achievementCount, unavailableCount: c.unavailableCount,
  hint: c.hint, hintTone: c.hintTone, summary: c.summary, currentText: c.currentText
}))
const specialIds = ['cw4-clip-flag', 'mor-007', 'helm-diver', 'history-glasses', 'history-bg', 'b6-hat-perfect-orbit', 'b6-badge-perfect-star', 'b6-iris-galaxy']
const special = {}
for (const id of specialIds) {
  const raw = shelfAll.find((x) => x.id === id) || WARDROBE_SLOTS.flatMap((s) => SLOT_ITEMS[s] || []).find((x) => x.id === id)
  special[id] = raw ? { id: raw.id, name: raw.name, slot: raw.slot, price: raw.price || 0, shelfHidden: Boolean(raw.shelfHidden), contentHold: Boolean(raw.contentHold), contentApproved: Boolean(raw.contentApproved), achievementPending: Boolean(raw.achievementPending), suitUnlock: Boolean(raw.suitUnlock), achievement: raw.achievement || '', condition: raw.condition || '', accessState: itemAccessState(raw) } : null
}
const reviewItems = shelfAll.filter((x) => x.contentHold && !x.contentApproved).map((x) => ({ id: x.id, name: x.name, slot: x.slot }))
const pendingItems = shelfAll.filter((x) => x.achievementPending).map((x) => ({ id: x.id, name: x.name, slot: x.slot }))
const suitItems = shelfAll.filter((x) => x.suitUnlock).map((x) => ({ id: x.id, name: x.name, slot: x.slot, condition: x.condition || '' }))
const newOnShelf = NEW.filter((x) => shelfAll.some((s) => s.id === x.id)).map((x) => x.id)
const newHidden = NEW.filter((x) => !shelfAll.some((s) => s.id === x.id)).map((x) => ({ id: x.id, name: x.name }))
const out = {
  generatedAt: new Date().toISOString(),
  slots: WARDROBE_SLOTS.length,
  slotNames: WARDROBE_SLOTS.map((s) => ({ slot: s, name: SLOT_NAMES[s] })),
  registered,
  shelfCount: shelfAll.length,
  shelfIds: shelfAll.map((x) => x.id),
  shelfVisible: shelfAll.filter((x) => !x.shelfHidden).length,
  shelfHidden: shelfAll.filter((x) => x.shelfHidden).map((x) => x.id),
  categoryOrder: WARDROBE_CATEGORY_ORDER,
  categories,
  totals: vm.totals,
  special,
  reviewItems,
  pendingItems,
  suitItems,
  new118: { total: NEW.length, onShelf: newOnShelf.length, hidden: newHidden }
}
fs.writeFileSync(path.join(ROOT, 'reports/qa/beta13/data/wardrobe-contract.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ slots: out.slots, registered: out.registered, shelf: out.shelfCount, visible: out.shelfVisible, hidden: out.shelfHidden, totals: out.totals, new118: out.new118, review: reviewItems.length, pending: pendingItems, suit: suitItems.length }))
console.log('special', JSON.stringify(special, null, 0))
