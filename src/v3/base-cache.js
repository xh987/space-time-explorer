/**
 * 星芽基础模型共享缓存：GLB 解析、蒙版/贴图解码、换装染色贴图只做一次，
 * 主舞台、离屏快照场景与放大预览克隆共享几何与贴图，不再重复请求/解析/解码。
 * 仅浏览器 H5 使用；小程序端不 import 本模块。
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { recolorXingyaImageData, applyCoatPattern } from './appearance.js'
import { resolveLowerRecolor, paintLowerRegions } from './lower-layers.js'
import { BOTTOMS_SHOES_DESIGN, BOTTOMS_SHOES_ITEM_MAP } from './bottoms-shoes-catalog.js'
import { APPAREL_BODY_B1_ITEMS, APPAREL_BODY_B1_MAP } from './apparel-body-b1.js'

const GLB_PATH = 'static/xingya-base.glb'
const MASK_PATH = 'static/xingya-mask.png'
// beta.9 裤装/鞋：补充下半身蒙版单独存放，原 MASK_PATH 不改（发色 role5 / 上衣仍读原蒙版）
const LOWER_MASK_PATH = BOTTOMS_SHOES_DESIGN.lowerMaskPath
const TOP_TEXTURE_LIMIT = 2
// beta.9：xingya-mask.png 新增的头发 role（离线 build_mask.py 写入 R=5）
export const HAIR_MASK_ROLE = 5
const HAIR_MASK_SIZE = 1024

let basePromise = null
let baseAssets = null
let topTextureCache = new Map()
// 下半身重染读取裤装鞋首批 + 身体服饰 B1（长裤/鞋按其 baseRecolor 字段参与）
const LOWER_ITEM_CATALOG = new Map([...BOTTOMS_SHOES_ITEM_MAP, ...APPAREL_BODY_B1_MAP])

function assetUrl(path) {
  try {
    return new URL(path, document.baseURI).href
  } catch (error) {
    return path
  }
}

async function loadMaskImageData(path = MASK_PATH) {
  const image = new Image()
  image.src = assetUrl(path)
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

/** 从 2048 蒙版降采样出 1024 R8 头发遮罩（2×2 任一拍到 role 5 即保留，避免细发丝丢失） */
function buildHairMaskTexture(uvMask, base) {
  const src = uvMask.data
  const sw = uvMask.width
  const sh = uvMask.height
  const size = HAIR_MASK_SIZE
  const data = new Uint8Array(size * size)
  const sx = sw / size
  const sy = sh / size
  for (let y = 0; y < size; y += 1) {
    const py0 = Math.min(sh - 1, Math.floor(y * sy))
    const py1 = Math.min(sh - 1, py0 + Math.max(1, Math.floor(sy)) - 1)
    for (let x = 0; x < size; x += 1) {
      const px0 = Math.min(sw - 1, Math.floor(x * sx))
      const px1 = Math.min(sw - 1, px0 + Math.max(1, Math.floor(sx)) - 1)
      let hit = 0
      for (let py = py0; py <= py1 && !hit; py += 1) {
        for (let px = px0; px <= px1; px += 1) {
          if (src[(py * sw + px) * 4] === HAIR_MASK_ROLE) {
            hit = 1
            break
          }
        }
      }
      data[y * size + x] = hit ? 255 : 0
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RedFormat, THREE.UnsignedByteType)
  texture.flipY = base.flipY
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = false
  texture.colorSpace = THREE.NoColorSpace
  texture.needsUpdate = true
  return texture
}

const HAIR_FRAGMENT_HEAD = '#include <common>'
const HAIR_FRAGMENT_DECL = `#include <common>
uniform sampler2D uHairMask;
uniform vec3 uHairColor;
uniform float uHairStrength;
uniform float uHairHide;
uniform vec3 uHairSkinColor;`
const HAIR_FRAGMENT_BODY = `#include <map_fragment>
#if defined( USE_MAP )
  float xhMask = texture2D( uHairMask, vMapUv ).r;
  if ( xhMask > 0.001 && ( uHairStrength > 0.001 || uHairHide > 0.001 ) ) {
    float xhLum = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
    // 隐藏模式（潜水盔）：用肤色覆盖 role5 头发像素，避免任何发色漏出头盔。
    float xhSkinShade = clamp( 0.78 + xhLum * 0.55, 0.72, 1.06 );
    vec3 xhSkin = uHairSkinColor * xhSkinShade;
    float xhTintShade = clamp( 0.72 + xhLum * 1.25, 0.52, 1.42 );
    vec3 xhTint = uHairColor * xhTintShade;
    vec3 xhNormal = mix( diffuseColor.rgb, xhTint, clamp( uHairStrength, 0.0, 1.0 ) );
    vec3 xhHidden = mix( diffuseColor.rgb, xhSkin, clamp( uHairHide, 0.0, 1.0 ) );
    diffuseColor.rgb = mix( xhHidden, xhNormal, 1.0 - clamp( uHairHide, 0.0, 1.0 ) );
  }
#endif`

export function attachHairShader(material, hairMaskTexture) {
  const uniforms = {
    uHairMask: { value: hairMaskTexture },
    uHairColor: { value: new THREE.Color('#7a4f32') },
    uHairStrength: { value: 0 },
    uHairHide: { value: 0 },
    uHairSkinColor: { value: new THREE.Color('#efc4a2') }
  }
  material.userData = { ...(material.userData || {}), xingyaHairUniforms: uniforms }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHairMask = uniforms.uHairMask
    shader.uniforms.uHairColor = uniforms.uHairColor
    shader.uniforms.uHairStrength = uniforms.uHairStrength
    shader.uniforms.uHairHide = uniforms.uHairHide
    shader.uniforms.uHairSkinColor = uniforms.uHairSkinColor
    shader.fragmentShader = shader.fragmentShader
      .replace(HAIR_FRAGMENT_HEAD, HAIR_FRAGMENT_DECL)
      .replace('#include <map_fragment>', HAIR_FRAGMENT_BODY)
  }
  material.customProgramCacheKey = () => 'xingya-hair-v1'
  return material
}

