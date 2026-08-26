/**
 * 图片搜索工具
 * 用于为知识点动态获取配图
 */

// 图片搜索API配置
var SEARCH_API_URL = 'https://cn.apihz.cn/api/img/apihz.php'
var SEARCH_API_ID = ''  // 需要申请
var SEARCH_API_KEY = '' // 需要申请

/**
 * 根据关键词搜索图片
 * @param {string} keyword - 搜索关键词
 * @returns {Promise<string>} 图片URL
 */
export function searchImage(keyword) {
  return new Promise(function(resolve, reject) {
    if (!keyword) {
      resolve('')
      return
    }

    // 如果配置了API，调用搜索接口
    if (SEARCH_API_ID && SEARCH_API_KEY) {
      uni.request({
        url: SEARCH_API_URL,
        method: 'GET',
        data: {
          id: SEARCH_API_ID,
          key: SEARCH_API_KEY,
          words: keyword,
          page: 1,
          limit: 1
        },
        success: function(res) {
          if (res.data && res.data.code === 200 && res.data.data && res.data.data.length > 0) {
            resolve(res.data.data[0].url)
          } else {
            // API失败，使用备用方案
            resolve(getFallbackImage(keyword))
          }
        },
        fail: function() {
          resolve(getFallbackImage(keyword))
        }
      })
    } else {
      // 未配置API，使用备用方案
      resolve(getFallbackImage(keyword))
    }
  })
}

/**
 * 获取备用图片（基于关键词的简单匹配）
 */
function getFallbackImage(keyword) {
  // 使用百度百科图片作为备用
  var encodedKeyword = encodeURIComponent(keyword)
  return 'https://bkimg.cdn.bcebos.com/pic/' + encodedKeyword + '?x-bce-process=image/format,f_auto'
}

/**
 * 预加载图片
 */
export function preloadImage(url) {
  return new Promise(function(resolve) {
    if (!url) {
      resolve(false)
      return
    }
    uni.getImageInfo({
      src: url,
      success: function() {
        resolve(true)
      },
      fail: function() {
        resolve(false)
      }
    })
  })
}
