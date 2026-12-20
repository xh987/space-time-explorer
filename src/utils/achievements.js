/**
 * 成就系统定义
 *
 * 119 条成就按系列分组，每档只读取现有 store / user store 字段，不新增埋点。
 * 条件与进度共用同一份 metric/target，避免「条件能解锁但进度条不同步」。
 */

import { getUnlockProgress, TIMELINE_TOTAL_EVENTS } from './timelineMeta'
import { ATLAS_TOTAL, ATLAS_LEVEL_TOTAL, ATLAS_SUBJECTS, countAtlasCollected, getChapterStars } from './knowledgeAtlas'
import { getUnlockedChapters, parseLevelId, buildChapterTag } from './levelUtils'
import { countOwnedCards } from './cardUnlock'
import { getDailyQuizState, getLocalDateKey, getQuestionSubjectById } from './dailyQuiz'
import { useGameStore } from '../stores'
import { useUserStore } from '../stores/user'
import { dataManager } from './dataManager'
import { WEEKLY_TASKS, getWeekKey, isAnsweredExam, getAnswerStatsInRange } from './weeklyTasks'
import { getUnifiedAnswerTotals } from './metrics'
import { collectibleById } from './collectibles'
import {
  ACHIEVEMENT_UNLOCK_DEFS,
  ACHIEVEMENT_UNLOCK_SERIES_KEY,
  evaluateUnlockCondition,
  getUnlockAchievementProgress,
  settleAchievementUnlocks,
  summarizeUnlockStats
} from './achievementUnlocks'

// 当前周常任务 id 集合：成就计数只认当前 8 条，旧版遗留 id 不参与
const WEEKLY_TASK_IDS = new Set(WEEKLY_TASKS.map((t) => t.id))

// 稀有度奖励表：结算时按此表合计发放，同一成就 id 只发一次
export const ACHIEVEMENT_REWARDS = {
  common: { coins: 10, exp: 5 },
  rare: { coins: 25, exp: 15 },
  epic: { coins: 60, exp: 40 },
  legendary: { coins: 150, exp: 100 }
}

// 扩容批次：奖励只发解锁物，金币与经验均为 0
const ZERO_REWARD = { coins: 0, exp: 0 }

// 系列顺序即成就墙的展示顺序，档间跨度整体呈「前快后慢」
export const ACHIEVEMENT_SERIES = [
  { key: 'answer', name: '答题量', icon: '📝', desc: '累计作答，从第 1 题到第 3000 题' },
  { key: 'correct', name: '答对量', icon: '✅', desc: '答对越多，知识根基越稳' },
  { key: 'accuracy', name: '正确率', icon: '🎯', desc: '在足够题量上保持高正确率' },
  { key: 'combo', name: '连击', icon: '🔥', desc: '一口气答对，不断连' },
  { key: 'sprint', name: '冲刺', icon: '⚡', desc: '抢答赛最佳答对题数' },
  { key: 'weekly', name: '周常', icon: '📆', desc: '每周完成任务，保持学习节奏' },
  { key: 'cards', name: '知识卡', icon: '🃏', desc: '收集答题与出游获得的知识卡' },
  { key: 'atlas', name: '图鉴', icon: '📖', desc: '图鉴收录的课次数量' },
  { key: 'companion', name: '伙伴成长', icon: '🌱', desc: '学习伙伴的等级与经验' },
  { key: 'outing', name: '伙伴出游', icon: '🧳', desc: '和伙伴一起出门看世界' },
  { key: 'collection', name: '旅途收藏', icon: '🗿', desc: '出游发现的收藏品件数' },
  { key: 'study', name: '学习天数', icon: '📅', desc: '累计学习天数，答题即算' },
  { key: 'streak', name: '连续打卡', icon: '🔔', desc: '每日一题连续签到天数' },
  { key: 'wrong', name: '错题攻克', icon: '🛠️', desc: '错题重练答对与彻底掌握' },
  { key: 'review', name: '复习巩固', icon: '🔁', desc: '复习队列毕业题数' },
  { key: 'levels', name: '关卡通关', icon: '🗺️', desc: '通关的关卡数量' },
  { key: 'stars', name: '三星关卡', icon: '⭐', desc: '拿到三星评价的关卡数量' },
  { key: 'chapters', name: '章节覆盖', icon: '📚', desc: '练习过的章节数量' },
  { key: 'volume', name: '册别通关', icon: '📕', desc: '单册全部课次三关通关' },
  { key: 'subject', name: '学科制霸', icon: '🎓', desc: '单学科全部册别通关' },
  { key: 'timeline', name: '时间轴', icon: '🏛️', desc: '解锁的历史事件数量' },
  { key: 'reading', name: '阅读', icon: '📜', desc: '阅读过的历史事件详情' },
  { key: 'challenge', name: '挑战关', icon: '🏆', desc: '挑战关的最佳星级数量' },
  { key: 'perfect', name: '完美与速通', icon: '💯', desc: '全对、满正确率与快速通关' },
  { key: 'wardrobe', name: '衣橱收藏', icon: '👗', desc: '伙伴装扮的收集进度' },
  { key: 'cardread', name: '卡片研读', icon: '🔍', desc: '翻开过的不同知识卡张数' },
  { key: 'daily', name: '每日一题', icon: '📅', desc: '每日一题的完成天数与连签' },
  { key: 'exam', name: '限时小卷', icon: '📝', desc: '完成限时小卷的场次' },
  { key: 'balance', name: '五科均衡', icon: '⚖️', desc: '五个学科各自答对的题量' },
  { key: ACHIEVEMENT_UNLOCK_SERIES_KEY, name: '星芽装扮', icon: '🎁', desc: '完成学习与收藏目标，解锁 100 件星芽成就饰品' },
  { key: 'meta', name: '成就收集', icon: '🏅', desc: '累计解锁的成就数量' }
]

const UNLOCK_CATEGORY_ICONS = {
  answer: '📝',
  study: '📅',
  streak: '🔥',
  collection: '🧳',
  wrong: '🧠',
  cards: '🃏',
  accuracy: '🎯',
  subject: '⚖️',
  challenge: '🏆',
  levels: '🗺️',
  contentHold: '🛡️',
  contentReview: '🛡️'
}

