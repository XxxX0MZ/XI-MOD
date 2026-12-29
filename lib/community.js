'use strict';

// Community-wide GTA6 PC runner / launcher ecosystem snapshot.
// Metrics below are curated from public community trackers and articles retrieved on 2026-12-26.
// They are snapshots, not live scrapes; every entry keeps its source links for verification.
const SNAPSHOT = {
  primary: { name: 'Vice Port Radar · Daily Port Report', date: '2026-12-19', url: 'https://gtavi.111mod.com/news/port-rankings-2026-12-19?lang=en' },
  secondary: { name: 'gta6pclab Port Race', date: '2026-12-25', url: 'https://gta6pclab.com/gta-6-pc/port-race' },
  tracker: { name: 'PortWatch 社区榜（Leonida Files）', date: '2026-12-22', url: 'https://leonidafiles.org/pc-port-tracker/' },
  dmca: { name: 'gta6pclab 下架 / 可用状态', date: '2026-12-25', url: 'https://gta6pclab.com/gta-6-pc/dmca-takedowns' },
  checkedAt: '2026-12-26',
};

const RANKING = [
  {
    id: 'pengvin', rank: 1, name: 'PengVIn', score: 97.8, fps: 34.4, fidelity: 98, crashes: 0.04, testers: 96,
    rt: '开启', vramRam: '10.0 / 10.0 GB', delta: '新上榜',
    platforms: ['Linux'], gpuTags: ['AMD 原生', 'NVIDIA / Intel 模拟'], status: '活跃（Radicle）',
    version: '0.3.2（12/25 榜单）', badge: '综合第一 · Linux 专用',
    tagline: 'Linux 原生 Vulkan 移植，目前社区分数第一',
    summary: 'Linux 原生运行 Xbox Series 版 GTA6 的开源移植，基于 Leonida（GPL-3.0-or-later），用 Vulkan 重建系统库与 GPU 层，不走 Windows 启动器路线。',
    features: [
      'Vulkan 原生：AMD 显卡原生运行，NVIDIA / Intel 通过内置 wave64 模拟',
      '0.3.x 支持 DLSS SR / RR、可选 Frame Warp、RDNA 4 神经渲染与 GPU 绘制 Mod 覆盖层',
      '12/25 夜间版为 RTX 20 / GTX 16 增加预览支持（不在稳定版，且需切换驱动通道）',
    ],
    caveats: ['仅 Linux（x86-64 AVX2、glibc 2.39+ 等），Windows 玩家不能直接使用', 'GitHub 原仓库 404，官方源在 Radicle；安装与自行构建门槛高于其他启动器', '第一名是社区测试综合分，不代表 Windows 上的体验'],
    links: [
      { label: '官方 Radicle 仓库', url: 'https://radicle.network/nodes/iris.radicle.network/rad%3Az2K8fticzSEZb5PF9YDFk2GHY3V3b' },
      { label: 'GTA HUB 镜像发布页', url: 'https://git.gtahub.st/Panzanella/PengVIn/releases' },
      { label: '项目介绍与下载状态（INXANITY）', url: 'https://www.inxanitylabs.com/games/gta-6/ports/pengvin' },
    ],
  },
  {
    id: 'vodka', rank: 2, name: 'VODKA', score: 93.1, fps: 28.9, fidelity: 88, crashes: 0.13, testers: 754,
    rt: '开启', vramRam: '11.0 / 12.0 GB', delta: '第 1 → 第 2',
    platforms: ['Windows', 'Linux'], gpuTags: ['NVIDIA 首选', 'AMD 实验性'], status: '已停止开发（2026-12-24）',
    version: 'v0.9.2（最终版）', badge: 'Windows 热门 · 本机同系',
    tagline: 'SKUZA 的 Windows 兼容层，社区样本最多；0.9.2 为最终版',
    summary: 'SKUZA 开发的非官方 GTA6 PC 兼容层，从 larp 分支而来，主打帧数与省心设置。开发者于 12/24 宣布停止维护；12/23 发布的 0.9.2 是最后一版稳定版。',
    features: [
      '0.9.2 加入 Mod Profiles（独立保存 Mod / 加载器组合，切换失败自动回滚）、DualSense 完整支持、更平稳的帧率限制器',
      'DLSS SR 与 Ray Reconstruction 分离预设；0.9.1 起提供 Raw Reflections',
      'GitHub 被 DMCA 下架后，更新只走 GTA Hub 并做 SHA-256 校验；12/19 榜 754 人测试为全榜最多',
    ],
    caveats: ['项目已停止开发，不再修新 Bug；0.9.2 是最后一版', 'AMD Radeon 仍属实验性：官方建议先关 FSR 与帧生成', '旧版 0.8.1 的 Mod / 帧生成组合不要直接覆盖升级（你本机就是 0.8.1 + VISE 0.9.9）'],
    links: [
      { label: 'v0.9.2 发布页（GTA HUB）', url: 'https://git.gtahub.st/skuza/vodka/releases/tag/v0.9.2' },
      { label: '安装 / 停更说明（gtavimods）', url: 'https://gtavimods.org/zh/guide/vodka' },
      { label: '0.9.2 更新报道（Notebookcheck）', url: 'https://www.notebookcheck.net/Unofficial-GTA-VI-PC-layer-Vodka-gets-a-0-9-2-launcher-with-mod-profiles-one-day-after-Take-Two-s-takedown.1487744.0.html' },
    ],
  },
  {
    id: 'victory-bogdy', rank: 3, name: 'VIctory Bogdy', score: 92.6, fps: 29.0, fidelity: 89, crashes: 0.45, testers: 148,
    rt: '开启', vramRam: '12.0 / 13.0 GB', delta: '第 2 → 第 3',
    platforms: ['Windows'], gpuTags: ['AMD 首选', 'NVIDIA 实验性'], status: '活跃（自建 Git）',
    version: 'Launcher 2.x / 引擎 V3.1.x', badge: 'AMD 主力路线',
    tagline: 'ByBogdy 维护，启动器自动更新引擎并支持回退',
    summary: 'ByBogdy 的 Windows 兼容层（基于 VIctory），主要面向 AMD Radeon，启动器按目录管理引擎版本与回退。原 GitHub 仓库 12/15 被 DMCA 后迁到自建 git.victorybogdy.com。',
    features: [
      '启动器自动检查/安装新引擎，新版本启动失败可回退；自动更新可在设置关闭',
      '引擎覆盖 V2.4.0 到 V3.1.x，Launcher 2.x 支持一键更新与目录管理',
      'V2.6.0 减少大幅卡顿，并在 GPU 挂起后提供安全恢复；RX 9000 有专属阴影修复',
    ],
    caveats: ['NVIDIA 上的 DLSS / 帧生成仍属实验性质', '启动器 exe 未签名，下载后请对照页面 SHA256.txt', '首次准备着色器与管线可能需要几分钟到一小时'],
    links: [
      { label: '官方仓库（git.victorybogdy.com）', url: 'https://git.victorybogdy.com/victory-bogdy/victory-bogdy' },
      { label: '发布页 / SHA256', url: 'https://git.victorybogdy.com/victory-bogdy/victory-bogdy/releases' },
    ],
  },
  {
    id: 'larp-more-better', rank: 4, name: 'Larp More Better（LMB）', score: 92.5, fps: 28.6, fidelity: 87, crashes: 0.31, testers: 58,
    rt: '开启', vramRam: '11.0 / 14.0 GB', delta: '第 6 → 第 4',
    platforms: ['Windows'], gpuTags: ['NVIDIA', 'AMD'], status: '活跃',
    version: 'v0.8.1', badge: '稳健口碑 · 另一榜第 2',
    tagline: 'larp 系 Windows 运行时，12/25 另一榜单排第 2',
    summary: '基于 larp（GPL-3.0）的 Windows x64 运行时，自带独立启动器和 F10 设置菜单（共用 lmb.toml）。0.8.1 是保留着色器缓存的增量更新；12/25 的 gta6pclab 榜给它 96.0 分、排第 2。',
    features: [
      '0.8.0 引入新着色器编译器，0.8.1 可直接覆盖升级并保留缓存',
      '启动器可检查系统健康、修 NVIDIA 着色器堆、导入旧版存档与设置',
      '12/25 另一榜：96.0 分、约 29.3 FPS，仅次于 PengVIn',
    ],
    caveats: ['Windows 专用，AMD 需实测', '从 0.7 或更早升级建议全新目录并导入存档', '不同榜单口径不同：12/19 主榜第 4，12/25 另一榜第 2'],
    links: [
      { label: 'GitHub Releases（官方）', url: 'https://github.com/larp-more-better/larp-more-better/releases' },
      { label: 'GTA HUB 镜像 v0.8.1', url: 'https://git.gtahub.st/larp-more-better/larp-more-better/releases/tag/v0.8.1' },
      { label: '项目介绍（INXANITY）', url: 'https://www.inxanitylabs.com/games/gta-6/ports/larp-more-better' },
    ],
  },
  {
    id: 'vodka-rdna', rank: 5, name: 'VODKA-RDNA', score: 92.2, fps: 31.9, fidelity: 84, crashes: 0.14, testers: 109,
    rt: '开启', vramRam: '12.0 / 10.0 GB', delta: '第 3 → 第 5',
    platforms: ['Windows'], gpuTags: ['AMD RDNA 2+'], status: '活跃（社区分支）',
    version: 'v1.4.2 / v1.5.0-pre.2', badge: 'AMD 帧率路线',
    tagline: 'VGLALALA 维护的 VODKA AMD 分支，支持 RX 7000/9000 神经渲染',
    summary: '基于 VODKA 的 AMD 优化分支，重点改进 RDNA 着色器与 RX 7000/9000 的神经渲染（DLSS 5）支持，在 12/19 榜拿到 31.9 FPS（平均帧率排第 2）。',
    features: [
      'RDNA 4 光线查询崩溃修复；着色器缓存与管线可提前 Prepare Shaders',
      '神经渲染（NR）作为独立包发布，支持 RX 7000 / RX 9000',
      'v1.5.0-pre.2 合入上游 VODKA 0.8.1 着色器 GPU pass 与 XeSS 6× 帧生成实验',
    ],
    caveats: ['预发布版本多，更新后首次要重新准备着色器', '与上游 VODKA 的配置和 Mod 不一定通用', 'GitHub 受限后有 GTA HUB 镜像发布页，核对来源'],
    links: [
      { label: 'GTA HUB 发布页', url: 'https://git.gtahub.st/VGLALALA/vodka-rdna/releases' },
      { label: 'v1.4.2 版本页（含校验）', url: 'https://git.gtahub.st/github/VGLALALA--VODKA-RDNA/releases/tag/v1.4.2' },
    ],
  },
  {
    id: 'darlinglucia', rank: 6, name: 'DarlingLucia', score: 90.2, fps: 26.3, fidelity: 88, crashes: 0.43, testers: 35,
    rt: '开启', vramRam: '11.6 / 9.0 GB', delta: '第 4 → 第 6',
    platforms: ['Windows'], gpuTags: ['NVIDIA', 'AMD', 'Intel'], status: '活跃',
    version: 'v2.4.20', badge: '新手友好',
    tagline: '安装向导 + 就绪检查 + 自动画质配置',
    summary: '独立 Windows 启动器，Play 页会显示缺少的运行库（D3D12 Agility SDK、DLSS/FSR 等）并可直接补装，按显存和内存给出 Auto 画质预设。',
    features: [
      '按显存 / 内存自动推荐画质预设，首次运行引导 NX Shader Heap 提示',
      '支持 NVIDIA / AMD / Intel，用户目录安装，无需管理员权限',
      'GPL-3.0-or-later，安装包体量较小、更新节奏快',
    ],
    caveats: ['12/19 榜测试人数 35，样本比头部项目少很多', '社区榜分数中上，但稳定性需自行实测', '新版本迭代快，下载前先看当日发布说明'],
    links: [
      { label: 'GitHub Releases', url: 'https://github.com/Praisser/DarlingLucia/releases' },
      { label: 'v2.4.20 说明页', url: 'https://gh-proxy.at9.net/Praisser/DarlingLucia/releases/tag/v2.4.20' },
    ],
  },
  {
    id: 'larp-amd', rank: 7, name: 'larp-amd', score: 90.1, fps: 26.9, fidelity: 87, crashes: 0.18, testers: 412,
    rt: '开启', vramRam: '12.0 / 11.0 GB', delta: '第 5 → 第 7',
    platforms: ['Windows'], gpuTags: ['AMD Radeon'], status: '活跃',
    version: 'LARP v1.3.x AMD 构建', badge: 'AMD 大样本',
    tagline: 'LARP / LarpCity 的 AMD 专用分支，412 人测试',
    summary: 'LARP / LarpCity 官方三分支（NVIDIA / AMD / Linux）中的 AMD Windows 构建，面向 Radeon 显卡，与 NVIDIA 版同源发布。',
    features: [
      '12/19 榜 412 人测试，是 AMD 分支里样本最多的',
      '与 LarpCity 共用 F10 设置菜单、FSR、帧生成等选项',
      '支持 VISE 等通用 Mod 加载器（VISE 官方兼容 CNF-Larp / Larp）',
    ],
    caveats: ['与 NVIDIA 分支配置不通用，切换前清理旧 dxgi/dll', 'Intel Arc 使用单独测试构建，不在主榜内'],
    links: [
      { label: 'LARP 官方发布页', url: 'https://larpgta.org/releases/v1.3.0/' },
      { label: 'GTA HUB 镜像（LarpCity）', url: 'https://git.gtahub.st/gamingwithhomie69/larpcity/releases/tag/v1.2.4' },
    ],
  },
  {
    id: 'yotikz', rank: 8, name: 'yotikz', score: 85.9, fps: 23.1, fidelity: 89, crashes: 0.88, testers: 52,
    rt: '开启', vramRam: '14.0 / 10.0 GB', delta: '第 11 → 第 8',
    platforms: ['Windows'], gpuTags: ['大显存显卡'], status: '社区项目（公开资料少）',
    version: '以榜单当日为准', badge: '上升明显 · 信息少',
    tagline: '12/19 榜上升 3 位，显存占用偏高',
    summary: 'PortWatch 追踪的社区移植之一，本次排名上升明显；公开官网与独立发布渠道较少，信息主要来自社区测试榜。',
    features: ['12/19 榜从第 11 升到第 8', '画面保真度 89%，显存占用约 14 GB，更适合大显存显卡'],
    caveats: ['未在公开搜索中确认独立官网/发布渠道，下载前先查社区来源', '崩溃率 0.88/h，在榜内偏高'],
    links: [
      { label: 'PortWatch 社区榜（Leonida Files）', url: 'https://leonidafiles.org/pc-port-tracker/' },
      { label: 'Vice Port Radar 日报', url: 'https://gtavi.111mod.com/news/port-rankings-2026-12-19?lang=en' },
    ],
  },
  {
    id: 'larpcity', rank: 9, name: 'LarpCity / LARP（CNF）', score: 85.8, fps: 22.3, fidelity: 84, crashes: 0.33, testers: 842,
    rt: '开启', vramRam: '11.0 / 11.0 GB', delta: '下降 1.3 分',
    platforms: ['Windows', 'Linux'], gpuTags: ['NVIDIA', 'AMD', 'Intel Arc 测试'], status: '活跃（镜像发布）',
    version: 'v1.3.1 / v1.4.x', badge: '中文整合最常用',
    tagline: '老牌 larp 系，国内整合包/教程最多；GitHub 原址已受限',
    summary: 'gamingwithhomie / CNF 维护的老牌 larp 系移植，也是国内“全能启动器”等整合包最常内置的内核之一；提供 NVIDIA / AMD / Linux 三平台构建。',
    features: [
      '玩家基数大：12/19 榜 842 人测试，全榜第二多',
      'VISE 官方兼容列表包含 CNF-Larp；可配合 ViceHook 等加载器',
      '国内中文整合工具和教程最多，新手容易找到现成方案',
    ],
    caveats: ['GitHub 原仓库已受限（404 / 451），现存版本以 GTA HUB 镜像、ModDB、社区整合包为主，务必核对文件来源', '首次着色器缓存可能 10–30 分钟，慢机 30–60 分钟', '12/19 性能榜分数中游，重帧率可优先看前几名'],
    links: [
      { label: '官方 Releases（GitHub）', url: 'https://github.com/larpcity/larp/releases' },
      { label: 'GTA HUB 镜像 v1.2.4', url: 'https://git.gtahub.st/gamingwithhomie69/larpcity/releases/tag/v1.2.4' },
      { label: '官方发布说明站', url: 'https://larpgta.org/releases/v1.3.0/' },
    ],
  },
  {
    id: 'kestrel-next', rank: 10, name: 'kestrel-next', score: 85.8, fps: 23.6, fidelity: 81, crashes: 0.57, testers: 31,
    rt: '开启', vramRam: '11.5 / 10.0 GB', delta: '新上榜',
    platforms: ['Windows'], gpuTags: ['早期开发'], status: '早期开发',
    version: '早期构建', badge: '观察名单',
    tagline: '新上榜项目，样本 31 人，尚在早期',
    summary: '新进入 PortWatch 榜单的移植项目，目前处于早期开发阶段；12/25 检查时源码公开，但发布渠道与功能都不稳定。',
    features: ['12/19 新上榜，约 23.6 FPS', '12/25 检查源码仓库可访问'],
    caveats: ['早期项目，功能和兼容性不稳定', '建议只关注，不建议作为日常主力'],
    links: [
      { label: 'PortWatch 社区榜', url: 'https://leonidafiles.org/pc-port-tracker/' },
      { label: 'gta6pclab 下架/可用状态', url: 'https://gta6pclab.com/gta-6-pc/dmca-takedowns' },
    ],
  },
  {
    id: 'kelvaroq', rank: 11, name: 'Kelvaroq', score: 85.6, fps: 21.8, fidelity: 88, crashes: 0.14, testers: 54,
    rt: '开启', vramRam: '12.0 / 12.0 GB', delta: '第 10 → 第 11',
    platforms: ['Windows'], gpuTags: ['ViceHook 适配'], status: '社区项目',
    version: '以榜单 / 发布者为准', badge: '低崩溃 · 脚本钩子',
    tagline: '崩溃率低，ViceHook 有专用 Kelvaroq 适配包',
    summary: 'PortWatch 追踪的移植项目之一，特点是只加载 Script Hook；ViceHook 官方提供 kelvaroq 过渡适配 DLL（ViceHookKelvaroq.dll，放到 ViceHook.dll 旁并在 Mods 页添加）来支持它，VISE 也有 VISE-Kelvaroq 0.9.10 包。',
    features: ['12/19 榜崩溃率 0.14/h，画面保真度 88%', 'ViceHook 提供专用适配器；VISE 0.9.10 提供 Kelvaroq 专用包'],
    caveats: ['加载器生态较窄：只直接加载脚本钩子类 Mod，普通 ASI 需要适配', '公开下载入口不集中，下载前核对来源'],
    links: [
      { label: 'PortWatch 社区榜', url: 'https://leonidafiles.org/pc-port-tracker/' },
      { label: 'ViceHook 兼容说明（LibertyCity）', url: 'https://uk.libertycity.net/files/gta-6/249868-vicehook-skript-khuk-zagruzchik-asi-i.html' },
      { label: 'VISE 0.9.10 下载页（含 Kelvaroq 包）', url: 'https://gtavi-mods.net/downloads/vise/' },
    ],
  },
  {
    id: 'revive', rank: 12, name: 'ReVive', score: 84.5, fps: 23.5, fidelity: 74, crashes: 0.19, testers: 43,
    rt: '开启', vramRam: '10.6 / 13.0 GB', delta: '第 7 → 第 12',
    platforms: ['Windows'], gpuTags: ['预发布'], status: '早期 / 开发版',
    version: 'Prerelease', badge: '潜力型 · 尚未稳定',
    tagline: '12/25 另一榜已升至第 6，但版本仍是预发布',
    summary: '公开可访问的移植项目，目前最新多为开发构建；12/25 的 gta6pclab 榜已把它排到第 6（87.7 分、约 25.5 FPS），属于潜力型但尚未稳定。',
    features: ['12/25 另一榜升至第 6', '源码公开，仍在早期开发'],
    caveats: ['12/19 榜画面保真度最低（74%），且是预发布', '更新快但稳定性未定，不建议直接替换稳定环境'],
    links: [
      { label: 'PortWatch 社区榜', url: 'https://leonidafiles.org/pc-port-tracker/' },
      { label: 'gta6pclab 12/25 榜单', url: 'https://gta6pclab.com/gta-6-pc/port-race' },
    ],
  },
];

