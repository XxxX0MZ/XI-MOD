# XI MOD 2.3.23 · 有史以来最强的全游戏 Mod 管理器 / The Most Powerful All-in-One Mod Manager for Windows

**GTAVIMOD / GTA VI Mod Manager / 全游戏 Mod 平台**

[简体中文](#简体中文) · [English](#english) · [更新说明 / Release Notes](#更新说明--release-notes)

当前版本 / Version：**2.3.23**（2026-12-28）  
作者 / Author：**XxxX** · 感谢 / Thanks：**NO cap**  
反馈邮箱 / Feedback：**3284954548@qq.com**  
开源许可证 / License：[MIT](./LICENSE)

> 相关文档 / Docs：[OPEN_SOURCE.md](./OPEN_SOURCE.md) · [CONTRIBUTING.md](./CONTRIBUTING.md) · [SECURITY.md](./SECURITY.md) · [CHANGELOG.md](./CHANGELOG.md)

---

# 简体中文

## 这是什么

**XI MOD（GTAVIMOD）** 是有史以来最强的 Windows 全游戏 Mod 管理器，也是目前对 **GTA VI 移植版 / PC 兼容环境**支持最完整的 Mod 平台。它最初为 GTA VI 深度适配，现在已经升级成不限游戏数量的全能 Mod 工作台：

- 深度支持 **GTA VI 移植版与社区启动/加载器生态**：VODKA、Vodka Continued、Larp More Better（LMB）、VIctory、Darner、VISE、ViceHook、phone-kit、RPF 覆写、Luau 脚本与社区修改器都能统一识别和管理。
- 统一管理你电脑上的游戏库与 Mod，支持 GTA VI、Minecraft、Skyrim、赛博朋克 2077、艾尔登法环、影之刃零、星露谷、博德之门 3 等不限数量的游戏。
- 内置真实的 Mod 目录与多站点搜索：Nexus Mods 公共目录、Thunderstore、Modrinth、GameBanana、GitHub 等，支持全网搜索、自动翻译和一键下载。
- 把顶级 Mod 管理器该有的功能全部装进一个本地 App：找 Mod、下载、导入、启用/停用、文件级冲突检测、依赖图、存档备份还原、查毒、游玩时长、Steam 成就、启动游戏与自动更新，一站式完成。
- 数据全部保存在本机 `data/`，不需要注册 XI MOD 账号，也不会上传你的 Mod 文件或游戏存档。

## 第一次使用：5 分钟上手

### 1. 下载与启动

1. 下载最新版压缩包并解压到一个空文件夹，例如 `D:\XI-MOD-2.3.18`（不要解压到桌面或系统目录里）。
2. 双击 **`XI MOD.exe`**。
3. 启动器会自动启动随包附带的本地服务 `runtime\node.exe`（只监听 `127.0.0.1`），并用 WebView2 / Edge 窗口打开界面。
4. 关闭窗口即退出 App，本地服务也会一起结束。
5. **不需要自己安装 Node.js**，`runtime\node.exe` 已随包附带；如果 Windows 提示缺少 WebView2，可安装 Microsoft Edge WebView2 Runtime，或让启动器回退到 Edge 窗口。

> 第一次打开会自动扫描本机已安装的游戏、Steam 库和常见启动器；之后可在「设置 → 游戏目录更新源」或游戏专题页里修改路径。

### 2. 游戏库

- **查看游戏**：主页展示你库里已有的游戏，每张卡片显示就绪度、游玩时长与配置状态。
- **扫描本机**：游戏库顶部「扫描本机」会只读检查 Steam、Epic、WeGame、Riot、腾讯游戏与 Windows 注册表，勾选后加入游戏库。
- **添加游戏**：点「添加游戏」可按名称搜索内置目录、GameBanana 公开总表和 Steam 官方商店，也可以手动填写游戏名和安装路径。
- **游戏专题页**：点任意游戏卡片进入专题页，可管理该游戏的 Mod、路径与适配、前置环境、启动器排行、攻略玩法、进度与成就、存档备份。

### 3. 按需精校（路径与适配）

第一次给某款游戏装 Mod 前，进入专题页的「路径与适配」点「按需精校」：

1. App 会真实检查游戏安装目录、启动 exe、Mod 目录、加载器/前置与存档目录。
2. 检查结果会让你确认或补选路径；GTA VI 支持 VODKA / Vodka Continued / LMB / VISE / ASI 通用目录等多启动器环境。
3. 确认后写入该游戏的专属配置，之后才能安全导入或启停 Mod。
4. 不想导入错位置时，先精校一次，再回来装 Mod。

### 4. Mod 推荐：三种找 Mod 方式

进入顶部「Mod 推荐」，上方有三个大入口：

1. **库内推荐**：浏览已收录的 Mod 目录，可按游戏、主分类、标签、来源、收藏、已安装等筛选；支持分页、卡片详情、自动翻译和来源页跳转。
2. **全网搜索**：跨外部站点实时搜索 Mod。
   - 默认搜索 **Nexus Mods** 与 **Thunderstore**（无需 Key，直接可用）；配置 CurseForge Key 后会自动出现 CurseForge。
   - 输入英文关键词通常更容易搜到，例如 `night sky`、`save`、`NSFW`、`sandbox`。
   - 结果卡片会显示来源、版本和是否可下载；标题与简介默认自动翻译成当前界面语言，并带「机翻」标签。
   - 右上角可切换「自动翻译：开 / 翻译外文」，关闭后查看原文；点卡片标题可看原始标题。
   - 带「下载这个 Mod」按钮的结果会直接进入下载页；没有直链的结果点「打开原网页」查看或登录下载。
3. **风灵月影修改器**：从官方站 `flingtrainer.com` 搜索修改器，选择目标游戏后可「下载并部署」到游戏目录的 `Trainers/`（仅建议单机模式使用）。

### 5. 导入本地 Mod

- 直接把 `.zip / .7z / .rar` 压缩包或整个文件夹**拖进窗口**，或点顶部「导入 Mod」选择文件。
- 流程：上传 → 解压/识别结构 → 安装计划预览 → 备份并确认覆盖 → 安装启用。
- App 会区分 VISE 插件、phone-kit App、RPF 覆写、Luau 脚本、ASI/DLL Mod、KAW 武器包等类型，并把文件放入对应 Mod 目录。
- **安全规则**：
  - 不执行 Mod 包内的 `exe / bat / cmd / ps1` 安装器。
  - 不覆盖加载器核心文件（如 `vise_core.dll`、`vise-*.asi`、`phone-kit.asi`）。
  - 覆盖同名文件前会先备份到 `data/v2/import-backups/`，并二次确认。
  - 游戏或启动器正在运行时，会阻止安装、启停和卸载。

### 6. 下载 Mod

顶部「下载」页：

1. 把 Mod 下载链接粘贴到「1. 粘贴 Mod 下载链接」，也可以点「粘贴」读取剪贴板。
2. 可选「2. 保存到哪个游戏」。
3. 点「开始下载」。
4. 下载完成后，在下载任务右侧点「导入到游戏」；也可以点「打开文件」自己处理。

高级选项默认折叠，一般不用改：保存名称、期望 SHA256、备用镜像、同时下载连接数（4 / 8 / 16，默认 8）。下载器支持断点续传、暂停/继续、多连接分片和本地缓存秒传。

### 7. 设置 → 站点与账号（怎么配置）

**新手记住一句话：不填任何 Key 也能正常搜索和下载常用站点。**

- 已经能用、无需配置：Thunderstore、Nexus Mods 公共目录、Modrinth、GameBanana、GitHub。
- **CurseForge API Key（可选）**：只有想搜 CurseForge 的 Mod（如 Minecraft）时才需要填。
  1. 点「去申请 CurseForge Key」打开官网并登录。
  2. 在控制台创建一个 API Key 并整串复制。
  3. 回到 XI MOD 粘贴到输入框，点「保存」，再点「测试」；显示测试通过即可。
- **更多可选 Key（一般不用填）**：Steam Web API Key（Steam 创意工坊 / 成就）、VirusTotal API Key（云端查毒补充）、GitHub Token（增加 GitHub 搜索仓库数量）、mod.io API Key。这些 Key 全部只保存在本机，不会提交到仓库。
- **高级折叠区**：同步中心、自动同步全站目录、翻译术语词典与术语表、来源连通性诊断都在「同步、翻译术语与诊断（高级）」里，一般不用动。

### 8. 启动游戏与 GTA VI 多启动器

- 游戏专题页左侧有「启动游戏」按钮，可选择通过启动器启动或直接启动游戏本体。
- **GTA VI 移植版/PC 兼容环境全覆盖**：支持自动识别多种社区启动器与加载器环境，包括 VODKA、Vodka Continued、Larp More Better（LMB）、LarpCity / LARP、larp-amd、VODKA-RDNA、MiniXS、VIctory、Darner、VISE 等。
- 支持 GTA VI 常见 Mod 形态：VISE 插件、phone-kit 手机 App、RPF 覆写、Luau 脚本、ASI/DLL 与社区修改器；前置检测会按当前启动器真实目录动态判断。
- 启动失败时会告诉你缺少哪个 exe 或路径不对，并引导到「路径与适配」修正。
- XI MOD 不会自动下载或替换启动器版本，也不会修改游戏画质设置。

### 9. 存档备份与还原

- 专题页「存档备份」可一键备份当前存档，并在列表中查看快照。
- 还原前会自动再做一份 `pre-restore-` 安全快照，再覆盖回原存档目录。
- **还原前请先退出游戏**；XI MOD 不会修改或上传你的存档内容。

### 10. Mod 安全检查（查毒）

专题页「Mod 管理」提供单条或批量查毒：

- Windows Defender（系统开启时调用只读扫描）、ClamAV（本机安装时自动加入）以及可选的 VirusTotal API 哈希查询会显示真实明细。
- 没有可用杀毒引擎时只显示「静态风险体检」，并明确说明不是安全结论，不会把静态体检伪装成杀毒结果，也不会自动删除 Mod。
- VirusTotal 只按文件 SHA256 查询，不上传 Mod 文件本体。

### 11. 外观、语言与更新

- **外观与主题**：深色 / 浅色 / 跟随系统；可按游戏切换氛围色、调整 UI 缩放（75%–150%，`Ctrl + =` / `Ctrl + -` / `Ctrl + 0`）、封面焦点与减少动画。
- **界面语言**：支持跟随系统、简体中文、繁體中文、English、日本語、한국어、Deutsch、Français、Español、Português、Русский、Italiano、العربية、Türkçe、Tiếng Việt、ไทย、Bahasa Indonesia 等 16 种界面；外文 Mod 标题和简介会随界面语言自动翻译。
- **自动更新**：设置 → 更新与开源里可以看到内置 GitHub 仓库 `zhangjintao3030-ai/XI-MOD`，支持自动检查 Release、查看更新说明并下载更新包。
- **快捷键**：`Ctrl+K` 打开命令面板；`Esc` 关闭弹窗；拖拽压缩包到窗口可直接导入；`Ctrl + 滚轮` 缩放界面。

### 12. 常见问题

- **打开后提示缺少 WebView2 / 没有出现窗口**：检查是否解压完整（包含 `runtime\node.exe` 和 `XI MOD.exe`），并确认系统里有 Microsoft Edge 或 WebView2 Runtime。
- **杀毒软件误报**：XI MOD 会启动本地 Node 服务和本地 HTTP 服务，部分杀软可能误报；请把整个解压目录加入信任，但不要从陌生来源下载二次打包版本。
- **某个站点搜不到**：先在「设置 → 站点与账号」确认该站点是否需要 Key；全网搜索只显示当前可用站点。ModDB 有 Cloudflare 验证，可能临时不可用，属正常现象。
- **自动翻译没生效**：确认右上角显示「自动翻译：开」；翻译接口限流或断网时会保留原文并提示未翻译数量，稍后重试即可。
- **下载按钮点了没反应**：确认链接是直链且来源站允许下载；需要登录的来源请点「打开原网页」登录后下载，再把文件拖进 XI MOD 导入。
- **游戏运行中不能安装/启停 Mod**：先关闭游戏和对应启动器（如 VODKA），再回到 XI MOD 重新检测。
- **反馈问题**：到仓库 GitHub Issues 提交，或发邮件到 `3284954548@qq.com`；设置 → 诊断报告可生成反馈日志 ZIP，附在反馈里即可。

### 使用边界（如实说明）

- Nexus Mods 使用官方公开目录与匿名 GraphQL 接口，下载仍取决于来源站是否允许直接下载或要求登录。
- CurseForge 需要你自己的个人 API Key；mod.io 与 Steam 创意工坊也需要各自的 Key。
- ModDB 走网页索引，可能遇到 Cloudflare 人机验证而失败，XI MOD 会如实显示失败原因，不伪造结果。
- 自动翻译是机器翻译，已缓存的结果会优先复用；专业术语和 Mod 专有名词可能存在翻译偏差，可关闭自动翻译看原文。
- XI MOD 不提供盗版游戏、绕过反作弊或在线联机作弊功能；在线游戏（如战地、无畏契约、PUBG）会明确标注不支持 Mod。

---

# English

## What is XI MOD?

**XI MOD (GTAVIMOD)** is the most powerful all-in-one mod manager ever built for Windows — and the most complete mod platform for **GTA VI ports and PC-compatible environments**. It started as a deep GTA VI mod manager and has grown into an unlimited multi-game mod workstation:

- **Deep support for GTA VI ports and community launcher/loader stacks**: VODKA, Vodka Continued, Larp More Better (LMB), VIctory, Darner, VISE, ViceHook, phone-kit, RPF overrides, Luau scripts, and community trainers are detected and managed in one place.
- Manage every game in your library with no fixed game limit — GTA VI, Minecraft, Skyrim, Cyberpunk 2077, ELDEN RING, Phantom Blade Zero, Stardew Valley, Baldur's Gate 3, and more.
- Discover mods from real catalogs and live sources: Nexus Mods public catalog, Thunderstore, Modrinth, GameBanana, GitHub, and more — with web search, auto-translation, and one-click downloads.
- Everything a top-tier mod manager should have, in one local app: discovery, downloads, imports, enable/disable, file-level conflict detection, dependency graph, save backup/restore, malware scans, playtime tracking, Steam achievements, game launching, and auto-updates.
- Everything runs locally. Your data stays in `data/` on your PC; no XI MOD account is required, and your mod files and saves are not uploaded.

## Quick Start (5 Minutes)

### 1. Download and launch

1. Download the latest release ZIP and extract it into an empty folder, e.g. `D:\XI-MOD-2.3.18` (avoid Desktop or system folders).
2. Double-click **`XI MOD.exe`**.
3. The launcher starts the bundled local service `runtime\node.exe` (listening only on `127.0.0.1`) and opens the UI in a WebView2 / Edge window.
4. Closing the window exits the app and stops the local service.
5. **No separate Node.js installation is needed** — `runtime\node.exe` is bundled. If WebView2 is missing on your system, install Microsoft Edge WebView2 Runtime or let the launcher fall back to an Edge app window.

> On first launch, XI MOD scans installed games, Steam libraries, and common launcher folders. You can adjust paths later under Settings → Game Catalog Sources or on each game's topic page.

### 2. Game library

- **Library**: the home screen shows your games with readiness, playtime, and configuration status.
- **Scan this PC**: reads Steam, Epic, WeGame, Riot/Tencent games, and the Windows registry (read-only), then lets you add discovered games.
- **Add game**: search built-in catalogs, the public GameBanana index, or the official Steam Store, or enter a name and install folder manually.
- **Game topic page**: manage mods, paths & calibration, prerequisites, launcher rankings, guides, progress/achievements, and save backups for each game.

### 3. On-demand calibration (Paths & Calibration)

Before installing mods for a game for the first time, open the game's topic page → **Paths & Calibration** → **Calibrate**:

1. XI MOD checks the real game folder, launch executable, mod folders, loaders/prerequisites, and save locations.
2. Confirm or pick the correct paths. GTA VI supports multiple community launchers/loaders such as VODKA, Vodka Continued, LMB, VISE, and generic ASI folders.
3. After confirmation, the profile is saved for that game so imports and toggles write to the right place.
4. Calibrate first, then import mods — this prevents mods from being placed in the wrong folder.

### 4. Mod recommendations: three ways to find mods

Open **Mod Recommendations** in the top bar. You will see three large tabs:

1. **Library recommendations**: browse the local mod atlas with filters for game, category, tags, source, favorites, and installed mods. Cards show details, source links, and automatic translations.
2. **Web search**: search external mod sites in real time.
   - Searches **Nexus Mods** and **Thunderstore** by default (no key required). CurseForge appears automatically once you configure its API key.
   - English keywords usually work best, e.g. `night sky`, `save`, `NSFW`, `sandbox`.
   - Result cards show source, version, and download availability. Titles and summaries are automatically translated into your UI language and marked **机翻 / MT**.
   - Use **Auto translate: On / Translate** at the top right to toggle translations. Hover a translated title to see the original.
   - Click **Download this Mod** (下载这个 Mod) to send a direct result to the downloader. If no direct link is available, click **Open original page** (打开原网页) to view it or sign in on the source site.
3. **FLiNG Trainer**: search trainers from the official `flingtrainer.com` site and deploy them to `<game folder>/Trainers/` for the selected game. Use single-player only.

### 5. Import local mods

- Drag and drop `.zip / .7z / .rar` archives or whole folders into the window, or click **Import Mod** in the top bar.
- Flow: upload → extract/inspect structure → review install plan → back up and confirm overwrite → install & enable.
- XI MOD recognizes VISE plugins, phone-kit apps, RPF overrides, Luau scripts, ASI/DLL mods, KAW weapon packs, and more, placing files in the correct mod folders.
- **Safety rules**:
  - Installers inside mod archives (`exe / bat / cmd / ps1`) are never executed.
  - Core loader files (such as `vise_core.dll`, `vise-*.asi`, `phone-kit.asi`) are protected.
  - Existing files are backed up to `data/v2/import-backups/` before overwrite and require confirmation.
  - Installing, toggling, and uninstalling are blocked while the game or its launcher is running.

### 6. Downloads

Open **Downloads** in the top bar:

1. Paste a mod download URL under **1. Paste mod download link** (or click **Paste** to read the clipboard).
2. Optionally choose **2. Save to game**.
3. Click **Start Download**.
4. When finished, click **Import to game** on the task row, or **Open file** to handle it manually.

Advanced options are collapsed by default: filename, expected SHA256, mirror URLs, and simultaneous connections (4 / 8 / 16, default 8). The downloader supports resumable downloads, pause/resume, multi-connection ranges, and local cache hits.

### 7. Settings → Sites & Accounts (how to configure)

**Rule of thumb: you do not need any API key to search and download from the common sites.**

- Ready to use, no key required: Thunderstore, Nexus Mods public catalog, Modrinth, GameBanana, GitHub.
- **CurseForge API Key (optional)** — only needed if you want to search CurseForge (e.g. Minecraft):
  1. Click **Get CurseForge Key** and sign in to the official console.
  2. Create an API key and copy the whole key.
  3. Paste it into XI MOD, click **Save**, then **Test**. A passing test means it works.
- **More optional keys (usually skip)**: Steam Web API Key (Steam Workshop / achievements), VirusTotal API Key (cloud hash lookup), GitHub Token (higher GitHub search quota), and mod.io API Key. These keys are stored locally and are never committed to the repository.
- **Advanced (collapsed)**: sync center, automatic catalog sync, translation glossary/terms, and source connectivity diagnostics.

### 8. Launching games & GTA VI launchers

- The **Launch Game** button on a game's topic page can launch through a configured launcher or directly through the game executable.
- **Full GTA VI port / PC-compatible coverage**: XI MOD recognizes community launchers/loaders including VODKA, Vodka Continued, Larp More Better (LMB), LarpCity / LARP, larp-amd, VODKA-RDNA, MiniXS, VIctory, Darner, and VISE.
- Supports common GTA VI mod formats: VISE plugins, phone-kit apps, RPF overrides, Luau scripts, ASI/DLL mods, and community trainers. Prerequisite checks dynamically follow the active launcher folder.
- If launching fails, XI MOD reports the missing executable or invalid path and points you to **Paths & Calibration**.
- XI MOD does not download or replace launchers automatically, and does not change your game graphics settings.

### 9. Save backups & restore

- Use **Save Backups** on a game topic page to create snapshots and browse existing ones.
- Before restoring, XI MOD creates a `pre-restore-` safety snapshot, then writes the selected backup back to the save folder.
- **Exit the game before restoring.** XI MOD never uploads your saves.

### 10. Mod safety / antivirus scan

On a game topic page → **Mod Management**, scan one mod or all installed mods:

- Real engines are used when available: Windows Defender (read-only scan), ClamAV if installed, and optional VirusTotal hash lookup.
- If no antivirus engine is available, the result is clearly labeled **static risk check only — not a safety verdict**. XI MOD does not pretend static checks are antivirus scans and never deletes mods automatically.
- VirusTotal only queries file SHA256 hashes; mod files themselves are not uploaded by XI MOD.

### 11. Appearance, language & updates

- **Appearance**: dark / light / follow system, per-game accent palettes, UI scale 75%–150% (`Ctrl + =` / `Ctrl + -` / `Ctrl + 0`), cover focus, and reduced motion.
- **UI languages**: Follow system, Simplified Chinese, Traditional Chinese, English, Japanese, Korean, German, French, Spanish, Portuguese, Russian, Italian, Arabic, Turkish, Vietnamese, Thai, Indonesian (16 languages). Foreign mod titles and summaries are automatically translated to match the UI language.
- **Auto-update**: Settings → Updates & Open Source shows the built-in GitHub repository `zhangjintao3030-ai/XI-MOD`, checks Releases, shows release notes, and downloads update packages.
- **Shortcuts**: `Ctrl+K` opens the command palette; `Esc` closes dialogs; drag archives onto the window to import; `Ctrl + wheel` zooms the UI.

### 12. FAQ

- **No window / missing WebView2**: make sure the ZIP was fully extracted (`XI MOD.exe` + `runtime\node.exe` present) and Microsoft Edge or WebView2 Runtime is installed.
- **Antivirus warning**: XI MOD starts a local Node service and local HTTP server, which some scanners flag. Add the extracted folder to your trust list, and only download builds from this official repository.
- **A source returns nothing**: check whether that site needs an API key under Settings → Sites & Accounts. Only available sources are shown in Web Search. ModDB uses web indexing and may temporarily fail Cloudflare verification.
- **Auto translation didn't appear**: make sure **Auto translate: On** is enabled. If the translation service is rate-limited or offline, original text is kept and the number of untranslated entries is reported; retry later.
- **Download button does nothing**: the source may require login or not offer a direct link. Click **Open original page**, download there, then drag the file into XI MOD.
- **Cannot install/toggle while game is running**: close the game and launcher (e.g. VODKA), then re-check in XI MOD.
- **Feedback**: open a GitHub Issue or email `3284954548@qq.com`. Settings → Diagnostics can generate a feedback log ZIP to attach.

### Honest boundaries

- Nexus Mods uses its public catalog and anonymous GraphQL endpoints; actual downloading depends on whether the source allows direct downloads or requires sign-in.
- CurseForge requires your own personal API key; mod.io and Steam Workshop also require their own keys.
- ModDB relies on web indexing and may hit Cloudflare verification; failures are reported honestly rather than faked.
- Auto translation is machine translation. Cached results are reused first; proper nouns and mod-specific terms may vary — turn auto translation off to see the original text.
- XI MOD does not provide pirated games, anti-cheat bypasses, or online cheating. Competitive online games (Battlefield, VALORANT, PUBG, etc.) are explicitly marked as not supporting mods.

---

# 更新说明 / Release Notes

## 2.3.23 更新：全网搜索接入自动翻译，站点与账号配置小白化

### 中文

- **全网搜索支持自动翻译**：搜索结果标题和简介接入与「库内推荐」同一套自动翻译与译文缓存，默认显示当前界面语言（机器翻译），带「机翻」标记；工具栏可开关「自动翻译」，关闭后显示原文。
- **全网搜索页简化**：默认只查询可直接使用的 Nexus Mods、Thunderstore（配置 CurseForge Key 后自动出现 CurseForge），未连接或需 Key 的站点不再占用大版面；「转入下载器」改为「下载这个 Mod」，「查看来源」改为「打开原网页」，搜索框和空状态提示也改得更直白。
- **设置 → 站点与账号小白化**：顶部先说明「不填 Key 也能用哪些站点」；CurseForge Key 给出 1-2-3 三步操作；Steam / VirusTotal / GitHub Token / mod.io 收进「更多可选 Key」折叠区；同步中心、自动同步、翻译术语词典和连通性诊断收进「高级」折叠区。
- **GitHub 仓库 About**：已填写包含 GTAVIMOD 与 GTA VI 的仓库描述，并添加 `gtavimod`、`gta6mod`、`gtamod`、`gta6mods`、`mod-manager` 等 Topics。

### English

- **Auto translation for Web Search**: titles and summaries in web search results now use the same auto-translation pipeline and cache as Library Recommendations. They display in the current UI language (machine translation) with an **MT** badge, and can be toggled from the toolbar.
- **Simplified Web Search page**: only usable sources are shown by default — Nexus Mods and Thunderstore (CurseForge appears automatically after its API key is configured). Unavailable or key-required sources no longer take up a large status panel. **Send to downloader** was renamed to **Download this Mod**, and **View source** to **Open original page**; search and empty-state copy were also simplified.
- **Beginner-friendly Settings → Sites & Accounts**: the page first explains which sites work without keys; CurseForge key setup is a 1-2-3 guide; Steam / VirusTotal / GitHub Token / mod.io are folded under **More optional keys**; Sync Center, auto catalog sync, translation glossary, and connectivity diagnostics are folded under **Advanced**.
- **GitHub repository About**: repository description now includes GTAVIMOD and GTA VI, with topics including `gtavimod`, `gta6mod`, `gtamod`, `gta6mods`, `mod-manager`, and more.

## 2.3.22 更新：署名改为「作者 XxxX · 感谢 NO cap」，补充 GTAVIMOD 搜索关键词

- **修改全站署名**：按作者要求，将设置页、关于、页面页脚、经典界面、反馈日志包、启动器元数据与 `package.json` 的署名统一改为「作者 XxxX · 感谢 NO cap」，反馈邮箱保持 `3284954548@qq.com`。
- **方便 GitHub 搜索**：README 顶部加入 `GTAVIMOD` / `GTA VI Mod Manager` 关键词；同时在仓库 About 的 Description 和 Topics 里填写 `GTAVIMOD`、`GTA VI Mod Manager`、`gta6`、`mod-manager` 等关键词。

## 2.3.21 更新：修复界面重叠与内置浏览器拦截，重做下载页和推荐三入口

- **修复游戏专题页按钮重叠**：左侧操作区的「管理 Mod / 重新精校 / 卸载游戏 / 从库中移除」改为自动两列网格排列，按钮不再挤压、换行错位或文字重叠。
- **下载页小白化**：改成「1. 粘贴下载链接 → 2. 选择游戏（可选） → 开始下载」两步主线，新增剪贴板「粘贴」按钮；保存名称、备用镜像、SHA256、连接数收进「高级选项」默认折叠；空状态改为三步图文引导，任务统计条只在有任务时显示。
- **内置浏览器修复与按钮重做**：修复本机代理 fake-IP 网段（198.18.0.0/15）被误判为内网导致 GitHub 等公开网站被拦截的问题；「前往」改为明确的「打开网址」并支持回车打开、空链接/格式错误提示；原右上角小图标改为醒目的「用系统浏览器打开」文字按钮，点击会打开当前输入框里的网址并提示结果。
- **Mod 推荐三入口更醒目**：把「库内推荐 / 全网搜索 / 风灵月影修改器」从右上角小胶囊移到英雄区下方独立大按钮栏，选中项高亮描边、图标填色并显示「当前」标记。
- **发布说明**：GitHub Actions 发布新版本时从 `CHANGELOG.md` 读取对应版本说明并写入 Release 页面。

## 2.3.20 更新：修复非系统盘卸载判断，Steam 时长读取去重

- 修复一键卸载误拦截：修正安全目录检查把其它盘符路径长度与 Program Files 比较的问题；非系统盘游戏目录现在能正确进入卸载确认，仍保护磁盘根目录、Program Files / Windows / WindowsApps / Users 根等系统位置。
- Steam 本地时长读取去重：多个账号与大小写重复路径只读取一次 localconfig.vdf；非 Steam 游戏通过本机进程计时与可读存档字段统计。
- 包含 2.3.19 的游玩时长同步、一键卸载、内置更新仓库与 XxxX · 感谢 NO cap 署名。

> 更早版本的更新记录见 [CHANGELOG.md](./CHANGELOG.md) 与 GitHub Releases 页面。

---

## 目录结构 / Project Layout

```text
XI MOD/
├─ XI MOD.exe                 Windows launcher (C# WinForms, built from launcher/ViceModLauncher.cs)
├─ launcher/                  Launcher source and build notes
├─ runtime/node.exe           Bundled Node.js runtime (no system Node.js needed)
├─ server.js                  Local HTTP service (127.0.0.1, token-protected)
├─ scripts/                   check.js, build_release.py, build_launcher.ps1
├─ catalog/                   Public mod catalog seeds, translation seeds, app metadata
├─ lib/                       Local service modules (v2, catalog, translate, antivirus, ...)
├─ public/                    UI (v2.html / v2.js / v2.css / v2-i18n.js, covers, icons)
├─ data/                      Runtime data, settings, caches, backups (never committed)
├─ .github/workflows/         CI checks and automatic GitHub Release publishing
├─ LICENSE                    MIT License
├─ CONTRIBUTING.md            Contribution guide
├─ SECURITY.md                Security policy and known boundaries
├─ OPEN_SOURCE.md             Open-source and release guide
└─ README.md                  This document
```

## 开发与构建 / Build from Source

```powershell
# Check syntax, version consistency, and required files
runtime\node.exe scripts\check.js

# Rebuild the Windows launcher (Windows only)
powershell -ExecutionPolicy Bypass -File scripts\build_launcher.ps1

# Build the release ZIP and SHA256
python scripts\build_release.py --out dist --repo zhangjintao3030-ai/XI-MOD
```

发布新版本时 / When publishing a release:

1. 更新版本号并同步 `package.json`、`server.js`、`lib/v2.js`、`public/v2.html`、启动器源码与 `CHANGELOG.md`。 / Bump the version consistently and update `CHANGELOG.md`.
2. `CHANGELOG.md` 中每个新版本段落必须同时包含中文与 English 更新说明；GitHub Actions 会读取对应版本段落作为 Release 说明。 / Each new version section in `CHANGELOG.md` must include both Chinese and English notes; GitHub Actions uses that section as the Release description.
3. 提交并推送标签 `vX.Y.Z`，Actions 会自动运行检查、构建压缩包并创建 Release。 / Commit, push tag `vX.Y.Z`, and let Actions build and publish the Release.

---

## License & Credits

MIT License © 2026 **XxxX** · Thanks: **NO cap**  
Feedback: **3284954548@qq.com**

XI MOD 与 Rockstar Games、Nexus Mods、Thunderstore、CurseForge、Modrinth、GameBanana、GitHub 等第三方平台无隶属关系；所有第三方 Mod、启动器与修改器的版权归各自作者所有。  
XI MOD is not affiliated with Rockstar Games, Nexus Mods, Thunderstore, CurseForge, Modrinth, GameBanana, GitHub, or any other third-party platform. All third-party mods, launchers, and trainers belong to their respective authors.