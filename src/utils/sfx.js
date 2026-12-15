/**
 * 音频系统：真实音频资源（事件音效 + 两段循环 BGM），全部随包本地化，不依赖网络。
 *
 * 资源：
 * - 音效 static/audio/sfx/*.m4a，AAC 单声道/双声道短音
 * - BGM   static/audio/bgm/lofi.m4a（平时）、bell.m4a（答题，李斯特《钟》），AudioBufferSourceNode 循环
 * 来源与许可见 static/audio/bgm/SOURCES.txt 与 reports/dev/20261130_apk_trim_audio.md。
 *
 * 保留原有行为：
 * 1. 首次用户交互后才创建并解锁 AudioContext；之前调用一律静默返回。
 * 2. 音效按类别分声道，同类同一时刻只留一个实例；页面切换收掉残留音效。
 * 3. BGM 两条（lofi 平时 / bell 答题），切场景交叉淡入淡出；切后台暂停（记住播放位置），
 *    回前台从暂停点续播。H5 靠 visibilitychange，Capacitor 壳靠 appStateChange，
 *    小程序靠 App.vue 的 onHide/onShow。
 * 4. 音效与 BGM 各自独立音量（0-100），0 即静音；系统"减少动态效果"不影响声音。
 * 5. 低端机降级：不做混响卷积、限制同类并发声部、BGM 按场景懒加载。
 */

import { dataManager } from './dataManager'
import { getAudioOverride, onContentChanged } from './appUpdate/contentStore'

export const DEFAULT_SFX_VOLUME = 60
export const DEFAULT_BGM_VOLUME = 45

// 0-100 音量映射为增益：开方曲线让低档也有可闻度
const volGain = (v, max = 1) => {
  const n = Math.min(100, Math.max(0, Number(v) || 0))
  return Math.pow(n / 100, 1.3) * max
}

// 同类音效最小间隔（秒）：低于该间隔的重复触发直接丢弃，避免糊成一片
const MIN_GAP = { answer: 0.05, result: 0.4, reward: 0.25, achievement: 0.6, card: 0.3, preview: 0.15 }

/** data URI（audio/base64）转 ArrayBuffer；环境不支持 atob 时返回 null */
function dataUriToArrayBuffer(uri) {
  try {
    if (typeof atob !== 'function') return null
    const comma = uri.indexOf(',')
    if (comma < 0) return null
    const bin = atob(uri.slice(comma + 1))
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return bytes.buffer
  } catch (e) {
    return null
  }
}

const AUDIO_ROOT = 'static/audio'
const SFX_SRC = {
  correct: `${AUDIO_ROOT}/sfx/correct.m4a`,
  wrong: `${AUDIO_ROOT}/sfx/wrong.m4a`,
  combo: `${AUDIO_ROOT}/sfx/combo.m4a`,
  sparkle: `${AUDIO_ROOT}/sfx/sparkle.m4a`,
  break: `${AUDIO_ROOT}/sfx/break.m4a`,
  success: `${AUDIO_ROOT}/sfx/success.m4a`,
  fail: `${AUDIO_ROOT}/sfx/fail.m4a`,
  reward: `${AUDIO_ROOT}/sfx/reward.m4a`,
  achievement: `${AUDIO_ROOT}/sfx/achievement.m4a`,
  card: `${AUDIO_ROOT}/sfx/card.m4a`,
  preview: `${AUDIO_ROOT}/sfx/preview.m4a`
}
const BGM_SRC = {
  lofi: `${AUDIO_ROOT}/bgm/lofi.m4a`,
  bell: `${AUDIO_ROOT}/bgm/bell.m4a`
}
// 场景增益：答题曲（《钟》）比平时低约 9dB，避免盖住反馈音
const BGM_SCENE_GAIN = { lofi: 1, bell: 0.35 }

