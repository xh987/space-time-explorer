const SECRET_KEY = 'space-time-explorer-2024' // 简单的签名密钥

// 为数据对象生成签名
export function signData(data) {
  const str = JSON.stringify(data)
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char + SECRET_KEY.charCodeAt(i % SECRET_KEY.length)
    hash = hash & hash
  }
  return hash.toString(16)
}

// 验证数据签名
export function verifyData(data, signature) {
  return signData(data) === signature
}
