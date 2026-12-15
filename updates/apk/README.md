# updates/apk/

签名后的 APK 放在这里，目录本身会随站点一起部署。

- 文件名建议：`spacetime-<versionName>-<versionCode>.apk`，例如 `spacetime-2.0.7-2007.apk`。
- 必须与 `updates/version.json` 的 `packages.apk.url` 一致，并把真实 sha256 填到 `packages.apk.sha256`。
- `apkVersion` 必须是 APK 的 Android `versionCode`（见 `android/app/build.gradle`），不是 versionName。
- 本目录不放 APK 时，请把 `version.json` 的 `apkVersion` 设为不高于当前版本，避免提示无包可下。