const BGM_FADE = 0.9
// 回前台续播：短淡入即可，太长会让人以为从头开始
const BGM_RESUME_FADE = 0.2
const DUCK_LEVEL = 0.7
// 无缝循环：低于 -60dB（相对峰值）视为静音/编码补白；接缝做 80ms 等功率交叉淡化
const LOOP_SILENCE_DB = -60
const LOOP_CROSSFADE = 0.08

// 和声层相对增益；层数越多，单层越低，总功率保持恒定
const REL_LAYERS = [1, 0.72, 0.6, 0.5, 0.42]
// 大三和弦音程：根音、大三度、纯五度、八度、九度
const HARMONICS = [1, 1.2599, 1.4983, 2, 2.5198]

// 连击段位：min 为触发连击数，rootRate 逐段上行，layers 逐段加一层
const COMBO_TIERS = [
  { min: 3, rootRate: 1, layers: 1, gain: 0.34, wet: 0.05 },
  { min: 5, rootRate: 1.0595, layers: 2, gain: 0.3, wet: 0.1 },
  { min: 8, rootRate: 1.1225, layers: 3, gain: 0.27, wet: 0.14 },
  { min: 12, rootRate: 1.1892, layers: 4, gain: 0.24, wet: 0.19 },
  { min: 20, rootRate: 1.2599, layers: 5, gain: 0.22, wet: 0.24 }
]

// 抽卡稀有度：普通 → 神话逐级加厚（音数、层数、混响同时增加）
const CARD_ORDER = ['common', 'rare', 'epic', 'legendary', 'mythic']
const CARD_TIERS = [
  { notes: 1, layers: 0, rootRate: 1, gain: 0.3, wet: 0.05 },
  { notes: 2, layers: 1, rootRate: 1.0595, gain: 0.28, wet: 0.1 },
  { notes: 3, layers: 2, rootRate: 1.1225, gain: 0.25, wet: 0.15 },
  { notes: 4, layers: 3, rootRate: 1.1892, gain: 0.22, wet: 0.21 },
  { notes: 5, layers: 4, rootRate: 1.2599, gain: 0.2, wet: 0.27 }
]

const nowSec = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()) / 1000

class SfxEngine {
  constructor() {
    this.ctx = null
    this.master = null
    this.sfxBus = null
    this.bgmBus = null
    this.duckGain = null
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
    // 资源缓存：key -> AudioBuffer | null（null 表示加载失败，保持静默降级）
    this.sfxBuffers = {}
    this.bgmBuffers = {}
    this.loads = new Map()
    // offset/startedAt 用于记录播放位置：暂停时算出 offset，恢复时从该点续播
    this.bgm = {
      name: null,
      source: null,
      gain: null,
      token: 0,
      loadingName: null,
      offset: 0,
      startedAt: 0,
      paused: false,
      pausedName: null
    }
    this.bgmDuckTimer = null
    // 前后台状态：切后台后禁止任何声部起播，回前台统一恢复
    this.backgrounded = false
    // Capacitor 原生前后台（null 表示当前平台没有该信号）；有原生信号时以它为准
    this.nativeActive = null
    this.lowEnd = this._detectLowEnd()
    this._loadPrefs()
    this._bindLifecycle()
  }

  // ===== 配置 =====

