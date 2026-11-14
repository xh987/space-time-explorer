/**
 * 事件音效系统：全部由 Web Audio 振荡器实时合成，不引入任何音频文件。
 *
 * 约束与实现口径：
 * 1. 首次用户交互（pointerdown/touchstart/keydown/click）后才创建并解锁 AudioContext，
 *    交互之前调用播放全部静默返回，不会报错，也不会触发浏览器自动播放警告。
 * 2. 按事件类别分声道：同一类别同一时刻只保留一个发声实例，新音效会打断上一个，
 *    连续快速作答不会叠成噪音；跨类别混音走统一压缩器，避免叠加削波。
 * 3. 音量档位（低/中/高）与总开关写入设置层；系统"减少动态效果"不参与判断。
 * 4. 切后台（visibilitychange）时停声并挂起上下文，回前台恢复。
 *
 * 连击按 3/5/8/12/20 五段递进：音高上行、和声层数 +1、时值略延长、混响更宽；
 * 各段按功率归一，听感是"更亮更厚"而不是"更大声"。
 */

import { dataManager } from './dataManager'

export const SFX_VOLUMES = ['low', 'medium', 'high']

const LEVEL_GAIN = { low: 0.32, medium: 0.6, high: 1 }
const DEFAULT_VOLUME = 'medium'

// 同类音效最小间隔（秒）：低于该间隔的重复触发直接丢弃，配合"打断上一声"双重防叠
const MIN_GAP = { answer: 0.05, result: 0.4, reward: 0.25, achievement: 0.6, card: 0.3, preview: 0.15 }

// 和声层相对增益；层数越多，单层越低，总功率保持恒定
const REL_LAYERS = [1, 0.72, 0.6, 0.5, 0.42]
// 大三和弦音程：根音、大三度、纯五度、八度、九度
const HARMONICS = [1, 1.2599, 1.4983, 2, 2.5198]

// 连击段位：min 为触发连击数，root 逐段上行，layers 逐段加一层
const COMBO_TIERS = [
  { min: 3, root: 523.25, layers: 1, dur: 0.34, wet: 0.05 },
  { min: 5, root: 587.33, layers: 2, dur: 0.46, wet: 0.1 },
  { min: 8, root: 659.25, layers: 3, dur: 0.6, wet: 0.14 },
  { min: 12, root: 783.99, layers: 4, dur: 0.76, wet: 0.19 },
  { min: 20, root: 880, layers: 5, dur: 0.8, wet: 0.24 }
]

// 抽卡稀有度：普通 → 神话逐级加厚（音数、层数、时值、混响同时增加）
const CARD_ORDER = ['common', 'rare', 'epic', 'legendary', 'mythic']
const CARD_TIERS = [
  { root: 659.25, notes: 1, layers: 1, dur: 0.3, wet: 0.05 },
  { root: 783.99, notes: 2, layers: 2, dur: 0.42, wet: 0.1 },
  { root: 880, notes: 3, layers: 3, dur: 0.56, wet: 0.15 },
  { root: 1046.5, notes: 4, layers: 4, dur: 0.72, wet: 0.21 },
  { root: 1174.66, notes: 5, layers: 5, dur: 0.88, wet: 0.27 }
]

const nowSec = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()) / 1000

class SfxEngine {
  constructor() {
    this.ctx = null
    this.master = null
    this.reverb = null
    this.ready = false
    // 未解锁前一律不出声
    this.unlocked = false
    this.enabled = true
    this.volume = DEFAULT_VOLUME
    // 类别 -> 当前发声节点集合
    this.channels = new Map()
    this.lastAt = {}
    this._loadPrefs()
    this._bindLifecycle()
  }

  // ===== 配置 =====

  _loadPrefs() {
    try {
      const saved = dataManager.loadSettings() || {}
      if (typeof saved.sfxEnabled === 'boolean') this.enabled = saved.sfxEnabled
      if (LEVEL_GAIN[saved.sfxVolume]) this.volume = saved.sfxVolume
    } catch (e) {
      // 设置层读取失败时保持默认（开启、中档），不影响其它功能
    }
  }

  configure(next) {
    if (!next) return
    if (typeof next.enabled === 'boolean') this.enabled = next.enabled
    if (LEVEL_GAIN[next.volume]) this.volume = next.volume
    if (!this.enabled) this._stopAll()
    if (this.master && this.ctx) {
      try {
        this.master.gain.setTargetAtTime(this._gain(), this.ctx.currentTime, 0.02)
      } catch (e) { /* 上下文未就绪时忽略 */ }
    }
  }