/** 读取一张 2048 pattern overlay，只保留 alpha>0 且落在衣身 mask=1 的像素 */
async function loadCoatPattern(path, uvMask) {
  const image = await loadMaskImageData(path)
  if (image.width !== uvMask.width || image.height !== uvMask.height) {
    throw new Error('星芽上衣图案与 UV 蒙版尺寸不一致')
  }
  const src = image.data
  const indices = []
  const rgba = []
  for (let pixel = 0; pixel < uvMask.width * uvMask.height; pixel += 1) {
    const offset = pixel * 4
    if (src[offset + 3] === 0) continue
    if (uvMask.data[offset] !== 1) continue
    indices.push(pixel)
    rgba.push(src[offset], src[offset + 1], src[offset + 2], src[offset + 3])
  }
  return { indices: Uint32Array.from(indices), rgba: Uint8Array.from(rgba) }
}

async function loadBaseOnce() {
  const [uvMask, lowerMask, gltf] = await Promise.all([
    loadMaskImageData(MASK_PATH),
    loadMaskImageData(LOWER_MASK_PATH),
    new GLTFLoader().loadAsync(assetUrl(GLB_PATH))
  ])
  const template = gltf.scene
  const source = readSourceTexture(template)
  if (uvMask.width !== source.data.width || uvMask.height !== source.data.height) {
    throw new Error('星芽 UV 蒙版与 diffuse 尺寸不一致')
  }
  if (lowerMask.width !== source.data.width || lowerMask.height !== source.data.height) {
    throw new Error('星芽下半身蒙版与 diffuse 尺寸不一致')
  }
  const patternEntries = await Promise.all(
    APPAREL_BODY_B1_ITEMS
      .filter((item) => item.patternOverlay)
      .map(async (item) => [item.id, await loadCoatPattern(item.patternOverlay, uvMask)])
  )
  const base = {
    template,
    uvMask,
    lowerMask,
    coatPatterns: new Map(patternEntries),
    originalTextureData: source.data,
    flipY: source.flipY,
    wrapS: source.wrapS,
    wrapT: source.wrapT,
    width: source.data.width,
    height: source.data.height,
    baseTexture: null,
    historyTexture: null,
    hairMaskTexture: null
  }
  base.hairMaskTexture = buildHairMaskTexture(uvMask, base)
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
export function cloneBaseAvatar(template, assets = baseAssets) {
  const clone = template.clone(true)
  clone.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const cloneMaterial = (mat) => {
      const copy = mat.clone()
      copy.userData = { ...(mat.userData || {}), xingyaAvatarMaterial: true }
      // 发色 shader 按需挂载（首次发色/潜水盔隐藏才注入），无发色基础形象完全沿用旧 program。
      return copy
    }
    object.material = Array.isArray(object.material) ? object.material.map(cloneMaterial) : cloneMaterial(object.material)
  })
  return clone
}

