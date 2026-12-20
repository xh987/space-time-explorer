/**
 * 100 件成就待定饰品的成就绑定数据（来源：xingya-achievement-unlocks 包 achievements.json / item-achievement-map.csv）。
 * 只放静态数据；进度、发放与内容审核门逻辑在 achievementUnlocks.js。
 */
export const ACHIEVEMENT_UNLOCK_PACKAGE = Object.freeze({
  sha256: '42915c4fa1268e1d746464cc5e3ff5d48044657aea5c7fda234a60cbb8ac5f3e',
  itemCount: 100,
  achievementCount: 23
})

export const ACHIEVEMENT_UNLOCK_DEFS = Object.freeze([
  {
    "id": "ach-first-answers",
    "name": "开学新装扮",
    "desc": "累计作答 30 题，领取五件音符与蝴蝶结发夹。",
    "category": "answer",
    "rarity": "common",
    "condition": {
      "metric": "totalAnsweredAll",
      "subject": null,
      "operator": ">=",
      "target": 30,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "totalAnsweredAll"
      ],
      "currentField": "totalAnsweredAll",
      "target": 30,
      "targets": null,
      "unit": " 题",
      "display": "{current}/30 题",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "ah1-clip-music",
      "ah1-clip-bow",
      "ah1-clip-daisy",
      "ah1-clip-pearl",
      "ah1-clip-key"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-study-seven-days",
    "name": "七日共读",
    "desc": "累计学习 7 天，领取五件轻量眼镜与画笔画夹。",
    "category": "study",
    "rarity": "common",
    "condition": {
      "metric": "studyDays",
      "subject": null,
      "operator": ">=",
      "target": 7,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "studyDays"
      ],
      "currentField": "studyDays",
      "target": 7,
      "targets": null,
      "unit": " 天",
      "display": "{current}/7 天",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "ah1-glass-hex",
      "ah1-glass-browline",
      "ah1-glass-rimless",
      "ah1-glass-shutter",
      "ah1-clip-brush"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-streak-seven",
    "name": "连续一周",
    "desc": "统一天数口径下连续打卡 7 天。",
    "category": "streak",
    "rarity": "common",
    "condition": {
      "metric": "streakDays",
      "subject": null,
      "operator": ">=",
      "target": 7,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "streakDays"
      ],
      "currentField": "streakDays",
      "target": 7,
      "targets": null,
      "unit": " 天",
      "display": "{current}/7 天",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "ah1-hat-crane",
      "ah1-hat-windmill",
      "ah1-hat-strawberry",
      "ah1-hat-acorn"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-first-ten-collectibles",
    "name": "初次拾遗",
    "desc": "旅途收藏达到 10 种，领取樱桃、圆铃与两顶小帽。",
    "category": "collection",
    "rarity": "common",
    "condition": {
      "metric": "collectionUniqueOwned",
      "subject": null,
      "operator": ">=",
      "target": 10,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "collectionUniqueOwned"
      ],
      "currentField": "collectionUniqueOwned",
      "target": 10,
      "targets": null,
      "unit": " 种",
      "display": "{current}/10 种",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "ah1-ear-cherry",
      "ah1-ear-bell",
      "ah1-hat-teapot",
      "ah1-hat-kite"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-mastered-thirty",
    "name": "错题修补师",
    "desc": "彻底掌握 30 道不同的错题。",
    "category": "wrong",
    "rarity": "rare",
    "condition": {
      "metric": "masteredCount",
      "subject": null,
      "operator": ">=",
      "target": 30,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "masteredCount"
      ],
      "currentField": "masteredCount",
      "target": 30,
      "targets": null,
      "unit": " 题",
      "display": "{current}/30 题",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw3-back-seedbag",
      "cw3-ear-shell",
      "cw4-clip-honeycomb",
      "cw2-mask-butterfly"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-card-read-fifty",
    "name": "卡片研读五十",
    "desc": "翻开 50 张不同的知识卡。",
    "category": "cards",
    "rarity": "rare",
    "condition": {
      "metric": "cardReadDistinct",
      "subject": null,
      "operator": ">=",
      "target": 50,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "cardReadDistinct"
      ],
      "currentField": "cardReadDistinct",
      "target": 50,
      "targets": null,
      "unit": " 张",
      "display": "{current}/50 张",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw7-hat-frog",
      "cw3-mask-scale",
      "cw2-hat-nest",
      "cw3-clip-eco"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-first-pass-accuracy-75",
    "name": "稳准第一步",
    "desc": "近 30 个本地自然日首通作答满 100 题，且首通正确率不低于 75%。",
    "category": "accuracy",
    "rarity": "rare",
    "condition": {
      "metric": "firstPassAccuracy30d",
      "subject": null,
      "operator": ">=",
      "target": 75,
      "window": "rolling-local-30-days",
      "sample": 100,
      "rate": 75
    },
    "progress": {
      "type": "sample-and-rate",
      "fields": [
        "firstPassAnswered30d",
        "firstPassCorrect30d",
        "firstPassAccuracy30d"
      ],
      "currentField": null,
      "target": null,
      "targets": {
        "answered": 100,
        "accuracyPercent": 75
      },
      "unit": "",
      "display": "首通 {answered}/100 题 · 正确率 {accuracy}%（需 ≥75%）",
      "completionText": ""
    },
    "rewardItemIds": [
      "cw8-clip-ammonite",
      "cw8-clip-cell-slide",
      "cw2-clip-molecule",
      "cw8-clip-charcoal"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-subject-history-100",
    "name": "历史百题掌握",
    "desc": "历史学科有 100 道不同题目至少答对一次。",
    "category": "subject",
    "rarity": "rare",
    "condition": {
      "metric": "subjectCorrectDistinct",
      "subject": "history",
      "operator": ">=",
      "target": 100,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "subjectCorrectDistinct.history"
      ],
      "currentField": "subjectCorrectDistinct.history",
      "target": 100,
      "targets": null,
      "unit": " 题",
      "display": "{current}/100 题",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw2-clip-coin",
      "cw3-clip-oracle",
      "cw5-clip-silkroll",
      "cw5-clip-porcelain"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-subject-geography-100",
    "name": "地理百题掌握",
    "desc": "地理学科有 100 道不同题目至少答对一次。",
    "category": "subject",
    "rarity": "rare",
    "condition": {
      "metric": "subjectCorrectDistinct",
      "subject": "geography",
      "operator": ">=",
      "target": 100,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "subjectCorrectDistinct.geography"
      ],
      "currentField": "subjectCorrectDistinct.geography",
      "target": 100,
      "targets": null,
      "unit": " 题",
      "display": "{current}/100 题",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw5-clip-dates",
      "cw5-ear-coffee",
      "cw8-clip-rubber-drop",
      "cw5-clip-woodenshoe",
      "cw6-clip-leaf"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-subject-morality-100",
    "name": "道德与法治百题掌握",
    "desc": "道德与法治学科有 100 道不同题目至少答对一次。",
    "category": "subject",
    "rarity": "rare",
    "condition": {
      "metric": "subjectCorrectDistinct",
      "subject": "morality",
      "operator": ">=",
      "target": 100,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "subjectCorrectDistinct.morality"
      ],
      "currentField": "subjectCorrectDistinct.morality",
      "target": 100,
      "targets": null,
      "unit": " 题",
      "display": "{current}/100 题",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw7-clip-balance",
      "cw4-clip-volunteer-heart",
      "cw6-clip-family-house",
      "cw6-tool-honesty-seal"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-subject-biology-100",
    "name": "生物百题掌握",
    "desc": "生物学科有 100 道不同题目至少答对一次。",
    "category": "subject",
    "rarity": "rare",
    "condition": {
      "metric": "subjectCorrectDistinct",
      "subject": "biology",
      "operator": ">=",
      "target": 100,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "subjectCorrectDistinct.biology"
      ],
      "currentField": "subjectCorrectDistinct.biology",
      "target": 100,
      "targets": null,
      "unit": " 题",
      "display": "{current}/100 题",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw2-ear-leaf",
      "cw7-clip-insect",
      "cw3-hat-feather",
      "cw3-clip-pinecone",
      "cw6-clip-mushroom"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-subject-chemistry-100",
    "name": "化学百题掌握",
    "desc": "化学学科有 100 道不同题目至少答对一次。",
    "category": "subject",
    "rarity": "rare",
    "condition": {
      "metric": "subjectCorrectDistinct",
      "subject": "chemistry",
      "operator": ">=",
      "target": 100,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "subjectCorrectDistinct.chemistry"
      ],
      "currentField": "subjectCorrectDistinct.chemistry",
      "target": 100,
      "targets": null,
      "unit": " 题",
      "display": "{current}/100 题",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw3-clip-element",
      "cw6-ear-blue-glass-pair",
      "cw2-ear-crystal",
      "cw4-clip-ph-strip"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-fragments-120",
    "name": "残片储蓄罐",
    "desc": "当前通用残片余额达到 120。达成后即永久解锁，之后兑换消耗不回收饰品。",
    "category": "collection",
    "rarity": "rare",
    "condition": {
      "metric": "fragmentsBalance",
      "subject": null,
      "operator": ">=",
      "target": 120,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "fragmentsBalance"
      ],
      "currentField": "fragmentsBalance",
      "target": 120,
      "targets": null,
      "unit": " 片",
      "display": "{current}/120 片",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw6-clip-ore",
      "cw8-tool-weight",
      "cw6-tool-protection-handbook",
      "cw6-tool-red-storybook"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-collection-forty",
    "name": "收藏成册",
    "desc": "旅途收藏达到 40 种。",
    "category": "collection",
    "rarity": "epic",
    "condition": {
      "metric": "collectionUniqueOwned",
      "subject": null,
      "operator": ">=",
      "target": 40,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "collectionUniqueOwned"
      ],
      "currentField": "collectionUniqueOwned",
      "target": 40,
      "targets": null,
      "unit": " 种",
      "display": "{current}/40 种",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw5-back-paintedpot",
      "cw2-back-yarn",
      "cw4-back-spicepouch",
      "cw5-back-teatin",
      "cw2-tool-sand"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-challenge-stars-80",
    "name": "挑战星途",
    "desc": "真实挑战关累计获得 80 星。",
    "category": "challenge",
    "rarity": "epic",
    "condition": {
      "metric": "challengeStarsSum",
      "subject": null,
      "operator": ">=",
      "target": 80,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "challengeStarsSum"
      ],
      "currentField": "challengeStarsSum",
      "target": 80,
      "targets": null,
      "unit": " 星",
      "display": "{current}/80 星",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw4-back-icecore",
      "cw7-hat-camel",
      "cw7-back-folded-carpet",
      "cw8-ear-yak-tassel"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-levels-100",
    "name": "百关行者",
    "desc": "累计完成 100 个真实关卡。",
    "category": "levels",
    "rarity": "epic",
    "condition": {
      "metric": "completedLevels",
      "subject": null,
      "operator": ">=",
      "target": 100,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "completedLevels"
      ],
      "currentField": "completedLevels",
      "target": 100,
      "targets": null,
      "unit": " 关",
      "display": "{current}/100 关",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw4-tool-compass-history",
      "cw5-tool-telephone",
      "cw3-tool-gavel",
      "cw6-tool-labor-hammer"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-three-star-50",
    "name": "五十颗完美星",
    "desc": "50 个真实关卡达到三星。",
    "category": "levels",
    "rarity": "epic",
    "condition": {
      "metric": "threeStarLevels",
      "subject": null,
      "operator": ">=",
      "target": 50,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "threeStarLevels"
      ],
      "currentField": "threeStarLevels",
      "target": 50,
      "targets": null,
      "unit": " 关",
      "display": "{current}/50 关",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw5-hat-koala",
      "cw5-hat-penguin",
      "cw2-hat-fox",
      "cw6-clip-coral"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-five-subjects-300",
    "name": "五科根基",
    "desc": "五个学科各有 300 道不同题目至少答对一次。",
    "category": "subject",
    "rarity": "legendary",
    "condition": {
      "metric": "subjectCorrectDistinctMin",
      "subject": null,
      "operator": ">=",
      "target": 300,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "subjectCorrectDistinctMin"
      ],
      "currentField": "subjectCorrectDistinctMin",
      "target": 300,
      "targets": null,
      "unit": " 题（五科各自）",
      "display": "{current}/300 题（五科各自）",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw4-clip-dove",
      "cw3-clip-salt",
      "cw6-back-time-capsule",
      "cw6-back-moss-bottle",
      "cw8-back-closed-bottle"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-first-pass-accuracy-90",
    "name": "严谨学者",
    "desc": "近 30 个本地自然日首通作答满 500 题，且首通正确率不低于 90%。",
    "category": "accuracy",
    "rarity": "legendary",
    "condition": {
      "metric": "firstPassAccuracy30d",
      "subject": null,
      "operator": ">=",
      "target": 90,
      "window": "rolling-local-30-days",
      "sample": 500,
      "rate": 90
    },
    "progress": {
      "type": "sample-and-rate",
      "fields": [
        "firstPassAnswered30d",
        "firstPassCorrect30d",
        "firstPassAccuracy30d"
      ],
      "currentField": null,
      "target": null,
      "targets": {
        "answered": 500,
        "accuracyPercent": 90
      },
      "unit": "",
      "display": "首通 {answered}/500 题 · 正确率 {accuracy}%（需 ≥90%）",
      "completionText": ""
    },
    "rewardItemIds": [
      "cw3-clip-letter",
      "cw4-clip-civilized-web",
      "cw8-clip-color-chart",
      "cw4-clip-unity"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-challenge-stars-300",
    "name": "三百星远征",
    "desc": "真实挑战关累计获得 300 星。不替换、不改名旧 challenge_star_300。",
    "category": "challenge",
    "rarity": "mythic",
    "condition": {
      "metric": "challengeStarsSum",
      "subject": null,
      "operator": ">=",
      "target": 300,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "challengeStarsSum"
      ],
      "currentField": "challengeStarsSum",
      "target": 300,
      "targets": null,
      "unit": " 星",
      "display": "{current}/300 星",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw2-clip-satellite",
      "cw2-tool-compass",
      "cw8-clip-plant-cell",
      "cw3-tool-potion"
    ],
    "contentHold": false,
    "contentHoldItemIds": [],
    "designNote": ""
  },
  {
    "id": "ach-content-civic-law-review",
    "name": "法治与公共记忆·审核后发放",
    "desc": "道德与法治有 150 道不同题目至少答对一次；组内物品须逐件完成内容审核后发放。",
    "category": "contentHold",
    "rarity": "epic",
    "condition": {
      "metric": "subjectCorrectDistinct",
      "subject": "morality",
      "operator": ">=",
      "target": 150,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "subjectCorrectDistinct.morality"
      ],
      "currentField": "subjectCorrectDistinct.morality",
      "target": 150,
      "targets": null,
      "unit": " 题",
      "display": "{current}/150 题",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw4-clip-flag",
      "cw2-clip-constitution",
      "cw7-clip-class-scroll",
      "cw7-back-civil-code-scroll",
      "cw4-clip-medal-rays"
    ],
    "contentHold": true,
    "contentHoldItemIds": [
      "cw4-clip-flag",
      "cw2-clip-constitution",
      "cw7-clip-class-scroll",
      "cw7-back-civil-code-scroll",
      "cw4-clip-medal-rays"
    ],
    "designNote": "cw4-clip-flag (mor-007) remains locked until explicit compliance approval; no coin sale and no ordinary achievement binding. Preserve flag texture, proportions and upright display; suggested price 0."
  },
  {
    "id": "ach-content-history-print-review",
    "name": "历史记忆与文字·审核后发放",
    "desc": "历史有 150 道不同题目至少答对一次；原有文字、纪念符号和历史主题物品须审核后发放。",
    "category": "contentHold",
    "rarity": "epic",
    "condition": {
      "metric": "subjectCorrectDistinct",
      "subject": "history",
      "operator": ">=",
      "target": 150,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "subjectCorrectDistinct.history"
      ],
      "currentField": "subjectCorrectDistinct.history",
      "target": 150,
      "targets": null,
      "unit": " 题",
      "display": "{current}/150 题",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw4-clip-founding-medal",
      "cw5-clip-typeblock",
      "cw5-back-scroll",
      "cw7-clip-may-fourth",
      "cw7-back-bamboo-roll"
    ],
    "contentHold": true,
    "contentHoldItemIds": [
      "cw4-clip-founding-medal",
      "cw5-clip-typeblock",
      "cw5-back-scroll",
      "cw7-clip-may-fourth",
      "cw7-back-bamboo-roll"
    ],
    "designNote": "Do not transcribe, interpret or add text. May Fourth, founding/official themes, Dunhuang and movable-type source glyphs require the stated review."
  },
  {
    "id": "ach-content-bronze-review",
    "name": "青铜与军阵·审核后发放",
    "desc": "完成 30 个真实关卡；组内历史器物与甲胄须完成内容审核后发放。",
    "category": "contentHold",
    "rarity": "legendary",
    "condition": {
      "metric": "completedLevels",
      "subject": null,
      "operator": ">=",
      "target": 30,
      "window": "lifetime",
      "sample": null,
      "rate": null
    },
    "progress": {
      "type": "single-number",
      "fields": [
        "completedLevels"
      ],
      "currentField": "completedLevels",
      "target": 30,
      "targets": null,
      "unit": " 关",
      "display": "{current}/30 关",
      "completionText": "已达成"
    },
    "rewardItemIds": [
      "cw7-clip-bronze-ding",
      "cw8-hat-general-plume",
      "cw8-clip-armor",
      "cw8-tool-bronze-jue"
    ],
    "contentHold": true,
    "contentHoldItemIds": [
      "cw7-clip-bronze-ding",
      "cw8-hat-general-plume",
      "cw8-clip-armor",
      "cw8-tool-bronze-jue"
    ],
    "designNote": "Historical-theme decorative reinterpretation only; no replica, provenance, dating, ritual or official-authorization claim."
  }
])

