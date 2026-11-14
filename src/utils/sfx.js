/**
 * 音频系统：事件音效 + 背景音乐，全部由 Web Audio 实时合成，0 音频资源。
 *
 * 1. 首次用户交互后才创建并解锁 AudioContext；之前调用一律静默返回。
 * 2. 音效按类别分声道，同类同一时刻只留一个实例；总线经总增益 + 限幅器后输出。
 * 3. BGM 两条（calm / rhythm），切场景交叉淡入淡出；长时间挂起后重建调度，避免双声部。
 * 4. 音效与 BGM 各自独立音量（0-100），写入设置层；系统"减少动态效果"不影响声音。
 */

import { dataManager } from './dataManager'

export const DEFAULT_SFX_VOLUME = 60
export const DEFAULT_BGM_VOLUME = 45

// 0-100 音量映射为增益：开方曲线让低档也有可闻度
const volGain = (v, max = 1) => {
  const n = Math.min(100, Math.max(0, Number(v) || 0))
  return Math.pow(n / 100, 1.3) * max
}

// 同类音效最小间隔（秒）：低于该间隔的重复触发直接丢弃，配合"打断上一声"双重防叠
const MIN_GAP = { answer: 0.05, result: 0.4, reward: 0.25, achievement: 0.6, card: 0.3, preview: 0.15 }

