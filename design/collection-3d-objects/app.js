/* 厚卡 × 3D 藏品独立样张。卡壳 class / 尺寸 / 纸层参数沿用上一版。 */
(() => {
  'use strict'

  const SUBJECTS = {
    his: { name: '历史', en: 'HISTORY' },
    geo: { name: '地理', en: 'GEOGRAPHY' },
    mor: { name: '道法', en: 'MORALITY' },
    bio: { name: '生物', en: 'BIOLOGY' },
    che: { name: '化学', en: 'CHEMISTRY' }
  }
  const RARITIES = {
    common: { name: '普通', cost: 24 }, rare: { name: '稀有', cost: 42 },
    epic: { name: '史诗', cost: 72 }, legendary: { name: '传说', cost: 135 },
    mythic: { name: '神话', cost: 270 }
  }
  const ITEMS = {
    bamboo: {
      id: 'his-005', model: 'bamboo', subject: 'his', rarity: 'common', name: '竹简',
      subtitle: '编连成册 · 书写历史', intro: '战国至秦汉的书写材料，一片片编连成册，保存典籍。',
      oldAsset: 'assets/collect/his-005.webp', serial: 'NO. HIS—005', fragments: 24
    },
    compass: {
      id: 'his-009', model: 'compass', subject: 'his', rarity: 'common', name: '指南针',
      subtitle: '磁石指方 · 舟行辨向', intro: '利用磁针指示方向的导航仪器，常用于航海、旅行与堪舆。',
      oldAsset: 'assets/collect/his-009.webp', serial: 'NO. HIS—009', fragments: 18
    },
    achievement: {
      id: 'challenge_star_300', model: 'achievement', kind: 'achievement', subject: 'his', rarity: 'legendary',
      name: '挑战三百星', subtitle: '挑战关累计获得 300 星',
      intro: '挑战关累计获得 300 星。荣誉卡不进入 100 件旅途收藏，也不改变藏品掉率。',
      oldAsset: 'assets/achievements/av-star-crown.png', serial: 'ACH / 300★', fragments: 0
    },
    locked: {
      id: 'locked', model: 'locked', subject: 'his', rarity: 'mythic', name: '未发现',
      subtitle: '等待下一次远行发现', intro: '尚未发现这件藏品。卡面不展示真实原物、名称与简介；通用星印不对应任何具体藏品。',
      oldAsset: 'assets/collect/placeholder.webp', serial: 'NO. ???', fragments: 186, cost: 270, locked: true
    }
  }
  const ORDER = ['bamboo', 'compass', 'achievement', 'locked']
  const FIT = {
    bamboo: {
      verdict: '谨慎立体化', tone: 'warn', suitable: '适合：成组薄片、编绳与竹木材质',
      issue: '竹片正面刻痕很细，缩到五列后仍难阅读；片数过多会增加顶点和draw call。',
      alternative: '详情用 9 片合并模型；列表用 3/4 静态图。文书、书信、绘画保留 2D，可只做 1–2 层浅浮雕。'
    },
    compass: {
      verdict: '优先 3D', tone: 'good', suitable: '适合：铜圈、盘面、磁针和悬挂环',
      issue: '刻度文字在小尺寸下不可读，不应把信息识别寄托于模型；金属高光需要固定且克制。',
      alternative: '仪器、钟表、罗盘、地球仪类优先建模；盘面只保留北针与大刻度，详细名称放在卡外。'
    },
    achievement: {
      verdict: '适合荣誉卡', tone: 'good', suitable: '适合：星形奖章、厚度、绶带与月桂',
      issue: '原始成就头像是平面徽章，直接立体化会改变既有识别；月桂叶片过多会显得细碎。',
      alternative: '保留原星冠的轮廓与金色，不新增复杂奖杯；成就墙仍用原徽章，详情才用星章。'
    },
    locked: {
      verdict: '不做具体物品', tone: 'neutral', suitable: '适合：通用封印、问号、星印或宝箱',
      issue: '若为“未获得”绑定具体三维器物，会提前泄露藏品轮廓，削弱探索惊喜。',
      alternative: '五档稀有度共用一个低对比星印静态图；未获得无需实时 3D，也不加载真实模型。'
    }
  }

  const grid = document.getElementById('card-grid')
  const detailDialog = document.getElementById('detail-dialog')
  const dialogStage = document.getElementById('dialog-stage')
  const dialogInfo = document.getElementById('dialog-info')
  const modelViewer = document.getElementById('model-viewer')
  let renderer = null
  let webglAvailable = new URLSearchParams(location.search).get('webgl') !== '0'
  let objectView = '3d'
  let forceStatic = new URLSearchParams(location.search).has('static')
  let currentViewerModel = 'bamboo'
  let activeDetailItem = null
  let lastFocused = null
  let toastTimer = null

  const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]))

  function objectLayer(item, context = 'grid') {
    if (context === 'detail' && renderer && !forceStatic) {
      return '<div class="live-object-slot" aria-label="固定视角三维藏品"></div>'
    }
    return `<img class="object-render" src="assets/rendered/${item.model}.webp" alt="" width="512" height="512" draggable="false"
      data-fallback-src="assets/rendered/${item.model}.png">`
  }

  function cardTemplate(item, options = {}) {
    const subject = SUBJECTS[item.subject]
    const rarity = RARITIES[item.rarity]
    const achievement = item.kind === 'achievement'
    const locked = !!item.locked
    const kindClass = achievement ? 'kind-achievement' : `kind-collectible rarity-${item.rarity}`
    const cost = item.cost || rarity.cost
    const subtitle = locked ? `专属残片 ${item.fragments}/${cost}` : item.subtitle
    const label = locked ? `未获得的${rarity.name}藏品，专属残片 ${item.fragments}/${cost}` : `${achievement ? '成就' : rarity.name}三维卡片，${item.name}`
    const pins = options.pins ? [1, 2, 3, 4, 5].map(n => `<span class="annotation-pin pin-${n}" ${options.notes ? '' : 'hidden'}>0${n}</span>`).join('') : ''
    return `
      <div class="card-object subject-${item.subject} ${kindClass} ${locked ? 'is-locked' : 'is-owned'}"
        role="button" tabindex="0" aria-label="${escapeHTML(label)}" data-card-id="${item.model}" data-fixed-view="7/-22/0">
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
                <img class="artifact old-artifact" src="${item.oldAsset}" alt="" width="192" height="192" draggable="false">
                ${objectLayer(item, options.context)}
                <span class="compare-label compare-old">2D</span><span class="compare-label compare-new">3D</span>
                <span class="artifact-caption">${locked ? 'SEALED SPECIMEN' : achievement ? 'ACHIEVEMENT OBJECT' : subject.en + ' · 3D OBJECT'}</span>
              </div>
              <div class="card-copy">
                <div class="card-title-row"><h3 class="card-title">${escapeHTML(item.name)}</h3><span class="title-mark">${locked ? '◇' : achievement ? '✦' : '◆'}</span></div>
                <span class="card-subtitle">${escapeHTML(subtitle)}</span>
              </div>
              <span class="foil-stamp"></span>
              <footer class="card-bottom">
                <span class="rarity-name">${locked ? '未获得' : achievement ? rarity.name + '成就' : rarity.name + '藏品'}</span>
                <span class="card-serial">${escapeHTML(item.serial)}</span>
              </footer>
              ${locked ? '<span class="lock-badge">?</span>' : ''}
            </article>
          </div>
        </div>
        ${pins}
      </div>`
  }

  function captionTemplate(item, index) {
    const labels = ['BAMBOO · 9 SLATS', 'COMPASS · BRASS', 'HONOR · STAR MEDAL', 'LOCKED · GENERIC SEAL']
    return `<div class="card-item-caption" aria-hidden="true">
      <strong>${item.name}</strong><span class="caption-code">${labels[index]}</span><span class="caption-arrow">↗</span></div>`
  }

  function renderGrid() {
    grid.innerHTML = ORDER.map((key, index) => {
      const item = ITEMS[key]
      return `<figure class="card-item">${cardTemplate(item, { pins: key === 'compass', notes: document.getElementById('toggle-notes').getAttribute('aria-pressed') === 'true' })}${captionTemplate(item, index)}</figure>`
    }).join('')
    bindKeys(grid)
    grid.querySelectorAll('.object-render').forEach(handleImageFallback)
    applyView()
  }

  function bindKeys(root) {
    root.querySelectorAll('.card-object[role="button"]').forEach(card => {
      card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault(); card.click()
        }
      })
    })
  }

  function applyView() {
    document.body.dataset.objectView = objectView
    document.querySelectorAll('[data-object-view]').forEach(button => {
      const active = button.dataset.objectView === objectView
      button.classList.toggle('is-active', active)
      button.setAttribute('aria-pressed', String(active))
    })
  }

  document.querySelectorAll('[data-object-view]').forEach(button => {
    button.addEventListener('click', () => { objectView = button.dataset.objectView; applyView() })
  })

  function handleImageFallback(img) {
    img.addEventListener('error', () => {
      if (img.dataset.fallbackTried) {
        img.style.display = 'none'
        const windowEl = img.closest('.card-window')
        if (windowEl && !windowEl.querySelector('.image-load-error')) {
          const fallback = document.createElement('span')
          fallback.className = 'image-load-error'
          fallback.textContent = '藏品图暂不可用'
          windowEl.appendChild(fallback)
        }
        return
      }
      img.dataset.fallbackTried = 'true'
      img.src = img.dataset.fallbackSrc
    })
  }

  function updateViewerFallback() {
    let img = modelViewer.querySelector('.viewer-fallback')
    if (!img) {
      img = document.createElement('img')
      img.className = 'viewer-fallback'
      img.alt = `${ITEMS[currentViewerModel].name}静态模型图`
      modelViewer.appendChild(img)
    }
    img.src = `assets/rendered/${currentViewerModel}.webp`
    img.hidden = !!(renderer && !forceStatic)
    if (renderer?.canvas) renderer.canvas.hidden = !img.hidden
  }

  function showViewerModel(id) {
    currentViewerModel = id
    document.querySelectorAll('.viewer-model-btn').forEach(button => {
      const active = button.dataset.model === id
      button.classList.toggle('is-active', active)
      button.setAttribute('aria-pressed', String(active))
    })
    document.getElementById('viewer-model-name').textContent = ITEMS[id].name
    if (renderer && !forceStatic) {
      renderer.show(id)
    }
    updateViewerFallback()
  }

  document.querySelectorAll('.viewer-model-btn').forEach(button => {
    button.addEventListener('click', () => showViewerModel(button.dataset.model))
  })

  function openDetail(card) {
    const item = ITEMS[card.dataset.cardId]
    if (!item) return
    lastFocused = card
    activeDetailItem = item
    dialogStage.innerHTML = cardTemplate(item, { context: 'detail' })
    const rarity = RARITIES[item.rarity]
    const subject = SUBJECTS[item.subject]
    const locked = !!item.locked
    const achievement = !!item.kind
    const cost = item.cost || rarity.cost
    const fragmentLine = achievement
      ? '<span>成就进度 300/300</span><span>已解锁 · 荣誉记录</span>'
      : locked
        ? `<span>专属残片 ${item.fragments}/${cost}</span><span>通用残片 0（演示）</span>`
        : `<span>专属残片 ${item.fragments}/${cost}</span><span>已收入收藏册</span>`
    const actions = achievement || !locked
      ? '<button class="dialog-btn primary" id="dialog-known">知道了</button>'
      : `<button class="dialog-btn" disabled>通用换专属 3:1</button>
         <button class="dialog-btn primary is-disabled" disabled>专属兑换 ${cost}</button>
         <button class="dialog-btn" disabled>通用兑换 ${cost * 3}</button>`
    dialogInfo.innerHTML = `
      <p class="dialog-kicker">${locked ? 'SEALED OBJECT' : achievement ? 'ACHIEVEMENT OBJECT' : subject.en + ' / PROCEDURAL 3D'}</p>
      <h2 id="detail-name">${item.name}</h2>
      <div class="dialog-meta"><span>${achievement ? '荣誉成就' : subject.name}</span><span>·</span><span>${locked ? '未获得' : rarity.name}</span><span>·</span><span>${item.id}</span></div>
      <p class="dialog-intro">${item.intro}</p>
      <div class="dialog-fragments">${fragmentLine}</div>
      <div class="dialog-actions">${actions}</div>`
    detailDialog.showModal()
    detailDialog.scrollTop = 0
    const known = document.getElementById('dialog-known')
    if (known) known.addEventListener('click', () => detailDialog.close())
    const img = dialogStage.querySelector('.object-render')
    if (img) handleImageFallback(img)

    const slot = dialogStage.querySelector('.live-object-slot')
    if (slot && renderer && !forceStatic) {
      slot.appendChild(renderer.canvas)
      renderer.canvas.hidden = false
      requestAnimationFrame(() => {
        renderer.resize()
        renderer.show(item.model)
      })
    }
  }

  grid.addEventListener('click', event => {
    const card = event.target.closest('.card-object')
    if (card) openDetail(card)
  })
  document.getElementById('close-detail').addEventListener('click', () => detailDialog.close())
  detailDialog.addEventListener('click', event => {
    if (event.target !== detailDialog) return
    const r = detailDialog.getBoundingClientRect()
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) detailDialog.close()
  })
  detailDialog.addEventListener('close', () => {
    dialogStage.innerHTML = ''
    activeDetailItem = null
    if (renderer) {
      modelViewer.appendChild(renderer.canvas)
      renderer.canvas.hidden = false
      requestAnimationFrame(() => {
        renderer.resize()
        renderer.show(currentViewerModel)
      })
    }
    if (lastFocused && document.contains(lastFocused)) lastFocused.focus({ preventScroll: true })
  })

  // 页面工具：标注 / 夜间 / 静态降级。
  const notesButton = document.getElementById('toggle-notes')
  notesButton.addEventListener('click', () => {
    const active = notesButton.getAttribute('aria-pressed') !== 'true'
    notesButton.setAttribute('aria-pressed', String(active))
    document.querySelectorAll('.annotation-pin').forEach(pin => { pin.hidden = !active })
    document.getElementById('annotation-legend').hidden = !active
  })
  const themeButton = document.getElementById('toggle-theme')
  themeButton.addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme !== 'dark'
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    themeButton.setAttribute('aria-pressed', String(dark))
    document.getElementById('theme-label').textContent = dark ? '日间' : '夜间'
  })
  if (new URLSearchParams(location.search).get('theme') === 'dark') themeButton.click()

  const staticButton = document.getElementById('toggle-static')
  function syncStaticButton() {
    const staticOnly = forceStatic || !webglAvailable
    staticButton.setAttribute('aria-pressed', String(staticOnly))
    staticButton.disabled = !webglAvailable
    staticButton.title = !webglAvailable ? '当前环境无 WebGL，已使用同机位静态图' : ''
    document.getElementById('static-label').textContent = !webglAvailable ? '无 WebGL · 静态图' : forceStatic ? '返回实时 3D' : '静态降级'
    document.body.classList.toggle('objects-static', staticOnly)
  }
  staticButton.addEventListener('click', () => {
    if (!webglAvailable) return
    forceStatic = !forceStatic
    syncStaticButton()
    if (!forceStatic && renderer) showViewerModel(currentViewerModel)
    else updateViewerFallback()
  })

  // 模型规格面板。
  function renderSpec(key) {
    const view = document.getElementById('spec-view')
    if (key === 'render') {
      view.innerHTML = `
        <p class="spec-lead">所有模型使用同一相机、灯光和归一化比例。总览不运行渲染循环；只有模型切换、容器尺寸变化和详情打开时绘制。</p>
        <table class="spec-table"><tbody>
          <tr><th scope="row">藏品相机</th><td>fov 32°；position ≈ (−3.56, 1.11, 7.03)；lookAt(0,0,0)；等效 X 8° / Y −27°</td></tr>
          <tr><th scope="row">模型占比</th><td>归一化高度约 3.1–3.3 世界单位；透明画布为正方形，卡内约 118×118px</td></tr>
          <tr><th scope="row">主光 / 补光 / 轮廓</th><td>暖色 directional 1.35；冷色 fill .46；rim .58；半球光 .86</td></tr>
          <tr><th scope="row">材质</th><td>MeshStandardMaterial；metalness 铜 .62–.68 / 金 .62–.70；无 HDR、无反射探针</td></tr>
          <tr><th scope="row">色调映射</th><td>ACESFilmic，exposure 1.06；sRGB 输出；alpha 透明；无后期泛光</td></tr>
          <tr><th scope="row">阴影</th><td>WebGL 不实时投射阴影；卡片地面投影沿用 CSS，模型底部用 AO 色/接触阴影预绘制</td></tr>
          <tr><th scope="row">像素比</th><td>详情 DPR ≤ 2；列表导出 512×512 源图，thumb 宽 286px</td></tr>
          <tr><th scope="row">更新策略</th><td>按需 render；无 requestAnimationFrame 循环，无 OrbitControls，无 pointermove</td></tr>
        </tbody></table>
        <p class="spec-note"><b>边界</b><span>相机参数只针对开窗藏品，不改厚卡壳的 7° / −22°。GLB 为几何体 + 材质；罗盘盘面贴图由开发构建时生成或替换为本地纹理。</span></p>`
      return
    }
    const item = ITEMS[key]
    const fit = FIT[key]
    const stats = renderer?.stats(renderer.getModel(key)) || { triangles: '导出后统计', meshes: '—', materials: '—' }
    const rows = key === 'bamboo' ? [
      ['几何构成', '9 片带圆角竹片 + 刻痕 + 2 条编绳 + 绳结'],
      ['建议面数', '≤ 2,500 triangles；当前以导出统计为准'],
      ['厚度 / 层级', '竹片厚 .105，倒角 .018；横向微弧，不做逐片旋转动画'],
      ['适配结论', fit.verdict], ['替代方案', fit.alternative]
    ] : key === 'compass' ? [
      ['几何构成', '铜盘体 + 双环 + 悬挂环 + 36 刻度 + 星形磁针 + 轴帽'],
      ['盘面贴图', '1024² 程序 CanvasTexture；正式可压缩为 512² WebP/KTX2'],
      ['建议面数', '≤ 5,000 triangles；金属材质 3 种以内'],
      ['适配结论', fit.verdict], ['替代方案', fit.alternative]
    ] : key === 'achievement' ? [
      ['几何构成', '双层星章 + 圆章 + 绶带 + 12 片月桂 + 3 颗小星'],
      ['稀有度映射', '沿用成就 legendary 金紫；不新增第六种藏品稀有度'],
      ['建议面数', '≤ 4,000 triangles；月桂可合并为 1 个材质网格'],
      ['适配结论', fit.verdict], ['替代方案', fit.alternative]
    ] : [
      ['几何构成', '通用圆盘 + 星印 + 锁孔 + 8 个凸点；不对应真实藏品'],
      ['拥有状态', '所有未获得件可共用；建议只出静态图，不创建 WebGL'],
      ['建议面数', '≤ 1,500 triangles；实际可更低'],
      ['适配结论', fit.verdict], ['替代方案', fit.alternative]
    ]
    view.innerHTML = `<p class="spec-lead">${item.name} · ${fit.suitable}</p>
      <div class="model-stat-line"><span><b>${typeof stats.triangles === 'number' ? stats.triangles.toLocaleString() : stats.triangles}</b> triangles</span><span><b>${stats.meshes}</b> meshes</span><span><b>${stats.materials}</b> materials</span></div>
      <table class="spec-table"><tbody>${rows.map(([label, value]) => `<tr><th scope="row">${label}</th><td>${value}</td></tr>`).join('')}</tbody></table>
      <p class="spec-note"><b>设计判断</b><span>${fit.issue}</span></p>`
  }
  document.querySelectorAll('.spec-tab').forEach(button => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.spec-tab').forEach(item => {
        const active = item === button
        item.classList.toggle('is-active', active)
        item.setAttribute('aria-pressed', String(active))
      })
      renderSpec(button.dataset.spec)
    })
  })

  function renderFit() {
    document.getElementById('fit-grid').innerHTML = ORDER.map(key => {
      const item = ITEMS[key], fit = FIT[key]
      return `<article class="fit-card fit-${fit.tone}">
        <div class="fit-visual subject-${item.subject}">
          <img class="fit-old" src="${item.oldAsset}" alt="${item.name}二维原图" loading="lazy">
          <span class="fit-arrow">→</span>
          <img class="fit-new" src="assets/rendered/${key}.webp" alt="${item.name}三维静态图" loading="lazy">
        </div>
        <div class="fit-body"><span class="fit-verdict">${fit.verdict}</span><h3>${item.name}</h3><p>${fit.issue}</p><small>${fit.alternative}</small></div>
      </article>`
    }).join('')
    document.querySelectorAll('.fit-new').forEach(handleImageFallback)
  }

  function renderMiniGrid() {
    const items = [
      { name: '竹简', src: 'bamboo', model: true, rarity: '普通' },
      { name: '指南针', src: 'compass', model: true, rarity: '普通' },
      { name: '彩陶罐', old: 'his-002', rarity: '普通' },
      { name: '甲骨片', old: 'his-003', rarity: '普通' },
      { name: '未发现', src: 'locked', model: true, rarity: '神话', locked: true },
      { name: '青铜鼎', old: 'his-011', rarity: '稀有' },
      { name: '活字块', old: 'his-013', rarity: '稀有' },
      { name: '星章', src: 'achievement', model: true, rarity: '成就' },
      { name: '未发现', old: 'placeholder', rarity: '传说', locked: true },
      { name: '未发现', old: 'placeholder', rarity: '史诗', locked: true }
    ]
    document.getElementById('mini-grid').innerHTML = items.map(item => {
      const src = item.model ? `assets/rendered/${item.src}.webp` : `assets/collect/${item.old}.webp`
      return `<div class="mini-cell ${item.locked ? 'locked' : ''}">
        <div class="mini-thumb ${item.model ? 'has-3d-object' : ''}"><img src="${src}" alt="" width="192" height="192">${item.model ? '<span class="mini-3d">3D</span>' : ''}${item.locked ? '<span class="mini-lock">?</span>' : ''}</div>
        <span class="mini-name">${item.name}</span><span class="mini-rarity">${item.rarity}</span>
      </div>`
    }).join('')
  }

  // 复制接入代码。
  const apiCode = `<CollectCard3D
  :item="item"
  :owned="isOwned(item.id)"
  object-mode="auto"
  mode="detail"
/>

<!-- object-mode: auto | model | image | legacy-2d -->
<!-- 列表传 mode="grid"，始终使用预渲染 WebP -->
<!-- 未获得传通用 locked-seal，不绑定真实藏品模型 -->`
  function showToast() {
    const toast = document.getElementById('toast')
    toast.hidden = false
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { toast.hidden = true }, 1800)
  }
  document.getElementById('copy-code').addEventListener('click', async () => {
    try {
      if (navigator.clipboard && location.protocol !== 'file:') await navigator.clipboard.writeText(apiCode)
      else {
        const textarea = document.createElement('textarea')
        textarea.value = apiCode; textarea.style.position = 'fixed'; textarea.style.opacity = '0'
        document.body.appendChild(textarea); textarea.select(); document.execCommand('copy'); textarea.remove()
      }
      showToast()
    } catch { showToast() }
  })

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer)
    let binary = ''
    const chunk = 0x8000
    for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
    return btoa(binary)
  }

  document.addEventListener('object-webgl-lost', () => {
    if (!renderer) return
    webglAvailable = false
    forceStatic = true
    syncStaticButton()
    updateViewerFallback()
    const slot = dialogStage.querySelector('.live-object-slot')
    if (slot && activeDetailItem) {
      const img = document.createElement('img')
      img.className = 'object-render'
      img.src = `assets/rendered/${activeDetailItem.model}.webp`
      img.alt = ''
      slot.replaceWith(img)
      handleImageFallback(img)
    }
  })

  function init() {
    renderGrid()
    renderFit()
    renderMiniGrid()
    renderSpec('bamboo')
    syncStaticButton()
    if (webglAvailable) {
      try {
        renderer = new window.SteObjectRenderer(modelViewer)
        renderer.show(currentViewerModel)
        const totals = ORDER.reduce((sum, id) => {
          const stats = renderer.stats(renderer.getModel(id))
          sum.triangles += stats.triangles; sum.meshes += stats.meshes
          return sum
        }, { triangles: 0, meshes: 0 })
        document.getElementById('triangle-total').textContent = totals.triangles.toLocaleString()
        document.getElementById('draw-total').textContent = totals.meshes
        document.getElementById('render-mode-label').textContent = '3D 预渲染总览 / 点击卡片查看单模型实时场景'
        document.querySelectorAll('.spec-tab.is-active').forEach(button => renderSpec(button.dataset.spec))
      } catch (error) {
        console.warn('WebGL unavailable, using static object renders.', error)
        webglAvailable = false
        renderer?.canvas?.remove()
        renderer = null
        syncStaticButton()
        document.getElementById('render-mode-label').textContent = 'WebGL 不可用 / 全部使用同机位静态 WebP'
      }
    } else {
      document.getElementById('render-mode-label').textContent = '静态降级预览 / 0 个 WebGL 上下文'
    }
    updateViewerFallback()
    document.documentElement.dataset.ready = 'true'
    window.__OBJECTS__ = {
      version: '2.0', ORDER, ITEMS,
      get renderer() { return renderer },
      stats: () => ORDER.map(id => ({ id, ...(renderer?.stats(renderer.getModel(id)) || {}) })),
      capture: (id, size = 512) => renderer?.capture(id, size),
      exportGLBBase64: async id => {
        const buffer = await renderer.exportGLB(id)
        if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 12) throw new Error('GLB export returned no binary data')
        return arrayBufferToBase64(buffer)
      },
      showViewerModel,
      setView: view => { objectView = view; applyView() }
    }
  }

  init()
})()
