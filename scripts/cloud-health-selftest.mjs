/**
 * 云同步状态解释自检（纯函数，无 uni / 无网络）。
 * 用法：node scripts/cloud-health-selftest.mjs
 */
import { getCloudSyncHealth, CLOUD_SYNC_EXPERIMENTAL } from '../src/utils/cloudSyncHealth.js'

const NOW = 1765790000000
const HOUR = 60 * 60 * 1000
let pass = 0
let fail = 0
function check(name, ok, detail) {
  if (ok) { pass += 1; return }
  fail += 1
  console.log(`FAIL ${name}${detail ? ` :: ${detail}` : ''}`)
}

check('实验标记', CLOUD_SYNC_EXPERIMENTAL === true)
check('未登录是本机模式', getCloudSyncHealth({ loggedIn: false }, NOW).level === 'local')
check('错误优先于其他状态', getCloudSyncHealth({
  loggedIn: true,
  lastError: '网络异常',
  lastSyncAt: NOW - 1000
}, NOW).level === 'error')
check('损坏层告警', getCloudSyncHealth({
  loggedIn: true,
  damagedLayers: ['study'],
  lastSyncAt: NOW - 1000
}, NOW).level === 'warning')
check('未首次同步', getCloudSyncHealth({ loggedIn: true, lastSyncAt: null }, NOW).level === 'pending')
check('待同步优先于时间', getCloudSyncHealth({
  loggedIn: true,
  lastSyncAt: NOW - 1000,
  pending: ['game']
}, NOW).level === 'pending')
check('24 小时内正常', getCloudSyncHealth({
  loggedIn: true,
  lastSyncAt: NOW - 2 * HOUR
}, NOW).level === 'ok')
check('超过 24 小时提示', getCloudSyncHealth({
  loggedIn: true,
  lastSyncAt: NOW - 2 * 24 * HOUR
}, NOW).level === 'stale')
check('超过 7 天提示', getCloudSyncHealth({
  loggedIn: true,
  lastSyncAt: NOW - 8 * 24 * HOUR
}, NOW).level === 'stale')
check('状态都带 label/detail', ['local', 'error', 'warning', 'pending', 'ok', 'stale'].every((level) => {
  const state = level === 'local' ? { loggedIn: false } : { loggedIn: true, lastSyncAt: NOW - 1000 }
  const result = getCloudSyncHealth(state, NOW)
  return Boolean(result.label && result.detail)
}))

console.log(`云同步状态自检 ${pass} 项通过，${fail} 项失败`)
if (fail > 0) process.exit(1)
