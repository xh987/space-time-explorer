/**
 * 化学「分子搭建」试点题库。
 *
 * 只覆盖化学七下（chemistry:lower）的 3 个知识点、5 个分子模型：
 * - 第1节 构成物质的微粒 → O₂
 * - 第2节 分子的构成 → H₂O
 * - 第2节 化学变化中分子的分与合 → H₂
 * - 第2节 分子模型图识读 → CH₄
 * - 第5节 化学式及其含义 → CO₂
 *
 * 每个模型按「原子座位」描述：slots 的坐标是画布内百分比，expect 是该座位应有的元素；
 * bonds 是座位下标连线。学生点原子零件、再点空位放入，不做拖拽。
 * 数据与组件同目录，只被分包页面引用，不进主包首屏。
 */

export const MOLECULE_ELEMENTS = {
  H: { name: '氢', tone: 'h' },
  O: { name: '氧', tone: 'o' },
  C: { name: '碳', tone: 'c' },
  N: { name: '氮', tone: 'n' }
}

// 零件盘固定给四种原子：目标分子之外的原子作为干扰项，逼学生先读化学式。
export const MOLECULE_PALETTE = ['H', 'O', 'C', 'N']

export const MOLECULE_PUZZLES = [
  {
    id: 'o2',
    formula: 'O₂',
    name: '氧气',
    chapter: 1,
    knowledgePoint: '构成物质的微粒',
    slots: [
      { x: 32, y: 50, expect: 'O' },
      { x: 68, y: 50, expect: 'O' }
    ],
    bonds: [[0, 1]],
    explanation: '1 个氧分子由 2 个氧原子构成；氧气由氧分子构成，化学式写作 O₂。'
  },
  {
    id: 'h2o',
    formula: 'H₂O',
    name: '水',
    chapter: 2,
    knowledgePoint: '分子的构成',
    slots: [
      { x: 50, y: 40, expect: 'O' },
      { x: 26, y: 70, expect: 'H' },
      { x: 74, y: 70, expect: 'H' }
    ],
    bonds: [[0, 1], [0, 2]],
    explanation: '1 个水分子由 2 个氢原子和 1 个氧原子构成，氧原子在中间，两个氢原子分别连在氧上。'
  },
  {
    id: 'h2',
    formula: 'H₂',
    name: '氢气',
    chapter: 2,
    knowledgePoint: '化学变化中分子的分与合',
    slots: [
      { x: 34, y: 50, expect: 'H' },
      { x: 66, y: 50, expect: 'H' }
    ],
    bonds: [[0, 1]],
    explanation: '电解水时，水分子分成氢原子和氧原子，氢原子两两结合成氢分子，所以氢气写作 H₂。'
  },
  {
    id: 'ch4',
    formula: 'CH₄',
    name: '甲烷',
    chapter: 2,
    knowledgePoint: '分子模型图识读',
    slots: [
      { x: 50, y: 50, expect: 'C' },
      { x: 50, y: 15, expect: 'H' },
      { x: 50, y: 85, expect: 'H' },
      { x: 16, y: 50, expect: 'H' },
      { x: 84, y: 50, expect: 'H' }
    ],
    bonds: [[0, 1], [0, 2], [0, 3], [0, 4]],
    explanation: '1 个甲烷分子由 1 个碳原子和 4 个氢原子构成；化学式右下角的数字，表示一个分子中该原子的个数。'
  },
  {
    id: 'co2',
    formula: 'CO₂',
    name: '二氧化碳',
    chapter: 5,
    knowledgePoint: '化学式及其含义',
    slots: [
      { x: 20, y: 50, expect: 'O' },
      { x: 50, y: 50, expect: 'C' },
      { x: 80, y: 50, expect: 'O' }
    ],
    bonds: [[0, 1], [1, 2]],
    explanation: '1 个二氧化碳分子由 1 个碳原子和 2 个氧原子构成，碳原子在中间，化学式写作 CO₂。'
  }
]

function chapterNo(value) {
  const matched = String(value == null ? '' : value).match(/(\d+)/)
  return matched ? Number(matched[1]) : 0
}

function isLowerVolume(volume) {
  const key = String(volume || '').toLowerCase()
  // 页面可能传册配置 key（lower）、题库 key（grade7b）或资源 key（chemistry-grade7-lower），都认
  return !key || key === 'lower' || key === 'grade7b' || key.indexOf('lower') !== -1
}

/**
 * 按「学科 + 册 + 节」取可用模型。
 * 非化学、非七下、或该节没有配置时返回空数组，页面据此不显示入口。
 */
export function getMoleculePuzzles({ subject, volume, chapter } = {}) {
  if (subject !== 'chemistry') return []
  if (!isLowerVolume(volume)) return []
  const no = chapterNo(chapter)
  if (!no) return []
  return MOLECULE_PUZZLES.filter((item) => item.chapter === no)
}
