# 参与开发 · CONTRIBUTING

感谢愿意改进 XI MOD！提交前请先了解本项目的几条原则：

## 开发环境

- Node.js **>= 20**（本项目服务端与前端零 npm 依赖，只使用 Node 内置模块）
- Python **>= 3.10**（仅构建发布包使用，只用标准库）
- Windows 为运行目标；CI 在 Ubuntu 上做语法与数据检查

```bash
# 本地启动
node server.js --port 47990

# 基础检查（语法、版本一致性、必需文件）
npm run check

# 修改 C# 启动器源码后重新编译 XI MOD.exe（Windows，.NET Framework 4.x 自带 csc）
powershell -ExecutionPolicy Bypass -File scripts\build_launcher.ps1

# 启动器自检（应输出 VICEMOD_SELFTEST_OK）
$env:VICEMOD_LAUNCHER_SELFTEST='1'; & '.\XI MOD.exe'

# 构建 Windows 发布包（会附带 runtime/node.exe）
python scripts/build_release.py --out dist --repo owner/repo
```

源码目录：

- `server.js` + `lib/`：本地服务、Mod 管理、存档、翻译、更新等后端逻辑
- `public/`：界面（`v2.html` / `v2.js` / `v2.css` / `v2-i18n.js` 与封面等资源）
- `catalog/`：各公开来源的内置目录种子、界面与 Mod 译文种子、`app-meta.json`
- `launcher/ViceModLauncher.cs`：Windows 启动器源码（`XI MOD.exe` 由它编译）
- `scripts/`：`check.js`（CI/本地检查）、`build_release.py`（发布包构建）、`build_launcher.ps1`（启动器编译）

## 原则

1. **真实能力，拒绝假功能**：不伪造来源、不把静态体检说成杀毒、不伪造在线搜索或下载结果；接口失败或缺少引擎时必须如实提示。
2. **不提交本机数据**：`data/`、`_dev/`、`dist/`、`runtime/`、`screenshots/`、`design/` 与 `.env` 均在 `.gitignore` 中；任何 API Key、Steam 配置、本机路径、下载缓存都不进仓库。
3. **不绕过站点防护**：不加入绕过 Cloudflare、反作弊或站点付费墙的逻辑；需要 Key 的来源保持如实标注。
4. **版本一致**：改动版本时同步 `package.json`、`server.js` 的 `APP_VERSION`、`lib/v2.js` 的 `V2_APP_VERSION`、`public/v2.html` 标题与静态资源查询串、`launcher/ViceModLauncher.cs` 的 `AppVersion`/程序集版本，并运行 `npm run check`；改了启动器要重新编译 `XI MOD.exe`。
5. **提交说明**：写清改了什么、为什么、怎么验证；界面改动尽量附截图（截图放 `screenshots/`，不提交）。

## 提交 PR

- 保持改动聚焦，不混入自动格式化全文件类的无关变更。
- 涉及新依赖的 PR 请先说明必要性（项目当前坚持零依赖）。
- 涉及下载、查毒、更新等安全相关改动，请说明失败路径与安全边界。