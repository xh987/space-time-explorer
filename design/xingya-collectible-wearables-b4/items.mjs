export const BATCH = 'xingya-collectible-wearables-b4'
export const COORDINATE_SPACE = 'v1-normalized-avatar-root'

const clipConstruction = (sourceParts, scaling, materials, recognitionPoints, extra = {}) => ({
  sourceParts, scaling, connectors: ['隐藏式圆角鸭嘴夹', '薄软胶垫'], materials, recognitionPoints, ...extra
})

export const ITEMS = [
  {
    id: 'cw4-tool-compass-history', name: '旧学堂指南针对表握具', slot: 'tool', anchor: 'handR-legacy-plusX', sourceId: 'his-009', sourceName: '指南针',
    conversion: '保留黄铜圆壳、顶环、红白指针和原有方位盘面；简化外缘刻度反光，顶环与外壳倒圆。背面加皮质握套和腕带，不做指向动画、导航功能或敲击动作。',
    recognition: '圆形黄铜表盘、红白指针、顶环', priceSuggestion: 190, camera: 'full', hideSprout: false,
    defaultTransform: { position: [0.72, 1.48, 0.64], rotation: [0.08, -0.10, -0.10], scale: [1.0, 1.0, 1.0] },
    construction: { sourceParts: [0, 1, 2, 3, 4, 5, 6, 7], scaling: '整枚指南针目标高约0.78、宽约0.62；根缩放1.0。', connectors: ['背面皮质短握套', '固定腕带', '圆钝顶环'], materials: ['原表盘贴图内嵌', '黄铜外壳', '红白指针', '棕皮握套'], recognitionPoints: ['圆表盘', '红白星形指针', '顶部挂环'] }
  },
  {
    id: 'cw4-clip-founding-medal', name: '红星庆典纪念章发夹', slot: 'hairClip', anchor: 'hair-left', sourceId: 'his-017', sourceName: '开国大典纪念章',
    conversion: '保留原金章、五角星和红黑绶带，缩短并固定绶带；章缘、星角和绶带末端圆钝化，后别针改隐藏发夹。不新增或改写历史文字，不宣称官方授予凭证。',
    recognition: '金色圆章、立体五角星、红黑绶带', priceSuggestion: 200, camera: 'head', hideSprout: false,
    defaultTransform: { position: [-0.70, 3.34, 0.51], rotation: [0.03, 0.15, 0.06], scale: [0.90, 0.90, 0.90] },
    construction: clipConstruction([0, 1, 2, 3, 4, 5], '完整绶带与圆章目标高约0.72；根缩放0.90。', ['原金色章体与红星', '红黑绶带', '原正面贴图'], ['金星圆章', '红绶带'], { review: '历史题材与既有文字需在接入时做内容审核；本包不新增文字。' })
  },
  {
    id: 'cw4-back-spicepouch', name: '香料色浮雕小背袋', slot: 'back', anchor: 'back-torso', sourceId: 'geo-006', sourceName: '香料包',
    conversion: '只保留袋身、提手和概括色块，不沿用全部高面数散粒；表面颗粒改为固定的红褐/深褐圆钝浮雕。加贴背软垫、双肩带和固定束口，不表达香味、可食用或功效。',
    recognition: '土黄布袋、红褐颗粒浮雕、弧形提手', priceSuggestion: 220, camera: 'full', hideSprout: false, productAngle: 'back',
    defaultTransform: { position: [0, 1.67, -0.84], rotation: [0, 0, 0], scale: [0.94, 0.94, 0.94] },
    construction: { sourceParts: [0, 1], omittedSourceParts: [2, 3, 4], scaling: '袋身目标约0.66宽、0.74高；根缩放0.94并整体转向 -Z 外观面。', connectors: ['固定提手', '双肩带', '贴背软垫', '束口绳'], materials: ['土黄布袋', '红褐/深褐固定浮雕', '棕绳与肩带'], recognitionPoints: ['方形软袋', '红褐颗粒簇', '顶部提手'] }
  },
  {
    id: 'cw4-back-icecore', name: '极地冰层研究筒背包', slot: 'back', anchor: 'back-torso', sourceId: 'geo-018', sourceName: '极地冰芯模型',
    conversion: '保留透明外筒、蓝色冰层、棕色底座和顶部圆环；固定内芯与筒盖，降低透明层数和高光排序风险。加贴背弧垫、双肩带与顶部提环，不表达真实采样、实验操作或冰冷功效。',
    recognition: '蓝白分层冰芯、透明圆筒、顶环', priceSuggestion: 240, camera: 'full', hideSprout: false, productAngle: 'back',
    defaultTransform: { position: [0, 1.58, -0.82], rotation: [0, 0, 0], scale: [0.88, 0.88, 0.88] },
    construction: { sourceParts: [0, 1, 2, 3, 4], scaling: '整筒含顶环目标高约0.98、直径约0.48；根缩放0.88。', connectors: ['背部弧面软垫', '双肩带', '固定顶环'], materials: ['浅蓝透明外筒', '深蓝冰层', '白色分层', '棕色底座'], recognitionPoints: ['细长透明筒', '蓝色冰层', '顶部圆环'] }
  },
  {
    id: 'cw4-clip-volunteer-heart', name: '红心白星纪念发夹', slot: 'hairClip', anchor: 'hair-left', sourceId: 'mor-003', sourceName: '志愿徽章',
    conversion: '保留红心、白星和蓝色托座，删除原底部横杆的摆件感并减薄托座；心形与星角全部圆化，后别针改发夹。仅作通用红心白星纪念设计，不添加官方志愿组织标识。',
    recognition: '红色心形、白色五角星、蓝色底托', priceSuggestion: 170, camera: 'head', hideSprout: false,
    defaultTransform: { position: [-0.72, 3.35, 0.52], rotation: [0.03, 0.15, -0.05], scale: [0.86, 0.86, 0.86] },
    construction: clipConstruction([0, 1, 2, 3, 4, 5], '红心与托座目标高约0.68；根缩放0.86。', ['红心', '白星', '蓝托座', '金色细条'], ['红心白星', '蓝色底托'])
  },
  {
    id: 'cw4-clip-flag', name: '五星红旗圆角封装发夹', slot: 'hairClip', anchor: 'hair-left', sourceId: 'mor-007', sourceName: '国旗徽章',
    conversion: '只取原旗面及五星贴图，保留标准红底、黄色五星位置和比例；不倾斜、不污损、不改色。去除长旗杆和尖锐杆顶，以透明圆角薄片做边缘封装，背面加隐藏发夹。仅作佩戴展示，接入前须由内容/合规审核确认最终角度、遮挡与商品使用。',
    recognition: '五星红旗原有红黄配色与五星布局', priceSuggestion: 0, acquisitionSuggestion: '审核后决定；暂不建议商业化定价', camera: 'head', hideSprout: false,
    defaultTransform: { position: [-0.66, 3.43, 0.53], rotation: [0.02, 0.10, 0], scale: [0.86, 0.86, 0.86] },
    construction: clipConstruction([2], '仅保留原旗面网格，目标宽约0.68、高约0.45；根缩放0.86，不做图案重绘。', ['原五星红旗贴图', '透明圆角封装', '金色隐藏夹件'], ['原旗面红黄配色', '五星布局'], { review: '合规门：不得变形、污损、遮挡或商业化改色；未通过审核则不投放，资产包不等于上架许可。', priceSuggestion: 0 })
  },
  {
    id: 'cw4-clip-unity', name: '红星彩珠团结纪念发夹', slot: 'hairClip', anchor: 'hair-left', sourceId: 'mor-013', sourceName: '民族团结徽章',
    conversion: '保留金框、红星、六颗彩色固定珠和红蓝绶带；彩珠与圆环固定，不减成散落小件，外缘和星角磨圆，后别针改隐藏发夹。仅作主题纪念设计，不宣称官方标识。',
    recognition: '圆形金章、白星与彩色圆珠、红蓝绶带', priceSuggestion: 190, camera: 'head', hideSprout: false,
    defaultTransform: { position: [-0.70, 3.32, 0.51], rotation: [0.03, 0.15, 0.05], scale: [0.86, 0.86, 0.86] },
    construction: clipConstruction([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], '章体与绶带目标高约0.74；根缩放0.86。', ['金色外圈', '红色章面', '六色彩珠', '红蓝绶带'], ['中央白星', '彩色围珠', '双绶带'])
  },
  {
    id: 'cw4-clip-civilized-web', name: '网络文明盾牌书签发夹', slot: 'hairClip', anchor: 'hair-left', sourceId: 'mor-015', sourceName: '网络文明书签',
    conversion: '保留深蓝长牌、WiFi 弧线、盾牌对勾和金色顶饰；底部尖角加同色圆钝封头，短流苏固定或取消活动结构，后夹隐藏。不新增网络行为评分或官方认证含义。',
    recognition: '深蓝长书签、金色 WiFi、绿色对勾盾牌', priceSuggestion: 170, camera: 'head', hideSprout: false,
    defaultTransform: { position: [-0.72, 3.35, 0.51], rotation: [0.03, 0.15, 0.07], scale: [0.86, 0.86, 0.86] },
    construction: clipConstruction([0, 1, 2, 3, 4, 5], '狭长牌体目标高约0.76；根缩放0.86，底端加圆头。', ['深蓝牌体', '金色顶饰', '白色盾牌', '绿色对勾'], ['WiFi 弧线', '盾牌对勾', '狭长书签轮廓'])
  },
  {
    id: 'cw4-clip-dove', name: '和平鸽橄榄枝纪念发夹', slot: 'hairClip', anchor: 'hair-left', sourceId: 'mor-019', sourceName: '和平鸽徽章',
    conversion: '保留白鸽、橄榄枝、蓝绿章面和双绶带；合并过密羽线、圆化鸽翼与枝端，所有浮雕固定于章面，后别针改发夹。不宣称官方和平组织标识。',
    recognition: '白色和平鸽、橄榄枝、蓝绿圆章与绶带', priceSuggestion: 200, camera: 'head', hideSprout: false,
    defaultTransform: { position: [-0.70, 3.32, 0.52], rotation: [0.03, 0.15, -0.04], scale: [0.88, 0.88, 0.88] },
    construction: clipConstruction([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], '圆章、鸽翼和绶带目标高约0.74；根缩放0.88。', ['白鸽与橄榄枝', '蓝绿章面', '金色外圈', '蓝绿绶带'], ['白鸽侧影', '橄榄枝', '双绶带'])
  },
  {
    id: 'cw4-clip-medal-rays', name: '金星放射纪念章发夹', slot: 'hairClip', anchor: 'hair-left', sourceId: 'mor-020', sourceName: '共和国勋章模型',
    conversion: '保留金星、红色章心、金色放射结构和红绶带；放射条改为圆头短胶囊并减少数量，不复制官方勋章的精确授予细节，不宣称官方凭证。后别针改隐藏发夹。',
    recognition: '金色金星、放射光芒、红色绶带', priceSuggestion: 210, camera: 'head', hideSprout: false,
    defaultTransform: { position: [-0.70, 3.33, 0.52], rotation: [0.03, 0.14, 0.03], scale: [0.86, 0.86, 0.86] },
    construction: clipConstruction('central-star-and-ribbons-retained-plus-rounded-ray-rebuild', '章体与绶带目标高约0.76；放射条全部使用圆头几何。', ['金色圆章与星', '红色章心和绶带', '圆头金色放射条'], ['中央金星', '放射光芒', '红绶带'], { review: '仅作通用金星纪念主题；接入前进行历史/官方标识审核。' })
  },
  {
    id: 'cw4-clip-honeycomb', name: '圆润蜂巢块发夹', slot: 'hairClip', anchor: 'hair-right', sourceId: 'bio-008', sourceName: '蜂巢块',
    conversion: '保留棕色蜡块和金色六边形巢室，减少过密小孔并将巢室边缘加厚磨圆；背面加薄软垫和隐藏发夹。不添加蜜蜂、蜂蜜流动或可食用、药用暗示。',
    recognition: '金黄六边形巢格、棕色蜡块', priceSuggestion: 170, camera: 'head', hideSprout: false,
    defaultTransform: { position: [0.70, 3.39, 0.50], rotation: [0.03, -0.14, -0.06], scale: [0.88, 0.88, 0.88] },
    construction: clipConstruction([0, 1, 2], '蜡块目标宽约0.74、高约0.52；根缩放0.88。', ['棕色蜡底', '金色六边巢室', '加厚圆钝孔缘'], ['六边形巢格', '金黄蜡色'])
  },
  {
    id: 'cw4-clip-ph-strip', name: '圆边色阶纸条发夹', slot: 'hairClip', anchor: 'hair-left', sourceId: 'che-005', sourceName: 'pH 试纸',
    conversion: '保留原长条、pH 标题和六块现有色阶，不写数值、不添加测量结论或真实比色映射；纸缘封入透明圆角薄片，背面加隐藏发夹。仅作彩色科学主题装饰。',
    recognition: '白色长条、pH 标题、六色彩块', priceSuggestion: 160, camera: 'head', hideSprout: false,
    defaultTransform: { position: [-0.73, 3.35, 0.52], rotation: [0.03, 0.14, 0.05], scale: [0.88, 0.88, 0.88] },
    construction: clipConstruction([0, 1, 2, 3, 4, 5, 6, 7, 8], '长条目标高约0.76、宽约0.23；根缩放0.88，外加透明圆角封片。', ['原 pH 标题贴图', '六块原有色阶', '透明封装', '白色纸基'], ['竖长条', '六色彩块', 'pH 字样'], { review: '不得新增数值或检测结论；色阶不代表真实检测结果。' })
  }
]