const EXTRAS = [
  { name: 'GTA 6 Hub', kind: '第三方中文启动器 / 模组管理工具', note: '第三方中文社区作品，公开截图可见版本 v0.9.8：集成模组库 / 测试库、导入模组、框架管理、画质与性能、键鼠与手柄、存档、配置检测、游戏资源、玩家社区与排行榜。官网 gta6hub.cn 已核对，包含启动器下载、攻略中心、成就清单与罪城影展。它是独立的综合启动器，不是 Vice Port Radar 的移植内核；XI MOD 这里只做资料展示，不冒充已适配，也不编造分数。', link: 'https://gta6hub.cn/', linkLabel: '访问官网' },
  { name: 'Foxhound', kind: 'VIctory 分支', note: 'VIctory 衍生分支，VISE 官方兼容列表列出；GitHub 受限后发布状态不稳定。', link: 'https://gta6pclab.com/gta-6-pc/dmca-takedowns', linkLabel: '可用状态（gta6pclab）' },
  { name: 'Darner', kind: 'larp 系分支', note: '与原 VIctory-NVIDIA 同开发者；VISE 兼容列表包含 Darner；中文社区整合包常见。', link: 'https://libertycity.net/files/gta-6/249494-vise-mod-loader-luau-scripts-and-built.html', linkLabel: 'VISE 兼容说明' },
  { name: 'ReVIctory', kind: 'VIctory 系', note: '市面介绍约 25–30 FPS（驾驶场景）；VISE 兼容；适合作为备用构建。', link: 'https://onehack.st/t/gta-vi-game-files/327465/18', linkLabel: '社区索引' },
  { name: 'Vesper', kind: 'larp 系', note: 'VISE 官方列出兼容的运行器；公开评测较少，优先看社区榜。', link: 'https://libertycity.net/files/gta-6/249494-vise-mod-loader-luau-scripts-and-built.html', linkLabel: 'VISE 兼容说明' },
  { name: 'OceanDrive', kind: 'larp 系', note: 'VISE 兼容运行器之一；资料较少，建议先查社区测试记录。', link: 'https://libertycity.net/files/gta-6/249494-vise-mod-loader-luau-scripts-and-built.html', linkLabel: 'VISE 兼容说明' },
  { name: 'GIMZZY / LARPSLOP', kind: 'larp 系', note: 'VISE 官方兼容列表中的两个 larp 系运行器；12/13 榜 GIMZZY 曾列第 6，后续样本较少。', link: 'https://gtavi.111mod.com/news/port-rankings-2026-12-13?lang=en', linkLabel: '早前榜单' },
  { name: 'Clancy Larp', kind: 'Larp 衍生', note: '12/25 gta6pclab 榜第 8（86.4 分、约 21.4 FPS）；公开源码。', link: 'https://gta6pclab.com/gta-6-pc/port-race', linkLabel: 'gta6pclab 12/25 榜单' },
  { name: 'Tequila', kind: '独立构建', note: '12/25 检查到 Windows v3.2.1 公开；社区日报把它列为 Larp More Better 之外的另一条线。', link: 'https://gta6pclab.com/gta-6-pc/dmca-takedowns', linkLabel: '可用状态' },
  { name: 'MiniXS / Leila', kind: '低显存 / 新手向内核', note: '国内“全能启动器”整合包里的低显存内核与智能配置版，适合低配显卡；与 VODKA / LarpCity 共用游戏本体但建议分开目录。', link: 'https://bbs.3dmgame.com/thread-6727103-1-1.html', linkLabel: '3DM 整合说明' },
  { name: 'AmericasLauncher', kind: '多内核管理启动器', note: '可在一个界面里选择、安装、切换多个端口内核（含 VODKA、LarpCity、MiniXS 等），自动管理缓存与存档；不是内核本身。', link: 'https://www.tarreo.com/pc/descarga-gratis-launcher-gta-6-pc-instala-ports-misma-partida/', linkLabel: '介绍文章' },
  { name: 'VI Launcher（ViLauncher）', kind: '多项目启动器', note: 'VIPortLive 社区维护，集中选择/构建/更新多个移植项目，可检查编译工具、管理缓存与回退；不是单一内核。', link: 'https://hotrepo.ai/zh/stories/gta-6-github', linkLabel: '项目背景（HotRepo）' },
  { name: 'GTA6 全能启动器（中文整合）', kind: '中文整合工具', note: '3DM 社区整合：含 VODKA 性能增强版、LarpCity / Darner 双内核、Leila 智能配置、AMD 双内核、多人同屏与修改器扩展盒，适合不想自己折腾的玩家。', link: 'https://bbs.3dmgame.com/thread-6727103-1-1.html', linkLabel: '3DM 发布帖' },
  { name: '小鹭中文工具箱', kind: '中文整合工具', note: 'V10.2：VODKA / LARP 核心一键切换、旧档迁移、中文修改器、画质预设与带鱼屏补丁；与“全能启动器”属于不同作者方案，二选一即可。', link: 'https://bbs.3dmgame.com/thread-6727904-1-1.html', linkLabel: '3DM 发布帖' },
];