// 每档字段：
// id 保持历史 id 不变，老存档已解锁的成就不会丢失
// metric 指向 calculateStats 的输出字段；sample 仅正确率系列使用，表示最少题量
const SERIES_DEFS = {
  answer: [
    { id: 'first_blood', name: '初出茅庐', description: '完成首次答题', icon: '🎯', rarity: 'common', metric: 'totalAnsweredAll', target: 1 },
    { id: 'answer_30', name: '渐入佳境', description: '累计答题 50 题', icon: '📗', rarity: 'common', metric: 'totalAnsweredAll', target: 50 },
    { id: 'total_100', name: '勤学苦练', description: '累计答题 150 题', icon: '📝', rarity: 'common', metric: 'totalAnsweredAll', target: 150 },
    { id: 'total_500', name: '学海无涯', description: '累计答题 500 题', icon: '🎓', rarity: 'rare', metric: 'totalAnsweredAll', target: 500 },
    { id: 'answer_1500', name: '题海行者', description: '累计答题 1500 题', icon: '🧗', rarity: 'epic', metric: 'totalAnsweredAll', target: 1500 },
    { id: 'answer_3000', name: '万题归一', description: '累计答题 3000 题', icon: '🌌', rarity: 'legendary', metric: 'totalAnsweredAll', target: 3000 },
    { id: 'answer_4500', name: '题海巡航', description: '累计答题 4500 题', icon: '🛰️', rarity: 'epic', metric: 'totalAnsweredAll', target: 4500 },
    { id: 'answer_6000', name: '半程题海', description: '累计答题 6000 题', icon: '🌊', rarity: 'epic', metric: 'totalAnsweredAll', target: 6000 },
    { id: 'answer_9000', name: '题海领航', description: '累计答题 9000 题', icon: '🧭', rarity: 'legendary', metric: 'totalAnsweredAll', target: 9000 },
    { id: 'answer_12250', name: '全库贯通', description: '累计答题 12250 题', icon: '🌠', rarity: 'legendary', metric: 'totalAnsweredAll', target: 12250 }
  ],
  correct: [
    { id: 'correct_30', name: '小有所成', description: '累计答对 60 题', icon: '🌱', rarity: 'common', metric: 'totalCorrectAll', target: 60 },
    { id: 'hundred_questions', name: '百题斩', description: '累计答对 150 题', icon: '⚔️', rarity: 'rare', metric: 'totalCorrectAll', target: 150 },
    { id: 'correct_300', name: '稳扎稳打', description: '累计答对 300 题', icon: '🧱', rarity: 'rare', metric: 'totalCorrectAll', target: 300 },
    { id: 'master_scholar', name: '学霸', description: '累计答对 500 题', icon: '📚', rarity: 'epic', metric: 'totalCorrectAll', target: 500 },
    { id: 'correct_1200', name: '千题斩', description: '累计答对 1200 题', icon: '🗡️', rarity: 'epic', metric: 'totalCorrectAll', target: 1200 },
    { id: 'correct_2500', name: '答对如流', description: '累计答对 2500 题', icon: '🌊', rarity: 'legendary', metric: 'totalCorrectAll', target: 2500 },
    { id: 'correct_3500', name: '答对三千', description: '累计答对 3500 题', icon: '🎯', rarity: 'epic', metric: 'totalCorrectAll', target: 3500 },
    { id: 'correct_5000', name: '答对五千', description: '累计答对 5000 题', icon: '🏹', rarity: 'epic', metric: 'totalCorrectAll', target: 5000 },
    { id: 'correct_7000', name: '答对七千', description: '累计答对 7000 题', icon: '🛡️', rarity: 'legendary', metric: 'totalCorrectAll', target: 7000 },
    { id: 'correct_9000', name: '答对九千', description: '累计答对 9000 题', icon: '👑', rarity: 'legendary', metric: 'totalCorrectAll', target: 9000 }
  ],
  accuracy: [
    { id: 'accuracy_60', name: '稳过及格线', description: '答满 50 题且正确率 ≥60%', icon: '🟢', rarity: 'common', metric: 'accuracyPct', target: 60, sample: 50 },
    { id: 'accuracy_70', name: '基础扎实', description: '答满 100 题且正确率 ≥70%', icon: '🟩', rarity: 'rare', metric: 'accuracyPct', target: 70, sample: 100 },
    { id: 'accuracy_75', name: '准确可靠', description: '答满 200 题且正确率 ≥75%', icon: '🧭', rarity: 'rare', metric: 'accuracyPct', target: 75, sample: 200 },
    { id: 'accuracy_80', name: '游刃有余', description: '答满 400 题且正确率 ≥80%', icon: '🎖️', rarity: 'epic', metric: 'accuracyPct', target: 80, sample: 400 },
    { id: 'accuracy_85', name: '精准答题', description: '答满 700 题且正确率 ≥85%', icon: '🔬', rarity: 'epic', metric: 'accuracyPct', target: 85, sample: 700 },
    { id: 'accuracy_90', name: '近乎完美', description: '答满 1000 题且正确率 ≥90%', icon: '💎', rarity: 'legendary', metric: 'accuracyPct', target: 90, sample: 1000 },
    { id: 'accuracy_92', name: '稳如磐石', description: '答满 1500 题且正确率 ≥92%', icon: '🪨', rarity: 'legendary', metric: 'accuracyPct', target: 92, sample: 1500 },
    { id: 'accuracy_95', name: '登峰造极', description: '答满 2500 题且正确率 ≥95%', icon: '🏔️', rarity: 'legendary', metric: 'accuracyPct', target: 95, sample: 2500 }
  ],
  combo: [
    { id: 'combo_5', name: '小试连击', description: '达成 8 连击', icon: '✨', rarity: 'common', metric: 'maxCombo', target: 8 },
    { id: 'combo_master', name: '连击达人', description: '达成 12 连击', icon: '🔥', rarity: 'rare', metric: 'maxCombo', target: 12 },
    { id: 'combo_15', name: '连击高手', description: '达成 15 连击', icon: '🌪️', rarity: 'rare', metric: 'maxCombo', target: 15 },
    { id: 'combo_30', name: '连击宗师', description: '达成 16 连击', icon: '🌩️', rarity: 'epic', metric: 'maxCombo', target: 16 },
    { id: 'combo_god', name: '连击之神', description: '达成 18 连击', icon: '⚡', rarity: 'epic', metric: 'maxCombo', target: 18 },
    { id: 'combo_50', name: '连击传说', description: '单局达成 20 连击（闯关 / 复习）', icon: '🌋', rarity: 'legendary', metric: 'maxCombo', target: 20 }
  ],
  sprint: [
    { id: 'sprint_3', name: '起跑', description: '抢答赛答对 5 题', icon: '🏁', rarity: 'common', metric: 'sprintBestCorrect', target: 5 },
    { id: 'sprint_5', name: '加速', description: '抢答赛答对 8 题', icon: '🛼', rarity: 'common', metric: 'sprintBestCorrect', target: 8 },
    { id: 'sprint_8', name: '冲刺', description: '抢答赛答对 10 题', icon: '🏃', rarity: 'rare', metric: 'sprintBestCorrect', target: 10 },
    { id: 'sprint_10', name: '高速冲刺', description: '抢答赛答对 12 题', icon: '🚀', rarity: 'rare', metric: 'sprintBestCorrect', target: 12 },
    { id: 'sprint_12', name: '极限冲刺', description: '抢答赛答对 13 题', icon: '🛸', rarity: 'epic', metric: 'sprintBestCorrect', target: 13 },
    { id: 'sprint_15', name: '全对冲刺', description: '抢答赛 15 题全对', icon: '🏆', rarity: 'legendary', metric: 'sprintBestCorrect', target: 15 },
    { id: 'sprint_combo_8', name: '连击起跑', description: '抢答赛达成 8 连击', icon: '⚡', rarity: 'common', metric: 'sprintBestCombo', target: 8, reward: ZERO_REWARD },
    { id: 'sprint_combo_12', name: '连击加速', description: '抢答赛达成 12 连击', icon: '🌪️', rarity: 'rare', metric: 'sprintBestCombo', target: 12, reward: ZERO_REWARD },
    { id: 'sprint_combo_15', name: '连击全速', description: '抢答赛达成 15 连击', icon: '🌈', rarity: 'legendary', metric: 'sprintBestCombo', target: 15, reward: ZERO_REWARD }
  ],
  weekly: [
    { id: 'weekly_1', name: '周常起步', description: '本周领取 1 个周常奖励', icon: '📌', rarity: 'common', metric: 'weeklyClaimedCount', target: 1 },
    { id: 'weekly_2', name: '周常常客', description: '本周领取 2 个周常奖励', icon: '📋', rarity: 'rare', metric: 'weeklyClaimedCount', target: 2 },
    { id: 'weekly_3', name: '周常达人', description: '本周领取 3 个周常奖励', icon: '📊', rarity: 'epic', metric: 'weeklyClaimedCount', target: 3 },
    // 已知取舍：换版当周不可达——旧 4 条 legacy 任务已可占满 300 额度，
    // 本周即使在旧档里领过 8 次，也不为新版 8 条凑数；下一自然周起按新任务统计。
    { id: 'weekly_4', name: '周常全清', description: '本周领取全部 8 个周常奖励', icon: '🗓️', rarity: 'epic', metric: 'weeklyClaimedCount', target: 8 }
  ],
  cards: [
    { id: 'cards_10', name: '卡牌新秀', description: '收集 10 张知识卡', icon: '🃏', rarity: 'common', metric: 'companionCardsOwned', target: 10 },
    { id: 'cards_30', name: '收藏入门', description: '收集 30 张知识卡', icon: '🎴', rarity: 'common', metric: 'companionCardsOwned', target: 30 },
    { id: 'cards_60', name: '卡册渐丰', description: '收集 60 张知识卡', icon: '📔', rarity: 'rare', metric: 'companionCardsOwned', target: 60 },
    { id: 'cards_120', name: '百卡收藏家', description: '收集 120 张知识卡', icon: '🗂️', rarity: 'rare', metric: 'companionCardsOwned', target: 120 },
    { id: 'cards_200', name: '卡牌大师', description: '收集 200 张知识卡', icon: '🧿', rarity: 'epic', metric: 'companionCardsOwned', target: 200 },
    { id: 'cards_296', name: '全卡制霸', description: `集齐全部 ${ATLAS_TOTAL} 张知识卡`, icon: '👑', rarity: 'legendary', metric: 'companionCardsOwned', target: ATLAS_TOTAL }
  ],
  atlas: [
    { id: 'atlas_30', name: '初识图鉴', description: '图鉴收录 30 课', icon: '📗', rarity: 'common', metric: 'atlasCollected', target: 30 },
    { id: 'atlas_50', name: '初具规模', description: '图鉴收录 50 课', icon: '📖', rarity: 'common', metric: 'atlasCollected', target: 50 },
    { id: 'atlas_100', name: '图鉴满百', description: '图鉴收录 100 课', icon: '📘', rarity: 'rare', metric: 'atlasCollected', target: 100 },
    { id: 'atlas_150', name: '博览群书', description: '图鉴收录 150 课', icon: '📚', rarity: 'rare', metric: 'atlasCollected', target: 150 },
    { id: 'atlas_200', name: '图鉴大家', description: '图鉴收录 200 课', icon: '🧠', rarity: 'epic', metric: 'atlasCollected', target: 200 },
    { id: 'atlas_247', name: '图鉴大成', description: `图鉴收录全学科 ${ATLAS_TOTAL} 课`, icon: '🌐', rarity: 'legendary', metric: 'atlasCollected', target: ATLAS_TOTAL }
  ],
  companion: [
    { id: 'companion_lv2', name: '伙伴初长', description: '伙伴经验达到 40', icon: '🌱', rarity: 'common', metric: 'companionExp', target: 40 },
    { id: 'companion_lv3', name: '贴心伙伴', description: '伙伴经验达到 100', icon: '🌿', rarity: 'common', metric: 'companionExp', target: 100 },
    { id: 'companion_lv4', name: '默契搭档', description: '伙伴经验达到 200', icon: '🌳', rarity: 'rare', metric: 'companionExp', target: 200 },
    { id: 'companion_lv5', name: '同行伙伴', description: '伙伴经验达到 350（Lv5）', icon: '🌟', rarity: 'rare', metric: 'companionExp', target: 350 },
    { id: 'companion_exp600', name: '陪伴日久', description: '伙伴经验达到 600', icon: '💫', rarity: 'epic', metric: 'companionExp', target: 600 },
    { id: 'companion_exp1000', name: '形影不离', description: '伙伴经验达到 1000', icon: '🪐', rarity: 'epic', metric: 'companionExp', target: 1000 },
    { id: 'companion_exp1500', name: '长久陪伴', description: '伙伴经验达到 1500', icon: '🌌', rarity: 'epic', metric: 'companionExp', target: 1500 },
    { id: 'companion_exp2500', name: '默契无间', description: '伙伴经验达到 2500', icon: '🌠', rarity: 'legendary', metric: 'companionExp', target: 2500 },
    { id: 'companion_exp4000', name: '一路同行', description: '伙伴经验达到 4000', icon: '💫', rarity: 'legendary', metric: 'companionExp', target: 4000 }
  ],
  outing: [
    { id: 'outing_1', name: '第一次出游', description: '完成 1 次伙伴出游', icon: '🧳', rarity: 'common', metric: 'companionOutings', target: 1 },
    { id: 'outing_5', name: '周边探索', description: '完成 5 次伙伴出游', icon: '🗺️', rarity: 'common', metric: 'companionOutings', target: 5 },
    { id: 'outing_10', name: '结伴远行', description: '完成 10 次伙伴出游', icon: '🚂', rarity: 'rare', metric: 'companionOutings', target: 10 },
    { id: 'outing_20', name: '旅途常客', description: '完成 20 次伙伴出游', icon: '⛺', rarity: 'rare', metric: 'companionOutings', target: 20 },
    { id: 'outing_40', name: '走遍四方', description: '完成 40 次伙伴出游', icon: '🌍', rarity: 'epic', metric: 'companionOutings', target: 40 },
    { id: 'outing_100', name: '环游百次', description: '完成 100 次伙伴出游', icon: '✈️', rarity: 'epic', metric: 'companionOutings', target: 100 },
    { id: 'outing_150', name: '旅途百五', description: '完成 150 次伙伴出游', icon: '🗺️', rarity: 'legendary', metric: 'companionOutings', target: 150 },
    { id: 'outing_250', name: '旅途两百五', description: '完成 250 次伙伴出游', icon: '🌍', rarity: 'legendary', metric: 'companionOutings', target: 250 }
  ],
  study: [
    { id: 'study_3', name: '三日之约', description: '累计学习 5 天', icon: '📅', rarity: 'common', metric: 'studyDays', target: 5 },
    { id: 'study_7', name: '一周坚持', description: '累计学习 10 天', icon: '🗓️', rarity: 'common', metric: 'studyDays', target: 10 },
    { id: 'study_14', name: '半月不辍', description: '累计学习 14 天', icon: '🌗', rarity: 'rare', metric: 'studyDays', target: 14 },
    { id: 'study_30', name: '月度学者', description: '累计学习 30 天', icon: '🌕', rarity: 'rare', metric: 'studyDays', target: 30 },
    { id: 'study_60', name: '两月耕耘', description: '累计学习 60 天', icon: '🌾', rarity: 'epic', metric: 'studyDays', target: 60 },
    { id: 'study_180', name: '半年不辍', description: '累计学习 180 天', icon: '🌱', rarity: 'epic', metric: 'studyDays', target: 180 },
    { id: 'study_240', name: '八个月耕耘', description: '累计学习 240 天', icon: '🌳', rarity: 'epic', metric: 'studyDays', target: 240 },
    { id: 'study_300', name: '三百日学者', description: '累计学习 300 天', icon: '🌲', rarity: 'legendary', metric: 'studyDays', target: 300 },
    { id: 'study_365', name: '全年无休', description: '累计学习 365 天', icon: '🌞', rarity: 'legendary', metric: 'studyDays', target: 365 }
  ],
  streak: [
    { id: 'streak_3', name: '坚持不懈', description: '连续打卡 5 天', icon: '🔥', rarity: 'common', metric: 'streakDays', target: 5 },
    { id: 'persistence', name: '持之以恒', description: '连续打卡 10 天', icon: '📅', rarity: 'rare', metric: 'streakDays', target: 10 },
    { id: 'streak_14', name: '半月连签', description: '连续打卡 14 天', icon: '🔗', rarity: 'rare', metric: 'streakDays', target: 14 },
    { id: 'streak_30', name: '月度连签', description: '连续打卡 30 天', icon: '🏅', rarity: 'epic', metric: 'streakDays', target: 30 },
    { id: 'streak_60', name: '双月连签', description: '连续打卡 60 天', icon: '🥇', rarity: 'epic', metric: 'streakDays', target: 60 },
    { id: 'streak_100', name: '百日连签', description: '连续打卡 100 天', icon: '💯', rarity: 'legendary', metric: 'streakDays', target: 100 },
    { id: 'streak_150', name: '百五十连签', description: '连续打卡 150 天', icon: '🛡️', rarity: 'epic', metric: 'streakDays', target: 150 },
    { id: 'streak_200', name: '两百日连签', description: '连续打卡 200 天', icon: '🏆', rarity: 'epic', metric: 'streakDays', target: 200 },
    { id: 'streak_300', name: '三百日连签', description: '连续打卡 300 天', icon: '👑', rarity: 'legendary', metric: 'streakDays', target: 300 }
  ],
  wrong: [
    { id: 'wrong_conqueror', name: '错题征服者', description: '错题重练答对 10 题', icon: '✅', rarity: 'rare', metric: 'wrongPracticeCorrect', target: 10 },
    { id: 'wrong_30', name: '错题清道夫', description: '错题重练答对 30 题', icon: '🧹', rarity: 'rare', metric: 'wrongPracticeCorrect', target: 30 },
    { id: 'wrong_50', name: '堵漏专家', description: '错题重练答对 50 题', icon: '🔧', rarity: 'epic', metric: 'wrongPracticeCorrect', target: 50 },
    { id: 'wrong_80', name: '漏点排查员', description: '错题重练答对 80 题', icon: '🔍', rarity: 'epic', metric: 'wrongPracticeCorrect', target: 80 },
    { id: 'wrong_120', name: '错题库巡检', description: '错题重练答对 120 题', icon: '🧭', rarity: 'epic', metric: 'wrongPracticeCorrect', target: 120 },
    { id: 'wrong_200', name: '错题攻坚', description: '错题重练答对 200 题', icon: '⛏️', rarity: 'legendary', metric: 'wrongPracticeCorrect', target: 200 },
    { id: 'wrong_300', name: '错题清零者', description: '错题重练答对 300 题', icon: '🚧', rarity: 'legendary', metric: 'wrongPracticeCorrect', target: 300 },
    { id: 'mastered_100', name: '掌握百题', description: '彻底掌握 100 道错题', icon: '🧠', rarity: 'epic', metric: 'masteredCount', target: 100 },
    { id: 'mastered_250', name: '融会贯通', description: '彻底掌握 250 道错题', icon: '🔮', rarity: 'epic', metric: 'masteredCount', target: 250 },
    { id: 'mastered_500', name: '错题终结者', description: '彻底掌握 500 道错题', icon: '🏆', rarity: 'legendary', metric: 'masteredCount', target: 500 },
    { id: 'mastered_750', name: '错题过半', description: '彻底掌握 750 道错题', icon: '📈', rarity: 'epic', metric: 'masteredCount', target: 750 },
    { id: 'mastered_1000', name: '千题掌握', description: '彻底掌握 1000 道错题', icon: '💡', rarity: 'legendary', metric: 'masteredCount', target: 1000 },
    { id: 'mastered_1500', name: '错题体系', description: '彻底掌握 1500 道错题', icon: '🗼', rarity: 'epic', metric: 'masteredCount', target: 1500 },
    { id: 'mastered_2000', name: '错题全通', description: '彻底掌握 2000 道错题', icon: '🏰', rarity: 'legendary', metric: 'masteredCount', target: 2000 }
  ],
  review: [
    { id: 'review_20', name: '复习起步', description: '复习队列毕业 20 题', icon: '🔁', rarity: 'common', metric: 'reviewGraduatedTotal', target: 20 },
    { id: 'review_50', name: '复习常客', description: '复习队列毕业 50 题', icon: '🌀', rarity: 'rare', metric: 'reviewGraduatedTotal', target: 50 },
    { id: 'review_100', name: '复习达人', description: '复习队列毕业 100 题', icon: '🔂', rarity: 'epic', metric: 'reviewGraduatedTotal', target: 100 },
    { id: 'review_200', name: '复习闭环', description: '复习队列毕业 200 题', icon: '♻️', rarity: 'epic', metric: 'reviewGraduatedTotal', target: 200 }
  ],
  levels: [
    { id: 'level_first_clear', name: '闯关新手', description: '首次通关一个关卡', icon: '🗡️', rarity: 'common', metric: 'completedLevels', target: 1 },
    { id: 'level_five_clear', name: '探险家', description: '通关 5 个关卡', icon: '🗺️', rarity: 'rare', metric: 'completedLevels', target: 5 },
    { id: 'level_ten_clear', name: '历史学者', description: '通关 10 个关卡', icon: '📚', rarity: 'epic', metric: 'completedLevels', target: 10 },
    { id: 'level_25', name: '关卡老手', description: '通关 25 个关卡', icon: '🧭', rarity: 'epic', metric: 'completedLevels', target: 25 },
    { id: 'level_50', name: '地图行者', description: '通关 50 个关卡', icon: '🚩', rarity: 'legendary', metric: 'completedLevels', target: 50 },
    { id: 'level_100', name: '百关通', description: '通关 100 个关卡', icon: '🏰', rarity: 'epic', metric: 'completedLevels', target: 100 },
    { id: 'level_200', name: '两百关', description: '通关 200 个关卡', icon: '🛤️', rarity: 'epic', metric: 'completedLevels', target: 200 },
    { id: 'level_300', name: '三百关', description: '通关 300 个关卡', icon: '🏙️', rarity: 'legendary', metric: 'completedLevels', target: 300 },
    { id: 'level_450', name: '四百五十关', description: '通关 450 个关卡', icon: '🌉', rarity: 'epic', metric: 'completedLevels', target: 450 },
    { id: 'level_600', name: '六百关', description: '通关 600 个关卡', icon: '🏯', rarity: 'legendary', metric: 'completedLevels', target: 600 },
    { id: 'level_750', name: '七百五十关', description: '通关 750 个关卡', icon: '🌆', rarity: 'epic', metric: 'completedLevels', target: 750 },
    { id: 'level_888', name: '全关贯通', description: `通关全部 ${ATLAS_LEVEL_TOTAL} 个关卡`, icon: '🌃', rarity: 'legendary', metric: 'completedLevels', target: ATLAS_LEVEL_TOTAL }
  ],
  stars: [
    { id: 'level_three_stars', name: '完美通关', description: '获得首个三星评价', icon: '⭐', rarity: 'rare', metric: 'threeStarLevels', target: 1 },
    { id: 'star_5', name: '五星起步', description: '5 个关卡获得三星', icon: '🌟', rarity: 'rare', metric: 'threeStarLevels', target: 5 },
    { id: 'star_10', name: '十星闪耀', description: '10 个关卡获得三星', icon: '✨', rarity: 'epic', metric: 'threeStarLevels', target: 10 },
    { id: 'star_25', name: '星光满途', description: '25 个关卡获得三星', icon: '🌠', rarity: 'epic', metric: 'threeStarLevels', target: 25 },
    { id: 'star_50', name: '五十星芒', description: '50 个关卡获得三星', icon: '🌌', rarity: 'legendary', metric: 'threeStarLevels', target: 50 },
    { id: 'star_100', name: '百星通关', description: '100 个关卡获得三星', icon: '💫', rarity: 'epic', metric: 'threeStarLevels', target: 100 },
    { id: 'star_200', name: '两百星', description: '200 个关卡获得三星', icon: '🌙', rarity: 'epic', metric: 'threeStarLevels', target: 200 },
    { id: 'star_350', name: '三百五十星', description: '350 个关卡获得三星', icon: '🪐', rarity: 'legendary', metric: 'threeStarLevels', target: 350 },
    { id: 'star_500', name: '五百星', description: '500 个关卡获得三星', icon: '🌞', rarity: 'epic', metric: 'threeStarLevels', target: 500 },
    { id: 'star_700', name: '七百星', description: '700 个关卡获得三星', icon: '🌌', rarity: 'legendary', metric: 'threeStarLevels', target: 700 },
    { id: 'star_888', name: '全三星', description: `全部 ${ATLAS_LEVEL_TOTAL} 个关卡获得三星`, icon: '👑', rarity: 'legendary', metric: 'threeStarLevels', target: ATLAS_LEVEL_TOTAL }
  ],
  chapters: [
    { id: 'chapter_5', name: '初探门径', description: '练习过 5 个章节', icon: '🚪', rarity: 'common', metric: 'completedChaptersCount', target: 5 },
    { id: 'chapter_10', name: '十课足迹', description: '练习过 10 个章节', icon: '👣', rarity: 'rare', metric: 'completedChaptersCount', target: 10 },
    { id: 'all_chapters', name: '通识全才', description: '练习过 20 个章节', icon: '🌍', rarity: 'legendary', metric: 'completedChaptersCount', target: 20 },
    { id: 'chapter_40', name: '四十课通', description: '练习过 40 个章节', icon: '🧗', rarity: 'epic', metric: 'completedChaptersCount', target: 40 },
    { id: 'chapter_80', name: '八十课通', description: '练习过 80 个章节', icon: '🏔️', rarity: 'legendary', metric: 'completedChaptersCount', target: 80 }
  ],
  timeline: [
    { id: 'timeline_first', name: '历史探索者', description: '解锁第一个历史事件', icon: '📅', rarity: 'common', metric: 'timelineUnlocked', target: 1 },
    { id: 'timeline_10', name: '时间旅人', description: '解锁 10 个历史事件', icon: '⏳', rarity: 'common', metric: 'timelineUnlocked', target: 10 },
    { id: 'timeline_20', name: '历史漫步', description: '解锁 50 个历史事件', icon: '🚶', rarity: 'rare', metric: 'timelineUnlocked', target: 50 },
    { id: 'timeline_half', name: '历史研究员', description: '解锁 150 个历史事件', icon: '📜', rarity: 'rare', metric: 'timelineUnlocked', target: 150 },
    { id: 'timeline_60', name: '历史通览', description: '解锁 250 个历史事件', icon: '🗿', rarity: 'epic', metric: 'timelineUnlocked', target: 250 },
    { id: 'timeline_master', name: '历史通', description: '解锁所有历史事件', icon: '🏛️', rarity: 'epic', metric: 'timelineUnlocked', target: TIMELINE_TOTAL_EVENTS }
  ],
  reading: [
    { id: 'read_5', name: '开卷有益', description: '阅读 5 个历史事件详情', icon: '📖', rarity: 'common', metric: 'readEventsCount', target: 5 },
    { id: 'read_15', name: '读史明理', description: '阅读 15 个历史事件详情', icon: '📚', rarity: 'common', metric: 'readEventsCount', target: 15 },
    { id: 'read_30', name: '手不释卷', description: '阅读 30 个历史事件详情', icon: '🔖', rarity: 'rare', metric: 'readEventsCount', target: 30 },
    { id: 'read_50', name: '博览史料', description: '阅读 50 个历史事件详情', icon: '🧐', rarity: 'epic', metric: 'readEventsCount', target: 50 },
    { id: 'read_80', name: '史海钩沉', description: '阅读 80 个历史事件详情', icon: '🗃️', rarity: 'legendary', metric: 'readEventsCount', target: 80 },
    { id: 'read_120', name: '史料常客', description: '阅读 120 个历史事件详情', icon: '📑', rarity: 'epic', metric: 'readEventsCount', target: 120 },
    { id: 'read_180', name: '史料研读', description: '阅读 180 个历史事件详情', icon: '📚', rarity: 'epic', metric: 'readEventsCount', target: 180 },
    { id: 'read_250', name: '史料通读', description: '阅读 250 个历史事件详情', icon: '🗂️', rarity: 'legendary', metric: 'readEventsCount', target: 250 },
    { id: 'read_354', name: '全史料贯通', description: '阅读全部 354 个历史事件详情', icon: '🏛️', rarity: 'legendary', metric: 'readEventsCount', target: 354 }
  ],
  challenge: [
    { id: 'challenge_1', name: '初战告捷', description: '首次完成挑战关', icon: '🏅', rarity: 'common', metric: 'challengeCount', target: 1 },
    { id: 'challenge_5', name: '挑战常客', description: '5 个挑战关获得星级', icon: '🎯', rarity: 'rare', metric: 'challengeCount', target: 5 },
    { id: 'challenge_10', name: '挑战达人', description: '10 个挑战关获得星级', icon: '🥊', rarity: 'rare', metric: 'challengeCount', target: 10 },
    { id: 'challenge_20', name: '挑战专家', description: '20 个挑战关获得星级', icon: '🛡️', rarity: 'epic', metric: 'challengeCount', target: 20 },
    { id: 'challenge_40', name: '挑战宗师', description: '40 个挑战关获得星级', icon: '👑', rarity: 'legendary', metric: 'challengeCount', target: 40 },
    { id: 'challenge_60', name: '挑战六十', description: '60 个挑战关获得星级', icon: '⚔️', rarity: 'epic', metric: 'challengeCount', target: 60 },
    { id: 'challenge_100', name: '挑战百关', description: '100 个挑战关获得星级', icon: '🏹', rarity: 'epic', metric: 'challengeCount', target: 100 },
    { id: 'challenge_150', name: '挑战百五', description: '150 个挑战关获得星级', icon: '🛡️', rarity: 'legendary', metric: 'challengeCount', target: 150 },
    { id: 'challenge_200', name: '挑战两百', description: '200 个挑战关获得星级', icon: '🏆', rarity: 'epic', metric: 'challengeCount', target: 200 },
    { id: 'challenge_296', name: '挑战全通', description: `全部 ${ATLAS_TOTAL} 个挑战关获得星级`, icon: '👑', rarity: 'legendary', metric: 'challengeCount', target: ATLAS_TOTAL },
    { id: 'challenge_star_10', name: '挑战探路', description: '挑战关累计获得 10 星', icon: '🧭', rarity: 'common', metric: 'challengeStarsSum', target: 10, reward: ZERO_REWARD },
    { id: 'challenge_star_50', name: '挑战星芒', description: '挑战关累计获得 50 星', icon: '🌟', rarity: 'rare', metric: 'challengeStarsSum', target: 50, reward: ZERO_REWARD },
    { id: 'challenge_star_150', name: '挑战百五星', description: '挑战关累计获得 150 星', icon: '🛡️', rarity: 'epic', metric: 'challengeStarsSum', target: 150, reward: ZERO_REWARD },
    { id: 'challenge_star_300', name: '挑战三百星', description: '挑战关累计获得 300 星', icon: '👑', rarity: 'legendary', metric: 'challengeStarsSum', target: 300, reward: ZERO_REWARD }
  ],
  perfect: [
    { id: 'perfect_10', name: '十全十美', description: '单次答题 10 题全对', icon: '💯', rarity: 'rare', metric: 'perfectRounds', target: 1 },
    { id: 'accuracy_king', name: '准确率之王', description: '单次答题正确率达到 100%（至少 10 题）', icon: '👑', rarity: 'legendary', metric: 'perfectAccuracyRounds', target: 1 },
    { id: 'speed_demon', name: '速度之星', description: '10 题在 2 分钟内完成', icon: '⚡', rarity: 'epic', metric: 'fastRounds', target: 1 },
    { id: 'perfect_5', name: '五次全对', description: '累计 5 次单局全对', icon: '🎉', rarity: 'epic', metric: 'perfectRounds', target: 5 },
    { id: 'perfect_10_times', name: '十次全对', description: '累计 10 次单局全对', icon: '🎊', rarity: 'epic', metric: 'perfectRounds', target: 10 },
    { id: 'perfect_30', name: '三十次全对', description: '累计 30 次单局全对', icon: '🏅', rarity: 'epic', metric: 'perfectRounds', target: 30 },
    { id: 'fast_5', name: '五次速通', description: '累计 5 次 2 分钟内完成 10 题', icon: '💨', rarity: 'epic', metric: 'fastRounds', target: 5 },
    { id: 'fast_10', name: '十次速通', description: '累计 10 次 2 分钟内完成 10 题', icon: '🌪️', rarity: 'epic', metric: 'fastRounds', target: 10 },
    { id: 'fast_20', name: '速通达人', description: '累计 20 次 2 分钟内完成 10 题', icon: '🚀', rarity: 'epic', metric: 'fastRounds', target: 20 },
    { id: 'fast_30', name: '三十次速通', description: '累计 30 次 2 分钟内完成 10 题', icon: '🛸', rarity: 'legendary', metric: 'fastRounds', target: 30 }
  ],
  collection: [
    { id: 'collection_10', name: '初入收藏', description: '收集 10 件旅途收藏品', icon: '🧳', rarity: 'common', metric: 'collectionOwned', target: 10, reward: ZERO_REWARD },
    { id: 'collection_30', name: '收藏成册', description: '收集 30 件旅途收藏品', icon: '📔', rarity: 'rare', metric: 'collectionOwned', target: 30, reward: ZERO_REWARD },
    { id: 'collection_60', name: '半程拾遗', description: '收集 60 件旅途收藏品', icon: '🏺', rarity: 'epic', metric: 'collectionOwned', target: 60, reward: ZERO_REWARD },
    { id: 'collection_100', name: '万物收藏家', description: '集齐全部 100 件旅途收藏品', icon: '👑', rarity: 'legendary', metric: 'collectionOwned', target: 100, reward: ZERO_REWARD }
  ],
  wardrobe: [
    { id: 'wardrobe_15', name: '衣橱初成', description: '拥有 15 件伙伴装扮', icon: '🧥', rarity: 'rare', metric: 'companionOutfitsOwned', target: 15, reward: ZERO_REWARD },
    { id: 'wardrobe_40', name: '衣橱满藏', description: '拥有 40 件伙伴装扮', icon: '👗', rarity: 'epic', metric: 'companionOutfitsOwned', target: 40, reward: ZERO_REWARD }
  ],
  cardread: [
    { id: 'cardread_1', name: '翻开第一张', description: '翻开 1 张知识卡', icon: '🔖', rarity: 'common', metric: 'cardReadDistinct', target: 1, reward: ZERO_REWARD },
    { id: 'cardread_50', name: '翻卡五十', description: '翻开 50 张不同的知识卡', icon: '📖', rarity: 'rare', metric: 'cardReadDistinct', target: 50, reward: ZERO_REWARD },
    { id: 'cardread_150', name: '翻卡百五', description: '翻开 150 张不同的知识卡', icon: '🔍', rarity: 'epic', metric: 'cardReadDistinct', target: 150, reward: ZERO_REWARD }
  ],
  daily: [
    { id: 'daily_7', name: '七日之约', description: '累计完成 7 天每日一题', icon: '📅', rarity: 'common', metric: 'dailyCompletedDays', target: 7, reward: ZERO_REWARD },
    { id: 'daily_streak_30', name: '月读不辍', description: '每日一题连续 30 天', icon: '🌙', rarity: 'rare', metric: 'dailyLongestStreak', target: 30, reward: ZERO_REWARD },
    { id: 'daily_streak_200', name: '两百日共读', description: '每日一题连续 200 天', icon: '🌌', rarity: 'legendary', metric: 'dailyLongestStreak', target: 200, reward: ZERO_REWARD }
  ],
  exam: [
    { id: 'exam_1', name: '首卷', description: '完成第一份限时小卷', icon: '📄', rarity: 'common', metric: 'examCount', target: 1, reward: ZERO_REWARD },
    { id: 'exam_20', name: '廿卷', description: '完成 20 份限时小卷', icon: '📚', rarity: 'rare', metric: 'examCount', target: 20, reward: ZERO_REWARD }
  ],
  balance: [
    { id: 'subject_balance_1000', name: '五科均衡', description: '五个学科各答对 1000 题', icon: '⚖️', rarity: 'legendary', metric: 'subjectCorrectMin', target: 1000, reward: ZERO_REWARD }
  ],
  meta: [
    { id: 'collector', name: '收藏家', description: '收集 10 个成就', icon: '🏆', rarity: 'epic', metric: 'achievementsCount', target: 10 },
    { id: 'meta_25', name: '成就猎人', description: '收集 25 个成就', icon: '🎖️', rarity: 'rare', metric: 'achievementsCount', target: 25 },
    { id: 'meta_50', name: '成就专家', description: '收集 50 个成就', icon: '🏵️', rarity: 'epic', metric: 'achievementsCount', target: 50 },
    { id: 'meta_75', name: '成就大师', description: '收集 75 个成就', icon: '🎗️', rarity: 'epic', metric: 'achievementsCount', target: 75 },
    { id: 'meta_100', name: '百成之王', description: '收集 100 个成就', icon: '👑', rarity: 'legendary', metric: 'achievementsCount', target: 100 },
    { id: 'meta_130', name: '百三成就', description: '收集 130 个成就', icon: '🏆', rarity: 'epic', metric: 'achievementsCount', target: 130 },
    { id: 'meta_160', name: '百六成就', description: '收集 160 个成就', icon: '🏅', rarity: 'legendary', metric: 'achievementsCount', target: 160 },
    { id: 'meta_200', name: '两百成就', description: '收集 200 个成就', icon: '👑', rarity: 'legendary', metric: 'achievementsCount', target: 200 }
  ]
}

