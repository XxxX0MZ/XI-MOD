# XI MOD 更新说明 / Release Notes

## 2.5.3 更新：全界面多语言修复（简体中文 / 韩语 / 日语 / 英语）

### 中文

- **正文也跟随语言切换**：修复切换语言后只有导航变化、正文仍是中文的问题；游戏库、GTA VI 专题页、Mod 管理、Mod 浏览、AI 助手、设置页、下载中心和分页提示都会翻译为当前选择的语言。
- **已安装 Mod 名称可读化**：把下载文件名和 slug 转成可读名称并翻译，例如 `kziox-os-new-phone 1798620986 694180` → `KZIOX OS 新手机 (KZIOX OS New Phone)`、`Kerosene` → `煤油修改器 (Kerosene)`、`StashBag` → `自定义行李包 (StashBag)`；韩语、日语同样处理，并括号保留原英文名。
- **修复翻译源不稳定**：新增微软 Edge 翻译批量通道，Google / 有道 / MyMemory 作为回退；修复英文与中文混排文本误判为纯英文、导致翻译不生效或原样返回的问题，并修正状态栏与平台名称的本地化。
- **覆盖动态渲染与路由切换**：修复页面重渲染后观察器失效、只翻译一次的问题；新加载的卡片、弹窗、同步状态和分页信息也会继续翻译。极短中文碎片（如“或 / 共 / 第 / 条”）和分页信息增加本地化词典，避免残留。
- **缓存升级**：前端界面译文缓存升级到 v3；旧 `data\v2\ui-translations.json` 缓存会重新生成，不删除用户设置、游戏库和 Mod 目录译文缓存。
- **保留专有名词**：`GTA VI`、`ASI / DLL`、`VISE`、`KEROSENE`、`LARP`、`CNF` 等品牌、文件名缩写和技术术语保留原文，其余界面文字与 Mod 简介按目标语言翻译。

### English

- **All page content follows the selected language**: fixes language switches where only the navigation changed while the page body stayed Chinese. Game Library, GTA VI topic, Mod management, Mod browsing, AI Assistant, Settings, Download Center and pagination now all translate into the selected language.
- **Readable installed Mod names**: download filenames and slugs are converted into readable names and translated, e.g. `kziox-os-new-phone 1798620986 694180` → `KZIOX OS New Phone` / `KZIOX OS 新手机`, `Kerosene` → local name with `(Kerosene)` kept in parentheses, `StashBag` → `Custom Bag (StashBag)`; Korean and Japanese use localized names with the original English name in parentheses.
- **Stable translation providers**: adds a Microsoft Edge batch translation channel with Google / Youdao / MyMemory fallbacks; fixes mixed Chinese-English text being misclassified as pure English, which caused unchanged output or failed translations; localizes the status pill and provider labels.
- **Dynamic rendering and route changes**: fixes the observer being left disconnected after a translation pass, so newly rendered cards, modals, sync progress and pagination keep getting translated. Adds local dictionaries for very short Chinese fragments (`或`, `共`, `第`, `条`) and pager text.
- **Cache version bump**: frontend UI translation cache moves to v3; the old `data\v2\ui-translations.json` cache is regenerated without touching user settings, game library or catalog translation cache.
- **Proper nouns preserved**: brands, file abbreviations and technical terms such as `GTA VI`, `ASI / DLL`, `VISE`, `KEROSENE`, `LARP`, `CNF` remain untranslated; all other interface text and Mod summaries follow the target language.

## 2.5.2 更新：修复自动更新卡在 100% 与黑色命令行弹窗

### 中文

- **修复安装卡死**：自动更新改为隐藏运行的 PowerShell 更新器，不再用 cmd/批处理连续弹出黑色命令行窗口；安装时只启动一次，重复点击「立即更新并重启」不会并发启动多个安装进程。
- **修复文件复制失败**：更新时先停止当前安装目录下的 XI MOD.exe、node.exe、aria2c.exe，再逐个文件比对 SHA-256 并带重试复制；遇到被占用文件会改名旧文件后继续，不会覆盖 `data` 数据、存档或设置。
- **卡住有明确提示**：前端增加 25 秒安装看门狗，若更新未完成自动重启会结束“安装中”状态并显示可重试提示，不再无限停在 100%；重新启动后会清掉旧前端缓存（静态资源版本号同步更新）。
- **保留更新日志**：替换过程和失败文件会写入 `data\logs\update-apply.log`，方便定位问题。

### English

- **Fixed update stuck at 100%**: automatic install now runs through a hidden PowerShell updater instead of cmd batch scripts, so no black console windows pop up; repeated clicks on “Install and restart” are guarded against spawning duplicate installers.
- **Fixed file copy failures**: stops XI MOD.exe, node.exe and aria2c.exe under the install directory first, then copies files one by one with SHA-256 comparison and retries; locked files are renamed aside before retrying, while `data`, saves and settings are never touched.
- **Clear failure handling**: a 25-second watchdog clears the “installing” state and shows a retry hint if the restart does not happen, instead of hanging forever at 100%; static asset cache-busting versions are updated so the new front end loads after restart.
- **Update log kept**: replacement steps and failed files are written to `data\logs\update-apply.log` for troubleshooting.

## 2.5.1 更新：统一下载中心（合并「下载」与「下载器」）

### 中文

- **只保留一个「下载」入口**：导航栏移除重复的「下载器」按钮，原来的「下载」与「下载器」合并成一个「下载中心」页面，不再分成两个板块；旧地址 `#/motrix` 会自动跳到 `#/downloads`。
- **一个页面搞定所有下载**：保留 Motrix 风格的统计卡、支持下载的类型说明、状态筛选、搜索、全部暂停/继续、清除已完成、任务详情、新建任务和偏好设置，同时覆盖 HTTP / HTTPS / FTP / SFTP、BT 种子和磁力链接。
- **Mod 直链与导入游戏不丢**：旧的「下载 Mod」表单和任务列表收进下载中心右上角的「Mod 链接导入」弹窗，仍可给下载绑定游戏，完成后点「导入到游戏」；Mod 浏览页触发的自动导入链路继续沿用原接口。
- **细节统一**：下载任务角标、拖拽 `.torrent`、手柄导航顺序和导航高亮都按单一下载入口重新适配。

### English

- **One Download entry only**: the duplicate Downloader nav button is removed and the old Downloads and Downloader pages are merged into a single Download Center; legacy `#/motrix` links redirect to `#/downloads`.
- **Everything in one page**: keeps the Motrix-style stat cards, supported-types panel, status filters, search, pause all / resume all, clear completed, task detail drawer, new-task modal and preferences, covering HTTP/HTTPS, FTP/SFTP, .torrent and magnet links.
- **Mod direct links and game import preserved**: the old “Download Mod” form and task list now live in a “Mod link import” modal at the top right of the Download Center, still allowing a game to be bound and an “Import to game” action after download; auto-import flows from Mod browsing keep using the existing API.
- **Consistency fixes**: download badge, `.torrent` drag-and-drop, gamepad navigation order and nav highlighting now all follow the single Download entry.

## 2.5.0 更新：Motrix 风格下载器（aria2 内核）· 下载类型说明 · 新手引导重做

### 中文