const MOD_TOOLS = [
  {
    id: 'vise', name: 'VISE（VI Script Extender）', role: 'Mod 加载器 / 脚本框架', version: 'v0.9.10（最新页面）',
    summary: '开源 Mod 加载器与脚本框架（MIT），支持 .asi 插件、热重载 Luau 脚本与不重打包 RPF 的文件覆写；内置 VISE Menu（329 辆车、106 武器等）和鼠标键盘插件。不是启动器，需要挂在支持的运行器上。',
    features: ['兼容 CNF-Larp、Larp、LARPSLOP、GIMZZY、ReVIctory、VIctory、Vesper、Foxhound、Darner、OceanDrive 等运行器', '插件放 plugins/、脚本放 scripts/；F4 / Insert 开菜单，F10 开 Mods 页面', '你本机：VODKA 0.8.1 + VISE 0.9.9（ViceHook ABI 0.30.0）'],
    links: [
      { label: 'VISE 介绍与安装（LibertyCity）', url: 'https://libertycity.net/files/gta-6/249494-vise-mod-loader-luau-scripts-and-built.html' },
      { label: 'VISE 0.9.10 下载页（gtavi-mods）', url: 'https://gtavi-mods.net/downloads/vise/' },
    ],
  },
  {
    id: 'vicehook', name: 'ViceHook', role: 'Script Hook / .asi 加载器', version: '0.19.x（公开页面）',
    summary: '类似 Script Hook V 的脚本钩子与 .asi 加载器，附带 ViceMenu（F4 或 RB + 十字键右）；内置 6800+ natives、Lua / VISE-Luau / JavaScript 支持与热重载。可在 VIctory、Darner、larp、VODKA 上运行。',
    features: ['支持 .asi、Lua（0.9.0+）、VISE Luau（0.17.0+）、JavaScript（0.19.0+）', 'Kelvaroq 专用适配器 ViceHookKelvaroq.dll', '你本机的 ViceHook ABI 0.30.0，是 VISE 插件与多数 .asi 的前置'],
    links: [{ label: 'ViceHook 介绍与下载（LibertyCity）', url: 'https://uk.libertycity.net/files/gta-6/249868-vicehook-skript-khuk-zagruzchik-asi-i.html' }],
  },
  {
    id: 'playnmod', name: "Play 'n' Mod", role: '独立 Mod 管理器', version: 'v0.1.5',
    summary: 'Win / Linux（Wine/Proton）本地 Mod 管理器：隔离库 + SHA-256、Staging / Dry-Run 预览、存档快照、读取 ScriptHook VI 崩溃日志，并可从官方 Release 安装/重装 ScriptHook VI、ViceHook、VISE。',
    features: ['启动前只把启用的 Mod 放入模组层，关闭后可自动回滚', '存档自动备份 + 一键恢复；崩溃报告指出故障模块', '支持 VODKA / LarpCity 等不同模组层与各自启动命令；Windows 端仍以作者反馈为准'],
    links: [{ label: 'Play \'n\' Mod 介绍（LibertyCity）', url: 'https://libertycity.net/files/gta-6/251066-play-n-mod-mod-manager-with-plugin.html' }],
  },
  {
    id: 'vise-mod-studio', name: 'VISE Mod Studio', role: 'VISE 专用便携管理器', version: 'v1.0.3 → v1.0.5',
    summary: '开源便携 Mod 管理器，支持 LMB 与 VODKA 的目录布局一键切换；智能安装、检查更新、版本对比、重复/错放提示、快照回滚与 Markdown/JSON 导出。',
    features: ['拖入 .zip / .asi / .dll / .luau 自动分类，保护 VISE 核心文件', 'Mod Profiles、备份回收站、F5 刷新 / Ctrl+F 搜索', '可与本工具互补：VISE Mod Studio 偏日常装 Mod，ViceMod 偏识别/下载/多启动器'],
    links: [{ label: 'VISE Mod Studio 介绍（LibertyCity）', url: 'https://libertycity.net/files/gta-6/250764-updated-vise-mod-studio-v-1-0-3.html' }],
  },
  {
    id: 'vise-manager', name: 'VIse-Manager', role: 'Mod 管理器', version: '2026-12-19 更新',
    summary: 'Windows 上的 Mod 管理器：可从压缩包、文件夹或单文件导入，安装前显示文件预览、已知依赖与冲突警告；库内启停 Mod 并通过启动器启动游戏。主要面向 .dll/.asi/脚本类 Mod。',
    features: ['内置在线目录标题与描述刷新，提供 VISE / ViceHook 备用下载链接', '复杂整合包（例如 Homestead）可能不完全兼容，需先看作者说明'],
    links: [{ label: 'VIse-Manager 介绍（LibertyCity）', url: 'https://libertycity.net/files/gta-6/250579-vise-manager.html' }],
  },
];

