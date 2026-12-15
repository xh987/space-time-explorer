# APK 减重 + 音效成品化（2026-11-30）

范围：`wt-dev` / `develop`。未发版、未打 tag、未提交。交付物为 debug APK。

## 1. 改动清单

| 项 | 文件 | 做法 |
|---|---|---|
| 删除零引用历史配图 | `src/static/images/history/` | 删除 129 张 jpg（APK 内 1,445,573 B）。唯一引用方 `src/utils/knowledgeImages.js` 本身全仓零 import，一并删除，避免悬空路径。 |
| 删除死音效实现 | `src/utils/audio.js` | 旧的第二套 Web Audio 振荡器实现，全仓零引用，删除。 |
| 壳内剔除 PWA | `scripts/cap-sync.mjs` | `cap sync` 后删除 `sw.js`、`manifest.webmanifest`、`static/pwa/`。H5 产物仍保留完整 PWA。 |
| 壳内不再请求 PWA 资源 | `index.html` | `inNativeShell()` 判定提前；壳内不注入 manifest / apple-touch-icon / icon，避免必然 404。 |
| 清理遗留配置 | `vite.config.js` | 删除 `assetsInlineLimit: 100000000`，恢复 Vite 默认 4KB 内联阈值。 |
| release 收缩 | `android/app/build.gradle` | `minifyEnabled true` + `shrinkResources true`。 |
| Capacitor keep | `android/app/proguard-rules.pro` | 保留 `com.getcapacitor.**`、`com.capacitorjs.**`、`Plugin` 子类、`@CapacitorPlugin`、`@JavascriptInterface` 方法与 `com.spacetime.imprint.**`。 |
| 音效成品化 | `src/utils/sfx.js` + `src/static/audio/` | 振荡器合成改为真实音频文件；两段 BGM 循环；保留静音开关、双音量、场景交叉淡化、后台挂起、低端机降级。 |

## 2. 体积实测

| 产物 | 旧 | 新 | 变化 |
|---|---|---|---|
| debug APK | 16,597,096 B（15.83 MiB / 16.60 MB） | **16,309,139 B（15.55 MiB / 16.31 MB）** | −287,957 B |
| release APK（unsigned，仅验证 R8） | — | **11,814,808 B（11.27 MiB / 11.81 MB）** | 低于 13.5MB 目标 |
| APK 内 `assets/public` 未压缩 | 18.37 MiB | 17.48 MiB | −0.89 MiB |
| APK 内 PWA 文件 | 7 个（4 图标 + 2 manifest + sw.js） | 0 | — |
| APK 内 `images/history` | 129 个 / 1,445,573 B | 0 | — |
| 新增音频 | 0 | 603 KiB（SFX 134 KiB + BGM 469 KiB） | 低于 1.5MB 预算 |

说明：

- debug APK 的 `classes.dex` 未压缩 8.69 MiB、压缩后 3.16 MiB；debug 构建刻意不 minify，所以删掉 1.45MB 图片后，APK 文件只降了约 0.29MB（新增音频 0.59MB + ZIP 对齐/签名块开销）。**13.5MB 目标在 release 构建上已经达到（11.81MB）**；若要求 debug 包也接近 13.5MB，只能给 debug 也开 minify，或继续删题库/地图内容，本次未做。
- APK 文件大小 = ZIP 条目压缩后体积 + 本地头/中央目录 + zipalign 对齐填充 + 签名块，因此不能直接用“删了多少字节”推算最终 APK。

## 3. 音频来源与许可（全部 CC0 1.0，可商用）

所有文件均转为 AAC-LC（`afconvert`），除 `wrong.m4a` 因源声道布局保持双声道外，其余单声道、44.1kHz。CC0 允许修改与商用，无需署名；下表仍保留作者与来源。

