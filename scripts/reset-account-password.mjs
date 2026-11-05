#!/usr/bin/env node
/**
 * reset-account-password.mjs — 重置某个账号的密码（管理员用）
 *
 * 前端没有 UPDATE 权限（app_account 只授权 SELECT），所以改密只能由管理员
 * 执行本脚本生成的 SQL。算法与 src/utils/accountAuth.js、gen-accounts.mjs 一致。
 *
 * 用法：
 *   node scripts/reset-account-password.mjs s03                  # 随机新密码
 *   node scripts/reset-account-password.mjs s03 --password abcd1234  # 指定新密码
 *
 * 输出为可直接执行的 UPDATE 语句（含新密码，执行后告知使用者并销毁记录）。
 */

import { pbkdf2Sync, randomBytes } from 'node:crypto'

const ITERATIONS = 150000
const KEYLEN = 32
const DIGEST = 'sha256'
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

const args = process.argv.slice(2)
const account = args[0]
if (!account || account.startsWith('--')) {
  console.error('用法: node scripts/reset-account-password.mjs <账号> [--password <新密码>]')
  process.exit(1)
}

const pwdFlag = args.indexOf('--password')
let password = ''
if (pwdFlag !== -1 && args[pwdFlag + 1]) {
  password = args[pwdFlag + 1]
} else {
  const bytes = randomBytes(8)
  for (let i = 0; i < 8; i += 1) password += ALPHABET[bytes[i] % ALPHABET.length]
}

if (password.length < 6) {
  console.error('密码至少 6 位')
  process.exit(1)
}

const salt = randomBytes(16).toString('base64')
const verifier = pbkdf2Sync(password, `${salt}:verify`, ITERATIONS, KEYLEN, DIGEST).toString('base64')

console.log(`\n账号：${account}\n新密码：${password}\n`)
console.log('—— 在云数据库执行 ——\n')
console.log(
  `UPDATE public.app_account SET salt = '${salt}', verifier = '${verifier}' WHERE account = '${account.replace(/'/g, "''")}';`
)
console.log('\n注意：改密后该账号在旧设备上的登录仍有效（会话保存的是派生密钥），')
console.log('如需强制下线，把 active 置为 false，让使用者重新联系你启用。\n')
