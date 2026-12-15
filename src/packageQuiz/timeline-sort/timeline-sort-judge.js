/**
 * 时间轴排序判错（纯函数）。
 *
 * 输入两组事件：correct 是正确的时间顺序，current 是学生当前排列。
 * 输出：
 * - wrongHints：每张放错的卡给出「应在某张卡之前 / 之后」，而不是笼统说“错了”
 * - feedback：第一个错位处的具体说明 + 一句因果解释（whyAfter）
 */
export function judgeTimelineOrder(correctEvents, currentEvents) {
  const correctIds = correctEvents.map((ev) => ev.id)
  const wrongPositions = []
  currentEvents.forEach((ev, index) => {
    if (correctIds[index] !== ev.id) wrongPositions.push(index)
  })

  if (!wrongPositions.length) {
    return { correct: true, wrongPositions: [], wrongHints: {}, feedback: '' }
  }

  const wrongHints = {}
  wrongPositions.forEach((index) => {
    const ev = currentEvents[index]
    const correctIndex = correctIds.indexOf(ev.id)
    if (correctIndex > index) {
      // 放早了：应排在它正确位置的前一个事件之后
      const bound = correctEvents[correctIndex - 1]
      wrongHints[ev.id] = bound ? '应在「' + bound.title + '」之后' : '应排在最前面'
    } else {
      // 放晚了：应排在它正确位置的后一个事件之前
      const bound = correctEvents[correctIndex + 1]
      wrongHints[ev.id] = bound ? '应在「' + bound.title + '」之前' : '应排在最后面'
    }
  })

  const first = wrongPositions[0]
  const expected = correctEvents[first]
  const prev = correctEvents[first - 1]
  const next = correctEvents[first + 1]
  let relation = ''
  if (prev && next) relation = '「' + prev.title + '」之后、「' + next.title + '」之前'
  else if (prev) relation = '「' + prev.title + '」之后'
  else if (next) relation = '「' + next.title + '」之前'
  const reason = expected.whyAfter || expected.brief || ''
  const feedback = '第 ' + (first + 1) + ' 位应该是「' + expected.title + '」（' + expected.date + '）' +
    (relation ? '，它排在' + relation : '') + '。' + reason

  return { correct: false, wrongPositions, wrongHints, feedback }
}