const TRAINERS = [
  {
    id: 'kerosene', name: 'Kerosene', kind: 'ViceHook 内核 / 修改器', author: 'ACDevkit', version: 'v0.14.5-alpha（12/22）', featured: true,
    summary: '目前社区最主流的开源 GTA6 修改器与 Mod 菜单：由 ViceHook 驱动（压缩包自带），MIT 许可；同时也是 Cookie Trainer、SunBurn、Riptide 等菜单的上游内核。支持 VODKA、larp 系、Larp More Better、vodka-rdna、VIctory、darner、Nerr、MiniXS 等。',
    features: [
      '刷车/刷人：全部 327 辆车与 2,319 个 peds；玩家模型切换、6,311 件服装目录、130 把武器与配装',
      '玩家/载具/世界：无敌、隐身、穿墙、通缉、金钱、快速传送（1,414 个地点）、天气时间、慢动作、NPC 检查器、保镖、导演模式',
      '0.14.x 起支持中文界面（1,083 条菜单/物品文本，部分菜单文本为 AI 翻译）、11 种语言、主题、鼠标/键盘/手柄',
    ],
    requires: 'VODKA / Larp 系 / VIctory / foxhound / Ocean Drive / darner 等（ViceHook 随包附带）。打开键：VODKA / larp 系 F4、VIctory / foxhound / Ocean Drive F7、darner F6、Nerr F5；手柄 RB + 十字键左。仅离线故事模式。',
    note: 'Alpha 版更新很快，升级前先备份存档；官方 install.bat 会自行定位加载器，ViceMod 出于安全策略不会代跑 bat，可到其官方页面按说明安装。',
    links: [
      { label: 'GitHub Releases（官方）', url: 'https://github.com/ACDevkit/Kerosene/releases' },
      { label: 'GTA HUB 镜像', url: 'https://git.gtahub.st/github/ACDevkit--Kerosene/releases' },
      { label: '官方 Git（git.kerosene.gg）', url: 'https://git.kerosene.gg/ACDevKit/Kerosene/releases/tag/v0.14.2-alpha' },
      { label: '介绍页（LibertyCity）', url: 'https://libertycity.net/files/gta-6/249464-kerosene-story-mode-mod-menu-and.html' },
    ],
  },
  {
    id: 'vicehook', name: 'ViceHook + ViceMenu', kind: '脚本钩子 / 内置修改器', author: '0x000NULL（Ethan Aldrich）', version: 'v0.29.2（12/22）',
    summary: 'GTA6 故事模式最核心的 .asi 加载器与 Script Hook，自带完整修改器 ViceMenu（F4 或 RB + 十字键右）。VISE 之外的另一套生态，也是 Kerosene、Riptide、Cookie Trainer、SunBurn 等多数菜单的前置。',
    features: [
      '内置 6,829 个 GTA6 natives 数据库；ViceMenu 含玩家、武器、载具、传送、天气、保镖、车库、可搜索物品目录等',
      '加载 .asi 插件，并支持 Lua 5.4（0.9.0+）、VISE Luau（0.17.0+）、JavaScript（0.19.0+）脚本与热重载',
      '0.29.2 起 DLL 自带官方数字签名，发布页提供 SHA-256 校验与 VirusTotal 记录',
    ],
    requires: '支持 VIctory、darner、larp、VODKA 等层。你的本机已有 ViceHook ABI 0.30.0（随 VISE/phone-kit 使用），不要随便覆盖现有文件；升级前先备份当前加载器目录里的 mods 文件夹。',
    note: '如果只想要现成修改器，ViceMenu 装好即可按 F4 使用；如果还要 Kerosene 等其他菜单，它们会自带适配版 ViceHook，避免同时保留两份冲突 DLL。',
    links: [
      { label: 'GitHub Releases（最新版）', url: 'https://github.com/0x000NULL/vicehook/releases/latest' },
      { label: '项目官网（文档 / 校验）', url: 'https://projects.ethanaldrich.net/vicehook/' },
      { label: '介绍页（LibertyCity）', url: 'https://libertycity.net/files/gta-6/249868-vicehook-script-hook-asi-loader-and.html' },
    ],
  },
  {
    id: 'riptide', name: 'Riptide', kind: 'ViceHook 插件 / 修改器', author: 'Dev-gu', version: 'v1.6.x（12 月）',
    summary: '基于 Kerosene 的全能修改器，以 ViceHook 插件运行，主打“建造者模式”与实时预览刷物；支持 VODKA、LARP 系与 darner，MIT 开源。',
    features: [
      'Builder Mode（Page Up）：自由镜头，用鼠标选中/拖动/旋转/复制/删除世界里的物体、载具和行人',
      '刷车、刷人、刷物体带半透明实时预览；Hulk 模式变身并踢飞车辆、超级力量与三档超级跳',
      '1,400+ 快速传送、ESP 透视与命中框、保镖、衣柜、金钱，以及流星雨/黑洞/龙卷风/轨道打击等世界效果',
    ],
    requires: 'ViceHook（压缩包附带）+ VODKA / LARP / darner；F4 打开菜单，手柄 RB + 十字键左。仅离线故事模式。',
    note: '功能很丰富也更容易和同源 Kerosene 菜单冲突；不要在同一个加载器里同时启用两套基于 Kerosene 的菜单。',
    links: [
      { label: 'GitHub 仓库 / Releases', url: 'https://github.com/Dev-gu/Riptide' },
      { label: '介绍页（LibertyCity）', url: 'https://libertycity.net/files/gta-6/249606-riptide-mod-menu-builder-mode-hulk-live.html' },
    ],
  },
  {
    id: 'vimenu', name: 'VImenu', kind: '单文件 .asi / VISE 插件', author: 'PEVsufferer', version: 'v1.2.2（12/22）',
    summary: '轻量的单文件修改器（约 0.7 MB），VImenu.asi 可直接作为 VISE 插件（放进 plugins/）或由 ASI 加载器加载，不依赖 ViceHook；GPL-3.0 开源，代码基于 VISE 的调用方式。',
    features: [
      '玩家：无敌、清通缉/锁通缉、反重力、超级跳、1×–4× 奔跑、无布娃娃、治疗护甲、穿墙飞行（Ctrl+Shift+N）',
      '载具：按分类或模型名刷车（超跑/跑车/肌肉车/摩托/直升机/船）、维修、 Vehicle God Mode、1×–10× 引擎功率、8 种颜色预设',
      '武器：88 种武器、无限弹药、免换弹、爆炸弹药；世界：天气、时间、慢动作、车流/行人密度、传送与自定义坐标点',
    ],
    requires: 'VISE：把 VImenu.asi 放进加载器目录的 plugins 文件夹；或 ASI 加载器。新版 F8 打开（旧版说明为 F7，以 GitHub README 为准），手柄 RB + X；离线故事模式。',
    note: '作者与 ViceCam、ViceDrive 共用脚本钩子锁，需保持三者同版本（1.2.x）；只装 VImenu 不影响她们。',
    links: [
      { label: 'GitHub Releases（官方）', url: 'https://github.com/PEVsufferer/VImenu/releases' },
      { label: '下载 / 校验（gtavimods）', url: 'https://gtavimods.org/zh/mods/vimenu-420262' },
      { label: '介绍页（LibertyCity）', url: 'https://libertycity.net/files/gta-6/249601-vimenu-mod-menu-god-mode-vehicle-and.html' },
    ],
  },
  {
    id: 'skyline', name: 'Skyline Menu', kind: 'VISE 插件 / mods 文件夹', author: 'IamN4m3l3ss', version: 'VISE/mods 0.1.4 · PengVIn 0.4.0（12/17）',
    summary: 'Alpha 阶段的游戏内修改器菜单，按你的环境分别提供 VISE 插件版、mods 文件夹版与 PengVIn 版；带独立的透视（Chams/ESP）与车载电台点歌。',
    features: [
      '玩家：无敌、无限体力/Focus、无布娃娃、隐身、通缉、警察无视、健身数据、服装（实验）',
      '载具：289 辆车带预览、车库存取、维修/加油/翻正/解锁/去追踪器、无限油与氮气；战斗：静默瞄准、无后坐、无限弹药、一击必杀',
      '透视 Chams/ESP 按骨骼身形穿墙显示，世界传送/天气/时间、故事金钱与关系；Radio 支持本地 MP3/FLAC/WAV 播放列表',
    ],
    requires: 'VISE 版把 Skyline-VISE 解压到 plugins/；mods 版解压到对应运行器 mods/；PengVIn 版把 skyline 文件夹放进其 mods 并启用。F4 打开（PengVIn F9），Q/E 或 LB/RB 切换页签，手柄 RB + 十字键左。',
    note: 'Alpha 版本，三个版本不要同时安装；VISE 版与 mods 版仍为 0.1.4，PengVIn 版单独更新到 0.4.0。',
    links: [
      { label: '发布页 / 说明（LibertyCity）', url: 'https://libertycity.net/files/gta-6/250401-skyline-menu-mod-menu-player-vehicles.html' },
    ],
  },
  {
    id: 'cookie-trainer', name: 'Cookie Trainer', kind: 'Kerosene 分支 / ViceHook 菜单', author: 'sn7d（Cookiecodes）', version: 'Alpha（12/13 更新）',
    summary: 'Kerosene 的分支修改器（MIT），换成票据/饼干盒等 6 套主题界面，并加入全局搜索、收藏与更多武器自定义。通过 ViceHook 在 VIctory、foxhound、Ocean Drive、darner、larp 与 VODKA 系上运行。',
    features: [
      'Search All（菜单首行或 / 键）搜选项、车辆、peds、武器、地点与动画；收藏夹（Space 或 =）最多 50 项',
      '玩家/武器强化：快速回血、护甲、无布娃娃、5× 奔跑、50m 超级跳、130 把武器自定义外观与配件、爆炸弹、一击必杀',
      '6 套主题（Receipt、Cookie Box、Tabloid、Trainer Facts、Highway、Case File），8 种语言（含俄语）',
    ],
    requires: 'ViceHook + VIctory / foxhound / Ocean Drive / darner / larp 系 / VODKA / Larp More Better；F4（VODKA / larp）、F7、F6、F5；手柄 RB + 十字键左。',
    note: '与 Kerosene 同源，不能与 Kerosene 同时启用；官方 install.bat 会自动移走冲突的旧菜单/重复 ViceHook 并备份。',
    links: [
      { label: '发布页 / 说明（LibertyCity）', url: 'https://libertycity.net/files/gta-6/249908-cookie-trainer-kerosene-based-mod-menu.html' },
    ],
  },
  {
    id: 'sunburn', name: 'SunBurn', kind: 'Kerosene 分支 / ViceHook 菜单', author: 'bandithell0', version: 'v1.4.x（12 月）',
    summary: 'Kerosene 的开源分支（MIT），保留 ViceHook 驱动，把重点放在“变成任何动物/角色”、保镖、犯罪档案与存钱/藏货上。',
    features: [
      '玩家模型切换包含动物（2,319 个 peds），刷车 300+、刷人、武器与爆炸/燃烧弹、无后坐与百分百命中',
      '犯罪档案与关系等级、清除热度/赏金、拆车追踪器、现金/银行/保险箱与地上掉落物收集',
      '保镖、NPC 检查器、自由镜头/Ghost Observer/OBS 干净录制模式、慢动作、天气、1,414 传送点、1,424 情景动画',
    ],
    requires: 'ViceHook + VIctory / foxhound / darner / Ocean Drive / larp（含 GIMZZY、larp-amd）。需 Xbox Series 1.0.2.1；其余版本很多条目会显示 N/A。仅离线故事模式。',
    note: '与 Kerosene 不能同时启用；更新节奏比 Kerosene 慢，部分功能依赖其分支代码。',
    links: [
      { label: 'GitHub 仓库 / Releases', url: 'https://github.com/SunBurnOffical/SunBurn' },
      { label: '介绍页（LibertyCity）', url: 'https://libertycity.net/files/gta-6/249657-sunburn-mod-menu-spawning-animal-model.html' },
    ],
  },
  {
    id: 'menyoo-dx12', name: 'Menyoo DX12', kind: 'DX12 独立修改器 / 代理 DLL', author: 'joeplenty', version: 'v4.3.x（MIT 开源）',
    summary: '老牌 Menyoo 的 DirectX 12 移植版：通过 dxgi.dll 或 version.dll 代理加载的覆盖菜单，不依赖 ViceHook/VISE；4.3.1 起全部代码 MIT 开源。GTA6 社区最流行的独立修改器之一。',
    features: [
      'Menyoo Customs 载具改装（约 27,400 个命名部件）、RGB 涂装、霓虹、手动挡/氮气/自动驾驶、防弹轮胎与引擎功率调节',
      '玩家无敌/无限体力/通缉/金钱（现金、BuckMe、保险箱）、武器与爆炸/燃烧弹、免费购物、保镖、Object Spooner 3D 摆件',
      '天气（下雨/积水/飓风）、时间、夜视/热成像、31 个地标传送、9 种语言包；F7 或 RB + 十字键下打开',
    ],
    requires: 'Windows PC 移植层（VODKA / larp 等）；用 Install-Menyoo.cmd 选加载器或手动放 dxgi.dll / version.dll 与 menyooStuff。F7 或手柄 RB + D-pad down。',
    note: '关键：如果你已用 OptiScaler / ReShade 占用 dxgi.dll，务必选择 version.dll 安装方式，否则会和现行画质/帧生成配置冲突。',
    links: [
      { label: 'GitHub 仓库 / Releases', url: 'https://github.com/joeplenty/menyoo-dx12' },
      { label: '介绍页 / 安装说明（LibertyCity）', url: 'https://libertycity.net/files/gta-6/249930-menyoo-dx12-trainer-and-mod-menu.html' },
    ],
  },
];

