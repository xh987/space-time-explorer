export const BATCH = 'xingya-collectible-wearables-b3'
export const COORDINATE_SPACE = 'v1-normalized-avatar-root'

export const ITEMS = [
  {
    id: 'cw3-hat-feather', name: '灰羽侧戴头饰', slot: 'headwear', anchor: 'hat-side-right', sourceId: 'bio-003', sourceName: '鸟羽',
    conversion: '合并细密羽枝为三片圆滑羽片，保留灰白羽面、浅金羽轴和微弯轮廓；羽尖加圆头，底部接弧形帽梳与软垫，控制在头顶安全区内。',
    recognition: '灰白长羽、浅金中轴、分层羽枝', priceSuggestion: 180, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: true,
    sourceParts: 'reference-only-rebuilt-feather-vane-and-rachis',
    defaultTransform: { position: [0.55, 3.43, 0.35], rotation: [0.03, -0.16, -0.30], scale: [0.92, 0.92, 0.92] }
  },
  {
    id: 'cw3-clip-oracle', name: '甲骨刻符圆边发夹', slot: 'hairClip', anchor: 'hair-left', sourceId: 'his-003', sourceName: '甲骨片',
    conversion: '保留不规则骨片、暖色骨质和现有刻符贴图；外缘加骨质包边并磨圆，减薄背面，安装隐藏鸭嘴夹。不释读、不改写、不仿造新的卜辞。',
    recognition: '不规则骨片、深色刻符、米黄骨质', priceSuggestion: 190, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    sourceParts: [0],
    defaultTransform: { position: [-0.69, 3.47, 0.51], rotation: [0.04, 0.16, 0.12], scale: [0.82, 0.82, 0.82] }
  },
  {
    id: 'cw3-clip-salt', name: '死海晶簇圆尖发夹', slot: 'hairClip', anchor: 'hair-right', sourceId: 'geo-019', sourceName: '死海盐晶',
    conversion: '去除低石座，保留三枚浅蓝白晶柱的簇状关系；晶柱改为六边圆头实体，降低透明高光，背面加弧面金托和鸭嘴夹。不宣称天然宝石。',
    recognition: '三枚浅蓝白晶柱、几何折面、金色底托', priceSuggestion: 200, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    sourceParts: 'reference-only-three-rounded-crystal-prisms',
    defaultTransform: { position: [0.69, 3.45, 0.50], rotation: [0.04, -0.12, -0.10], scale: [0.90, 0.90, 0.90] }
  },
  {
    id: 'cw3-clip-eco', name: '绿叶环保徽章发夹', slot: 'hairClip', anchor: 'hair-left', sourceId: 'mor-009', sourceName: '环保徽章',
    conversion: '保留金色外圈、蓝底、绿色圆面和白绿叶片；简化为三片清楚叶脉，圆化徽章边缘并减薄，后别针改隐藏发夹。仅作环保主题纪念设计，不使用官方组织标识。',
    recognition: '金蓝圆章、绿底白叶、简洁叶脉', priceSuggestion: 170, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    sourceParts: [0, 1, 2, 3, 4],
    defaultTransform: { position: [-0.73, 3.47, 0.52], rotation: [0.03, 0.16, -0.08], scale: [0.80, 0.80, 0.80] }
  },
  {
    id: 'cw3-clip-letter', name: '红心感恩信发夹', slot: 'hairClip', anchor: 'hair-left-back', sourceId: 'mor-010', sourceName: '感恩信',
    conversion: '信封与露出的信纸固定为一体，不展开；保留米白信封、红心封蜡和原有无字纸面，圆角封边、减薄背面并加软质鸭嘴夹，不添加真实信件文字。',
    recognition: '米白信封、信纸边、红色心形封蜡', priceSuggestion: 170, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    sourceParts: [0, 1, 2, 3],
    defaultTransform: { position: [-0.67, 3.42, 0.50], rotation: [0.04, 0.13, 0.08], scale: [0.92, 0.92, 0.92] }
  },
  {
    id: 'cw3-clip-pinecone', name: '松果鳞片发夹', slot: 'hairClip', anchor: 'hair-right', sourceId: 'bio-004', sourceName: '松果',
    conversion: '保留卵形松果、层叠木质鳞片和短柄；合并过密鳞片、提高明暗对比，所有鳞缘与短柄磨圆，底部加贴合发面的夹座。',
    recognition: '棕色卵形松果、层叠六边形鳞片、短柄', priceSuggestion: 170, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    sourceParts: [0, 1, 2, 3],
    defaultTransform: { position: [0.72, 3.41, 0.49], rotation: [0.04, -0.15, -0.12], scale: [0.92, 0.92, 0.92] }
  },
  {
    id: 'cw3-clip-element', name: '碳氧元素方块发夹', slot: 'hairClip', anchor: 'hair-right-front', sourceId: 'che-001', sourceName: '元素方块',
    conversion: '保留圆角白色立方体及现有 C、O 元素面与数字贴图，不扩展周期表、不改原子数据；缩小字面边框，背面加隐藏发夹。',
    recognition: '白色圆角方块、深青 C 与蓝色 O、原子序数 6/8', priceSuggestion: 190, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    sourceParts: [0, 1, 2, 3],
    defaultTransform: { position: [0.73, 3.48, 0.53], rotation: [0.06, -0.18, 0.08], scale: [0.82, 0.82, 0.82] }
  },
  {
    id: 'cw3-ear-shell', name: '橙红扇贝耳坠', slot: 'ear', anchor: 'ear-pair', sourceId: 'bio-007', sourceName: '贝壳',
    conversion: '保留橙红扇壳、浅色铰合部和放射肋；壳缘全部圆化，背面补平，做左右一对并加金耳钩与防磨透明垫。',
    recognition: '橙红扇形壳、放射肋、奶白铰合部', priceSuggestion: 150, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    sourceParts: 'reference-only-rebuilt-rounded-scallop-pair',
    defaultTransform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }
  },
  {
    id: 'cw3-mask-scale', name: '珠光鱼鳞侧颊面饰', slot: 'mask', anchor: 'face-right-cheek', sourceId: 'bio-013', sourceName: '鱼鳞片',
    conversion: '相对初筛由 ear 调整为 mask：取单片不对称扇鳞置于右颊外侧，保留灰白珠光和同心生长纹；增加圆润包边与薄壳厚度，加透明固定丝和软垫，不遮眼、不遮嘴。',
    recognition: '灰白珠光扇鳞、同心弧线、浅色包边', priceSuggestion: 180, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    slotAdjustment: { from: 'ear', to: 'mask', reason: 'NEXT 24 件没有 proposedSlot=mask；为覆盖面饰且避免与扇贝耳饰同形，评估后将薄片鱼鳞改为侧颊面饰。' },
    sourceParts: 'reference-only-rebuilt-rounded-scale-shell',
    faceCategory: 'face-accessory', eyeCoverage: 'none', mouthCoverage: 'none', mutex: ['glasses'],
    defaultTransform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }
  },
  {
    id: 'cw3-back-seedbag', name: '自然种子小背袋', slot: 'back', anchor: 'back-torso', sourceId: 'bio-006', sourceName: '种子袋',
    conversion: '保留土黄布袋、深色束绳和绿色叶补丁；删除两颗落地散种，袋口种子改为固定浮雕，绳端圆钝，加贴背软垫、双肩带与顶部提手。布袋外观面朝 -Z（背视），商品图采用背视。不标注物种、种植功效或食用含义。',
    recognition: '土黄软袋、绿叶补丁、束口绳与固定种子浮雕', priceSuggestion: 230, acquisitionSuggestion: '金币购买', camera: 'full', hideSprout: false,
    sourceParts: [0, 1, 4, 5],
    omittedSourceParts: [2, 3],
    defaultTransform: { position: [0, 1.70, -0.86], rotation: [0, 0, 0], scale: [0.94, 0.94, 0.94] }
  },
  {
    id: 'cw3-tool-gavel', name: '圆边木法槌握具', slot: 'tool', anchor: 'handR-legacy-plusX', sourceId: 'mor-006', sourceName: '法槌模型',
    conversion: '删除蓝色底座与击发声块，只保留木色槌头、金箍和短柄；槌头、柄尾全部倒圆，加固定握套与腕带。仅作静态主题握具，不做敲击动作、声效或伤害表达。',
    recognition: '木色横向槌头、金色环箍、短握柄', priceSuggestion: 190, acquisitionSuggestion: '金币购买', camera: 'full', hideSprout: false,
    sourceParts: [3, 4, 5],
    omittedSourceParts: [0, 1, 2],
    defaultTransform: { position: [0.72, 1.50, 0.63], rotation: [0.10, -0.12, -0.12], scale: [1.06, 1.06, 1.06] }
  },
  {
    id: 'cw3-tool-potion', name: '星纹紫晶装饰瓶握具', slot: 'tool', anchor: 'handR-legacy-plusX', sourceId: 'che-020', sourceName: '炼金瓶',
    conversion: '删除三足支架与外置环架，保留圆肚玻璃瓶、固定瓶塞和紫色装饰内芯；瓶口封死，新增短握套、腕带与圆钝星纹。不添加药剂名称、配方、功效、饮用或倾倒玩法。',
    recognition: '圆肚浅蓝瓶、紫色内芯、金色星形装饰', priceSuggestion: 200, acquisitionSuggestion: '金币购买', camera: 'full', hideSprout: false,
    sourceParts: [1, 3],
    omittedSourceParts: [0, 2],
    defaultTransform: { position: [0.72, 1.47, 0.62], rotation: [0.06, -0.10, 0.10], scale: [1.02, 1.02, 1.02] }
  }
]

