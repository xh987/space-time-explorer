// S04：金币商店可重复购买商品的数量步进与事务编排。
// 只有显式标记 repeatable === true 且在售的商品才进入数量弹层；
// 唯一外观/徽章/头像/伙伴单品保持单件购买，不在此列。
export const SHOP_QTY_QUICK = [1, 5, 10]
export const SHOP_QTY_MIN = 1
export const SHOP_QTY_MAX = 99

export function isRepeatableShopItem(item) {
  if (!item || item.repeatable !== true) return false
  if (item.available === false) return false
  return Number(item.price) > 0
}

export function normalizeShopQuantity(value) {
  const n = Math.floor(Number(value) || SHOP_QTY_MIN)
  if (!Number.isFinite(n)) return SHOP_QTY_MIN
  return Math.min(SHOP_QTY_MAX, Math.max(SHOP_QTY_MIN, n))
}

export function calcShopOrder(item, quantity) {
  const qty = normalizeShopQuantity(quantity)
  const unitPrice = Math.max(0, Number(item && item.price) || 0)
  return { quantity: qty, unitPrice, total: unitPrice * qty }
}

export function buildShopQuantityView(item, quantity, coins) {
  const order = calcShopOrder(item, quantity)
  const balance = Math.max(0, Number(coins) || 0)
  const shortfall = Math.max(0, order.total - balance)
  return {
    ...order,
    coins: balance,
    shortfall,
    canConfirm: shortfall === 0,
    quick: SHOP_QTY_QUICK.map((value) => ({ value, active: value === order.quantity }))
  }
}

// 校验数量/余额后调用商品自己的 repeatPurchase 事务；界面不直接改存档或扣币
export function runRepeatShopOrder({ item, quantity, coins, execute }) {
  const order = calcShopOrder(item, quantity)
  if (!isRepeatableShopItem(item)) {
    return { ok: false, reason: 'not-repeatable', shortfall: 0, order }
  }
  const view = buildShopQuantityView(item, quantity, coins)
  if (!view.canConfirm) {
    return { ok: false, reason: 'poor', shortfall: view.shortfall, order }
  }
  if (typeof execute !== 'function') {
    return { ok: false, reason: 'unavailable', shortfall: 0, order }
  }
  const result = execute({
    item,
    quantity: order.quantity,
    unitPrice: order.unitPrice,
    total: order.total
  })
  if (result === false || result === null) {
    return { ok: false, reason: 'failed', shortfall: 0, order, result }
  }
  return { ok: true, reason: '', shortfall: 0, order, result }
}
