/**
 * 学习伙伴台词池：按场景 / 心情 / 等级 / 连对分组，每池 8 句。
 * 取句规则：同一天同一池取同一句（按日期序号取模），不做随机漂移；
 * 需要同一天内换句时传 salt（如题号），结果依然可复现。
 */

import { dateSerial } from './companion'
import { personaLine } from './companionPersona'

export const COMPANION_LINE_POOLS = {
  // 答题前 · 心情 <40
  'start:low': [
    '今天有点没精神，陪我答几题？',
    '我等你很久了，先来一组吧',
    '心情有点低，答题能让我好起来',
    '别担心，我会一直在这',
    '昨天没怎么见到你',
    '慢慢来，我陪着你',
    '答对一题，我就精神一点',
    '我们从头开始，好吗'
  ],
  // 答题前 · 心情 40-79
  'start:calm': [
    '准备好了吗？我数三下',
    '今天的题，我陪你过',
    '一组题而已，很快的',
    '我在旁边看着你',
    '先易后难，稳一点',
    '开始吧，别让我等太久',
    '十道题，一起拿下',
    '状态不错，走吧'
  ],
  // 答题前 · 心情 >=80
  'start:happy': [
    '今天状态很好，我感觉到了',
    '跟你学习，我心情特别好',
    '冲！今天全对给你看',
    '我已经准备好加油了',
    '你来了，我就有精神',
    '今天感觉能破纪录',
    '一起把这组刷掉',
    '有你在，题都不难'
  ],
  // 答对 · Lv1-2
  'correct:base': [
    '这题对得干净',
    '记住它，下次更快',
    '答对了，继续',
    '眼熟吧？我又见到它了',
    '稳，就是这个节奏',
    '这一分拿得漂亮',
    '没错，就是这样',
    '我记下了，你也记住'
  ],
  // 答对 · Lv3-5
  'correct:high': [
    '这速度，我快跟不上了',
    '你比上次快多了',
    '这题换别人要愣一下',
    '又是秒答，厉害',
    '我今天没白陪你',
    '这种题难不倒你了',
    '手感回来了',
    '继续，别停'
  ],
  // 答错
  wrong: [
    '没关系，我们再看一遍',
    '这题有点绕，我陪你拆',
    '错一次，记得更牢',
    '先看解析，我等你',
    '别急，这题确实容易混',
    '我记住了，下回提醒你',
    '看看解析，下一题再试',
    '这次不算，继续'
  ],
  // 卡住（超过 20 秒未作答）
  stuck: [
    '别急，慢慢想',
    '这题有点绕？我陪你',
    '要不要先看题干关键词',
    '深呼吸，再看看选项',
    '我在，不催你',
    '想清楚再选，稳一点',
    '卡住很正常，先排除两个',
    '需要的话，先跳过也行'
  ],
  // 连对 5 题
  'combo:5': [
    '五连对，有点东西',
    '手感来了，别停',
    '我开始期待下一题了',
    '这个状态保持住',
    '五题了，稳',
    '你越答我越精神',
    '连对的味道，记住了',
    '再来五个'
  ],
  // 连对 10 题
  'combo:10': [
    '十连对，我服了',
    '这个节奏有点吓人',
    '今天要破纪录？',
    '我已经站起来了',
    '十题全对，像话吗',
    '别停，我想看更多',
    '这波必须记下来',
    '太稳了，继续'
  ],
  // 升级
  levelUp: [
    '我又长大了一点',
    '升级了，谢谢你的题',
    '陪你学习真的有用',
    '我变强了，你也是',
    '新的一级，继续走',
    '这一级有你一半功劳',
    '我们还会更强的',
    '记住今天'
  ],
  // 断签（昨天及更早没学）
  'streak:broken': [
    '好久没见到你了',
    '我以为你把我忘了',
    '断了两天，今天补上吧',
    '回来就好，我不生气',
    '我们的记录断了',
    '今天开始，重新连上',
    '我一直在等你',
    '别再消失那么久'
  ],
  // 断签后今天补上
  'streak:resume': [
    '连上了，别断',
    '今天来了，就很好',
    '我们又有连续记录了',
    '保持住，明天见',
    '一天一题，也是进步',
    '我很喜欢这种规律',
    '明天我还在',
    '连续的感觉真好'
  ],
  // 结算 · 正确率 >=85%
  'settle:great': [
    '今天这组，漂亮',
    '正确率高得离谱',
    '我给你鼓掌',
    '这成绩，值得记下来',
    '你今天是开挂了吗',
    '我跟着你都精神了',
    '明天还想看这样的',
    '收工，骄傲一下'
  ],
  // 结算 · 60%-84%
  'settle:good': [
    '稳扎稳打，挺好',
    '错的那几题，我记住了',
    '正常发挥，继续',
    '还有提升空间',
    '这组成绩不亏',
    '明天再来一组',
    '我陪你复盘错题',
    '慢慢来，会更好'
  ],
  // 结算 · 正确率 <60%
  'settle:low': [
    '今天有点难，我知道',
    '错的题我陪你再过一遍',
    '成绩不代表什么',
    '先休息，别泄气',
    '明天从错题开始',
    '我还在，别怕',
    '这组不算，重来',
    '你已经比我刚认识你时强了'
  ],
  // 出游
  outing: [
    '我出去转转，很快回来',
    '等我带点东西回来',
    '探险去咯',
    '这次去哪呢',
    '我会想你的',
    '记得等我',
    '空手回来算我输',
    '走了，别偷懒'
  ]
}

export const COMPANION_LINE_POOL_SIZE = 8

/**
 * 按场景参数选池。scene 取值：
 * start / correct / wrong / combo / streak / settle / outing / levelUp
 * 未知场景回落到 start:calm。
 */
export function linePoolKeyFor(options = {}) {
  const mood = Number(options.mood) || 0
  const level = Number(options.level) || 1
  switch (options.scene) {
    case 'start':
      if (mood < 40) return 'start:low'
      if (mood >= 80) return 'start:happy'
      return 'start:calm'
    case 'correct':
      return level >= 3 ? 'correct:high' : 'correct:base'
    case 'wrong':
      return 'wrong'
    case 'stuck':
      return 'stuck'
    case 'combo':
      return (Number(options.combo) || 0) >= 10 ? 'combo:10' : 'combo:5'
    case 'streak':
      return options.resumed ? 'streak:resume' : 'streak:broken'
    case 'settle': {
      const accuracy = Number(options.accuracy) || 0
      if (accuracy >= 0.85) return 'settle:great'
      if (accuracy < 0.6) return 'settle:low'
      return 'settle:good'
    }
    case 'outing':
      return 'outing'
    case 'levelUp':
      return 'levelUp'
    default:
      return 'start:calm'
  }
}

/**
 * 取一句台词。dayKey 为空时按 0 处理；salt 用于同一天内按题号错开。
 * characterId 命中角色覆盖池时优先用角色台词，否则回落全局池。
 * 返回 { key, text, index, size }。
 */
export function pickCompanionLine(options = {}) {
  const key = linePoolKeyFor(options)
  const pool = personaLine(options.characterId, key) || COMPANION_LINE_POOLS[key] || COMPANION_LINE_POOLS['start:calm']
  const serial = dateSerial(options.dayKey)
  const salt = Math.max(0, Math.round(Number(options.salt) || 0))
  const base = serial === null ? 0 : serial
  const index = Math.abs(base * 31 + salt * 7 + key.length) % pool.length
  return { key, text: pool[index], index, size: pool.length }
}
