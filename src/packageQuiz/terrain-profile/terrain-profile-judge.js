/**
 * 地形剖面判读判错（纯函数）。
 *
 * 学生点选一幅剖面图 / 一个地形选项后调用：
 * - 选对：返回该题的规则与解释
 * - 选错：返回这个错误选项自己的提示，指出它在等高线判读上错在哪，而不是笼统说“错了”
 * - 没选：提示先选再检查
 */
export function judgeTerrainProfile(puzzle, optionId) {
  if (!puzzle) return { correct: false, feedback: '' }
  const options = puzzle.options || []
  const option = options.find((item) => item.id === optionId)
  if (!option) {
    return { correct: false, feedback: '先在下面选一项，再点「检查」。' }
  }

  if (option.id === puzzle.answer) {
    return {
      correct: true,
      feedback: '✓ 判读正确！' + (puzzle.explanation || '')
    }
  }

  const fallback = puzzle.rule || '再看看等高线的弯曲方向和疏密。'
  return {
    correct: false,
    feedback: option.hint || fallback
  }
}
