/** 生成 65 件完成矩阵；读取设计表并验证截图文件，不把“有几何”推断为美术通过。 */
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const ROOT = path.resolve(__dirname, '../..')
const loader = ['--experimental-loader', './scripts/test-node-loader.mjs']
function esm(source) {
  return execFileSync(process.execPath, [...loader, '--input-type=module', '-e', source], {
    cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']
  })
}
function parseJsonOutput(raw) {
  return JSON.parse(raw.slice(raw.indexOf('{')))
}
const designs = parseJsonOutput(esm(`
import { LEGACY_DESIGNS } from './src/v3/legacy-design.js'
import { BODY_DESIGNS } from './src/v3/legacy-body-design.js'
import { FACE_DESIGNS } from './src/v3/legacy-face-design.js'
import { HAT_DESIGNS } from './src/v3/legacy-hat-design.js'
import { APPROVED_LEGACY_IDS, DESIGN_CANDIDATE_IDS } from './src/v3/item-mapping.js'
console.log(JSON.stringify({
  designs: { ...LEGACY_DESIGNS, ...BODY_DESIGNS, ...FACE_DESIGNS, ...HAT_DESIGNS },
  approved: [...APPROVED_LEGACY_IDS], candidates: [...DESIGN_CANDIDATE_IDS]
}))
`))
const allDesigns = designs.designs
const commerce = parseJsonOutput(esm(`
import { SLOT_ITEMS, itemById } from './src/utils/partnerItems.js'
const ids = Object.values(SLOT_ITEMS).flat().map((row) => row[0])
console.log(JSON.stringify(Object.fromEntries(ids.map((id) => {
  const item = itemById(id)
  return [id, { name: item?.name, price: item?.price, condition: item?.condition || '', slot: item?.slot }]
}))))
`))

const groups = {
  '第一批': ['glass-round', 'glass-square', 'back-pack', 'hat-cap', 'hat-graduate'],
  'A-帽饰': ['hat-beret', 'hat-crown', 'hat-phones', 'hat-hood', 'hat-cap', 'hat-beret2', 'headband-bunny', 'hat-graduate', 'headset-cat', 'helm-knight'],
  'B-眼镜': ['glass-round', 'glass-square', 'glass-sun'],
  'B-面具': ['mask-eye', 'mask-butterfly', 'mask-full', 'mask-companion'],
  'B-胡子': ['beard-stache', 'beard-goatee', 'beard-full', 'beard-long'],
  'B-下衣': ['bot-pants', 'bot-skirt', 'bot-cargo'],
  'B-鞋': ['shoe-sneaker', 'shoe-boot', 'shoe-tall'],
  'C-耳饰': ['ear-stud', 'ear-hoop', 'ear-wing', 'ear-chain', 'ear-peak', 'ear-day300'],
  'C-手饰': ['glove-knit', 'glove-bracelet', 'glove-ring'],
  'C-上衣': ['top-tee', 'top-tunic'],
  'C-发型': ['hair-short', 'hair-wave', 'hair-pony', 'hair-short2', 'hair-pony2', 'hair-buns', 'hair-braid', 'hair-long', 'hair-galaxy'],
  'C-发色': ['hc-ink', 'hc-chestnut', 'hc-honey', 'hc-mint', 'hc-silver', 'hc-flame', 'hc-mist', 'hc-violet'],
  'C-嘴型': ['mouth-smile', 'mouth-press', 'mouth-laugh', 'mouth-pout'],
  'C-其他': ['face-mark', 'bg-dawn', 'bg-forest', 'bg-night', 'bg-paper']
}
const names = {
  'glass-round': '圆框眼镜', 'glass-square': '方框眼镜', 'glass-sun': '太阳镜', 'back-pack': '双肩包',
  'hat-cap': '鸭舌帽', 'hat-graduate': '学士帽', 'hat-beret': '红色贝雷帽', 'hat-crown': '小皇冠',
  'hat-phones': '浅蓝耳机', 'hat-hood': '旧款帽兜', 'hat-beret2': '格纹贝雷帽', 'headband-bunny': '兔耳发箍',
  'headset-cat': '猫耳耳机', 'helm-knight': '骑士头盔', 'top-tee': '短袖', 'top-tunic': '长衫',
  'bot-pants': '长裤', 'bot-skirt': '短裙', 'bot-cargo': '工装裤', 'shoe-sneaker': '帆布鞋',
  'shoe-boot': '短靴', 'shoe-tall': '长靴', 'glove-knit': '针织手套', 'glove-bracelet': '手环',
  'glove-ring': '戒指', 'ear-stud': '圆珠耳钉', 'ear-hoop': '月牙耳环', 'ear-wing': '羽骨耳翼',
  'ear-chain': '星垂长耳线', 'ear-peak': '登峰耳羽', 'ear-day300': '三百日垂饰', 'beard-stache': '小胡子',
  'beard-goatee': '山羊胡', 'beard-full': '络腮胡', 'beard-long': '岁月长须', 'mask-eye': '半脸眼罩',
  'mask-butterfly': '蝴蝶面具', 'mask-full': '全脸面罩', 'mask-companion': '同行面罩'
}

