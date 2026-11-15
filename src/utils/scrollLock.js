/**
 * H5 弹层滚动锁
 * 打开弹层时锁住底层页面滚动，关闭时恢复；引用计数支持多层弹层叠加。
 * 小程序端没有 document，直接跳过，由平台自身的弹层机制处理。
 */
let lockCount = 0
let savedOverflow = ''
let savedPaddingRight = ''

export function lockPageScroll() {
  // #ifdef H5
  if (typeof document === 'undefined') return
  if (lockCount === 0) {
    const body = document.body
    savedOverflow = body.style.overflow
    savedPaddingRight = body.style.paddingRight
    // 补偿滚动条宽度，避免锁定时页面横向跳动
    const scrollbar = window.innerWidth - document.documentElement.clientWidth
    body.style.overflow = 'hidden'
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`
  }
  lockCount += 1
  // #endif
}

export function unlockPageScroll() {
  // #ifdef H5
  if (typeof document === 'undefined') return
  if (lockCount === 0) return
  lockCount -= 1
  if (lockCount === 0) {
    document.body.style.overflow = savedOverflow
    document.body.style.paddingRight = savedPaddingRight
  }
  // #endif
}

/** 页面卸载兜底：弹层还开着就返回时，强制释放锁，避免下个页面 body 仍不能滚 */
export function resetPageScroll() {
  // #ifdef H5
  if (typeof document === 'undefined') return
  lockCount = 0
  document.body.style.overflow = savedOverflow
  document.body.style.paddingRight = savedPaddingRight
  // #endif
}
