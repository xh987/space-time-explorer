export const BATCH = 'xingya-collectible-wearables-b7'
export const COORDINATE_SPACE = 'v1-normalized-avatar-root'

const clipConstruction = (sourceParts, scaling, materials, recognitionPoints, extra = {}) => ({
  sourceParts, scaling, connectors: ['隐藏式圆角鸭嘴夹', '薄软胶垫'], materials, recognitionPoints, ...extra
})

export const ITEMS = [
  {
    id: 'cw7-back-bamboo-roll', name: '编绳半卷竹简背饰', slot: 'back', anchor: 'back-torso', sourceId: 'his-005', sourceName: '竹简',
    conversion: '保留原竹片、竹色与原有编绳位置，将并列平面弯曲成固定半卷；不新增、不释读或仿造任何文字。绳端改短并加圆头，上下竹端钝化，加贴背软垫和双肩带。仅作静态装饰，不做展开、阅读或书写功能。',
    recognition: '暖黄竹片、两道编绳、半卷弧面与圆头绳结', priceSuggestion: 220, camera: 'full', hideSprout: false, productAngle: 'back',
    defaultTransform: { position: [0, 1.62, -0.86], rotation: [0, 0, 0], scale: [0.96, 0.96, 0.96] },
    construction: { sourceParts: [0, 1, 2, 3, 4], scaling: '六片竹简与原编绳整体绕竖轴弯曲为半卷，目标宽约0.70、高约0.72；根缩放0.96。', connectors: ['固定半卷编绳', '圆头短绳端', '上下钝化竹端', '贴背软垫', '双肩带'], materials: ['原竹片褐黄材质', '原深褐编绳', '新增同色圆头绳封', '棕皮肩带'], recognitionPoints: ['并列竹片', '两道横向编绳', '半卷弧面'], noNewText: true }
  },
  {
    id: 'cw7-clip-may-fourth', name: '五四印刷页透明封片发夹', slot: 'hairClip', anchor: 'hair-left', sourceId: 'his-016', sourceName: '五四传单',
    conversion: '只保留原纸张、既有“五四”“1919”等可见印刷和红色星章，不新增、改写或补全文字；不展开、不翻页、不做阅读动画。单页固定于透明圆角封片内，纸角和封边圆钝，背面为隐藏鸭嘴夹。历史题材接入前仍需内容审核。',
    recognition: '原“五四”标题、1919 印刷字样、红色圆形星章与米白纸页', priceSuggestion: 0, acquisitionSuggestion: '历史内容审核后再决定是否定价', camera: 'head', hideSprout: false,
    defaultTransform: { position: [-0.70, 3.31, 0.52], rotation: [0.03, 0.15, 0.04], scale: [0.88, 0.88, 0.88] },
    construction: clipConstruction([0, 1, 2], '原纸页目标高约0.68、宽约0.53；外加0.58×0.73透明圆角封片，根缩放0.88。', ['原五四印刷 PNG 贴图', '原红色星章', '米白纸基', '低透明圆角封片'], ['原“五四”与1919', '红色圆形星章', '固定单页'], { textures: { 0: 0, 1: 0 }, review: '保留原有印刷，不新增文字；历史题材发布前审核。', noNewText: true })
  },
  {
    id: 'cw7-clip-class-scroll', name: '班级公约短卷标题发夹', slot: 'hairClip', anchor: 'hair-left', sourceId: 'mor-012', sourceName: '班级公约卷轴',
    conversion: '删除蓝色桌面支架、底托和长垂纸面，只保留标题以上的短纸面与原“班级公约”标题；不补条文、签名或新字。重做为固定短卷，蓝金轴杆和轴端圆钝，背面减薄并安装隐藏发夹。',
    recognition: '原“班级公约”标题、米白短纸面、蓝金圆头轴杆', priceSuggestion: 180, camera: 'head', hideSprout: false,
    defaultTransform: { position: [-0.70, 3.35, 0.52], rotation: [0.03, 0.15, -0.03], scale: [0.88, 0.88, 0.88] },
    construction: clipConstruction([3, 6], '仅保留原纸面 y≥0.40 的标题短面及标题贴图；短面目标宽约0.70、高约0.24，根缩放0.88。蓝金顶轴按原配色重建。', ['原“班级公约”透明文字 PNG', '米白短纸', '深蓝轴杆', '金色圆头轴端'], ['原班级公约标题', '横向短卷', '蓝金配色'], { omittedSourceParts: [0, 1, 2, 4, 5, 7], noNewText: true })
  },
  {
    id: 'cw7-back-civil-code-scroll', name: '民法典短卷背饰', slot: 'back', anchor: 'back-torso', sourceId: 'mor-018', sourceName: '民法典卷轴',
    conversion: '去除立式支架和长展纸，保留下方既有天平图案、红星与原“民法典”标题；纸面裁短并与上下卷轴固定，不补法条、签名或新文字。轴端改圆，背部加软垫和双肩带，不做展开或阅读功能。',
    recognition: '原“民法典”标题、金色天平图案、红金卷轴与红星', priceSuggestion: 210, camera: 'full', hideSprout: false, productAngle: 'back',
    defaultTransform: { position: [0, 1.62, -0.86], rotation: [0, 0, 0], scale: [0.94, 0.94, 0.94] },
    construction: { sourceParts: [0, 1, 2, 3, 4, 5, 6, 8], omittedSourceParts: [7], scaling: '纸面仅保留 y≥-0.48 的标题和天平短面；顶轴保留，底轴上移至短面下沿。目标宽约0.68、高约0.56，根缩放0.94。', connectors: ['固定短纸面', '上、下圆头轴', '红星随底卷固定', '贴背软垫', '双肩带'], materials: ['原“民法典”文字 PNG', '米白纸张', '红色轴杆与红星', '金色轴端和天平图案'], recognitionPoints: ['原民法典标题', '金色天平', '红金短卷轴'], noNewText: true }
  },
  {
    id: 'cw7-back-folded-carpet', name: '红底菱纹折叠厚毯背饰', slot: 'back', anchor: 'back-torso', sourceId: 'geo-012', sourceName: '波斯地毯',
    conversion: '删除独立长流苏，将毯面横向收短并增加厚度、圆角和同色软背层，形成固定折叠厚毯；保留红底、蓝绿与金色菱形及边框。流苏改为贴伏的短圆束，加固定束带、贴背软垫和双肩带，不做大幅僵硬展板或布料模拟。',
    recognition: '红底蓝绿菱形、金色边框、短米白流苏束与折叠厚度', priceSuggestion: 230, camera: 'full', hideSprout: false, productAngle: 'back',
    defaultTransform: { position: [0, 1.67, -0.88], rotation: [0, 0, 0], scale: [0.94, 0.94, 0.94] },
    construction: { sourceParts: [0, 1, 2, 3], omittedSourceParts: [4], scaling: '原毯面 y 向收至55%，目标宽约0.78、高约0.48；另加约0.16厚度的同红软背层，根缩放0.94。', connectors: ['两条固定束带', '六组短圆流苏束', '圆角厚毯背层', '贴背软垫', '双肩带'], materials: ['原红底、蓝绿菱形与金色边框', '同红软背层', '米白短流苏', '棕褐束带'], recognitionPoints: ['连续菱形纹样', '红底蓝绿配色', '折叠厚毯与短流苏'] }
  },
  {
    id: 'cw7-hat-camel', name: '趴卧双峰骆驼帽', slot: 'headwear', anchor: 'hat', sourceId: 'geo-010', sourceName: '骆驼玩偶',
    conversion: '删除独立展示底座和四条直立长腿，保留双峰、长颈、头部、眼睛与红色鞍包；四肢改为贴腹趴卧的圆钝短腿，耳朵圆化，底部加贴合头顶的软帽座。hideSprout=true，不做行走或骑乘功能。',
    recognition: '双峰、长颈、红色鞍包、趴卧姿态与圆钝短腿', priceSuggestion: 250, camera: 'head', hideSprout: true,
    defaultTransform: { position: [0.04, 3.98, 0.62], rotation: [0.02, -0.18, -0.03], scale: [0.80, 0.80, 0.80] },
    construction: { sourceParts: [0, 2, 3, 4, 5, 6], omittedSourceParts: ['mesh1 的直立腿；仅保留其中原有耳朵并圆化'], scaling: '去腿骆驼主体归一化后加趴卧短肢和软帽座；根位置[0.04,3.76,0.43]、根缩放0.80，偏前贴合帽冠。', connectors: ['贴顶椭圆软帽座', '四只固定圆钝趴卧腿', '隐藏发夹'], materials: ['原驼色身体', '深褐眼睛', '原红色鞍包与蓝绿饰带', '同色短肢'], recognitionPoints: ['双峰', '长颈与侧脸', '红鞍包'] }
  },
  {
    id: 'cw7-clip-insect', name: '墨绿浅翅昆虫圆边发夹', slot: 'hairClip', anchor: 'hair-right', sourceId: 'bio-002', sourceName: '昆虫标本',
    conversion: '删除木质标本框、内衬、顶部挂环和插针，只保留墨绿身体与浅透翅；六腿合并缩短为贴腹的圆钝短肢，触角和细刺去除或收成圆头。翅膀固定、半透明并加圆边，不做真实标本展示、吓人特写或动态效果。',
    recognition: '墨绿分节身体、浅透宽翅、收拢圆钝的贴腹短肢', priceSuggestion: 180, camera: 'head', hideSprout: false,
    defaultTransform: { position: [0.70, 3.36, 0.51], rotation: [0.03, -0.14, -0.04], scale: [0.88, 0.88, 0.88] },
    construction: clipConstruction([3, 5, 6], '保留浅透翅、腹部与胸部；翅展目标约0.74、高约0.52，根缩放0.88。六腿合并为一只低面数圆钝贴腹组件。', ['原墨绿身体材质', '浅绿半透明翅膀', '圆钝短肢', '深色小夹件'], ['浅透双翅轮廓', '墨绿分节身体', '无标本框和插针'], { omittedSourceParts: [0, 1, 2, 4], transparentWings: true })
  },
  {
    id: 'cw7-hat-frog', name: '圆润趴蛙帽座头饰', slot: 'headwear', anchor: 'hat', sourceId: 'bio-012', sourceName: '蛙类标本',
    conversion: '删除标本板、固定针和展示结构，只保留圆润绿色蛙身、头部、眼睛与原嘴线；身体略压低成趴姿，四肢和脚趾合并为贴体的圆钝椭球，加绿色软帽座。hideSprout=true，不做标本固定展示、跳跃或吞食动画。',
    recognition: '绿色宽头蛙身、双眼、趴卧圆钝四肢与无针帽座', priceSuggestion: 220, camera: 'head', hideSprout: true,
    defaultTransform: { position: [0, 4.00, 0.62], rotation: [0.02, 0.08, 0], scale: [0.84, 0.84, 0.84] },
    construction: { sourceParts: [3, 4, 5, 6], omittedSourceParts: [0, 1, 2, 'mesh3 的长腿组件', 'mesh4/6 的分离脚趾'], scaling: '保留原头部、眼眶、双眼和嘴线，另建圆润趴卧身体、贴体四肢与合并趾垫；根位置[0,3.79,0.43]、根缩放0.84。', connectors: ['绿色椭圆软帽座', '四只合并脚趾的圆钝趴肢', '隐藏发夹'], materials: ['原绿色蛙身', '原浅绿眼眶', '黑色眼睛与嘴线', '同色帽座'], recognitionPoints: ['宽头绿蛙', '双眼', '圆润趴姿'] }
  },
  {
    id: 'cw7-clip-bronze-ding', name: '圆腹青铜鼎发夹', slot: 'hairClip', anchor: 'hair-left', sourceId: 'his-011', sourceName: '青铜鼎',
    conversion: '保留圆腹、双立耳、三足和原有兽面纹；缩短三足并将足端、耳缘和腹口棱角圆化，表面法线合并柔化。不加礼器功能、铭文、释读或新文字，后别针改隐藏发夹，仅作历史主题装饰。',
    recognition: '青铜圆腹、双立耳、三短足与兽面纹', priceSuggestion: 210, camera: 'head', hideSprout: false,
    defaultTransform: { position: [-0.70, 3.29, 0.51], rotation: [0.03, 0.15, 0.04], scale: [0.86, 0.86, 0.86] },
    construction: clipConstruction([0, 1, 2], '保留圆腹、口沿、兽面和乳钉，移除旧耳上部与旧长腿；新连续圆耳接入腹口，三只短小圆足接于腹底。整体归一化后根缩放0.86，不再增加纹饰细节。', ['原青铜深褐与金色材质', '原兽面纹和乳钉', '圆钝短足', '隐藏金属夹'], ['圆腹', '双立耳', '三足与兽面纹'], { noNewText: true })
  },
  {
    id: 'cw7-clip-balance', name: '蓝金天平固定发夹', slot: 'hairClip', anchor: 'hair-left', sourceId: 'mor-002', sourceName: '天平',
    conversion: '删除全部旧桌面底座、重复横梁和孤立细杆，提取原蓝金配色与天平识别轮廓，重建单立柱、单横梁、双浅盘及每侧两根真正连接横梁与托盘的固定吊线；底座减薄为小圆角夹座并连接隐藏鸭嘴夹。不做称量动画、数值或校准功能。',
    recognition: '蓝色横梁、金色立柱、左右对称双盘与固定吊线', priceSuggestion: 190, camera: 'head', hideSprout: false,
    defaultTransform: { position: [-0.70, 3.32, 0.52], rotation: [0.03, 0.15, 0.02], scale: [0.86, 0.86, 0.86] },
    construction: clipConstruction([], '旧 mesh0–4 全部不保留，避免重复横梁/孤立杆；按原约2.4:1.6轮廓重建为单立柱、单横梁、双盘，每侧两根吊线均连接横梁与托盘。根缩放0.86，另加0.075厚薄夹座和隐藏鸭嘴夹。', ['原蓝金配色的新几何', '金色立柱和浅盘', '四根固定圆钝吊线', '薄蓝夹座'], ['对称双盘', '单一蓝横梁', '中央立柱'], { omittedSourceParts: [0, 1, 2, 3, 4], rebuiltFromSourcePalette: true })
  }
]

export const ITEM_MAP = new Map(ITEMS.map((item) => [item.id, item]))
export const CONSTRUCTION = Object.fromEntries(ITEMS.map((item) => [item.id, item.construction]))

export const SLOT_RULES = {
  headwear: '与现有 headwear 及 b3/b6 头饰同槽互斥；本批骆驼和青蛙均 hideSprout=true。全包头盔/帽兜覆盖时按既有规则隐藏，不清除拥有权。',
  hairClip: '独立 hairClip 层，不占用 hair/hairstyle；与 b2/b3/b4/b6 所有发夹同槽互斥，可与普通 headwear、ear、glasses、mask 按例外规则共存；潜水盔和覆盖式帽兜隐藏。',
  back: '与现有 back、b2 毛线包、b3 种子袋、b4 两件背饰、b6 苔藓瓶及彼此互斥；上衣、披风、长发和肩带需做出衣深与穿透回归。',
  ear: '本批无新增耳饰；沿用现有 ear 规则。',
  mask: '本批无新增面饰；任何 mask 按 R1 卸下 glasses，full 全脸面具执行 R2。',
  tool: '本批无新增手持物；与 b2/b3/b4/b6 及既有工具同槽互斥。'
}
