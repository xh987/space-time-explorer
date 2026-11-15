/**
 * 复习键迁移表
 *
 * 复习队列的键由「归一化题干 + 正确答案」哈希得来（见 reviewQueue.makeReviewKey）。
 * 题库清理只要改了题干或选择题正确项文字，就会算出新键，老存档里已排程的错题
 * 会因为键对不上而失联。这里固化「旧键 → 新键」，normalizeReviewQueue 读档时重映射。
 *
 * 由还原点 backups/20261114_pre_quality_cleanup/data 与当前 src/data 逐题计算键后生成，
 * 只收录本批真正改过的题；新键不会命中映射，因此对已经是新键的存档是幂等的。
 * 当前条目：219（本批改键题 219，无法判定 0）
 */

export const REVIEW_KEY_MIGRATION = {
  '100de97d:21': 'd5ae67c1:19',
  '10239284:42': 'b0b5c224:46',
  '10298f7:16': 'acffd14b:14',
  '106266e1:27': '9480f743:27',
  '1181dae9:21': '436f31d8:16',
  '11833749:21': 'ec458c39:19',
  '13d188e0:32': 'e7207538:36',
  '147f6290:23': '782ab80c:21',
  '1586af9d:29': 'b63f024e:28',
  '161c545b:36': '11177fd0:38',
  '17ebebe4:20': 'a3b17004:24',
  '18ab30a6:35': '28e6577:35',
  '18c60dd2:44': 'f8546992:42',
  '18f02d67:23': '6c47bc3a:19',
  '196dafc6:31': '69dfd172:29',
  '19c9b0ba:43': '56df6106:41',
  '1ce1fa0b:19': '6523d9ef:17',
  '1dc8d913:26': '2b89b3ae:24',
  '1df3b990:26': '1d49dca8:30',
  '1ff61453:34': 'f4a1c507:32',
  '202929f5:20': 'e041bb71:18',
  '219fa12a:23': 'b94ad902:27',
  '2936a4f2:22': '5ba7025a:26',
  '29b09e71:30': '467c72e:29',
  '2a6bc959:35': '3dd9d2a1:39',
  '2c4995c7:24': '3c10d63f:20',
  '2c600db3:34': '6262adc7:36',
  '2cbda485:15': '52ff6f55:13',
  '2e014b31:33': '29840985:31',
  '2eff174d:35': 'f4d55275:31',
  '3083f0cd:21': '4f6644b5:25',
  '30a51190:27': '35864b28:31',
  '317ed465:24': '7991aab1:22',
  '33212cbf:45': '93790d9b:43',
  '33800ef7:47': 'c6852ae8:43',
  '34f2ba75:15': 'c8d58173:15',
  '37a1a8a1:57': 'c44ddd24:57',
  '382c82df:47': '9cb29eb:45',
  '38b1adf7:24': 'cb917987:28',
  '3ad9d349:38': 'e86bd6ca:34',
  '3afd1457:30': '18dedc50:33',
  '3bc2eaad:58': '298f3972:63',
  '3bcfa039:26': '36e8da45:24',
  '3d03e6a0:26': '7a765631:21',
  '3d707890:38': 'f78668b8:36',
  '3ee59675:23': '2e041bd6:20',
  '403bb680:26': '98093c51:24',
  '40c5d801:17': 'd0ffcdfd:18',
  '44fc13cb:48': 'ba0391b:56',
  '450b9609:25': '572a0189:29',
  '4556c460:24': '8daeb8:28',
  '46c9cbc3:27': '39daa4ab:24',
  '46cbb7f:17': '67c1fad3:15',
  '479b3d:21': '66e2d3d9:19',
  '497d0ef1:30': 'dc0fe6ce:33',
  '49bb8b2a:13': 'f210203:16',
  '49c1acd1:32': 'ef407735:30',
  '4c184131:26': 'ce0e87d6:27',
  '4cef8e36:16': 'e49746d3:19',
  '4d6261c0:29': 'ea9d2958:33',
  '4dad167d:42': '682cf528:46',
  '4e5bfddd:23': '2cbc70bd:27',
  '4f56d540:64': '9a5715d4:66',
  '4f7555e6:31': '6dd66f56:35',
  '516242e4:25': 'bb33b428:23',
  '5198f3fe:49': '58994dea:47',
  '51a8c875:24': 'e47a1591:22',
  '51b44537:71': 'aa19042c:66',
  '531f5828:20': 'd64fb15a:18',
  '53525c74:40': 'fafb8798:38',
  '54057aad:20': 'a0465314:18',
  '54c17f2b:22': 'bcdd8d7c:21',
  '55802625:44': '2125a9f1:42',
  '56f7ba5f:77': '352c9e33:75',
  '58bf04dc:35': '9583832e:35',
  '58e416ab:29': '3e53a52f:27',
  '60769f66:20': 'c88549aa:18',
  '607c48fa:15': '2b5c505e:13',
  '609fcc9e:22': 'd534bd29:20',
  '611396f:32': '6c96031a:30',
  '61616d18:33': '29c47ca4:31',
  '61e740fd:85': 'bfdc1359:83',
  '61f7a144:39': 'f1747629:37',
  '6526046a:32': '2f7ce842:36',
  '65cafe7c:35': '259e751d:34',
  '670ce410:17': 'a410c094:15',
  '676aa8b6:27': '433e53c2:25',
  '69204328:36': 'bc339b80:40',
  '6acdfdfe:24': '30ca6618:21',
  '6b8454ee:27': 'd3f96888:29',
  '6ddb3543:39': '5fbda869:38',
  '6eacd35d:16': '1ca5f35a:15',
  '6edde8d8:89': '1c720bb6:93',
  '7257004e:46': '11b254ca:44',
  '7389db0a:20': 'b0cc0b40:18',
  '73f4f9bb:58': '93c3d317:56',
  '75eeabb:23': '664d8a7f:21',
  '76ee2322:26': '46e36b6e:24',
  '779cd323:24': '85dbf1f:22',
  '77cfaa74:39': 'bed61aa2:43',
  '7805e02:33': 'c86843aa:37',
  '7845f290:95': 'f00d67f8:94',
  '7c08977a:27': '324e41c2:31',
  '7c7a25b9:19': '524465b7:14',
  '7f13f98:50': '7a69e98c:47',
  '7f61bfa4:31': 'f89e18c4:35',
  '7f7ccbc3:28': '626dbfa3:24',
  '7fc6671f:23': 'fbcd9fdb:21',
  '8051e31e:18': '4ca670cb:18',
  '815a6e8:81': 'a19d9b64:79',
  '81a4dd6:15': '979f32e3:16',
  '822029f3:65': 'cc72f16f:63',
  '865c9898:52': 'd578fa7c:50',
  '866e54c0:20': '4e36735d:24',
  '8770f19d:79': '5b66b775:82',
  '8996eb1d:50': '7586a8fd:54',
  '8ad1012:22': '795fe83a:20',
  '8c80d5ba:23': '51c7cbb2:19',
  '8e23dd8f:33': '8f7760df:37',
  '8f8b74f:25': '3c450447:29',
  '93b3387a:24': 'ff17e3d6:28',
  '94df0de5:29': 'a5449cd:33',
  '96997c64:33': 'dcd2fc8:32',
  '9756b09a:26': '6741b5f2:30',
  '97971280:17': 'fc53d91f:16',
  '97e7913e:36': 'bfcc8d6e:40',
  '9901d7a9:36': '282ed230:35',
  '9b0570b1:57': '7dab2ead:55',
  '9d41831d:20': '2c7486ce:19',
  '9d5fb416:26': 'e2122738:24',
  '9f783598:38': 'c10ad570:43',
  '9f91012:47': '5e26837e:45',
  'a26a422d:15': '8197e199:13',
  'a58726e9:42': 'a4f2418a:44',
  'a7037bcc:29': 'a4ef504d:28',
  'a88d1051:32': 'bb56d815:26',
  'a94f2a7b:15': '50190a74:14',
  'aa94e48a:26': '4bdcd33e:24',
  'ab169a9d:29': 'd691f1f5:25',
  'ab7aad55:33': 'f2344649:31',
  'aca2a01a:53': '6401bfa0:59',
  'ade73189:69': 'a425cc41:67',
  'ae3af81:22': 'd02b5f2c:20',
  'ae4e4a1a:28': '6718b372:32',
  'afe31da3:32': 'beb52233:36',
  'b264eb4:35': '247ce94:39',
  'b3365a99:22': '6ee7319d:23',
  'b384108f:27': 'd3b1b2ca:32',
  'b47f5eb:20': 'b62d322f:18',
  'b5607d97:43': '1fe23b6d:40',
  'b88007e1:20': '2d0302fb:19',
  'b8a890db:37': 'c1b6084b:41',
  'b8c331bf:39': 'd9f5c2e6:38',
  'bb8f50ad:43': '7fea4a8d:47',
  'bc600411:23': '56a41284:22',
  'bd7b0b82:26': 'fbfa02c6:24',
  'be4d1fd7:39': 'dc87e5f4:38',
  'be81565:34': '174da1c9:39',
  'bec0a7f4:53': '51b9eab9:53',
  'bf684356:21': '3c80e356:19',
  'bf8a0a9e:74': '946fbeb0:76',
  'bfb13079:32': '3bf16115:30',
  'c0de3295:32': 'cbc10061:30',
  'c0f5a87:26': '6a1fd849:30',
  'c24a385c:25': 'b40e79c8:23',
  'c24ea188:59': '2029679:61',
  'c30d17df:22': 'b050c2af:26',
  'c32b1c39:43': '2245c3cb:44',
  'c4043ce6:25': 'e3b1f7cd:27',
  'c6c00d55:28': '93e69cbd:32',
  'c867116d:36': '81bab44d:40',
  'c8dab44f:62': 'f2a3b33e:62',
  'c90285ba:39': '54dd9908:42',
  'ca92932e:23': '56bf5f8c:17',
  'cb9ca20a:25': '882ab5e2:29',
  'ce0eb8c1:39': '82c806e0:37',
  'ceb7a41a:21': 'd0841ae0:18',
  'd102c71e:14': '6d550e40:12',
  'd262c956:21': '76f3c86e:19',
  'd4b9dc:35': '6ad65470:33',
  'd4f40b4c:41': 'a3d5b3d3:40',
  'd66bf23c:68': '742fe431:64',
  'd804427b:24': 'dc1e0783:28',
  'd8746f12:19': '2f37abdf:18',
  'd95bacca:26': '33c44cf6:24',
  'dace2c8e:30': 'be7f21be:34',
  'df9fdb51:15': '46e93b5d:18',
  'dffff86a:31': '69e1621f:27',
  'e2d9ce41:20': '8ce033e9:24',
  'e38019fb:21': '45466eb8:20',
  'e4b82fe5:39': '7d0f5c74:39',
  'e4d4daf3:60': 'ab5444c6:60',
  'e6096f56:31': '94001486:35',
  'e6d79a3c:31': '78f9311:30',
  'e7bda038:30': '3ee8e10:34',
  'e8e0fc11:26': '5afe9771:30',
  'e98c53fc:40': 'a1a744c9:36',
  'ebd7eabf:18': 'be5f08d1:19',
  'ec75a051:22': '7cd48a0d:16',
  'ecf5f466:40': 'ce2e340f:41',
  'ee1182c:48': 'b0887338:46',
  'ee26783e:59': 'ae58d332:63',
  'eefa9fc1:28': 'ff1b051a:27',
  'ef811825:13': 'b8653729:11',
  'f1be557c:33': 'd0f04dbc:37',
  'f1d58490:40': 'cbfba9a8:44',
  'f222a416:26': 'b8db77aa:24',
  'f3249343:37': '92776747:35',
  'f3ab4f2e:46': 'e45542c9:45',
  'f62c450c:79': '60cf9ae8:77',
  'f67c2237:38': '6fb68182:37',
  'f89ecff7:29': '5411878f:33',
  'f8c6b385:17': 'c6b362b2:15',
  'fa35c5b7:28': '377dd4f:32',
  'fa3e4298:22': '7cf7a701:22',
  'fa9e9994:32': 'aef7c98d:31',
  'fbc59b48:29': '8945ff35:28',
  'fcfd3f1:22': '793b41d1:26',
  'fd0f8e7d:84': '61722121:82'
}

