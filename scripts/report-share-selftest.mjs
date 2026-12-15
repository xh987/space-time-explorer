/**
 * 学情/家长周报导出图模型自检（纯函数，不依赖 uni canvas）。
 * 用法：node scripts/report-share-selftest.mjs
 */
import {
  buildParentReportCard,
  buildLearningReportCard,
  drawReportCard,
  REPORT_CARD_FOOTER
} from '../src/utils/reportShare.js'

let pass = 0
let fail = 0
function check(name, ok, detail) {
  if (ok) { pass += 1; return }
  fail += 1
  console.log(`FAIL ${name}${detail ? ` :: ${detail}` : ''}`)
}

const parent = buildParentReportCard({
  rangeText: '12月8日 - 12月14日',
  days: 5,
  answered: 82,
  rateText: '91%',
  addedCards: 3,
  masteryDone: 7,
  masteryTotal: 9,
  weak: [
    { name: '新航路开辟', percent: 52 },
    { name: '辛亥革命', percent: 61 },
    { name: '明治维新', percent: 65 },
    { name: '不应出现', percent: 10 }
  ],
  summary: '这周练了 5 天、82 道题，正确率 91%。'
})
check('家长卡标题', parent.title === '学习周报')
check('家长卡四个数字', parent.stats.length === 4)
check('家长卡答题数一致', parent.stats[1].value === '82')
check('家长卡正确率一致', parent.stats[2].value === '91%')
check('薄弱课最多 3 条', parent.lines[1].value.split('、').length === 3)
check('隐私页脚', parent.footer === REPORT_CARD_FOOTER && !parent.footer.includes('姓名：'))

const learning = buildLearningReportCard({
  todayKey: '2026-12-15',
  volume: { answered: 120, reviewed: 30, streak: 6 },
  kp: {
    shown: [
      { label: '辛亥革命', accuracy: 55, tier: 'weak' },
      { label: '新航路', accuracy: 62, tier: 'weak' },
      { label: '明治维新', accuracy: 70, tier: 'weak' },
      { label: '已掌握', accuracy: 95, tier: 'mastered' }
    ]
  },
  conclusion: '历史需要先补辛亥革命。'
})
check('学情卡标题', learning.title === '学情报告')
check('学情卡做题数一致', learning.stats[0].value === '120')
check('学情卡复习数一致', learning.stats[1].value === '30')
check('学情卡只取薄弱项', learning.lines[1].value.split('、').length === 3 && !learning.lines[1].value.includes('已掌握'))
check('学情卡无姓名', !JSON.stringify(learning).includes('姓名：'))

const drawn = []
const fakeCtx = {
  measureText: (value) => ({ width: String(value).length * 14 }),
  fillText: (value) => drawn.push(String(value)),
  fillRect: () => {},
  strokeRect: () => {},
  draw: (_, callback) => callback && callback()
}
let drawError = null
try {
  drawReportCard(fakeCtx, parent)
} catch (err) {
  drawError = err
}
check('canvas 绘制不抛错', !drawError, drawError && drawError.message)
check('canvas 画出标题', drawn.includes('学习周报'))
check('canvas 画出答题数', drawn.includes('82'))
check('canvas 画出隐私页脚', drawn.includes(REPORT_CARD_FOOTER))

console.log(`报告导出模型自检 ${pass} 项通过，${fail} 项失败`)
if (fail > 0) process.exit(1)