const toNumber = (value) => {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

// 25 册逐一通关：目标为该册实际课次数，进度来自 levelProgress 三关全通
const VOLUME_DEFS = ATLAS_SUBJECTS.flatMap(subject => subject.volumes.map((volume) => {
  const chapters = subject.chapters[volume.key] || []
  return {
    id: `volume_${subject.id}_${volume.key}`,
    name: `${subject.name}·${volume.shortName}`,
    description: `通关《${volume.name}》全部 ${chapters.length} 课`,
    icon: subject.icon,
    rarity: chapters.length >= 14 ? 'epic' : 'rare',
    metric: `volume_${subject.id}_${volume.key}`,
    target: Math.max(1, chapters.length)
  }
}))

// 5 个学科全部册别通关
const SUBJECT_DEFS = ATLAS_SUBJECTS.map(subject => ({
  id: `subject_${subject.id}`,
  name: `${subject.name}制霸`,
  description: `通关${subject.name}全部 ${subject.volumes.length} 册`,
  icon: subject.icon,
  rarity: 'legendary',
  metric: `subjectCompleted_${subject.id}`,
  target: Math.max(1, subject.volumes.length)
}))

const accuracyOf = (stats) => {
  const answered = toNumber(stats.totalAnsweredAll)
  if (answered <= 0) return 0
  return (toNumber(stats.totalCorrectAll) / answered) * 100
}

// 星芽成就饰品批次：不发金币/经验，奖励由 achievementUnlocks 按件幂等发放
const UNLOCK_DEFS = ACHIEVEMENT_UNLOCK_DEFS.map((def) => ({
  id: def.id,
  name: def.name,
  description: def.desc,
  icon: UNLOCK_CATEGORY_ICONS[def.category] || '🎁',
  rarity: def.rarity,
  metric: def.condition.metric,
  target: def.condition.target,
  reward: ZERO_REWARD,
  unlockDef: def,
  condition: (stats) => evaluateUnlockCondition(def, stats)
}))

// 平铺成就列表，补齐系列信息、奖励与判定函数
export const achievements = ACHIEVEMENT_SERIES.reduce((list, series) => {
  const defs = series.key === 'volume'
    ? VOLUME_DEFS
    : (series.key === 'subject'
      ? SUBJECT_DEFS
      : (series.key === ACHIEVEMENT_UNLOCK_SERIES_KEY ? UNLOCK_DEFS : (SERIES_DEFS[series.key] || [])))
  defs.forEach((def) => {
    list.push({
      ...def,
      series: series.key,
      seriesName: series.name,
      reward: def.reward || ACHIEVEMENT_REWARDS[def.rarity] || ACHIEVEMENT_REWARDS.common,
      condition: typeof def.condition === 'function'
        ? def.condition
        : (stats) => {
          if (def.sample) {
            return toNumber(stats.totalAnsweredAll) >= def.sample && accuracyOf(stats) >= def.target
          }
          return toNumber(stats[def.metric]) >= def.target
        }
    })
  })
  return list
}, [])

// 稀有度配置（神话档用于星芽最高档奖励饰品）
export const rarityConfig = {
  common: { color: '#95a5a6', name: '普通', bg: '#ecf0f1' },
  rare: { color: '#3498db', name: '稀有', bg: '#d6eaf8' },
  epic: { color: '#9b59b6', name: '史诗', bg: '#e8daef' },
  legendary: { color: '#f39c12', name: '传说', bg: '#fdebd0' },
  mythic: { color: '#b83280', name: '神话', bg: '#fbe3f0' }
}

// 成就 id -> 定义，供解锁浮层与进度查询复用
const ACHIEVEMENT_MAP = achievements.reduce((map, item) => {
  map[item.id] = item
  return map
}, {})

/**
 * 结算成就奖励
 * 以 achievementRewardPaid 为唯一账本：先落账再发放，同一 id 不会重复发。
 * 一次解锁多条时在这里合计，只调用一次金币/经验写入。
 * @param {Object} gameStore - Pinia game store
 * @param {Array} extraIds - 调用方尚未写入 store.achievements 的新解锁 id
 * @returns {Object} { coins, exp, ids }
 */
export function grantAchievementRewards(gameStore, extraIds = []) {
  if (!gameStore) return { coins: 0, exp: 0, ids: [] }

  const memoryPaid = Array.isArray(gameStore.achievementRewardPaid)
    ? gameStore.achievementRewardPaid
    : []
  // 跨标签页以共享存储里的账本为准，避免两个标签同时结算同一批 id
  let persistedPaid = []
  try {
    const saved = dataManager.loadGame()
    if (Array.isArray(saved.achievementRewardPaid)) persistedPaid = saved.achievementRewardPaid
  } catch (e) {
    persistedPaid = []
  }
  const hasNewPersisted = persistedPaid.some(id => !memoryPaid.includes(id))

  const paid = new Set([...memoryPaid, ...persistedPaid])
  const candidates = new Set([
    ...(Array.isArray(gameStore.achievements) ? gameStore.achievements : []),
    ...(Array.isArray(extraIds) ? extraIds : [])
  ])
  const pending = []
  candidates.forEach((id) => {
    if (paid.has(id) || !ACHIEVEMENT_MAP[id]) return
    paid.add(id)
    pending.push(id)
  })

  if (!pending.length) {
    if (hasNewPersisted) gameStore.achievementRewardPaid = Array.from(paid)
    return { coins: 0, exp: 0, ids: [] }
  }

  let coins = 0
  let exp = 0
  pending.forEach((id) => {
    const reward = ACHIEVEMENT_MAP[id].reward
    coins += reward.coins
    exp += reward.exp
  })

  // 先落账再发放：即使后续重复进入判定，账本已包含这些 id，不会二次发放
  gameStore.achievementRewardPaid = Array.from(paid)
  gameStore.saveToStorage()

  const userStore = useUserStore()
  if (coins > 0) userStore.addCoins(coins)
  if (exp > 0) userStore.addExp(exp)

  return { coins, exp, ids: pending }
}

function resolveGameStore() {
  try {
    return useGameStore()
  } catch (e) {
    return null
  }
}

/**
 * 检查并解锁成就
 * 成就收集系列依赖已解锁数量，单轮遍历会漏掉级联档位，因此循环到稳定为止。
 * 判定完成后复用同一入口结算奖励，不新增埋点。
 * @param {Array} currentAchievements - 当前已解锁成就ID列表
 * @param {Object} stats - 用户统计数据
 * @returns {Array} 新解锁的成就列表
 */
export function checkAchievements(currentAchievements = [], stats = {}) {
  const unlockedIds = new Set(currentAchievements)
  const evalStats = { ...stats }
  const newlyUnlocked = []
  let pass = 0
  let changed = true

  while (changed && pass < 5) {
    changed = false
    pass++
    evalStats.achievementsCount = unlockedIds.size
    achievements.forEach((achievement) => {
      if (unlockedIds.has(achievement.id)) return
      if (achievement.condition(evalStats)) {
        unlockedIds.add(achievement.id)
        newlyUnlocked.push(achievement)
        changed = true
      }
    })
  }

  // 兼容 game.vue 直接写入 achievements 的路径：每次判定都扫描一次未结算 id
  const gameStore = resolveGameStore()
  if (gameStore) {
    // 老存档首次进入：本次已达成的新增成就全部补标进账本，不补发奖励；
    // 版本升级不为历史进度一次性兑现，之后新达成的成就仍由下面的 grantAchievementRewards 正常发放
    if (Number(gameStore.achievementRewardVersion) < 2) {
      const paid = new Set([
        ...(Array.isArray(gameStore.achievementRewardPaid) ? gameStore.achievementRewardPaid : []),
        ...(Array.isArray(gameStore.achievements) ? gameStore.achievements : []),
        ...newlyUnlocked.map(item => item.id)
      ])
      gameStore.achievementRewardPaid = Array.from(paid)
      gameStore.achievementRewardVersion = 2
      gameStore.saveToStorage()
    }
    grantAchievementRewards(gameStore, newlyUnlocked.map(item => item.id))
    // 星芽 23 个成就与 100 件饰品：达成即闩锁、按账本幂等发放入 owned；老存档同样补算补发
    try {
      settleAchievementUnlocks(gameStore, useUserStore(), stats)
    } catch (e) {}
  }

  return newlyUnlocked
}

/**
 * 老存档/跨端回填入口：只补算星芽 23 个成就及饰品，不触碰旧成就金币/经验。
 * 首页 onShow 与成就页 onShow 调用，保证首次进入即补算补发。
 */
export function backfillAchievementUnlocks(gameStore = null, userStore = null, options = {}) {
  let gs = gameStore
  if (!gs) {
    try {
      gs = resolveGameStore()
    } catch (e) {
      gs = null
    }
  }
  if (!gs) return null
  let us = userStore
  if (!us) {
    try {
      us = useUserStore()
    } catch (e) {
      us = null
    }
  }
  const stats = options.stats || calculateStats(gs)
  return settleAchievementUnlocks(gs, us, stats, options)
}

/**
 * 获取成就进度
 * 正确率系列返回百分比进度，并用 detail 补充样本题量说明。
 * @param {String} achievementId - 成就ID
 * @param {Object} stats - 用户统计数据
 * @returns {Object} { current, target, percentage, detail }
 */
export function getAchievementProgress(achievementId, stats = {}) {
  const achievement = ACHIEVEMENT_MAP[achievementId]
  if (!achievement) return null

  if (achievement.unlockDef) {
    return getUnlockAchievementProgress(achievement.unlockDef, stats)
  }

  if (achievement.sample) {
    const answered = toNumber(stats.totalAnsweredAll)
    const pct = accuracyOf(stats)
    const target = achievement.target
    const sampleDone = answered >= achievement.sample
    const rateDone = pct >= target
    // 样本与正确率各占一半进度，任一未达标都不会显示 100%
    const percentage = sampleDone && rateDone
      ? 100
      : Math.min(99, Math.round(
        Math.min(answered / achievement.sample, 1) * 50 +
        Math.min(pct / target, 1) * 50
      ))
    return {
      current: Math.round(pct),
      target,
      percentage,
      detail: `正确率 ${pct.toFixed(1)}% · 已答 ${answered}/${achievement.sample}`
    }
  }

  const target = Math.max(1, toNumber(achievement.target))
  const current = Math.min(toNumber(stats[achievement.metric]), target)
  return {
    current,
    target,
    percentage: Math.min(100, Math.round((current / target) * 100)),
    detail: ''
  }
}

/**
 * 计算用户统计数据
 * 累计口径优先读取 user store（不截断），历史记录只作为兜底；
 * 新增字段全部从这里派生，不写入任何存档。
 * @param {Object} store - Pinia game store 实例
 * @returns {Object} 统计数据
 */
// 真实课次/章节标签登记：成就只认配置里现存的课次，
// 老档残留的占位课键（如化学八上旧 chem-7-*）不计入 897 满贯与挑战星累计
const REAL_CHAPTERS = (() => {
  const numbers = {}
  const tags = {}
  ATLAS_SUBJECTS.forEach((subject) => {
    const numSet = new Set()
    const tagSet = new Set()
    subject.volumes.forEach((volume) => {
      (subject.chapters[volume.key] || []).forEach((num) => {
        numSet.add(Number(num))
        tagSet.add(buildChapterTag(num, subject.id))
      })
    })
    numbers[subject.id] = numSet
    tags[subject.id] = tagSet
  })
  return { numbers, tags }
})()

function isRealLevelKey(key) {
  if (!key || typeof key !== 'string') return false
  const parsed = parseLevelId(key)
  if (!parsed) return false
  if (!(parsed.level >= 1 && parsed.level <= 3)) return false
  const set = REAL_CHAPTERS.numbers[parsed.subjectId]
  return !!set && set.has(Number(parsed.chapter))
}

function isRealChallengeKey(key) {
  if (!key || typeof key !== 'string') return false
  const [subjectId, chapterTag] = key.split(':')
  if (!subjectId || !chapterTag) return false
  const set = REAL_CHAPTERS.tags[subjectId]
  return !!set && set.has(chapterTag)
}

/**
 * 计算用户统计数据
 * 累计口径优先读取 user store（不截断），历史记录只作为兜底；
 * 新增字段全部从这里派生，不写入任何存档。
 * @param {Object} store - Pinia game store 实例
 * @returns {Object} 统计数据
 */
export function calculateStats(store) {
  const history = store.answerHistory || []
  const user = store.user || {}
  const levelProgress = store.levelProgress || {}
  const challengeStars = store.challengeStars || {}
  const sprintBest = store.sprintBest || {}
  const companionCards = user.companionCards || {}
  const companionExpedition = user.companionExpedition || {}
  const cardReview = user.cardReview || {}
  const questionStats = store.questionStats || {}
  const dailyState = getDailyQuizState(getLocalDateKey(new Date()))

  // 累计答题/答对统一取「user 与 metrics 的较大值」，与首页、个人页同源
  const answerTotals = getUnifiedAnswerTotals(user)
  const totalAnsweredAll = toNumber(answerTotals.answered)
  const totalCorrectAll = toNumber(answerTotals.correct)

  let completedLevels = 0
  let threeStarLevels = 0
  Object.keys(levelProgress).forEach((key) => {
    // 只统计配置里仍存在的关卡：老档占位课（chem-7-*）不能用来提前凑满 897
    if (!isRealLevelKey(key)) return
    const progress = levelProgress[key]
    if (!progress) return
    if (progress.completed) completedLevels++
    if (toNumber(progress.stars) >= 3) threeStarLevels++
  })

  // 关卡 id 无法直接匹配「第N课」，先归一化成章节标签再算时间轴解锁数
  const timelineProgress = getUnlockProgress(getUnlockedChapters(store.unlockedLevels || [], 'history'))
  const challengeKeys = Object.keys(challengeStars).filter(key => (
    toNumber(challengeStars[key]) > 0 && isRealChallengeKey(key)
  ))

  // 25 册与 5 学科：只读 levelProgress，按「三关全通」统计，不新增存档字段
  const volumeMetrics = {}
  const subjectMetrics = {}
  let volumeCompletedCount = 0
  ATLAS_SUBJECTS.forEach((subject) => {
    let completedVolumes = 0
    subject.volumes.forEach((volume) => {
      const chapters = subject.chapters[volume.key] || []
      let collected = 0
      chapters.forEach((chapterNum) => {
        if (getChapterStars(levelProgress, chapterNum, subject.id).collected) collected++
      })
      volumeMetrics[`volume_${subject.id}_${volume.key}`] = collected
      if (chapters.length > 0 && collected >= chapters.length) {
        completedVolumes++
        volumeCompletedCount++
      }
    })
    subjectMetrics[`subjectCompleted_${subject.id}`] = completedVolumes
  })

  // 新维度派生：只读现有结构，不写任何存档
  const cardReadDistinct = Object.keys(cardReview).filter((id) => toNumber(cardReview[id] && cardReview[id].views) > 0).length
  // 按卷计数只认实际作答的卷：0 答题的空卷不计入「廿卷」类成就
  const examCount = (store.examHistory || []).filter((item) => item && item.mode === 'exam' && isAnsweredExam(item)).length
  // 近 30 个本地自然日（今天−29 天 00:00 至明天 00:00）：首通样本与正确率双条件
  const nowDate = new Date()
  const firstPassStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - 29).getTime()
  const firstPassEnd = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() + 1).getTime()
  let firstPass = { answered: 0, correct: 0 }
  try {
    firstPass = getAnswerStatsInRange(store, firstPassStart, firstPassEnd) || firstPass
  } catch (e) {
    firstPass = { answered: 0, correct: 0 }
  }
  const ownedCollectibles = (user.companionCollection && Array.isArray(user.companionCollection.owned))
    ? user.companionCollection.owned
    : []
  const unlockStats = summarizeUnlockStats({
    questionStats,
    subjectOf: getQuestionSubjectById,
    atlasSubjects: ATLAS_SUBJECTS,
    ownedCollectibles,
    collectibleLookup: collectibleById,
    fragments: user.companionCollection && user.companionCollection.fragments,
    masteredIds: store.masteredQuestionIds || [],
    firstPass
  })
  const {
    subjectCorrectDistinct,
    subjectCorrectDistinctMin,
    firstPassAnswered30d,
    firstPassCorrect30d,
    firstPassAccuracy30d,
    collectionUniqueOwned,
    fragmentsBalance,
    masteredCountDistinct
  } = unlockStats
  const subjectCorrectMin = unlockStats.subjectCorrectMin

  return {
    ...volumeMetrics,
    ...subjectMetrics,
    volumeCompletedCount,
    // 兼容旧字段
    totalAnswered: history.length,
    totalCorrect: history.filter(a => a && a.isCorrect).length,
    // 累计口径
    totalAnsweredAll,
    totalCorrectAll,
    accuracyPct: totalAnsweredAll > 0 ? (totalCorrectAll / totalAnsweredAll) * 100 : 0,
    maxCombo: toNumber(store.maxCombo),
    perfectRounds: toNumber(store.perfectRounds),
    achievementsCount: (store.achievements || []).length,
    streakDays: toNumber(store.streakDays),
    studyDays: toNumber(user.studyDays),
    completedChapters: store.completedChapters || [],
    completedChaptersCount: (store.completedChapters || []).length,
    wrongPracticeCorrect: toNumber(store.wrongPracticeCorrect),
    masteredCount: (store.masteredQuestionIds || []).length,
    masteredCountDistinct,
    reviewGraduatedTotal: toNumber(store.reviewGraduatedTotal),
    perfectAccuracyRounds: toNumber(store.perfectAccuracyRounds),
    fastRounds: toNumber(store.fastRounds),
    levelProgress,
    completedLevels,
    threeStarLevels,
    atlasCollected: countAtlasCollected(levelProgress),
    timelineUnlocked: timelineProgress.unlocked,
    timelineTotal: timelineProgress.total,
    readEventsCount: (store.readEvents || []).length,
    challengeCount: challengeKeys.length,
    challengeStarsSum: challengeKeys.reduce((sum, key) => sum + toNumber(challengeStars[key]), 0),
    sprintBestCorrect: toNumber(sprintBest.bestCorrect),
    sprintBestCombo: toNumber(sprintBest.bestCombo),
    // 周常领取数只统计当前周键的账本：跨周后旧周记录不参与成就判定，
    // 同一 id 重复出现也只算一次
    weeklyClaimedCount: store.weeklyKey === getWeekKey()
      ? Array.from(new Set(store.weeklyClaimed || [])).filter((id) => WEEKLY_TASK_IDS.has(id)).length
      : 0,
    companionLevel: toNumber(user.companionLevel) || 1,
    companionExp: toNumber(user.companionExp),
    companionMood: toNumber(user.companionMood && user.companionMood.value),
    // 与图鉴/首页同一口径：老档遗留卡按别名去重后再计数，避免差 1 张提前解锁
    companionCardsOwned: countOwnedCards(companionCards.owned),
    companionOutings: toNumber(companionExpedition.seq),
    collectionOwned: ((user.companionCollection && user.companionCollection.owned) || []).length,
    collectionUniqueOwned,
    fragmentsBalance,
    companionOutfitsOwned: (user.companionOutfits && user.companionOutfits.owned || []).length,
    // 扩容批次的新维度
    subjectCorrectDistinct,
    subjectCorrectDistinctMin,
    firstPassAnswered30d,
    firstPassCorrect30d,
    firstPassAccuracy30d,
    cardReadDistinct,
    dailyCompletedDays: toNumber(dailyState.completedDays),
    dailyLongestStreak: toNumber(dailyState.longestStreak),
    examCount,
    subjectCorrectMin
  }
}