/**
 * 旧题号重映射到新题号
 * 题库整理时个别题只改了 id（题干/答案没动，复习键不变），老存档的错题快照
 * 与队列里仍是旧 id，会查不到题面、也进不了复习池。
 * 当前条目：31
 * - ls-7a-8-judge-2《黄帝内经》实为第 15 课，已改名为 ls-7a-15-judge-2
 * - 化学八上原「第7节」拆分重排为第 17-20 节（新册 chem-8a-17..20），
 *   旧号 chem-8a-7-001..030 按题干一一对应到当前题号
 */
export const QUESTION_ID_MIGRATION = {
  'ls-7a-8-judge-2': 'ls-7a-15-judge-2',
  'chem-8a-7-001': 'chem-8a-17-001',
  'chem-8a-7-002': 'chem-8a-17-002',
  'chem-8a-7-003': 'chem-8a-17-003',
  'chem-8a-7-004': 'chem-8a-17-004',
  'chem-8a-7-005': 'chem-8a-17-005',
  'chem-8a-7-006': 'chem-8a-18-006',
  'chem-8a-7-007': 'chem-8a-18-007',
  'chem-8a-7-008': 'chem-8a-18-008',
  'chem-8a-7-009': 'chem-8a-18-009',
  'chem-8a-7-010': 'chem-8a-19-010',
  'chem-8a-7-011': 'chem-8a-19-011',
  'chem-8a-7-012': 'chem-8a-20-012',
  'chem-8a-7-013': 'chem-8a-20-013',
  'chem-8a-7-014': 'chem-8a-20-014',
  'chem-8a-7-015': 'chem-8a-20-015',
  'chem-8a-7-016': 'chem-8a-17-016',
  'chem-8a-7-017': 'chem-8a-19-017',
  'chem-8a-7-018': 'chem-8a-20-018',
  'chem-8a-7-019': 'chem-8a-17-019',
  'chem-8a-7-020': 'chem-8a-17-020',
  'chem-8a-7-021': 'chem-8a-17-021',
  'chem-8a-7-022': 'chem-8a-17-022',
  'chem-8a-7-023': 'chem-8a-17-023',
  'chem-8a-7-024': 'chem-8a-18-024',
  'chem-8a-7-025': 'chem-8a-18-025',
  'chem-8a-7-026': 'chem-8a-18-026',
  'chem-8a-7-027': 'chem-8a-18-027',
  'chem-8a-7-028': 'chem-8a-19-028',
  'chem-8a-7-029': 'chem-8a-20-029',
  'chem-8a-7-030': 'chem-8a-18-030'
}