// 每件的识别轮廓/材质差异；同构复用不等于换色。
const shapes = {
  'glass-round': '深棕细圆框、浅蓝透明镜片、独立鼻托与直镜腿；金属铰链。',
  'glass-square': '深棕圆角方框、较宽镜面、金色铰链与鼻托；与圆框轮廓不同。',
  'glass-sun': '更大的深色方圆形镜片、近乎不透明的蓝黑镜片、浅色反光条与粗镜腿。',
  'back-pack': '棕色圆角布包、前外置口袋、双侧袋、横束带、提手与双肩带；背面朝外。',
  'hat-cap': '蓝灰六片式低帽壳、深蓝帽箍、前伸弧形帽檐、白色侧标与顶部出芽孔。',
  'hat-graduate': '藏青帽壳＋独立方形学位板、金色流苏与真实出芽孔；不是鸭舌帽换色。',
  'hat-beret': '红色扁椭圆呢帽、深色帽箍、小顶柄与出芽孔；无帽檐。',
  'hat-beret2': '深色大贝雷帽，米色纵横格线与帽顶小柄；格纹为独立几何线条。',
  'hat-crown': '三尖开放式金冠、前弧冠圈、红色宝石与上下金边；不封头顶。',
  'hat-phones': '浅蓝头梁＋圆角矩形耳罩、浅色软垫与细滑块；无猫耳。',
  'hat-hood': '深蓝外叠帽兜、开放前脸厚环、后脑壳体与下颌侧绑带；不是封脸面罩。',
  'headband-bunny': '细发箍＋两只长兔耳，粉色内耳独立嵌片；不使用耳机耳罩。',
  'headset-cat': '大椭圆耳罩＋三角猫耳和粉色内耳、双侧滑块；区别于浅蓝耳机。',
  'helm-knight': '灰蓝盔壳、银色眉条与颊脊、金色额饰、顶部红缨及出芽孔。',
  'top-tee': '蓝色短袖上衣、圆领、袖口与胸前小扣饰；衣片按躯干曲面生成。',
  'top-tunic': '绿色长衫、长袖、交叠门襟、腰带与下摆开衩；不是 T 恤换色。',
  'bot-pants': '深蓝双裤腿、腰头与裤脚；无裙褶或工装袋。',
  'bot-skirt': '粉色高腰褶裙，12 个独立裙褶与微喇下摆；不是裤腿几何。',
  'bot-cargo': '军绿双裤腿、外侧立体工装袋、袋盖与扣具；区别于纯色长裤。',
  'shoe-sneaker': '蓝面白鞋底的低帮帆布鞋，鞋头、鞋带与鞋眼独立。',
  'shoe-boot': '棕色及踝短靴、厚底、靴口与侧面松紧/缝线；鞋帮高于运动鞋。',
  'shoe-tall': '黑色及膝高筒靴、双绑带、扣具与厚底；不是短靴拉长换色。',
  'glove-knit': '橙色连指手套，独立拇指、翻边袖口与针织凸纹；左右成对。',
  'glove-bracelet': '金色双环腕饰＋浅蓝坠珠与小星饰，不做连指手套。',
  'ear-stud': '左右金珠耳座＋小珍珠，最短贴耳结构。',
  'ear-hoop': '左右椭圆环＋顶部金珠与浅蓝耳座；环形轮廓区别于耳钉。',
  'ear-wing': '左右金色耳座＋单片长羽与凸起羽脉；不是多片羽毛拼装。',
  'ear-chain': '左右耳座、短耳线、三角坠与独立珍珠；吊坠层次区别于羽翼。',
  'ear-peak': '成就羽链：长羽、羽脉、短链与珍珠，比普通羽翼多一条垂坠。',
  'ear-day300': '三百日单环垂饰：长耳线、椭圆环与中央珠心；不是双环或星片。',
  'beard-stache': '深色八字胡，左右曲线在人中下方分开；避开现有嘴部。',
  'beard-goatee': '八字胡＋下巴独立山羊撮，下颌长度与短络腮不同。',
  'beard-full': '宽颊短络腮＋上唇胡，沿脸缘覆盖下颌并留嘴部区域。',
  'beard-long': '长尖须＋纵向毛流和上唇胡，长度到胸前；不是短络腮换色。',
  'mask-eye': '紫色双眼弧形眼罩、眼孔、眉部装饰线与侧向固定带；不是眼镜框。',
  'mask-butterfly': '蝶翼形双眼里面具，金色轮廓、紫色翅片与中间珠饰。',
  'mask-full': '深蓝全脸面具，眼孔、鼻梁、嘴部格栅与金色边纹。',
  'mask-companion': '同行成就全脸面具，紫色底、金星与三点成就纹、嘴栅；与普通款装饰不同。'
}

