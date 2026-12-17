/**
 * 星芽 v2 挂点适配层。
 *
 * v1 商品的子几何使用 normalized-avatar 根空间绝对坐标；v2 的 socket 也定义在
 * 同一根空间契约里，因此迁移时用 `socket.attach()` 保留 bind 姿态的世界变换，
 * 不重算商品坐标，避免二次位移。
 *
 * 本轮只把 9 件 P1 商品和 2 件已精确建模的眼镜挂到 v2 socket；
 * 其余正式商品仍按根空间渲染，审计表标记为「需改/会断」，不强行适配。
 */
import * as THREE from 'three'
import { buildWearable } from './wearables.js'
import { ITEM_MAP, resolveLook, SLOT_ORDER } from './catalog.js'
import { setBasePartVisible } from './base-v2.js'

const VIEW_RANK = { head: 0, bust: 1, full: 2 }

/** 已适配 v2 socket 的正式商品 ID（9 件 P1 + history/morality 两件精确眼镜）。 */
export const V2_SOCKET_BY_ITEM = Object.freeze({
  'crown-cards': 'hat',
  'crown-atlas': 'hat',
  'headwear-fivecrown': 'hat',
  'glass-star': 'glasses',
  'history-glasses': 'glasses',
  'morality-glasses': 'glasses',
  'top-robe': 'chest',
  'top-jacket': 'chest',
  'back-cape': 'back',
  'back-halo': 'back',
  'back-expedition': 'back'
})

/**
 * 挂到 socket 后的版式微调（模型坐标，bind 姿态）。
 * v2 外套背面比 v1 更靠前：披风/远征包需向 +Z 收 0.08/0.12 才贴背，
 * 数值由 430 宽侧视截图实测，仅对 v2 生效，v1 路径不变。
 */
export const V2_SOCKET_OFFSET = Object.freeze({
  'back-cape': [0, 0, 0.08],
  'back-expedition': [0, 0, 0.12]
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
  }

  create(item) {
    const object = buildWearable(item, { themeColor: item.color, themeDeep: item.color })
    // 先挂在根空间层，保证 attach 前后世界矩阵一致（同槽替换不依赖父级顺序）。
    this.root.add(object)
    this.root.updateWorldMatrix(true, false)
    const socketName = item.slot === 'bg' ? null : V2_SOCKET_BY_ITEM[item.id]
    const socket = socketName ? this.base.sockets.get(socketName) : null
    let usedSocket = null
    if (socket) {
      socket.attach(object)
      const offset = V2_SOCKET_OFFSET[item.id]
      if (offset) object.position.add(new THREE.Vector3(...offset))
      object.userData.v2Socket = socketName
      usedSocket = socketName
      this.mounted += 1
    } else {
      object.userData.v2Socket = null
      this.rootSpace += 1
    }
    const hidden = []
    for (const part of V2_HIDE_ON_WEAR[item.id] || []) {
      if (setBasePartVisible(this.base, part, false)) hidden.push(part)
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

  /** 调试/审计用：当前挂点与根空间回退统计。 */
  stats() {
    return { slots: [...this.slots.keys()], mounted: this.mounted, rootSpace: this.rootSpace }
  }
}