  _detectLowEnd() {
    try {
      const nav = typeof navigator !== 'undefined' ? navigator : {}
      const cores = Number(nav.hardwareConcurrency) || 8
      const mem = Number(nav.deviceMemory) || 4
      return cores <= 4 || mem <= 2
    } catch (e) {
      return false
    }
  }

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
      // 1.6.5 的总开关关闭时，BGM 也必须一起静音，不能回落到新默认值
      if (saved.sfxEnabled === false) this.bgmVolume = 0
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
    if (this.sfxVolume === 0) {
      this.flushSfx()
    }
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
    // H5 / PWA：标签页切走、切到其它应用、熄屏都会让 document 变 hidden
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.onBackground()
      else this.onForeground()
    })
    // Capacitor 套壳：部分 Android WebView 不派发 visibilitychange，补原生 App 前后台事件
    // #ifdef H5
    try {
      import('./nativeShell.js').then(({ isNativeShell, onAppStateChange }) => {
        if (!isNativeShell()) return
        onAppStateChange((active) => {
          this.nativeActive = !!active
          if (active) this.onForeground(true)
          else this.onBackground()
        })
      }).catch(() => { /* 插件缺失时退回 visibilitychange */ })
    } catch (e) {}
    // #endif
    // 页面切换：路由变化时收掉上一页未播完的反馈音，并让 BGM 场景跟随目标页面
    // 答题/冲刺类走 bell（《钟》），其余（首页、图鉴、个人页、结算等）回落 lofi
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

  // 当前路由对应的 BGM 场景：只有答题/冲刺页走 bell，其余一律 lofi
  _routeScene() {
    try {
      const hash = (typeof location !== 'undefined' && location.hash) || ''
      return /\/packageQuiz\/(game|sprint)\//.test(hash) ? 'bell' : 'lofi'
    } catch (e) {
      return 'lofi'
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
      // 答题时压低 BGM 用独立节点，避免和场景淡入淡出抢同一条增益曲线
      const duckGain = ctx.createGain()
      duckGain.gain.value = 1
      duckGain.connect(bgmBus)
      this.ctx = ctx
      this.master = master
      this.sfxBus = sfxBus
      this.bgmBus = bgmBus
      this.duckGain = duckGain
      this.limiter = limiter
      // 低端机不做卷积混响，省一次长脉冲卷积与内存
      if (!this.lowEnd) {
        const wet = ctx.createGain()
        wet.gain.value = 0.9
        const reverb = ctx.createConvolver()
        reverb.buffer = this._impulse(ctx, 1.6, 2.8)
        reverb.connect(wet)
        wet.connect(sfxBus)
        this.reverb = reverb
      }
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
    this._preloadSfx()
    // 后台里不恢复上下文、不起播，避免把声音带回前台；回前台由 onForeground 统一续播
    if (this._isBackground()) return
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
    startBgm()
  }

  // 判定是否处于不可见状态：backgrounded 由前后台事件维护，
  // document 兜底 H5 上页面 onHide 早于前后台事件到达的顺序问题
  _isBackground() {
    if (this.backgrounded) return true
    // 原生明确报「active」时以原生为准，不受 WebView 里可能滞后的 visibilityState 影响
    if (this.nativeActive === true) return false
    try {
      return typeof document !== 'undefined' && document.visibilityState === 'hidden'
    } catch (e) {
      return false
    }
  }

  _isForeground() {
    if (this.nativeActive === true) return true
    try {
      return typeof document === 'undefined' || document.visibilityState !== 'hidden'
    } catch (e) {
      return true
    }
  }

  // 立即停掉一条 BGM 声部（不排淡出：上下文随后会被 suspend，淡出不会再执行）
  _killBgm(old) {
    if (!old) return
    try { old.source.stop() } catch (e) {}
    try { old.source.disconnect() } catch (e) {}
    try { old.gain.disconnect() } catch (e) {}
  }

  // 当前播放位置（秒）：无缝循环缓冲本身可整段循环，位置对时长取模即可
  _bgmPosition() {
    const state = this.bgm
    const buf = state.source && state.source.buffer
    const dur = buf && buf.duration ? buf.duration : 0
    if (!state.source || !dur || !this.ctx) return Math.max(0, Number(state.offset) || 0)
    const played = (Number(state.offset) || 0) + Math.max(0, this.ctx.currentTime - state.startedAt)
    return played % dur
  }

  // 暂停 BGM：记下播放位置后立即停声部，回前台据此续播
  _pauseBgm() {
    const state = this.bgm
    const offset = this._bgmPosition()
    const name = state.name
    const had = !!(state.source || state.loadingName)
    // 让在途的加载回调作废，避免后台里又把声音起起来
    state.token += 1
    state.loadingName = null
    const old = state.source ? { source: state.source, gain: state.gain } : null
    state.source = null
    state.gain = null
    if (had && name) {
      state.paused = true
      state.pausedName = name
      state.offset = offset
    }
    this._killBgm(old)
  }

  onBackground() {
    if (this.backgrounded) return
    this.backgrounded = true
    // 音效立即收干净：不能等 suspend 之后才淡出，否则回前台会再冒一声
    this._stopAll(true)
    this._pauseBgm()
    if (this.ctx && this.ctx.state === 'running') {
      try { this.ctx.suspend() } catch (e) {}
    }
  }

  // force：原生 App 已明确上报 active 时跳过 document 可见性判断
  onForeground(force = false) {
    if (!this.ctx) {
      this.backgrounded = false
      return
    }
    // 页面仍不可见、原生也没报 active 时先不恢复，交给随后的可见性事件
    if (!force && !this._isForeground()) return
    this.backgrounded = false
    // 回来重建调度：旧声部已清空，_startBgm 内部还有同名守卫，不会叠成两条
    const start = () => {
      if (!this.unlocked || this.bgmVolume === 0) return
      // 后台里被压低的伴奏增益恢复正常，避免续播时一直闷着
      this._releaseDuck()
      // offset 传 null：同名场景从暂停点续播，换场景则从头开始
      this._startBgm(this.scene, null, BGM_RESUME_FADE)
    }
    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      try {
        const p = this.ctx.resume()
        if (p && typeof p.then === 'function') p.then(start).catch(() => {
          start()
        })
        else start()
      } catch (e) {
        start()
      }
      return
    }
    start()
  }

  // 场景切换：lofi（首页/静态页）/ bell（答题/闯关/冲刺）/ off
  setScene(name) {
    const next = name === 'bell' ? 'bell' : name === 'off' ? 'off' : 'lofi'
    // 后台期间页面 onHide 也会切 lofi：此时只保留原场景，回前台才能从原进度续上
    if (next !== 'off' && this._isBackground()) return
    this.scene = next
    if (!this.unlocked) return
    if (next === 'off' || this.bgmVolume === 0) this._stopBgm(0.6)
    else this._startBgm(next)
  }

  // 页面切换时收掉上一页残留的音效（不动 BGM）
  flushSfx() {
    Array.from(this.channels.keys()).forEach((cat) => this._stop(cat, 0.04))
  }

  // ===== 资源加载 =====

  _resolve(url) {
    try {
      const base = (typeof document !== 'undefined' && document.baseURI) ||
        (typeof location !== 'undefined' ? location.href : '')
      return new URL(url, base).href
    } catch (e) {
      return url
    }
  }

  _decode(arrayBuffer) {
    const ctx = this.ctx
    return new Promise((resolve) => {
      if (!ctx) return resolve(null)
      let done = false
      const ok = (buf) => {
        if (done) return
        done = true
        resolve(buf || null)
      }
      const fail = () => {
        if (done) return
        done = true
        resolve(null)
      }
      try {
        const p = ctx.decodeAudioData(arrayBuffer, ok, fail)
        if (p && typeof p.then === 'function') p.then(ok, fail)
      } catch (e) {
        fail()
      }
    })
  }

  _loadBuffer(cacheKey, url) {
    if (this.loads.has(cacheKey)) return this.loads.get(cacheKey)
    const p = (async () => {
      try {
        // 内容包有该音效的覆盖时优先用覆盖；覆盖损坏解不出声时继续回落内置资源
        const override = await getAudioOverride(url)
        if (override) {
          const data = dataUriToArrayBuffer(override)
          if (data) {
            const decoded = await this._decode(data)
            if (decoded) return decoded
          }
        }
        if (typeof fetch !== 'function') return null
        const res = await fetch(this._resolve(url), { cache: 'force-cache' })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.arrayBuffer()
        return await this._decode(data)
      } catch (e) {
        // 资源缺失/解码失败时保持静默，不阻断答题主流程
        return null
      }
    })()
    this.loads.set(cacheKey, p)
    return p
  }

  _preloadSfx() {
    if (!this.ctx) return
    Object.keys(SFX_SRC).forEach((key) => {
      if (key in this.sfxBuffers) return
      this._loadSfx(key)
    })
  }

  _loadSfx(key) {
    if (key in this.sfxBuffers) return Promise.resolve(this.sfxBuffers[key])
    return this._loadBuffer(`sfx:${key}`, SFX_SRC[key]).then((buf) => {
      this.sfxBuffers[key] = buf
      return buf
    })
  }

  _loadBgm(name) {
    if (name in this.bgmBuffers) return Promise.resolve(this.bgmBuffers[name])
    return this._loadBuffer(`bgm:${name}`, BGM_SRC[name]).then((buf) => {
      // 解码结果先裁掉首尾静音/编码补白并做接缝交叉淡化，再缓存成可直接整段循环的缓冲
      const loopBuf = this._makeSeamlessLoop(buf)
      this.bgmBuffers[name] = loopBuf
      return loopBuf
    })
  }

  /**
   * 生成无缝循环缓冲：
   * 1. 从首尾剥掉低于阈值的样本（AAC 编码器预热/补白、源文件自带静音）；
   * 2. 取尾部 fade 段等功率交叉淡入头部，丢弃原尾部，使循环点两侧样本首尾相接。
   * 代价：接缝处约 80ms 的尾部余音与开头重叠，开头强拍会被轻微压暗（不会出现静音或爆音）。
   */
  _makeSeamlessLoop(buf) {
    if (!buf || !this.ctx) return buf
    const len = buf.length
    const sr = buf.sampleRate
    const chCount = buf.numberOfChannels
    if (!len || !sr || !chCount) return buf

    const chans = []
    let peak = 0
    for (let c = 0; c < chCount; c++) {
      const data = buf.getChannelData(c)
      chans.push(data)
      for (let i = 0; i < len; i++) {
        const v = data[i] < 0 ? -data[i] : data[i]
        if (v > peak) peak = v
      }
    }
    // 全静音或解码异常：保持原样，不做无意义的裁剪
    if (peak < 1e-4) return buf

    const th = Math.max(peak * Math.pow(10, LOOP_SILENCE_DB / 20), 1e-4)
    const loudAt = (i) => {
      for (let c = 0; c < chCount; c++) {
        const v = chans[c][i]
        if (v > th || v < -th) return true
      }
      return false
    }
    let head = 0
    while (head < len && !loudAt(head)) head++
    let tail = len - 1
    while (tail > head && !loudAt(tail)) tail--
    const content = tail - head + 1
    if (content <= 0) return buf

    const fade = Math.min(Math.round(LOOP_CROSSFADE * sr), Math.floor(content / 4))
    // 内容太短（异常音频）：只裁剪静音，不做交叉
    if (fade < 32) {
      const plain = this.ctx.createBuffer(chCount, content, sr)
      for (let c = 0; c < chCount; c++) {
        plain.getChannelData(c).set(chans[c].subarray(head, head + content))
      }
      return plain
    }

    const outLen = content - fade
    const out = this.ctx.createBuffer(chCount, outLen, sr)
    const halfPi = Math.PI / 2
    for (let c = 0; c < chCount; c++) {
      const src = chans[c]
      const dst = out.getChannelData(c)
      dst.set(src.subarray(head, head + outLen))
      for (let i = 0; i < fade; i++) {
        const w = Math.sin((i / fade) * halfPi)
        // 尾段权重 cos 从 1 衰减到 0，头部权重 sin 从 0 升到 1，功率恒定
        dst[i] = src[head + i] * w + src[head + outLen + i] * Math.cos((i / fade) * halfPi)
      }
    }
    return out
  }

  // ===== BGM 循环与交叉淡入淡出 =====

  /**
   * 起播 BGM。
   * @param {string} name lofi | bell
   * @param {number|null} offset 指定起播位置（秒）；传 null 表示同名暂停则从暂停点续播
   * @param {number} fadeIn 淡入时长：切场景用 BGM_FADE，回前台续播用 BGM_RESUME_FADE
   */
  _startBgm(name, offset = null, fadeIn = BGM_FADE) {
    const ctx = this.ctx
    if (!ctx || !this.unlocked || this.bgmVolume === 0) return
    if (name !== 'lofi' && name !== 'bell') return
    const sceneGain = BGM_SCENE_GAIN[name] || 1
    // 后台期间任何入口都不起播，回前台由 onForeground 统一续播
    if (this._isBackground()) return
    const state = this.bgm
    if (state.name === name && (state.source || state.loadingName === name)) return
    // 上下文刚恢复时 state 可能还没切到 running：等恢复完成后再起播
    if (ctx.state !== 'running') {
      try {
        const p = ctx.resume()
        if (p && typeof p.then === 'function') p.then(() => this._startBgm(name, offset, fadeIn)).catch(() => {})
      } catch (e) {}
      return
    }
    // 续播位置：调用方显式指定的优先；未指定且是同名暂停场景时取暂停点
    let startAt = offset == null ? 0 : Math.max(0, Number(offset) || 0)
    if (offset == null && state.paused && state.pausedName === name) {
      startAt = Math.max(0, Number(state.offset) || 0)
    }
    const token = ++state.token
    const old = state.source ? { source: state.source, gain: state.gain } : null
    state.name = name
    state.source = null
    state.gain = null
    state.loadingName = name
    if (old) this._fadeOutBgm(old, BGM_FADE)
    this._loadBgm(name).then((buf) => {
      if (token !== state.token || state.name !== name) return
      state.loadingName = null
      if (!buf || !this.ctx || this.ctx.state !== 'running' || state.source) return
      try {
        const gain = this.ctx.createGain()
        const now = this.ctx.currentTime
        const fade = Math.max(0.05, Number(fadeIn) || BGM_FADE)
        const dur = buf.duration || 0
        const startOffset = dur > 0 ? startAt % dur : 0
        gain.gain.setValueAtTime(0.0001, now)
        gain.gain.linearRampToValueAtTime(sceneGain, now + fade)
        const src = this.ctx.createBufferSource()
        src.buffer = buf
        src.loop = true
        src.connect(gain)
        gain.connect(this.duckGain)
        src.start(0, startOffset)
        state.source = src
        state.gain = gain
        // 记录起点，暂停时用 currentTime - startedAt 算出真实播放位置
        state.offset = startOffset
        state.startedAt = now
        state.paused = false
        state.pausedName = null
      } catch (e) {}
    })
  }

  _fadeOutBgm(old, fade) {
    if (!this.ctx || !old) return
    const t = this.ctx.currentTime
    try {
      old.gain.gain.cancelScheduledValues(t)
      old.gain.gain.setValueAtTime(Math.max(0.0001, old.gain.gain.value), t)
      old.gain.gain.linearRampToValueAtTime(0.0001, t + fade)
    } catch (e) {}
    try { old.source.stop(t + fade + 0.02) } catch (e) {}
    setTimeout(() => {
      try { old.source.disconnect() } catch (e) {}
      try { old.gain.disconnect() } catch (e) {}
    }, Math.ceil((fade + 0.1) * 1000))
  }

  _stopBgm(fade = 0.6, keepScene = false) {
    const state = this.bgm
    state.token += 1
    state.loadingName = null
    const old = state.source ? { source: state.source, gain: state.gain } : null
    state.source = null
    state.gain = null
    // 主动停止（静音/关闭场景）时丢弃暂停位置，避免回前台又续上
    state.paused = false
    state.pausedName = null
    state.offset = 0
    state.startedAt = 0
    if (!keepScene) state.name = null
    if (old) this._fadeOutBgm(old, fade)
  }

  // 答题时轻压 BGM，保证反馈音不被垫底音乐盖住
  _duckBgm() {
    if (!this.ctx || !this.duckGain || !this.bgm.source) return
    const t = this.ctx.currentTime
    try {
      this.duckGain.gain.cancelScheduledValues(t)
      this.duckGain.gain.setTargetAtTime(DUCK_LEVEL, t, 0.03)
    } catch (e) {}
    if (this.bgmDuckTimer) clearTimeout(this.bgmDuckTimer)
    this.bgmDuckTimer = setTimeout(() => {
      this.bgmDuckTimer = null
      if (!this.ctx || !this.duckGain) return
      try { this.duckGain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.06) } catch (e) {}
    }, 320)
  }

  _releaseDuck() {
    if (!this.ctx || !this.duckGain) return
    if (this.bgmDuckTimer) {
      clearTimeout(this.bgmDuckTimer)
      this.bgmDuckTimer = null
    }
    try { this.duckGain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.08) } catch (e) {}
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
    // 后台里不补播任何反馈音（页面状态仍可能在后台推进）
    if (this._isBackground()) return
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
  // 停掉某类的全部在响节点；fade <= 0 表示立即停（切后台用，淡出在 suspend 后不会执行）
  _stop(cat, fade = 0.015) {
    const entry = this.channels.get(cat)
    if (!entry) return
    this.channels.delete(cat)
    const ctx = this.ctx
    if (!ctx) return
    const t = ctx.currentTime
    entry.forEach(({ node, gain }) => {
      if (fade <= 0) {
        try { node.stop() } catch (e) {}
        try { node.disconnect() } catch (e) {}
        try { gain.disconnect() } catch (e) {}
        return
      }
      try {
        gain.gain.cancelScheduledValues(t)
        const v = Math.max(0.0001, gain.gain.value)
        gain.gain.setValueAtTime(v, t)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + fade)
      } catch (e) {}
      try { node.stop(t + fade + 0.005) } catch (e) {}
    })
  }

  _stopAll(immediate = false) {
    Array.from(this.channels.keys()).forEach((cat) => this._stop(cat, immediate ? 0 : 0.01))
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

  // 播放一段真实音频：rate 做音高变化，when 做层间错开，wet 走混响
  _playBuffer(key, opt = {}) {
    const ctx = this.ctx
    if (!ctx || !this.unlocked) return
    const buffer = this.sfxBuffers[key]
    if (!buffer) {
      // 首次触发时可能还在解码：先记下，下一次就能出声
      this._loadSfx(key)
      return
    }
    const cat = opt.cat || 'answer'
    if (this.lowEnd) {
      const active = this.channels.get(cat)
      if (active && active.size >= 3) return
    }
    const rate = Math.max(0.25, Math.min(4, Number(opt.rate) || 1))
    const when = ctx.currentTime + Math.max(0, Number(opt.when) || 0)
    const gainValue = opt.gain == null ? 0.3 : opt.gain
    try {
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.playbackRate.value = rate
      const g = ctx.createGain()
      g.gain.value = gainValue
      src.connect(g)
      g.connect(this._group(cat))
      if (opt.wet > 0 && this.reverb) {
        const send = ctx.createGain()
        send.gain.value = opt.wet
        g.connect(send)
        send.connect(this.reverb)
      }
      src.start(when)
      src.stop(when + buffer.duration / rate + 0.02)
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
          this._playBuffer('correct', { cat: 'answer', gain: 0.32 })
          this._playBuffer('sparkle', { cat: 'answer', rate: 1.5, when: 0.055, gain: 0.12 })
        }
      } else if (combo >= 3) {
        // 连击中断：下行收束音，顺带表达答错
        this._break()
      } else {
        this._wrong()
      }
    })
  }

  _wrong() {
    this._playBuffer('wrong', { cat: 'answer', gain: 0.34 })
  }

  _break() {
    this._playBuffer('break', { cat: 'answer', gain: 0.3 })
    this._playBuffer('wrong', { cat: 'answer', rate: 0.8, when: 0.1, gain: 0.22 })
  }

  _combo(tierIdx) {
    const tier = COMBO_TIERS[tierIdx]
    const layers = tier.layers
    const rel = REL_LAYERS.slice(0, layers)
    // 功率归一：层数增加时单层增益下降，总响度基本不变
    const sumSq = rel.reduce((sum, v) => sum + v * v, 0)
    const peak = tier.gain / Math.sqrt(sumSq)
    for (let i = 0; i < layers; i++) {
      this._playBuffer('combo', {
        cat: 'answer',
        rate: tier.rootRate * HARMONICS[i],
        // 层间错开 40ms：20 连的最后一层在 1 秒内收尾
        when: i * 0.04,
        gain: peak * rel[i],
        wet: tier.wet
      })
    }
    if (tierIdx >= COMBO_TIERS.length - 1) {
      // 20 连高潮：高八度微光，只加亮度不加响度
      this._playBuffer('sparkle', { cat: 'answer', rate: 4, when: 0.14, gain: 0.08, wet: 0.3 })
    }
  }

  // 闯关成功上行、失败下行
  result(success) {
    this._gate('result', () => {
      this._stop('result')
      if (success) {
        this._playBuffer('success', { cat: 'result', gain: 0.32 })
        this._playBuffer('correct', { cat: 'result', rate: 1.26, when: 0.1, gain: 0.2 })
        this._playBuffer('sparkle', { cat: 'result', rate: 1.5, when: 0.2, gain: 0.14, wet: 0.15 })
      } else {
        this._playBuffer('fail', { cat: 'result', gain: 0.32 })
        this._playBuffer('wrong', { cat: 'result', rate: 0.8, when: 0.12, gain: 0.2 })
      }
    })
  }

  // 金币与经验入账：一个提示音（金币两声 + 高音闪光）
  reward() {
    this._gate('reward', () => {
      this._stop('reward')
      this._playBuffer('reward', { cat: 'reward', rate: 1.6, gain: 0.34 })
      this._playBuffer('reward', { cat: 'reward', rate: 2, when: 0.07, gain: 0.2 })
      this._playBuffer('sparkle', { cat: 'reward', rate: 2, when: 0.03, gain: 0.1 })
    })
  }

  achievement() {
    this._gate('achievement', () => {
      this._stop('achievement')
      this._playBuffer('achievement', { cat: 'achievement', gain: 0.3, wet: 0.1 })
      this._playBuffer('sparkle', { cat: 'achievement', rate: 1.5, when: 0.2, gain: 0.1, wet: 0.2 })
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
        this._playBuffer('card', {
          cat: 'card',
          rate: tier.rootRate * HARMONICS[i],
          when: i * 0.06,
          gain: tier.gain - i * 0.02,
          wet: tier.wet
        })
      }
      // 稀有度越高，叠加的闪光层数越多
      for (let i = 1; i <= tier.layers; i++) {
        this._playBuffer('sparkle', {
          cat: 'card',
          rate: HARMONICS[i] * 1.5,
          when: 0.08 + i * 0.04,
          gain: tier.gain * 0.4,
          wet: tier.wet + 0.05
        })
      }
      if (idx >= 3) {
        this._playBuffer('sparkle', { cat: 'card', rate: 2.5, when: 0.06, gain: 0.08, wet: 0.3 })
      }
    })
  }

  // 设置页试听：调档位时给一次短提示
  preview() {
    this._gate('preview', () => {
      this._stop('preview')
      this._playBuffer('preview', { cat: 'preview', gain: 0.32 })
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

// 内容包切换后丢弃已解码缓存，下一次播放按新资源重载
onContentChanged(() => {
  sfx.sfxBuffers = {}
  sfx.bgmBuffers = {}
  sfx.loads.clear()
})

export const playAnswer = (isCorrect, combo) => sfx.answer(isCorrect, combo)
export const playResult = (success) => sfx.result(success)
export const playReward = () => sfx.reward()
export const playAchievement = () => sfx.achievement()
export const playCardReveal = (rarity) => sfx.card(rarity)
export const setBgmScene = (name) => sfx.setScene(name)
export const flushSfx = () => sfx.flushSfx()
export const configureAudio = (cfg) => sfx.configure(cfg)
