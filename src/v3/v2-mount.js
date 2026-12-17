/**
 * 星芽 v2 挂点适配层。
 *
 * v1 商品的子几何使用 normalized-avatar 根空间绝对坐标；v2 的 socket 也定义在
 * 同一根空间契约里，因此迁移时用 `socket.attach()` 保留 bind 姿态的世界变换，
 * 不重算商品坐标，避免二次位移。
 *
 * 本轮把可代码适配的商品全部挂到 v2 socket：P1 9 件、5 件背包、5 件手持、
 * 5 枚徽章、5 副眼镜、5 件头饰、5 件学科上衣。新 GLB 提供 `_DYE_ROLE` 顶点属性后，
 * 7 件上衣改由 `applyBaseTopColor` 给主衣身/镶边/袖口分区换色，并可重置回模型原色。
 */
import * as THREE from 'three'
import { buildWearable } from './wearables.js'
import { ITEM_MAP, resolveLook, SLOT_ORDER } from './catalog.js'
import {
  applyBaseTopColor, resetBaseTopColor, TOP_DYE_COLORS,
  mountLegacyOnV2, setBasePartVisible, fitBackpackStraps
} from './base-v2.js'

const VIEW_RANK = { head: 0, bust: 1, full: 2 }

/** 5 件学科帽：交给 base-v2 的帽型拟合（帽座、缩放、隐藏嫩芽）。 */
const SUBJECT_HAT_IDS = new Set(['history-cap', 'geography-hat', 'morality-beret', 'biology-leafhat', 'chemistry-beret'])

/** 已适配 v2 socket 的正式商品 ID（39 件；5 个背景按设计留在舞台层）。 */
export const V2_SOCKET_BY_ITEM = Object.freeze({
  // P1 9 件
  'crown-cards': 'hat',
  'crown-atlas': 'hat',
  'headwear-fivecrown': 'hat',
  'glass-star': 'glasses',
  'top-robe': 'chest',
  'top-jacket': 'chest',
  'history-robe': 'chest',
  'geography-jacket': 'chest',
  'morality-vest': 'chest',
  'biology-coat': 'chest',
  'chemistry-robe': 'chest',
  'back-cape': 'back',
  'back-halo': 'back',
  'back-expedition': 'back',
  // 学科头饰 5 件
  'history-cap': 'hat',
  'geography-hat': 'hat',
  'morality-beret': 'hat',
  'biology-leafhat': 'hat',
  'chemistry-beret': 'hat',
  // 学科眼镜 5 件（含已有 2 件精确眼镜）
  'history-glasses': 'glasses',
  'geography-glasses': 'glasses',
  'morality-glasses': 'glasses',
  'biology-goggles': 'glasses',
  'chemistry-goggles': 'glasses',
  // 学科背包 5 件
  'history-scrollpack': 'backpack',
  'geography-backpack': 'backpack',
  'morality-satchel': 'backpack',
  'biology-leafpack': 'backpack',
  'chemistry-flaskpack': 'backpack',
  // 学科手持 5 件（角色左手 +X 侧）
  'history-scroll': 'handL',
  'geography-compass': 'handL',
  'morality-book': 'handL',
  'biology-lens': 'handL',
  'chemistry-flask': 'handL',
  // 学科徽章 5 件
  'history-badge': 'chest',
  'geography-badge': 'chest',
  'morality-badge': 'chest',
  'biology-badge': 'chest',
  'chemistry-badge': 'chest'
})

/** 需要按 v2 外套表面重生成肩带的背包（挎包保留自带斜挎带）。 */
const V2_STRAP_FIT_ITEMS = new Set([
  'history-scrollpack', 'geography-backpack', 'biology-leafpack', 'chemistry-flaskpack'
])

/**
 * 挂到 socket 后的版式微调（模型坐标，bind 姿态）。
 * v2 外套背面比 v1 更靠前：披风/远征包向 +Z 收 0.08/0.12 才贴背；
 * 学科背包同时去掉 v1 为旧立绘保留的 x=0.18 偏置，收 0.08 并下移 0.20，
 * 避免被 v2 更大的帽兜整块遮住（挎包保持髋部高度，只去偏置和收深度）。
 * 数值由 430 宽侧视/背面截图实测，仅对 v2 生效，v1 路径不变。
 */
export const V2_SOCKET_OFFSET = Object.freeze({
  'back-cape': [0, 0, 0.08],
  'back-expedition': [0, 0, 0.12],
  'history-scrollpack': [-0.18, -0.2, 0.08],
  'geography-backpack': [-0.18, -0.2, 0.08],
  'morality-satchel': [-0.18, 0, 0.08],
  'biology-leafpack': [-0.18, -0.2, 0.08],
  'chemistry-flaskpack': [-0.18, -0.2, 0.08]
})

