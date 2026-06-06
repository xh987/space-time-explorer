// 云函数：获取用户 openId
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  
  return {
    openId: wxContext.OPENID,
    unionId: wxContext.UNIONID,
    appId: wxContext.APPID
  }
}