- **全新「下载器」模块**：导航栏新增独立「下载器」入口，内置 aria2 1.37.0 引擎与本地 JSON-RPC 控制，界面按 Motrix 的布局重做：顶部实时速度/任务统计卡、状态筛选（全部/下载中/等待中/已完成/已暂停/出错）、搜索框、全部暂停/继续、清除已完成、任务详情抽屉、单任务限速、新建任务弹窗和偏好设置。
- **支持哪些下载直接写在页面上**：下载器页面顶部新增醒目的「支持下载的类型」说明区，列出 HTTP/HTTPS 直链、FTP/SFTP、.torrent 种子、磁力链接、多文件种子可选文件、断点续传、全局/单任务限速、BT 做种；同时注明不支持迅雷 `thunder://`、`ed2k`、网盘私有链接或需要登录的网页视频嗅探。旧下载页也增加了「下载 Mod」与「前往下载器」的说明和入口。
- **完整的下载任务操作**：支持一次粘贴多行链接批量添加、选择或拖拽 `.torrent` 并勾选要下载的文件、保存目录与高级选项（分片数、单服务器连接数、单任务限速、做种比例）；任务可暂停/继续/重试/删除（可选连文件一起删）、打开所在文件夹或打开文件；偏好设置可调下载目录、全局下载/上传限速、并发数、BT 监听端口、最大节点数、做种比例/时间、自定义 Tracker 等，修改端口会自动重启引擎。
- **下载引擎与依赖随包**：发布包加入 `runtime/aria2c.exe`（来自本机 Motrix 附带的 `aria2 1.37.0-motrix.14`）与 `runtime/aria2-LICENSE.txt`（GPLv2），打包脚本会校验并复制，开箱即用；`OPEN_SOURCE.md` 补充 aria2 第三方组件说明。
- **新手引导整页重做**：首次启动欢迎页改为双栏液态玻璃卡片，左侧标题与要点、右侧功能预览（游戏库进度、Mod 搜索、下载器任务、主题色板），五页内容覆盖游戏库、Mod 搜索、Motrix 下载器与细节体验，支持点击翻页、方向键切换和跳过。
- **界面与缩进细节**：补充下载任务的上传量字段与默认下载目录显示，修正成功/错误提示与任务进度的对齐，下载器页面适配浅色与深色主题以及 75%–150% 界面缩放。

### English

- **New Downloader module**: a dedicated Downloader entry in the nav dock powered by the bundled aria2 1.37.0 engine over local JSON-RPC, laid out like Motrix: live speed/task stat cards, status filters (all / active / waiting / complete / paused / error), search, pause all / resume all, clear completed, a task detail drawer, per-task speed limit, a new-task modal and a preferences modal.
- **Supported download types shown up front**: the Downloader page now has a prominent “Supported download types” panel listing HTTP/HTTPS direct links, FTP/SFTP, .torrent files, magnet links, per-file torrent selection, resume, global/per-task speed limits and BT seeding; it also states clearly that `thunder://`, `ed2k`, private cloud-drive links and login-only web video sniffing are not supported. The legacy Downloads page now explains the split and links to the Downloader.
- **Full task controls**: paste multiple links at once, pick or drag a `.torrent` and choose files, set save directory and advanced options (splits, connections per server, per-task limit, seed ratio); pause/resume/retry/remove (optionally deleting files), open folder or open file. Preferences cover download folder, global download/upload limits, concurrency, BT listen port, max peers, seed ratio/time and custom trackers; changing the port restarts the engine automatically.
- **Engine bundled with the release**: the package now includes `runtime/aria2c.exe` (from the locally installed Motrix build `aria2 1.37.0-motrix.14`) and `runtime/aria2-LICENSE.txt` (GPLv2); the release script validates and copies both. `OPEN_SOURCE.md` documents the aria2 third-party component.
- **Onboarding redesigned**: the first-launch welcome is now a two-column liquid-glass card with copy and highlights on the left and a live feature preview on the right (library progress, Mod search, downloader tasks, theme swatches). Five pages cover the library, Mod search, Motrix Downloader and experience details, with click, arrow-key and skip controls.
- **UI details**: task upload length and the default download folder are surfaced, progress/error alignment is tidied, and the Downloader page supports light/dark themes and 75%–150% UI zoom.

## 2.4.1 更新：重做 GitHub 封面 · LibertyCity 排在 GitHub 前面

### 中文

- **重做 GitHub Mod 封面**：不再直接裁切 GitHub 默认的 1200×600 白底社交卡片（在竖版卡片里只剩半截大字）。改为 XI MOD 自绘的竖版玻璃海报：GitHub 图标、作者、仓库名、星标 / Fork / 语言和真实渐变底色，每张封面按仓库名生成不同配色，卡片与详情页统一使用。
- **默认「最热门」排序调整**：LibertyCity 社区 Mod 排在最前，GTA6MOD 等社区随后，GitHub 开源仓库统一排在后面；按「最新 / 名称 / 星标 / 下载量」排序或只筛选 GitHub 来源时仍按所选排序正常显示。
- **详情页封面取景修正**：GitHub 自制封面在详情横幅中偏上取景，完整露出作者与仓库名，不再被顶部裁掉。

### English

- **Redesigned GitHub Mod covers**: stopped cropping GitHub's default 1200×600 white social card (which left giant half-cut letters in the portrait card slot). XI MOD now renders its own portrait glass poster per repository — GitHub mark, owner, repo name, stars / forks / language and a deterministic gradient palette — used consistently on cards and detail pages.
- **Default "Hot" ordering**: LibertyCity community Mods now come first, followed by other Mod communities such as GTA6MOD, while GitHub repositories are placed after them. Choosing New / Name / Stars / Downloads or filtering to GitHub still sorts normally.
- **Detail hero framing fix**: GitHub posters use an upward focal crop in the wide detail banner so the owner and repository name are fully visible.

## 2.4.0 更新：液态玻璃新界面 · 六套 Vice Glass 主题 · Mod 卡片视图

### 中文

- **全新 Liquid Glass 界面语言**：接入开源项目 `fangzhouxiaohai/liquid-glass-ui` 的离线 CSS/JS 与光源跟随模块，统一重画导航 Dock、搜索栏、按钮、设置卡片、Mod 卡片、详情弹窗、列表和侧栏面板；玻璃高光随鼠标移动实时变化，保留圆润的 24–30px 大圆角与克制高光。
- **六套 Vice Glass 配套色调主题**：设置 → 外观与主题新增「黑曜香槟」「夜海铂金」「极地冰蓝」「暮光紫晶」「深林翡翠」「赤霞熔岩」，每套都有独立背景、玻璃染色、边框高光、强调色和主题卡片预览；点一下立即切换并持久化，支持主题切换扫光动画。
- **Mod 管理新增卡片 / 列表视图切换**：默认卡片视图，大卡片展示名称、版本、分类、简介、启停状态、查毒状态和快捷开关；可一键切换到紧凑列表，选择会记住。切换时卡片错峰弹入、列表逐行滑入，并带按压回弹和悬停上浮。
- **点开卡片查看详情或原站**：点击卡片打开 Mod 详情弹窗，显示简介、功能特性、使用提示、安装位置、查毒状态；有原站记录的显示「打开原站 / 复制链接」，本地扫描的提供「在 Mod 浏览中查找原站」。卡片右上角也提供原站快捷按钮。
- **动画与无障碍**：补充主题切换、视图切换、卡片入场、弹窗和按钮按压动画，同时支持「减少动画」设置与系统 `prefers-reduced-motion`。

### English

- **New Liquid Glass interface language**: integrated the open-source `fangzhouxiaohai/liquid-glass-ui` CSS/JS and light-source follower, redesigning the dock, search bar, buttons, settings cards, Mod cards, detail modal, list rows and side panels with live specular highlights and 24–30px rounded glass surfaces.
- **Six Vice Glass colour themes**: Obsidian Champagne, Pearl Tide, Arctic Ice, Dusk Amethyst, Emerald Noir and Ember Sunset — each with its own background, glass tint, edge highlight, accent palette and preview card; applies instantly, persists, and plays a glass sweep transition.
- **Mod card/list view toggle**: cards are the default view with name, version, category, summary, enabled state, antivirus state and quick switch; a compact list view is one click away and remembered. Cards stagger in and list rows slide in with spring hover/press feedback.
- **Click a card for details or the original site**: opens a Mod detail modal with summary, features, usage tips, install paths and antivirus status; shows “Open original site / Copy link” when a source URL exists, or “Find original site in Mod Browser” for locally scanned entries. A quick original-site button also sits on the card.
- **Motion and accessibility**: added theme-switch, view-switch, card entrance, modal and button-press animations, with support for the app's Reduce Motion setting and `prefers-reduced-motion`.