const status = {}
function set(ids, state, reason, batch) {
  for (const id of ids) status[id] = { state, reason, batch }
}
set(['glass-round', 'glass-square'], '已做', '瞳孔同心、双框/镜腿完整；静态前侧视通过，真机未验证。', 'B1')
set(['back-pack'], '可复用', '包体、口袋和双肩带完整；肩带与厚外套仍有局部穿插，动态未验证。', 'B1')
set(['hat-cap', 'hat-graduate'], '待定', '帽壳、出芽孔和识别件可用，但帽兜/头发/嫩芽同Mesh；仍有穿插或悬缝，需拆分层或专用形变。', 'B1')
set(['hat-hood', 'helm-knight'], '待定', '帽兜厚环曾压到眼部，骑士盔盔壳比例/位置不可上架；需重做外轮廓与锚点。', 'A')
set(['hat-beret', 'hat-beret2', 'hat-crown'], '可复用', '帽形、格纹/冠尖/宝石等识别件成立，有出芽孔或开放冠圈；嫩芽仍可能穿插，需帽兜拆分后终验。', 'A')
set(['hat-phones', 'headset-cat'], '待定', '耳罩、头梁与猫耳存在，但侧视连接和侧向包裹不足，需重做连接弧与耳点。', 'A')
set(['headband-bunny'], '可复用', '兔耳、粉色内耳与细发箍识别完整；开放结构不覆盖头顶，仍需检查帽兜弧面和嫩芽。', 'A')
set(['glass-sun'], '已做', '深色镜片、双框、高光和镜腿齐全；静态可复用，真机未验证。', 'B')
set(['mask-eye', 'mask-butterfly'], '已做', '眼孔与瞳孔基本对齐，轮廓/固定带独立；正式面具/眼镜互斥仍需接入。', 'B')
set(['mask-full', 'mask-companion'], '可复用', '全脸轮廓、眼孔、嘴栅/星纹齐全；hidesGlasses/hidesMouth 尚未被场景消费。', 'B')
set(['beard-stache', 'beard-goatee'], '已做', '避开当前嘴部，八字胡与下巴撮分别建模；表情联动未验证。', 'B')
set(['beard-full', 'beard-long'], '可复用', '有嘴部避让和不同长度/毛流；正式接入需处理与商品嘴型、表情和帽兜的优先级。', 'B')
set(['bot-pants'], '可复用', '双裤腿和腰头可复用；腰胯被基础长外套遮挡，无腿骨，仅静态站姿。', 'B')
set(['bot-cargo', 'bot-skirt'], '待定', '工装袋/褶裙存在，但侧视与外套/腰胯有明显悬空或脱离，需按真实轮廓重做腰线和前后深度。', 'B')
set(['shoe-sneaker', 'shoe-boot', 'shoe-tall'], '已做', '左右成对、鞋底 y=0，低帮/短靴/高筒及装饰差异明确；脚踝无骨，动态与真机未验证。', 'B')
set(['glove-knit', 'glove-bracelet'], '可复用', '连指手套/腕环坠珠已建模；无手腕骨，仅匹配当前站姿，不随手臂动作。', 'C')
set(['glove-ring'], '待定', '没有手指/指根锚点，不能用腕环冒充戒指；需手部模型与指根节点。', 'C')
set(['ear-stud', 'ear-hoop', 'ear-wing', 'ear-chain', 'ear-peak', 'ear-day300'], '待定', '几何和左右镜像完整，但没有真实耳骨/耳垂；当前挂在帽兜前外侧，部分角度被遮或悬空。', 'C')
set(['top-tee', 'top-tunic'], '待定', '衣片、短袖/长袖与门襟独立，但被基础长外套大面积遮挡；需拆外套或建立完整躯干服装层。', 'C')
set(groups['C-发型'], '不做', '保留原2D前后发片；GLB已有固定头发且无独立发骨/发模，硬加会双重头发。若未来3D化需先拆发层。', 'C')
set(groups['C-发色'], '不做', '保留原2D CSS发色滤镜；3D无独立头发材质/UV分区，不能把滤镜套到整个模型。', 'C')
set(groups['C-嘴型'], '不做', '保留现有mood表情；商品嘴型应转为表情状态，并定义与胡子/面具的优先级，不叠加3D嘴。', 'C')
set(['face-mark'], '不做', '保留原2D贴花；需要脸部UV或投影贴花，不能用侧视会穿帮的悬空平面。', 'C')
set(groups['C-其他'].filter((id) => id.startsWith('bg-')), '不做', '本来就是CSS渐变背景；保留渐变或转场景底色，不需要3D模型。', 'C')