export const ITEM_MAP = new Map(ITEMS.map((item) => [item.id, item]))

export const CONSTRUCTION = {
  'cw3-hat-feather': {
    sourceParts: '不直接保留原细羽枝；以原轮廓为依据重建合并羽片、羽轴和圆头。',
    scaling: '羽化高度约 0.95–1.05 世界单位；根缩放 0.92，最高点低于 4.6005 安全线。',
    connectors: ['弧形深色帽垫', '隐藏鸭嘴夹'],
    materials: ['灰白哑光羽片 #DED9C8/#F0ECDF', '浅金羽轴 #B99B63', '深棕软垫 #5B4A43'],
    recognitionPoints: ['长卵羽轮廓', '中央羽轴', '左右分层羽枝']
  },
  'cw3-clip-oracle': {
    sourceParts: ['mesh 0 / 原骨片与刻符贴图，保留原 UV；嵌套父节点矩阵已随克隆保留'],
    scaling: '原片统一缩至宽约 0.56、高约 0.68、厚约 0.10；根缩放 0.82。',
    connectors: ['放大 5.5% 的圆角骨质背框', '隐藏鸭嘴夹'],
    materials: ['原刻符 PNG 内嵌', '暖骨色 #C7AB78 包边', '金色夹件'],
    recognitionPoints: ['不规则骨片', '原刻符', '米黄骨质']
  },
  'cw3-clip-salt': {
    sourceParts: '删除原石座，不沿用原透明材质；重建三枚六边圆头晶柱。',
    scaling: '三晶柱高约 0.40/0.64/0.43，整体目标宽约 0.50；根缩放 0.90。',
    connectors: ['浅金椭圆底托', '棕色软质背 plate', '隐藏鸭嘴夹'],
    materials: ['浅蓝绿晶体 #8FC8C4/#B9DDD8', '金托 #D8B36A', '软背 #806B4D'],
    recognitionPoints: ['三根高低错落晶柱', '六边折面', '浅蓝白盐晶']
  },
  'cw3-clip-eco': {
    sourceParts: [0, 1, 2, 3, 4],
    scaling: '整章缩至约 0.58×0.58，厚度随原模型；根缩放 0.80。',
    connectors: ['隐藏式背面鸭嘴夹；删除原别针功能表达'],
    materials: ['金外圈', '蓝底', '绿色圆面', '白绿叶片，沿用源材质'],
    recognitionPoints: ['圆形金框', '绿底白叶', '蓝色底托']
  },
  'cw3-clip-letter': {
    sourceParts: [0, 1, 2, 3],
    scaling: '信封统一缩至宽约 0.66、高约 0.50；根缩放 0.92。',
    connectors: ['背后圆角封片', '隐藏鸭嘴夹；信纸与信封固定，不做展开'],
    materials: ['米白信封/信纸', '红心封蜡', '金色小夹件'],
    recognitionPoints: ['信封折痕', '露出的信纸', '红色心形封蜡']
  },
  'cw3-clip-pinecone': {
    sourceParts: [0, 1, 2, 3],
    scaling: '松果缩至约 0.38 宽、0.62 高、0.34 深；根缩放 0.92。',
    connectors: ['棕色弧形夹杯', '隐藏鸭嘴夹；短柄保留但不做尖锐端点'],
    materials: ['四层棕色源木质材质', '深棕夹杯 #76513E'],
    recognitionPoints: ['卵形松果', '层叠鳞片', '短木柄']
  },
  'cw3-clip-element': {
    sourceParts: [0, 1, 2, 3],
    scaling: '立方体等比缩至约 0.55；根缩放 0.82。',
    connectors: ['隐藏鸭嘴夹贴于背面'],
    materials: ['浅蓝白立方体', '原 C/O 与原子序数 PNG 贴图全部内嵌'],
    recognitionPoints: ['白色圆角方块', 'C 与 O 字面', '原子序数 6/8']
  },
  'cw3-ear-shell': {
    sourceParts: '不直接复用原壳网格；重建带厚度的圆边扇壳、七条放射肋和铰合部。',
    scaling: '单壳宽约 0.62、高约 0.50；左右中心 X=±0.97、Y=2.73、Z=0.36。',
    connectors: ['金色耳钩', '跳环', '奶白铰合垫；一对占一个 ear 槽'],
    materials: ['橙红壳 #D97945', '浅橙放射肋 #EFAA70', '奶白铰合 #F0D6AE'],
    recognitionPoints: ['扇形轮廓', '放射肋', '浅色铰合部']
  },
  'cw3-mask-scale': {
    sourceParts: '参考原鳞片生长纹重建单片薄壳、内外双层与包边；由 ear 调整为 right-cheek mask。',
    scaling: '鳞片面约 0.62 宽、0.54 高；pivot=[0.77,2.76,0.61]，旋转 [-0.04,0.60,-0.25] rad。',
    connectors: ['浅色圆钝包边', '透明固定丝', '脸颊软垫'],
    materials: ['灰白珠光 #C8D2BD', '浅包边 #E7E6CD', '同心纹 #879781'],
    recognitionPoints: ['不对称扇鳞', '五条同心生长纹', '珠光灰白表面']
  },
  'cw3-back-seedbag': {
    sourceParts: [0, 1, 4, 5],
    omitted: [2, 3],
    scaling: '袋身目标约 0.66 宽、0.76 高、0.48 深；根位置 [0,1.70,-0.86]、缩放 0.94。',
    connectors: ['卷边束口', '固定绳结与三枚种子浮雕', '双肩带', '顶部提手', '贴背软垫'],
    materials: ['土黄袋身/绿色叶补丁沿用源材质', '深棕绳带 #5D4630/#6B5144', '种子 #B78036', '金扣'],
    recognitionPoints: ['土黄布袋', '绿色叶补丁', '束口绳', '固定种子浮雕']
  },
  'cw3-tool-gavel': {
    sourceParts: [3, 4, 5],
    omitted: [0, 1, 2],
    scaling: '槌头/柄整体目标约 0.50 宽、0.62 高、0.30 深；根位置 [0.72,1.50,0.63]、缩放 1.06。',
    connectors: ['沿原斜柄放置的皮套', '金色箍', '腕带；不增加第二根竖柄'],
    materials: ['原木色/金色环箍', '棕皮握套 #76513E'],
    recognitionPoints: ['横向木槌头', '双金箍', '斜短柄']
  },
  'cw3-tool-potion': {
    sourceParts: [1, 3],
    omitted: [0, 2],
    scaling: '瓶身目标约 0.40 宽、0.62 高、0.40 深；根位置 [0.72,1.47,0.62]、缩放 1.02。',
    connectors: ['固定瓶塞', '瓶颈金环', '下部皮套', '腕绳；删除支架和外置环架'],
    materials: ['浅蓝透明玻璃 opacity≈0.40、depthWrite=false', '紫色装饰内芯', '金星与金环', '棕皮套'],
    recognitionPoints: ['圆肚瓶', '紫色内芯', '金色星纹', '固定瓶塞']
  }
}