## 2.3.34 更新：全球 Mod 社区入口放进来源栏

### 中文

- **来源栏新增「全球社区」**：Mod 浏览的「来源」筛选行里直接显示 `🌐 全球社区 63` 按钮，位置就在「全部来源」「＋ 添加来源」旁边，不用再往下翻折叠面板。
- **全球社区弹窗**：点「全球社区」打开分组弹窗，按中文（9）、俄语/独联体（9）、全球/英文（44）、日系（1）列出全部 63 个站；带 ⚡ 的已接入站点会切到 XI MOD 全网搜索直接查，其余站点用当前搜索框关键词打开对应站的站内搜索。
- **全网搜索同步入口**：全网搜索的站点栏也加了「全球社区」按钮，和 Mod 浏览共用同一份 63 站目录。
- **关键词联动**：在 Mod 浏览输入的关键词会自动带进社区搜索；点 3DM、Modrinth、GTA6MOD、Nexus、Thunderstore、GameBanana、CurseForge 等已接入站点时，会直接跳到全网搜索并带上该关键词。
- **修复 3DM / Modrinth 搜索结果串游戏**：之前 3DM 实时搜索没有按游戏过滤，选着 GTA VI 也会返回 3DM 全站的其它游戏 Mod，卡片还把没有游戏归属的条目硬标成 GTA VI。现在 3DM 搜索会按所选游戏自动匹配 3DM 的 `gameId` 分区（如 Skyrim、赛博朋克2077、GTA V 等），没有对应分区（例如 GTA VI）就返回 0 条并提示，不再混入其它游戏；Modrinth 只保留 Minecraft 分区，其它游戏自动过滤。卡片上的游戏名改为显示条目真实所属游戏，不再统一回退成 GTA VI。

### English

- **Global communities in the source bar**: the Mod Browser source row now has a `🌐 全球社区 63` button right next to “All Sources” and “＋ Add Source”, instead of hiding the directory in a collapsible panel below.
- **Community modal**: clicking it opens a grouped modal with all 63 sites — Chinese (9), Russian/CIS (9), Global/English (44), Japanese (1). ⚡ integrated sites switch to XI MOD web search; the rest open the site's own search using the current keyword.
- **Web search parity**: the web search source row also has the Global Communities button and shares the same 63-site directory.
- **Keyword handoff**: the Mod Browser query carries into community search; clicking integrated sites (3DM, Modrinth, GTA6MOD, Nexus, Thunderstore, GameBanana, CurseForge) jumps to web search with that keyword.
- **Fixed cross-game leakage in 3DM / Modrinth results**: 3DM live search previously ignored the selected game, so picking GTA VI still returned all-game 3DM entries and cards fell back to labelling them “GTA VI”. 3DM search now resolves the selected game to its real 3DM `gameId` partition (Skyrim, Cyberpunk 2077, GTA V, etc.); games without a partition (such as GTA VI) return 0 results with an explanation instead of mixing in other games. Modrinth is limited to Minecraft and filters out other games. Cards now show each item's actual game instead of falling back to GTA VI.

## 2.3.33 更新：3DM / Modrinth 实时搜索、全球 63 个 Mod 社区直达与导航更名

### 中文

- **3DM MOD站实时接入**：通过 3DM 公开接口实时搜索约 18 万条公开目录（支持中文关键词），详情页显示介绍、截图、版本与多个下载文件，可直接加入 XI MOD 下载队列；来源筛选新增「3DM MOD站」。
- **Modrinth 官方 API 接入**：免 Key 实时搜索 Modrinth 全站项目，详情页显示项目介绍、截图、各版本文件与官方 CDN 直链，可直接下载导入；来源筛选新增「Modrinth」。
- **全球 63 个 Mod 社区直达**：Mod 浏览页新增可折叠社区面板，按中文（9）、俄语/独联体（9）、全球/英文（44）、日系（1）分组，覆盖 3DM、GTA6MOD、踩蘑菇、游侠、9DM、MC百科、其乐、PlayGround.ru、GTAall、LibertyCity.ru、GTAViceCity.ru、AP-PRO、WGMods、SPT Hub、Nexus、ModDB、CurseForge、Modrinth、Thunderstore、mod.io、Steam 创意工坊、GitHub、Planet Minecraft、Mod The Sims、LoversLab、AFK Mods、WoWInterface、ESOUI、Overtake.gg、Flightsim.to、BeamNG、SpigotMC、Factorio、Paradox Mods、ETS2.lt、Doomworld、BOOTH 等；点一下即可用当前关键词打开该站搜索，已接入的站点直接在 XI MOD 内搜索。
- **全部来源置顶补充**：在「全部来源」搜索时，会同时查询 3DM 与 Modrinth 并把实时结果置顶；搜索关键词自动翻译继续对全球站点生效（中文站优先用原词，英文站用翻译后的英文）。
- **导航更名**：「Mod 推荐」正式更名为「Mod 浏览」（顶部侧栏、底部移动导航与手柄提示同步更新）。
- **版本号**：升至 2.3.33。

### English

- **3DM MOD Station live integration**: searches roughly 180,000 public entries in real time via 3DM's public API (optimized for Chinese queries); the detail modal shows description, screenshots, version and multiple download files, and files can be queued directly in XI MOD. A new “3DM MOD站” source filter is available.
- **Modrinth official API**: keyless real-time search over Modrinth projects; detail modal shows description, gallery, version files and official CDN direct links that can be downloaded and imported directly. A new “Modrinth” source filter is available.
- **Global directory of 63 Mod communities**: the Mod Browser page now includes a collapsible community panel grouped into Chinese (9), Russian/CIS (9), Global/English (44) and Japanese (1), covering 3DM, GTA6MOD, Caimogu, Ali213, 9DM, MCMOD, Keylol, PlayGround.ru, GTAall, LibertyCity.ru, GTAViceCity.ru, AP-PRO, WGMods, SPT Hub, Nexus, ModDB, CurseForge, Modrinth, Thunderstore, mod.io, Steam Workshop, GitHub, Planet Minecraft, Mod The Sims, LoversLab, AFK Mods, WoWInterface, ESOUI, Overtake.gg, Flightsim.to, BeamNG, SpigotMC, Factorio, Paradox Mods, ETS2.lt, Doomworld, BOOTH and more. One click opens that site's search results with the current query; integrated sites are searched directly inside XI MOD.
- **Live results on top in All Sources**: searching under “All Sources” also queries 3DM and Modrinth and places their live results first; automatic keyword translation continues to apply globally (Chinese sites prefer the original query, English sites use the translated English query).
- **Navigation rename**: “Mod 推荐” is now “Mod 浏览” (top dock, mobile bottom navigation, and gamepad toast updated).
- **Version**: bumped to 2.3.33.

## 2.3.32 更新：智能启动器/前置检测、GTA6MOD 中文社区接入与全游戏搜索关键词自动翻译

### 中文