const order = Object.values(groups).flat()
const ids = [...new Set(order)]
if (ids.length !== 65) throw new Error(`矩阵数量 ${ids.length}，应为65`)
const missing = ids.filter((id) => !status[id])
if (missing.length) throw new Error(`缺少状态：${missing.join(',')}`)

const firstFive = new Set(groups['第一批'])
const bodyIds = new Set([...groups['C-上衣'], ...groups['B-下衣'], ...groups['B-鞋'], ...groups['C-手饰']])
function evidenceFor(id) {
  if (!allDesigns[id]) return null
  const directory = firstFive.has(id) ? 'batch1' : bodyIds.has(id) ? 'batch2' : id.startsWith('hat-') || id === 'headband-bunny' || id === 'headset-cat' || id === 'helm-knight' ? 'batch4' : 'batch3'
  const ext = directory === 'batch1' ? 'png' : 'webp'
  const dir = `design/xingya-old-${directory}/screenshots`
  const shots = {}
  for (const suffix of ['front', 'side', 'fit-front', 'fit-side']) {
    const repoPath = `${dir}/${id}-${suffix}.${ext}`
    const absolute = path.join(ROOT, repoPath)
    if (!fs.existsSync(absolute) || fs.statSync(absolute).size < 1000) throw new Error(`截图缺失或过小：${repoPath}`)
    shots[suffix] = repoPath
  }
  const manifestPath = path.join(ROOT, dir, 'manifest.json')
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    if (manifest.errors?.length) throw new Error(`${dir} manifest 有错误：${manifest.errors.join('; ')}`)
    const records = manifest.shots.filter((shot) => shot.id === id)
    for (const suffix of ['front', 'side', 'fit-front', 'fit-side']) {
      const angle = suffix.endsWith('side') ? 'side' : 'front'
      const fit = suffix.startsWith('fit')
      const matched = records.some((shot) => shot.angle === angle && Boolean(shot.shot) === fit)
      if (!matched) throw new Error(`${id} 缺少 manifest 记录 ${suffix}`)
    }
  }
  return { directory: dir, extension: ext, ...shots }
}

