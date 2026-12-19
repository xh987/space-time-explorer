/**
 * 星芽基础模型共享缓存：GLB 解析、蒙版/贴图解码、换装染色贴图只做一次，
 * 主舞台、离屏快照场景与放大预览克隆共享几何与贴图，不再重复请求/解析/解码。
 * 仅浏览器 H5 使用；小程序端不 import 本模块。
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { recolorXingyaImageData } from './appearance.js'

const GLB_PATH = 'static/xingya-base.glb'
const MASK_PATH = 'static/xingya-mask.png'
const TOP_TEXTURE_LIMIT = 2

let basePromise = null
let baseAssets = null
let topTextureCache = new Map()

function assetUrl(path) {
  try {
    return new URL(path, document.baseURI).href
  } catch (error) {
    return path
  }
}

async function loadMaskImageData() {
  const image = new Image()
  image.src = assetUrl(MASK_PATH)
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('无法读取星芽 UV 蒙版')
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, image.width, image.height)
}

function textureFromImageData(imageData, base) {
  const canvas = document.createElement('canvas')
  canvas.width = imageData.width
  canvas.height = imageData.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('无法创建星芽换装贴图')
  context.putImageData(imageData, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.flipY = base.flipY
  texture.wrapS = base.wrapS
  texture.wrapT = base.wrapT
  texture.anisotropy = 1
  texture.needsUpdate = true
  return texture
}

function readSourceTexture(template) {
  let source = null
  template.traverse((object) => {
    if (source || !(object instanceof THREE.Mesh)) return
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    materials.forEach((mat) => {
      if (source) return
      if (mat instanceof THREE.MeshStandardMaterial && mat.map && mat.map.image) source = mat.map
    })
  })
  if (!source) throw new Error('星芽基础模型缺少 diffuse 贴图')
  const image = source.image
  const canvas = document.createElement('canvas')
  canvas.width = image.width || 2048
  canvas.height = image.height || 2048
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('无法读取星芽基础贴图')
  context.drawImage(image, 0, 0)
  return {
    data: context.getImageData(0, 0, canvas.width, canvas.height),
    flipY: source.flipY,
    wrapS: source.wrapS,
    wrapT: source.wrapT
  }
}

async function loadBaseOnce() {
  const [uvMask, gltf] = await Promise.all([
    loadMaskImageData(),
    new GLTFLoader().loadAsync(assetUrl(GLB_PATH))
  ])
  const template = gltf.scene
  const source = readSourceTexture(template)
  if (uvMask.width !== source.data.width || uvMask.height !== source.data.height) {
    throw new Error('星芽 UV 蒙版与 diffuse 尺寸不一致')
  }
  const base = {
    template,
    uvMask,
    originalTextureData: source.data,
    flipY: source.flipY,
    wrapS: source.wrapS,
    wrapT: source.wrapT,
    width: source.data.width,
    height: source.data.height,
    baseTexture: null,
    historyTexture: null
  }
  const baseCopy = new ImageData(new Uint8ClampedArray(source.data.data), base.width, base.height)
  recolorXingyaImageData(baseCopy, 'base', uvMask)
  base.baseTexture = textureFromImageData(baseCopy, base)
  const historyCopy = new ImageData(new Uint8ClampedArray(source.data.data), base.width, base.height)
  recolorXingyaImageData(historyCopy, 'history', uvMask)
  base.historyTexture = textureFromImageData(historyCopy, base)

  template.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true
      object.receiveShadow = true
      if (object.geometry) object.geometry.userData.sharedAsset = true
    }
  })
  return base
}

/** 预热/获取基础模型与共享贴图（幂等，失败后可重试） */
export function warmBaseAvatar() {
  if (!basePromise) {
    basePromise = loadBaseOnce()
      .then((assets) => {
        baseAssets = assets
        return assets
      })
      .catch((error) => {
        basePromise = null
        throw error
      })
  }
  return basePromise
}

export function getLoadedBaseAvatar() {
  return baseAssets
}

/**
 * 克隆基础角色：几何与贴图共享，材质按场景克隆（各场景可独立换上衣贴图），
 * 几何带 sharedAsset 标记，场景 dispose 时跳过释放共享资源。
 */
export function cloneBaseAvatar(template) {
  const clone = template.clone(true)
  clone.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const cloneMaterial = (mat) => {
      const copy = mat.clone()
      copy.userData = { ...(mat.userData || {}), xingyaAvatarMaterial: true }
      return copy
    }
    object.material = Array.isArray(object.material) ? object.material.map(cloneMaterial) : cloneMaterial(object.material)
  })
  return clone
}

/** 按发色/上衣色取 history 染色贴图（同步，需基础模型已加载；LRU 缓存） */
export function getTopOutfitTextureSync(colorHex) {
  const base = baseAssets
  if (!base) return null
  const key = String(colorHex || '').toLowerCase()
  if (topTextureCache.has(key)) {
    const cached = topTextureCache.get(key)
    topTextureCache.delete(key)
    topTextureCache.set(key, cached)
    return cached
  }
  const copy = new ImageData(new Uint8ClampedArray(base.originalTextureData.data), base.width, base.height)
  recolorXingyaImageData(copy, 'history', base.uvMask, key)
  const texture = textureFromImageData(copy, base)
  while (topTextureCache.size >= TOP_TEXTURE_LIMIT) {
    const oldestKey = topTextureCache.keys().next().value
    const oldest = topTextureCache.get(oldestKey)
    topTextureCache.delete(oldestKey)
    oldest?.dispose?.()
  }
  topTextureCache.set(key, texture)
  return texture
}