  _gain() {
    return this.enabled ? (LEVEL_GAIN[this.volume] || LEVEL_GAIN.medium) : 0
  }

  // ===== 生命周期与解锁 =====

  _bindLifecycle() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return
    // 捕获阶段监听，保证同一手势里后续业务代码触发播放时上下文已开始恢复
    const unlock = () => this.unlock()
    ;['pointerdown', 'touchstart', 'keydown', 'click'].forEach((name) => {
      try {
        window.addEventListener(name, unlock, { passive: true, capture: true })
      } catch (e) { /* 老内核不支持 options 时忽略 */ }
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.onBackground()
      else this.onForeground()
    })
  }

  _ensureCtx() {
    if (this.ready) return this.ctx
    if (typeof window === 'undefined') return null
    const Ctor = window.AudioContext || window.webkitAudioContext
    if (!Ctor) return null
    try {
      const ctx = new Ctor()
      const master = ctx.createGain()
      master.gain.value = this._gain()
      // 统一压缩：多音效叠加时压住峰值，避免削波与"越连越炸"
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -14
      comp.knee.value = 10
      comp.ratio.value = 3
      comp.attack.value = 0.003
      comp.release.value = 0.25
      master.connect(comp)
      comp.connect(ctx.destination)
      const wet = ctx.createGain()
      wet.gain.value = 0.9
      const reverb = ctx.createConvolver()
      reverb.buffer = this._impulse(ctx, 1.6, 2.8)
      reverb.connect(wet)
      wet.connect(master)
      this.ctx = ctx
      this.master = master
      this.reverb = reverb
      this.ready = true
      return ctx
    } catch (e) {
      return null
    }
  }

  unlock() {
    const ctx = this._ensureCtx()
    if (!ctx) return
    // 手势已经发生：即使上下文还在恢复中，也允许后续播放排队等恢复完成
    this.unlocked = true
    if (ctx.state === 'running') return
    try {
      const p = ctx.resume()
      if (!p || typeof p.then !== 'function') return
      p.catch(() => {})
    } catch (e) {
      // iOS 在非手势栈里 resume 会抛错，等下一次手势重试即可
    }
  }

  onBackground() {
    this._stopAll()
    if (this.ctx && this.ctx.state === 'running') {
      try { this.ctx.suspend() } catch (e) {}
    }
  }

  onForeground() {
    if (!this.ctx) return
    if (this.ctx.state === 'suspended') {
      try { this.ctx.resume().catch(() => {}) } catch (e) {}
    }
  }

  // ===== 合成基础设施 =====

  _impulse(ctx, seconds, decay) {
    const rate = ctx.sampleRate
    const len = Math.max(1, Math.floor(rate * seconds))
    const buf = ctx.createBuffer(1, len, rate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) {
      const t = i / len
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay)
    }
    return buf
  }

  // 统一入口：开关/解锁/上下文状态/同类最小间隔都在这里判定，
  // 上下文尚未 running 时把本次播放排到 resume 之后，保证首次交互那一下也出声
  _gate(cat, fn) {
    if (!this.enabled || !this.unlocked) return
    const ctx = this.ctx
    if (!ctx) return
    if (ctx.state !== 'running') {
      if (this._resuming) return
      this._resuming = true
      const retry = () => {
        this._resuming = false
        if (ctx.state === 'running') this._gate(cat, fn)
      }
      try {
        const p = ctx.resume()
        if (p && typeof p.then === 'function') p.then(retry).catch(() => { this._resuming = false })
        else retry()
      } catch (e) {
        this._resuming = false
      }
      return
    }
    const t = nowSec()
    const gap = MIN_GAP[cat] || 0
    if (this.lastAt[cat] && t - this.lastAt[cat] < gap) return
    this.lastAt[cat] = t
    fn()
  }

  _track(cat, node, gain) {
    let entry = this.channels.get(cat)
    if (!entry) {
      entry = new Set()
      this.channels.set(cat, entry)
    }
    const item = { node, gain }
    entry.add(item)
    node.onended = () => { entry.delete(item) }
  }

  // 停掉某类的全部在响节点（短淡出，避免爆音）
  _stop(cat, fade = 0.015) {
    const entry = this.channels.get(cat)
    if (!entry) return
    this.channels.delete(cat)
    const ctx = this.ctx
    if (!ctx) return
    const t = ctx.currentTime
    entry.forEach(({ node, gain }) => {
      try {
        gain.gain.cancelScheduledValues(t)
        const v = Math.max(0.0001, gain.gain.value)
        gain.gain.setValueAtTime(v, t)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + fade)
      } catch (e) {}
      try { node.stop(t + fade + 0.005) } catch (e) {}
    })
  }

  _stopAll() {
    Array.from(this.channels.keys()).forEach((cat) => this._stop(cat, 0.01))
  }

  _tone(cat, opt) {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const {
      freq, to, type = 'sine', at = 0, dur = 0.2, gain = 0.15,
      attack = 0.004, wet = 0, cutoff = 0
    } = opt
    try {
      const t0 = ctx.currentTime + Math.max(0, at)
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(Math.max(20, freq), t0)
      if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t0)
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), t0 + attack)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
      let head = osc
      if (cutoff) {
        const filter = ctx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.setValueAtTime(cutoff, t0)
        head.connect(filter)
        head = filter
      }
      head.connect(g)
      g.connect(this.master)
      if (wet > 0 && this.reverb) {
        const send = ctx.createGain()
        send.gain.value = wet
        g.connect(send)
        send.connect(this.reverb)
      }
      osc.start(t0)
      osc.stop(t0 + dur + 0.02)
      this._track(cat, osc, g)
    } catch (e) {}
  }

  _noise(cat, opt) {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const { at = 0, dur = 0.15, gain = 0.04, type = 'bandpass', freq = 1200, q = 1, wet = 0 } = opt
    try {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur))
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
      const src = ctx.createBufferSource()
      src.buffer = buf
      const filter = ctx.createBiquadFilter()
      filter.type = type
      filter.frequency.value = freq
      filter.Q.value = q
      const g = ctx.createGain()
      const t0 = ctx.currentTime + Math.max(0, at)
      g.gain.setValueAtTime(0.0001, t0)
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), t0 + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
      src.connect(filter)
      filter.connect(g)
      g.connect(this.master)
      if (wet > 0 && this.reverb) {
        const send = ctx.createGain()
        send.gain.value = wet
        g.connect(send)
        send.connect(this.reverb)
      }
      src.start(t0)
      src.stop(t0 + dur + 0.01)
      this._track(cat, src, g)
    } catch (e) {}
  }

  // ===== 具体音效 =====

  // 答对/答错；连击达到段位时用连击音替代答对音，避免两个音叠在一起
  answer(isCorrect, combo = 0) {
    this._gate('answer', () => {
      this._stop('answer')
      if (isCorrect) {
        const tier = comboIndexOf(combo)
        if (tier >= 0) this._combo(tier)
        else this._correct()
      } else if (combo >= 3) {
        // 连击中断：下行收束音，顺带表达答错
        this._break()
      } else {
        this._wrong()
      }
    })
  }

  _correct() {
    this._tone('answer', { freq: 880, dur: 0.12, gain: 0.16 })
    this._tone('answer', { freq: 1318.5, at: 0.05, dur: 0.14, gain: 0.11 })
  }

  _wrong() {
    this._tone('answer', { freq: 200, to: 150, dur: 0.18, gain: 0.14, type: 'triangle', cutoff: 900 })
    this._noise('answer', { at: 0.01, dur: 0.07, gain: 0.04, type: 'lowpass', freq: 500 })
  }

  _break() {
    this._tone('answer', { freq: 392, to: 349.2, dur: 0.24, gain: 0.12, type: 'triangle', wet: 0.08 })
    this._tone('answer', { freq: 311.1, to: 261.6, at: 0.1, dur: 0.3, gain: 0.09, wet: 0.08 })
    this._tone('answer', { freq: 130.8, dur: 0.4, gain: 0.06 })
  }

  _combo(tierIdx) {
    const tier = COMBO_TIERS[tierIdx]
    const layers = tier.layers
    const rel = REL_LAYERS.slice(0, layers)
    // 功率归一：层数增加时单层增益下降，总响度基本不变
    const sumSq = rel.reduce((sum, v) => sum + v * v, 0)
    const peak = 0.3 / Math.sqrt(sumSq)
    for (let i = 0; i < layers; i++) {
      this._tone('answer', {
        freq: tier.root * HARMONICS[i],
        type: i === 0 ? 'triangle' : 'sine',
        // 层间错开 40ms：20 连的最后一层在 1 秒内收尾
        at: i * 0.04,
        dur: tier.dur,
        gain: peak * rel[i],
        attack: 0.006,
        wet: tier.wet
      })
    }
    if (tierIdx >= COMBO_TIERS.length - 1) {
      // 20 连高潮：高八度微光 + 气声，只加亮度不加响度
      this._tone('answer', { freq: tier.root * 4, at: 0.14, dur: 0.5, gain: 0.05, wet: 0.3 })
      this._noise('answer', { at: 0.1, dur: 0.28, gain: 0.03, type: 'highpass', freq: 4200, wet: 0.3 })
    }
  }

  // 闯关成功上行、失败下行
  result(success) {
    this._gate('result', () => {
      this._stop('result')
      if (success) {
        const notes = [523.25, 659.25, 783.99, 1046.5]
        notes.forEach((freq, i) => {
          this._tone('result', { freq, at: i * 0.08, dur: 0.45, gain: 0.13, type: 'triangle', wet: 0.14 })
        })
        this._tone('result', { freq: 1567.98, at: 0.3, dur: 0.35, gain: 0.05, wet: 0.2 })
      } else {
        const notes = [392, 329.63, 261.63]
        notes.forEach((freq, i) => {
          this._tone('result', { freq, at: i * 0.13, dur: 0.5, gain: 0.12, type: 'triangle', wet: 0.08 })
        })
      }
    })
  }

  // 金币与经验入账：一个提示音（金币两声 + 经验滑音）
  reward() {
    this._gate('reward', () => {
      this._stop('reward')
      this._tone('reward', { freq: 2093, dur: 0.12, gain: 0.11 })
      this._tone('reward', { freq: 2637, at: 0.03, dur: 0.12, gain: 0.07 })
      this._tone('reward', { freq: 660, to: 990, at: 0.06, dur: 0.16, gain: 0.09, type: 'triangle' })
    })
  }

  achievement() {
    this._gate('achievement', () => {
      this._stop('achievement')
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]
      notes.forEach((freq, i) => {
        this._tone('achievement', { freq, at: i * 0.09, dur: 0.55, gain: 0.11, type: 'triangle', wet: 0.2 })
      })
      this._tone('achievement', { freq: 392, dur: 0.5, gain: 0.05, type: 'triangle', wet: 0.1 })
    })
  }

  // 抽卡：暴露给收集页，按稀有度逐级加厚
  card(rarity) {
    this._gate('card', () => {
      this._stop('card')
      const idx = CARD_ORDER.indexOf(String(rarity || '').toLowerCase())
      const tier = CARD_TIERS[idx < 0 ? 0 : idx]
      for (let i = 0; i < tier.notes; i++) {
        this._tone('card', {
          freq: tier.root * HARMONICS[i],
          at: i * 0.06,
          dur: tier.dur,
          gain: 0.15 - i * 0.012,
          type: i === 0 ? 'triangle' : 'sine',
          wet: tier.wet
        })
      }
      // 稀有度越高，叠加层数越多
      for (let i = 1; i < tier.layers; i++) {
        this._tone('card', {
          freq: tier.root * HARMONICS[i] * 2,
          at: 0.08 + i * 0.04,
          dur: tier.dur * 0.8,
          gain: 0.05,
          wet: tier.wet + 0.05
        })
      }
      if (idx >= 3) this._noise('card', { at: 0.06, dur: 0.2, gain: 0.025, type: 'highpass', freq: 5000, wet: 0.3 })
    })
  }

  // 设置页试听：调档位时给一次短提示
  preview() {
    this._gate('preview', () => {
      this._stop('preview')
      this._tone('preview', { freq: 880, dur: 0.14, gain: 0.14 })
      this._tone('preview', { freq: 1318.5, at: 0.06, dur: 0.16, gain: 0.09 })
    })
  }
}

function comboIndexOf(combo) {
  let idx = -1
  COMBO_TIERS.forEach((tier, i) => {
    if (combo >= tier.min) idx = i
  })
  return idx
}

export const sfx = new SfxEngine()

export const playAnswer = (isCorrect, combo) => sfx.answer(isCorrect, combo)
export const playResult = (success) => sfx.result(success)
export const playReward = () => sfx.reward()
export const playAchievement = () => sfx.achievement()
export const playCardReveal = (rarity) => sfx.card(rarity)