function gitHash(file) {
  try {
    return execFileSync('git', ['log', '-1', '--format=%h', '--', file], { cwd: ROOT, encoding: 'utf8' }).trim() || null
  } catch { return null }
}
function parameterFile(id) {
  if (!allDesigns[id]) return null
  const batch = firstFive.has(id) ? 'batch1' : bodyIds.has(id) ? 'batch2' : id.startsWith('hat-') || id === 'headband-bunny' || id === 'headset-cat' || id === 'helm-knight' ? 'batch4' : 'batch3'
  return `design/xingya-old-${batch}/fit-parameters.json`
}

const records = ids.map((id) => {
  const evidence = evidenceFor(id)
  const designFile = firstFive.has(id) ? 'src/v3/legacy-design.js'
    : bodyIds.has(id) ? 'src/v3/legacy-body-design.js'
      : id.startsWith('hat-') || id === 'headband-bunny' || id === 'headset-cat' || id === 'helm-knight' ? 'src/v3/legacy-hat-design.js'
        : 'src/v3/legacy-face-design.js'
  return {
    id,
    name: commerce[id]?.name || names[id] || id,
    group: Object.entries(groups).find(([, list]) => list.includes(id))[0],
    price: commerce[id]?.price ?? null,
    condition: commerce[id]?.condition || '',
    commerceSlot: commerce[id]?.slot || null,
    ...status[id],
    shape: shapes[id] || null,
    hasGeometry: Boolean(allDesigns[id]),
    renderPolicy: designs.approved.includes(id) ? 'approved-exact' : allDesigns[id] ? 'design-preview-only' : 'retain-existing-2d-css',
    codeCommit: allDesigns[id] ? gitHash(designFile) : null,
    screenshotCommit: evidence ? gitHash(evidence.directory) : null,
    root: allDesigns[id]?.position || null,
    rotation: allDesigns[id]?.rotation || null,
    scale: allDesigns[id]?.scale || null,
    parameterFile: parameterFile(id),
    parameters: allDesigns[id] || null,
    thumbnail: allDesigns[id] ? `src/static/xingya-thumbs/${id}.webp` : null,
    screenshots: evidence
  }
})
// 仅用于确定 designFile；避免再维护一份 ID 清单。
const LEGACY_DESIGNS_FOR_PATH = Object.fromEntries(Object.keys(allDesigns).filter((id) => firstFive.has(id)).map((id) => [id, true]))

const summary = records.reduce((acc, row) => { acc[row.state] = (acc[row.state] || 0) + 1; return acc }, {})
const geometryCount = records.filter((row) => row.hasGeometry).length
const output = {
  scope: '65 unique legacy IDs; 60 coins + 5 achievements',
  coordinate: 'feet y=0; pupil y=3.10; hood top≈4.09; face +z; back -z; static no skeleton',
  summary: { ...summary, hasGeometry: geometryCount, approvedExact: designs.approved.length },
  commits: {
    baseline: '31d6921', firstBatch: '0bb5a51', bodyFaceAndPreview: 'e2f6cef', hatCandidates: 'a1fa0d3',
    finalCodeAndThumbnails: '267e6d7', bodyScreenshots: '482c8c6', faceScreenshots: '7f8f279', hatScreenshots: '1e5b845',
    note: 'codeCommit/screenshotCommit 由各路径最后一次本地提交生成；矩阵与集成文档的最终提交见 git log。'
  },
  records
}
fs.writeFileSync(path.join(__dirname, 'completion-matrix.json'), JSON.stringify(output, null, 2) + '\n')

