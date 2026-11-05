#!/usr/bin/env node
/**
 * gen-accounts.mjs — 批量生成「时空印记」账号（管理员用）
 *
 * 背景：平台账号体系只支持邮箱/手机号 + 验证码注册，没有管理员建号接口。
 * 因此本 App 采用自建账号表 app_account，账号只能由管理员写入（表只授权
 * SELECT，前端无 INSERT 权限，从数据库层保证「不对外开放注册」）。
 *
 * 口令派生（必须与 src/utils/accountAuth.js 完全一致）：
 *   验证器 verifier = PBKDF2-SHA256(password, salt + ':verify', 150000, 32B)
 *   加密密钥 cipher = PBKDF2-SHA256(password, salt + ':cipher', 150000, 32B)
 * salt 为 16 字节随机数的 base64。
 *
 * 用法：
 *   node scripts/gen-accounts.mjs                 # 生成 5 个，账号 s01..s05
 *   node scripts/gen-accounts.mjs --count 20      # 生成 20 个
 *   node scripts/gen-accounts.mjs --prefix stu    # 账号 stu01..
 *   node scripts/gen-accounts.mjs --start 6       # 从 s06 开始（续号）
 *   node scripts/gen-accounts.mjs --out accounts.csv
 *
 * 输出：终端打印表格 + SQL（可直接粘到云数据库控制台），并写 accounts.csv。
 */

import { pbkdf2Sync, randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'

const ITERATIONS = 150000
const KEYLEN = 32
const DIGEST = 'sha256'

// 去掉易混字符（0/o/1/l/i），生成可口头传达的密码
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

function parseArgs(argv) {
  const opts = { count: 5, prefix: 's', start: 1, pad: 2, out: 'accounts.csv' }
  for (let i = 2; i < argv.length; i += 1) {
    const key = argv[i]
    const val = argv[i + 1]
    if (key === '--count') { opts.count = Number(val); i += 1 }
    else if (key === '--prefix') { opts.prefix = String(val); i += 1 }
    else if (key === '--start') { opts.start = Number(val); i += 1 }
    else if (key === '--out') { opts.out = String(val); i += 1 }
  }
  return opts
}

function randomPassword(len = 8) {
  const bytes = randomBytes(len)
  let out = ''
  for (let i = 0; i < len; i += 1) out += ALPHABET[bytes[i] % ALPHABET.length]
  return out
}

function deriveVerifier(password, salt) {
  return pbkdf2Sync(password, `${salt}:verify`, ITERATIONS, KEYLEN, DIGEST).toString('base64')
}

const opts = parseArgs(process.argv)
const rows = []

for (let n = 0; n < opts.count; n += 1) {
  const idx = opts.start + n
  const account = `${opts.prefix}${String(idx).padStart(opts.pad, '0')}`
  const password = randomPassword(8)
  const salt = randomBytes(16).toString('base64')
  rows.push({
    account,
    password,
    salt,
    verifier: deriveVerifier(password, salt),
    displayName: account
  })
}

// ---------- 终端输出 ----------
console.log('\n账号密码表（请立即保存，密码不可再查）\n')
console.log('| 账号 | 密码 | 说明 |')
console.log('| --- | --- | --- |')
for (const r of rows) console.log(`| ${r.account} | \`${r.password}\` | 首次登录后可改密码 |`)

console.log('\n—— 写入云数据库的 SQL（逐条执行）——\n')
for (const r of rows) {
  const esc = (s) => String(s).replace(/'/g, "''")
  console.log(
    `INSERT INTO public.app_account (account, salt, verifier, display_name) VALUES ('${esc(r.account)}', '${esc(r.salt)}', '${esc(r.verifier)}', '${esc(r.displayName)}') ON CONFLICT (account) DO NOTHING;`
  )
}

// ---------- CSV ----------
const csv = ['account,password,display_name']
  .concat(rows.map((r) => `${r.account},${r.password},${r.displayName}`))
  .join('\n')
writeFileSync(opts.out, `${csv}\n`, 'utf8')
console.log(`\n已写入 ${opts.out}`)
