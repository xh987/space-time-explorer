import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import uni from '@dcloudio/vite-plugin-uni'
import { viteSingleFile } from 'vite-plugin-singlefile'

// 构建期只取 version 一个字段注入，避免整份 package.json 进入产物
const pkgVersion = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')).version

// 小程序平台（mp-weixin 等）由 uni-app 编译器注入 manualChunks 分 chunk，
// 与 H5 单文件产物所需的 inlineDynamicImports 互斥，故按平台分流：
// - H5：viteSingleFile 单文件产物（已验证的部署形态）
// - 小程序：默认分 chunk，不打单文件
const isMiniProgram = typeof process.env.UNI_PLATFORM === 'string' && process.env.UNI_PLATFORM.startsWith('mp-')

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkgVersion)
  },
  plugins: [uni(), ...(isMiniProgram ? [] : [viteSingleFile()])],
  base: './',
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true
  },
  build: {
    sourcemap: false,
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        passes: 2
      }
    },
    assetsInlineLimit: 100000000,
    rollupOptions: {
      output: {
        ...(isMiniProgram ? {} : { inlineDynamicImports: true })
      }
    }
  }
})