export const ACHIEVEMENT_UNLOCK_ITEM_LIST = Object.freeze([
  {
    "itemId": "ah1-clip-music",
    "itemName": "音符发夹",
    "slot": "hairClip",
    "achievementId": "ach-first-answers",
    "achievementName": "开学新装扮",
    "category": "answer",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-clip-bow",
    "itemName": "圆角蝴蝶结发夹",
    "slot": "hairClip",
    "achievementId": "ach-first-answers",
    "achievementName": "开学新装扮",
    "category": "answer",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-clip-daisy",
    "itemName": "小雏菊发夹",
    "slot": "hairClip",
    "achievementId": "ach-first-answers",
    "achievementName": "开学新装扮",
    "category": "answer",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-clip-pearl",
    "itemName": "三珍珠发夹",
    "slot": "hairClip",
    "achievementId": "ach-first-answers",
    "achievementName": "开学新装扮",
    "category": "answer",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-clip-key",
    "itemName": "小圆钥匙发夹",
    "slot": "hairClip",
    "achievementId": "ach-first-answers",
    "achievementName": "开学新装扮",
    "category": "answer",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-glass-hex",
    "itemName": "蜂巢六边镜",
    "slot": "glasses",
    "achievementId": "ach-study-seven-days",
    "achievementName": "七日共读",
    "category": "study",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-glass-browline",
    "itemName": "复古眉线半框镜",
    "slot": "glasses",
    "achievementId": "ach-study-seven-days",
    "achievementName": "七日共读",
    "category": "study",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-glass-rimless",
    "itemName": "轻量无框椭圆镜",
    "slot": "glasses",
    "achievementId": "ach-study-seven-days",
    "achievementName": "七日共读",
    "category": "study",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-glass-shutter",
    "itemName": "圆钝百叶镜",
    "slot": "glasses",
    "achievementId": "ach-study-seven-days",
    "achievementName": "七日共读",
    "category": "study",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-clip-brush",
    "itemName": "小画笔画夹",
    "slot": "hairClip",
    "achievementId": "ach-study-seven-days",
    "achievementName": "七日共读",
    "category": "study",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-hat-crane",
    "itemName": "纸鹤侧戴小帽",
    "slot": "headwear",
    "achievementId": "ach-streak-seven",
    "achievementName": "连续一周",
    "category": "streak",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-hat-windmill",
    "itemName": "四叶风车小帽",
    "slot": "headwear",
    "achievementId": "ach-streak-seven",
    "achievementName": "连续一周",
    "category": "streak",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-hat-strawberry",
    "itemName": "草莓甜心小帽",
    "slot": "headwear",
    "achievementId": "ach-streak-seven",
    "achievementName": "连续一周",
    "category": "streak",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-hat-acorn",
    "itemName": "圆顶橡果小帽",
    "slot": "headwear",
    "achievementId": "ach-streak-seven",
    "achievementName": "连续一周",
    "category": "streak",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-ear-cherry",
    "itemName": "樱桃耳坠",
    "slot": "ear",
    "achievementId": "ach-first-ten-collectibles",
    "achievementName": "初次拾遗",
    "category": "collection",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-ear-bell",
    "itemName": "圆铃耳坠",
    "slot": "ear",
    "achievementId": "ach-first-ten-collectibles",
    "achievementName": "初次拾遗",
    "category": "collection",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-hat-teapot",
    "itemName": "暖暖小茶壶帽",
    "slot": "headwear",
    "achievementId": "ach-first-ten-collectibles",
    "achievementName": "初次拾遗",
    "category": "collection",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "ah1-hat-kite",
    "itemName": "菱格风筝小帽",
    "slot": "headwear",
    "achievementId": "ach-first-ten-collectibles",
    "achievementName": "初次拾遗",
    "category": "collection",
    "rarity": "common",
    "contentHold": false,
    "sourceKind": "apparel-head-original",
    "originalCollectionId": "",
    "sourceDesignBatch": "ah1"
  },
  {
    "itemId": "cw3-back-seedbag",
    "itemName": "自然种子小背袋",
    "slot": "back",
    "achievementId": "ach-mastered-thirty",
    "achievementName": "错题修补师",
    "category": "wrong",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-006",
    "sourceDesignBatch": "b3"
  },
  {
    "itemId": "cw3-ear-shell",
    "itemName": "橙红扇贝耳坠",
    "slot": "ear",
    "achievementId": "ach-mastered-thirty",
    "achievementName": "错题修补师",
    "category": "wrong",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-007",
    "sourceDesignBatch": "b3"
  },
  {
    "itemId": "cw4-clip-honeycomb",
    "itemName": "圆润蜂巢块发夹",
    "slot": "hairClip",
    "achievementId": "ach-mastered-thirty",
    "achievementName": "错题修补师",
    "category": "wrong",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-008",
    "sourceDesignBatch": "b4"
  },
  {
    "itemId": "cw2-mask-butterfly",
    "itemName": "蝶翼侧颊面具",
    "slot": "mask",
    "achievementId": "ach-mastered-thirty",
    "achievementName": "错题修补师",
    "category": "wrong",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-009",
    "sourceDesignBatch": "b2"
  },
  {
    "itemId": "cw7-hat-frog",
    "itemName": "圆润趴蛙帽座头饰",
    "slot": "headwear",
    "achievementId": "ach-card-read-fifty",
    "achievementName": "卡片研读五十",
    "category": "cards",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-012",
    "sourceDesignBatch": "b7"
  },
  {
    "itemId": "cw3-mask-scale",
    "itemName": "珠光鱼鳞侧颊面饰",
    "slot": "mask",
    "achievementId": "ach-card-read-fifty",
    "achievementName": "卡片研读五十",
    "category": "cards",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-013",
    "sourceDesignBatch": "b3"
  },
  {
    "itemId": "cw2-hat-nest",
    "itemName": "栖枝鸟巢帽",
    "slot": "headwear",
    "achievementId": "ach-card-read-fifty",
    "achievementName": "卡片研读五十",
    "category": "cards",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-014",
    "sourceDesignBatch": "b2"
  },
  {
    "itemId": "cw3-clip-eco",
    "itemName": "绿叶环保徽章发夹",
    "slot": "hairClip",
    "achievementId": "ach-card-read-fifty",
    "achievementName": "卡片研读五十",
    "category": "cards",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-009",
    "sourceDesignBatch": "b3"
  },
  {
    "itemId": "cw8-clip-ammonite",
    "itemName": "螺旋菊石印记圆角发夹",
    "slot": "hairClip",
    "achievementId": "ach-first-pass-accuracy-75",
    "achievementName": "稳准第一步",
    "category": "accuracy",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-015",
    "sourceDesignBatch": "b8"
  },
  {
    "itemId": "cw8-clip-cell-slide",
    "itemName": "绿色细胞阵列透明封片发夹",
    "slot": "hairClip",
    "achievementId": "ach-first-pass-accuracy-75",
    "achievementName": "稳准第一步",
    "category": "accuracy",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-016",
    "sourceDesignBatch": "b8"
  },
  {
    "itemId": "cw2-clip-molecule",
    "itemName": "分子彩球发夹",
    "slot": "hairClip",
    "achievementId": "ach-first-pass-accuracy-75",
    "achievementName": "稳准第一步",
    "category": "accuracy",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "che-011",
    "sourceDesignBatch": "b2"
  },
  {
    "itemId": "cw8-clip-charcoal",
    "itemName": "圆孔灰黑炭块金属包边发夹",
    "slot": "hairClip",
    "achievementId": "ach-first-pass-accuracy-75",
    "achievementName": "稳准第一步",
    "category": "accuracy",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "che-008",
    "sourceDesignBatch": "b8"
  },
  {
    "itemId": "cw2-clip-coin",
    "itemName": "半两方孔发扣",
    "slot": "hairClip",
    "achievementId": "ach-subject-history-100",
    "achievementName": "历史百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-004",
    "sourceDesignBatch": "b2"
  },
  {
    "itemId": "cw3-clip-oracle",
    "itemName": "甲骨刻符圆边发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-history-100",
    "achievementName": "历史百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-003",
    "sourceDesignBatch": "b3"
  },
  {
    "itemId": "cw5-clip-silkroll",
    "itemName": "米白双红带丝绸卷发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-history-100",
    "achievementName": "历史百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-007",
    "sourceDesignBatch": "b5"
  },
  {
    "itemId": "cw5-clip-porcelain",
    "itemName": "青花随形圆角瓷片发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-history-100",
    "achievementName": "历史百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-008",
    "sourceDesignBatch": "b5"
  },
  {
    "itemId": "cw5-clip-dates",
    "itemName": "四果双叶椰枣发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-geography-100",
    "achievementName": "地理百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-001",
    "sourceDesignBatch": "b5"
  },
  {
    "itemId": "cw5-ear-coffee",
    "itemName": "双豆中线咖啡豆耳饰",
    "slot": "ear",
    "achievementId": "ach-subject-geography-100",
    "achievementName": "地理百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-002",
    "sourceDesignBatch": "b5"
  },
  {
    "itemId": "cw8-clip-rubber-drop",
    "itemName": "米白橡胶液滴浮雕发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-geography-100",
    "achievementName": "地理百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-003",
    "sourceDesignBatch": "b8"
  },
  {
    "itemId": "cw5-clip-woodenshoe",
    "itemName": "单只金黄木鞋发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-geography-100",
    "achievementName": "地理百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-007",
    "sourceDesignBatch": "b5"
  },
  {
    "itemId": "cw6-clip-leaf",
    "itemName": "绿叶叶脉圆角封边发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-geography-100",
    "achievementName": "地理百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-015",
    "sourceDesignBatch": "b6"
  },
  {
    "itemId": "cw7-clip-balance",
    "itemName": "蓝金天平固定发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-morality-100",
    "achievementName": "道德与法治百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-002",
    "sourceDesignBatch": "b7"
  },
  {
    "itemId": "cw4-clip-volunteer-heart",
    "itemName": "红心白星纪念发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-morality-100",
    "achievementName": "道德与法治百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-003",
    "sourceDesignBatch": "b4"
  },
  {
    "itemId": "cw6-clip-family-house",
    "itemName": "家风信字房屋木牌发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-morality-100",
    "achievementName": "道德与法治百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-004",
    "sourceDesignBatch": "b6"
  },
  {
    "itemId": "cw6-tool-honesty-seal",
    "itemName": "诚信信字印章握具",
    "slot": "tool",
    "achievementId": "ach-subject-morality-100",
    "achievementName": "道德与法治百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-005",
    "sourceDesignBatch": "b6"
  },
  {
    "itemId": "cw2-ear-leaf",
    "itemName": "叶脉垂坠耳饰",
    "slot": "ear",
    "achievementId": "ach-subject-biology-100",
    "achievementName": "生物百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-001",
    "sourceDesignBatch": "b2"
  },
  {
    "itemId": "cw7-clip-insect",
    "itemName": "墨绿浅翅昆虫圆边发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-biology-100",
    "achievementName": "生物百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-002",
    "sourceDesignBatch": "b7"
  },
  {
    "itemId": "cw3-hat-feather",
    "itemName": "灰羽侧戴头饰",
    "slot": "headwear",
    "achievementId": "ach-subject-biology-100",
    "achievementName": "生物百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-003",
    "sourceDesignBatch": "b3"
  },
  {
    "itemId": "cw3-clip-pinecone",
    "itemName": "松果鳞片发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-biology-100",
    "achievementName": "生物百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-004",
    "sourceDesignBatch": "b3"
  },
  {
    "itemId": "cw6-clip-mushroom",
    "itemName": "双颗圆润蘑菇发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-biology-100",
    "achievementName": "生物百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-005",
    "sourceDesignBatch": "b6"
  },
  {
    "itemId": "cw3-clip-element",
    "itemName": "碳氧元素方块发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-chemistry-100",
    "achievementName": "化学百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "che-001",
    "sourceDesignBatch": "b3"
  },
  {
    "itemId": "cw6-ear-blue-glass-pair",
    "itemName": "蓝芯封闭玻璃管耳饰",
    "slot": "ear",
    "achievementId": "ach-subject-chemistry-100",
    "achievementName": "化学百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "che-002",
    "sourceDesignBatch": "b6"
  },
  {
    "itemId": "cw2-ear-crystal",
    "itemName": "明矾晶簇耳坠",
    "slot": "ear",
    "achievementId": "ach-subject-chemistry-100",
    "achievementName": "化学百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "che-004",
    "sourceDesignBatch": "b2"
  },
  {
    "itemId": "cw4-clip-ph-strip",
    "itemName": "圆边色阶纸条发夹",
    "slot": "hairClip",
    "achievementId": "ach-subject-chemistry-100",
    "achievementName": "化学百题掌握",
    "category": "subject",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "che-005",
    "sourceDesignBatch": "b4"
  },
  {
    "itemId": "cw6-clip-ore",
    "itemName": "灰黑母岩紫蓝晶点发夹",
    "slot": "hairClip",
    "achievementId": "ach-fragments-120",
    "achievementName": "残片储蓄罐",
    "category": "collection",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "che-010",
    "sourceDesignBatch": "b6"
  },
  {
    "itemId": "cw8-tool-weight",
    "itemName": "双圆顶砝码掌侧握具",
    "slot": "tool",
    "achievementId": "ach-fragments-120",
    "achievementName": "残片储蓄罐",
    "category": "collection",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "che-014",
    "sourceDesignBatch": "b8"
  },
  {
    "itemId": "cw6-tool-protection-handbook",
    "itemName": "深蓝守护手册握具",
    "slot": "tool",
    "achievementId": "ach-fragments-120",
    "achievementName": "残片储蓄罐",
    "category": "collection",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-014",
    "sourceDesignBatch": "b6"
  },
  {
    "itemId": "cw6-tool-red-storybook",
    "itemName": "红星山形故事书握具",
    "slot": "tool",
    "achievementId": "ach-fragments-120",
    "achievementName": "残片储蓄罐",
    "category": "collection",
    "rarity": "rare",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-017",
    "sourceDesignBatch": "b6"
  },
  {
    "itemId": "cw5-back-paintedpot",
    "itemName": "彩陶纹单罐小背包",
    "slot": "back",
    "achievementId": "ach-collection-forty",
    "achievementName": "收藏成册",
    "category": "collection",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-002",
    "sourceDesignBatch": "b5"
  },
  {
    "itemId": "cw2-back-yarn",
    "itemName": "毛线团小背包",
    "slot": "back",
    "achievementId": "ach-collection-forty",
    "achievementName": "收藏成册",
    "category": "collection",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-004",
    "sourceDesignBatch": "b2"
  },
  {
    "itemId": "cw4-back-spicepouch",
    "itemName": "香料色浮雕小背袋",
    "slot": "back",
    "achievementId": "ach-collection-forty",
    "achievementName": "收藏成册",
    "category": "collection",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-006",
    "sourceDesignBatch": "b4"
  },
  {
    "itemId": "cw5-back-teatin",
    "itemName": "绿叶标茶叶罐小背包",
    "slot": "back",
    "achievementId": "ach-collection-forty",
    "achievementName": "收藏成册",
    "category": "collection",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-005",
    "sourceDesignBatch": "b5"
  },
  {
    "itemId": "cw2-tool-sand",
    "itemName": "撒哈拉沙瓶握具",
    "slot": "tool",
    "achievementId": "ach-collection-forty",
    "achievementName": "收藏成册",
    "category": "collection",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-017",
    "sourceDesignBatch": "b2"
  },
  {
    "itemId": "cw4-back-icecore",
    "itemName": "极地冰层研究筒背包",
    "slot": "back",
    "achievementId": "ach-challenge-stars-80",
    "achievementName": "挑战星途",
    "category": "challenge",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-018",
    "sourceDesignBatch": "b4"
  },
  {
    "itemId": "cw7-hat-camel",
    "itemName": "趴卧双峰骆驼帽",
    "slot": "headwear",
    "achievementId": "ach-challenge-stars-80",
    "achievementName": "挑战星途",
    "category": "challenge",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-010",
    "sourceDesignBatch": "b7"
  },
  {
    "itemId": "cw7-back-folded-carpet",
    "itemName": "红底菱纹折叠厚毯背饰",
    "slot": "back",
    "achievementId": "ach-challenge-stars-80",
    "achievementName": "挑战星途",
    "category": "challenge",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-012",
    "sourceDesignBatch": "b7"
  },
  {
    "itemId": "cw8-ear-yak-tassel",
    "itemName": "深棕牦牛毛短束耳坠",
    "slot": "ear",
    "achievementId": "ach-challenge-stars-80",
    "achievementName": "挑战星途",
    "category": "challenge",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-016",
    "sourceDesignBatch": "b8"
  },
  {
    "itemId": "cw4-tool-compass-history",
    "itemName": "旧学堂指南针对表握具",
    "slot": "tool",
    "achievementId": "ach-levels-100",
    "achievementName": "百关行者",
    "category": "levels",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-009",
    "sourceDesignBatch": "b4"
  },
  {
    "itemId": "cw5-tool-telephone",
    "itemName": "复古圆角电话静态握具",
    "slot": "tool",
    "achievementId": "ach-levels-100",
    "achievementName": "百关行者",
    "category": "levels",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-010",
    "sourceDesignBatch": "b5"
  },
  {
    "itemId": "cw3-tool-gavel",
    "itemName": "圆边木法槌握具",
    "slot": "tool",
    "achievementId": "ach-levels-100",
    "achievementName": "百关行者",
    "category": "levels",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-006",
    "sourceDesignBatch": "b3"
  },
  {
    "itemId": "cw6-tool-labor-hammer",
    "itemName": "圆钝劳动锤握具",
    "slot": "tool",
    "achievementId": "ach-levels-100",
    "achievementName": "百关行者",
    "category": "levels",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-016",
    "sourceDesignBatch": "b6"
  },
  {
    "itemId": "cw5-hat-koala",
    "itemName": "趴伏考拉低帽座头饰",
    "slot": "headwear",
    "achievementId": "ach-three-star-50",
    "achievementName": "五十颗完美星",
    "category": "levels",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-008",
    "sourceDesignBatch": "b5"
  },
  {
    "itemId": "cw5-hat-penguin",
    "itemName": "侧身趴伏红围巾企鹅帽",
    "slot": "headwear",
    "achievementId": "ach-three-star-50",
    "achievementName": "五十颗完美星",
    "category": "levels",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-009",
    "sourceDesignBatch": "b5"
  },
  {
    "itemId": "cw2-hat-fox",
    "itemName": "趴趴狐头顶帽",
    "slot": "headwear",
    "achievementId": "ach-three-star-50",
    "achievementName": "五十颗完美星",
    "category": "levels",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-013",
    "sourceDesignBatch": "b2"
  },
  {
    "itemId": "cw6-clip-coral",
    "itemName": "主枝珊瑚圆头发夹",
    "slot": "hairClip",
    "achievementId": "ach-three-star-50",
    "achievementName": "五十颗完美星",
    "category": "levels",
    "rarity": "epic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-014",
    "sourceDesignBatch": "b6"
  },
  {
    "itemId": "cw4-clip-dove",
    "itemName": "和平鸽橄榄枝纪念发夹",
    "slot": "hairClip",
    "achievementId": "ach-five-subjects-300",
    "achievementName": "五科根基",
    "category": "subject",
    "rarity": "legendary",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-019",
    "sourceDesignBatch": "b4"
  },
  {
    "itemId": "cw3-clip-salt",
    "itemName": "死海晶簇圆尖发夹",
    "slot": "hairClip",
    "achievementId": "ach-five-subjects-300",
    "achievementName": "五科根基",
    "category": "subject",
    "rarity": "legendary",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-019",
    "sourceDesignBatch": "b3"
  },
  {
    "itemId": "cw6-back-time-capsule",
    "itemName": "心形窗时间胶囊背包",
    "slot": "back",
    "achievementId": "ach-five-subjects-300",
    "achievementName": "五科根基",
    "category": "subject",
    "rarity": "legendary",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-011",
    "sourceDesignBatch": "b6"
  },
  {
    "itemId": "cw6-back-moss-bottle",
    "itemName": "封闭苔藓小瓶背包",
    "slot": "back",
    "achievementId": "ach-five-subjects-300",
    "achievementName": "五科根基",
    "category": "subject",
    "rarity": "legendary",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-010",
    "sourceDesignBatch": "b6"
  },
  {
    "itemId": "cw8-back-closed-bottle",
    "itemName": "空瓶植物浮雕小背包",
    "slot": "back",
    "achievementId": "ach-five-subjects-300",
    "achievementName": "五科根基",
    "category": "subject",
    "rarity": "legendary",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-017",
    "sourceDesignBatch": "b8"
  },
  {
    "itemId": "cw3-clip-letter",
    "itemName": "红心感恩信发夹",
    "slot": "hairClip",
    "achievementId": "ach-first-pass-accuracy-90",
    "achievementName": "严谨学者",
    "category": "accuracy",
    "rarity": "legendary",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-010",
    "sourceDesignBatch": "b3"
  },
  {
    "itemId": "cw4-clip-civilized-web",
    "itemName": "网络文明盾牌书签发夹",
    "slot": "hairClip",
    "achievementId": "ach-first-pass-accuracy-90",
    "achievementName": "严谨学者",
    "category": "accuracy",
    "rarity": "legendary",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-015",
    "sourceDesignBatch": "b4"
  },
  {
    "itemId": "cw8-clip-color-chart",
    "itemName": "圆环比色卡圆角发夹",
    "slot": "hairClip",
    "achievementId": "ach-first-pass-accuracy-90",
    "achievementName": "严谨学者",
    "category": "accuracy",
    "rarity": "legendary",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "che-009",
    "sourceDesignBatch": "b8"
  },
  {
    "itemId": "cw4-clip-unity",
    "itemName": "红星彩珠团结纪念发夹",
    "slot": "hairClip",
    "achievementId": "ach-first-pass-accuracy-90",
    "achievementName": "严谨学者",
    "category": "accuracy",
    "rarity": "legendary",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-013",
    "sourceDesignBatch": "b4"
  },
  {
    "itemId": "cw2-clip-satellite",
    "itemName": "东方红卫星发夹",
    "slot": "hairClip",
    "achievementId": "ach-challenge-stars-300",
    "achievementName": "三百星远征",
    "category": "challenge",
    "rarity": "mythic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-020",
    "sourceDesignBatch": "b2"
  },
  {
    "itemId": "cw2-tool-compass",
    "itemName": "航海罗盘握具",
    "slot": "tool",
    "achievementId": "ach-challenge-stars-300",
    "achievementName": "三百星远征",
    "category": "challenge",
    "rarity": "mythic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "geo-020",
    "sourceDesignBatch": "b2"
  },
  {
    "itemId": "cw8-clip-plant-cell",
    "itemName": "圆角植物细胞浮雕发夹",
    "slot": "hairClip",
    "achievementId": "ach-challenge-stars-300",
    "achievementName": "三百星远征",
    "category": "challenge",
    "rarity": "mythic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "bio-020",
    "sourceDesignBatch": "b8"
  },
  {
    "itemId": "cw3-tool-potion",
    "itemName": "星纹紫晶装饰瓶握具",
    "slot": "tool",
    "achievementId": "ach-challenge-stars-300",
    "achievementName": "三百星远征",
    "category": "challenge",
    "rarity": "mythic",
    "contentHold": false,
    "sourceKind": "collectible-100",
    "originalCollectionId": "che-020",
    "sourceDesignBatch": "b3"
  },
  {
    "itemId": "cw4-clip-flag",
    "itemName": "五星红旗圆角封装发夹",
    "slot": "hairClip",
    "achievementId": "ach-content-civic-law-review",
    "achievementName": "法治与公共记忆·审核后发放",
    "category": "contentHold",
    "rarity": "epic",
    "contentHold": true,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-007",
    "sourceDesignBatch": "b4"
  },
  {
    "itemId": "cw2-clip-constitution",
    "itemName": "宪法书签流苏发夹",
    "slot": "hairClip",
    "achievementId": "ach-content-civic-law-review",
    "achievementName": "法治与公共记忆·审核后发放",
    "category": "contentHold",
    "rarity": "epic",
    "contentHold": true,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-001",
    "sourceDesignBatch": "b2"
  },
  {
    "itemId": "cw7-clip-class-scroll",
    "itemName": "班级公约短卷标题发夹",
    "slot": "hairClip",
    "achievementId": "ach-content-civic-law-review",
    "achievementName": "法治与公共记忆·审核后发放",
    "category": "contentHold",
    "rarity": "epic",
    "contentHold": true,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-012",
    "sourceDesignBatch": "b7"
  },
  {
    "itemId": "cw7-back-civil-code-scroll",
    "itemName": "民法典短卷背饰",
    "slot": "back",
    "achievementId": "ach-content-civic-law-review",
    "achievementName": "法治与公共记忆·审核后发放",
    "category": "contentHold",
    "rarity": "epic",
    "contentHold": true,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-018",
    "sourceDesignBatch": "b7"
  },
  {
    "itemId": "cw4-clip-medal-rays",
    "itemName": "金星放射纪念章发夹",
    "slot": "hairClip",
    "achievementId": "ach-content-civic-law-review",
    "achievementName": "法治与公共记忆·审核后发放",
    "category": "contentHold",
    "rarity": "epic",
    "contentHold": true,
    "sourceKind": "collectible-100",
    "originalCollectionId": "mor-020",
    "sourceDesignBatch": "b4"
  },
  {
    "itemId": "cw4-clip-founding-medal",
    "itemName": "红星庆典纪念章发夹",
    "slot": "hairClip",
    "achievementId": "ach-content-history-print-review",
    "achievementName": "历史记忆与文字·审核后发放",
    "category": "contentHold",
    "rarity": "epic",
    "contentHold": true,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-017",
    "sourceDesignBatch": "b4"
  },
  {
    "itemId": "cw5-clip-typeblock",
    "itemName": "原字活字薄座发夹",
    "slot": "hairClip",
    "achievementId": "ach-content-history-print-review",
    "achievementName": "历史记忆与文字·审核后发放",
    "category": "contentHold",
    "rarity": "epic",
    "contentHold": true,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-013",
    "sourceDesignBatch": "b5"
  },
  {
    "itemId": "cw5-back-scroll",
    "itemName": "短纸面敦煌木轴卷背包",
    "slot": "back",
    "achievementId": "ach-content-history-print-review",
    "achievementName": "历史记忆与文字·审核后发放",
    "category": "contentHold",
    "rarity": "epic",
    "contentHold": true,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-019",
    "sourceDesignBatch": "b5"
  },
  {
    "itemId": "cw7-clip-may-fourth",
    "itemName": "五四印刷页透明封片发夹",
    "slot": "hairClip",
    "achievementId": "ach-content-history-print-review",
    "achievementName": "历史记忆与文字·审核后发放",
    "category": "contentHold",
    "rarity": "epic",
    "contentHold": true,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-016",
    "sourceDesignBatch": "b7"
  },
  {
    "itemId": "cw7-back-bamboo-roll",
    "itemName": "编绳半卷竹简背饰",
    "slot": "back",
    "achievementId": "ach-content-history-print-review",
    "achievementName": "历史记忆与文字·审核后发放",
    "category": "contentHold",
    "rarity": "epic",
    "contentHold": true,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-005",
    "sourceDesignBatch": "b7"
  },
  {
    "itemId": "cw7-clip-bronze-ding",
    "itemName": "圆腹青铜鼎发夹",
    "slot": "hairClip",
    "achievementId": "ach-content-bronze-review",
    "achievementName": "青铜与军阵·审核后发放",
    "category": "contentHold",
    "rarity": "legendary",
    "contentHold": true,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-011",
    "sourceDesignBatch": "b7"
  },
  {
    "itemId": "cw8-hat-general-plume",
    "itemName": "棕金兜鍪红缨头饰",
    "slot": "headwear",
    "achievementId": "ach-content-bronze-review",
    "achievementName": "青铜与军阵·审核后发放",
    "category": "contentHold",
    "rarity": "legendary",
    "contentHold": true,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-012",
    "sourceDesignBatch": "b8"
  },
  {
    "itemId": "cw8-clip-armor",
    "itemName": "圆边陶棕甲片发夹",
    "slot": "hairClip",
    "achievementId": "ach-content-bronze-review",
    "achievementName": "青铜与军阵·审核后发放",
    "category": "contentHold",
    "rarity": "legendary",
    "contentHold": true,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-006",
    "sourceDesignBatch": "b8"
  },
  {
    "itemId": "cw8-tool-bronze-jue",
    "itemName": "圆腹流影青铜握具",
    "slot": "tool",
    "achievementId": "ach-content-bronze-review",
    "achievementName": "青铜与军阵·审核后发放",
    "category": "contentHold",
    "rarity": "legendary",
    "contentHold": true,
    "sourceKind": "collectible-100",
    "originalCollectionId": "his-018",
    "sourceDesignBatch": "b8"
  }
])