export function migrateQuestionId(id) {
  if (typeof id !== 'string' || !id) return id
  let current = id
  for (let i = 0; i < 4; i++) {
    const next = QUESTION_ID_MIGRATION[current]
    if (!next || next === current) break
    current = next
  }
  return current
}

/**
 * 题号列表归一：逐项迁移并去重。
 */
export function migrateQuestionIdList(list) {
  const out = []
  const seen = new Set()
  ;(Array.isArray(list) ? list : []).forEach((id) => {
    if (typeof id !== 'string' || !id) return
    const next = migrateQuestionId(id)
    if (seen.has(next)) return
    seen.add(next)
    out.push(next)
  })
  return out
}

function laterOf(a, b) {
  const na = Number(a) || 0
  const nb = Number(b) || 0
  return na >= nb ? a : b
}

/**
 * 逐题统计归一：旧题号与新题号并存时合并成一条，次数相加、时间取新、课次取新。
 */
export function migrateQuestionStatMap(stats) {
  const src = stats && typeof stats === 'object' ? stats : {}
  const out = {}
  Object.keys(src).forEach((id) => {
    const raw = src[id]
    if (!raw || typeof raw !== 'object') return
    const key = migrateQuestionId(id)
    const prev = out[key]
    if (!prev) {
      out[key] = raw
      return
    }
    const newer = (Number(raw.lastAnswered) || 0) >= (Number(prev.lastAnswered) || 0) ? raw : prev
    out[key] = {
      ...newer,
      count: (Number(prev.count) || 0) + (Number(raw.count) || 0),
      correct: (Number(prev.correct) || 0) + (Number(raw.correct) || 0),
      lastAnswered: laterOf(prev.lastAnswered, raw.lastAnswered),
      lesson: newer.lesson || prev.lesson || raw.lesson || ''
    }
  })
  return out
}

/**
 * 错题重练连对计数归一：旧题号与新题号并存时取较大值。
 */
export function migrateQuestionStreakMap(streaks) {
  const src = streaks && typeof streaks === 'object' ? streaks : {}
  const out = {}
  Object.keys(src).forEach((id) => {
    const key = migrateQuestionId(id)
    const value = Number(src[id]) || 0
    out[key] = Math.max(Number(out[key]) || 0, value)
  })
  return out
}

/**
 * 旧键重映射到新键；支持跨批次级联（最多 4 跳），无映射时原样返回。
 */
export function migrateReviewKey(key) {
  if (typeof key !== 'string' || !key) return key
  let current = key
  for (let i = 0; i < 4; i++) {
    const next = REVIEW_KEY_MIGRATION[current]
    if (!next || next === current) break
    current = next
  }
  return current
}
