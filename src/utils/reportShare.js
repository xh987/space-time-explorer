/**
 * reportShare.js — 学情/家长周报导出图（纯前端，无后端、无姓名）
 *
 * 数据只来自页面已经算好的数字；本模块不重新读存档，避免两个页面口径分叉。
 * 图片只在本机生成，不上传；模型层是纯函数，可在 Node 里自检。
 */

export const REPORT_CARD_WIDTH = 750
export const REPORT_CARD_HEIGHT = 1000
export const REPORT_CARD_FOOTER = '本机生成 · 不含姓名 · 不上传'

function text(value, fallback = '—') {
  const out = String(value == null ? '' : value).trim()
  return out || fallback
}

function stat(label, value) {
  return { label, value: text(value, '0') }
}

/** 家长周报：数字与 parent-report.vue 页面同源 */
export function buildParentReportCard(input = {}) {
  const weak = (Array.isArray(input.weak) ? input.weak : [])
    .slice(0, 3)
    .map((item) => `${text(item.name, '未命名')} ${text(item.percent, '—')}%`)
  return {
    kind: 'parent',
    title: '学习周报',
    range: text(input.rangeText),
    stats: [
      stat('学习天数', `${Number(input.days) || 0}/7`),
      stat('答题', input.answered),
      stat('正确率', input.rateText),
      stat('新增知识卡', input.addedCards)
    ],
    lines: [
      { label: '掌握标准', value: `达标 ${Number(input.masteryDone) || 0} / ${Number(input.masteryTotal) || 0} 课` },
      { label: '薄弱课', value: weak.length ? weak.join('、') : '暂无足够样本' }
    ],
    summary: text(input.summary),
    footer: REPORT_CARD_FOOTER
  }
}

/** 学情报告：数字与 learning-report.vue 页面同源 */
export function buildLearningReportCard(report = {}) {
  const volume = report.volume || {}
  const weak = (report.kp && Array.isArray(report.kp.shown) ? report.kp.shown : [])
    .filter((item) => item && item.tier === 'weak')
    .slice(0, 3)
    .map((item) => `${text(item.label, '未命名')} ${text(item.accuracy, '—')}%`)
  return {
    kind: 'learning',
    title: '学情报告',
    range: `截至 ${text(report.todayKey)}`,
    stats: [
      stat('本周做题', volume.answered),
      stat('本周复习', volume.reviewed),
      stat('连续学习', `${Number(volume.streak) || 0} 天`),
      stat('薄弱知识点', weak.length)
    ],
    lines: [
      { label: '一句话结论', value: text(report.conclusion) },
      { label: '薄弱知识点', value: weak.length ? weak.join('、') : '暂无足够样本' }
    ],
    summary: text(report.conclusion),
    footer: REPORT_CARD_FOOTER
  }
}