function cacheTexture(key, create) {
  if (topTextureCache.has(key)) {
    const cached = topTextureCache.get(key)
    topTextureCache.delete(key)
    topTextureCache.set(key, cached)
    return cached
  }
  const texture = create()
  while (topTextureCache.size >= TOP_TEXTURE_LIMIT) {
    const oldestKey = topTextureCache.keys().next().value
    const oldest = topTextureCache.get(oldestKey)
    topTextureCache.delete(oldestKey)
    oldest?.dispose?.()
  }
  topTextureCache.set(key, texture)
  return texture
}

/** 按发色/上衣色取 history 染色贴图（同步，需基础模型已加载；LRU 缓存） */
export function getTopOutfitTextureSync(colorHex) {
  const base = baseAssets
  if (!base) return null
  const key = String(colorHex || '').toLowerCase()
  return cacheTexture(key, () => {
    const copy = new ImageData(new Uint8ClampedArray(base.originalTextureData.data), base.width, base.height)
    recolorXingyaImageData(copy, 'history', base.uvMask, key)
    return textureFromImageData(copy, base)
  })
}

/**
 * beta.9 裤装/鞋 + 身体服饰 B1 coat pattern 合成贴图：
 * 原 diffuse 副本 → 当前上衣重染 → coat pattern（仅 mask=1）→ 补充下半身蒙版 pants=2 / boots=3 最后覆盖。
 * - 无裤无鞋且无 pattern：与旧行为完全一致（有上衣走 getTopOutfitTextureSync，无上衣由场景用 baseTexture）；
 * - 有 pattern 或裤鞋：返回合成后的 history 贴图（上衣颜色保留，下半身按 resolveLowerRecolor 覆盖）。
 */
export function getAvatarOutfitTextureSync({ topId, topColor, bottomId, shoesId } = {}) {
  const base = baseAssets
  if (!base) return null
  const topItem = topId ? APPAREL_BODY_B1_MAP.get(topId) : null
  const pattern = topItem && topItem.patternOverlay ? base.coatPatterns?.get(topId) || null : null
  const patternId = pattern ? topId : ''
  const lower = resolveLowerRecolor({ bottom: bottomId, shoes: shoesId }, LOWER_ITEM_CATALOG)
  const colorKey = String(topColor || '').toLowerCase()
  if (lower.mode === 'unchanged' && !patternId) {
    if (!colorKey) return null
    return getTopOutfitTextureSync(colorKey)
  }
  const hasTop = Boolean(colorKey)
  const key = `lower|${hasTop ? colorKey : 'base'}|${patternId || '-'}|${lower.pants || '-'}|${lower.boots || '-'}`
  return cacheTexture(key, () => {
    const copy = new ImageData(new Uint8ClampedArray(base.originalTextureData.data), base.width, base.height)
    if (hasTop) recolorXingyaImageData(copy, 'history', base.uvMask, colorKey)
    else recolorXingyaImageData(copy, 'base', base.uvMask)
    if (pattern) applyCoatPattern(copy, base.uvMask, pattern)
    if (lower.mode !== 'unchanged') paintLowerRegions(copy, base.lowerMask, { pants: lower.pants, boots: lower.boots })
    return textureFromImageData(copy, base)
  })
}
