/**
 * 伙伴角色行为层：台词覆盖池、心情曲线、非竞争加成。
 * 角色不参与外观，外观统一由 partnerCatalog 的骨架 + 分层装扮决定。
 * 加成只允许落在伙伴经验与出游结算，禁止进入答题判分链路。
 */

export const DEFAULT_MOOD_CURVE = { decay: 20, feed: 25, answerGain: 1, answerCap: 60 }

const SAGE_LINES = {
  'start:calm': [
    '先看题干，再动笔，别急着选',
    '这组题我陪你拆，按知识点走',
    '会做的先拿稳，再回头啃难的',
    '遇到没见过的，先找时间线',
    '我们按顺序来，别跳步',
    '把题读完，关键词通常在最后',
    '今天不求快，求准',
    '准备好了就说一声，我开始记'
  ],
  'correct:base': [
    '这题考的是因果，不是时间顺序',
    '记住这条线，下次直接秒',
    '对得很稳，这个点你抓准了',
    '这题的关键在题干最后一句',
    '归纳一下：同类题都这么问',
    '这一步推理是干净的',
    '这个知识点，你算是拿下了',
    '别只记答案，记它为什么对'
  ],
  wrong: [
    '错在这里不亏，正好补一个空',
    '先看解析，我把因果给你捋一遍',
    '这题绕在时间上，不是你记错',
    '排除法用得没问题，只是最后一步偏了',
    '把这个选项抄进错题本，值',
    '错的不是知识，是读题顺序',
    '再看一眼题干限定词，答案就出来了',
    '慢慢来，这题确实容易混'
  ],
  'combo:5': [
    '五连对，说明方法已经稳了',
    '这个节奏，可以再快一点',
    '连对不是运气，是你读题变快了',
    '保持这个判断顺序',
    '五题了，状态正好',
    '接下来别松，难点在后面',
    '这种连续正确，值得记一笔',
    '再来五个，凑个整'
  ],
  settle: [
    '这组成绩不错，错的题我标出来了',
    '复盘先看错题，再看耗时',
    '正确率上去了，下一步练速度',
    '这套方法有效，明天继续',
    '错的那几题，都是同一个知识点',
    '今天这组，可以收工',
    '明天从错题开始，效率更高',
    '进步是一点点攒出来的'
  ],
  outing: [
    '我出去找点资料，很快回来',
    '这次去看看旧地图',
    '等我带一页笔记回来',
    '路上的见闻，回来讲给你',
    '我去去就回，别偷懒',
    '顺便把错题带上，路上想想',
    '空手回来算我没学到东西',
    '走了，回来抽查你'
  ]
}

const SCOUT_LINES = {
  'start:calm': [
    '别停，手感正热',
    '这组题，我们冲一把',
    '先挑顺手的，把节奏拉起来',
    '你在前面选，我在后面看时间',
    '今天目标：比上次少错一道',
    '准备好了就上，别磨蹭',
    '我数三下，直接开',
    '这组不难，速战速决'
  ],
  'correct:base': [
    '漂亮，这个速度可以',
    '手感来了，别停',
    '这题你几乎没犹豫',
    '记住这个感觉',
    '稳，下一题继续',
    '这一分拿得干脆',
    '你比上次快多了',
    '保持住，别松劲'
  ],
  wrong: [
    '没事，这题确实容易看走眼',
    '先深呼吸，我们回题干',
    '错一道不影响节奏，继续',
    '这题我陪你再看一遍',
    '别急，下一次就绕开了',
    '错的记下来，回头我提醒你',
    '稳住，别让一道题带偏',
    '这次不算，往前看'
  ],
  'combo:5': [
    '五连对，有点东西',
    '这波连对，我给你记着',
    '手感正热，继续冲',
    '五题了，还没卡壳',
    '这个节奏我喜欢',
    '再来五个，别停',
    '你越答我越精神',
    '连对的味道，记住它'
  ],
  settle: [
    '今天这组，速度不错',
    '错的那几题，下次绕开',
    '成绩稳住了，可以加码',
    '明天试试更快的节奏',
    '这组打得漂亮，收工',
    '复盘一下，明天继续',
    '有进步，我看得出来',
    '下次目标：再少错一道'
  ],
  outing: [
    '我出去转转，很快回来',
    '这次去远一点的地方',
    '等我带点东西回来',
    '猜猜我给你带什么',
    '空手回来算我输',
    '我去探路，你别偷懒',
    '回来给你讲路上的事',
    '走了，记得等我'
  ]
}

export const PERSONAS = {
  'char-sage': {
    id: 'char-sage',
    name: '学者',
    tagline: '治学 · 稳',
    sample: '这题考的是因果，不是时间顺序',
    moodCurve: { decay: 18, feed: 22, answerGain: 1, answerCap: 60 },
    expPercent: 10,
    outingCoinPercent: 0,
    lines: SAGE_LINES
  },
  'char-scout': {
    id: 'char-scout',
    name: '侦察',
    tagline: '探索 · 冲',
    sample: '别停，手感正热',
    moodCurve: { decay: 22, feed: 28, answerGain: 1, answerCap: 60 },
    expPercent: 0,
    outingCoinPercent: 10,
    lines: SCOUT_LINES
  }
}

export function personaOf(characterId) {
  return PERSONAS[characterId] || null
}

export function moodCurveOf(characterId) {
  const persona = personaOf(characterId)
  return (persona && persona.moodCurve) || DEFAULT_MOOD_CURVE
}

export function personaExpPercent(characterId) {
  const persona = personaOf(characterId)
  return (persona && persona.expPercent) || 0
}

export function personaOutingCoinPercent(characterId) {
  const persona = personaOf(characterId)
  return (persona && persona.outingCoinPercent) || 0
}

/**
 * 角色台词：只覆盖高频池；settle 池覆盖 settle:great/good/low 三种。
 * 未覆盖的池返回 null，由全局池回落。
 */
export function personaLine(characterId, poolKey) {
  const persona = personaOf(characterId)
  if (!persona || !poolKey) return null
  if (persona.lines[poolKey]) return persona.lines[poolKey]
  if (poolKey.indexOf('settle:') === 0 && persona.lines.settle) return persona.lines.settle
  return null
}
