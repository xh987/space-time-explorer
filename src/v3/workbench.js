/** 对外 3D 工作台 API（由原型 src/v3/workbench.ts 转译）。 */
import { XingyaScene } from './scene.js'

export class Workbench3D {
  constructor(stage, state) {
    this.stage = stage
    this.scene = new XingyaScene(stage, {
      mood: state.look.mood || 'happy',
      outfit: 'history',
      view: state.view,
      angle: 'quarter'
    }, { wardrobe: true })
    this.scene.setLook(state.look)
    this.scene.setWardrobeView(state.view)
  }

  update(state) {
    if (!this.scene) return
    this.scene.setLook(state.look)
    this.scene.update({ mood: state.look.mood || 'happy' })
    this.scene.setWardrobeView(state.view)
    this.stage.dataset.headwear = state.look.headwear || ''
    this.stage.dataset.tool = state.look.tool || ''
  }

  setAngle(angle) {
    this.scene?.update({ angle })
  }

  snapshot() {
    return this.scene?.snapshot() || ''
  }

  dispose() {
    this.scene?.dispose()
    this.scene = null
  }
}