function wrap(ctx, value, maxWidth, maxLines) {
  const chars = String(value == null ? '' : value).split('')
  const lines = []
  let current = ''
  for (const char of chars) {
    const next = current + char
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current)
      current = char
      if (lines.length >= maxLines) break
    } else {
      current = next
    }
  }
  if (lines.length < maxLines && current) lines.push(current)
  if (lines.length === maxLines && chars.join('').length > lines.join('').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`
  }
  return lines
}

/** 画到 750x1000 的 canvas 上；调用方负责提供 canvas-id */
export function drawReportCard(ctx, model) {
  const width = REPORT_CARD_WIDTH
  const height = REPORT_CARD_HEIGHT
  ctx.fillStyle = '#f6f3ea'
  ctx.fillRect(0, 0, width, height)

  ctx.fillStyle = '#2f3b52'
  ctx.fillRect(0, 0, width, 180)
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 52px sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(model.title, 56, 92)
  ctx.fillStyle = '#d9deea'
  ctx.font = '26px sans-serif'
  ctx.fillText(model.range, 56, 140)

  const cardX = 40
  let y = 220
  const cardW = width - 80
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(cardX, y, cardW, 300)
  ctx.strokeStyle = '#e6e0d2'
  ctx.lineWidth = 2
  ctx.strokeRect(cardX, y, cardW, 300)

  model.stats.forEach((item, index) => {
    const col = index % 2
    const row = Math.floor(index / 2)
    const x = cardX + 30 + col * 330
    const top = y + 40 + row * 120
    ctx.fillStyle = '#7b8496'
    ctx.font = '24px sans-serif'
    ctx.fillText(item.label, x, top)
    ctx.fillStyle = '#2f3b52'
    ctx.font = 'bold 44px sans-serif'
    ctx.fillText(item.value, x, top + 52)
  })

  y += 340
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(cardX, y, cardW, 260)
  ctx.strokeStyle = '#e6e0d2'
  ctx.strokeRect(cardX, y, cardW, 260)
  model.lines.forEach((item, index) => {
    const top = y + 50 + index * 100
    ctx.fillStyle = '#7b8496'
    ctx.font = '24px sans-serif'
    ctx.fillText(item.label, cardX + 30, top)
    ctx.fillStyle = '#2f3b52'
    ctx.font = '28px sans-serif'
    wrap(ctx, item.value, cardW - 200, 2).forEach((line, lineIndex) => {
      ctx.fillText(line, cardX + 150, top + lineIndex * 36)
    })
  })

  y += 300
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(cardX, y, cardW, 180)
  ctx.strokeStyle = '#e6e0d2'
  ctx.strokeRect(cardX, y, cardW, 180)
  ctx.fillStyle = '#7b8496'
  ctx.font = '24px sans-serif'
  ctx.fillText('给家长的一句话', cardX + 30, y + 48)
  ctx.fillStyle = '#2f3b52'
  ctx.font = '28px sans-serif'
  wrap(ctx, model.summary, cardW - 60, 3).forEach((line, index) => {
    ctx.fillText(line, cardX + 30, y + 96 + index * 36)
  })

  ctx.fillStyle = '#8a8272'
  ctx.font = '22px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(model.footer, width / 2, height - 40)
  ctx.textAlign = 'left'
}

function drawToTempFile(canvasId, ctx) {
  return new Promise((resolve, reject) => {
    ctx.draw(false, () => {
      setTimeout(() => {
        uni.canvasToTempFilePath({
          canvasId,
          width: REPORT_CARD_WIDTH,
          height: REPORT_CARD_HEIGHT,
          destWidth: REPORT_CARD_WIDTH,
          destHeight: REPORT_CARD_HEIGHT,
          fileType: 'png',
          quality: 1,
          success: (res) => resolve(res.tempFilePath),
          fail: (err) => reject(new Error((err && err.errMsg) || '生成图片失败'))
        })
      }, 200)
    })
  })
}

/** 生成临时图片；依赖页面里存在对应 canvas-id */
export async function exportReportCard(model, canvasId = 'reportShareCanvas') {
  if (typeof uni === 'undefined' || !uni.createCanvasContext) {
    throw new Error('当前环境不支持 canvas 导出')
  }
  const ctx = uni.createCanvasContext(canvasId)
  drawReportCard(ctx, model)
  return drawToTempFile(canvasId, ctx)
}

/** 保存或系统分享；失败时返回可读错误，不抛出 */
export async function presentReportCard(filePath) {
  if (!filePath) return { success: false, error: '图片为空' }
  if (typeof uni === 'undefined' || typeof uni.showActionSheet !== 'function') {
    return { success: false, error: '当前平台不支持保存/分享' }
  }
  return new Promise((resolve) => {
    uni.showActionSheet({
      itemList: ['保存到相册', '系统分享'],
      success: (res) => {
        if (res.tapIndex === 0) {
          if (typeof uni.saveImageToPhotosAlbum !== 'function') {
            resolve({ success: false, error: '当前平台不支持保存到相册' })
            return
          }
          uni.saveImageToPhotosAlbum({
            filePath,
            success: () => resolve({ success: true, message: '已保存到相册' }),
            fail: (err) => resolve({ success: false, error: (err && err.errMsg) || '保存失败，请检查相册权限' })
          })
          return
        }
        if (typeof uni.shareWithSystem === 'function') {
          uni.shareWithSystem({
            type: 'image',
            imageUrl: filePath,
            success: () => resolve({ success: true, message: '已打开系统分享' }),
            fail: (err) => resolve({ success: false, error: (err && err.errMsg) || '分享取消' })
          })
          return
        }
        resolve({ success: false, error: '当前平台不支持系统分享，请改用保存到相册' })
      },
      fail: () => resolve({ success: false, error: '已取消' })
    })
  })
}
