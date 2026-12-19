/* 独立样张数据：字段与 src/data/collectibles.js、utils/achievements.js 对齐。
   不读取存档、不发起网络请求；所有拥有状态均为演示数据。 */
(() => {
  'use strict'

  const SUBJECTS = {
    his: { name: '历史', en: 'HISTORY', color: '#B4762A', soft: '#F4E8D4', ink: '#6B4A1E' },
    geo: { name: '地理', en: 'GEOGRAPHY', color: '#0E8F9E', soft: '#E1F1F2', ink: '#255E66' },
    mor: { name: '道法', en: 'MORALITY', color: '#C2413F', soft: '#F7E7E4', ink: '#77302F' },
    bio: { name: '生物', en: 'BIOLOGY', color: '#2E9E6B', soft: '#E5F2E9', ink: '#2B5C46' },
    che: { name: '化学', en: 'CHEMISTRY', color: '#7A5AF8', soft: '#EEE9FA', ink: '#413579' }
  }

  const RARITIES = {
    common: { name: '普通', cost: 24 },
    rare: { name: '稀有', cost: 42 },
    epic: { name: '史诗', cost: 72 },
    legendary: { name: '传说', cost: 135 },
    mythic: { name: '神话', cost: 270 }
  }

  const RARE_BY_SUBJECT = {
    his: {
      id: 'his-011', subject: 'his', rarity: 'rare', name: '青铜鼎',
      intro: '商周礼器，用于祭祀与宴飨，纹饰与铭文记录礼制。',
      asset: 'assets/collect/his-011.webp', subtitle: '商周礼制 · 青铜工艺', count: 31
    },
    geo: {
      id: 'geo-011', subject: 'geo', rarity: 'rare', name: '风车模型',
      intro: '荷兰利用盛行西风排水磨谷的装置，是低地治理的象征。',
      asset: 'assets/collect/geo-011.webp', subtitle: '低地治理 · 盛行西风', count: 18
    },
    mor: {
      id: 'mor-011', subject: 'mor', rarity: 'rare', name: '时间胶囊',
      intro: '封存写给未来的信物，记录个人与集体的成长愿望。',
      asset: 'assets/collect/mor-011.webp', subtitle: '记录愿望 · 封存成长', count: 26
    },
    bio: {
      id: 'bio-011', subject: 'bio', rarity: 'rare', name: '珊瑚枝',
      intro: '珊瑚虫分泌的石灰质骨骼，构成珊瑚礁的基础。',
      asset: 'assets/collect/bio-011.webp', subtitle: '海洋生态 · 石灰质骨骼', count: 37
    },
    che: {
      id: 'che-011', subject: 'che', rarity: 'rare', name: '分子模型',
      intro: '用小球与短杆搭出的分子结构，理解原子连接方式。',
      asset: 'assets/collect/che-011.webp', subtitle: '微观结构 · 原子连接', count: 22
    }
  }

  const COMMON = {
    id: 'his-005', subject: 'his', rarity: 'common', name: '竹简',
    intro: '战国至秦汉的书写材料，一片片编连成册，保存典籍。',
    asset: 'assets/collect/his-005.webp', subtitle: '编连成册 · 书写历史', count: 24
  }

  const ACHIEVEMENT = {
    id: 'challenge_star_300', kind: 'achievement', subject: 'his', rarity: 'legendary',
    name: '挑战三百星', intro: '挑战关累计获得 300 星。荣誉卡不进入 100 件旅途收藏，也不改变藏品掉率。',
    asset: 'assets/achievements/av-star-crown.png', subtitle: '挑战关累计获得 300 星',
    series: '挑战成就', target: 300, current: 300, serial: 'ACH / 300★'
  }

  const LOCKED = {
    id: 'geo-020', subject: 'geo', rarity: 'mythic', name: '未发现',
    intro: '继续出游，或使用专属残片兑换这件藏品。未获得前不展示原物、名称与简介。',
    realAsset: 'assets/collect/geo-020.webp', asset: 'assets/collect/placeholder.webp',
    subtitle: '等待下一次远行发现', count: 186, locked: true
  }

  const grid = document.getElementById('card-grid')
  const detailDialog = document.getElementById('detail-dialog')
  const dialogStage = document.getElementById('dialog-stage')
  const dialogInfo = document.getElementById('dialog-info')
  let activeSubject = 'his'
  let lastFocused = null
  let toastTimer = null

  const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]))

  function cardTemplate(item, options = {}) {
    const subject = SUBJECTS[item.subject] || SUBJECTS.his
    const rarity = RARITIES[item.rarity] || RARITIES.common
    const achievement = item.kind === 'achievement'
    const locked = !!item.locked
    const kindClass = achievement ? 'kind-achievement' : `kind-collectible rarity-${item.rarity}`
    const displayName = locked ? '未发现' : item.name
    const subtitle = locked
      ? `专属残片 ${item.count || 0}/${rarity.cost}`
      : (item.subtitle || item.intro)
    const serial = locked ? 'NO. ???' : (item.serial || `NO. ${item.id.toUpperCase().replace('-', '—')}`)
    const fallback = locked ? 'locked' : item.id
    const domId = locked ? 'locked' : item.id
    const label = locked
      ? `未获得的${rarity.name}藏品，专属残片 ${item.count || 0}/${rarity.cost}`
      : `${achievement ? '成就' : rarity.name}卡片，${item.name}`
    const notesVisible = document.getElementById('toggle-notes')?.getAttribute('aria-pressed') === 'true'
    const pins = options.pins ? `
      <span class="annotation-pin pin-1" ${notesVisible ? '' : 'hidden'}>01</span><span class="annotation-pin pin-2" ${notesVisible ? '' : 'hidden'}>02</span>
      <span class="annotation-pin pin-3" ${notesVisible ? '' : 'hidden'}>03</span><span class="annotation-pin pin-4" ${notesVisible ? '' : 'hidden'}>04</span>
      <span class="annotation-pin pin-5" ${notesVisible ? '' : 'hidden'}>05</span>` : ''

    return `
      <div class="card-object subject-${item.subject} ${kindClass} ${locked ? 'is-locked' : 'is-owned'}"
           role="button" tabindex="0" aria-label="${escapeHTML(label)}"
           data-card-id="${escapeHTML(domId)}" data-fallback="${fallback}" data-fixed-view="7/-22/0">
        <div class="card-scene" aria-hidden="true">
          <div class="card-ground-shadow"></div>
          <div class="card-rotor">
            ${Array.from({ length: 8 }, (_, index) => `<span class="paper-sheet" style="--i:${index + 1}"></span>`).join('')}
            <article class="card-face">
              <span class="face-grain"></span><span class="face-foil"></span>
              <span class="face-corner tl"></span><span class="face-corner br"></span>
              ${achievement ? '<span class="achievement-ribbon">荣誉成就</span>' : ''}
              <header class="card-top">
                <span class="subject-name">${achievement ? '荣誉档案馆' : subject.name}</span>
                <span class="rarity-tab"><span class="diamond">◆</span>${achievement ? '成就' : rarity.name}</span>
              </header>
              <div class="card-window">
                <span class="window-grid"></span><span class="window-sun"></span><span class="window-emboss">${achievement ? '誉' : subject.name.slice(0, 1)}</span>
                ${achievement ? '<span class="achievement-laurel"></span>' : ''}
                <img class="artifact ${achievement ? 'achievement-art' : ''}" src="${item.asset}" alt="" width="192" height="192" draggable="false">
                <span class="artifact-caption">${locked ? 'UNKNOWN SPECIMEN' : achievement ? 'ACHIEVEMENT MEDAL' : subject.en + ' · COLLECTION'}</span>
              </div>
              <div class="card-copy">
                <div class="card-title-row">
                  <h3 class="card-title">${escapeHTML(displayName)}</h3>
                  <span class="title-mark">${locked ? '◇' : achievement ? '✦' : '◆'}</span>
                </div>
                <span class="card-subtitle">${escapeHTML(subtitle)}</span>
              </div>
              <span class="foil-stamp"></span>
              <footer class="card-bottom">
                <span class="rarity-name">${locked ? '未获得' : achievement ? rarity.name + '成就' : rarity.name + '藏品'}</span>
                <span class="card-serial">${escapeHTML(serial)}</span>
              </footer>
              ${locked ? `<span class="lock-badge">?</span>` : ''}
            </article>
          </div>
        </div>
        <img class="fallback-image" alt="" width="440" height="640" draggable="false">
        ${pins}
      </div>`
  }

  function captionTemplate(title, code) {
    return `<div class="card-item-caption" aria-hidden="true"><strong>${title}</strong><span class="caption-code">${code}</span><span class="caption-arrow">↗</span></div>`
  }

  function renderGrid() {
    const rare = RARE_BY_SUBJECT[activeSubject]
    const cards = [
      { item: COMMON, title: '普通 / 已获得', code: 'COMMON · 8px' },
      { item: rare, title: '稀有 / 已获得', code: 'RARE · FOIL', pins: true },
      { item: ACHIEVEMENT, title: '成就 / 已解锁', code: 'HONOR · 300★' },
      { item: LOCKED, title: '未获得 / 残片不足', code: 'LOCKED · 186/270' }
    ]
    grid.innerHTML = cards.map(({ item, title, code, pins }) => `
      <figure class="card-item">
        ${cardTemplate(item, { pins })}
        ${captionTemplate(title, code)}
      </figure>`).join('')
    syncFallbackSources()
    bindCardKeys(grid)
    document.getElementById('display-stage').dataset.subject = activeSubject
  }

  function bindCardKeys(root) {
    root.querySelectorAll('.card-object[role="button"]').forEach((card) => {
      card.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          card.click()
        }
      })
    })
  }

  function itemFromCard(card) {
    const id = card.dataset.cardId
    if (id === COMMON.id) return COMMON
    if (id === ACHIEVEMENT.id) return ACHIEVEMENT
    if (id === 'locked') return LOCKED
    return RARE_BY_SUBJECT[activeSubject]
  }

  function openDetail(card) {
    const item = itemFromCard(card)
    if (!item) return
    lastFocused = card
    dialogStage.innerHTML = cardTemplate(item)
    const rarity = RARITIES[item.rarity]
    const subject = SUBJECTS[item.subject]
    const locked = !!item.locked
    const achievement = item.kind === 'achievement'
    const intro = locked
      ? '尚未发现这件藏品。卡面不会提前透露原物与名称；继续出游，或攒齐专属残片后兑换。'
      : item.intro
    const fragmentLine = achievement
      ? `<span>成就进度 ${item.current}/${item.target}</span><span>已解锁 · 荣誉记录</span>`
      : locked
        ? `<span>专属残片 ${item.count}/${rarity.cost}</span><span>通用残片 0（演示）</span>`
        : `<span>专属残片 ${item.count}/${rarity.cost}</span><span>已收入收藏册</span>`
    const actions = achievement
      ? '<button class="dialog-btn primary" id="dialog-known">知道了</button>'
      : locked
        ? `<button class="dialog-btn" disabled aria-disabled="true">通用换专属 3:1</button>
           <button class="dialog-btn primary is-disabled" disabled aria-disabled="true">专属兑换 ${rarity.cost}</button>
           <button class="dialog-btn" disabled aria-disabled="true">通用兑换 ${rarity.cost * 3}</button>`
        : '<button class="dialog-btn primary" id="dialog-known">知道了</button>'

    dialogInfo.innerHTML = `
      <p class="dialog-kicker">${locked ? 'UNKNOWN FIELD OBJECT' : achievement ? 'ACHIEVEMENT RECORD' : subject.en + ' / COLLECTIBLE'}</p>
      <h2 id="detail-name">${locked ? '未发现' : escapeHTML(item.name)}</h2>
      <div class="dialog-meta"><span>${achievement ? '荣誉成就' : subject.name}</span><span>·</span><span>${locked ? '未获得' : rarity.name}</span><span>·</span><span>${achievement ? item.series : item.id}</span></div>
      <p class="dialog-intro">${escapeHTML(intro)}</p>
      <div class="dialog-fragments">${fragmentLine}</div>
      <div class="dialog-actions">${actions}</div>`
    detailDialog.showModal()
    detailDialog.scrollTop = 0
    const known = document.getElementById('dialog-known')
    if (known) known.addEventListener('click', () => detailDialog.close())
    syncFallbackSources(dialogStage)
  }

  grid.addEventListener('click', (event) => {
    const card = event.target.closest('.card-object')
    if (card) openDetail(card)
  })

  document.getElementById('close-detail').addEventListener('click', () => detailDialog.close())
  detailDialog.addEventListener('click', (event) => {
    if (event.target === detailDialog) {
      const rect = detailDialog.getBoundingClientRect()
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) detailDialog.close()
    }
  })
  detailDialog.addEventListener('close', () => {
    dialogStage.innerHTML = ''
    if (lastFocused && document.contains(lastFocused)) lastFocused.focus({ preventScroll: true })
  })

  // 学科切换只更新稀有卡的数据，其他三张保持固定，便于对比。
  document.querySelectorAll('.subject-dot').forEach((button) => {
    button.addEventListener('click', () => {
      activeSubject = button.dataset.subject
      document.querySelectorAll('.subject-dot').forEach((item) => {
        const active = item === button
        item.classList.toggle('is-active', active)
        item.setAttribute('aria-pressed', String(active))
      })
      renderGrid()
    })
  })

  const notesButton = document.getElementById('toggle-notes')
  notesButton.addEventListener('click', () => {
    const active = notesButton.getAttribute('aria-pressed') !== 'true'
    notesButton.setAttribute('aria-pressed', String(active))
    document.querySelectorAll('.annotation-pin').forEach((pin) => { pin.hidden = !active })
    document.getElementById('annotation-legend').hidden = !active
  })
  // 初始隐藏编号，但保留 DOM，截图时可一键显示。
  document.querySelectorAll('.annotation-pin').forEach((pin) => { pin.hidden = true })

  const themeButton = document.getElementById('toggle-theme')
  const themeLabel = document.getElementById('theme-label')
  function setTheme(theme) {
    document.documentElement.dataset.theme = theme
    const dark = theme === 'dark'
    themeButton.setAttribute('aria-pressed', String(dark))
    themeLabel.textContent = dark ? '日间' : '夜间'
    themeButton.setAttribute('aria-label', dark ? '切换为日间 paper 主题' : '切换为夜间主题')
  }
  themeButton.addEventListener('click', () => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark')
  })
  if (new URLSearchParams(location.search).get('theme') === 'dark') setTheme('dark')

  const staticButton = document.getElementById('toggle-static')
  const staticLabel = document.getElementById('static-label')
  function syncFallbackSources(root = document) {
    if (!document.body.classList.contains('static-mode')) return
    root.querySelectorAll('.card-object').forEach((card) => {
      const img = card.querySelector('.fallback-image')
      if (img && !img.getAttribute('src')) img.src = `assets/fallback/${card.dataset.fallback}.webp`
    })
  }
  function setStaticMode(enabled) {
    document.body.classList.toggle('static-mode', enabled)
    staticButton.setAttribute('aria-pressed', String(enabled))
    staticLabel.textContent = enabled ? '返回 3D' : '静态图'
    staticButton.setAttribute('aria-label', enabled ? '返回 CSS 3D 厚卡' : '查看静态图降级效果')
    if (enabled) syncFallbackSources()
  }
  staticButton.addEventListener('click', () => setStaticMode(!document.body.classList.contains('static-mode')))
  if (new URLSearchParams(location.search).has('static')) setStaticMode(true)

  // 规格面板
  const SPECS = {
    structure: {
      lead: '基准卡面 220 × 320px，圆角 20px；正式接入按 2rpx = 1px 换算为 440 × 640rpx。以下数值均为设计稿 px。',
      rows: [
        ['固定机位', 'perspective 1250px; rotateX(7deg) rotateY(-22deg); rotateZ(0)'],
        ['正面尺寸 / 圆角', '220 × 320 / 20px；内框 13px / 12px'],
        ['纸坯层数', '正面 + 8 个纸坯；第 1–8 层，每层 Z −0.94px'],
        ['总厚度', '8px（第 8 层）；右下位移 X +0.57px / Y +0.79px / 层'],
        ['开窗', '193 × 162px；圆角 10.5px；内压阴影 0 2px 3px'],
        ['藏品图', '118 × 118px；原件 192px；object-fit: contain'],
        ['主标题 / 副标题', 'Noto Serif CJK SC 约 15px / 7.3px；正式端 30 / 14rpx'],
        ['近投影', '0 10px 16px −9px rgba(50,39,23,.42)'],
        ['远投影', '地面模糊椭圆：rgba(40,33,23,.26)，blur 24px'],
        ['正面描边', '1px rgba(91,72,45,.25) + 内 3.8px 稀有度 25% 环线'],
        ['高光', '118° 单向白色渐变 34% → 0；无循环动画'],
        ['列表静态图', '建议导出 440 × 640px WebP；显示 88 × 112rpx 起']
      ],
      note: '<b>角度约定</b><span>Y −22° 露出右侧纸边，X +7° 让顶面略向下。若开发改为 Y +，厚度 X 偏移和高光方向必须一起镜像。</span>'
    },
    color: { swatches: true },
    rarity: { rarity: true }
  }

  function renderSpec(key) {
    const view = document.getElementById('spec-view')
    const spec = SPECS[key]
    if (key === 'color') {
      const subjects = Object.entries(SUBJECTS).map(([id, item]) => `
        <div class="swatch-item">
          <div class="swatch-color" style="--swatch:${item.color}"></div>
          <strong>${item.name}<code>${item.color}</code></strong>
          <small>浅底 ${item.soft} · 深字 ${item.ink}</small>
        </div>`).join('')
      view.innerHTML = `
        <p class="spec-lead">学科色只用于开窗、小圆点和细内框。卡体始终是暖白纸色，避免高饱和底色与藏品插画争夺注意力。</p>
        <div class="swatch-grid">${subjects}</div>
        <div class="material-list">
          <div class="material-row"><b>暖纸正面</b><span>#FFFDF8 → #F8F1E5 → #F1E7D6，145° 渐变</span></div>
          <div class="material-row"><b>纸坯侧面</b><span>#E8DFCF / #D6CBB7 / #E4DAC8 交错；每 3 层换色</span></div>
          <div class="material-row"><b>烫金</b><span>#F4D98B → #B48635 → #E2BD6D；用于稀有以上、成就徽章与细线</span></div>
          <div class="material-row"><b>压印</b><span>1px 学科色 14–28% 内框；内阴影模拟纸张凹陷，不使用浮雕渐变文字</span></div>
          <div class="material-row"><b>夜间</b><span>仅替换页面与容器 token；卡面保留暖纸浅色，确保插画和卡名可读</span></div>
        </div>`
      return
    }
    if (key === 'rarity') {
      const items = [
        ['common', '普通', '灰纸 + 素线；无烫金，厚度可降到 6px'],
        ['rare', '稀有', '雾蓝细边 + 局部冷光；8px 纸坯'],
        ['epic', '史诗', '金棕烫印 + 双层细线；8px 纸坯'],
        ['legendary', '传说', '紫晶烫印 + 较明显箔光；不增加粒子'],
        ['mythic', '神话', '烟粉箔光 + 最强边框；不使用全屏光晕'],
        ['achievement', '成就', '独立荣誉绶带与奖章；沿用成就自身稀有度']
      ]
      view.innerHTML = `<p class="spec-lead">稀有度与学科是两个独立维度。未获得仍显示原稀有度轮廓，但整张卡降低饱和度并隐藏真实藏品。</p>
        <div class="rarity-map">${items.map(([key, name, desc]) => {
          const color = key === 'achievement' ? '#B48635' : ({ common: '#9B998D', rare: '#4C6FA8', epic: '#C18A32', legendary: '#9870C4', mythic: '#C4779D' })[key]
          return `<div class="rarity-row"><strong><i style="--r:${color}"></i>${name}</strong><span>${desc}</span><code>${key}</code></div>`
        }).join('')}</div>
        <p class="spec-note"><b>成本口径</b><span>专属残片兑换仍为 24 / 42 / 72 / 135 / 270；本样张不修改经济数值。</span></p>`
      return
    }
    view.innerHTML = `<p class="spec-lead">${spec.lead}</p>
      <table class="spec-table"><tbody>${spec.rows.map(([label, value]) => `<tr><th scope="row">${label}</th><td>${value}</td></tr>`).join('')}</tbody></table>
      ${spec.note}`
  }
  document.querySelectorAll('.spec-tab').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.spec-tab').forEach((item) => {
        const active = item === button
        item.classList.toggle('is-active', active)
        item.setAttribute('aria-pressed', String(active))
      })
      renderSpec(button.dataset.spec)
    })
  })

  // 分解图：9 张纸沿 Z 轴排开，正面复用同一张卡。
  document.getElementById('exploded-scene').innerHTML = `
    <div class="exploded-rotor">
      ${Array.from({ length: 9 }, (_, index) => `<span class="explode-sheet" style="--i:${index + 1}" data-layer="PAPER ${String(index + 1).padStart(2, '0')}"></span>`).join('')}
      <div class="exploded-front">${cardTemplate(RARE_BY_SUBJECT.his)}</div>
    </div>`

  const subjectStrip = document.getElementById('subject-strip')
  subjectStrip.innerHTML = Object.entries(SUBJECTS).map(([id, item]) => `
    <div class="subject-swatch subject-${id}">
      <strong>${item.name}</strong><code>subject: ${id}</code>
      <span>${item.color}</span><small>浅底 ${item.soft}</small>
    </div>`).join('')

  // 五列列表只放静态厚牌，完整卡面留给详情；未获得件不请求真实藏品图。
  const miniItems = [
    { id: 'his-002', name: '彩陶罐', rarity: 'common' },
    { id: 'his-003', name: '甲骨片', rarity: 'common' },
    { id: 'his-005', name: '竹简', rarity: 'common' },
    { id: 'his-009', name: '指南针', rarity: 'common' },
    { id: 'his-011', name: '青铜鼎', rarity: 'rare' },
    { id: 'his-013', name: '活字块', rarity: 'rare' },
    { id: 'his-017', name: '未发现', rarity: 'rare', locked: true },
    { id: 'his-018', name: '未发现', rarity: 'epic', locked: true },
    { id: 'his-019', name: '未发现', rarity: 'legendary', locked: true },
    { id: 'his-020', name: '未发现', rarity: 'mythic', locked: true }
  ]
  document.getElementById('mini-grid').innerHTML = miniItems.map((item) => {
    const src = item.locked ? 'assets/collect/placeholder.webp' : `assets/collect/${item.id}.webp`
    return `<div class="mini-cell ${item.locked ? 'locked' : ''}">
      <div class="mini-thumb"><img src="${src}" alt="" width="192" height="192">${item.locked ? '<span class="mini-lock">?</span>' : ''}</div>
      <span class="mini-name">${item.name}</span>
      <span class="mini-rarity">${RARITIES[item.rarity].name}</span>
    </div>`
  }).join('')

  // 复制仅在用户点击后执行；file:// 下也有 textarea 兜底。
  const apiCode = `<CollectCard3D
  :item="item"
  :owned="isOwned(item.id)"
  :fragments="exclusiveCount(item)"
  mode="detail"
  @tap="tapItem"
/>

<!-- item: 现有 collectible；成就卡传 kind="achievement" -->
<!-- mode: grid | detail；static 由能力检测决定 -->`
  function showToast() {
    const toast = document.getElementById('toast')
    toast.hidden = false
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { toast.hidden = true }, 1800)
  }
  document.getElementById('copy-code').addEventListener('click', async () => {
    try {
      if (navigator.clipboard && location.protocol !== 'file:') {
        await navigator.clipboard.writeText(apiCode)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = apiCode
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        textarea.remove()
      }
      showToast()
    } catch {
      const range = document.createRange()
      range.selectNodeContents(document.getElementById('api-code'))
      const selection = getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      showToast()
    }
  })

  renderGrid()
  renderSpec('structure')
  document.documentElement.dataset.ready = 'true'
  window.__COLLECTION_SAMPLE__ = { version: '1.0', fixedView: [7, -22, 0], subjects: SUBJECTS, rarities: RARITIES }
})()
