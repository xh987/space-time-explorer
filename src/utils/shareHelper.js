/**
 * 成就分享助手
 * 使用 canvas 生成分享图片，支持保存到相册和分享到微信
 */

/**
 * 生成成就分享图片
 * @param {Object} options - 配置选项
 * @param {string} options.nickname - 用户昵称
 * @param {string} options.achievementName - 成就名称
 * @param {string} options.achievementDesc - 成就描述
 * @param {string} options.achievementIcon - 成就图标
 * @param {string} options.rarity - 稀有度 (common/rare/epic/legendary)
 * @param {number} options.level - 用户等级
 * @param {number} options.totalAchievements - 总成就数
 * @param {number} options.accuracy - 正确率
 */
export function generateAchievementImage(options) {
  return new Promise((resolve, reject) => {
    const {
      nickname = '时空探险家',
      achievementName = '初出茅庐',
      achievementDesc = '完成首次答题',
      achievementIcon = '🎯',
      rarity = 'common',
      level = 1,
      totalAchievements = 1,
      accuracy = 0
    } = options

    const rarityColors = {
      common: { main: '#95a5a6', bg: '#ecf0f1', gradient: ['#bdc3c7', '#95a5a6'] },
      rare: { main: '#3498db', bg: '#d6eaf8', gradient: ['#5dade2', '#3498db'] },
      epic: { main: '#9b59b6', bg: '#e8daef', gradient: ['#af7ac5', '#9b59b6'] },
      legendary: { main: '#f39c12', bg: '#fdebd0', gradient: ['#f5b041', '#f39c12'] }
    }

    const colors = rarityColors[rarity] || rarityColors.common

    // 创建 canvas 上下文
    const ctx = uni.createCanvasContext('achievementShareCanvas')

    const width = 750
    const height = 1000

    // 背景
    const grd = ctx.createLinearGradient(0, 0, 0, height)
    grd.addColorStop(0, '#1a1a2e')
    grd.addColorStop(1, '#16213e')
    ctx.fillStyle = grd
    ctx.fillRect(0, 0, width, height)

    // 装饰圆环
    ctx.beginPath()
    ctx.arc(width / 2, 280, 200, 0, 2 * Math.PI)
    ctx.strokeStyle = colors.main + '30'
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(width / 2, 280, 220, 0, 2 * Math.PI)
    ctx.strokeStyle = colors.main + '20'
    ctx.lineWidth = 1
    ctx.stroke()

    // 顶部标题
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 36px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('🏆 成就解锁', width / 2, 80)

    // 分隔线
    ctx.beginPath()
    ctx.moveTo(200, 100)
    ctx.lineTo(550, 100)
    ctx.strokeStyle = colors.main + '60'
    ctx.lineWidth = 2
    ctx.stroke()

    // 成就图标背景
    const iconGrd = ctx.createLinearGradient(width / 2 - 120, 160, width / 2 + 120, 400)
    iconGrd.addColorStop(0, colors.gradient[0])
    iconGrd.addColorStop(1, colors.gradient[1])
    ctx.fillStyle = iconGrd

    // 六边形背景
    const hexRadius = 130
    const hexCenterX = width / 2
    const hexCenterY = 280
    ctx.beginPath()
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i - Math.PI / 6
      const x = hexCenterX + hexRadius * Math.cos(angle)
      const y = hexCenterY + hexRadius * Math.sin(angle)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.fill()

    // 六边形边框
    ctx.strokeStyle = colors.main
    ctx.lineWidth = 4
    ctx.stroke()

    // 成就图标
    ctx.font = '120px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(achievementIcon, width / 2, 280)

    // 成就名称
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 48px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(achievementName, width / 2, 480)

    // 成就描述
    ctx.fillStyle = '#aaaaaa'
    ctx.font = '28px sans-serif'
    ctx.fillText(achievementDesc, width / 2, 530)

    // 稀有度标签
    const rarityNames = { common: '普通', rare: '稀有', epic: '史诗', legendary: '传说' }
    const rarityName = rarityNames[rarity] || '普通'
    ctx.fillStyle = colors.main
    ctx.font = '24px sans-serif'
    ctx.fillText(`[${rarityName}]`, width / 2, 580)

    // 用户信息区域背景
    ctx.fillStyle = 'rgba(255,255,255,0.05)'
    ctx.beginPath()
    ctx.roundRect(50, 640, 650, 280, 20)
    ctx.fill()

    // 用户信息
    ctx.fillStyle = '#ffffff'
    ctx.font = '32px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(`👤 ${nickname}`, 80, 700)

    ctx.fillStyle = '#aaaaaa'
    ctx.font = '26px sans-serif'
    ctx.fillText(`等级: Lv.${level}`, 80, 750)
    ctx.fillText(`成就数: ${totalAchievements}`, 80, 790)
    ctx.fillText(`正确率: ${accuracy}%`, 80, 830)

    // 右侧统计
    ctx.textAlign = 'right'
    ctx.fillStyle = colors.main
    ctx.font = 'bold 36px sans-serif'
    ctx.fillText('时空探险家', width - 80, 700)

    ctx.fillStyle = '#aaaaaa'
    ctx.font = '22px sans-serif'
    ctx.fillText('历史知识挑战', width - 80, 740)

    // 底部提示
    ctx.textAlign = 'center'
    ctx.fillStyle = '#666666'
    ctx.font = '22px sans-serif'
    ctx.fillText('—— 扫码下载 APP，一起探索历史 ——', width / 2, 960)

    // 绘制到临时文件
    ctx.draw(false, () => {
      setTimeout(() => {
        uni.canvasToTempFilePath({
          canvasId: 'achievementShareCanvas',
          width,
          height,
          destWidth: width,
          destHeight: height,
          fileType: 'png',
          quality: 1,
          success: (res) => {
            resolve({
              success: true,
              tempFilePath: res.tempFilePath,
              width,
              height
            })
          },
          fail: (err) => {
            reject({ success: false, error: err.errMsg || '生成图片失败' })
          }
        })
      }, 300)
    })
  })
}