/** 穿戴后需要隐藏的 v2 基础件（帽兜/嫩芽是独立节点，可按件避让）。 */
export const V2_HIDE_ON_WEAR = Object.freeze({})

function disposeTree(root) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    object.geometry.dispose()
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    materials.forEach((mat) => mat.dispose())
  })
}

/**
 * 与 WearableRig 相同的最小接口（root/applyLook/setView/clear/dispose），
 * 供 XingyaScene 在 v2 模式下替换使用；v1 路径完全不受影响。
 */
export class V2Wardrobe {
  constructor(base) {
    this.base = base
    this.root = new THREE.Group()
    this.root.name = 'v2-wearables-root-space'
    this.view = 'full'
    this.look = {}
    this.slots = new Map()
    this.mounted = 0
    this.rootSpace = 0
  }

  applyLook(look) {
    this.look = resolveLook(look)
    for (const slot of SLOT_ORDER) {
      const id = this.look[slot]
      const item = id ? ITEM_MAP.get(id) : undefined
      let record = this.slots.get(slot)
      if (record && (!item || record.item.id !== item.id)) {
        this.release(slot)
        record = null
      }
      if (!item) continue
      if (!record) {
        record = this.create(item)
        this.slots.set(slot, record)
      }
      record.object.visible = (VIEW_RANK[item.visibility] ?? 2) <= (VIEW_RANK[this.view] ?? 2)
    }
    // 上衣换色直接改基础模型 COLOR_0（_DYE_ROLE 分区）；每次从原始顶点色重算，
    // 反复换色不会累积变暗，脱掉上衣则恢复模型原色。
    const top = this.slots.get('top')
    if (top) applyBaseTopColor(this.base, TOP_DYE_COLORS[top.item.id] || top.item.color || null)
    else resetBaseTopColor(this.base)
  }

  create(item) {
    const object = buildWearable(item, { themeColor: item.color, themeDeep: item.color })
    // 先挂在根空间层，保证 attach 前后世界矩阵一致（同槽替换不依赖父级顺序）。
    this.root.add(object)
    this.root.updateWorldMatrix(true, false)
    const socketName = item.slot === 'bg' ? null : V2_SOCKET_BY_ITEM[item.id]
    const socket = socketName ? this.base.sockets.get(socketName) : null
    let usedSocket = null
    const hidden = []
    if (socket && SUBJECT_HAT_IDS.has(item.id)) {
      // 新模型按高帽兜重烘：交给 base-v2 设帽座、缩放并隐藏嫩芽。
      mountLegacyOnV2(item, object, this.base)
      usedSocket = 'hat'
      this.mounted += 1
      hidden.push('sprout')
    } else if (socket) {
      socket.attach(object)
      const offset = V2_SOCKET_OFFSET[item.id]
      if (offset) object.position.add(new THREE.Vector3(...offset))
      object.userData.v2Socket = socketName
      usedSocket = socketName
      this.mounted += 1
      // 背包挂到 socket 后，旧肩带按 v1 轮廓烘焙会与 v2 外套穿插：
      // 隐藏旧肩带，按 v2 外套/手臂表面重新生成（与 P1 远征包共用同一套拟合）。
      if (V2_STRAP_FIT_ITEMS.has(item.id)) fitBackpackStraps(object, this.base)
    } else {
      object.userData.v2Socket = null
      this.rootSpace += 1
    }
    for (const part of V2_HIDE_ON_WEAR[item.id] || []) {      if (setBasePartVisible(this.base, part, false)) hidden.push(part)
    }
    return { item, object, socket: usedSocket, hidden, visibility: item.visibility }
  }

  setView(view) {
    this.view = view
    for (const record of this.slots.values()) {
      record.object.visible = (VIEW_RANK[record.visibility] ?? 2) <= (VIEW_RANK[view] ?? 2)
    }
  }

  getBackgroundTheme() {
    const id = this.look.bg
    return id ? ITEM_MAP.get(id)?.theme : undefined
  }

  release(slot) {
    const record = this.slots.get(slot)
    if (!record) return
    this.slots.delete(slot)
    for (const part of record.hidden) setBasePartVisible(this.base, part, true)
    const { object } = record
    if (object.parent) object.parent.remove(object)
    disposeTree(object)
    if (record.socket) this.mounted -= 1
    else this.rootSpace -= 1
  }

  clear() {
    for (const slot of [...this.slots.keys()]) this.release(slot)
  }

  dispose() {
    this.clear()
  }

  /** 调试/审计用：当前挂点、根空间回退与上衣染色状态。 */
  stats() {
    return {
      slots: [...this.slots.keys()], mounted: this.mounted, rootSpace: this.rootSpace,
      dye: this.base?.userData?.topDyeColor || null
    }
  }
}