export const ITEM_MAP = new Map(ITEMS.map((item) => [item.id, item]))
export const CONSTRUCTION = Object.fromEntries(ITEMS.map((item) => [item.id, item.construction]))

export const SLOT_RULES = {
  headwear: '与现有 headwear 互斥；全包头盔/帽兜覆盖发夹时隐藏对应发夹，潜水盔沿用清空 glasses/mask/ear、隐藏 hair 的旧规则。',
  hairClip: '新增独立 hairClip 层，不占用 hair/hairstyle；与 b2/b3/b4 所有发夹同槽互斥，可与普通 headwear、ear、glasses、mask 按例外规则共存。',
  ear: '与现有 ear 互斥；本批无新增耳饰。潜水盔清空 ear，大耳饰与面具绑带重叠时局部隐藏耳饰。',
  mask: '与现有 mask 互斥；任何 mask 按 R1 卸下 glasses，full 全脸面具执行 R2。本批无新增面饰。',
  back: '与现有 back、b2 毛线包、b3 种子袋及彼此互斥；与 bottom/shoes 无直接冲突，上衣/披风/长发需做出衣深和肩带回归。',
  tool: '与 b6-tool-pencil、b2 罗盘/沙瓶、b3 法槌/装饰瓶及彼此互斥；沿用掌侧握套和腕带，不声称手指骨骼握持或导航功能。'
}
