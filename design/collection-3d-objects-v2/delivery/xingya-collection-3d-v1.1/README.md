# 星芽收藏 3D · v1.1 beta.8 接入包

批准版“厚纸卡 + 程序化 3D 藏品”的开发交接包。**未修改正式页面，未创建提交，未执行 App 构建。**

## 开发先读

1. **[INTEGRATION.md](./INTEGRATION.md)**：现有 `collection.vue` 五列网格、详情弹层、未获得状态、GLB/CDN/缓存、性能降级和验收清单。
2. [params/collection-object-map.json](./params/collection-object-map.json)：`his-005`、`his-009`、`challenge_star_300`、通用 locked 映射。
3. [params/render-params.json](./params/render-params.json)：v1.1 最终相机、灯光、曝光、卡壳、材质与资产统计。
4. [v1.1-visual-adjustment.md](./v1.1-visual-adjustment.md)：已确认的去灰/锁定态视觉调整。
5. [collection-3d-objects-handoff.md](./collection-3d-objects-handoff.md)：完整设计/模型历史说明；旧参数以文首时效提示为准。

## 直接查看批准样张

解压后双击 `index.html` 可离线查看静态卡和 WebP；模型台的程序化重建、GLB 导出等高级功能在 `file://` 下可能受浏览器限制，可在本目录启动任意静态 HTTP 服务：

```bash
python3 -m http.server 8841
# http://127.0.0.1:8841/
```

样张是设计参考，**不是可直接替换 `collection.vue` 的正式组件**。`source/` 才是供开发复制的映射、图片组件和 H5 可选实时查看器。

## 资产速览

| 模型 | 数据含义 | GLB | 列表 | 详情 |
|---|---|---:|---|---|
| `bamboo` | `his-005` 竹简 | 405,640 B | 286px WebP/PNG | 512px WebP/PNG |
| `compass` | `his-009` 指南针；盘面内嵌 | 758,144 B | 286px WebP/PNG | 512px WebP/PNG |
| `achievement` | `challenge_star_300` 独立成就 | 652,932 B | 286px WebP/PNG | 512px WebP/PNG |
| `locked` | 所有未获得件的通用封印 | 283,292 B | 286px WebP/PNG | 512px WebP/PNG |

- GLB 合计 **2,100,008 B（约 2.00 MiB）**，19,972 triangles / 20 meshes；无 Draco/Meshopt、无外部 `.bin`。
- 列表 4 张 WebP 合计 **38,258 B**；列表运行时 **0 WebGL**。
- 未获得只使用 `locked` 静态图，不请求真实藏品；其余 **98 件**未映射藏品继续原 2D。
- 真机 FPS/内存尚未测量；不要把设计环境验证当成低端机性能结论。

## 完整性

- `SHA256SUMS`：标准 `<sha256>  <relative-path>`，在包根执行 `sha256sum -c SHA256SUMS`。
- `manifest.json`：逐文件字节数与 SHA-256、资产统计和验证结果。
- `FILELIST.tsv`：路径、字节数、SHA-256 的可读清单。
- `BUILD-INFO.json`：导出时间、源 commit/branch、Git 状态和边界。
- `tests/`：映射单元测试与 GLB 结构校验。

`SHA256SUMS` 不包含自身；`manifest.json` 覆盖除自身和 `SHA256SUMS` 外的全部 payload，`FILELIST.tsv` 与 `BUILD-INFO.json` 也计入校验和。ZIP 外层另有 `.sha256` 文件。

Third-party license: [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