const lines = [
  '# 65 件旧件完成矩阵', '',
  `汇总：**已做 ${summary['已做'] || 0} / 可复用 ${summary['可复用'] || 0} / 待定 ${summary['待定'] || 0} / 不做 ${summary['不做'] || 0}**。`, '',
  `其中 **${geometryCount} 件有独立程序化几何与参数**；只有 **${designs.approved.length} 件**进入正式精确渲染白名单。其余候选只在独立预览中构建，不代表已回架。`, '',
  '状态是美术与接入判断，不是“文件是否存在”。“已做”仅指当前静态站姿和浏览器验收；**所有 3D 件真机均未验证**。提交哈希分别取该设计文件和截图目录的最后一次本地提交。', '',
  '| ID | 名称 | 价格/条件 | 状态 | 造型/保留方案 | anchor/slot；position / rotation / scale | 参数/货架图 | 提交（代码/截图） | 前视 | 侧视 | 特写 | 说明 |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |'
]
const link = (repoPath, label) => repoPath ? `[${label}](../../${repoPath})` : '—'
for (const row of records) {
  const shots = row.screenshots
  const code = row.codeCommit || '—'
  const shot = row.screenshotCommit || '—'
  const shape = row.shape || row.reason
  const parameters = row.parameterFile ? `${link(row.parameterFile, '子件参数')} / ${link(row.thumbnail, '货架图')}` : '—'
  const transform = row.parameters
    ? `${row.parameters.anchor}/${row.parameters.slot}；[${row.root.join(',')}] / [${row.rotation.join(',')}] / [${row.scale.join(',')}]`
    : '—'
  lines.push(`| \`${row.id}\` | ${row.name} | ${row.price ?? '—'}${row.condition ? ` / ${row.condition}` : ''} | **${row.state}** | ${shape} | ${transform} | ${parameters} | ${code} / ${shot} | ${link(shots?.front, '前视')} | ${link(shots?.side, '侧视')} | ${shots ? `${link(shots['fit-front'], '前')} / ${link(shots['fit-side'], '侧')}` : '—'} | ${row.reason} |`)
}
lines.push('', '## 参数与缩略图', '')
lines.push('- 完整锚点、position、rotation、scale 和子件尺寸见每行 `parameterFile` 及 `completion-matrix.json` 的 `parameters`；参数快照由设计表导出，生产唯一来源仍是 `src/v3/legacy-*-design.js`。')
lines.push('- 38 件缩略图位于 `src/static/xingya-thumbs/<id>.webp`，176×176；按商品包围盒自动取景。`LEGACY_DESIGN_IDS` 只给这 38 件赋 `thumbImage`。')
lines.push('- 第一批截图为 PNG，其余批次入库为 WebP；均为 430×932。每行的前/侧/特写链接已逐件校验存在，对应 manifest 的 `errors=[]`。')
lines.push('', '## 截图目录', '')
lines.push('- 第一批 5 件：`design/xingya-old-batch1/screenshots/`。')
lines.push('- 身体/上衣/下衣/鞋/手套：`design/xingya-old-batch2/screenshots/`。')
lines.push('- 眼镜/耳饰/胡子/面具：`design/xingya-old-batch3/screenshots/`。')
lines.push('- A 档帽子：`design/xingya-old-batch4/screenshots/`。')
lines.push('', '## 重复/近似款处理', '', '贝雷帽、耳机、眼镜、面具、裤裙、鞋靴、手套、耳饰和胡子按构件族复用几何，但每件保留表中所列轮廓、颜色、纹饰或挂件差异。发型/发色/嘴型/背景不制造伪 3D 重复件；详见 `款式归并与边界.md`。')
lines.push('', '## 真机与发布', '', '所有 3D 件均为静态站立近似；**真机未验证**，微信小程序/Android、行走与表情联动、购买/成就流程均未验收。未打 APK、未 push、未改 main/beta。')
fs.writeFileSync(path.join(__dirname, '65件完成矩阵.md'), lines.join('\n') + '\n')
console.log(JSON.stringify({ ...summary, hasGeometry: geometryCount, approvedExact: designs.approved.length }), 'records', records.length)