export const SLOT_RULES = {
  headwear: '与现有 headwear 互斥；侧戴鸟羽隐藏 Sprout。潜水盔等全包头盔按 b1 规则清空 glasses/mask/ear 并隐藏 hair/hairFront/hairBack；其他头部覆盖件需逐件复核。',
  hairClip: '建议新增独立 hairClip 渲染层，不占用 hairstyle/hair 前后发；同槽互斥，可与普通 headwear/ear/glasses/mask 组合，但全包头盔、帽兜或覆盖夹位的头部件隐藏对应发夹。',
  ear: '一对资产占一个 ear 槽，与现有 ear 互斥；可与 hairClip、普通 glasses/mask 共存，潜水盔按 b1 清空 ear。大耳坠与面具绑带重叠时优先保留面具并将耳饰设为局部隐藏，不自动删除 owned。',
  mask: '与现有 mask 互斥；按当前 R1 卸下所有 glasses，包括旧 5 款、b6 眼镜及旧学科眼镜。鱼鳞为无眼部/嘴部覆盖的面饰，不清空 mouth/beard；full 全脸旧面具仍执行 R2。',
  back: '与现有 back 互斥；与 bottom/shoes 无槽位冲突；和 top/cape 按 outfitZ、渲染顺序和肩带实测决定，不承诺所有上衣已通过。',
  tool: '与 b6-tool-pencil 及其他手持/tool 同槽互斥；与 bottom/shoes 独立。v1 沿用 +X 右手视觉坐标和掌侧握套/腕带，不套用未校准的 handR 骨骼变换。'
}
