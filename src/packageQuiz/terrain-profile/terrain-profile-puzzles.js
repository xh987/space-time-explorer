/**
 * 地理「地形剖面判读」试点题库。
 *
 * 覆盖 5 个知识点、5 道题：
 * - 七上第5课 地形图的判读 → 地形剖面图的判读（山谷）
 * - 七上第5课 地形图的判读 → 山地部位判读（鞍部）
 * - 七上第5课 地形图的判读 → 等高线与坡度（疏密判陡缓）
 * - 七上第8课 世界的地形 → 陆地五种地形（按剖面反推地形类型）
 * - 八上第44课 地形和地势 → 我国地势特征（三级阶梯）
 *
 * 题目只做点按选择，不做拖拽。map 用百分比坐标描述等高线示意：
 * - kind: 'chevron' 等高线呈 V 形弯曲；dir='up' 凸向高处（山谷），'down' 凸向低处（山脊）
 * - kind: 'rings' 闭合等高线圈（山顶）；两个圈之间是鞍部
 * - kind: 'parallel' 平行等高线，xs 为每条线的横向位置，越密坡越陡
 * - kind: 'none' 不给等高线，直接给剖面图让学生反推地形类型 / 地势特征
 *
 * 数据与组件同目录，只被分包页面引用，不进主包首屏，也没有任何网络请求。
 */

