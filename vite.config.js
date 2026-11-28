import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import uni from '@dcloudio/vite-plugin-uni'

// 构建期只取 version 一个字段注入，避免整份 package.json 进入产物
const pkgVersion = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')).version

// H5 与小程序统一使用多 chunk 产物：页面级动态 import 各自成 chunk，
// 首屏只加载入口 JS/CSS，页面 chunk 在首次进入时按需拉取。
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkgVersion)
  },
  plugins: [uni()],
  base: './',
  server: {
    host: '0.0.0.0',
    // 稳定线与开发线同时起服务时靠端口区分 origin，避免 localStorage / CacheStorage 互相串
    port: Number(process.env.DEV_PORT) || 5173,
    allowedHosts: true
  },
  build: {
    sourcemap: false,
    // H5 启动需要 await IndexedDB 预加载（main.js 顶层 await），目标需支持 TLA
    target: 'es2022',
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        passes: 2
      }
    },
    assetsInlineLimit: 100000000
  }
})
