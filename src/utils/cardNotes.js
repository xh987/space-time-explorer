/**
 * 卡面笔记：块标识与文本约束。
 *
 * 笔记只挂在卡面已有块上，不复制卡正文；块 id 只记位置（第几条），
 * 卡内容改版后用户那句话仍独立存在。
 */

export const NOTE_MAX = 60
// 全量上限（含删除墓碑），超出按 at 保留最近
export const NOTE_LIMIT = 500

const BLOCK_LABELS = {
  p1: '核心考点 1',
  p2: '核心考点 2',
  p3: '核心考点 3',
  p4: '核心考点 4',
  p5: '核心考点 5',
  c1: '关键结论',
  e1: '易错点 1',
  e2: '易错点 2',
  e3: '易错点 3'
}

export function isNoteBlock(id) {
  return Object.prototype.hasOwnProperty.call(BLOCK_LABELS, id)
}

export function blockLabel(id) {
  return BLOCK_LABELS[id] || '笔记'
}

/** 去首尾空白后按字符（code point）截 60 字 */
export function clampNoteText(text) {
  return [...String(text == null ? '' : text).trim()].slice(0, NOTE_MAX).join('')
}

export function noteTextLength(text) {
  return [...String(text == null ? '' : text)].length
}

/** 统计一张卡的非空笔记数 */
export function countCardNotes(notes) {
  if (!notes || typeof notes !== 'object') return 0
  let count = 0
  Object.keys(notes).forEach((id) => {
    if (isNoteBlock(id) && notes[id] && notes[id].text) count++
  })
  return count
}

/** 全量非空条数 */
export function countAllNotes(cardNotes) {
  if (!cardNotes || typeof cardNotes !== 'object') return 0
  let count = 0
  Object.keys(cardNotes).forEach((cardId) => {
    count += countCardNotes(cardNotes[cardId])
  })
  return count
}
