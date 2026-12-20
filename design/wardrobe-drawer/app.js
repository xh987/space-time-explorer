(() => {
  'use strict'

  const DATA = window.WARDROBE_DATA
  if (!DATA) throw new Error('Missing wardrobe data')

  const GROUPS = [
    { key: 'head', name: '头部造型', slots: ['headwear', 'hairClip', 'glasses', 'ear', 'mask', 'hairColor'] },
    { key: 'body', name: '身上穿搭', slots: ['top', 'bottom', 'shoes'] },
    { key: 'carry', name: '随行搭配', slots: ['back', 'tool'] },
    { key: 'more', name: '更多细节', slots: ['iris', 'badge', 'bg'] },
    { key: 'legacy', name: '兼容旧档', slots: ['legacy'] }
  ]
  const SLOT_FALLBACK = {
    headwear: '帽', hairClip: '夹', glasses: '镜', ear: '耳', mask: '面', hairColor: '发',
    top: '衣', bottom: '裤', shoes: '鞋', back: '背', tool: '持', iris: '瞳', badge: '徽', bg: '景', legacy: '旧'
  }
  const ALL = DATA.items
  const BY_ID = new Map([...ALL, ...DATA.legacy].map((item) => [item.id, item]))
  const SLOT_META = new Map(DATA.slots.map((row) => [row.slot, row]))
  const INITIAL_OWNED = [
    'history-cap', 'history-glasses', 'history-robe', 'history-scrollpack', 'history-scroll',
    'bot-pants', 'shoe-sneaker', 'hc-ink', 'cw2-clip-coin',
    'hair-short', 'face-glasses'
  ]
  const INITIAL_LAYERS = {
    headwear: 'history-cap', glasses: 'history-glasses', top: 'history-robe',
    bottom: 'bot-pants', shoes: 'shoe-sneaker', back: 'history-scrollpack',
    tool: 'history-scroll', hairColor: 'hc-ink', hairClip: 'cw2-clip-coin'
  }
  const PREF_KEY = 'ste.wardrobe.prototype.v1'
  const params = new URLSearchParams(location.search)
  const exportMode = params.get('export') === '1'

  function readPref() {
    try { return JSON.parse(localStorage.getItem(PREF_KEY) || '{}') } catch { return {} }
  }
  const pref = exportMode ? {} : readPref()
  const querySlot = params.get('category')
  const queryOpen = params.get('overview') !== '1' && Boolean(querySlot || params.get('open') === '1')

  const state = {
    mode: params.get('mode') === 'shop' ? 'shop' : 'tryon',
    direction: ['A', 'B', 'C'].includes(params.get('direction')) ? params.get('direction') : 'A',
    width: params.get('size') === '430' ? 430 : 375,
    openSlot: queryOpen ? (querySlot || 'hairClip') : (pref.openSlot ?? null),
    lastSlot: querySlot || pref.lastSlot || 'hairClip',
    filter: 'all',
    query: '',
    searchOpen: false,
    coins: 1280,
    owned: new Set(INITIAL_OWNED),
    layers: { ...INITIAL_LAYERS },
    trying: {},
    scrollTops: new Map(),
    pendingAction: null,
    toastTimer: null
  }

  const el = (id) => document.getElementById(id)
  const app = el('app')
  const device = el('device')
  const scrollRegion = el('scroll-region')
  const modalLayer = el('modal-layer')
  let lastFocused = null

  function esc(value) {
    return String(value ?? '').replace(/[&<>'"]/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[char]))
  }

  function icon(name, size = 20) {
    const paths = {
      back: '<path d="M15 5l-7 7 7 7"/>',
      close: '<path d="M6 6l12 12M18 6L6 18"/>',
      search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
      check: '<path d="M5 12.5l4.2 4L19 6.5"/>',
      lock: '<rect x="5" y="10" width="14" height="10" rx="3"/><path d="M8 10V7a4 4 0 018 0v3"/>',
      chevron: '<path d="M7 10l5 5 5-5"/>',
      hanger: '<path d="M12 4a2.5 2.5 0 112.5 2.5c-1.4 0-2.5 1.1-2.5 2.5v1M4 18l8-5 8 5a1.5 1.5 0 01-.8 2.8H4.8A1.5 1.5 0 014 18z"/>'
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.chevron}</svg>`
  }

  function coin() { return '<span class="coin-dot" aria-hidden="true"></span>' }

  function imageSrc(item) {
    return item.thumb ? `assets/thumbs/${item.thumb}` : ''
  }

  function artHtml(item, className = '') {
    if (item.slot === 'hairColor' && item.color) {
      return `<span class="swatch-art" style="background:${esc(item.color)}" aria-label="${esc(item.name)}色样"></span>`
    }
    if (item.slot === 'bg' && item.bg) {
      return `<span class="swatch-art" style="background:${esc(item.bg)}" aria-label="${esc(item.name)}场景色样"></span>`
    }
    const src = imageSrc(item)
    if (!src) return `<span class="slot-fallback">${esc(SLOT_FALLBACK[item.slot] || '饰')}</span>`
    return `<img class="${className}" src="${esc(src)}" alt="" loading="lazy" decoding="async" onerror="this.hidden=true;this.parentNode.classList.add('img-failed')">`
  }

  function isOwned(item) {
    if (item.state === 'review') return false
    return state.owned.has(item.id)
  }

  function categoryItems(slot) {
    if (slot === 'legacy') {
      return DATA.legacy.filter((item) => isOwned(item) || state.layers[item.slot] === item.id)
    }
    return ALL.filter((item) => item.slot === slot)
  }

  function categoryName(slot) {
    if (slot === 'legacy') return '我的旧款'
    return SLOT_META.get(slot)?.name || slot
  }

  function categoryCounts(slot) {
    const items = categoryItems(slot)
    const owned = items.filter((item) => isOwned(item)).length
    const count = (access) => items.filter((item) => item.state === access).length
    return {
      items, total: items.length, owned, missing: items.length - owned,
      coins: count('coins'), review: count('review'), pending: count('pending'),
      achievement: count('achievement'), suit: count('suit')
    }
  }

  function wornInCategory(slot) {
    const items = categoryItems(slot)
    if (slot === 'legacy') {
      return items.find((item) => state.layers[item.slot] === item.id) || null
    }
    const id = state.trying[slot] || state.layers[slot]
    return items.find((item) => item.id === id) || BY_ID.get(id) || null
  }

  function hiddenWornIds() {
    const hidden = new Set()
    Object.values(state.trying).forEach((entry) => {
      if (entry.clearSlotsOnWear) {
        entry.clearSlotsOnWear.forEach((slot) => {
          const id = state.layers[slot]
          if (id) hidden.add(id)
        })
      }
      if (entry.slot === 'mask' && state.layers.glasses) hidden.add(state.layers.glasses)
      if (entry.slot === 'glasses' && state.layers.mask) hidden.add(state.layers.mask)
    })
    return hidden
  }

  function currentLabel(slot) {
    const trying = state.trying[slot]
    if (trying) return `试穿 · ${trying.name}`
    const worn = wornInCategory(slot)
    if (!worn) return slot === 'legacy' ? '仅显示已拥有旧款' : '未穿戴'
    if (hiddenWornIds().has(worn.id)) return `试穿中隐藏 · ${worn.name}`
    return `当前 · ${worn.name}`
  }

  function categoryHint(c) {
    if (c.coins) return `${c.coins} 件可购`
    if (c.review) return `${c.review} 件审核中`
    if (c.pending) return `${c.pending} 件待定`
    if (c.suit) return '套装解锁'
    if (c.achievement) return `${c.achievement} 件成就`
    return c.owned ? '已全部拥有' : '暂未开放'
  }

  function totalOwned() {
    return ALL.filter((item) => isOwned(item)).length
  }

  function buyableTrying() {
    return Object.values(state.trying).filter((item) => item.state === 'coins' && !isOwned(item))
  }

  function tryingTotal() {
    return buyableTrying().reduce((sum, item) => sum + (Number(item.price) || 0), 0)
  }

  function persistPref() {
    if (exportMode) return
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ openSlot: state.openSlot, lastSlot: state.lastSlot }))
    } catch { /* file:// or private mode */ }
  }

  function toast(message) {
    const node = el('toast')
    clearTimeout(state.toastTimer)
    node.textContent = message
    node.hidden = false
    state.toastTimer = setTimeout(() => { node.hidden = true }, 2600)
  }

  function setSize(width) {
    state.width = width
    device.dataset.width = String(width)
    document.querySelectorAll('[data-size]').forEach((button) => {
      button.classList.toggle('is-active', Number(button.dataset.size) === width)
    })
  }

  function setMode(mode) {
    state.mode = mode
    if (state.direction === 'C' && !state.openSlot) state.openSlot = 'headwear'
    state.filter = 'all'
    state.query = ''
    state.searchOpen = false
    closeModal()
    render()
  }

  function openCategory(slot) {
    if (!categoryItems(slot).length) return
    if (state.openSlot && state.openSlot !== slot) state.scrollTops.set(state.openSlot, scrollRegion.scrollTop)
    state.openSlot = slot
    state.lastSlot = slot
    state.filter = 'all'
    state.query = ''
    state.searchOpen = false
    persistPref()
    render()
    requestAnimationFrame(() => {
      scrollRegion.scrollTop = 0
    })
  }

  function collapseAll() {
    if (state.openSlot) state.scrollTops.set(state.openSlot, scrollRegion.scrollTop)
    state.openSlot = null
    state.query = ''
    state.searchOpen = false
    persistPref()
    render()
    scrollRegion.scrollTop = 0
  }

  function backToCategories() {
    collapseAll()
  }

  function toggleSearch() {
    state.searchOpen = !state.searchOpen
    state.query = ''
    render()
    if (state.searchOpen) setTimeout(() => document.querySelector('.search-field input')?.focus(), 30)
  }

  function filteredItems() {
    if (!state.openSlot) return []
    let items = categoryItems(state.openSlot)
    if (state.filter === 'owned') items = items.filter((item) => isOwned(item))
    if (state.filter === 'missing') items = items.filter((item) => !isOwned(item))
    const q = state.query.trim().toLowerCase()
    if (q) items = items.filter((item) => `${item.name} ${item.condition || ''}`.toLowerCase().includes(q))
    return items
  }

  function flagFor(item) {
    if (state.trying[item.slot]?.id === item.id) return { text: '试穿中', kind: 'worn' }
    if (state.layers[item.slot] === item.id) {
      return hiddenWornIds().has(item.id) ? { text: '试穿隐藏', kind: 'review' } : { text: '穿着中', kind: 'worn' }
    }
    if (isOwned(item)) return { text: '已拥有', kind: 'owned' }
    if (item.state === 'review') return { text: '审核中', kind: 'review' }
    if (item.state === 'pending') return { text: '成就待定', kind: 'pending' }
    if (item.state === 'suit') return { text: '套装', kind: 'suit' }
    if (item.state === 'achievement') return { text: '成就', kind: 'achievement' }
    if (item.state === 'legacy') return { text: '旧款', kind: 'achievement' }
    return null
  }

  function subFor(item) {
    if (state.trying[item.slot]?.id === item.id) return '预览不保存'
    if (state.layers[item.slot] === item.id && hiddenWornIds().has(item.id)) return '试穿时隐藏，未改存档'
    if (isOwned(item)) return '已拥有'
    if (item.state === 'review') return '审核通过并达成成就后发放'
    if (item.state === 'pending') return '成就规则待定，暂不可获得'
    if (item.state === 'suit') return '集齐本科 6 件后解锁'
    if (item.state === 'achievement') return '成就奖励 · 不可金币购买'
    if (item.state === 'legacy') return '仅已拥有 · 不再出售'
    return '金币购买 · 购买后穿上'
  }

  function actionFor(item) {
    const trying = state.trying[item.slot]?.id === item.id
    const owned = isOwned(item)
    const worn = state.layers[item.slot] === item.id
    if (state.mode === 'tryon') {
      if (trying) return { label: '取消试穿', cls: 'try' }
      if (worn) return { label: '使用中', cls: 'worn', disabled: false }
      if (owned) return { label: '穿戴', cls: 'owned' }
      if (item.state === 'review') return { label: '审核预览', cls: 'locked' }
      if (item.state === 'pending') return { label: '待定预览', cls: 'locked' }
      if (item.state === 'suit') return { label: '套装预览', cls: 'locked' }
      if (item.state === 'achievement') return { label: '成就预览', cls: 'locked' }
      return { label: '试穿', cls: 'try' }
    }
    if (worn) return { label: '使用中', cls: 'worn' }
    if (owned) return { label: '穿戴', cls: 'owned' }
    if (item.state === 'review') return { label: '审核中', cls: 'locked', detailOnly: true }
    if (item.state === 'pending') return { label: '成就待定', cls: 'locked', detailOnly: true }
    if (item.state === 'suit') return { label: '集满解锁', cls: 'locked', detailOnly: true }
    if (item.state === 'achievement') return { label: '成就解锁', cls: 'locked', detailOnly: true }
    if (item.state === 'legacy') return { label: '已拥有', cls: 'owned' }
    if (state.coins < item.price) return { label: '金币不足', cls: 'poor' }
    return { label: '购买', cls: '' }
  }

  function productCard(item) {
    const flag = flagFor(item)
    const action = actionFor(item)
    const trying = state.trying[item.slot]?.id === item.id
    const worn = state.layers[item.slot] === item.id
    const hidden = hiddenWornIds().has(item.id)
    const classes = ['product-card']
    if (worn) classes.push('is-worn')
    if (trying) classes.push('is-trying')
    if (hidden) classes.push('is-hidden')
    const price = item.state === 'coins' && !isOwned(item)
      ? `<div class="product-price ${state.coins < item.price ? 'is-poor' : ''}">${coin()}<span>${item.price}</span><small>金币</small></div>`
      : '<div class="product-price"></div>'
    const fullOnly = item.minSize >= 72 ? '<span class="full-only-flag">仅全身</span>' : ''
    return `<article class="${classes.join(' ')}" data-id="${esc(item.id)}">
      <button type="button" class="product-main" data-detail="${esc(item.id)}" aria-label="查看${esc(item.name)}详情">
        <div class="product-art">
          ${artHtml(item)}
          ${flag ? `<span class="state-flag ${esc(flag.kind)}">${esc(flag.text)}</span>` : ''}
          ${fullOnly}
        </div>
        <div class="product-info">
          <div class="product-name">${esc(item.name)}</div>
          <div class="product-sub ${esc(item.state)}">${esc(subFor(item))}</div>
        </div>
      </button>
      <div class="product-bottom">
        ${price}
        <button type="button" class="card-action ${esc(action.cls)}" data-action="${esc(item.id)}" aria-label="${esc(action.label)}，查看${esc(item.name)}获取详情">${esc(action.label)}</button>
      </div>
    </article>`
  }

  function categoryRow(slot) {
    const c = categoryCounts(slot)
    if (!c.total) return ''
    const current = currentLabel(slot)
    const trying = Object.values(state.trying).find((item) => item.slot === slot)
    const imageItem = trying || (slot === 'legacy' ? c.items.find((item) => isOwned(item)) : (wornInCategory(slot) || c.items[0]))
    const hintKind = c.review ? 'review' : c.pending ? 'pending' : ''
    return `<button type="button" class="category-row ${state.openSlot === slot ? 'is-open' : ''}" data-open="${esc(slot)}" aria-expanded="${state.openSlot === slot}">
      <span class="category-thumb">${artHtml(imageItem)}</span>
      <span class="category-main">
        <span class="category-title-line"><strong>${esc(categoryName(slot))}</strong><span>${c.owned}/${c.total}</span></span>
        <span class="category-current">${esc(current)}</span>
      </span>
      <span class="category-side">
        <span class="category-missing">${c.missing ? `未得 ${c.missing}` : '已集齐'}</span>
        <span class="category-hint ${hintKind}">${esc(categoryHint(c))}<span class="chevron">⌄</span></span>
      </span>
    </button>`
  }

  function renderNav() {
    const shop = state.mode === 'shop'
    el('app-nav').innerHTML = `
      <button class="nav-icon" type="button" data-nav="back" aria-label="返回">‹</button>
      <div class="nav-title">
        <strong>${shop ? '金币商店' : '星芽的衣橱'}</strong>
        <small>${shop ? '个人页 · 伙伴单品' : '自由搭配 · 试穿不保存'}</small>
      </div>
      <span class="coin-pill">${coin()}<span id="coin-value">${state.coins}</span></span>
      <button class="nav-icon" type="button" data-nav="close" aria-label="关闭">✕</button>`
  }

  function renderLook() {
    const count = Object.keys(state.trying).length
    el('look-strip').innerHTML = `
      <img class="look-figure" src="assets/xingya-front-full.png" alt="星芽当前形象示意">
      <div class="look-copy">
        <span class="look-kicker">${count ? `TRY-ON · ${count} 件试穿` : 'MY LOOK'}</span>
        <strong>${count ? `正在试穿 ${count} 件饰品` : '今天也一起出发吧'}</strong>
        <p>${count ? `可购 ${buyableTrying().length} 件 · ${tryingTotal()} 金币；锁定预览不计价` : '点分类找单品，已拥有即可穿上'}</p>
      </div>
      <button class="look-expand" type="button" data-preview="1">放大</button>`
  }

  function renderTools() {
    const c = state.openSlot ? categoryCounts(state.openSlot) : null
    el('wardrobe-tools').innerHTML = `
      <div class="tool-title">
        <strong>${state.openSlot ? (state.mode === 'shop' ? `商店 · ${esc(categoryName(state.openSlot))}` : `试穿 · ${esc(categoryName(state.openSlot))}`) : (state.mode === 'shop' ? '伙伴单品' : '服饰分类')}</strong>
        <small>${state.openSlot && c ? `${c.owned}/${c.total} 已拥有 · ${categoryHint(c)}` : `已拥有 ${totalOwned()}/205 · 一次只开一类`}</small>
      </div>
      ${state.openSlot ? `<button class="icon-btn" type="button" data-search="1" aria-label="搜索本类">${icon('search', 18)}</button>` : ''}
      <button class="text-btn" type="button" data-collapse="1">全部收起</button>`
  }

  function renderSummaryAndFilters() {
    const summary = el('category-summary')
    const filters = el('filter-row')
    if (!state.openSlot) {
      summary.hidden = true
      filters.hidden = true
      summary.innerHTML = ''
      filters.innerHTML = ''
      return
    }
    const c = categoryCounts(state.openSlot)
    const prices = c.items.filter((item) => item.state === 'coins').map((item) => item.price)
    const priceText = prices.length ? `${Math.min(...prices)}–${Math.max(...prices)} 金币` : ''
    const details = [priceText, c.review ? `${c.review} 件审核中` : '', c.pending ? `${c.pending} 件待定` : '', c.suit ? '套装集齐解锁' : '']
      .filter(Boolean).join(' · ')
    summary.hidden = false
    summary.innerHTML = `<div class="summary-line">
      <button class="back-categories" type="button" data-back="1">‹ 全部分类</button>
      <div class="summary-title"><strong>${c.total} 件单品 · 已得 ${c.owned}</strong><small>${esc(details || '成就奖励 · 达成后通过账本发放')}</small></div>
    </div>`
    filters.hidden = false
    const tabs = [
      ['all', `全部 ${c.total}`], ['owned', `已得 ${c.owned}`], ['missing', `未得 ${c.missing}`]
    ]
    filters.innerHTML = tabs.map(([key, label]) => `<button type="button" class="filter-btn ${state.filter === key ? 'is-active' : ''}" data-filter="${key}">${label}</button>`).join('')
  }

  function renderGroupedOverview() {
    return GROUPS.map((group) => {
      const rows = group.slots.map(categoryRow).join('')
      if (!rows) return ''
      return `<section class="group-block">
        <div class="group-heading"><strong>${esc(group.name)}</strong><span>${group.slots.reduce((sum, slot) => sum + categoryItems(slot).length, 0)} 件</span></div>
        ${rows}
      </section>`
    }).join('')
  }

  function renderTiles() {
    const slots = GROUPS.flatMap((group) => group.slots).filter((slot) => categoryItems(slot).length)
    return `<div class="tile-grid">${slots.map((slot) => {
      const c = categoryCounts(slot)
      const item = wornInCategory(slot) || c.items[0]
      return `<button type="button" class="category-tile ${state.openSlot === slot ? 'is-open' : ''}" data-open="${slot}">
        ${artHtml(item)}
        <strong>${esc(categoryName(slot))}</strong>
        <span class="tile-count">${c.owned}/${c.total} · ${categoryHint(c)}</span>
        <span class="tile-current">${esc(currentLabel(slot))}</span>
      </button>`
    }).join('')}</div>`
  }

  function renderDirectionC() {
    const groups = GROUPS.filter((group) => group.slots.some((slot) => categoryItems(slot).length))
    const activeGroup = groups.find((group) => group.slots.includes(state.openSlot)) || groups[0]
    const slots = activeGroup.slots.filter((slot) => categoryItems(slot).length)
    return `<div class="group-tabs">${groups.map((group) => `<button type="button" class="group-tab ${group === activeGroup ? 'is-active' : ''}" data-c-group="${group.key}">${esc(group.name)}</button>`).join('')}</div>
      <div class="slot-chips">${slots.map((slot) => `<button type="button" class="slot-chip ${state.openSlot === slot ? 'is-active' : ''}" data-open="${slot}">${esc(categoryName(slot))} ${categoryCounts(slot).total}</button>`).join('')}</div>`
  }

  function renderProducts() {
    const items = filteredItems()
    if (!items.length) {
      return `<div class="empty-state"><strong>没有找到相符单品</strong><p>换个关键词，或清除筛选再看看。</p><button type="button" data-clear-filter="1">清除筛选</button></div>`
    }
    return `<div class="product-grid">${items.map(productCard).join('')}</div>
      <p class="grid-note">价格与状态来自正式目录；穿戴互斥沿用现有规则。<br>原型形象仅示意布局，不用于判断 3D 贴合。</p>`
  }

  function renderScroll() {
    scrollRegion.classList.toggle('search-open', state.searchOpen)
    const search = state.searchOpen && state.openSlot ? `<label class="search-field"><span>${icon('search', 16)}</span><input id="wardrobe-search" type="search" value="${esc(state.query)}" placeholder="搜索${esc(categoryName(state.openSlot))}名称或获取条件" autocomplete="off"><button type="button" class="text-btn" data-search-cancel="1">取消</button></label>` : ''
    if (state.direction === 'B' && !state.openSlot) {
      scrollRegion.innerHTML = search + renderTiles()
      return
    }
    if (state.direction === 'C') {
      if (!state.openSlot) state.openSlot = 'headwear'
      scrollRegion.innerHTML = search + renderDirectionC() + renderProducts()
      return
    }
    if (!state.openSlot) {
      scrollRegion.innerHTML = search + renderGroupedOverview()
      return
    }
    scrollRegion.innerHTML = search + renderProducts()
  }

  function renderDock() {
    const dock = el('bottom-dock')
    if (state.mode === 'tryon') {
      const count = Object.keys(state.trying).length
      const total = tryingTotal()
      const buyable = buyableTrying().length
      const locked = count - buyable
      dock.innerHTML = count ? `
        <div class="dock-info">
          <strong>试穿 ${count} 件 · 可购 ${buyable} 件 / ${total} 金币</strong>
          <small>${locked ? `另有 ${locked} 件仅预览，不计入金额` : '预览不保存，购买后才正式穿上'}</small>
        </div>
        <button class="dock-btn ghost" type="button" data-clear-try="1">清空</button>
        <button class="dock-btn primary" type="button" data-buy-all="1" ${buyable ? '' : 'disabled'}>购买${buyable ? ` ${total}` : ''}</button>` : `
        <div class="dock-info"><strong>${esc(state.openSlot ? categoryName(state.openSlot) : '全部收起')}</strong><small>未拥有的金币单品也可先试穿</small></div>
        <button class="dock-btn ghost" type="button" data-collapse="1">全部分类</button>`
    } else {
      dock.innerHTML = `
        <div class="dock-info"><strong>余额 ${state.coins} 金币</strong><small>购买后自动入库并穿上；已拥有不重复扣费</small></div>
        <button class="dock-btn ghost" type="button" data-shop-done="1">完成</button>`
    }
  }

  function render() {
    setSize(state.width)
    document.querySelectorAll('[data-mode]').forEach((button) => button.classList.toggle('is-active', button.dataset.mode === state.mode))
    el('direction-select').value = state.direction
    renderNav()
    renderLook()
    renderTools()
    renderSummaryAndFilters()
    renderScroll()
    renderDock()
  }

  function openModal(content) {
    lastFocused = document.activeElement
    el('modal-content').innerHTML = content
    modalLayer.hidden = false
    document.body.style.overflow = 'hidden'
    setTimeout(() => modalLayer.querySelector('button')?.focus(), 30)
  }

  function closeModal() {
    if (modalLayer.hidden) return
    modalLayer.hidden = true
    el('modal-content').innerHTML = ''
    document.body.style.overflow = ''
    state.pendingAction = null
    lastFocused?.focus?.()
  }

  function detailModal(item) {
    const owned = isOwned(item)
    const worn = state.layers[item.slot] === item.id
    const trying = state.trying[item.slot]?.id === item.id
    const statusMap = {
      review: ['warning', '内容审核中：可试穿预览；审核通过并由成就账本发放前，不能购买、正式穿戴或视为已拥有。'],
      pending: ['warning', `成就待定：${item.condition || '获取规则尚未定义'}。当前只可预览，不会出售或发放。`],
      suit: ['brand', `套装解锁：${item.condition || '集齐本科 6 件外观后解锁'}。背景不单独售卖。`],
      achievement: ['brand', `成就奖励：${item.condition || '达成对应成就并完成发放后获得'}。当前不可用金币购买。`],
      legacy: ['', '旧款仅对已拥有玩家回显和穿戴，不再上架出售；取下不会删除拥有记录。'],
      coins: ['', owned ? '已拥有，不会重复扣金币。' : `售价 ${item.price} 金币；购买后入库并立即穿上。${state.coins < item.price ? ` 当前还差 ${item.price - state.coins} 金币。` : ''}`]
    }
    const [kind, text] = statusMap[item.state] || statusMap.coins
    const action = actionFor(item)
    let primary = ''
    if (state.mode === 'tryon' && !worn) {
      primary = `<button class="dock-btn primary" type="button" data-modal-action="${item.id}" ${action.disabled ? 'disabled' : ''}>${esc(action.label)}</button>`
    } else if (!worn) {
      primary = `<button class="dock-btn gold" type="button" data-modal-action="${item.id}" ${action.disabled ? 'disabled' : ''}>${esc(action.label)}</button>`
    }
    const remove = worn ? `<button class="dock-btn ghost" type="button" data-remove="${item.id}">取下当前件</button>` : ''
    openModal(`<button class="detail-close" type="button" data-close-modal="1" aria-label="关闭">✕</button>
      <div class="detail-head">
        <img class="detail-art" src="${esc(imageSrc(item))}" alt="">
        <div class="detail-title"><small>${esc(categoryName(item.slot === 'legacy' ? 'legacy' : item.slot))}</small><h2 id="modal-title">${esc(item.name)}</h2>
        ${item.state === 'coins' && !owned ? `<div class="detail-price">${coin()} ${item.price} 金币</div>` : `<div class="detail-price" style="font-size:12px;color:var(--ink-3)">${worn ? '当前穿着中' : owned ? '已拥有' : esc(categoryHint(categoryCounts(item.slot)))}</div>`}</div>
      </div>
      <div class="detail-status ${kind}">${esc(text)}</div>
      ${item.minSize >= 72 ? '<div class="detail-status">该件在答题页小尺寸形象中不显示；全身预览与试穿结算会单独提示。</div>' : ''}
      <div class="detail-actions">${remove}${primary}</div>`)
  }

  function conflictNames(item) {
    const names = []
    const add = (slot) => {
      const id = state.layers[slot]
      if (id && id !== item.id) names.push(BY_ID.get(id)?.name || id)
    }
    if (item.clearSlotsOnWear) item.clearSlotsOnWear.forEach(add)
    const currentHead = BY_ID.get(state.layers.headwear)
    if (currentHead?.clearSlotsOnWear?.includes(item.slot)) add('headwear')
    if (item.slot === 'mask') add('glasses')
    if (item.slot === 'glasses') add('mask')
    return [...new Set(names)]
  }

  function runWear(item, options = {}) {
    const removed = []
    const clear = (slot) => {
      const id = state.layers[slot]
      if (id && id !== item.id) {
        removed.push(BY_ID.get(id)?.name || id)
        state.layers[slot] = ''
      }
    }
    if (item.clearSlotsOnWear) item.clearSlotsOnWear.forEach(clear)
    const currentHead = BY_ID.get(state.layers.headwear)
    if (currentHead?.clearSlotsOnWear?.includes(item.slot)) clear('headwear')
    if (item.slot === 'mask') clear('glasses')
    if (item.slot === 'glasses') clear('mask')
    state.layers[item.slot] = item.id
    delete state.trying[item.slot]
    closeModal()
    render()
    if (!options.silent) toast(removed.length ? `已换上${item.name}，并取下${removed.join('、')}；拥有权已保留` : `已换上${item.name}`)
  }

  function wearWithConfirm(item) {
    const conflicts = conflictNames(item)
    if (conflicts.length) {
      state.pendingAction = () => runWear(item)
      openModal(`<span class="detail-status warning">穿戴冲突</span><h2 id="modal-title">确认戴上${esc(item.name)}？</h2>
        <div class="detail-status warning">将取下：${esc(conflicts.join('、'))}。已拥有不会丢失；${item.id === 'helm-diver' ? '摘下潜水盔后不会自动戴回。' : '之后可重新穿戴。'}</div>
        <div class="detail-actions"><button class="dock-btn ghost" type="button" data-close-modal="1">再想想</button><button class="dock-btn primary" type="button" data-confirm="1">确认戴上</button></div>`)
      return
    }
    runWear(item)
  }

  function buyNow(item) {
    if (item.state !== 'coins') {
      toast(item.state === 'review' ? '内容审核中，暂不可购买' : item.state === 'pending' ? '成就待定，暂不可获得' : item.condition || '该件不出售')
      return
    }
    if (isOwned(item)) {
      wearWithConfirm(item)
      return
    }
    if (state.coins < item.price) {
      toast(`金币不足 · 还差 ${item.price - state.coins}`)
      return
    }
    const execute = () => {
      state.coins -= item.price
      state.owned.add(item.id)
      runWear(item, { silent: true })
      toast(`已获得并穿上${item.name} · -${item.price} 金币${conflicts.length ? `；取下 ${conflicts.length} 件冲突饰品，拥有权已保留` : ''}`)
    }
    const conflicts = conflictNames(item)
    if (conflicts.length) {
      state.pendingAction = execute
      openModal(`<span class="detail-status warning">购买并穿戴</span><h2 id="modal-title">确认购买${esc(item.name)}？</h2>
        <div class="detail-status warning">${item.price} 金币。戴上后会取下：${esc(conflicts.join('、'))}；已拥有不会丢失，潜水盔摘下后不自动恢复。</div>
        <div class="detail-actions"><button class="dock-btn ghost" type="button" data-close-modal="1">再想想</button><button class="dock-btn primary" type="button" data-confirm="1">确认购买 ${item.price}</button></div>`)
      return
    }
    execute()
  }

  function addTryOn(item) {
    if (state.trying[item.slot]?.id === item.id) {
      delete state.trying[item.slot]
      render()
      return
    }
    if (item.clearSlotsOnWear) {
      item.clearSlotsOnWear.forEach((slot) => {
        if (state.trying[slot]) {
          toast(`已替换试穿中的${BY_ID.get(state.trying[slot].id)?.name || ''}`)
          delete state.trying[slot]
        }
      })
    }
    const currentHead = BY_ID.get(state.trying.headwear || state.layers.headwear)
    if (currentHead?.clearSlotsOnWear?.includes(item.slot) && state.trying.headwear) {
      delete state.trying.headwear
      toast('新件优先，已取消潜水盔试穿')
    }
    state.trying[item.slot] = item
    render()
    if (item.id === 'helm-diver') {
      toast('试穿潜水盔会暂时隐藏眼镜、面饰、耳饰、发夹；购买后才会真正取下')
    } else if (item.state === 'review') {
      toast('试穿预览 · 内容审核中，不可购买或正式穿戴')
    } else if (item.state === 'pending') {
      toast('试穿预览 · 成就待定，暂不可获得')
    }
  }

  function handleAction(id, detailOnly = false) {
    const item = BY_ID.get(id)
    if (!item) return
    if (detailOnly) { detailModal(item); return }
    if (state.mode === 'tryon') {
      if (state.layers[item.slot] === item.id && !state.trying[item.slot]) { detailModal(item); return }
      if (isOwned(item)) wearWithConfirm(item)
      else addTryOn(item)
      return
    }
    if (state.layers[item.slot] === item.id) { detailModal(item); return }
    if (isOwned(item)) wearWithConfirm(item)
    else buyNow(item)
  }

  function buyAll() {
    const entries = buyableTrying()
    if (!entries.length) return
    const total = tryingTotal()
    if (state.coins < total) {
      toast(`金币不足 · 整单还差 ${total - state.coins}`)
      return
    }
    const diver = entries.find((item) => item.id === 'helm-diver')
    const execute = () => {
      state.coins -= total
      entries.forEach((item) => {
        state.owned.add(item.id)
        delete state.trying[item.slot]
      })
      entries.forEach((item) => {
        if (item.clearSlotsOnWear) item.clearSlotsOnWear.forEach((slot) => { state.layers[slot] = '' })
        state.layers[item.slot] = item.id
      })
      closeModal()
      render()
      toast(`已购入 ${entries.length} 件 · ${total} 金币；锁定预览仍保留`)
    }
    if (diver) {
      state.pendingAction = execute
      openModal(`<span class="detail-status warning">整单含潜水盔</span><h2 id="modal-title">确认购买 ${entries.length} 件？</h2>
        <div class="detail-status warning">合计 ${total} 金币。潜水盔会真正取下眼镜、面饰、耳饰、发夹；拥有权保留，摘下后不自动恢复。</div>
        <div class="detail-actions"><button class="dock-btn ghost" type="button" data-close-modal="1">再想想</button><button class="dock-btn primary" type="button" data-confirm="1">确认购买</button></div>`)
      return
    }
    execute()
  }

  function removeCurrent(item) {
    state.layers[item.slot] = ''
    delete state.trying[item.slot]
    closeModal()
    render()
    toast(`已取下${item.name}；其它槽位不变，拥有权已保留`)
  }

  // Event delegation keeps lazy category rendering simple.
  document.addEventListener('click', (event) => {
    const target = event.target.closest('button, input')
    if (!target) return
    if (target.dataset.open) { openCategory(target.dataset.open); return }
    if (target.dataset.detail) { detailModal(BY_ID.get(target.dataset.detail)); return }
    if (target.dataset.action) {
      const item = BY_ID.get(target.dataset.action)
      const action = item ? actionFor(item) : {}
      handleAction(target.dataset.action, Boolean(action.detailOnly))
      return
    }
    if (target.dataset.filter) {
      state.filter = target.dataset.filter
      renderSummaryAndFilters()
      renderScroll()
      renderDock()
      return
    }
    if (target.dataset.size) { setSize(Number(target.dataset.size)); return }
    if (target.dataset.mode) { setMode(target.dataset.mode); return }
    if (target.dataset.collapse !== undefined || target.dataset.back !== undefined) { collapseAll(); return }
    if (target.dataset.search !== undefined) { toggleSearch(); return }
    if (target.dataset.searchCancel !== undefined) { toggleSearch(); return }
    if (target.dataset.clearFilter !== undefined) {
      state.filter = 'all'; state.query = ''; render(); return
    }
    if (target.dataset.clearTry !== undefined) {
      state.trying = {}; render(); toast('已清空试穿，正式形象未改变'); return
    }
    if (target.dataset.buyAll !== undefined) { buyAll(); return }
    if (target.dataset.closeModal !== undefined) { closeModal(); return }
    if (target.dataset.confirm !== undefined) { state.pendingAction?.(); return }
    if (target.dataset.modalAction) { closeModal(); handleAction(target.dataset.modalAction); return }
    if (target.dataset.remove) { removeCurrent(BY_ID.get(target.dataset.remove)); return }
    if (target.dataset.preview !== undefined) {
      openModal(`<h2 id="modal-title">当前形象预览</h2><div class="detail-status brand">这里复用现有 3D 放大预览。原型使用全身示意图，不用于判断穿戴贴合；试穿的互斥状态已在分类中标记。</div><div class="detail-actions"><button class="dock-btn primary" type="button" data-close-modal="1">返回衣橱</button></div>`)
      return
    }
    if (target.dataset.nav === 'back' || target.dataset.nav === 'close' || target.dataset.shopDone !== undefined) {
      toast(exportMode ? '原型演示：返回上一页' : '原型演示：正式环境返回上一页 / 关闭商店')
      return
    }
    if (target.dataset.cGroup) {
      const group = GROUPS.find((entry) => entry.key === target.dataset.cGroup)
      const first = group?.slots.find((slot) => categoryItems(slot).length)
      if (first) openCategory(first)
    }
  })

  document.addEventListener('input', (event) => {
    if (event.target.id !== 'wardrobe-search') return
    state.query = event.target.value
    renderProductsOnly()
  })

  function renderProductsOnly() {
    const grid = scrollRegion.querySelector('.product-grid, .empty-state')
    if (!grid) return
    const wrapper = document.createElement('div')
    wrapper.innerHTML = renderProducts()
    const next = wrapper.firstElementChild
    grid.replaceWith(next)
  }

  el('direction-select').addEventListener('change', (event) => {
    state.direction = event.target.value
    if (state.direction === 'C' && !state.openSlot) state.openSlot = 'headwear'
    render()
  })

  el('reset-demo').addEventListener('click', () => {
    state.coins = 1280
    state.owned = new Set(INITIAL_OWNED)
    state.layers = { ...INITIAL_LAYERS }
    state.trying = {}
    state.filter = 'all'
    state.query = ''
    collapseAll()
    toast('演示档案已重置')
  })

  modalLayer.addEventListener('click', (event) => {
    if (event.target === modalLayer) closeModal()
  })
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeModal()
  })

  if (exportMode) document.body.classList.add('export-mode')
  setMode(state.mode)
  setSize(state.width)
})()
