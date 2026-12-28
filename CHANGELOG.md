# XI MOD 更新说明 / Release Notes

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