- **GTA 启动器检测更聪明**：选择外层父目录时自动下钻到真正含启动程序的版本子目录（例如 `D:\LarpMoreBetter-0.9.1\LarpMoreBetter-0.9.1`），自动识别真实启动程序与启动参数（LMB 的 `larp-launcher.exe --play`）；覆盖 LMB、VODKA、Vodka Continued、VODKA-RDNA、VISE 独立环境、LarpCity、larp-amd、MiniXS、Victory、Darner 等布局，版本号会从 `release-manifest.json`、`lmb.toml`、`vodka.version` 等实际文件读取，不再只认 `version.txt`。
- **前置检测更聪明**：按实际根目录及 `bin/plugins`、`bin/scripts`（含 Junction）去重检测 VISE、ViceHook、vicerpf、Luau、Phone Kit、KAW；Luau 只认真正的 `vise-luau.asi`，不再把任意 `vise-*.asi` 当成 Luau；新增 VISE 键鼠组件 `vise-mnk.asi` 检测。已安装但被禁用/改名的组件会标黄提示“已禁用”并给出具体路径（如 `bin\plugins.disabled_test\vise-mnk.asi.disabled`），按需组件如实显示“按需”，不再误报缺失或漏报。
- **接入 GTA6MOD 中文社区（gta6mod.cc · 毛豆6中文网）**：内置 770 条真实目录，来源筛选、库内搜索、全网搜索和同步引擎均可直接搜到它的中文 Mod；详情页展示社区介绍、截图和网盘下载方式（夸克/迅雷/百度等，附提取码），无需 API Key。
- **搜索关键词自动翻译（全游戏通用，不止 GTA VI）**：输入中文、日文、韩文、俄文、西班牙语、法语、德语、葡萄牙语、意大利语等关键词时，自动翻译成英文再匹配 Mod（例如“鲨鱼 → shark”“钢铁侠 → iron man”“无限子弹 → infinite ammo”“喷气背包 → jetpack”）。本地多语言游戏术语词典优先秒翻，词典未覆盖时自动调用在线翻译兜底并缓存；同时保留原词匹配中文条目；搜索栏上方会显示“关键词已翻译：原词 → 英文”；并增加同义词容错（infinite/unlimited、ammo/bullet、police/cop 等）。
- **修复左上角版本号不更新**：左上角品牌版本号不再写死 2.3.28，改为启动时读取实际版本号动态显示，并同步更新到 2.3.32。

### English