// BGM：calm 舒缓、rhythm 有节奏；单步时长为八分音符
const BGM_STEP = { calm: 60 / 56 / 2, rhythm: 60 / 108 / 2 }
const BGM_LOOP = { calm: 64, rhythm: 32 }
const CALM_CHORDS = [
  [57, 60, 64, 69],
  [53, 57, 60, 65],
  [48, 55, 60, 64],
  [55, 59, 62, 67]
]
const RHYTHM_ROOT = [45, 45, 41, 43]
const RHYTHM_ARP = [69, 72, 76, 74, 72, 69, 67, 64]
const midiToFreq = (n) => 440 * Math.pow(2, (n - 69) / 12)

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
    this.sfxBus = null
    this.bgmBus = null
    this.limiter = null
    this.reverb = null
    this.ready = false
    // 未解锁前一律不出声
    this.unlocked = false
    this.sfxVolume = DEFAULT_SFX_VOLUME
    this.bgmVolume = DEFAULT_BGM_VOLUME
    this.scene = this._routeScene()
    // 类别 -> 当前发声节点集合
    this.channels = new Map()
    // 类别 -> 类别增益节点（用于限幅/让位）
    this.groups = new Map()
    this.lastAt = {}
    this.bgm = { scene: null, gain: null, timer: null, nodes: new Set(), nextTime: 0, step: 0 }
    this.bgmDuckTimer = null
    this._loadPrefs()
    this._bindLifecycle()
  }

  // ===== 配置 =====

  _loadPrefs() {
    try {
      const saved = dataManager.loadSettings() || {}
      // 兼容 1.6.5 的档位字符串与总开关
      const legacy = { low: 32, medium: 60, high: 100 }
      let sfx = saved.sfxVolume
      if (typeof sfx === 'string') sfx = legacy[sfx]
      if (typeof sfx === 'number') this.sfxVolume = Math.min(100, Math.max(0, sfx))
      if (saved.sfxEnabled === false) this.sfxVolume = 0
      if (typeof saved.bgmVolume === 'number') {
        this.bgmVolume = Math.min(100, Math.max(0, saved.bgmVolume))
      }
    } catch (e) {
      // 设置层读取失败时保持默认，不影响其它功能
    }
  }

  configure(next) {
    if (!next) return
    if (typeof next.sfxVolume === 'number') this.sfxVolume = Math.min(100, Math.max(0, next.sfxVolume))
    if (typeof next.bgmVolume === 'number') this.bgmVolume = Math.min(100, Math.max(0, next.bgmVolume))
    if (next.scene) this.scene = next.scene
    if (this.ctx) {
      const t = this.ctx.currentTime
      try { this.sfxBus.gain.setTargetAtTime(this._sfxGain(), t, 0.03) } catch (e) {}
      this._applyBgmGain()
    }
    if (this.sfxVolume === 0) this.flushSfx()
    if (this.bgmVolume === 0) this._stopBgm(0.3)
    else if (this.unlocked) this._startBgm(this.scene)
  }

  _sfxGain() {
    return volGain(this.sfxVolume)
  }

  _bgmGain() {
    return volGain(this.bgmVolume, 0.55)
  }

  _applyBgmGain() {
    if (!this.ctx || !this.bgmBus) return
    // 音量档位作用在音乐总线上，场景增益只负责淡入淡出
    try { this.bgmBus.gain.setTargetAtTime(this._bgmGain(), this.ctx.currentTime, 0.06) } catch (e) {}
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
    // 页面切换：路由变化时收掉上一页未播完的反馈音，并让 BGM 场景跟随目标页面
    // 答题/冲刺类走 rhythm，其余（首页、图鉴、个人页、结算等）回落 calm
    try {
      const push = history.pushState.bind(history)
      const replace = history.replaceState.bind(history)
      history.pushState = (...args) => {
        this.flushSfx()
        const ret = push(...args)
        setTimeout(() => this._syncScene(), 0)
        return ret
      }
      history.replaceState = (...args) => {
        this.flushSfx()
        const ret = replace(...args)
        setTimeout(() => this._syncScene(), 0)
        return ret
      }
      window.addEventListener('popstate', () => {
        this.flushSfx()
        this._syncScene()
      })
      window.addEventListener('hashchange', () => {
        this.flushSfx()
        this._syncScene()
      })
    } catch (e) {}
    if (typeof uni !== 'undefined' && typeof uni.addInterceptor === 'function') {
      ;['navigateTo', 'redirectTo', 'reLaunch', 'switchTab', 'navigateBack'].forEach((api) => {
        try {
          uni.addInterceptor(api, {
            invoke: () => this.flushSfx(),
            complete: () => this._syncScene()
          })
        } catch (e) {}
      })
    }
  }

  // 当前路由对应的 BGM 场景：只有答题/冲刺页走 rhythm，其余一律 calm
  _routeScene() {
    try {
      const hash = (typeof location !== 'undefined' && location.hash) || ''
      return /\/packageQuiz\/(game|sprint)\//.test(hash) ? 'rhythm' : 'calm'
    } catch (e) {
      return 'calm'
    }
  }

  _syncScene() {
    const next = this._routeScene()
    this.scene = next
    if (this.unlocked) this.setScene(next)
  }

  _ensureCtx() {
    if (this.ready) return this.ctx
    if (typeof window === 'undefined') return null
    const Ctor = window.AudioContext || window.webkitAudioContext
    if (!Ctor) return null
    try {
      const ctx = new Ctor()
      // 总线路由：音效总线 + 音乐总线 -> 总增益 -> 限幅 -> 输出
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -6
      limiter.knee.value = 6
      limiter.ratio.value = 20
      limiter.attack.value = 0.002
      limiter.release.value = 0.15
      limiter.connect(ctx.destination)
      const master = ctx.createGain()
      master.gain.value = 1
      master.connect(limiter)
      const sfxBus = ctx.createGain()
      sfxBus.gain.value = this._sfxGain()
      sfxBus.connect(master)
      const bgmBus = ctx.createGain()
      bgmBus.gain.value = this._bgmGain()
      bgmBus.connect(master)
      const wet = ctx.createGain()
      wet.gain.value = 0.9
      const reverb = ctx.createConvolver()
      reverb.buffer = this._impulse(ctx, 1.6, 2.8)
      reverb.connect(wet)
      wet.connect(sfxBus)
      this.ctx = ctx
      this.master = master
      this.sfxBus = sfxBus
      this.bgmBus = bgmBus
      this.limiter = limiter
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
    const startBgm = () => {
      if (this.bgmVolume > 0) this._startBgm(this.scene)
    }
    if (ctx.state !== 'running') {
      try {
        const p = ctx.resume()
        if (p && typeof p.then === 'function') p.then(startBgm).catch(() => {})
        else startBgm()
      } catch (e) {
        // iOS 在非手势栈里 resume 会抛错，等下一次手势重试即可
      }
      return
    }
    // 首次解锁后起播当前场景的背景音乐
    startBgm()
  }

  onBackground() {
    this._stopAll()
    this._stopBgm(0.2)
    if (this.ctx && this.ctx.state === 'running') {
      try { this.ctx.suspend() } catch (e) {}
    }
  }

  onForeground() {
    if (!this.ctx) return
    // 回来重建调度：旧定时器与旧声部已清空，不会叠成两条
    const start = () => {
      if (this.unlocked && this.bgmVolume > 0) this._startBgm(this.scene)
    }
    if (this.ctx.state === 'suspended') {
      try {
        const p = this.ctx.resume()
        if (p && typeof p.then === 'function') p.then(start).catch(() => {})
        else start()
      } catch (e) {
        start()
      }
      return
    }
    start()
  }

  // 场景切换：calm（首页/静态页）/ rhythm（答题/闯关/冲刺）/ off
  setScene(name) {
    const next = name === 'rhythm' ? 'rhythm' : name === 'off' ? 'off' : 'calm'
    this.scene = next
    if (!this.unlocked) return
    if (next === 'off' || this.bgmVolume === 0) this._stopBgm(0.6)
    else this._startBgm(next)
  }

  // 页面切换时收掉上一页残留的音效（不动 BGM）
  flushSfx() {
    Array.from(this.channels.keys()).forEach((cat) => this._stop(cat, 0.04))
  }

  // ===== BGM 合成与交叉淡入淡出 =====

  _startBgm(name) {
    if (!this.ctx || !this.sfxOrBgmReady()) return
    if (this.bgm.scene === name && this.bgm.timer) return
    this._stopBgm(0.9, true)
    const gain = this.ctx.createGain()
    gain.gain.value = 0.0001
    gain.connect(this.bgmBus)
    const state = this.bgm
    state.scene = name
    state.gain = gain
    state.nodes = new Set()
    state.step = 0
    state.nextTime = this.ctx.currentTime + 0.08
    try {
      // 交叉淡入：线性上坡，与旧场景的线性下坡叠加后总响度基本不变
      const now = this.ctx.currentTime
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.linearRampToValueAtTime(1, now + 0.9)
    } catch (e) {}
    this._bgmTick()
    state.timer = setInterval(() => this._bgmTick(), 240)
  }

  sfxOrBgmReady() {
    return !!this.ctx && this.ctx.state === 'running'
  }

  _stopBgm(fade = 0.6, keepScene = false) {
    const state = this.bgm
    if (state.timer) {
      clearInterval(state.timer)
      state.timer = null
    }
    const oldGain = state.gain
    const oldNodes = state.nodes
    state.gain = null
    state.nodes = new Set()
    if (!keepScene) state.scene = null
    if (!this.ctx) return
    const t = this.ctx.currentTime
    if (oldGain) {
      try {
        oldGain.gain.cancelScheduledValues(t)
        oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), t)
        oldGain.gain.linearRampToValueAtTime(0.0001, t + fade)
      } catch (e) {}
    }
    oldNodes.forEach((node) => {
      try { node.stop(t + fade + 0.02) } catch (e) {}
    })
    if (oldGain) setTimeout(() => { try { oldGain.disconnect() } catch (e) {} }, Math.ceil((fade + 0.1) * 1000))
  }

  _bgmTick() {
    const ctx = this.ctx
    const state = this.bgm
    if (!ctx || !state.scene || ctx.state !== 'running') return
    const stepDur = BGM_STEP[state.scene]
    const loop = BGM_LOOP[state.scene]
    // 只提前 0.6 秒排期，切后台/挂起时丢失的量可控
    while (state.nextTime < ctx.currentTime + 0.6) {
      const step = state.step % loop
      if (state.scene === 'calm') this._calmStep(step, state.nextTime)
      else this._rhythmStep(step, state.nextTime)
      state.step = (state.step + 1) % loop
      state.nextTime += stepDur
    }
    // 清理已结束的节点引用，避免长时间播放内存增长
    state.nodes.forEach((node) => {
      if (node.__end && node.__end < ctx.currentTime - 1) state.nodes.delete(node)
    })
  }

  _bgmTone(freq, at, dur, gainValue, type = 'sine', cutoff = 0, sustain = false) {
    const ctx = this.ctx
    try {
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(freq, at)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, at)
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainValue), at + 0.04)
      if (sustain) {
        // 长音铺底：保持段不做指数衰减，抬持续响度而不是峰值
        g.gain.setValueAtTime(Math.max(0.0001, gainValue), at + dur * 0.72)
      }
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
      let head = osc
      if (cutoff) {
        const f = ctx.createBiquadFilter()
        f.type = 'lowpass'
        f.frequency.setValueAtTime(cutoff, at)
        head.connect(f)
        head = f
      }
      head.connect(g)
      g.connect(this.bgm.gain)
      osc.start(at)
      osc.stop(at + dur + 0.02)
      osc.__end = at + dur
      this.bgm.nodes.add(osc)
    } catch (e) {}
  }

  _calmStep(step, at) {
    // 16 步一小节，4 小节一循环：长音铺底 + 分解和弦 + 稀疏旋律
    const bar = Math.floor(step / 16) % 4
    const chord = CALM_CHORDS[bar]
    if (step % 16 === 0) {
      chord.slice(0, 3).forEach((n, i) => {
        // 铺底音持续整小节，填满间隙，抬的是持续响度而不是单点峰值
        this._bgmTone(midiToFreq(n - 12), at + i * 0.02, 8.2, 0.018, 'triangle', 700, true)
      })
    }
    if (step % 2 === 0) {
      const note = chord[(step / 2) % chord.length]
      this._bgmTone(midiToFreq(note + 12), at, 0.9, 0.05, 'sine', 1800)
    }
    if (step % 8 === 4) {
      this._bgmTone(midiToFreq(chord[3] + 12), at, 1.4, 0.032, 'sine', 2200)
    }
  }

  _rhythmStep(step, at) {
    // 8 步一小节：软底鼓 + 长音贝斯 + 八分分解和弦 + 轻气声
    const bar = Math.floor(step / 8) % 4
    const root = RHYTHM_ROOT[bar]
    if (step % 8 === 0) {
      this._bgmTone(midiToFreq(root - 12), at, 0.5, 0.028, 'sine', 300, true)
      this._bgmTone(midiToFreq(root), at, 0.45, 0.03, 'triangle', 500, true)
    }
    if (step % 8 === 4) this._bgmTone(midiToFreq(root - 5), at, 0.4, 0.026, 'sine', 400, true)
    this._bgmTone(midiToFreq(RHYTHM_ARP[step % 8] - 12), at, 0.35, 0.045, 'triangle', 1600)
    this._bgmNoise(at, step % 2 === 0 ? 0.014 : 0.007, 9000)
  }

  _bgmNoise(at, gainValue, freq) {
    const ctx = this.ctx
    try {
      // 复用同一段噪声缓冲，避免低端机高频分配
      if (!this._noiseBuf) {
        const len = Math.max(1, Math.floor(ctx.sampleRate * 0.05))
        this._noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate)
        const data = this._noiseBuf.getChannelData(0)
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
      }
      const src = ctx.createBufferSource()
      src.buffer = this._noiseBuf
      const f = ctx.createBiquadFilter()
      f.type = 'highpass'
      f.frequency.value = freq
      const g = ctx.createGain()
      // 先把新增益节点压到 0，避免默认 1 在首个渲染采样漏出，形成单采样爆点
      g.gain.value = 0
      g.gain.setValueAtTime(gainValue, at)
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05)
      src.connect(f)
      f.connect(g)
      g.connect(this.bgm.gain)
      src.start(at)
      src.stop(at + 0.06)
      src.__end = at + 0.06
      this.bgm.nodes.add(src)
    } catch (e) {}
  }

  // 答题时轻压 BGM，保证反馈音不被垫底音乐盖住
  _duckBgm() {
    if (!this.ctx || !this.bgm.gain || !this.bgm.timer) return
    const t = this.ctx.currentTime
    try {
      this.bgm.gain.gain.cancelScheduledValues(t)
      this.bgm.gain.gain.setTargetAtTime(0.7, t, 0.03)
    } catch (e) {}
    if (this.bgmDuckTimer) clearTimeout(this.bgmDuckTimer)
    this.bgmDuckTimer = setTimeout(() => {
      this.bgmDuckTimer = null
      if (!this.ctx || !this.bgm.gain) return
      try { this.bgm.gain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.06) } catch (e) {}
    }, 320)
  }

  // 高优先级音效（12 连以上、史诗以上抽卡）让其它类别短暂让位，避免糊成一片
  _duckOthers(keepCat, factor, holdMs) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.groups.forEach((group, cat) => {
      if (cat === keepCat) return
      try {
        group.gain.cancelScheduledValues(t)
        group.gain.setTargetAtTime(factor, t, 0.02)
      } catch (e) {}
      const timers = this._groupTimers || (this._groupTimers = new Map())
      const old = timers.get(cat)
      if (old) clearTimeout(old)
      timers.set(cat, setTimeout(() => {
        timers.delete(cat)
        if (!this.ctx) return
        try { group.gain.setTargetAtTime(1, this.ctx.currentTime, 0.08) } catch (e) {}
      }, holdMs))
    })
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
    if (this.sfxVolume <= 0 || !this.unlocked) return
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
    if (this._groupTimers) {
      this._groupTimers.forEach((id) => clearTimeout(id))
      this._groupTimers.clear()
    }
    this.groups.forEach((group) => {
      try { group.gain.value = 1 } catch (e) {}
    })
  }

  // 类别增益节点：音效路由到各自类别，再汇入音效总线
  _group(cat) {
    let group = this.groups.get(cat)
    if (!group && this.ctx) {
      group = this.ctx.createGain()
      group.gain.value = 1
      group.connect(this.sfxBus)
      this.groups.set(cat, group)
    }
    return group || this.sfxBus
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
      g.connect(this._group(cat))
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
      g.connect(this._group(cat))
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
      this._duckBgm()
      this._stop('answer')
      if (isCorrect) {
        const tier = comboIndexOf(combo)
        if (tier >= 0) {
          this._combo(tier)
          // 12 连以上给最高优先级，其它类别短暂让位
          if (tier >= 3) this._duckOthers('answer', 0.45, 950)
        } else {
          this._correct()
        }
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
      // 史诗以上抽卡与高段位连击同级，避免两片大音效糊在一起
      if (idx >= 2) this._duckOthers('card', 0.45, 800)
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
export const setBgmScene = (name) => sfx.setScene(name)
export const flushSfx = () => sfx.flushSfx()
export const configureAudio = (cfg) => sfx.configure(cfg)