/**
 * 保存图片到相册
 */
export function saveImageToAlbum(filePath) {
  return new Promise((resolve) => {
    uni.saveImageToPhotosAlbum({
      filePath,
      success: () => {
        resolve({ success: true, message: '已保存到相册' })
      },
      fail: (err) => {
        // 如果没有权限，引导用户开启
        if (err.errMsg && err.errMsg.includes('auth deny')) {
          uni.showModal({
            title: '需要权限',
            content: '保存图片需要访问相册权限',
            confirmText: '去设置',
            success: (res) => {
              if (res.confirm) {
                uni.openSetting()
              }
            }
          })
          resolve({ success: false, error: '需要相册权限' })
        } else {
          resolve({ success: false, error: err.errMsg || '保存失败' })
        }
      }
    })
  })
}

/**
 * 分享到微信好友（APP端）
 */
export function shareToWechat(filePath, title = '我在时空探险家解锁了新成就！') {
  // #ifdef APP-PLUS
  return new Promise((resolve) => {
    uni.share({
      provider: 'weixin',
      scene: 'WXSceneSession',
      type: 2,
      imageUrl: filePath,
      title,
      success: () => {
        resolve({ success: true, message: '分享成功' })
      },
      fail: (err) => {
        resolve({ success: false, error: err.errMsg || '分享失败' })
      }
    })
  })
  // #endif

  // #ifndef APP-PLUS
  return Promise.resolve({ success: false, error: '当前平台不支持微信分享' })
  // #endif
}

/**
 * 分享到微信朋友圈（APP端）
 */
export function shareToMoments(filePath, title = '我在时空探险家解锁了新成就！') {
  // #ifdef APP-PLUS
  return new Promise((resolve) => {
    uni.share({
      provider: 'weixin',
      scene: 'WXSceneTimeline',
      type: 2,
      imageUrl: filePath,
      title,
      success: () => {
        resolve({ success: true, message: '分享成功' })
      },
      fail: (err) => {
        resolve({ success: false, error: err.errMsg || '分享失败' })
      }
    })
  })
  // #endif

  // #ifndef APP-PLUS
  return Promise.resolve({ success: false, error: '当前平台不支持朋友圈分享' })
  // #endif
}

/**
 * 完整的分享流程：生成图片 -> 显示分享选项
 */
export async function showShareActionSheet(achievementOptions) {
  try {
    uni.showLoading({ title: '生成图片中...', mask: true })
    const result = await generateAchievementImage(achievementOptions)
    uni.hideLoading()

    if (!result.success) {
      uni.showToast({ title: '生成图片失败', icon: 'none' })
      return
    }

    // #ifdef APP-PLUS
    uni.showActionSheet({
      title: '分享成就',
      itemList: ['保存到相册', '分享给微信好友', '分享到朋友圈'],
      success: async (res) => {
        switch (res.tapIndex) {
          case 0:
            uni.showLoading({ title: '保存中...' })
            const saveResult = await saveImageToAlbum(result.tempFilePath)
            uni.hideLoading()
            uni.showToast({ title: saveResult.message, icon: saveResult.success ? 'success' : 'none' })
            break
          case 1:
            const shareResult = await shareToWechat(result.tempFilePath)
            if (!shareResult.success) {
              uni.showToast({ title: shareResult.error, icon: 'none' })
            }
            break
          case 2:
            const momentsResult = await shareToMoments(result.tempFilePath)
            if (!momentsResult.success) {
              uni.showToast({ title: momentsResult.error, icon: 'none' })
            }
            break
        }
      }
    })
    // #endif

    // #ifndef APP-PLUS
    // 非 APP 端只提供保存图片
    uni.showActionSheet({
      title: '保存成就图片',
      itemList: ['保存到相册'],
      success: async (res) => {
        if (res.tapIndex === 0) {
          uni.showLoading({ title: '保存中...' })
          const saveResult = await saveImageToAlbum(result.tempFilePath)
          uni.hideLoading()
          uni.showToast({ title: saveResult.message, icon: saveResult.success ? 'success' : 'none' })
        }
      }
    })
    // #endif
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: '操作失败：' + e.message, icon: 'none' })
  }
}