- **Smarter GTA launcher detection**: selecting a parent folder now drills down to the real version subfolder containing the launcher (e.g. `D:\LarpMoreBetter-0.9.1\LarpMoreBetter-0.9.1`) and detects the real launcher executable plus arguments (LMB's `larp-launcher.exe --play`). Covers LMB, VODKA, Vodka Continued, VODKA-RDNA, standalone VISE, LarpCity, larp-amd, MiniXS, Victory, and Darner layouts; versions are read from `release-manifest.json`, `lmb.toml`, `vodka.version`, etc. instead of only `version.txt`.
- **Smarter prerequisite detection**: detects VISE, ViceHook, vicerpf, Luau, Phone Kit, and KAW from the resolved root plus `bin/plugins` / `bin/scripts` (including junctions); Luau only matches the real `vise-luau.asi` instead of any `vise-*.asi`; adds detection for the VISE keyboard/mouse component `vise-mnk.asi`. Installed-but-disabled components are flagged amber with a concrete path (e.g. `bin\plugins.disabled_test\vise-mnk.asi.disabled`), optional components say “optional” instead of false missing warnings.
- **GTA6MOD Chinese community (gta6mod.cc) integrated**: bundles 770 real catalog entries searchable from source filters, library search, web search, and the sync engine; the detail modal shows community description, screenshots, and cloud-drive download links (Quark/Xunlei/Baidu with access codes). No API key required.
- **Automatic search keyword translation (all games, not only GTA VI)**: queries in Chinese, Japanese, Korean, Russian, Spanish, French, German, Portuguese, Italian, etc. are translated to English before matching (e.g. 鲨鱼 → shark, 钢铁侠 → iron man, 无限子弹 → infinite ammo, 喷气背包 → jetpack). A local multilingual gaming glossary answers instantly, with online translation fallback and caching for unknown terms; the original query still matches Chinese entries; a chip shows “Keyword translated: original → English”; synonym tolerance covers infinite/unlimited, ammo/bullet, police/cop, and more.
- **Fixed stale top-left version label**: the brand version is no longer hard-coded to 2.3.28 and now reflects the actual running version, updated to 2.3.32.


## 2.3.31 更新：更新流程验证版（实时进度条 + 自动替换重启）

### 中文

- **更新流程验证版**：用于实测 2.3.30 起的新版更新链路——实时进度条（下载/校验/解压/准备安装）、完成后自动替换并重启。
- **旧版过渡说明**：从 2.3.28 及更早版本升级时，旧版自带的 `apply-update.bat` 存在路径拼接问题，可能提示更新完成但文件没有真正复制；需要直接解压新版发布包覆盖一次（保留 `data` 目录），进入 2.3.30 及以上版本后即可使用新版自动更新。

### English

- **Update-flow verification build**: validates the new updater introduced in 2.3.30 — live progress bar (download, verify, extract, prepare), then automatic file replacement and restart.
- **Legacy transition note**: the legacy `apply-update.bat` shipped in 2.3.28 and earlier could report success without copying files due to a path issue. Extract the latest release over the install directory once (keeping the `data` folder); from 2.3.30 onward the new automatic updater is used.
## 2.3.30 更新：更新下载实时进度条 + 完成后自动替换并重启

### 中文

- **完整更新进度条**：点击「一键更新」后不再只显示“正在下载更新包…”，弹窗会实时展示当前阶段（检查更新 → 连接下载源 → 下载 → SHA-256 校验 → 解压 → 生成脚本 → 准备安装）、百分比、已下载体积/总大小、实时速度与当前镜像源；解压和校验阶段也有明确的动画进度，进度条始终可见。
- **更新完成后自动替换并重启**：下载、校验、解压完成后倒计时 2 秒自动关闭旧版本、替换文件并重新启动新版本，不再要求用户关闭 App 后手动去找 `apply-update.bat`；也可以点「立即更新并重启」或「暂停自动安装」后再手动应用。
- **自动安装更稳**：更新脚本等待旧进程退出后再复制文件，遇到文件被占用会先结束旧 XI MOD 进程；复制失败会自动重新打开旧版本并写入 `data/logs/update-apply.log`。即使自动安装失败，弹窗也提供「打开更新目录」按钮可手动运行 `apply-update.bat`。
- **下载超时逻辑修复**：原来整个下载只给 90 秒，大包镜像稍慢就报“下载更新包超时”；现在改为 45 秒无数据才算卡死、单次下载最长 10 分钟，并在镜像失败时自动切换下一个源继续下载。
- **断点保留与已暂存识别**：重启或重新检查更新时能识别已经下载好的待安装更新包（例如 `data/updates/v2.3.30`），设置页直接显示「立即更新并重启」，不用重新下载一遍。

### English

- **Full update progress UI**: clicking “One-click update” now shows a live progress bar with the current phase (checking → connecting → downloading → SHA-256 verification → extracting → preparing installer), percentage, downloaded/total size, transfer speed, and active mirror. Verification and extraction also show labeled animated progress.
- **Auto-apply and restart after download**: once download, verification, and extraction finish, XI MOD counts down 2 seconds, replaces the files, and relaunches the new version automatically. No more manually closing the app and finding `apply-update.bat`; users can also choose “Install and restart now” or “Pause auto install”.
- **More reliable installer script**: the updater waits for the old process to exit before copying, stops the old XI MOD process if files are locked, and relaunches the old version on copy failure while logging to `data/logs/update-apply.log`. A manual fallback button opens the staged update directory.
- **Fixed download timeout**: the old 90-second total limit caused “update download timed out” on slower mirrors. Downloads now time out only after 45 seconds without data, allow up to 10 minutes total, and automatically fall back to the next mirror on failure.
- **Staged update detection**: after restarting or rechecking updates, an already downloaded staged package (e.g. `data/updates/v2.3.30`) is detected and the settings page offers “Install and restart now” without re-downloading.

## 2.3.29 更新：修复拖入 ZIP 识别不到 / 嵌套目录与自带安装器包被误判

### 中文

- **多层包装目录自动剥离**：压缩包和拖入文件夹里常见的 `中文目录/ModName-v1.0/...` 会连续剥掉多层纯包装目录，不再因为多套一层文件夹导致 `.asi` 超出识别深度、提示“未找到可安装的 Mod 文件”。
- **安装器目录不再干扰识别**：包内 `installer/`、`licenses/` 里的 `vicerpf_mods.dll`、`kaw.exe`、`.kawpak` 等文件不再被当成 Mod 主体，也不会触发“与核心组件同名”或 KAW 包误判；`.asi` 主插件会正常被识别。
- **支持嵌套 `bin/` 目录**：`ModName/bin/Mod.asi` 这类没有 `mods/`、`plugins/` 明确结构的包，会自动把主插件和同目录配套文件平铺到 `mods\` 或 `plugins\`，不会再生成 `mods\bin\...` 这种加载不到的路径。
- **自带安装器的包明确识别**：像 PhoneUnlock、vise-skate 这类必须运行 `install.bat` / `Setup.cmd` 修改游戏文件的包，现在会识别为「自带安装器 Mod」，直接显示安装器名称与原因，并提供「打开安装器文件夹」按钮，不再笼统提示“检测不到”；XI MOD 仍不会自动执行第三方 bat / ps1 / exe。
- **前置体检不再误报 KAW**：普通 Mod 的 README 里顺带提到安装器附带的 KAW / vicerpf 时，不再被当成缺失前置；PhoneUnlock 的识别标题和说明也同步修正为“需要运行 install.bat”。
- **修复桌面 / 任务栏随机白图标**：`favicon.ico` 原来全部使用 PNG 压缩帧，Windows 资源管理器与 .NET 窗口图标接口在部分尺寸下会解析失败，导致 XI MOD 桌面图标、快捷方式或任务栏时常变成空白文件图标；现改为标准的 16–256 多尺寸 32 位 BMP/DIB 帧，并给启动器增加从 exe 内嵌图标回退读取，重新启动后即可稳定显示 XI MOD 图标（若旧图标仍被系统缓存，重启资源管理器或刷新图标缓存即可）。

### English

- **Strip multiple wrapper folders**: manually nested archives and dropped folders like `ChineseFolder/ModName-v1.0/...` now have all pure wrapper layers removed, so a nested `.asi` no longer falls outside the detection depth and reports “no installable Mod files”.
- **Bundled installer folders no longer break detection**: files under `installer/` and `licenses/` (`vicerpf_mods.dll`, `kaw.exe`, `.kawpak`, etc.) are ignored when classifying the Mod payload, so they no longer trigger false “protected core filename” or KAW-package blocks and the real `.asi` plugin is detected.
- **Nested `bin/` payloads supported**: archives without explicit `mods/` / `plugins/` structure, such as `ModName/bin/Mod.asi`, now flatten the main plugin and its sibling files into `mods\` or `plugins\` instead of an unloadable `mods\bin\...` path.
- **Installer-based packages are identified explicitly**: packages that require running `install.bat` / `Setup.cmd` to patch game files (PhoneUnlock, vise-skate, etc.) are now classified as “自带安装器 Mod”, showing the installer name, reason, and an “打开安装器文件夹” button instead of a vague “not detected” error. XI MOD still never executes third-party bat / ps1 / exe automatically.
- **No more false KAW prerequisite warnings**: incidental mentions of bundled KAW / vicerpf tools in READMEs no longer count as missing prerequisites for normal Mods, and PhoneUnlock metadata now correctly states that `install.bat` is required.
- **Fixed random blank desktop / taskbar icon**: `favicon.ico` previously stored every frame as PNG-compressed data, which Windows Explorer and the .NET window icon API can fail to decode at some sizes, making the XI MOD desktop shortcut and taskbar icon intermittently appear as a blank white file. It is now a standard multi-size 16–256 32-bit BMP/DIB icon, and the launcher falls back to its embedded exe icon if needed; restarting XI MOD shows the proper icon (if Windows still caches the old one, restart Explorer or refresh the icon cache).

## 2.3.28 更新：修复一键更新无反馈/下载失败、拖拽导入单个 ZIP 与 LMB 插件路径

### 中文

- **一键更新修复**：点击「一键更新」后弹窗会立即显示「正在下载更新包…」并禁用按钮，不再像没反应；下载失败会直接在弹窗里显示原因。更新检查与更新包下载都新增 GitHub 镜像回退（直连 `api.github.com` / `github.com` 被重置时自动走 `gh-proxy.com`，下载再加 `gh-proxy.at9.net` 兜底，并优先使用 IPv4），下载后继续做 SHA-256 校验。
- **拖拽导入单个 ZIP 修复**：修复从资源管理器拖入单个压缩包时被误判为「文件夹批次」，导致只识别到未解压的 zip、提示「未找到可安装的 Mod 文件」的问题；现在只有多文件或带子目录路径时才按文件夹批次上传。
- **LMB 插件路径适配**：XI MOD 识别到 LMB 布局后，会把 VISE 的 `plugins/`、`scripts/` 映射到 `bin/plugins/`、`bin/scripts/` 安装，同时安装器白名单同步允许 `bin/plugins`、`bin/scripts`，不再把插件装到 LMB 根目录。
- **前置体检误报修复**：导入前体检改为检查加载器目录及其 `bin/` 子目录，不再检查 `E:\GTA6\GTA6.Xbox` 而误报缺少 VISE / VODKA / ViceHook。

### English

- **Fixed one-click updater**: the update modal now immediately switches to “Downloading update…” with the button disabled, and failures are shown inline. Both update checks and update downloads now fall back to GitHub mirrors (`gh-proxy.com`, plus `gh-proxy.at9.net` for downloads) and prefer IPv4 when direct `api.github.com` / `github.com` requests fail; SHA-256 is still verified after download.
- **Fixed single-ZIP drag and drop**: dropping one archive from Explorer is no longer misclassified as a folder batch (which left the ZIP unextracted and reported “no installable Mod files”); only multiple files or files with subdirectory paths use folder-batch upload.
- **LMB plugin path mapping**: when XI MOD detects an LMB layout, VISE `plugins/` and `scripts/` are mapped to `bin/plugins/` and `bin/scripts/` on install, with the installer path whitelist updated accordingly.
- **Fixed prerequisite preflight false warning**: preflight now checks the loader directory and its `bin/` subdirectory instead of `E:\GTA6\GTA6.Xbox`, so installed VISE / VODKA / ViceHook are no longer reported missing.

## 2.3.26 更新：GTA 6 Hub 官网入口、LMB/VISE 目录适配与添加游戏结果清理

### 中文

- **GTA 6 Hub 官网入口**：社区启动器 / 整合工具列表中的 GTA 6 Hub 条目新增「访问官网」按钮，点击打开 `https://gta6hub.cn/`；说明更新为官网已核对（启动器下载、攻略中心、成就清单、罪城影展），保留“独立第三方作品、XI MOD 只做资料展示、不冒充已适配”的说明。
- **LMB（Larp More Better）目录适配**：启动器能力识别与前置体检现在会检查 LMB 的 `bin/` 目录布局（`bin\vise-bundle.json`、`bin\vise_core.dll`、`bin\ViceHook.dll`、`bin\vise.log`、`bin\plugins` 下的 VISE 插件与 PhoneKit 等），不再把已经装好的 VISE / ViceHook / PhoneKit / vicerpf 误报为缺失。
- **添加游戏结果清理**：移除 GameBanana 公开 Mod 分区索引混入游戏目录的问题；添加游戏现在只展示本地已收录游戏和 Steam 在线搜索（Steam 失败时回退 CheapShark），不再出现 2XKO、3Dash、4D Miner 等占位“游戏”结果。

### English

- **GTA 6 Hub official website link**: added a “Visit official site” button to the GTA 6 Hub entry in the community launchers / tools list, opening `https://gta6hub.cn/`. The description now notes that the official site was verified (launcher downloads, guides, achievements, gallery) while keeping the independent third-party disclaimer.
- **LMB (Larp More Better) directory support**: launcher capability detection and prerequisite checks now inspect the LMB `bin/` layout (`bin\vise-bundle.json`, `bin\vise_core.dll`, `bin\ViceHook.dll`, `bin\vise.log`, VISE plugins and PhoneKit under `bin\plugins`, etc.) instead of falsely reporting installed VISE / ViceHook / PhoneKit / vicerpf as missing.
- **Cleaner Add Game results**: removed GameBanana Mod section index entries from the game picker; Add Game now shows library games plus live Steam store search (falling back to CheapShark when Steam fails), so placeholder results such as 2XKO, 3Dash, and 4D Miner no longer appear.

## 2.3.25 更新：智能语义搜索、AI 助手推荐 Mod、18+ 提示条折叠、完整双语介绍、壁纸读取与十项实用工具

### 中文

- **智能语义 Mod 搜索**：新增本地离线智能搜索模块 `lib/v2-search-ai.js`，不再把整句查询当单个精确子串匹配。内置画质/光影、性能/帧数、手机、载具、存档、武器、角色、地图、追踪、18+、界面/汉化、天气/昼夜、音效、玩法、任务、工具、修复等意图词典，支持中文口语→英文搜索词扩展、停用词剥离、英文拼写容错（`texturr` 可命中 Texture）、标题/标签/分类/简介/作者分层加权、多意图覆盖加分，热度只做轻微调整。界面会显示「智能语义：画质 / 光影 → graphics / visual / lighting / reflection / texture」说明，空结果给出可点击的替换关键词。`画质提升`、`帧数`、`涩涩`、`地图追踪`、`手机`、`载具`、`night sky` 等此前搜不到或排序混乱的查询现在都能得到相关结果。
- **AI 助手支持推荐 Mod**：在 AI 助手里可以直接说「推荐几个 GTA6 画质 Mod」「有什么不破坏存档的 Mod」「推荐手机相关 Mod」，助手会解析游戏名和需求，调用真实目录与智能搜索引擎，返回带封面、分类、来源、作者和简介的可点击 Mod 卡片；点「查看全部结果」会带着同一关键词和游戏筛选跳到 Mod 推荐页。18+ 关闭时询问成人内容会提示如何开启，不返回虚假结果；推荐全部来自真实本地目录。
- **18+ 提示条折叠与去磨砂**：默认只显示 1–2 行提示和一句摘要，鼠标悬停或键盘聚焦时平滑展开完整说明、来源列表和账号按钮，移开后自动缩回；背景改为不透明实色并移除磨砂效果，不再遮挡下方内容。18+ Mod 卡片与详情页保持原封面，不做模糊/磨砂遮挡。
- **桌面壁纸同步补全**：优先读取 Windows 当前壁纸接口与注册表指向的文件，专门识别 Wallpaper Engine 的 `WallpaperEngineOverride` 当前静态画面，再回退到系统转码/缓存文件；修复缓存图修改时间更新导致误选的问题。设置里显示真实来源与同步时间，开启自动跟随后每 30 秒检查，桌面壁纸换了会自动更新软件背景。
- **Mod 评论、点赞与相似推荐**：任意 Mod 详情页新增「玩家评论与点赞」，昵称可在「设置 → 反馈与建议」修改；可按分类、作者、标签查看相似 Mod 推荐，并新增「兼容性一眼看懂」面板（游戏目录、启动程序、精校、前置依赖、安装方式）。评论与点赞保存在本机，可一键带内容打开 GitHub 公开讨论。
- **设置内直接反馈**：设置新增「反馈与建议」页，可直接写建议/Bug 并保存本机记录、生成诊断包、调用邮件发送或打开 GitHub Issue（配置 GitHub Token 后可直接提交为公开 Issue）。
- **实用工具（10 项）**：整合包分享码入口、Mod 冲突体检 2.0、一键游戏体检（0–100 分与建议）、自然语言找 Mod、存档时间线（手动/自动快照与还原）、夜间自动同步、主题包分享码导出/导入、局域网互传（同一 Wi-Fi 下发送与接收）、反馈诊断与 Mod 社区。
- **主题装饰增强**：圣诞主题新增圣诞老人、雪人和左上角 XI 品牌图标圣诞帽；新春主题新增摇摆鞭炮串、红包与飘动方孔铜钱，保留灯笼、花瓣与金色微光。
- **自定义背景色调色盘**：自定义背景色新增圆盘调色盘，支持拖动选色、明暗滑块、直接输入 `#RRGGBB`，松手即应用；**6 个预选色第一个改为粉色 `#8f2f63`**。
- **顶栏排版平衡**：宽屏下品牌区、导航 Dock 与右侧工具区改为等距分布，左右留白一致；窄屏保持原有居中布局。
- **刷新 Mod 目录按钮更显眼**：Mod 推荐页顶部的“刷新当前游戏目录 / 刷新 Mod 目录”改为高对比主按钮，目录统计栏和空目录状态也增加了“刷新目录”入口，点击会强制重新抓取所选游戏在各 Mod 站的最新目录。
- **18+ 内容不再静默隐藏**：新增“18+ 内容提示”横幅和设置 → 站点与账号里的“18+ / 成人内容”开关；默认会明确说明 18+ 条目被隐藏的原因，以及需要账号/站点设置的要求。允许显示后会重新抓取目录，并在 18+ Mod 卡片上显示 `18+` 标记；关闭后已缓存的 18+ 条目也会隐藏。
- **所有浏览目录入口支持复制 / 粘贴路径**：路径与适配、添加游戏、指定存档目录的每个路径行都提供浏览 / 粘贴 / 复制，并在存档备份页新增「粘贴路径」入口；「浏览」改用 Windows 现代资源管理器风格文件夹窗口，顶部地址栏可直接粘贴和复制路径。路径行改为自适应换行，窄窗口下按钮不会被裁切。
- **反馈与建议页重新排版**：评论昵称、写一条反馈、反馈记录与玩家评论区改为统一卡片内边距和分区，类型 / 联系方式 / 内容字段对齐，操作按钮分为提交与外部工具两组，空记录状态改为明确的虚线引导。
- **GitHub 介绍页重写**：README 改为先英文后中文，重写项目定位、功能分区、来源与 Key 说明、FAQ 和构建说明。
- **Mod 展示页重排**：删除原有统计篮，“全网 Mod 展示”标题置顶，库内推荐 / 全网搜索 / 风灵月影三个模式框移到标题下方，搜索栏移到主分类筛选上方。
- **圣诞 / 新春装饰降噪**：新春红包、铜钱、鞭炮和花瓣数量减半并缩小、降低不透明度；圣诞老人与雪人放到独立角落浮层，缩小并降低不透明度，不再遮挡内容。
- **18+ 来源说明**：开启 18+ 后横幅和设置页分别说明 Nexus Mods 与 LibertyCity 的账号/年龄确认要求，并提供打开对应站点账号设置与登录的按钮。
- **来源栏添加来源**：Mod 展示页“来源”筛选栏新增“＋ 添加来源”，点击直接打开自定义来源弹窗。
- **LibertyCity 18+ 条目真实识别**：LibertyCity 公开列表里带 `adult_blocked` 标记的条目现在会被识别为 18+（共 30 条），关闭 18+ 时隐藏，开启后显示并打上 `18+` 徽标；同时修正了横幅和设置页中“匿名抓取拿不到 LibertyCity 18+ 条目”的错误说明。
- **搜索框清除按钮与实时筛选**：Mod 搜索、全网搜索、游戏库搜索都增加了独立的 `×` 清除按钮，按钮放在输入框外面不随长文本滚动；Mod 列表随输入实时刷新（输入每个字符即更新，清除后立即恢复完整列表）。
- **修复更新检查**：仓库指向更新为 `XxxX0MZ/XI-MOD`（旧用户名 `zhangjintao3030 / zhangjintao3030-ai` 已改名，旧地址会导致 403/404）；检查更新在 GitHub API 限流 403 时自动改用 GitHub 网页版 Release / Atom 通道，不再因共享 IP 的匿名 API 配额用尽而失败。README、Issue 链接、默认仓库全部同步指向新地址。

### English

- **Intelligent semantic Mod search**: added the local offline search module `lib/v2-search-ai.js`. Queries are no longer matched as one exact substring. Built-in intent dictionaries cover visuals/lighting, performance/FPS, phone, vehicles, saves, weapons, characters, map, tracker, 18+, interface/translation, weather/day-night, audio, gameplay, quests, tools, and fixes. It supports Chinese-to-English query expansion, stop-word stripping, English spelling tolerance (`texturr` matches Texture), tiered scoring across title/tags/category/summary/author, multi-intent coverage bonuses, and only a small popularity adjustment. The UI explains the understood intent in a chip (e.g. “画质 / 光影 → graphics / visual / lighting / reflection / texture”), and empty results offer clickable replacement keywords. Queries that previously returned nothing or poor ordering — `画质提升`, `帧数`, `涩涩`, `地图追踪`, `手机`, `载具`, `night sky` — now return relevant results.
- **AI assistant recommends Mods**: ask in the AI assistant for “some GTA6 graphics Mods”, “Mods that do not break saves”, or “phone Mods”; it parses the game and request, queries the real catalog through the intelligent search engine, and returns clickable Mod cards with cover, category, source, author, and summary. “View all results” opens Mod Recommendations with the same query and game filter. When 18+ is off, adult requests explain how to enable it instead of returning fake results; all recommendations come from the real local catalog.
- **Collapsible, non-frosted 18+ notice**: the notice now stays at 1–2 compact lines with a short teaser, expands smoothly on hover or keyboard focus to show the full explanation, source list, and account buttons, and collapses when the pointer leaves. Its background is solid and opaque with no backdrop blur, so it no longer covers content. 18+ Mod cards and detail pages keep their original covers without blur or frosting.
- **Complete desktop wallpaper sync**: reads the current Windows wallpaper via the system API and registry path first, explicitly recognizes Wallpaper Engine's `WallpaperEngineOverride` current static frame, then falls back to transcoded/cached files. Fixed cached images with newer mtimes overriding the real wallpaper. Settings now shows the true source and sync time; auto-follow checks every 30 seconds and updates the app background when the wallpaper changes.
- **Mod comments, likes and similar recommendations**: every Mod detail page now has player comments and likes (nickname editable in Settings → Feedback), similar Mods by category/author/tags, and an at-a-glance compatibility panel (game folder, launcher, calibration, prerequisites, install method). Comments and likes are stored locally and can be taken to a GitHub public discussion with one click.
- **In-app feedback**: new Settings → Feedback page to write suggestions/Bugs, save local history, generate a diagnostic bundle, send by email or open a GitHub Issue (or submit directly as a public Issue when a GitHub Token is configured).
- **10 practical tools**: modpack share-code entry, Mod Conflict Check 2.0, one-click game checkup (0–100 score with suggestions), natural-language Mod search, save timeline (manual/auto snapshots and restore), nightly auto-sync, theme-pack share code export/import, LAN transfer (send/receive on the same Wi-Fi), diagnostic feedback and Mod community.
- **Seasonal theme upgrades**: Christmas adds Santa, a snowman and a Santa hat on the top-left XI brand mark; Spring Festival adds swinging firecracker strings, red envelopes and drifting square-hole coins while keeping lanterns, petals and golden sparks.
- **Color wheel for custom background**: the custom background now has a round color wheel with drag-to-pick, lightness slider and `#RRGGBB` input, applied on release; **the first of the 6 preset swatches is now pink `#8f2f63`**.
- **Balanced top bar**: on wide screens, brand, navigation Dock and right-side tools are evenly spaced with equal left/right gaps; narrow screens keep the centered layout.
- **More prominent Refresh Mod Catalog button**: the top Mod Recommendations action is now a high-contrast primary button (“Refresh current game catalog / Refresh Mod catalog”), with extra “Refresh catalog” entries in the catalog meta bar and empty state; clicking it force-refetches the selected game from every Mod source.
- **18+ content is no longer silently hidden**: added an “18+ content notice” banner and a Settings → Sites & Accounts “18+ / Adult content” toggle. By default it explains why 18+ items are hidden and that an account/site setting may be required. Allowing 18+ triggers a catalog re-fetch and marks 18+ Mod cards with an `18+` badge; turning it off also hides cached 18+ items.
- **Copy / paste paths on every browse-folder entry**: every path row in Paths & Calibration, Add Game, and the save-folder dialog now has Browse / Paste / Copy actions, and the Save Backups panel adds a “Paste path” shortcut. The Browse action now opens a modern Explorer-style Windows folder dialog whose address bar accepts pasted paths and supports copying. Path rows wrap responsively so buttons are never clipped in narrow windows.
- **Redesigned Feedback page**: nickname, feedback form, feedback history, and community notes now use consistent card padding and clear sections; type / contact / message fields align, action buttons are split into submit and external-tool groups, and the empty state is a clear dashed prompt.
- **Rewritten GitHub introduction**: README is now English first, then Chinese, with clearer positioning, feature sections, source/key guidance, FAQ, and build notes.
- **Mod display page reordered**: the old stats basket now sits at the very top, the Library / Web Search / FLiNG mode boxes move below it, the title becomes “All-web Mod Display”, and the search bar moves above the main category filters.
- **Calmer holiday decorations**: Spring red envelopes, coins, firecrackers and petals are halved in count, smaller and more transparent; Santa and the snowman move to a separate corner layer, smaller and subtler, so they no longer cover content.
- **18+ source guidance**: with 18+ allowed, the banner and Settings list Nexus Mods and LibertyCity requirements separately, with buttons to open each site's account settings and login pages.
- **Add-source shortcut in the source row**: the source filter row on the Mod display page now has a “+ Add source” chip that opens the custom source dialog directly.
- **Real 18+ detection for LibertyCity**: LibertyCity public-list items carrying the `adult_blocked` marker are now detected as 18+ (30 items): hidden while 18+ is off, shown with an `18+` badge when allowed. Corrected the banner and Settings copy that wrongly claimed anonymous fetching could never include LibertyCity 18+ items.
- **Search clear buttons and live filtering**: Mod search, Web Search, and Library search now each have a separate `×` clear button placed outside the text field so it stays put while long text scrolls; Mod lists refresh live as you type, and clearing restores the full list immediately.
- **Fixed update checks**: repository pointers now use `XxxX0MZ/XI-MOD` (the old `zhangjintao3030 / zhangjintao3030-ai` names caused 403/404). When the GitHub API is rate-limited (403), update checks fall back to GitHub's web Release / Atom endpoints instead of failing due to shared-IP anonymous API quotas. README, Issue links, and the default repo all point to the new address.

## 2.3.24 更新：圣诞/新春动态主题、自定义背景与整体透明度、自定义 Mod 站来源

### 中文

- **Mod 推荐页重新排版**：把「库内推荐 / 全网搜索 / 风灵月影修改器」三个入口移到最上方，下面接全游戏 Mod 推荐英雄区；库内搜索栏增加「排序」标签，全网搜索、风灵月影入口自动收起库内搜索并显示对应说明。
- **主题皮肤新增 6 种**：默认玻璃、圣诞主题（雪花、彩色灯串、金色星光与雪地）、新春主题（摇摆红灯笼、花瓣与金色微光）、自定义背景色（取色盘 + 6 个预设色）、自定义图片（本地上传自动压缩，或粘贴图片链接）、同步桌面壁纸（读取当前 Windows 壁纸，支持 Wallpaper Engine 静态画面）。
- **整体透明度调节**：设置 → 外观与主题新增 50%–100% 透明度滑块和 60/70/80/90/100% 快捷预设，拖动时实时预览，弹窗和提示不受影响。
- **自定义 Mod 站来源链接**：Mod 推荐页右上角新增「+ 自定义来源」，可添加、删除、测试打开自己的 Mod 站链接（支持 `{q}` 或 `%s` 替换当前搜索词）；全网搜索来源筛选末尾会显示自定义来源。
- **删除设置里的「经典版入口」**：设置 → 关于 XI MOD 不再显示打开旧版界面的按钮。

### English

- **Reorganized Mod Recommendations**: the three entries — Library Recommendations / Web Search / FLiNG Trainer — now sit at the top, followed by the all-game Mod Atlas hero. The library search bar adds a **Sort** label, and the Web Search / FLiNG tabs hide the library search bar and show their own explanation.
- **6 theme skins**: Default Glass, Christmas (snowflakes, colorful string lights, golden stars and snowbank), Spring Festival (swinging red lanterns, petals and golden sparks), Custom Background Color (picker + 6 presets), Custom Image (local upload with automatic compression, or image URL), and Sync Desktop Wallpaper (reads the current Windows wallpaper, including Wallpaper Engine static frames).
- **Overall UI opacity**: Settings → Appearance adds a 50%–100% opacity slider with 60/70/80/90/100% presets, live preview while dragging, while dialogs and toasts stay fully opaque.
- **Custom mod site links**: a **+ Custom source** button in Mod Recommendations lets you add, delete and test-open your own mod site links (`{q}` or `%s` is replaced with the current search keyword); custom sources appear at the end of the Web Search source filter.
- **Removed the Classic entry in Settings**: Settings → About XI MOD no longer shows the old-interface button.

## 2.3.23 更新：全网搜索接入自动翻译，站点与账号配置小白化

### 中文

- **全网搜索支持自动翻译**：搜索结果标题和简介接入与「库内推荐」同一套自动翻译与译文缓存，默认显示当前界面语言（机器翻译），带「机翻」标记；工具栏可开关「自动翻译」，关闭后显示原文。
- **全网搜索页简化**：默认只查询可直接使用的 Nexus Mods、Thunderstore（配置 CurseForge Key 后自动出现 CurseForge），未连接或需 Key 的站点不再占用大版面；「转入下载器」改为「下载这个 Mod」，「查看来源」改为「打开原网页」。
- **设置 → 站点与账号小白化**：顶部先说明「不填 Key 也能用哪些站点」；CurseForge Key 给出 1-2-3 三步操作；Steam / VirusTotal / GitHub Token / mod.io 收进「更多可选 Key」折叠区；同步中心、自动同步、翻译术语词典和连通性诊断收进「高级」折叠区。
- **GitHub 仓库介绍页升级**：README 改为中英双语详细介绍，完整说明安装启动、游戏库、按需精校、Mod 推荐与全网搜索、本地导入、下载、站点与账号配置、GTA VI 多启动器、存档备份、查毒、语言与更新；明确 XI MOD 是支持 GTA VI 移植版/PC 兼容环境的全能 Mod 管理器。
- **GitHub 仓库 About**：仓库描述改为中英双语并强调 GTA VI 移植版与全游戏支持，Topics 添加 `gtavimod`、`gta6mod`、`gtamod`、`gta6mods`、`mod-manager` 等关键词。

### English

- **Auto translation for Web Search**: titles and summaries in web search results now use the same auto-translation pipeline and cache as Library Recommendations. They display in the current UI language (machine translation) with an **MT** badge, and can be toggled from the toolbar; turn it off to see the original text.
- **Simplified Web Search page**: only usable sources are shown by default — Nexus Mods and Thunderstore (CurseForge appears automatically after its API key is configured). Unavailable or key-required sources no longer take up a large status panel. **Send to downloader** was renamed to **Download this Mod**, and **View source** to **Open original page**.
- **Beginner-friendly Settings → Sites & Accounts**: the page first explains which sites work without keys; CurseForge key setup is a 1-2-3 guide; Steam / VirusTotal / GitHub Token / mod.io are folded under **More optional keys**; Sync Center, auto catalog sync, translation glossary, and connectivity diagnostics are folded under **Advanced**.
- **Upgraded GitHub introduction page**: README is now a detailed bilingual guide covering installation and launch, game library, on-demand calibration, mod recommendations and web search, local imports, downloads, sites & accounts setup, GTA VI launchers, save backups, malware scans, languages, and updates. XI MOD is positioned as the most powerful all-in-one mod manager, built for GTA VI ports/PC-compatible environments and every game in your library.
- **GitHub repository About**: description is now bilingual and highlights GTA VI ports and all-game support; topics include `gtavimod`, `gta6mod`, `gtamod`, `gta6mods`, `mod-manager`, and more.

## 2.3.22 更新：署名改为「作者 XxxX · 感谢 NO cap」，补充 GTAVIMOD 搜索关键词

- 全站署名统一为「作者 XxxX · 感谢 NO cap」，反馈邮箱保持 3284954548@qq.com。
- README 补充 GTAVIMOD / GTA VI Mod Manager 关键词，方便 GitHub 搜索。

## 2.3.21 更新：修复界面重叠与内置浏览器拦截，重做下载页和推荐三入口

- **修复游戏专题页按钮重叠**：左侧操作区的「管理 Mod / 重新精校 / 卸载游戏 / 从库中移除」改为自动两列网格排列，按钮不再挤压、换行错位或文字重叠。
- **下载页小白化**：改成「1. 粘贴下载链接 → 2. 选择游戏（可选） → 开始下载」两步主线，新增剪贴板「粘贴」按钮；保存名称、备用镜像、SHA256、连接数收进「高级选项」默认折叠；空状态改为三步引导，任务统计条只在有任务时显示。
- **内置浏览器修复与按钮重做**：修复本机代理 fake-IP 网段（198.18.0.0/15）被误判为内网导致 GitHub 等公开网站被拦截的问题；「前往」改为明确的「打开网址」并支持回车打开、给出输入提示；原右上角小图标改为醒目的「用系统浏览器打开」文字按钮，点击会打开当前输入框里的网址并提示结果。
- **Mod 推荐三入口更醒目**：把「库内推荐 / 全网搜索 / 风灵月影修改器」从右上角小胶囊移到英雄区下方独立大按钮栏，选中项高亮描边、图标填色并显示「当前」标记。

## 2.3.20 更新：修复非系统盘卸载判断，Steam 时长读取去重

- 修复一键卸载误拦截：修正安全目录检查把其它盘符路径长度与 Program Files 比较的问题；非系统盘游戏目录现在能正确进入卸载确认。
- Steam 本地时长读取去重：多个账号与大小写重复路径只读取一次 localconfig.vdf；非 Steam 游戏继续通过本机进程计时与可读存档字段统计。
- 包含 2.3.19 的游玩时长同步、一键卸载、内置更新仓库与 XxxX · 感谢 NO cap 署名。

## 2.3.19 更新：游玩时长同步、一键卸载、内置更新仓库与署名

- 全游戏游玩时长同步：自动监听所有已安装游戏进程，同时读取 Steam 本地记录、Steam Web API 与存档可读字段。
- 一键卸载游戏：Steam 游戏调用官方卸载入口，其它游戏查找系统卸载程序或安全删除游戏目录。
- 内置 GitHub 更新仓库、作者署名 XxxX · 感谢 NO cap 与反馈邮箱 3284954548@qq.com。