| 用途 | 交付文件 | 原始文件 | 来源 | 作者 | 许可 | 大小 |
|---|---|---|---|---|---|---|
| 答对 | `sfx/correct.m4a` | `confirmation_001.ogg` | [Interface Sounds](https://opengameart.org/content/interface-sounds) / [zip](https://opengameart.org/sites/default/files/kenney_interfaceSounds.zip) | Kenney | CC0 1.0 | 6,401 B |
| 答错 | `sfx/wrong.m4a` | `error_003.ogg` | 同上 | Kenney | CC0 1.0 | 7,255 B |
| 连击 | `sfx/combo.m4a` | `glass_004.ogg` | 同上 | Kenney | CC0 1.0 | 7,772 B |
| 闪光层 | `sfx/sparkle.m4a` | `glass_006.ogg` | 同上 | Kenney | CC0 1.0 | 4,811 B |
| 连击中断 | `sfx/break.m4a` | `error_005.ogg` | 同上 | Kenney | CC0 1.0 | 6,149 B |
| 结算成功 | `sfx/success.m4a` | `confirmation_002.ogg` | 同上 | Kenney | CC0 1.0 | 7,533 B |
| 结算失败 | `sfx/fail.m4a` | `error_006.ogg` | 同上 | Kenney | CC0 1.0 | 6,521 B |
| 金币/经验 | `sfx/reward.m4a` | `bong_001.ogg` | 同上 | Kenney | CC0 1.0 | 4,587 B |
| 抽卡 | `sfx/card.m4a` | `glass_002.ogg` | 同上 | Kenney | CC0 1.0 | 4,754 B |
| 设置试听 | `sfx/preview.m4a` | `confirmation_003.ogg` | 同上 | Kenney | CC0 1.0 | 6,051 B |
| 成就 | `sfx/achievement.m4a` | `sboe.mp3` | [Hyper Ultra Fanfare](https://opengameart.org/content/hyper-ultra-fanfare) | Zane Little Music | CC0 1.0 | 75,415 B |
| 静态场景 BGM | `bgm/calm.m4a` | `Relaxing.mp3` | [Calm Loop](https://opengameart.org/content/calm-loop) | wipics | CC0 1.0 | 235,406 B |
| 答题场景 BGM | `bgm/rhythm.m4a` | `happy loop.mp3` | [Happy Loop](https://opengameart.org/content/happy-loop) | wipics | CC0 1.0 | 244,897 B |

BGM 实际时长：calm 19.31s，rhythm 20.80s；用 `AudioBufferSourceNode.loop = true` 无缝循环。成就音 6.16s。

## 4. 行为保留

- 静音：`sfxVolume = 0` 立即收掉全部音效；`bgmVolume = 0` 淡出并停止 BGM；两档仍写入原设置层。
- 场景：答题/冲刺 `rhythm`，其余 `calm`；切场景 0.9s 交叉淡化；答题时 BGM 压到 0.7 再回弹。
- 页面切换、`visibilitychange`、`uni` 路由拦截：仍会收掉残留音效、后台挂起 `AudioContext`、回前台恢复。
- 低端机降级：`hardwareConcurrency <= 4` 或 `deviceMemory <= 2` 时不做卷积混响，同类声部最多 3 个，BGM 按场景懒加载。
- 资源加载/解码失败：该音效静默跳过，不影响答题主流程；不新增网络依赖。

## 5. 册封面分辨率

- 仓库内 25 张册封面全部是 **640×800 webp（4:5）**，单张 20,008–24,988 B；`backups/`、`outputs/`、`tmp_img_opt_20261107/` 均未找到更高分辨率原件。
- 640×800 与 960×1200 比例一致，但分辨率只有后者的 2/3。按要求**没有放大凑数**。
- 当前选册卡片约 170×212 CSS px；按 3x DPR 计算需要约 510×636 物理像素，640×800 仍足够清晰。**若 960×1200 是用于印刷/大屏/高清素材库的导出规格，则需要重新出图，而不是从现有 640×800 放大。**
- 本次未改封面资源；实际可交付上限就是 640×800。

## 6. 验证

构建：`npm run build:h5` → `npm run cap:sync` → `./gradlew assembleDebug`；另跑 `assembleRelease` 验证 R8 与资源收缩可编译。

H5 产物（与 APK 内 assets 同一份）在 Chromium 390×844 / DPR2 下验证：

| 路径 | 结果 |
|---|---|
| 启动 | 首屏完整，`body.innerText` 367 字，无白屏、无 console error |
| 选册 | 5 学科 + 6 册；6 张封面 `naturalWidth=640, naturalHeight=800`；点册进入关卡地图 |
| 答题 | 剧情引子 → 开始答题 → 题干/选项显示；点错出现红框、✗、正确答案与解析；“下一题”可推进 |
| 结算 | `3/5`、`60%`、用时、清掉/剩余均显示；“再练一轮”350×52、“返回地图/首页”350×44，可点 |
| 图鉴 | 知识图鉴页完整，0/299、锁定态正常（新档） |
| 伙伴出游 | 学习伙伴页完整；出游按钮存在，新档按规则显示“先喂一次饼干 / 当日答题并喂食后…”，非报错 |

音频运行时验证：

- 13/13 个音频请求均 200，无失败。
- `decodeAudioData` 实测：correct 0.29s、achievement 6.16s、calm 19.31s、rhythm 20.80s，全部解码成功。
- 注入 `AudioBufferSourceNode.start` 计数：首页解锁后出现 `loop=true`、时长 19.31s 的 calm BGM 源；进入答题页切为 `loop=true`、时长 20.8s 的 rhythm BGM 源；答错后出现时长 0.53s 的非循环音效源，证明两段 BGM 循环与 SFX 文件播放均真正触发。
- 全程无 console error。

未实测：`adb devices` 为空，无真机/模拟器，APK 安装、覆盖安装、WebView 内首启未实测。release 仅验证可编译与 Capacitor 类未被 R8 删除（`Bridge`、`AppPlugin`、`FilesystemPlugin`、`SharePlugin`、`MainActivity` 均在 dex 中）。

## 7. 交付物

- debug APK：`dist/apk/spacetime-imprint-standalone-debug.apk`
- SHA-256：`5532610abd910b757210ef6b0d70d5de94a8ab40a590c8910fa1eaf860001d68`
- release 验证包（未签名，不用于分发）：`android/app/build/outputs/apk/release/app-release-unsigned.apk`

## 8. Release 签名包（追加，2026-11-30）

release 构建已开 R8（`minifyEnabled` + `shrinkResources`），版本号按要求未改：`versionCode 1800` / `versionName 1.8.0-dev.1`。同一个 unsigned release 产物分别签了两份，代码与资源完全一致（`classes.dex` SHA-256 均为 `75cbfd98f4863b05de023a7b886106e8bd1b9657a11e614972f6f624b3799c79`；入口 `index-BU5NesZ_.js` 在 debug 与两份 release 中均为 `44feb76965ff049a0bae26ac0fbfe9f30cebf0e03522014ba94542620f956e45`）。

| 用途 | 文件 | 大小 | APK SHA-256 | 证书 DN | 证书 SHA-256 |
|---|---|---|---|---|---|
| 覆盖当前 debug 包 | `dist/apk/spacetime-imprint-release-debugsigned.apk` | 11,919,579 B（11.37 MiB / 11.92 MB） | `cedb410fc8c5f671c77cdd30a71141ec8f3edde00d6a69e5252e0f9e2f872407` | `C=US, O=Android, CN=Android Debug` | `a5ff18755b24efb7f4de304ed910ca8234e8228ae95abad6e4e91278b7b4067e` |
| 正式签名备用 | `dist/apk/spacetime-imprint-release-official.apk` | 11,919,579 B（11.37 MiB / 11.92 MB） | `f797e499b7faa62e827484db19b1f6e5d4d6cdf8a5d4dc363baf2aa3f224072d` | `CN=SpaceTime, OU=Dev, O=SpaceTime, L=Beijing, ST=Beijing, C=CN` | `47080f214a397ae7bcacb6cb45dec639ec9a5d103b66316adb9a28958c604c7a` |

- 两份均 `apksigner verify` 通过，v2 + v3 签名，`zipalign` 通过；包名均为 `com.spacetime.imprint`，均非 debuggable。
- debug 签名包的证书 SHA-256 与当前 debug APK 完全一致（`a5ff1875…4067e`），这是能覆盖安装的关键。
- 正式 keystore 两处副本字节一致（文件 SHA-256 `0ef2422aae3c0506fdcacce0fa5b9a25ae4dc3ddc1a10f72c5b2182b9f57c087`），别名 `spacetime`。

### 覆盖安装与数据

| 包 | 覆盖当前 debug 包 | 覆盖后的数据 |
|---|---|---|
| `release-debugsigned.apk` | **能**。同包名、同 `versionCode 1800`、同签名证书；用 `adb install -r` 或系统安装器的“更新”即可 | **保留**。同包名同签名更新不会清 `/data/data/com.spacetime.imprint`，WebView 的 localStorage/IndexedDB 存档继续可用 |
| `release-official.apk` | **不能**。证书与 debug 包不同，会报 `INSTALL_FAILED_UPDATE_INCOMPATIBLE`；强行安装需先卸载 debug 包 | 卸载 debug 包会**丢失**本地存档。它适合干净安装 / 正式渠道，以及覆盖此前同正式证书的包（versionCode 不低于已装版本） |

注意：

- 以上结论基于当前 `dist/apk/spacetime-imprint-standalone-debug.apk` 与 `spacetime-imprint-cloud-debug.apk` 的证书与版本（两者同为 `a5ff1875…4067e` / 1800）；若手机上装的 debug 包是另一台机器用不同 debug keystore 签的，覆盖会失败，需先核对该机 `a5ff1875…4067e` 指纹。
- 当前 debug APK 是 v2-only 签名；release 包是 v2+v3，同一证书在 minSdk 24 设备上可正常覆盖，不需要 v1。
- 当前 `versionCode` 与 debug 包相同（1800），`adb install -r` 允许同版本覆盖；若某个 OEM 安装器拒绝同版本，再按你的要求把 versionCode +1，本次未动。
- 无真机/模拟器（`adb devices` 为空），未实际执行覆盖安装；以上是 `aapt`/`apksigner` 元数据核对结果。

安装命令：

```bash
adb install -r dist/apk/spacetime-imprint-release-debugsigned.apk   # 覆盖 debug，保数据
adb install dist/apk/spacetime-imprint-release-official.apk         # 干净设备/正式渠道
```
