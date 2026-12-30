# XI MOD 开源与发布指南 · OPEN SOURCE

本文档说明把 XI MOD 开源到 GitHub 需要做的准备、如何发布新版本，以及客户端如何收到更新推送。

## 一、仓库包含 / 排除的内容

会提交到 GitHub 的源码与资源：
- `server.js`、`lib/`（零依赖 Node 本地服务与同步/查毒/更新逻辑）
- `public/`（界面、样式、脚本、图标）
- `catalog/`（各来源公开目录种子、多语言设置页种子、Mod 内置中文译文种子、`app-meta.json`）
- `launcher/ViceModLauncher.cs` 与 `launcher/README.md`（Windows 启动器源码与构建说明）
- `XI MOD.exe`（由 `launcher/ViceModLauncher.cs` 编译的启动器，发布包同名使用）
- `scripts/`（`check.js`、`build_release.py`、`build_launcher.ps1`）、`.github/workflows/`、`package.json`、`LICENSE`、README 与本文档

**绝不提交**（已写入 `.gitignore`）：
- `data/`：本机设置、API Key、Steam 配置、下载缓存、存档备份、Mod 同步缓存
- `_dev/`、`_sandbox/`、`dist/`、`runtime/`、`screenshots/`、`design/`
- `*.zip`、日志、`.env*`、IDE 与系统临时文件

提交前建议在干净克隆上运行 `npm run check`，并再用 `git status` 确认 `data/` 等目录没有被加入暂存区。仓库根目录外的旧 `VI MOD.exe` 已移出，不再随源码发布。

## 一点五、第三方开源组件

- **liquid-glass-ui v1.1.2** — 上游仓库 `https://github.com/fangzhouxiaohai/liquid-glass-ui`。XI MOD 2.4.0 在 `public/vendor/liquid-glass-ui/` 中内置其构建产物 `liquid-glass.css` 与 `liquid-glass.js`（未修改源码），用于液态玻璃材质、弹簧动效与鼠标光源跟随。上游仓库当前未附独立 LICENSE 文件，本项目仅按原样引用并在此注明来源；如后续上游补充许可证，以该许可证为准。
- **aria2 1.37.0** — 上游仓库 `https://github.com/aria2/aria2`，许可证 GNU GPL v2.0（随包文件 `runtime/aria2-LICENSE.txt`）。XI MOD 2.5.0 在 `runtime/aria2c.exe` 内置 aria2c 可执行文件（来自本机 Motrix 发行版附带构建 `1.37.0-motrix.14`），仅作为独立进程通过本地 JSON-RPC 调用，供下载器模块使用；aria2 源码未修改，若再分发请保留其 GPLv2 许可与源码获取途径。

## 二、如何发布新版本（更新推送链路）

1. 修改 `package.json`、`server.js` 的 `APP_VERSION`、`lib/v2.js` 的 `V2_APP_VERSION`、`public/v2.html` 标题及静态资源查询串、`launcher/ViceModLauncher.cs` 的 `AppVersion` 与程序集版本为同一版本号（如 `2.3.12`），在 Windows 上用 `scripts\build_launcher.ps1` 重新编译 `XI MOD.exe`，提交并推送。
2. 打标签并推送：

```bash
git tag v2.3.12
git push origin v2.3.12
```

3. GitHub Actions 的 `Release` 工作流会自动：
   - 校验标签、`package.json` 与 `lib/v2.js` 版本一致；
   - 运行 `npm run check`；
   - 执行 `scripts/build_release.py --repo "${{ github.repository }}"`，把真实仓库地址写入包内 `catalog/app-meta.json`，并附带官方 Node 运行时与 `XI-MOD-2.3.12.zip` / `.sha256`；
   - 创建对应的 GitHub Release 并附上 zip 与校验文件。

4. 已安装旧版本的用户：客户端启动后约 3.5 秒自动检查 `releases/latest`（之后每 4 小时，以及窗口重新聚焦时节流检查；也可在设置里关闭自动检查或手动强制检查）。发现新版本时：
   - 顶栏出现「发现新版本」按钮；
   - 首次发现会弹一次 toast 提示；
   - 点击可查看更新说明与版本变化，并「一键更新」：服务端把 Release zip 下载解压到 `data/updates/v<版本>/`，生成 `apply-update.bat`；用户关闭 App 后运行该脚本完成覆盖（会同步更新 `lib/public/catalog/runtime/启动器/文档`）。
   - 若 Release 未附带 zip、网络失败或仓库未配置，都会如实提示，不会伪造成功。

5. 如仓库改过名字或需要覆盖默认更新源：设置 → 检查更新与开源 → GitHub 仓库 填 `owner/repo`，或启动时设置环境变量 `VIMOD_GITHUB_REPO`。发布包的 `catalog/app-meta.json` 是内置默认更新源。

## 三、首次上传 GitHub 步骤

当前机器如未安装 Git，可先安装 Git for Windows（或使用 GitHub Desktop），然后在 GitHub 新建空仓库（不要勾选自动生成 README/LICENSE），再执行：

```bash
cd ViceMod
git init
git branch -M main
git add .
git status   # 确认 data/、dist/、runtime/ 等都被 .gitignore 排除
git commit -m "chore: XI MOD 2.3.12 open source"
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

然后在 Actions 页面确认 CI 通过；之后按上面的 tag 流程发布第一个 Release 即可。**发布后请用真实 GitHub 仓库做一次验证**：打一个测试版本号（例如 `v2.3.12`），确认 Release 自动生成、安装包带 `catalog/app-meta.json`、旧客户端能收到真实更新提示。

## 三点五、源码包（无需 Git 也能先检查）

`dist/XI-MOD-2.3.12-source.zip` 是只包含仓库白名单文件的源码包：解压后可直接 `git init && git add .` 推送；**不含** `data/`、`_dev/`、`_sandbox/`、`dist/`、`runtime/`、`screenshots/`、`design/` 与本机配置/密钥。`dist/` 目录本身在 `.gitignore` 里，不会进入仓库。

## 四、本地模拟验证更新流程

在没有真实 GitHub 仓库时，可用环境变量把 API 指向本地 mock 服务验证客户端链路（只代表模拟通知，不代表线上已发布）：

```bash
set VIMOD_GITHUB_REPO=test/ximod
set VIMOD_GITHUB_API_BASE=http://127.0.0.1:47997
node server.js --port 47990
```

mock 服务提供 `GET /repos/test/ximod/releases/latest` 返回一个高于当前版本的版本号与本地 zip 资产地址，即可测试自动检查、顶部按钮、更新弹窗与一键更新 staging。