export const TERRAIN_PROFILE_PUZZLES = [
  {
    id: 'valley',
    title: '山谷还是山脊',
    volume: 'upper',
    chapter: 5,
    knowledgePoint: '地形剖面图的判读',
    prompt: '沿 A—B 线切开，哪幅剖面图最符合？',
    map: {
      kind: 'chevron',
      dir: 'up',
      contourYs: [22, 38, 54],
      half: 36,
      rise: 16,
      line: { x1: 8, y1: 60, x2: 92, y2: 60 },
      topLabel: '高处 300 米',
      bottomLabel: '低处 100 米',
      caption: '等高距 100 米；等高线弯曲部分凸向高处'
    },
    options: [
      {
        id: 'ridge',
        label: '甲',
        profile: [22, 36, 48, 60, 70, 76, 70, 60, 48, 36, 22],
        hint: '你选的是山脊剖面。山脊的等高线凸向海拔低处，剖面中间高、两侧低；图中几条等高线都凸向高处（300 米一侧），A—B 穿过的是中间低的山谷。'
      },
      {
        id: 'valley',
        label: '乙',
        profile: [74, 62, 50, 38, 28, 22, 28, 38, 50, 62, 74],
        hint: ''
      },
      {
        id: 'slope',
        label: '丙',
        profile: [76, 72, 68, 64, 60, 56, 52, 48, 44, 40, 36],
        hint: '你选的是单向坡。单向坡的等高线大致平行，不会在中段出现明显弯曲；图中等高线在中间明显弯折，A—B 穿过的是两侧高、中间低的谷地。'
      }
    ],
    answer: 'valley',
    rule: '等高线向海拔高处凸出，弯曲部分中间低、两侧高，是山谷。',
    explanation: '等高线凸向高处，说明中间比两侧低，A—B 穿过的是一条山谷，所以剖面呈中间低、两侧高的 V 形。'
  },
  {
    id: 'saddle',
    title: '两个山顶之间',
    volume: 'upper',
    chapter: 5,
    knowledgePoint: '山地部位判读',
    prompt: '沿 A—B 线切开，哪幅剖面图最符合？',
    map: {
      kind: 'rings',
      rings: [
        { x: 20, y: 30, w: 36, h: 36, rot: -8 },
        { x: 30, y: 40, w: 16, h: 16, rot: 0 },
        { x: 64, y: 36, w: 30, h: 30, rot: 10 },
        { x: 72, y: 44, w: 14, h: 14, rot: 0 }
      ],
      line: { x1: 8, y1: 58, x2: 92, y2: 58 },
      caption: '左右两组闭合等高线各是一个山顶，中间的低洼处是鞍部'
    },
    options: [
      {
        id: 'peak',
        label: '甲',
        profile: [16, 28, 44, 62, 78, 86, 78, 62, 44, 28, 16],
        hint: '你选的是单个山顶的剖面。图中有左右两组闭合等高线，说明有两个山顶，剖面不会只有一个尖峰。'
      },
      {
        id: 'valley',
        label: '乙',
        profile: [78, 66, 54, 42, 30, 22, 16, 24, 38, 54, 68],
        hint: '你选的是山谷剖面。山谷的等高线凸向高处；图中是两组闭合等高线，中间虽然低，但属于两个山顶之间的鞍部，不是谷地。'
      },
      {
        id: 'saddle',
        label: '丙',
        profile: [30, 46, 62, 72, 66, 50, 38, 42, 58, 70, 58],
        hint: ''
      }
    ],
    answer: 'saddle',
    rule: '两个山顶之间的低洼部位是鞍部，剖面呈两个峰、中间凹的 M 形。',
    explanation: '左右各有一个山顶，A—B 中间的等高线断开、地势降低，是连接两个山顶的鞍部，剖面因此有两个峰、中间低。'
  },
  {
    id: 'slope',
    title: '哪边坡更陡',
    volume: 'upper',
    chapter: 5,
    knowledgePoint: '等高线与坡度',
    prompt: '等高距相同，沿 A—B 线的坡度变化是？',
    map: {
      kind: 'parallel',
      xs: [10, 22, 34, 46, 60, 66, 72, 78, 84],
      line: { x1: 8, y1: 50, x2: 92, y2: 50 },
      caption: '同一幅图里，等高线越密集，坡面越陡'
    },
    options: [
      {
        id: 'steep-west',
        label: '甲',
        profile: [6, 18, 34, 50, 64, 76, 84, 90, 94, 97, 100],
        hint: '你选的是西陡东缓。图中西侧（A 一侧）等高线间距大、东侧（B 一侧）间距小；等高线越密坡越陡，应该是东侧更陡。'
      },
      {
        id: 'steep-east',
        label: '乙',
        profile: [8, 14, 20, 26, 32, 38, 48, 64, 82, 94, 100],
        hint: ''
      },
      {
        id: 'even',
        label: '丙',
        profile: [6, 15, 24, 33, 42, 51, 60, 69, 78, 87, 96],
        hint: '你选的是两侧一样陡。可图中等高线明显一边疏、一边密：西侧稀疏、东侧密集，坡度不可能相同。'
      }
    ],
    answer: 'steep-east',
    rule: '等高线越密集坡越陡，越稀疏坡越缓。',
    explanation: 'A 侧等高线间距大，坡缓；B 侧几条等高线挤在一起，坡陡。所以剖面先缓慢上升，接近 B 时快速升高。'
  },
  {
    id: 'landform',
    title: '看剖面认地形',
    volume: 'upper',
    chapter: 8,
    knowledgePoint: '陆地五种地形',
    prompt: '这幅剖面图反映的地形类型最可能是？',
    map: { kind: 'none' },
    chart: {
      values: [10, 11, 9, 10, 12, 10, 9, 11, 10, 9, 10],
      caption: '沿某地作的剖面示意，沿线海拔约 150 米，地面起伏很小',
      left: 'A',
      right: 'B'
    },
    options: [
      {
        id: 'hills',
        label: '甲',
        text: '丘陵',
        hint: '丘陵海拔多在 200—500 米，地面起伏较大、坡度较陡；这条剖面几乎是一条平线，海拔也只有约 150 米。'
      },
      {
        id: 'plain',
        label: '乙',
        text: '平原',
        hint: ''
      },
      {
        id: 'plateau',
        label: '丙',
        text: '高原',
        hint: '高原海拔多在 500 米以上，顶面平坦但边缘陡峭；这条剖面海拔只有约 150 米，不符合高原。'
      }
    ],
    answer: 'plain',
    rule: '平原海拔一般在 200 米以下，地面平坦广阔。',
    explanation: '剖面海拔约 150 米、起伏很小，符合平原“海拔低、地面平坦”的特点；丘陵起伏更大，高原海拔更高。'
  },
  {
    id: 'china-relief',
    title: '我国地势剖面',
    volume: 'grade8a',
    chapter: 44,
    knowledgePoint: '我国地势特征',
    prompt: '这幅剖面图反映的我国地势特征是？',
    map: { kind: 'none' },
    chart: {
      values: [96, 92, 88, 68, 64, 48, 44, 30, 22, 18, 15],
      caption: '沿 30°N 附近自西向东的剖面示意',
      left: '西',
      right: '东'
    },
    options: [
      {
        id: 'east-high',
        label: '甲',
        text: '东高西低，呈三级阶梯',
        hint: '剖面左端是西、右端是东，高度从西向东逐级下降，不是东高西低。'
      },
      {
        id: 'west-high',
        label: '乙',
        text: '西高东低，呈三级阶梯',
        hint: ''
      },
      {
        id: 'middle-low',
        label: '丙',
        text: '南北高、中间低',
        hint: '这条剖面是自西向东切的，方向不是南北；剖面高度一路向东下降，看不出南北高、中间低。'
      }
    ],
    answer: 'west-high',
    rule: '我国地势西高东低，大致呈三级阶梯分布。',
    explanation: '剖面自西向东逐级下降，对应我国西高东低、呈三级阶梯的地势特征：青藏高原最高，向东是盆地和高原，再向东是平原和丘陵。'
  }
]

function chapterNo(value) {
  const matched = String(value == null ? '' : value).match(/(\d+)/)
  return matched ? Number(matched[1]) : 0
}

// 页面可能传题库 key（grade7a），统一成册配置 key（upper）
const VOLUME_ALIAS = { grade7a: 'upper', grade7b: 'lower' }

/**
 * 按「学科 + 册 + 课」取可用的剖面判读题。
 * 非地理、该册该课没有配置时返回空数组，页面据此不显示入口。
 */
export function getTerrainProfilePuzzles({ subject, volume, chapter } = {}) {
  if (subject !== 'geography') return []
  const no = chapterNo(chapter)
  if (!no) return []
  const raw = String(volume || '')
  const key = VOLUME_ALIAS[raw] || raw
  return TERRAIN_PROFILE_PUZZLES.filter((item) => item.volume === key && item.chapter === no)
}
