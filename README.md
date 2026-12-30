# XI MOD

**A local-first, all-in-one Mod manager for Windows — built with first-class support for GTA VI ports and community launchers, and ready for every game in your library.**

[![Version](https://img.shields.io/badge/version-2.5.2-7dd3fc?style=flat-square)](CHANGELOG.md)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%20%2F%2011-60a5fa?style=flat-square)](#english)
[![License](https://img.shields.io/badge/license-MIT-34d399?style=flat-square)](LICENSE)
[![GitHub](https://img.shields.io/badge/GitHub-XxxX0MZ%2FXI--MOD-181717?style=flat-square&logo=github)](https://github.com/XxxX0MZ/XI-MOD)

[English](#english) · [简体中文](#简体中文) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

---

## English

### What is XI MOD?

XI MOD is a desktop Mod manager that brings Mod discovery, intelligent search, AI-assisted recommendations, downloads, installation, launch management, backups, diagnostics, and community features into one local Windows app. It was originally built around GTA VI ports and their community loader ecosystem, and it manages an unlimited number of games — Minecraft, Skyrim, Cyberpunk 2077, ELDEN RING, Baldur's Gate 3, Stardew Valley, and any game you add yourself.

No XI MOD account is required. Settings, catalogs, comments, backups, and Mod files stay in the local `data/` directory and are never uploaded by XI MOD.

### Core highlights

- **Motrix-style downloader with aria2** — a dedicated Downloader module with its own aria2c engine: HTTP/HTTPS/FTP/SFTP direct links, .torrent files with per-file selection, magnet links, multi-link batch input, resume, global/per-task speed limits, seeding, download history and a local RPC control panel. The Downloader page lists every supported protocol up front.
- **Liquid Glass UI with six Vice Glass themes** — rebuilt on the open-source `fangzhouxiaohai/liquid-glass-ui` engine with live light-source highlights, rounded glass surfaces and motion throughout; choose Obsidian Champagne, Pearl Tide, Arctic Ice, Dusk Amethyst, Emerald Noir or Ember Sunset in Settings → Appearance & Theme.
- **Mod card & list views** — Mod Management opens in a card grid by default, with staggered card entrance, a compact list toggle, click-to-open details, and an original-site shortcut right on each card that has a source URL.
- **GTA VI first-class support** — recognizes VODKA, Vodka Continued, Larp More Better (LMB), LarpCity / LARP, larp-amd, VODKA-RDNA, MiniXS, VIctory, Darner, VISE, ViceHook, phone-kit, RPF overrides, Luau scripts, ASI/DLL Mods, KAW packs, and community trainers.
- **GTA6MOD Chinese community built in** — 770 real entries from gta6mod.cc (毛豆6中文网) with source filters, Chinese search, detail screenshots, and cloud-drive links; no API key needed.
- **3DM MOD Station & Modrinth live search** — real-time search, detail pages, screenshots and download links through public APIs: 3DM MOD Station (~180k public entries, Chinese searches) and Modrinth (official API v2, no key required).
- **Global Mod community directory (63 sites)** — a built-in directory of 63 mainstream Mod communities and resource sites across Chinese, Russian, English and Japanese communities (3DM, Caimogu, Ali213, 9DM, PlayGround, GTAall, LibertyCity.ru, Nexus, ModDB, CurseForge, BOOTH, etc.); click a site to open its own search results with the current query, and integrated sources search directly inside XI MOD.
- **Automatic keyword translation** — type a query in Chinese, Japanese, Korean, Russian, Spanish, French, German, Portuguese, Italian, etc. and XI MOD translates it to English before searching, across all games (not only GTA VI), with a local gaming glossary plus online fallback.
- **Real catalogs, not placeholders** — pulls from Nexus Mods, Thunderstore, Modrinth, GameBanana, GitHub, FLiNG Trainer, and your own custom source links.
- **Intelligent semantic search** — local offline query understanding expands Chinese/English intent, tolerates spelling mistakes, and ranks results by relevance instead of raw popularity.
- **AI assistant that recommends Mods** — ask in natural language and receive real catalog cards you can open directly, plus a one-click “View all results” path into Mod Recommendations.
- **Complete local workflow** — resumable downloads, drag-and-drop imports, install-plan previews, one-click enable/disable, file conflict detection, save backups, and restore.
- **Local-first and transparent** — real antivirus engines when available, honest static risk checks when not, and clear boundaries instead of fake results.

### Complete feature list

#### 1. Game library

- Scans installed games, Steam libraries, and common launcher folders on first launch; use **Scan this PC** to review and add more.
- Add unlimited games through the built-in catalog, the public GameBanana index, the Steam Store search, or a manually entered game name and install folder.
- Each game gets its own topic page with: Game Overview, Paths & Calibration, Prerequisites, Mod Management, Launcher Board (GTA VI), Guides & Builds, Progress & Achievements, and Save Backups.
- Local progress ranking: a library dashboard ranks games by readiness based on installation, launchability, calibration, and Mod status.
- Steam achievements and global rarity: configure a Steam Web API Key and SteamID64 to read achievement progress and worldwide unlock rates.
- Playtime tracking for every installed game, combining local process timing, Steam local records, and readable save metadata.
- One-click game uninstall through Steam's official uninstaller, the system uninstaller, or a guarded game-folder cleanup.
- Favorites, search, and progress-first sorting in the library.

#### 2. On-demand game calibration

- Before installing anything, XI MOD inspects the real game folder, launch executable, Mod directories, loaders, prerequisites, save paths, and launch chain, then reports confidence and evidence.
- If confidence is low, it asks only 1–2 key questions (usually the install folder or Mod folder) and saves a game-specific calibration profile.
- Games are calibrated on demand — XI MOD does not apply a generic template or silently write to an uncalibrated Mod folder.
- GTA VI uses a verified built-in deep preset at 100% confidence.

#### 3. Mod Recommendations and intelligent search

- **Automatic keyword translation** — non-English search queries are translated to English before matching (local multilingual gaming glossary first, online fallback with cache); original words still match Chinese entries, and synonym tolerance covers infinite/unlimited, ammo/bullet, police/cop, etc.
- **Library Recommendations** — browse the local Mod atlas by game, main category, tag, source, favorites, installed state, cover availability, and direct-download availability.
- **Intelligent semantic search** — a local offline search engine understands Chinese and English intent and maps everyday phrasing to catalog terms. Examples: `画质提升` → graphics / visual / lighting / reflection / texture; `帧数` → performance / fps / dlss / optiscaler; `涩涩` → 18+ / adult / nsfw; `地图追踪` → map / markers / tracker; `手机` → phone / phone-kit / mobile / app; `载具` → vehicle / car / motorcycle / driving.
- **Spelling tolerance** — small typos in English words such as `texturr` or `refelction` still match real catalog terms.
- **Relevance-first ranking** — results are scored by title, tags, category, summary, author, ID, multi-intent coverage, and a small popularity adjustment, instead of sorting purely by downloads.
- **Search result explanation** — after searching, a chip explains the understood intent and expanded keywords; empty results show clickable keyword suggestions.
- **Live search and clear button** — the Mod list updates on every typed character, and a separate outside `×` button clears the input and restores the full list immediately without being scrolled away by long text.
- **Smart filters** — category, tag, source, favorite, installed, cover-only, and direct-download filters, plus sort options including hot, newest, downloads, stars, and name.
- **Auto translation** — foreign Mod titles and summaries are machine-translated into the current UI language, with a toggle and translation cache.
- **Web Search** — search external Mod sites in real time; direct results can be sent to the downloader, and other results open the original page.
- **Custom sources** — add your own Mod site URLs in Mod Recommendations; `{q}` or `%s` in the URL is replaced with the current keyword.
- **FLiNG Trainer** — search `flingtrainer.com` and deploy trainers to `<game folder>/Trainers/` for single-player use.
- **18+ content notice** — a compact 1–2 line solid notice (no frosted glass) explains hidden 18+ content; hovering or focusing expands full source guidance and account requirements. 18+ cards and detail pages keep their original covers without frosting or blurring.

#### 4. AI assistant

- Answers questions about the current library, calibration, Mods not taking effect, launch failures, prerequisites, saves, launchers, themes, downloads, and sites.
- Recognizes natural-language Mod requests such as “recommend some GTA6 graphics Mods”, “something that does not break saves”, or “phone Mods”, searches the real catalog with the intelligent search engine, and returns clickable Mod cards with cover, category, source, author, and summary.
- A “View all results” button jumps directly into Mod Recommendations with the same query and game filter applied.
- When 18+ content is disabled, an adult-content request explains how to enable it rather than returning fake results.
- Works locally with real library and catalog data; it does not invent Mod names or download links.

#### 5. Download, import, and Mod management

- **Card / list view toggle** — Mod Management defaults to card view; switch to a compact list at any time, and the choice is remembered. Click a card or row to open the Mod detail modal (summary, features, usage tips, install paths, antivirus status) or jump straight to the original site when a source URL is known.
- **Liquid Glass interaction** — cards, list rows, modals, toolbars and buttons share the glass material with staggered entrance animations, hover lift, press spring and reduced-motion fallbacks.
- Built-in multi-connection downloader with Range splitting, pause/resume, breakpoint resume, local completed-file cache, and configurable connections (4/8/16).
- Paste a Mod link, choose an optional game, and start downloading; advanced options include save name, mirror URLs, and SHA256 verification.
- Drag `.zip`, `.7z`, or `.rar` archives — or whole folders — into the window, or use **Import Mod**.
- Preview the install plan before writing files, back up overwritten files automatically, and enable or disable Mods with one click.
- File-level conflict checks, dependency checks, Mod conflict checkup, and an at-a-glance compatibility panel on every Mod detail page.
- Mod update and rollback support, collection loading order, modpack share codes, and import preflight checks.

#### 6. Launching and prerequisites

- Launch a game directly or through its configured launcher; launch failures identify the missing executable or invalid path.
- Multiple launch targets per game, automatic launcher discovery on the same drive, and a manual launch executable override.
- Per-game prerequisite detection: VODKA / VISE / ViceHook for GTA VI, SMAPI for Stardew Valley, Lovely for Balatro, UE4SS / UE resource environments for supported UE titles, and clear unsupported labels for online anti-cheat games.
- GTA VI Launcher Board: real community launcher ranking from public reports, with your local environment shown separately.

#### 7. Save care, checkup, and practical tools

- **One-click game checkup** — checks game folder, launcher, calibration, required prerequisites, Mod conflicts, and save folder, then gives a 0–100 score with actionable suggestions.
- **Save timeline** — manual or automatic snapshots, restore to any point, and a `pre-restore-` safety snapshot before every restore.
- **Malware scans** — Windows Defender (read-only), ClamAV when installed, and optional VirusTotal SHA256 lookup; when no engine is available, XI MOD clearly labels the result as a static risk check.
- **Natural-language Mod finder** — describe a need in one sentence and get matching catalog cards.
- **Nightly auto-sync** — refresh Mod catalogs automatically at a chosen hour while XI MOD is open.
- **Theme pack sharing** — export and import theme share codes.
- **LAN transfer** — send or receive completed download files between two XI MOD instances on the same Wi-Fi.
- **Diagnostic feedback bundle** — generate a local diagnostics package for troubleshooting.

#### 8. Appearance, language, and personalization

- Dark, light, or follow-system mode; UI scale 75%–150%; overall opacity 50%–100%.
- Theme skins: Default Glass, Christmas (Santa, snowman, brand hat, snow and lights), Spring Festival (lanterns, firecrackers, red envelopes, coins, petals, golden sparks), custom background color with a round color wheel and presets (pink `#8f2f63` first), custom image, and synced Windows / Wallpaper Engine wallpaper.
- 16 UI languages; automatic translation for foreign Mod titles and descriptions.
- Reduced-motion option and responsive layouts for narrow windows.

#### 9. Community and feedback

- Like and comment on any Mod detail page; comments are stored locally and can be shared through a GitHub public discussion link.
- Similar Mods by category, author, and tags.
- Write feedback from **Settings → Feedback**, save local history, generate a diagnostics bundle, send by email, or submit a GitHub Issue; a GitHub Token is optional for direct Issue creation.

#### 10. Updates and open source

- GitHub Release update check with four-hour background polling, manual force-check, and an in-app “new version found” banner.
- When the GitHub API is rate-limited (HTTP 403), update checks fall back to GitHub's web Release / Atom endpoints.
- The repository, Issue links, and default update repo point to `XxxX0MZ/XI-MOD`.
- Open source under the MIT License.

### GTA VI support

- Community launchers and loaders: **VODKA, Vodka Continued, Larp More Better (LMB), LarpCity / LARP, larp-amd, VODKA-RDNA, MiniXS, VIctory, Darner, VISE**.
- Mod types: VISE plugins, phone-kit apps, RPF overrides, Luau scripts, ASI/DLL Mods, KAW packs, and community trainers.
- XI MOD does not download or replace launcher builds automatically and does not change your graphics settings.

### Download and launch

1. Download the latest release ZIP and extract it to an empty folder, for example `D:\XI-MOD-2.3.33`. Avoid Desktop and system directories.
2. Double-click **`XI MOD.exe`**.
3. The launcher starts the bundled `runtime\node.exe` service (listening only on `127.0.0.1`) and opens the UI in a WebView2 / Edge window.
4. Closing the window stops the app and the local service.
5. A separate Node.js installation is **not** required. If WebView2 is missing, install Microsoft Edge WebView2 Runtime or let the launcher fall back to an Edge app window.

### First run in 5 minutes

1. **Library** — XI MOD scans installed games, Steam libraries, and common launcher folders on first launch.
2. **Pick a game** — open its topic page and check Game Overview, Paths & Calibration, Prerequisites, Mod Management, Progress, and Save Backups.
3. **Calibrate paths** — run Paths & Calibration before installing Mods; confirm the game folder, Mod directories, loader, and save folder.
4. **Find Mods** — open Mod Recommendations and use Library Recommendations, intelligent search, Web Search, or the AI assistant.
5. **Install and verify** — drag an archive into the window or download through the built-in downloader, review the install plan, and apply.

### Mod sources and API keys

You do **not** need any API key to search the common sources.

| Source | API key needed | Notes |
| --- | --- | --- |
| Nexus Mods public catalog | No | Anonymous public catalog. Actual downloads may require a Nexus account or login on the source site. |
| Thunderstore | No | Direct search and download where the package allows it. |
| Modrinth | No | Public API catalog. |
| GameBanana | No | Public web index. |
| GitHub | No | Higher search rate limits with a GitHub Token. |
| FLiNG Trainer | No | Official `flingtrainer.com` search and deployment. |
| CurseForge | Optional | Add a personal API Key in Settings → Sites & Accounts to enable CurseForge. |
| mod.io / Steam Workshop | Optional | Require their own keys or account setup. |

All keys are stored locally and are never committed to this repository.

### 18+ content

Some source sites hide adult content until you allow it in the site's own account settings. XI MOD does not silently discard those results: Mod Recommendations shows an **18+ content notice** explaining why items are hidden, and **Settings → Sites & Accounts** has an **18+ / Adult content** switch. When enabled, XI MOD re-fetches the catalog and marks adult items with an `18+` badge; disabling it hides cached adult items again. The notice lists each source's own requirement — for example, Nexus Mods requires enabling Adult content in account preferences, while LibertyCity requires registering, signing in, and confirming your age in the profile settings (XI MOD reads LibertyCity's public catalog anonymously, so items visible only after login cannot be fetched).

### Safety and boundaries

- XI MOD never executes `exe`, `bat`, `cmd`, or `ps1` installers found inside Mod archives.
- Core loader files (for example `vise_core.dll`, `vise-*.asi`, `phone-kit.asi`) are protected from overwrite.
- Installing, toggling, and uninstalling are blocked while the game or its launcher is running.
- Nexus Mods, CurseForge, mod.io, and Steam Workshop access follows each site's public rules and your own credentials.
- Auto translation is machine translation; proper nouns and Mod-specific terms may vary. Cached translations are reused where available.
- XI MOD does not provide pirated games, anti-cheat bypasses, or online cheating tools. Competitive online games are explicitly marked as unsupported for Mods.

### Build from source

```powershell
# Syntax, version consistency, and required-file checks
runtime\node.exe scripts\check.js

# Rebuild the Windows launcher (Windows only)
powershell -ExecutionPolicy Bypass -File scripts\build_launcher.ps1

# Build the release ZIP and SHA256
python scripts\build_release.py --out dist --repo XxxX0MZ/XI-MOD
```

Release checklist:

1. Update the version consistently in `package.json`, `server.js`, `lib/v2.js`, `public/v2.html`, the launcher source, and `CHANGELOG.md`.
2. Add both Chinese and English notes to the matching `CHANGELOG.md` section; GitHub Actions uses that section as the Release description.
3. Commit, push, and publish the `vX.Y.Z` tag or GitHub Release with the built ZIP and SHA256.

### Project layout

```text
XI MOD/
├─ XI MOD.exe                 Windows launcher (C# WinForms)
├─ launcher/                  Launcher source and build notes
├─ runtime/node.exe           Bundled Node.js runtime
├─ server.js                  Local HTTP service (127.0.0.1, token-protected)
├─ scripts/                   check.js, build_release.py, build_launcher.ps1
├─ catalog/                   Public Mod catalog seeds and app metadata
├─ lib/                       Backend modules (catalog, search AI, translation, antivirus, tools)
├─ public/                    UI (HTML / CSS / JS / i18n / covers / icons)
├─ data/                      Runtime settings, caches, comments, backups (not committed)
├─ .github/workflows/         CI checks and automatic Release publishing
└─ CHANGELOG.md               Version history and release notes
```

### Credits and license

MIT License © 2026 **XxxX** · Thanks: **NO cap**  
Feedback: **3284954548@qq.com**

XI MOD is not affiliated with Rockstar Games, Nexus Mods, Thunderstore, CurseForge, Modrinth, GameBanana, GitHub, or any other third-party platform. All third-party Mods, launchers, and trainers belong to their respective authors.

---

## 简体中文

### XI MOD 是什么？

XI MOD 是一款 Windows 本地全游戏 Mod 管理器：把智能找 Mod、AI 助手推荐、下载、导入安装、启停管理、启动游戏、存档备份、体检诊断和玩家社区功能放进同一个桌面应用。它最初围绕 GTA VI 移植版和社区启动器生态深度适配，现在支持不限数量的游戏——Minecraft、Skyrim、赛博朋克 2077、艾尔登法环、博德之门 3、星露谷，以及你手动添加的任何游戏。

不需要注册 XI MOD 账号。设置、目录、评论、备份和 Mod 文件都保存在本机 `data/` 目录，XI MOD 不会上传你的文件。

### 核心亮点

- **Liquid Glass 液态玻璃界面与六套 Vice Glass 主题**：基于开源 `fangzhouxiaohai/liquid-glass-ui` 引擎重画导航 Dock、搜索栏、按钮、设置卡片、Mod 卡片和弹窗，高光随鼠标移动；设置 → 外观与主题内置黑曜香槟、夜海铂金、极地冰蓝、暮光紫晶、深林翡翠、赤霞熔岩六套配套色调。
- **Motrix 风格下载器（aria2 内核）**：导航栏独立「下载器」页面，支持 HTTP/HTTPS/FTP/SFTP 直链、`.torrent` 种子（可勾选文件）、磁力链接、多链接批量添加、断点续传、全局/单任务限速、BT 做种和历史记录；页面顶部直接说明支持与不支持的下载类型，旧「下载」页负责 Mod 直链并引导到下载器。
- **Mod 卡片 / 列表双视图**：Mod 管理默认卡片视图，可一键切换紧凑列表并记住选择；点卡片或列表行打开 Mod 详情弹窗，有原站记录的卡片右上角可直接打开原站。
- **深度支持 GTA VI**：识别 VODKA、Vodka Continued、Larp More Better（LMB）、LarpCity / LARP、larp-amd、VODKA-RDNA、MiniXS、VIctory、Darner、VISE、ViceHook、phone-kit、RPF 覆写、Luau 脚本、ASI/DLL Mod、KAW 武器包与社区修改器。
- **GTA6MOD 中文社区（770 条真实目录）**：gta6mod.cc（毛豆6中文网）已接入来源筛选、中文搜索、详情截图和网盘下载方式，无需 API Key。
- **3DM MOD站与 Modrinth 实时搜索**：通过官方公开接口实时搜索、查看详情/截图/下载文件——3DM MOD站约 18 万条公开目录（中文关键词优化），Modrinth 官方 API v2 免 Key。
- **全球 63 个 Mod 社区直达**：Mod 浏览的「来源」栏里有「全球社区 63」按钮，内置 63 个主流 Mod 社区与资源站目录，覆盖中文、俄语、英文、日系社区（3DM、踩蘑菇、游侠、9DM、PlayGround、GTAall、LibertyCity.ru、Nexus、ModDB、CurseForge、BOOTH 等）；点击站点会用当前关键词打开站内搜索，已接入的站点直接在 XI MOD 内搜索。
- **真实目录，不放假数据**：接入 Nexus Mods、Thunderstore、Modrinth、GameBanana、GitHub、风灵月影修改器，并支持自己的自定义 Mod 站链接。
- **智能语义搜索**：本地离线理解中文/英文搜索意图，自动扩展同义词、支持拼写容错，按相关度排序而不是只按下载量。
- **AI 助手能推荐 Mod**：用自然语言提问，直接返回真实目录里可点开的 Mod 卡片，并可一键跳转查看全部结果。
- **完整本地工作流**：断点续传下载、拖拽导入、安装计划预览、一键启停、文件级冲突检测、存档备份与还原。
- **本地优先、如实呈现**：有真实杀毒引擎就调用，没有就明确标注为静态风险体检，不伪造结果。

### 完整功能一览

#### 1. 游戏库

- 首次启动扫描已安装游戏、Steam 库与常见启动器目录；可以在「扫描本机」里确认并添加。
- 游戏数量不设上限：可通过内置目录、GameBanana 公开索引、Steam 商店搜索，或手动填写游戏名和安装目录来添加。
- 每款游戏都有独立专题页：游戏总览、路径与适配、前置环境、Mod 管理、启动器排行（GTA VI）、攻略玩法、进度与成就、存档备份。
- 游戏库进度排行：按安装、可启动、精校和 Mod 状态计算就绪度并排序。
- Steam 成就与全球稀有度：填写 Steam Web API Key 与 SteamID64 后读取成就进度和全球解锁率。
- 所有已安装游戏的游玩时长统计：本机进程计时、Steam 本地记录与可读存档信息结合。
- 一键卸载游戏：Steam 官方卸载入口、系统卸载器或受保护的游戏目录清理。
- 游戏库支持收藏、搜索与按进度优先排序。

#### 2. 按需精校

- 安装前真实探测游戏目录、启动 exe、Mod 目录、加载器、前置、存档路径与启动链，并给出置信度和证据。
- 置信度不足时只询问 1–2 个关键项（通常是安装目录或 Mod 目录），提交后保存为该游戏专属精校档案。
- 游戏按需精校，不会套通用模板，也不会在未精校时偷偷写入 Mod 目录。
- GTA VI 沿用已验证的内置深度预设（100% 置信度）。

#### 3. Mod 浏览（原 Mod 推荐）与智能搜索

- **全球 Mod 社区直达**：Mod 浏览的「来源」栏里有「全球社区 63」按钮，点开按中文、俄语、全球英文、日系分组列出 63 个 Mod 社区/资源站；输入关键词后点任意站点即可直达该站搜索结果，已接入的 3DM、Modrinth、GTA6MOD、Nexus、Thunderstore、GameBanana、CurseForge、GitHub 可直接在 XI MOD 内搜索。
- **3DM MOD站实时搜索**：在来源里选中「3DM MOD站」即可实时搜索约 18 万条公开目录；详情页展示介绍、截图和多个下载文件，并可直接加入下载队列。
- **Modrinth 官方 API**：来源选中「Modrinth」实时搜索项目，详情页列出各版本文件并支持直接下载。

- **库内推荐**：按游戏、主分类、标签、来源、收藏、已安装、有封面、可直下筛选本地 Mod 目录。
- **智能语义搜索**：本地离线搜索引擎把中文/英文自然表达扩展为站内可匹配词。例如：`画质提升` → graphics / visual / lighting / reflection / texture；`帧数` → performance / fps / dlss / optiscaler；`涩涩` → 18+ / adult / nsfw；`地图追踪` → map / marker / tracker；`手机` → phone / phone-kit / mobile / app；`载具` → vehicle / car / motorcycle / driving。
- **拼写容错**：英文单词小拼写错误（如 `texturr`、`refelction`）仍能匹配真实目录词。
- **相关度排序**：按标题、标签、分类、简介、作者、ID、多意图覆盖加权评分，热度只做轻微微调，不再只按下载量排。
- **搜索意图说明**：搜索后显示「智能语义」标签，说明理解到了什么意图、扩展了哪些词；没有结果时给出可点击的替换关键词。
- **实时搜索与清除按钮**：每输入一个字 Mod 列表实时刷新；输入框外面有独立的 `×` 清除按钮，长文本横向滚动也不会滑走，清空后立即恢复完整列表。
- **筛选与排序**：分类、标签、来源、收藏、已安装、仅有封面、仅可直下；排序支持最热门、最新、下载量、星标、名称等。
- **自动翻译**：外文 Mod 标题与简介默认机器翻译为当前界面语言，可随时关闭并复用译文缓存。
- **全网搜索**：实时搜索外部 Mod 站；有直链的结果可直接进入下载器，其余结果打开原网页。
- **自定义来源**：在 Mod 推荐页添加自己的 Mod 站链接，链接中的 `{q}` 或 `%s` 会替换为当前搜索词。
- **风灵月影修改器**：从 `flingtrainer.com` 搜索并部署到目标游戏的 `Trainers/` 目录（仅建议单机使用）。
- **18+ 内容提示**：默认收成 1–2 行实色不透明提示（无磨砂遮挡），鼠标移上去或键盘聚焦时自动展开完整来源说明和账号要求；18+ 卡片和详情页保留原封面显示，不做模糊或磨砂遮挡。

#### 4. AI 助手

- 能回答当前游戏库、按需精校、Mod 没生效、启动失败、前置环境、存档备份、启动器、主题、下载和站点配置等问题。
- 能听懂「推荐几个 GTA6 画质 Mod」「有什么不破坏存档的 Mod」「推荐手机相关 Mod」这类自然语言请求，调用真实目录和智能搜索引擎，返回带封面、分类、来源、作者和简介的可点击 Mod 卡片。
- 点「查看全部结果」会带着同一个关键词和游戏筛选直接跳到 Mod 推荐页。
- 18+ 内容关闭时，询问成人内容会明确提示如何开启，不返回虚假结果。
- 本地运行，只使用真实本地库和真实目录数据，不编造 Mod 名称或下载链接。

#### 5. 下载、导入与 Mod 管理

- **卡片 / 列表视图切换**：Mod 管理默认卡片视图，可随时切到紧凑列表并记住选择；点击卡片或列表行打开 Mod 详情弹窗（简介、功能特性、使用提示、安装位置、查毒状态），有原站记录的显示「打开原站」。
- **液态玻璃交互**：卡片、列表行、弹窗、工具栏和按钮统一使用玻璃材质，并带错峰入场、悬停上浮、按压回弹和减少动画降级。
- 内置多线程下载器：Range 分片、暂停/继续、断点续传、已完成文件本地缓存，可选 4/8/16 连接。
- 粘贴 Mod 链接、选填目标游戏即可开始下载；高级选项包含保存名称、备用镜像与 SHA256 校验。
- 把 `.zip / .7z / .rar` 压缩包或整个文件夹拖进窗口，或点击顶部「导入 Mod」。
- 写入前预览安装计划，覆盖前自动备份，安装后可一键启用或停用。
- 文件级冲突检测、依赖检查、Mod 冲突体检，以及每个 Mod 详情页的兼容性一眼看懂面板。
- 支持 Mod 更新与回滚、集合加载顺序、整合包分享码和导入前体检。

#### 6. 启动游戏与前置环境

- 可通过配置的启动器或游戏本体直接启动；失败时会指出缺失的 exe 或错误路径。
- 同一游戏支持多个启动目标，自动查找同盘启动器，也可手动指定启动文件。
- 按游戏分别检测前置：GTA VI 查 VODKA / VISE / ViceHook，星露谷查 SMAPI，Balatro 查 Lovely，支持的 UE 游戏查 UE4SS / UE 资源环境；在线反作弊游戏明确标不支持 Mod。
- GTA VI 启动器排行：来自公开社区报告的实时排行，本机环境单独显示，不参与排名。

#### 7. 存档、体检与实用工具

- **一键游戏体检**：检查游戏目录、启动程序、精校、必需前置、Mod 冲突与存档目录，给出 0–100 分与可执行建议。
- **存档时间线**：手动或自动生成快照，可还原到任意时间点；每次还原前自动生成 `pre-restore-` 安全快照。
- **查毒**：支持 Windows Defender（只读扫描）、ClamAV（本机安装时）与可选 VirusTotal SHA256 查询；没有可用引擎时明确标注为静态风险体检。
- **自然语言找 Mod**：一句话描述需求，返回匹配的目录卡片。
- **夜间自动同步**：每天到点自动后台更新 Mod 目录，只在 XI MOD 开着时运行。
- **主题包分享**：导出/导入主题分享码。
- **局域网互传**：同一 Wi-Fi 下两台 XI MOD 之间发送和接收已完成下载的文件。
- **诊断反馈包**：生成本机诊断包，方便排查问题。

#### 8. 外观、语言与个性化

- 深色、浅色或跟随系统；UI 缩放 75%–150%；整体透明度 50%–100%。
- 主题皮肤：默认玻璃、圣诞主题（圣诞老人、雪人、品牌圣诞帽、雪花与彩灯）、新春主题（灯笼、鞭炮、红包、方孔铜钱、花瓣与金色微光）、自定义背景色（圆盘调色盘 + 预选色，第一个为粉色 `#8f2f63`）、自定义图片、同步 Windows / Wallpaper Engine 桌面壁纸。
- 16 种界面语言；外文 Mod 标题与简介自动翻译。
- 支持「减少动画」和窄窗口响应式布局。

#### 9. 社区与反馈

- 任意 Mod 详情页可点赞、写评论；评论保存在本机，并可一键带内容打开 GitHub 公开讨论。
- 按分类、作者、标签查看相似 Mod 推荐。
- 在「设置 → 反馈与建议」里写建议或 Bug，支持保存到本机、生成诊断包、邮件发送和提交 GitHub Issue（配置 GitHub Token 后可直接创建 Issue）。

#### 10. 更新与开源

- GitHub Release 自动检查更新，每 4 小时静默检查，可手动强制检查，发现新版本在顶部提示。
- GitHub API 被限流（HTTP 403）时，自动改用 GitHub 网页版 Release / Atom 通道检查。
- 仓库、Issue 链接和默认更新仓库统一指向 `XxxX0MZ/XI-MOD`。
- 基于 MIT 许可证开源。

### GTA VI 支持

- 社区启动器与加载器：**VODKA、Vodka Continued、Larp More Better（LMB）、LarpCity / LARP、larp-amd、VODKA-RDNA、MiniXS、VIctory、Darner、VISE**。
- Mod 形态：VISE 插件、phone-kit App、RPF 覆写、Luau 脚本、ASI/DLL Mod、KAW 武器包与社区修改器。
- XI MOD 不会自动下载或替换启动器版本，也不会修改游戏画质设置。

### 下载与启动

1. 下载最新发布压缩包并解压到一个空文件夹，例如 `D:\XI-MOD-2.3.33`，不要放在桌面或系统目录。
2. 双击 **`XI MOD.exe`**。
3. 启动器会启动随包附带的本地服务 `runtime\node.exe`（只监听 `127.0.0.1`），并打开 WebView2 / Edge 窗口。
4. 关闭窗口后应用和本地服务会一起退出。
5. **不需要单独安装 Node.js**。如果系统缺少 WebView2，可安装 Microsoft Edge WebView2 Runtime，或让启动器回退到 Edge 窗口。

### 5 分钟上手

1. **游戏库** — 首次启动会扫描已安装游戏、Steam 库与常见启动器目录。
2. **选择游戏** — 进入游戏专题页，查看游戏总览、路径与适配、前置环境、Mod 管理、进度与存档备份。
3. **校准路径** — 第一次装 Mod 前先到「路径与适配」确认游戏目录、Mod 目录、加载器和存档目录。
4. **找 Mod** — 打开「Mod 推荐」，使用库内推荐、智能搜索、全网搜索或 AI 助手找 Mod。
5. **导入与确认** — 把压缩包拖进窗口或通过下载页下载，确认安装计划后再应用。

### Mod 来源与 API Key

常用站点**不需要填写任何 Key**。

| 来源 | 是否需要 Key | 说明 |
| --- | --- | --- |
| Nexus Mods 公共目录 | 不需要 | 使用公开目录；实际下载可能需要 Nexus 账号或登录来源站。 |
| Thunderstore | 不需要 | 符合来源站规则的包可直接搜索和下载。 |
| Modrinth | 不需要 | 公开 API 目录。 |
| GameBanana | 不需要 | 公开网页索引。 |
| GitHub | 不需要 | 配置 GitHub Token 可提高搜索额度。 |
| 风灵月影修改器 | 不需要 | 从 `flingtrainer.com` 搜索并部署。 |
| CurseForge | 可选 | 在「设置 → 站点与账号」填入个人 API Key 后启用。 |
| mod.io / Steam 创意工坊 | 可选 | 需要各自的 Key 或账号设置。 |

所有 Key 只保存在本机，不会提交到仓库。

### 18+ 内容

部分 Mod 站需要先在站点自己的账号设置里允许成人内容才会返回结果。XI MOD 不会默默删掉这些条目：Mod 推荐页会显示 **18+ 内容提示**，说明隐藏原因；「设置 → 站点与账号」提供 **18+ / 成人内容** 开关。开启后会重新抓取目录，并在成人 Mod 卡片上显示 `18+` 标记；关闭后已缓存的 18+ 条目也会重新隐藏。提示里会分别列出各站点自己的要求：例如 Nexus Mods 需在账号偏好设置中开启 Adult content，LibertyCity 需注册登录并在个人资料设置里确认年龄（XI MOD 以匿名方式抓取 LibertyCity 公开目录，登录后才能看到的内容无法获取）。

### 安全与边界

- XI MOD 不会执行 Mod 压缩包内的 `exe / bat / cmd / ps1` 安装器。
- 加载器核心文件（如 `vise_core.dll`、`vise-*.asi`、`phone-kit.asi`）受保护，不会被覆盖。
- 游戏或启动器正在运行时，禁止安装、启停和卸载 Mod。
- Nexus Mods、CurseForge、mod.io 与 Steam 创意工坊的访问遵循各站公开规则和你的个人凭据。
- 自动翻译是机器翻译，专业术语和 Mod 专有名词可能有偏差；有缓存时会优先复用。
- XI MOD 不提供盗版游戏、反作弊绕过或在线作弊功能；竞技网游会明确标注不支持 Mod。

### 从源码构建

```powershell
# 语法、版本一致性与必需文件检查
runtime\node.exe scripts\check.js

# 重新构建 Windows 启动器（仅 Windows）
powershell -ExecutionPolicy Bypass -File scripts\build_launcher.ps1

# 构建发布压缩包与 SHA256
python scripts\build_release.py --out dist --repo XxxX0MZ/XI-MOD
```

发布步骤：

1. 同步更新 `package.json`、`server.js`、`lib/v2.js`、`public/v2.html`、启动器源码和 `CHANGELOG.md` 的版本号。
2. 在 `CHANGELOG.md` 对应版本段落同时写中文和 English 更新说明；GitHub Actions 或 Release 说明使用该段落。
3. 提交、推送并发布 `vX.Y.Z` 标签或 GitHub Release，附带构建好的 ZIP 与 SHA256。

### 项目结构

```text
XI MOD/
├─ XI MOD.exe                 Windows 启动器（C# WinForms）
├─ launcher/                  启动器源码与构建说明
├─ runtime/node.exe           随包附带的 Node.js 运行时
├─ server.js                  本地 HTTP 服务（127.0.0.1，带 token 校验）
├─ scripts/                   check.js、build_release.py、build_launcher.ps1
├─ catalog/                   公开 Mod 目录种子与应用元数据
├─ lib/                       后端模块（目录、智能搜索、翻译、查毒、工具）
├─ public/                    界面（HTML / CSS / JS / 国际化 / 封面 / 图标）
├─ data/                      运行设置、缓存、评论、备份（不提交）
├─ .github/workflows/         CI 检查与自动发布 Release
└─ CHANGELOG.md               版本更新说明
```

### 署名与许可证

MIT License © 2026 **XxxX** · 感谢 **NO cap**  
反馈邮箱：**3284954548@qq.com**

XI MOD 与 Rockstar Games、Nexus Mods、Thunderstore、CurseForge、Modrinth、GameBanana、GitHub 等第三方平台无隶属关系；所有第三方 Mod、启动器与修改器的版权归各自作者所有。

---

更多文档：[OPEN_SOURCE.md](OPEN_SOURCE.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [CHANGELOG.md](CHANGELOG.md)