const TRAINER_HUB = {
  label: 'LibertyCity GTA6 修改器 / Mod 菜单分类',
  url: 'https://libertycity.net/files/gta-6/programs/trainers/sort-hitsD/page-1/',
  note: '其他热门：CptnTrainer（多合一角色/载具/世界修改）、WorldSmith、BASIM Menu（阿拉伯语/英语）、JokerMenu、PGF\'s Vice Hub（Riptide 衍生 + 本地合作）、Grand Theft Menu（PS5 / LarpCity / VODKA，ViceTuner）。这些暂未确认官方 GitHub 链接，统一指向上面的社区分类页，下载前核对作者与哈希。',
};

const SOURCES = [
  { label: 'Vice Port Radar · Daily Port Report（2026-12-19，12 项详细数据）', url: 'https://gtavi.111mod.com/news/port-rankings-2026-12-19?lang=en' },
  { label: 'gta6pclab · Port Race（2026-12-25，含版本与可用性）', url: 'https://gta6pclab.com/gta-6-pc/port-race' },
  { label: 'Leonida Files · PortWatch 社区榜（2026-12-22）', url: 'https://leonidafiles.org/pc-port-tracker/' },
  { label: 'gta6pclab · DMCA 下架与可用状态（2026-12-25）', url: 'https://gta6pclab.com/gta-6-pc/dmca-takedowns' },
  { label: 'Notebookcheck · VODKA 0.9.2 与停更背景（2026-12-24）', url: 'https://www.notebookcheck.net/Unofficial-GTA-VI-PC-layer-Vodka-gets-a-0-9-2-launcher-with-mod-profiles-one-day-after-Take-Two-s-takedown.1487744.0.html' },
  { label: 'gtavimods · VODKA 安装与停更说明', url: 'https://gtavimods.org/zh/guide/vodka' },
  { label: 'LibertyCity · VISE 加载器与兼容运行器列表', url: 'https://libertycity.net/files/gta-6/249494-vise-mod-loader-luau-scripts-and-built.html' },
  { label: '3DM · GTA6 全能启动器（中文整合方案）', url: 'https://bbs.3dmgame.com/thread-6727103-1-1.html' },
];

module.exports = { SNAPSHOT, RANKING, EXTRAS, MOD_TOOLS, TRAINERS, TRAINER_HUB, SOURCES };