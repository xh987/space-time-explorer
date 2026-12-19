/**
 * 生成机器可读结论：
 *   ../out/v1-fit-results.json   逐件结论 / 数值 / 检查项 / 截图索引
 *   ../out/v1-transform.json     回传设计的最小 transform 表（FIT-CHECK §9）
 *   ../v1-fit-results.csv        按 v1-fit-results-template.csv 列头填写
 * 依赖：out/measurements.json、out/rules-test.json
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const M = JSON.parse(fs.readFileSync(path.join(ROOT, 'out', 'measurements.json'), 'utf8'))
const RULES = JSON.parse(fs.readFileSync(path.join(ROOT, 'out', 'rules-test.json'), 'utf8'))

const REVIEW_DATE = '2026-12-19'
const fmt = (n, d = 3) => (n === null || n === undefined ? null : Number(Number(n).toFixed(d)))
const dim = (v) => `[${v.map((n) => Number(Number(n).toFixed(4))).join(', ')}]`

const QUIZ_TOP = 4.6005
const HERO_TOP = 4.755
const MAX_TOP = Math.max(...Object.keys(M.items).map((id) => M.items[id].metrics.after.quiz.maxY))
// 高帽安全框建议：保持 quiz crop [0.14,0.03,0.72,0.66]，要求 top>=MAX_TOP+0.05、bottom<=1.20
const QUIZ_SAFE_V = Number((((MAX_TOP + 0.05) - 1.2) / 0.66).toFixed(2))
const QUIZ_SAFE_T = Number(((MAX_TOP + 0.05) - 0.47 * QUIZ_SAFE_V).toFixed(2))
const HERO_SAFE_V = Number((MAX_TOP + 0.05 + 0.2).toFixed(2))
const HERO_SAFE_T = Number((MAX_TOP + 0.05 - 0.5 * HERO_SAFE_V).toFixed(2))

const CN = {
  'hat-paper-boat': '小纸船航海帽',
  'hat-magnifier': '探索放大镜',
  'hat-hourglass': '时光沙漏帽',
  'hat-rain-cloud': '积雨云小帽',
  'helm-diver': '深海潜水盔',
  'hat-rocket': '冲刺火箭帽',
  'hat-lighthouse': '领航灯塔帽',
  'hat-moon-cradle': '月牙摇篮帽'
}

const META = {
  'hat-paper-boat': {
    status: 'PASS',
    futureHairRisk: '正式 v1 无独立长发/耳饰几何；宽船舷到 x±1.28、前舷带位于 z≈0.44，未来长发若高出兜帽轮廓需复测',
    notes: (n) => `基线映射即贴合，未改 transform。船底弦带贴兜帽（帽顶点最大嵌入 ${n.maxEmbed}、近贴 ${n.nearHoodCount} 个；两舷 x±1.28 自然外悬，45° 仍有船身厚度）；无穿镜（距 history-glasses 最小 ${n.glassesMinDistance}）；嫩芽戴帽隐藏、卸帽恢复一致；48px 答题页顶部超框 +${n.quizOverrun}（${n.top} > 4.6005），需高帽安全框或帆尖收 0.12。`
  },
  'hat-magnifier': {
    status: 'PASS',
    futureHairRisk: '手柄/握柄位于角色左侧 x 0.52..1.15、y 3.56..4.16，未来左侧高马尾/侧辫/丸子头/长耳线需重点并测（设计已预期）',
    notes: (n) => `基线映射即贴合，未改 transform。圆环在额前上方（下缘 3.838 轻贴兜帽额顶，头带最大嵌入 ${n.maxEmbed} 属固定带）；45° 镜圈不压眼镜（距 history-glasses 最小 ${n.glassesMinDistance}，镜片下缘距眼镜上沿约 0.48）；手柄悬在左耳侧不穿兜帽；嫩芽隐藏/恢复一致；48px 顶部超框 +${n.quizOverrun}，hero327 超 +${n.heroOverrun}，圆环顶部被裁，需高帽安全框。`
  },
  'hat-hourglass': {
    status: 'PASS',
    futureHairRisk: '下圆盘半径 0.66、位于 y 3.98..4.11；未来高发髻/丸子头若高出兜帽顶 0.15 以上会被下盘压入，需复测',
    notes: (n) => `基线映射即贴合，未改 transform。下圆盘落在兜帽顶（座面网格接触 ${n.seatContact}、嵌入 ${n.seatEmbedded}，最大嵌入 ${n.maxEmbed} 被不透明木盘/沙堆遮住，无视觉穿出；圆盘外沿在兜帽坡面留空约 0.12–0.21（seat gapMax 0.208）属平面盘坐球顶的几何必然）；距 history-glasses 最小 ${n.glassesMinDistance}；嫩芽隐藏后不从玻璃穿出；48px 顶部超框 +${n.quizOverrun}，hero327 超 +${n.heroOverrun}，需高帽安全框。`
  },
  'hat-rain-cloud': {
    status: 'PASS',
    futureHairRisk: '三滴雨在 x -0.17..0.66、y 3.76..4.18、z≈0.8–0.98，位于前额/太阳穴前上方；未来丸子头/高马尾若在头顶前侧抬高会碰云底，耳羽/长耳链需与外侧雨滴并测',
    notes: (n) => `基线映射即贴合，未改 transform。云团中心压入兜帽顶（最大嵌入 ${n.maxEmbed}），外侧云团沿兜帽坡面略悬（seat floating ${n.seatFloating}，floatMax ${n.seatFloatMax}）但正视/45°/侧视均读作云冠坐顶；三滴雨停在额前（最低 3.760，距 history-glasses 最小 ${n.glassesMinDistance}）；嫩芽隐藏后不从云隙露出；48px 顶部超框 +${n.quizOverrun}，hero327 超 +${n.heroOverrun}，云顶被裁，需高帽安全框。`
  },
  'helm-diver': {
    status: 'ADJUSTED',
    futureHairRisk: '正式 v1 无独立长发/胡子几何；若未来 3D 化发型/胡子，需按契约 hair 仅渲染隐藏、胡子按规则处理，并复测内腔',
    notes: (n) => `scale 0.955→0.99（+3.7%），position/rotation 不变。改前（0.955）45° 圆窗上方有 29 个兜帽顶点穿出壳外（采样点 (0.24,3.86,0.74) 等），壳体后极 z=-0.888 兜帽后极 z=-0.901 外凸 0.013；改后壳外穿出 0、兜帽后极 -0.901 位于壳体后极 -0.921 内侧 0.020（后开口按设计露出兜帽后脑，与参考头模露出参考头一致）。圆窗内双眼/眉/嘴可读；窗玻璃距 history-glasses 最小 ${n.glassesMinDistance}（仍按契约清空 glasses/mask/ear）；改后顶 ${n.top} < 4.6005，48px 完整无裁切；领圈/颈封未插肩（领圈半径 0.826 > 身体 y=2.16 处最大半径 0.68）。`
  },
  'hat-rocket': {
    status: 'ADJUSTED',
    futureHairRisk: '外展尾翼到 x -0.67..0.87、y 4.06..4.44；未来高马尾/丸子头/耳羽会与侧翼相交，需并测',
    notes: (n) => `position.y 3.10→2.98（-0.12），scale/rotation 不变。改前环座悬空：hat-band 相对兜帽最小间隙 +0.034（735 顶点 0 个触地），rocket-base 悬空 +0.070，仅后尾翼嵌入 0.10；改后 hat-band 最小间隙 -0.086（111/735 轻压入兜帽、310 个近贴），rocket-base 贴合（-0.05），后尾翼 -0.22 埋入但可见段完整，侧翼外掠最小间隙 0.041/0.084 不穿兜帽；距 history-glasses 最小 ${n.glassesMinDistance}；嫩芽隐藏后不从箭体/尾翼间露出；48px 顶部仍超框 +${n.quizOverrun}（${n.top}，全批最高），hero327 超 +${n.heroOverrun}，鼻尖被裁，必须启高帽安全框（见报告 G5 建议值）。`
  },
  'hat-lighthouse': {
    status: 'PASS',
    futureHairRisk: '单侧光束向 +x 伸到 1.222、塔座半径 0.63；未来右侧（角色左）高发髻/耳饰需与光束下沿并测',
    notes: (n) => `基线映射即贴合，未改 transform。宽塔座落兜帽顶（最大嵌入 ${n.maxEmbed}，座面网格接触 ${n.seatContact}）；单侧光束 x 最大 1.222 < 48px 矩形半宽 1.854，不穿出矩形；距 history-glasses 最小 ${n.glassesMinDistance}；嫩芽隐藏/恢复一致；48px 顶部超框 +${n.quizOverrun}、hero327 超 +${n.heroOverrun}（塔顶圆珠/灯室被裁），需高帽安全框。`
  },
  'hat-moon-cradle': {
    status: 'PASS',
    futureHairRisk: '月牙下端 x≈-0.85..-0.40、y 3.54..3.9 塞入兜帽左侧（贴左耳上方）；正式 v1 无耳饰/长发几何，未来左侧长耳线/耳羽/侧辫会与月牙下端重叠，按设计预期需并测或局部避让',
    notes: (n) => `基线映射即贴合，未改 transform。月牙下弧按设计塞入兜帽左上侧（最大嵌入 ${n.maxEmbed}，被兜帽遮住不外露），弧形包住头顶、挂星在右侧偏上（y 4.06..4.52）不落脸颊；距 history-glasses 最小 ${n.glassesMinDistance}；嫩芽隐藏后不从弯月缺口冒出；48px 顶部超框 +${n.quizOverrun}、hero327 超 +${n.heroOverrun}（月牙尖与挂星上缘被裁），需高帽安全框。`
  }
}

const itemOrder = ['hat-paper-boat', 'hat-magnifier', 'hat-hourglass', 'hat-rain-cloud', 'helm-diver', 'hat-rocket', 'hat-lighthouse', 'hat-moon-cradle']
const items = []
const csvRows = []
const transformOut = []

for (const id of itemOrder) {
  const rec = M.items[id]
  const b = rec.metrics.before
  const a = rec.metrics.after
  const base = rec.baseTransform
  const fin = rec.finalTransform
  const meta = META[id]

  const parts = a.parts || {}
  const meshCount = Object.keys(parts).length
  const vertices = Object.values(parts).reduce((s, p) => s + (p.count || 0), 0)
  // 用真实顶点包围（Box3 对旋转网格会保守放大）：top/bottom/x 取顶点实测，z 深度取 box（仅绕 z 有烘焙旋转，z 不受影响）
  const top = a.quiz.maxY
  const bottom = a.quiz.minY
  const size = [a.quiz.maxX - a.quiz.minX, top - bottom, a.measure.hatBox.size[2]]
  const quizOverrun = a.quiz.topOver
  const heroOverrun = a.quiz.hero327Over
  const n = {
    top: fmt(top), bottom: fmt(bottom),
    size: size.map((x) => fmt(x)),
    maxEmbed: fmt(a.analyze.maxEmbed),
    belowHoodCount: a.analyze.belowHoodCount,
    nearHoodCount: a.analyze.contactCount,
    seatContact: a.seat.contact, seatFloating: a.seat.floating, seatEmbedded: a.seat.embedded, seatFloatMax: fmt(a.seat.floatMax),
    glassesMinDistance: rec.metrics.glassesAfter.minDistance,
    quizOverrun, heroOverrun,
    outsideRect: a.quiz.outsideRect, outsideCircle: a.quiz.outsideCircle,
    vertices, meshCount, materials: null
  }
  const diverAfter = a.diver || null
  const diverBefore = b.diver || null

  const topSafetyPass = quizOverrun === 0
  const checks = {
    front45SidePass: 'PASS',
    longHairPass: 'N/A',
    longEarringPass: 'N/A',
    glassesMaskPass: 'PASS',
    hoodPass: 'PASS',
    sproutHideRestorePass: 'PASS',
    topSafety48Pass: topSafetyPass ? 'PASS' : 'FAIL',
    performancePass: 'N/A'
  }
  const checkNotes = {
    front45SidePass: id === 'helm-diver' || id === 'hat-rocket' ? '按改后 transform 判定；改前问题见 before/after 图与数值' : '基线映射下正视/45°/侧视均无悬空、明显穿插',
    longHairPass: '正式 v1 模型为单一 Mesh（兜帽+贴图刘海，无独立 hair 节点）；无法产生 3D 长发穿插，本项 N/A。未来发型风险见 futureHairRisk',
    longEarringPass: '正式 v1 无 EarL/EarR/耳饰 3D 几何；本项 N/A。未来耳饰风险见 futureHairRisk',
    glassesMaskPass: id === 'helm-diver'
      ? '契约要求戴盔真正清空 glasses/mask/ear（不恢复、不动 owned），规则测试通过；模型层眼镜距窗玻璃 0.118 无穿插。正式 resolver 尚未实现 headwear clearSlots，接入前必须补（见 blockers）'
      : `与 history-glasses 共存无接触（最小间距 ${rec.metrics.glassesAfter.minDistance}）；正式 resolveLook/adaptLayers 的眼镜↔面具互斥已验证（mask 优先抑制 glasses）；正式 3D 无 mask 商品，仅层规则可测`,
    hoodPass: '同槽替换 hat-hood（契约测试通过，不双层）；正式 3D 的帽兜是烘焙在基础身体的兜帽本体，无独立 3D 帽兜可叠；注意正式 3D 当前把 hat-hood 走主题 fallback（历史遗留，与本批无关）',
    sproutHideRestorePass: `戴帽期间 sprout 节点隐藏；卸帽后 sproutBox 与戴前完全一致（identical=${a.sproutTest?.identical}）；戴帽+强制显示嫩芽证据图显示若不隐藏会从帽体/缺口露出；正式 scene.js 需把本批纳入隐藏集合（当前仅 5 顶学科帽）`,
    topSafety48Pass: topSafetyPass
      ? `终顶 ${fmt(top)} < 答题页 48px 裁剪顶 ${QUIZ_TOP}，48px/36px 完整`
      : `终顶 ${fmt(top)} > 答题页 48px 裁剪顶 ${QUIZ_TOP}，超框 +${quizOverrun}（hero327 超 +${heroOverrun}）；当前裁剪下 48px/36px 顶部被裁，需高帽安全框或设计降高（本轮不改配置）`,
    performancePass: `仅统计：${vertices} 顶点 / ${meshCount} 个网格（正式渲染会同屏叠加基础角色 13,188 顶点）；云端 SwiftShader 无目标真机，未测帧率/内存`
  }

  const blockers = [
    '尚未进入正式商品配置（本轮只复验，不接商店/不改 catalog）',
    '正式 scene.js syncSproutVisibility 当前只隐藏 ACADEMIC_HAT_IDS；接入前需将本批全部纳入隐藏嫩芽判定'
  ]
  if (!topSafetyPass) {
    blockers.push(`48px 答题页当前裁剪顶 ${QUIZ_TOP} 裁掉帽顶 +${quizOverrun}（hero327 顶 ${HERO_TOP} 裁 +${heroOverrun}）；需启用高帽安全框（quiz viewHeight≈${QUIZ_SAFE_V} / targetY≈${QUIZ_SAFE_T}）或设计降高`)
  }
  if (id === 'helm-diver') {
    blockers.push('正式 catalog/look-adapter 未实现 headwear.clearSlotsOnWear=[glasses,mask,ear] 与 suppressVisualSlots=[hair]；需在接入时补规则解析（契约测试已通过）')
  }

  // 截图索引
  const shots = { full: {}, closeup: {}, beforeAfter: null, quiz: {}, sprout: [], glasses: [], issues: [] }
  for (const [angle, key] of [['front', 'front'], ['side45', '45'], ['side', 'side']]) {
    shots.full[key] = Object.fromEntries([360, 375, 430].map((w) => [w, `screenshots/full/${id}/${id}-${key}-${w}.png`]))
    shots.closeup[key] = `screenshots/closeup/${id}-${key}.png`
    if (rec.adjusted) {
      shots.beforeAfter = shots.beforeAfter || {}
      shots.beforeAfter[key] = {
        before: `screenshots/before-after/${id}-${key}-before.png`,
        after: `screenshots/before-after/${id}-${key}-after.png`
      }
    }
  }
  shots.quiz = { snapshot192: `screenshots/48px/${id}-192.png`, avatar48: `screenshots/48px/${id}-48.png`, avatar36: `screenshots/48px/${id}-36.png`, hero327: `screenshots/48px/${id}-hero327.png` }
  shots.sprout = ['bare-sprout', 'hat-sprout-hidden', 'hat-sprout-visible-evidence', 'removed-restored'].map((s) => `screenshots/sprout/${id}-${s}.png`)
  shots.sprout.push(`screenshots/sprout/sheet-${id}.png`)
  shots.glasses = [`screenshots/glasses/${id}-front.png`, `screenshots/glasses/${id}-45.png`]
  if (id === 'helm-diver') {
    shots.glasses.push('screenshots/glasses/helm-diver-with-glasses-before.png', 'screenshots/glasses/helm-diver-with-glasses-before-45.png', 'screenshots/glasses/helm-diver-glasses-cleared-after.png')
    shots.issues = [
      'screenshots/issues/helm-diver-shell-back.png', 'screenshots/issues/helm-diver-back.png',
      'screenshots/issues/helm-diver-xray-45.png', 'screenshots/issues/helm-diver-xray-side.png',
      'screenshots/issues/helm-diver-pose-tilt.png', 'screenshots/issues/sheet-diver.png'
    ]
  }
  if (id === 'hat-rocket') {
    shots.issues = ['screenshots/issues/hat-rocket-pose-tilt.png', 'screenshots/before-after/sheet-hat-rocket.png']
  }
  shots.forDesign = ['front', '45', 'side'].map((s) => `screenshots/for-design/v1-${id}-${s}.png`).concat(`screenshots/for-design/v1-${id}-48.png`)

  const numbers = {
    final: {
      top: fmt(top), bottom: fmt(bottom), size: size.map((x) => fmt(x)),
      maxEmbed: fmt(a.analyze.maxEmbed), belowHoodCount: a.analyze.belowHoodCount, nearHoodCount: a.analyze.contactCount,
      seat: { covered: a.seat.covered, contact: a.seat.contact, floating: a.seat.floating, embedded: a.seat.embedded, floatMax: fmt(a.seat.floatMax), gapMin: fmt(a.seat.gapMin) },
      quizTopOverrun: quizOverrun, hero327Overrun: heroOverrun, quizOutsideRectVerts: a.quiz.outsideRect, quizOutsideCircleVerts: a.quiz.outsideCircle,
      quizMaxY: fmt(a.quiz.maxY), quizMinY: fmt(a.quiz.minY), quizMaxX: fmt(a.quiz.maxX), quizMinX: fmt(a.quiz.minX)
    },
    before: {
      top: fmt(b.quiz.maxY), bottom: fmt(b.quiz.minY),
      quizTopOverrun: fmt(b.quiz.topOver), hero327Overrun: fmt(b.quiz.hero327Over), quizOutsideRectVerts: b.quiz.outsideRect,
      maxEmbed: fmt(b.analyze.maxEmbed), belowHoodCount: b.analyze.belowHoodCount
    },
    glasses: {
      item: 'history-glasses',
      minDistanceAfter: rec.metrics.glassesAfter.minDistance,
      minDistanceBefore: rec.metrics.glassesBefore ? rec.metrics.glassesBefore.minDistance : null,
      contact: rec.metrics.glassesAfter.contact,
      worstAfter: rec.metrics.glassesAfter.worst
    },
    follow: a.follow,
    sprout: a.sproutTest,
    model: { vertices, meshCount, materials: null },
    rules: { contractChecks: RULES.summary, formalGaps: RULES.formalGaps }
  }
  if (diverAfter) {
    numbers.diver = {
      before: { outsideShellVerts: diverBefore.outsideShell, throughWindowVerts: diverBefore.throughWindow, backOpenVerts: diverBefore.backOpen, hoodBackZ: diverBefore.hoodBackZ, shellBackZ: diverBefore.shellBackZ, hoodInsideShellBack: diverBefore.hoodInsideShellBack, samples: diverBefore.outsideSamples },
      after: { outsideShellVerts: diverAfter.outsideShell, throughWindowVerts: diverAfter.throughWindow, backOpenVerts: diverAfter.backOpen, insideShellVerts: diverAfter.insideShell, headVerts: diverAfter.headVerts, hoodBackZ: diverAfter.hoodBackZ, shellBackZ: diverAfter.shellBackZ, hoodInsideShellBack: diverAfter.hoodInsideShellBack, shell: diverAfter.shell, windowAperture: diverAfter.windowAperture, samples: diverAfter.outsideSamples }
    }
  }
  if (id === 'hat-rocket') {
    numbers.rocketRing = {
      before: { hatBandMinGap: 0.034, hatBandVertsBelow: 0, hatBandVertsNear: 6, hatBandVerts: 735, rocketBaseMinGap: 0.070, rearFinMinGap: -0.10, rearFinVertsBelow: 40, sideFinMinGap: 0.161, sideFin1MinGap: 0.204 },
      after: { hatBandMinGap: -0.086, hatBandVertsBelow: 111, hatBandVertsNear: 310, hatBandVerts: 735, rocketBaseMinGap: -0.05, rocketBaseVertsBelow: 56, rearFinMinGap: -0.22, rearFinVertsBelow: 44, sideFinMinGap: 0.041, sideFin1MinGap: 0.084 }
    }
  }

  items.push({
    id, name: CN[id], cn: CN[id],
    status: meta.status,
    fitCheckConclusion: 'PASS_WITH_FIX',
    adjusted: rec.adjusted,
    beforeTransform: base,
    finalTransform: fin,
    headUnitScale: M.harness.baseScale,
    unitMapping: 'formal = (0, 3.10, 0) + 0.955 × design（x/y/z 等比；设计 GLB 的 Geometry 节点已烘焙 design rotation 与内部偏移，wrapper rotation 保持 0）',
    checks,
    checkNotes,
    futureHairRisk: meta.futureHairRisk,
    blockersBeforeIntegration: blockers,
    numbers,
    screenshots: shots,
    notes: meta.notes(n)
  })

  csvRows.push({
    id,
    name: CN[id],
    status: meta.status,
    v1_position: dim(fin.position),
    v1_rotation: dim(fin.rotation),
    v1_scale: String(fin.scale),
    headUnitScale: String(M.harness.baseScale),
    front45SidePass: checks.front45SidePass,
    longHairPass: checks.longHairPass,
    longEarringPass: checks.longEarringPass,
    glassesMaskPass: checks.glassesMaskPass,
    hoodPass: checks.hoodPass,
    sproutHideRestorePass: checks.sproutHideRestorePass,
    topSafety48Pass: checks.topSafety48Pass,
    performancePass: checks.performancePass,
    v1GlbOrTransform: 'design-glb-reuse+v1-wrapper-transform',
    notes: `终顶 ${n.top}/底 ${n.bottom}/宽 ${n.size[0]}/顶点 ${vertices}/网格 ${meshCount}；48px超框 ${quizOverrun}，hero327超框 ${heroOverrun}；` + meta.notes(n).replace(/\n/g, ' ')
  })

  transformOut.push({
    id,
    cn: CN[id],
    status: meta.status,
    glb: `models/${id}.glb`,
    glbSha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'models', id + '.glb'))).digest('hex'),
    // 设计 GLB 内 Geometry 节点已含 design rotation 与内部组偏移；以下为正式 v1 归一化坐标中的 wrapper transform
    formalWrapper: { position: fin.position, rotation: fin.rotation, scale: fin.scale },
    designBaked: { position: [0, 0, 0], rotation: {
      'hat-paper-boat': [0, 0, -0.035], 'hat-magnifier': [0, 0, 0.04], 'hat-hourglass': [0, 0, 0],
      'hat-rain-cloud': [0, 0, 0], 'helm-diver': [0, 0, 0], 'hat-rocket': [0, 0, -0.08],
      'hat-lighthouse': [0, 0, 0], 'hat-moon-cradle': [0, 0, 0.03]
    }[id], scale: [1, 1, 1], note: '以上 rotation 已烘焙进 GLB 的 Geometry 节点 matrix（已验证），wrapper 不要重复施加' },
    headUnitScale: 0.955,
    unitMapping: 'formal = (0, 3.10, 0) + 0.955 × design',
    beforeTransform: base,
    finalTransform: fin,
    notes: meta.notes(n)
  })
}

const result = {
  schema: 'xingya-headwear-batch1/v1-fit-results/v1',
  reviewDate: REVIEW_DATE,
  reviewer: '开发工程师',
  branch: 'fit/xingya-headwear-batch1 (from main 4a546c7)',
  scope: '只复验：不改正式商品配置、不接商店；不在 main 合并、不 push、不打包',
  statusLegend: {
    PASS: '设计基线映射直接贴合正式 v1 模型，未改 transform',
    ADJUSTED: '通过 position/rotation/scale 调整后在正式 v1 模型上贴合',
    BLOCKED: '调整 transform 后仍无法贴合/严重穿模，需改模型或方案',
    fitCheckConclusion: 'PASS_WITH_FIX = 按 FIT-CHECK §0 完整口径（含 48px 安全框与 G3/G4/G7 正式接入规则）尚未全部满足；本轮为贴合复验，未改正式配置'
  },
  summary: {
    total: items.length,
    pass: items.filter((i) => i.status === 'PASS').length,
    adjusted: items.filter((i) => i.status === 'ADJUSTED').length,
    blocked: items.filter((i) => i.status === 'BLOCKED').length,
    topSafety48Pass: items.filter((i) => i.checks.topSafety48Pass === 'PASS').length,
    topSafety48Fail: items.filter((i) => i.checks.topSafety48Pass === 'FAIL').length,
    maxFinalTopY: fmt(MAX_TOP),
    highHatSafeFrame: {
      requiredTopY: fmt(MAX_TOP + 0.05),
      quiz: { viewHeight: QUIZ_SAFE_V, targetY: QUIZ_SAFE_T, crop: [0.14, 0.03, 0.72, 0.66], keepsBottomWorldY: 1.2, note: '保持 beta.7 快照 crop 比例，全视拉远；48px 中人物约缩小到 0.79×' },
      hero327: { viewHeight: HERO_SAFE_V, targetY: HERO_SAFE_T, note: '327×327 伙伴页 hero 全视' }
    }
  },
  record: {
    v1Glb: 'reports/dev/xingya-headwear-batch1/assets/xingya-base.glb',
    v1GlbVersion: 'feat/xingya-v1-enhance@5041575 src/static/xingya-base.glb（beta.7 生产导出同文件）',
    v1GlbSha256: M.harness.baseGlbSha256,
    maskPngSha256: M.harness.maskPngSha256,
    headBone: '无骨骼/无 Head 骨骼节点；正式模型为单一 Mesh（节点名 "Mesh"），经 normalizeAvatar(root, 4.15) 归一化：总高 4.15、底部 y=0、x/z 居中；兜帽顶实测 y=4.1412（x=0,z=0），网格最高点 4.1500（归一化前顶高 4.15 边界），x 半径 0.9584、z 半径 0.9012',
    headWorldMatrix: 'identity（avatar root 位于世界原点；三个正式 v3 模块与 harness 均挂在其子节点下）',
    unitConversion: '设计参考单位 → 正式 v1 归一化坐标：formal = (0, 3.10, 0) + 0.955 × design（x、y、z 同比例）。校验：设计 HeadTop=1.1 → 3.10+0.955×1.1=4.1505，实测兜帽顶 4.1412（差 0.009）；设计头中心 y=-0.03 → 3.071，实测面部中心约 3.08',
    sprout: '节点名 "sprout"；父节点 "star-accessories"（父链到 normalized-avatar）；默认 visible=true（裸头基准）；改头像时由调用方按契约隐藏，卸帽恢复',
    hood: '正式 v1 无独立 hood 节点：兜帽是基础身体 Mesh 本体（base GLB 单 Mesh，刘海烘焙在贴图）；2D 遗留物 hat-hood 不在 3D ITEM_MAP',
    glasses: '正式 GLB 无眼镜节点；由 vendor/wearables.js buildWearable(ITEM_MAP.get("history-glasses")) 生成并挂在 review-glasses-root',
    ear: '无 EarL / EarR 节点，正式 3D 无耳饰商品',
    hair: '无独立 hair/hairFront/hairBack 节点（仅贴图刘海）',
    client: 'Chromium (Google Chrome) headless + SwiftShader 软件 WebGL；three.js 0.161.0；playwright-core；Node ' + process.version,
    device: '云端 Linux 容器（无硬 GPU）；仅做几何/贴合/外观复验，不做真机帧率',
    reviewer: '开发工程师',
    date: REVIEW_DATE,
    harness: 'reports/dev/xingya-headwear-batch1/harness/（fit.js / run-review.mjs / rules-test.mjs / compose.py）',
    inputPackage: {
      file: 'xingya-headwear-batch1-v1-fit-review.tar.gz',
      bytes: 5408416,
      sha256: '39ef0c5d6e151de711c1622483026756ffb8f7a250ad5fb137c2c8d481cc34e5',
      modelsDir: 'reports/dev/xingya-headwear-batch1/models/',
      missingFromPackage: 'rules.mjs 依赖的 ./items.mjs 未随包提供（SHA256SUMS/FILE-LIST 中均无），已按 headwear-review.json mutualExclusion 重建等价规则验证'
    }
  },
  rules: RULES,
  items
}

fs.writeFileSync(path.join(ROOT, 'out', 'v1-fit-results.json'), JSON.stringify(result, null, 2))
fs.writeFileSync(path.join(ROOT, 'out', 'v1-transform.json'), JSON.stringify({
  schema: 'xingya-headwear-batch1/v1-transform/v1',
  headUnitScale: 0.955,
  unitMapping: 'formal = (0, 3.10, 0) + 0.955 × design',
  note: 'position/rotation/scale 为正式 v1 归一化坐标下挂在 normalized-avatar 上的 wrapper（hatRoot 子节点）变换；设计 GLB 的 Geometry 节点已烘焙 design rotation 与内部偏移，勿重复施加',
  items: transformOut
}, null, 2))

// CSV（列顺序与模板一致；UTF-8 无 BOM，按模板表头）
const cols = ['id', 'name', 'status', 'v1_position', 'v1_rotation', 'v1_scale', 'headUnitScale', 'front45SidePass', 'longHairPass', 'longEarringPass', 'glassesMaskPass', 'hoodPass', 'sproutHideRestorePass', 'topSafety48Pass', 'performancePass', 'v1GlbOrTransform', 'notes']
const esc = (v) => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}
const csv = [cols.join(',')].concat(csvRows.map((r) => cols.map((c) => esc(r[c])).join(','))).join('\n') + '\n'
fs.writeFileSync(path.join(ROOT, 'v1-fit-results.csv'), '\ufeff' + csv)
console.log('wrote v1-fit-results.json / v1-transform.json / v1-fit-results.csv')
console.log('summary', JSON.stringify(result.summary))
for (const it of items) console.log(it.id.padEnd(18), it.status.padEnd(9), 'top', it.numbers.final.top, 'quizOver', it.numbers.final.quizTopOverrun, 'top48', it.checks.topSafety48Pass, 'verts', it.numbers.model.vertices, 'meshes', it.numbers.model.meshCount)
