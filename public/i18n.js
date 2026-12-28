(() => {
  'use strict';
  /* VI MOD i18n — XI MOD contributors · feedback via GitHub Issues
     Languages: 简体中文 (source), 繁體中文, English, Français, 日本語
     UI strings use the dictionary below; unseen runtime text falls back to /api/translate + local cache.
     Mod descriptions are translated separately (data-mod-desc) by translateModNodes(). */

  const LANGS = {
    'zh-CN': { label: '简体中文', native: '简体中文' },
    'zh-TW': { label: '繁體中文', native: '繁體中文' },
    en: { label: 'English', native: 'English' },
    fr: { label: 'Français', native: 'Français' },
    ja: { label: '日本語', native: '日本語' },
  };
  const PREF_KEY = 'xmod_lang';
  const SYS_LABELS = { 'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English', fr: 'Français', ja: '日本語' };

  function detectSystemLang() {
    const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'zh-CN']).map(x => String(x || '').toLowerCase());
    for (const raw of list) {
      if (/^zh-(tw|hk|mo)\b/.test(raw) || raw === 'zh-hant') return 'zh-TW';
      if (/^zh\b/.test(raw)) return 'zh-CN';
      if (/^fr\b/.test(raw)) return 'fr';
      if (/^ja\b/.test(raw)) return 'ja';
      if (/^en\b/.test(raw)) return 'en';
    }
    return 'zh-CN';
  }
  let pref = 'auto';
  const bootPrefs = (typeof window !== 'undefined' && window.__VIPREFS__) || {};
  if (typeof bootPrefs.lang === 'string' && (bootPrefs.lang === 'auto' || LANGS[bootPrefs.lang])) pref = bootPrefs.lang;
  else { try { pref = localStorage.getItem(PREF_KEY) || 'auto'; } catch {} }
  if (pref !== 'auto' && !LANGS[pref]) pref = 'auto';
  try { localStorage.setItem(PREF_KEY, pref); } catch {}
  const systemLang = detectSystemLang();
  const lang = pref === 'auto' ? systemLang : pref;

  /* ---------------- Traditional Chinese conversion ---------------- */
  const PHRASE_S2T = [
    ['软件', '軟體'], ['鼠标', '滑鼠'], ['文件夾', '資料夾'], ['文件夹', '資料夾'], ['文件', '檔案'], ['网络', '網路'],
    ['默认', '預設'], ['支持', '支援'], ['信息', '資訊'], ['搜索', '搜尋'], ['加载', '載入'], ['保存', '儲存'],
    ['启用', '啟用'], ['停用', '停用'], ['卸载', '卸載'], ['安装', '安裝'], ['记录', '記錄'], ['详情', '詳情'],
    ['主题', '主題'], ['语言', '語言'], ['简体', '簡體'], ['繁体', '繁體'], ['界面', '介面'], ['视频', '影片'],
    ['链接', '連結'], ['数据', '資料'], ['源码', '原始碼'], ['运行', '執行'], ['程序', '程式'], ['插件', '外掛'],
    ['优化', '最佳化'], ['创建', '建立'], ['配置', '設定'], ['账号', '帳號'], ['社区', '社群'], ['菜单', '選單'],
    ['按钮', '按鈕'], ['标签', '標籤'], ['推荐', '推薦'], ['动画', '動畫'], ['外观', '外觀'], ['关于', '關於'],
    ['反馈', '回饋'], ['邮箱', '信箱'], ['检测', '檢測'], ['检查', '檢查'], ['路径', '路徑'], ['启动器', '啟動器'],
    ['游戏', '遊戲'], ['画面', '畫面'], ['画质', '畫質'], ['质量', '品質'], ['音频', '音訊'], ['筛选', '篩選'],
    ['编辑', '編輯'], ['复制', '複製'], ['粘贴', '貼上'], ['恢复', '恢復'], ['里面', '裡面'], ['这里', '這裡'],
    ['什么', '什麼'], ['怎么', '怎麼'], ['这个', '這個'], ['那个', '那個'], ['这些', '這些'], ['多个', '多個'],
    ['一个', '一個'], ['两个', '兩個'], ['全部', '全部'], ['预览', '預覽'], ['截图', '截圖'], ['错误', '錯誤'],
    ['失败', '失敗'], ['请求', '請求'], ['响应', '回應'], ['服务', '服務'], ['翻译', '翻譯'], ['文档', '文件'],
    ['压缩包', '壓縮包'], ['驱动', '驅動'], ['在线', '線上'], ['离线', '離線'], ['本地', '本機'], ['本机', '本機'],
    ['自动', '自動'], ['手动', '手動'], ['选择', '選擇'], ['历史', '歷史'], ['时间线', '時間軸'], ['管理', '管理'],
    ['启动', '啟動'], ['关闭', '關閉'], ['打开', '開啟'], ['退出', '離開'], ['返回', '返回'], ['确认', '確認'],
    ['取消', '取消'], ['应用', '套用'], ['重试', '重試'], ['刷新', '重新整理'], ['重置', '重設'], ['恢复默认', '恢復預設'],
    ['保存设置', '儲存設定'], ['问题', '問題'], ['修复', '修復'], ['备份', '備份'], ['回滚', '還原'], ['还原', '還原'],
    ['系统', '系統'], ['跟随系统', '跟隨系統'], ['当前', '目前'], ['状态', '狀態'], ['正常', '正常'], ['缺失', '缺少'],
    ['未设置', '未設定'], ['设置', '設定'], ['详情', '詳情'], ['数量', '數量'], ['总数', '總數'], ['目录', '目錄'],
    ['项目', '專案'], ['图片', '圖片'], ['封面', '封面'], ['作者', '作者'], ['简介', '簡介'], ['介绍', '介紹'],
    ['下载', '下載'], ['更新', '更新'], ['发布', '發布'], ['评分', '評分'], ['排行', '排行'], ['排名', '排名'],
    ['类型', '類型'], ['版本', '版本'], ['大小', '大小'], ['来源', '來源'], ['网页', '網頁'], ['环境', '環境'],
    ['前置', '前提'], ['安装器', '安裝器'], ['压缩', '壓縮'], ['解压', '解壓'], ['上传', '上傳'], ['文件夹', '資料夾'],
    ['外观', '外觀'], ['可用', '可用'], ['不可用', '無法使用'], ['不会', '不會'], ['可以', '可以'], ['需要', '需要'],
    ['请', '請'], ['已经', '已經'], ['正在', '正在'], ['成功', '成功'], ['完成', '完成'], ['处理中', '處理中'],
    ['检测到', '偵測到'], ['暂不支持', '暫不支援'], ['缓存', '快取'], ['快照', '快照'], ['诊断', '診斷'],
  ];
  const CHAR_S2T = (
    '设設 语語 简簡 体體 译譯 动動 画畫 现現 实實 际際 网網 页頁 链鏈 载載 质質 显顯 隐隱 启啟 阅閱 读讀 写寫 说說 错錯 误誤 请請 选選 择擇 ' +
    '这這 个個 为為 与與 从從 后後 发發 过過 滤濾 筛篩 图圖 标標 记記 录錄 详詳 细細 径徑 览覽 预預 浏瀏 题題 关關 开開 闭閉 于於 邮郵 馈饋 ' +
    '联聯 电電 盘盤 戏戲 运運 处處 确確 认認 别別 识識 权權 无無 线線 驱驅 车車 辆輛 类類 机機 观觀 辅輔 条條 复復 书書 档檔 储儲 间間 ' +
    '统統 应應 络絡 务務 暂暫 时時 响響 传傳 装裝 压壓 夹夾 游遊 键鍵 适適 评評 单單 绍紹 编編 号號 积積 风風 点點 项項 稳穩 终終 内內 ' +
    '圆圓 胶膠 渐漸 变變 态態 浅淺 昼晝 蓝藍 绿綠 红紅 银銀 极極 张張 环環 测測 试試 导導 弹彈 随隨 机機 启啟 动動 会會 将將 进進 来來 ' +
    '对對 数數 据據 缓緩 存? 体體 验驗 输輸 优優 化化 创創 建建 账帳 号號 社社 区區 菜菜 单单 按按 钮鈕 标標 签簽 推推 荐薦 动動 画画 外外 观觀 关關 于於 反反 馈饋 邮郵 箱箱 检檢 测測 查查 路路 径徑 启啟 动動 器器 游遊 戏戲 画画 面面 质質 量量 音音 频频 筛篩 选選 编編 辑輯 复復 制製 粘粘 贴貼 内內 里裡 这這裡裡 什什 么麼 怎怎 麼麼 那那 些些 多多 两兩 预預 览覽 截截 图圖 错錯 误誤 失失 败敗 请請 求求 响響 应應 服服 务務 翻翻 译譯 文文 档檔 压壓 缩縮 包包 驱驅 动動 在在 线線 离離 线線 本本 地地 自自 动動 手手 动動 选選 择擇 历歷 史史 时时 间間 轴軸 管管 理理 开開 启啟 关關 闭閉 退退 出出 返返 回回 确確 认認 取取 消消 应應 用用 重重 试试 刷刷 新新 重重 置置 问問 题題 修修 复復 备備 份份 回回 滚滚 还還 原原 系系 统统 跟跟 随隨 当當 前前 状狀 态態 正正 常常 缺缺 失失 未未 数數 量量 总總 数數 目目 录錄 项項 目目 图圖 片片 封封 面面 作作 者者 简簡 介介 介介 绍紹 下下 载載 更更 新新 发發 布布 评評 分分 排排 行行 名名 类類 型型 版版 本本 大大 小小 来来 源源 网網 页頁 环環 境境 前前 置置 安安 装裝 器器 解解 压壓 上上 传傳 可可 用用 不不 会會 需需 要要 已已 经經 正正 成成 功功 完完 成成 处處 理理 中中 侦偵 察察 到到 快快 照照 诊診 断斷'
  );
  const CHAR_MAP = new Map();
  (function buildCharMap() {
    const parts = CHAR_S2T.split(/\s+/).filter(x => /^[\u4e00-\u9fff]{2}$/.test(x));
    for (const p of parts) if (p[0] !== p[1] && !CHAR_MAP.has(p[0])) CHAR_MAP.set(p[0], p[1]);
  })();
  function toTraditional(text) {
    let s = String(text == null ? '' : text);
    for (const [a, b] of PHRASE_S2T) { if (a !== b) s = s.split(a).join(b); }
    let out = '';
    for (const ch of s) out += CHAR_MAP.get(ch) || ch;
    return out;
  }

  /* ---------------- Dictionary: English ---------------- */
  const EN = {
    'VI MOD · GTA6 模组管理器': 'VI MOD · GTA6 Mod Manager',
    'GTA6 模组管理器': 'GTA6 Mod Manager',
    'Mod 主页': 'Mod Home',
    '我的 Mod': 'My Mods',
    '启动器': 'Launchers',
    '前置环境': 'Prerequisites',
    '安装记录': 'History',
    'AI 助手': 'AI Assistant',
    '设置': 'Settings',
    '界面大小': 'UI Size',
    'Ctrl + 滚轮 / Ctrl+0 恢复': 'Ctrl + wheel / Ctrl+0 to reset',
    '作者': 'Author',
    '反馈': 'Feedback',
    '正在检测环境…': 'Checking environment…',
    '搜索、预览并一键安装 GTA6 Mod': 'Search, preview and install GTA6 mods',
    '切换主题': 'Switch theme',
    '导入本地 Mod': 'Import local mod',
    '找 Mod': 'Find mods',
    '搜索 Mod，或直接粘贴原帖 / GitHub 链接…': 'Search mods or paste a page / GitHub link…',
    '清空': 'Clear',
    '搜索': 'Search',
    '全部来源': 'All sources',
    'LibertyCity': 'LibertyCity',
    'N网': 'Nexus Mods',
    '网页聚合': 'Web',
    '来源：': 'Source: ',
    ' · GTA6 分区暂时没有 Mod': ' · no GTA6 mods yet',
    'N网（Nexus Mods）暂时没有 GTA6 Mod': 'No GTA6 mods on Nexus Mods yet',
    'Nexus Mods 目前还没有上架 GTA6 的 Mod；等 N 网有可用条目后会自动显示在这里。你可以先切到 LibertyCity、GitHub 或在全部来源中浏览。': 'Nexus Mods has not listed any GTA6 mods yet. Once mods become available there, they will appear here automatically. Browse LibertyCity, GitHub, or All sources in the meantime.',
    '打开 Nexus Mods 官网': 'Open Nexus Mods website',
    'GitHub 暂无 GTA6 Mod 仓库': 'No GTA6 mod repositories on GitHub yet',
    '排序': 'Sort',
    '最热门': 'Most popular',
    '最近更新': 'Recently updated',
    '按名称': 'By name',
    '全部': 'All',
    '画质': 'Graphics',
    '载具': 'Vehicles',
    '玩法': 'Gameplay',
    '手机 / 外观': 'Phone / Looks',
    '工具': 'Tools',
    '修改器': 'Trainers',
    '主页已接入 GTA6 全量 Mod 目录（自动抓取更新）；点开卡片选择「在内置浏览器中打开并下载」，下载就在 VI MOD 内置浏览器里完成，不需要跳到外部浏览器。下载完把文件拖进窗口，自动识别安装位置并一键安装。': 'Full GTA6 mod catalog with automatic updates. Pick a card and choose “Open and download in built-in browser”; downloads stay inside VI MOD. Then drag the file into the window to auto-detect its install location and install.',
    'Mod 预览': 'Mod preview',
    '关闭预览': 'Close preview',
    '导入文件夹': 'Import folder',
    '刷新': 'Refresh',
    '已启用': 'Enabled',
    '已停用': 'Disabled',
    '手机 App': 'Phone app',
    '插件 / 脚本': 'Plugins / Scripts',
    '需关注': 'Needs attention',
    '筛选已安装 Mod…': 'Filter installed mods…',
    '启动器社区排行': 'Community launcher ranking',
    '当今社区公开榜单与各启动器介绍、链接；本机检测只显示“当前使用/匹配”状态，不计入社区排名。': 'Public community rankings, launcher profiles and links. Local detection only shows “active / matched” status and never affects community rank.',
    '重新检测': 'Re-check',
    'VODKA、VISE、ViceHook、phone-kit、vicerpf 与游戏目录的实时体检。': 'Live health check for VODKA, VISE, ViceHook, phone-kit, vicerpf and the game folder.',
    '每次安装、启停、卸载与备份的操作时间线。': 'Timeline of every install, toggle, uninstall and backup.',
    'VI MOD 智能助手': 'VI MOD Smart Assistant',
    '联网读社区排行，结合本机 Mod、前置检测和硬件回答；不擅自改文件': 'Fetches live community rankings and answers with local mods, prerequisites and hardware; no silent file changes',
    '我 4060 适合用什么？': 'What should I use with my 4060?',
    '现在缺什么前置？': 'Which prerequisites are missing?',
    '总结已安装 Mod': 'Summarize installed mods',
    '检查路径冲突': 'Check path conflicts',
    'PhoneUnlock 怎么用？': 'How do I use PhoneUnlock?',
    '启动器排行与推荐': 'Launcher ranking & picks',
    '问点什么，例如：罪城通安装在哪？/ 这个 Mod 怎么用？': 'Ask anything, e.g. Where is 罪城通 installed? / How do I use this mod?',
    '发送': 'Send',
    '路径与连接': 'Paths & connections',
    '游戏目录': 'Game folder',
    '启动器 / VODKA 目录（loaderDir）': 'Launcher / VODKA folder (loaderDir)',
    '支持 VODKA 0.8.1 / 0.9.x、VISE 独立环境与通用 plugins/scripts/mods 目录结构；安装器只往这个目录写入。': 'Supports VODKA 0.8.1 / 0.9.x, VISE standalone setups and standard plugins/scripts/mods layouts; VI MOD only writes inside this folder.',
    'VODKA 显示版本（选填，未知时留空）': 'Displayed VODKA version (for picks & records only; leave blank if uncertain)',
    '例如 0.8.1': 'e.g. 0.8.1',
    'GitHub Token（可选，提升 API 限额）': 'GitHub Token (optional, raises API limit)',
    '未设置；填写后保存': 'Not set; enter a token and save',
    '启用网页聚合搜索': 'Enable web search',
    '通过 Bing RSS 检索 GTA6 Mod 网页；关闭后只搜 GitHub': 'Search GTA6 mod pages via Bing RSS; when off, only GitHub is searched',
    '自动识别浏览器下载': 'Auto-detect browser downloads',
    '在内置浏览器下载完成后，监听「下载」文件夹中新出现的 Mod 压缩包并弹出识别确认（只读文件名，不自动执行）': 'After an in-app download, watch the Downloads folder for new mod archives and open the inspect dialog (read-only, never auto-runs anything)',
    '保存设置': 'Save settings',
    '仅重新检测': 'Re-check only',
    '清除 Token': 'Clear token',
    '主题与外观': 'Theme & appearance',
    '轮盘自定义配色': 'Custom color wheels',
    '拖动色轮选主色 / 辅色，按钮、高亮、图标和背景光晕会跟着变；可保存到本机': 'Drag the wheels to pick primary / secondary colors. Buttons, highlights, icons and glow update instantly and are saved locally.',
    '恢复主题默认': 'Reset to theme colors',
    '主色': 'Primary',
    '辅色': 'Secondary',
    '明度': 'Brightness',
    '主按钮预览': 'Primary button preview',
    'PNG 胶囊 / 高亮': 'Pill button / highlight',
    '按住色轮拖动即可取色；中心偏白、外圈最鲜艳。点击主题会先恢复该主题的配色，再用色轮覆盖。': 'Drag on a wheel to pick a color; center is pale, outer edge is vivid. Choosing a theme restores its colors first, then wheels can override them.',
    '柔和动画': 'Soft animations',
    '页面切换、卡片入场、弹窗与提示的过渡；关闭后立即切换': 'Transitions for views, cards, dialogs and toasts; turn off for instant switching',
    '界面大小（75% – 150%，也可用 Ctrl + 滚轮）': 'UI size (75%–150%, or Ctrl + wheel)',
    '关于 VI MOD': 'About VI MOD',
    '本地桌面工具。所有安装/停用/卸载都在 VODKA 目录内做备份与回滚；不会执行 Mod 包里的 exe/bat，也不会把文件丢到根目录。数据保存在应用目录 data\\。': 'Local desktop tool. Every install/disable/uninstall backs up and rolls back inside the VODKA folder; never runs exe/bat from mod packages or drops files in the root. Data stays in the app data folder.',
    '作者：': 'Author:',
    '反馈邮箱：': 'Feedback:',
    '安装识别': 'Install inspection',
    '正在识别…': 'Inspecting…',
    '已安装 Mod': 'Installed mod',
    '内置浏览器': 'Built-in browser',
    '加载中…': 'Loading…',
    '后退': 'Back',
    '在外部浏览器打开': 'Open in external browser',
    '关闭': 'Close',
    '正在加载 Mod 页面…': 'Loading mod page…',
    'VI MOD 内置浏览器': 'VI MOD built-in browser',
    '确认': 'Confirm',
    '取消': 'Cancel',
    '松开即可自动识别并安装': 'Drop to auto-detect and install',
    '自动上传 → 读取说明/功能/前置 → 识别安装位置 → 自动安装启用（缺失前置或需确认时会先停下让你决定）': 'Upload → read docs/features/prerequisites → detect install path → install & enable (stops for confirmation if prerequisites are missing)',
    '处理中…': 'Working…',
    /* language settings */
    '语言与翻译': 'Language & translation',
    '显示语言': 'Display language',
    '默认跟随系统语言；界面文字与 Mod 介绍会自动切换为所选语言。': 'Defaults to your system language. UI text and mod descriptions switch to the selected language automatically.',
    '跟随系统': 'Follow system',
    '简体中文': 'Simplified Chinese',
    '繁體中文': 'Traditional Chinese',
    'Mod 介绍会自动翻译为当前语言并缓存到本机；翻译服务暂时不可用时保留原文，不影响安装与下载。': 'Mod descriptions are auto-translated into the current language and cached locally. If the translation service is unavailable, the original text stays without affecting installs or downloads.',
    '自动翻译已开启': 'Auto-translation on',
    '本地桌面工具。所有安装/停用/卸载都在 VODKA 目录内做备份与回滚；不会执行 Mod 包里的 exe/bat，也不会把文件丢到根目录。数据保存在应用目录': 'Local desktop tool. Every install, disable and uninstall is backed up and rolled back inside the VODKA folder; executables or batch files inside mod packages are never run, and files are never dumped into the game root. Data is stored in the app folder',
    '· 反馈邮箱：': ' · Feedback: ',
    '可选：未认证 GitHub 搜索每小时限额较低；填写后能提高搜索和 Release 查询稳定性。': 'Optional: unauthenticated GitHub search has a lower hourly limit; adding a token improves search and Release query reliability.',
    '我的收藏': 'My favorites',
    '已点赞': 'Liked',
    '点赞': 'Like',
    '已收藏': 'Saved',
    '收藏': 'Favorite',
    '社区评论': 'Community comments',
    '所有 VI MOD 用户可见': 'Visible to all VI MOD users',
    '当前离线，联网后自动同步': 'Offline — will sync when online',
    '社区在线': 'Community online',
    '离线缓存': 'Offline cache',
    '昵称（可选）': 'Nickname (optional)',
    '写下你的使用体验、问题或建议…': 'Share your experience, questions or suggestions…',
    '发表': 'Post',
    '还没有评论，来写第一条使用体验吧。': 'No comments yet — write the first one.',
    '评论、点赞与收藏会同步给所有 VI MOD 用户；公共频道保留最近约 12 小时消息，请勿发布个人隐私。': 'Comments, likes and favorites sync to all VI MOD users; the public channel keeps about the last 12 hours of messages. Do not post personal info.',
    '正在加载社区评论…': 'Loading community comments…',
    '评论已发表，所有 VI MOD 用户都能看到': 'Comment posted — visible to all VI MOD users',
    '请先写评论内容': 'Write a comment first',
    '社区频道暂时连不上，已保存在本机，联网后自动同步': 'Community channel is temporarily unreachable — saved locally and will sync when online',
    '社区频道暂时连不上，评论已保存在本机，联网后自动同步': 'Community channel is temporarily unreachable — comment saved locally and will sync when online',
    '还没有收藏任何 Mod': 'No favorite mods yet',
    '去逛全部 Mod': 'Browse all mods',
    '查看全部 Mod': 'View all mods',
    '收藏里没有匹配的 Mod': 'No matching mods in favorites',
    '在 Mod 预览里点「收藏」，收藏的 Mod 会集中显示在这里，方便下次快速找到。': 'Click “Favorite” in a mod preview and it will appear here for quick access.',
    '换个关键词、分类或来源再试；也可以清空搜索后查看全部收藏。': 'Try another keyword, category or source, or clear the search to see all favorites.',
    '可选：未认证 GitHub 搜索每小时限额较低；填写后能提高搜索和 Release 查询稳定性。': 'Optional: unauthenticated GitHub search has a lower hourly limit; adding a token improves search and Release query reliability.',
    '本地桌面工具。所有安装/停用/卸载都在 VODKA 目录内做备份与回滚；不会执行 Mod 包里的 exe/bat，也不会把文件丢到根目录。数据保存在应用目录 ': 'Local desktop tool. Every install, disable and uninstall is backed up and rolled back inside the VODKA folder; executables or batch files inside mod packages are never run, and files are never dumped into the game root. Data is stored in the app folder ',
    '作者：': 'Author: ',
    ' · 反馈邮箱：': ' · Feedback: ',
    '配置快照与诊断': 'Config snapshots & diagnostics',
    '保存当前配置快照': 'Save current config snapshot',
    '生成诊断报告': 'Generate diagnostic report',
    '快照只记录 Mod 启停状态，可一键还原整套开关组合；诊断只读本机状态，不修改任何文件。': 'Snapshots only record mod on/off states and can restore a whole switch combination in one click; diagnostics are read-only and never change any file.',
    '还没有快照；点击「保存当前配置快照」记录当前启停状态。': 'No snapshots yet. Click “Save current config snapshot” to record the current enabled/disabled states.',
    '个受管 Mod': 'managed mods',
    '个启用': 'enabled',
    '快照': 'Snapshot',
    '启用': 'Enabled',
    '停用': 'Disabled',
    '总计': 'total',
    '当前启停状态已经和该快照一致': 'Current enabled states already match this snapshot',
    '已保存配置快照': 'Config snapshot saved',
    'Mod 列表尚未加载，请稍后重试': 'Mod list is not loaded yet — try again shortly',
    '当前没有由 VI MOD 管理的 Mod 可写入快照': 'No VI MOD-managed mods are available for a snapshot yet',
    '正在还原配置快照…': 'Restoring config snapshot…',
    '还原配置快照？': 'Restore config snapshot?',
    '将切换': 'Will toggle',
    '个 Mod 的启停状态：': ' mods enabled state:',
    '还原快照': 'Restore snapshot',
    '配置快照已还原': 'Config snapshot restored',
    '已切换': 'Toggled',
    '失败': 'failed',
    '诊断报告已复制': 'Diagnostic report copied',
    '复制失败，请手动选择文本': 'Copy failed — select the text manually',
    '正在切换语言…': 'Switching language…',
    'Mod 介绍会自动翻译为当前语言并缓存到本机；翻译服务暂时不可用时保留原文，不影响安装与下载。': 'Mod descriptions are automatically translated into the current language and cached locally; if the translation service is temporarily unavailable, the original text is kept and installs/downloads are unaffected.',
    '诊断报告': 'Diagnostic report',
    '复制报告': 'Copy report',
    '没有匹配的结果': 'No matching results',
    '跳转到页面': 'Go to page',
    '操作': 'Actions',
    '切换配色主题': 'Switch color theme',
    '打开语言设置': 'Open language settings',
    '重新检测': 'Re-check environment',
    '导入本地 Mod': 'Import local mod',
    '快照已删除': 'Snapshot deleted',
    '已开启浏览器下载自动识别': 'Browser download auto-detect enabled',
    '已关闭浏览器下载自动识别': 'Browser download auto-detect disabled',
    '发现浏览器新下载：': 'New browser download found: ',
    '已重新检测环境': 'Environment re-checked',
    '搜索 Mod、跳转页面、执行操作…': 'Search mods, jump to pages, run actions…',
    '保存配置快照': 'Save config snapshot',
    '还原': 'Restore',
    '删除': 'Delete',
    '自动翻译已关闭': 'Auto-translation off',
    /* titles */
    'GTA6 全量 Mod 目录，预览并在内置浏览器中下载': 'Full GTA6 mod catalog — preview and download in the built-in browser',
    '管理已安装的 Mod：启用、停用、查看详情、卸载还原': 'Manage installed mods: enable, disable, inspect, uninstall and restore',
    '汇总社区公开榜单、版本介绍与链接，并显示本机当前匹配状态': 'Community rankings, version notes and links, plus your local match state',
    'VODKA、VISE、ViceHook、phone-kit 与游戏目录实时检测': 'Live check for VODKA, VISE, ViceHook, phone-kit and game folder',
    '每次安装、启停、卸载与备份的操作时间线': 'Timeline of installs, toggles, uninstalls and backups',
    '联网读社区排行，结合本机 Mod、前置与硬件回答': 'Live community rankings with local mods, prerequisites and hardware context',
    '路径、GitHub、主题、动画与界面大小': 'Paths, GitHub, themes, animation and UI size',
    /* dynamic core */
    '正在加载 GTA6 全量 Mod 目录…': 'Loading full GTA6 mod catalog…',
    '部分来源刷新失败': 'Some sources failed to refresh',
    '部分来源不可用': 'Some sources are unavailable',
    '目录更新': 'Catalog updated',
    '共': 'Total',
    '已显示': 'Showing',
    '加载更多 Mod': 'Load more mods',
    '正在加载更多…': 'Loading more…',
    '个 GTA6 Mod': 'GTA6 mods',
    '已显示全部': 'All shown:',
    '个 GTA6 Mod · 目录更新于': 'GTA6 mods · catalog updated',
    '点击卡片查看大图预览与安装位置': 'Click a card to preview and see the install location',
    '下载': 'Downloads',
    '网页来源': 'Web source',
    '来源': 'Source',
    '未命名 Mod': 'Untitled mod',
    '没有找到匹配的 Mod': 'No matching mods found',
    '来搜一个 Mod': 'Find a mod',
    '换个关键词、放宽来源或分类再试；也可以直接粘贴 Mod 原帖 / GitHub 链接。': 'Try another keyword, source or category — or paste a mod page / GitHub link directly.',
    '预览加载失败': 'Preview failed to load',
    '重试': 'Retry',
    '在内置浏览器中打开': 'Open in built-in browser',
    '选择一张卡片看预览': 'Select a card to preview',
    '这里会显示 Mod 的功能总结、前置检查、建议安装目录，以及 GitHub 成品包 / 网页直链的一键下载入口。': 'Shows the mod summary, prerequisite checks, suggested install path and one-click download for GitHub releases or direct links.',
    '这个来源没有提供摘要，打开原帖查看详情。': 'No summary provided by this source — open the original page for details.',
    '这个 Mod 是什么': 'What is this mod?',
    '原帖没有提供摘要，打开官方页面查看完整介绍。': 'The original page has no summary — open it for full details.',
    '下载与安装': 'Download & install',
    '前往官方下载页': 'Go to official download page',
    '仍然在内置浏览器里完成下载，不会强制跳出到系统浏览器。': 'Downloads stay in the built-in browser; no forced jump to the system browser.',
    '点「前往官方下载页」，这里会切换到 LibertyCity 官方原帖，不需要离开 VI MOD。': 'Click “Go to official download page” to switch to the LibertyCity page without leaving VI MOD.',
    '在官方页面点 Download；站点可能先倒计时 30 秒，属正常流程。': 'Click Download on the official page; a 30-second countdown is normal.',
    '下载完成后，把文件直接拖进 VI MOD 窗口：自动识别安装位置、检查前置，并一键安装启用。': 'When done, drag the file into VI MOD: it auto-detects the install path, checks prerequisites and installs.',
    '下载方式：': 'How to download: ',
    '点下方按钮会在 VI MOD 内置浏览器里打开 LibertyCity 原帖，在页面内点击下载按钮即可完成下载，不会跳到外部浏览器。': 'The button below opens the LibertyCity page in VI MOD’s built-in browser; click Download there to finish — no external browser needed.',
    '安装位置预判：': 'Install path estimate: ',
    '功能要点': 'Key features',
    '用法 / 按键': 'Usage / controls',
    '前置检查': 'Prerequisite check',
    '问 AI': 'Ask AI',
    '重新找直链': 'Find direct link again',
    '内置浏览器打开仓库': 'Open repository in built-in browser',
    '在内置浏览器中打开并下载': 'Open and download in built-in browser',
    '一键下载并启用': 'Download & enable',
    '正在下载并处理…': 'Downloading & preparing…',
    '选择一张卡片看预览': 'Select a card to preview',
    '缺失': 'Missing',
    '已安装': 'Installed',
    '已扫描': 'Scanned',
    '已拦截': 'Blocked',
    '可安装': 'Installable',
    '需要确认': 'Needs confirmation',
    '安装计划': 'Install plan',
    '安装路径': 'Install path',
    '安装时间': 'Installed at',
    '打开目录': 'Open folder',
    '详情': 'Details',
    '目录': 'Folder',
    '卸载': 'Uninstall',
    '没有符合条件的 Mod': 'No mods match',
    '换个筛选条件或清空搜索框。': 'Try another filter or clear the search box.',
    '还没有识别到已安装的 Mod': 'No installed mods detected yet',
    '从「Mod 主页」找 Mod，或者把本地压缩包拖进窗口；VI MOD 会先识别安装位置和前置，再由你确认安装。': 'Find mods on Mod Home or drag a local archive into the window; VI MOD detects its path and prerequisites before you confirm.',
    '去 Mod 主页': 'Go to Mod Home',
    '导入本地文件': 'Import local file',
    '还没有操作记录': 'No activity yet',
    '安装、启用、停用或卸载 Mod 后，会在这里留下带时间的记录。': 'Installing, enabling, disabling or uninstalling a mod adds a timestamped entry here.',
    '正在读取安装记录…': 'Loading history…',
    /* themes & presets */
    '曜夜': 'Night', '近黑 + 珊瑚橙': 'Near-black + coral', '深海': 'Deep Sea', '深蓝 + 青绿': 'Deep blue + teal',
    '暖棕': 'Warm Amber', '炭棕 + 琥珀': 'Charcoal + amber', '浅昼': 'Daylight', '暖白 + 朱橙': 'Warm white + vermilion',
    '曜夜珊瑚': 'Night Coral', '赛博紫青': 'Cyber Purple', '电光青蓝': 'Electric Cyan', '日落玫金': 'Sunset Rose',
    '极光绿蓝': 'Aurora Green', '冰银蓝': 'Ice Silver', '暗金': 'Dark Gold',
    /* additional UI */
    '确认卸载并还原？': 'Uninstall and restore?',
    '仍要继续下载吗？缺少前置时 Mod 可能无法加载。安装前建议先到「前置环境」页确认。': 'Continue downloading? The mod may not load without required prerequisites. Check the Prerequisites page first.',
    '仍然下载': 'Download anyway',
    '先不装': 'Not now',
    '主题': 'Theme',
    '已恢复当前主题默认配色': 'Theme default colors restored',
    '配色': 'Palette',
    '正在检测环境…': 'Checking environment…',
    '已就绪': 'Ready',
    '就绪': 'Ready',
    /* palette */
    '搜索 Mod、跳转页面、执行操作…': 'Search mods, jump to pages, run actions…',
    '↑↓ 选择': '↑↓ Navigate',
    'Enter 执行': 'Enter Run',
    'Ctrl / ⌘ + K 打开': 'Ctrl / ⌘ + K Open',
    '跳转到页面': 'Go to page',
    '操作': 'Actions',
    '搜索结果': 'Search results',
    '没有匹配的结果': 'No matching results',
    '切换配色主题': 'Switch color theme',
    '保存配置快照': 'Save config snapshot',
    '生成诊断报告': 'Generate diagnostics',
    "GitHub 实时": "GitHub live",
    "网页聚合暂未找到结果": "No results from the web aggregator yet",
    "可以输入更具体的关键词（例如 reflection、vehicle、phone-kit），或切换到全部来源 / GitHub 再试。": "Try a more specific keyword (e.g. reflection, vehicle, phone-kit) or switch to All sources / GitHub.",
    "实时来源部分失败": "Some live sources failed",
    "自动监听下载并识别安装": "Auto-watch downloads and install",
    "开启后持续监听「下载」文件夹：支持分卷压缩包（.001 等）；新 Mod 自动识别安装位置与前置，就绪时自动安装；遇到覆盖已有文件、缺前置或加密压缩包会停下并弹窗确认/输入密码": "Continuously watches the Downloads folder: supports split archives (.001 etc.); detects install path and prerequisites and installs when ready; stops for confirmation/password when overwriting files, missing prerequisites or encrypted archives.",
    "发现新下载：": "New download detected:",
    "（分卷压缩包，已自动合并第一卷）": " (split archive, first part merged automatically)",
    "，正在自动识别…": ", analyzing automatically…",
    "已开启下载自动监听：新下载会自动识别、检查前置并进入安装确认": "Download auto-watch enabled: new downloads are analyzed, checked for prerequisites and go to install confirmation",
    "已关闭下载自动监听": "Download auto-watch disabled",
    "加密压缩包": "Encrypted archive",
    "请输入解压密码": "Enter archive password",
    "这个压缩包已加密，请输入解压密码。": "This archive is encrypted. Please enter the password.",
    "解压密码": "Archive password",
    "输入密码（不会保存）": "Enter password (not saved)",
    "解压并继续识别": "Extract and continue",
    "上一次输入的密码不正确，请重新输入。": "The previous password was incorrect. Please try again.",
    "密码只在本次识别中使用，不会保存。": "The password is only used for this analysis and is not saved.",
    "已取消解压加密压缩包": "Encrypted archive extraction cancelled",
    "确认覆盖": "Confirm overwrite",
    "备份并覆盖安装": "Back up and overwrite",
    "取消，不改动文件": "Cancel without changes",
    "已取消安装，没有覆盖任何文件": "Installation cancelled — no files were overwritten",
    "正在备份原有文件并安装…": "Backing up existing files and installing…",
    "自动安装失败：": "Automatic install failed: ",
    "一键补齐": "One-click fix",
    "一键修正到 ≥4.5:1": "Fix to ≥4.5:1",
    "这个前置没有可用的一键处理方式，请打开原帖手动安装": "No one-click fix for this prerequisite; open the original page to install manually",
    "请在设置中填写游戏目录": "Please set the game folder in Settings",
    "一键安装失败：": "One-click install failed: ",
    "已打开前置下载页；下载完成后会自动识别并提示安装": "Prerequisite download page opened; the download will be detected and prompted for install",
    "请按提示处理": "Please follow the hint",
    "依赖关系图": "Dependency graph",
    "暂未发现 Mod ↔ 前置依赖": "No mod ↔ prerequisite dependency found",
    "文件级冲突双方": "File-level conflict parties",
    "按目标文件逐项比对": "Compared per destination file",
    "文件大小": "File size",
    "多个启用项写入同一文件（高优先级冲突）": "Multiple enabled mods write the same file (high-priority conflict)",
    "同一文件被多个 Mod 写入（当前仅一个启用）": "Same file written by multiple mods (only one enabled)",
    "两者均启用": "Both enabled",
    "WCAG 对比度自检": "WCAG contrast check",
    "按钮文字对比度达标": "Button text contrast passes",
    "保存为预设": "Save as preset",
    "导出主题": "Export theme",
    "导入主题": "Import theme",
    "已保存为自定义预设": "Saved as custom preset",
    "这组配色已在自定义预设里": "This palette is already a custom preset",
    "自定义预设最多 8 个，右键可删除旧预设": "Up to 8 custom presets; right-click to delete old ones",
    "已删除自定义预设：": "Custom preset deleted: ",
    "主题 JSON 已导出，可分享给别人导入": "Theme JSON exported — share it for others to import",
    "主题文件不是合法 JSON": "Theme file is not valid JSON",
    "主题文件缺少合法的 c1 / c2 颜色": "Theme file is missing valid c1 / c2 colors",
    "导入预设": "Imported preset",
    "已应用导入的主题配色": "Imported theme colors applied",
    "当前按钮文字对比度已达标": "Button text contrast is already sufficient",
    "这组色相/饱和度无法达标，请降低饱和度后重试": "This hue/saturation cannot reach the target; lower saturation and retry",
    "反馈日志 ZIP": "Feedback log ZIP",
    "打包反馈日志 ZIP": "Package feedback log ZIP",
    "自动收集诊断报告、脱敏后的设置、Mod 摘要与最近日志；不包含 GitHub Token。作者 XI MOD contributors · GitHub Issues": "Collects diagnostics, redacted settings, mod summary and recent logs; excludes GitHub Token. Author XI MOD contributors · GitHub Issues",
    "反馈日志包已生成并开始下载": "Feedback log package created and downloading",
    "反馈日志包已生成并开始下载：": "Feedback log package created and downloading: ",
    "打包反馈日志失败：": "Failed to package feedback logs: ",
    "正在打包反馈日志 ZIP…": "Packaging feedback log ZIP…",
    "当前没有可写入快照的 Mod（受管或扫描发现）": "No mods available for a snapshot (managed or scanned)",
    "当前所有已识别 Mod 的启停状态。": "the enabled state of all detected mods.",
    "关于 VI MOD": "About VI MOD",
    "辅色标签": "Accent tag",
    "按住色轮拖动即可取色；中心偏白、外圈最鲜艳。点击色块套用内置或自定义预设；右键自定义预设可删除；主题配色可导出 JSON 分享给其他 VI MOD 用户导入。": "Drag on a wheel to pick a color: center is pale, outer edge is most vivid. Click swatches to apply built-in or custom presets; right-click a custom preset to delete it; export the theme as JSON to share with other VI MOD users.",
    '打开语言设置': 'Open language settings',
  };

  /* ---------------- Dictionary: Français ---------------- */
  const FR = {
    'VI MOD · GTA6 模组管理器': 'VI MOD · Gestionnaire de mods GTA6',
    'GTA6 模组管理器': 'Gestionnaire de mods GTA6',
    'Mod 主页': 'Accueil des mods',
    '我的 Mod': 'Mes mods',
    '启动器': 'Lanceurs',
    '前置环境': 'Prérequis',
    '安装记录': 'Historique',
    'AI 助手': 'Assistant IA',
    '设置': 'Paramètres',
    '界面大小': 'Taille de l’interface',
    'Ctrl + 滚轮 / Ctrl+0 恢复': 'Ctrl + molette / Ctrl+0 pour réinitialiser',
    '作者': 'Auteur',
    '反馈': 'Retour',
    '正在检测环境…': 'Vérification de l’environnement…',
    '搜索、预览并一键安装 GTA6 Mod': 'Recherchez, prévisualisez et installez des mods GTA6',
    '切换主题': 'Changer de thème',
    '导入本地 Mod': 'Importer un mod local',
    '找 Mod': 'Trouver des mods',
    '搜索 Mod，或直接粘贴原帖 / GitHub 链接…': 'Rechercher un mod ou coller un lien de page / GitHub…',
    '清空': 'Effacer',
    '搜索': 'Rechercher',
    '全部来源': 'Toutes les sources',
    'LibertyCity': 'LibertyCity',
    'N网': 'Nexus Mods',
    '网页聚合': 'Web',
    '来源：': 'Source : ',
    ' · GTA6 分区暂时没有 Mod': ' · aucun mod GTA6 pour le moment',
    'N网（Nexus Mods）暂时没有 GTA6 Mod': 'Aucun mod GTA6 sur Nexus Mods pour le moment',
    'Nexus Mods 目前还没有上架 GTA6 的 Mod；等 N 网有可用条目后会自动显示在这里。你可以先切到 LibertyCity、GitHub 或在全部来源中浏览。': 'Nexus Mods ne propose pas encore de mods GTA6 ; ils apparaîtront ici automatiquement dès qu’ils seront disponibles. En attendant, parcourez LibertyCity, GitHub ou Toutes les sources.',
    '打开 Nexus Mods 官网': 'Ouvrir le site Nexus Mods',
    'GitHub 暂无 GTA6 Mod 仓库': 'Aucun dépôt de mods GTA6 sur GitHub pour le moment',
    '排序': 'Trier',
    '最热门': 'Populaires',
    '最近更新': 'Récents',
    '按名称': 'Par nom',
    '全部': 'Tout',
    '画质': 'Graphismes',
    '载具': 'Véhicules',
    '玩法': 'Gameplay',
    '手机 / 外观': 'Téléphone / Apparence',
    '工具': 'Outils',
    '修改器': 'Tricheurs',
    '主页已接入 GTA6 全量 Mod 目录（自动抓取更新）；点开卡片选择「在内置浏览器中打开并下载」，下载就在 VI MOD 内置浏览器里完成，不需要跳到外部浏览器。下载完把文件拖进窗口，自动识别安装位置并一键安装。': 'Catalogue complet des mods GTA6, mis à jour automatiquement. Choisissez une fiche puis « Ouvrir et télécharger dans le navigateur intégré » ; le téléchargement reste dans VI MOD. Glissez ensuite le fichier dans la fenêtre pour détecter le dossier et installer.',
    'Mod 预览': 'Aperçu du mod',
    '关闭预览': 'Fermer l’aperçu',
    '导入文件夹': 'Importer un dossier',
    '刷新': 'Actualiser',
    '已启用': 'Activé',
    '已停用': 'Désactivé',
    '手机 App': 'Appli téléphone',
    '插件 / 脚本': 'Plugins / Scripts',
    '需关注': 'À vérifier',
    '筛选已安装 Mod…': 'Filtrer les mods installés…',
    '启动器社区排行': 'Classement communautaire des lanceurs',
    '当今社区公开榜单与各启动器介绍、链接；本机检测只显示“当前使用/匹配”状态，不计入社区排名。': 'Classements publics, fiches et liens des lanceurs. La détection locale indique seulement « actif / correspondant », sans compter dans le classement.',
    '重新检测': 'Revérifier',
    'VODKA、VISE、ViceHook、phone-kit、vicerpf 与游戏目录的实时体检。': 'Contrôle en direct de VODKA, VISE, ViceHook, phone-kit, vicerpf et du dossier du jeu.',
    '每次安装、启停、卸载与备份的操作时间线。': 'Historique horodaté des installations, activations, désinstallations et sauvegardes.',
    'VI MOD 智能助手': 'Assistant intelligent VI MOD',
    '联网读社区排行，结合本机 Mod、前置检测和硬件回答；不擅自改文件': 'Lit le classement en ligne et répond avec les mods, prérequis et le matériel ; aucune modification silencieuse',
    '我 4060 适合用什么？': 'Que choisir avec une 4060 ?',
    '现在缺什么前置？': 'Quels prérequis manquent ?',
    '总结已安装 Mod': 'Résumer les mods installés',
    '检查路径冲突': 'Vérifier les conflits de chemins',
    'PhoneUnlock 怎么用？': 'Comment utiliser PhoneUnlock ?',
    '启动器排行与推荐': 'Classement et choix de lanceurs',
    '问点什么，例如：罪城通安装在哪？/ 这个 Mod 怎么用？': 'Posez une question, ex. : où est installé 罪城通 ? / comment utiliser ce mod ?',
    '发送': 'Envoyer',
    '路径与连接': 'Chemins et connexions',
    '游戏目录': 'Dossier du jeu',
    '启动器 / VODKA 目录（loaderDir）': 'Dossier du lanceur / VODKA (loaderDir)',
    '支持 VODKA 0.8.1 / 0.9.x、VISE 独立环境与通用 plugins/scripts/mods 目录结构；安装器只往这个目录写入。': 'Compatible VODKA 0.8.1 / 0.9.x, VISE autonome et structures plugins/scripts/mods ; VI MOD n’écrit que dans ce dossier.',
    'VODKA 显示版本（选填，未知时留空）': 'Version affichée de VODKA (pour les recommandations et l’historique ; laissez vide si incertain)',
    '例如 0.8.1': 'ex. 0.8.1',
    'GitHub Token（可选，提升 API 限额）': 'Jeton GitHub (facultatif, augmente la limite API)',
    '未设置；填写后保存': 'Non défini ; saisissez un jeton puis enregistrez',
    '启用网页聚合搜索': 'Activer la recherche web',
    '通过 Bing RSS 检索 GTA6 Mod 网页；关闭后只搜 GitHub': 'Recherche les pages de mods GTA6 via Bing RSS ; désactivé, seul GitHub est interrogé',
    '自动识别浏览器下载': 'Détection auto des téléchargements',
    '在内置浏览器下载完成后，监听「下载」文件夹中新出现的 Mod 压缩包并弹出识别确认（只读文件名，不自动执行）': 'Après un téléchargement intégré, surveille les nouvelles archives dans Téléchargements et ouvre l’analyse (lecture seule, aucune exécution automatique)',
    '保存设置': 'Enregistrer',
    '仅重新检测': 'Revérifier seulement',
    '清除 Token': 'Effacer le jeton',
    '主题与外观': 'Thème et apparence',
    '轮盘自定义配色': 'Roues de couleurs personnalisées',
    '拖动色轮选主色 / 辅色，按钮、高亮、图标和背景光晕会跟着变；可保存到本机': 'Faites glisser les roues pour choisir les couleurs principale / secondaire. Boutons, surbrillances, icônes et halos suivent et sont enregistrés localement.',
    '恢复主题默认': 'Couleurs du thème',
    '主色': 'Principale',
    '辅色': 'Secondaire',
    '明度': 'Luminosité',
    '主按钮预览': 'Aperçu du bouton',
    'PNG 胶囊 / 高亮': 'Bouton pilule / surbrillance',
    '按住色轮拖动即可取色；中心偏白、外圈最鲜艳。点击主题会先恢复该主题的配色，再用色轮覆盖。': 'Glissez sur une roue pour choisir une couleur ; le centre est clair, le bord vif. Choisir un thème restaure ses couleurs, puis les roues peuvent les remplacer.',
    '柔和动画': 'Animations douces',
    '页面切换、卡片入场、弹窗与提示的过渡；关闭后立即切换': 'Transitions des vues, cartes, dialogues et notifications ; désactivez pour un changement instantané',
    '界面大小（75% – 150%，也可用 Ctrl + 滚轮）': 'Taille de l’interface (75 %–150 %, ou Ctrl + molette)',
    '关于 VI MOD': 'À propos de VI MOD',
    '本地桌面工具。所有安装/停用/卸载都在 VODKA 目录内做备份与回滚；不会执行 Mod 包里的 exe/bat，也不会把文件丢到根目录。数据保存在应用目录 data\\。': 'Outil de bureau local. Chaque installation/désactivation/désinstallation sauvegarde et restaure dans le dossier VODKA ; n’exécute jamais les exe/bat des mods et ne dépose rien à la racine. Les données restent dans le dossier data\\ de l’application.',
    '作者：': 'Auteur :',
    '反馈邮箱：': 'Retour :',
    '安装识别': 'Analyse d’installation',
    '正在识别…': 'Analyse en cours…',
    '已安装 Mod': 'Mod installé',
    '内置浏览器': 'Navigateur intégré',
    '加载中…': 'Chargement…',
    '后退': 'Retour',
    '在外部浏览器打开': 'Ouvrir dans le navigateur externe',
    '关闭': 'Fermer',
    '正在加载 Mod 页面…': 'Chargement de la page du mod…',
    'VI MOD 内置浏览器': 'Navigateur intégré VI MOD',
    '确认': 'Confirmer',
    '取消': 'Annuler',
    '松开即可自动识别并安装': 'Déposez pour détecter et installer',
    '自动上传 → 读取说明/功能/前置 → 识别安装位置 → 自动安装启用（缺失前置或需确认时会先停下让你决定）': 'Envoi → lecture des infos/fonctions/prérequis → détection du dossier → installation et activation (s’arrête pour confirmation si un prérequis manque)',
    '处理中…': 'Traitement…',
    '语言与翻译': 'Langue et traduction',
    '显示语言': 'Langue d’affichage',
    '默认跟随系统语言；界面文字与 Mod 介绍会自动切换为所选语言。': 'Suit par défaut la langue du système. L’interface et les descriptions des mods passent automatiquement dans la langue choisie.',
    '跟随系统': 'Langue du système',
    '简体中文': 'Chinois simplifié',
    '繁體中文': 'Chinois traditionnel',
    'Mod 介绍会自动翻译为当前语言并缓存到本机；翻译服务暂时不可用时保留原文，不影响安装与下载。': 'Les descriptions des mods sont traduites automatiquement dans la langue actuelle et mises en cache localement. Si le service est indisponible, le texte original reste affiché sans bloquer les installations.',
    '自动翻译已开启': 'Traduction auto activée',
    '本地桌面工具。所有安装/停用/卸载都在 VODKA 目录内做备份与回滚；不会执行 Mod 包里的 exe/bat，也不会把文件丢到根目录。数据保存在应用目录': 'Outil de bureau local. Toute installation, désactivation ou désinstallation est sauvegardée et annulée dans le dossier VODKA ; les exe/bat des paquets de mods ne sont jamais exécutés et aucun fichier n’est déposé à la racine. Les données sont stockées dans le dossier de l’application',
    '· 反馈邮箱：': ' · Contact : ',
    '我的收藏': 'Mes favoris',
    '已点赞': 'Aimé',
    '点赞': 'Aimer',
    '已收藏': 'Enregistré',
    '收藏': 'Favori',
    '社区评论': 'Commentaires de la communauté',
    '所有 VI MOD 用户可见': 'Visible par tous les utilisateurs VI MOD',
    '当前离线，联网后自动同步': 'Hors ligne — synchronisation dès le retour du réseau',
    '社区在线': 'Communauté en ligne',
    '离线缓存': 'Cache hors ligne',
    '昵称（可选）': 'Pseudo (facultatif)',
    '写下你的使用体验、问题或建议…': 'Partagez votre expérience, vos questions ou suggestions…',
    '发表': 'Publier',
    '还没有评论，来写第一条使用体验吧。': 'Aucun commentaire — écrivez le premier.',
    '评论、点赞与收藏会同步给所有 VI MOD 用户；公共频道保留最近约 12 小时消息，请勿发布个人隐私。': 'Les commentaires, mentions J’aime et favoris sont synchronisés pour tous les utilisateurs VI MOD ; le canal public conserve environ les 12 dernières heures de messages. Ne publiez pas de données personnelles.',
    '正在加载社区评论…': 'Chargement des commentaires…',
    '本地桌面工具。所有安装/停用/卸载都在 VODKA 目录内做备份与回滚；不会执行 Mod 包里的 exe/bat，也不会把文件丢到根目录。数据保存在应用目录 ': 'Outil de bureau local. Toute installation, désactivation ou désinstallation est sauvegardée et annulée dans le dossier VODKA ; les exe/bat des paquets de mods ne sont jamais exécutés et aucun fichier n’est déposé à la racine. Les données sont stockées dans le dossier de l’application ',
    '作者：': 'Auteur : ',
    ' · 反馈邮箱：': ' · Contact : ',
    '配置快照与诊断': 'Instantanés et diagnostic',
    '保存当前配置快照': 'Enregistrer la configuration actuelle',
    '生成诊断报告': 'Générer le rapport de diagnostic',
    '快照只记录 Mod 启停状态，可一键还原整套开关组合；诊断只读本机状态，不修改任何文件。': 'Les instantanés enregistrent uniquement les états activé/désactivé des mods et restaurent toute la combinaison en un clic ; le diagnostic est en lecture seule et ne modifie aucun fichier.',
    '还没有快照；点击「保存当前配置快照」记录当前启停状态。': 'Aucun instantané. Cliquez sur « Enregistrer la configuration actuelle » pour enregistrer les états activés/désactivés.',
    '跟随系统': 'Langue du système',
    '正在切换语言…': 'Changement de langue…',
    'Mod 介绍会自动翻译为当前语言并缓存到本机；翻译服务暂时不可用时保留原文，不影响安装与下载。': 'Les descriptions des mods sont traduites automatiquement dans la langue actuelle et mises en cache localement ; si le service est indisponible, le texte original est conservé sans impact sur les installations et téléchargements.',
    '自动翻译已关闭': 'Traduction auto désactivée',
    'GTA6 全量 Mod 目录，预览并在内置浏览器中下载': 'Catalogue complet GTA6 — prévisualisez et téléchargez dans le navigateur intégré',
    '管理已安装的 Mod：启用、停用、查看详情、卸载还原': 'Gérez les mods installés : activer, désactiver, détails, désinstaller et restaurer',
    '汇总社区公开榜单、版本介绍与链接，并显示本机当前匹配状态': 'Classements publics, présentations et liens, avec l’état local correspondant',
    'VODKA、VISE、ViceHook、phone-kit 与游戏目录实时检测': 'Vérification en direct de VODKA, VISE, ViceHook, phone-kit et du dossier du jeu',
    '每次安装、启停、卸载与备份的操作时间线': 'Historique des installations, activations, désinstallations et sauvegardes',
    '联网读社区排行，结合本机 Mod、前置与硬件回答': 'Classement en ligne avec mods locaux, prérequis et matériel',
    '路径、GitHub、主题、动画与界面大小': 'Chemins, GitHub, thèmes, animations et taille de l’interface',
    '正在加载 GTA6 全量 Mod 目录…': 'Chargement du catalogue complet GTA6…',
    '部分来源刷新失败': 'Certaines sources n’ont pas pu être actualisées',
    '部分来源不可用': 'Certaines sources sont indisponibles',
    '目录更新': 'Catalogue mis à jour',
    '共': 'Total',
    '已显示': 'Affichés',
    '加载更多 Mod': 'Afficher plus de mods',
    '正在加载更多…': 'Chargement…',
    '个 GTA6 Mod': 'mods GTA6',
    '已显示全部': 'Tous affichés :',
    '个 GTA6 Mod · 目录更新于': 'mods GTA6 · catalogue mis à jour le',
    '点击卡片查看大图预览与安装位置': 'Cliquez sur une fiche pour l’aperçu et le dossier d’installation',
    '下载': 'Téléchargements',
    '网页来源': 'Source web',
    '来源': 'Source',
    '未命名 Mod': 'Mod sans nom',
    '没有找到匹配的 Mod': 'Aucun mod correspondant',
    '来搜一个 Mod': 'Trouvez un mod',
    '换个关键词、放宽来源或分类再试；也可以直接粘贴 Mod 原帖 / GitHub 链接。': 'Essayez un autre mot-clé, une autre source ou catégorie — ou collez un lien de page / GitHub.',
    '预览加载失败': 'Échec du chargement de l’aperçu',
    '重试': 'Réessayer',
    '在内置浏览器中打开': 'Ouvrir dans le navigateur intégré',
    '选择一张卡片看预览': 'Choisissez une fiche à prévisualiser',
    '这里会显示 Mod 的功能总结、前置检查、建议安装目录，以及 GitHub 成品包 / 网页直链的一键下载入口。': 'Affiche le résumé du mod, les prérequis, le dossier conseillé et le téléchargement direct GitHub ou web.',
    '这个来源没有提供摘要，打开原帖查看详情。': 'Cette source ne fournit pas de résumé — ouvrez la page d’origine pour les détails.',
    '这个 Mod 是什么': 'À quoi sert ce mod ?',
    '原帖没有提供摘要，打开官方页面查看完整介绍。': 'La page d’origine n’a pas de résumé — ouvrez-la pour tous les détails.',
    '下载与安装': 'Téléchargement et installation',
    '前往官方下载页': 'Aller à la page de téléchargement officielle',
    '仍然在内置浏览器里完成下载，不会强制跳出到系统浏览器。': 'Le téléchargement reste dans le navigateur intégré, sans forcer le navigateur système.',
    '点「前往官方下载页」，这里会切换到 LibertyCity 官方原帖，不需要离开 VI MOD。': 'Cliquez sur « Aller à la page officielle » pour passer à la page LibertyCity sans quitter VI MOD.',
    '在官方页面点 Download；站点可能先倒计时 30 秒，属正常流程。': 'Cliquez sur Download sur la page officielle ; un compte à rebours de 30 s est normal.',
    '下载完成后，把文件直接拖进 VI MOD 窗口：自动识别安装位置、检查前置，并一键安装启用。': 'Une fois terminé, glissez le fichier dans VI MOD : il détecte le dossier, vérifie les prérequis et installe.',
    '下载方式：': 'Téléchargement : ',
    '点下方按钮会在 VI MOD 内置浏览器里打开 LibertyCity 原帖，在页面内点击下载按钮即可完成下载，不会跳到外部浏览器。': 'Le bouton ci-dessous ouvre la page LibertyCity dans le navigateur intégré ; cliquez sur Download sur place, sans navigateur externe.',
    '安装位置预判：': 'Dossier prévu : ',
    '功能要点': 'Points clés',
    '用法 / 按键': 'Utilisation / commandes',
    '前置检查': 'Vérification des prérequis',
    '问 AI': 'Demander à l’IA',
    '重新找直链': 'Retrouver un lien direct',
    '内置浏览器打开仓库': 'Ouvrir le dépôt dans le navigateur intégré',
    '在内置浏览器中打开并下载': 'Ouvrir et télécharger dans le navigateur intégré',
    '一键下载并启用': 'Télécharger et activer',
    '正在下载并处理…': 'Téléchargement et préparation…',
    '缺失': 'Manquant',
    '已安装': 'Installé',
    '已扫描': 'Détecté',
    '已拦截': 'Bloqué',
    '可安装': 'Installable',
    '需要确认': 'À confirmer',
    '安装计划': 'Plan d’installation',
    '安装路径': 'Chemin d’installation',
    '安装时间': 'Installé le',
    '打开目录': 'Ouvrir le dossier',
    '详情': 'Détails',
    '目录': 'Dossier',
    '卸载': 'Désinstaller',
    '没有符合条件的 Mod': 'Aucun mod ne correspond',
    '换个筛选条件或清空搜索框。': 'Changez de filtre ou videz la recherche.',
    '还没有识别到已安装的 Mod': 'Aucun mod installé détecté',
    '从「Mod 主页」找 Mod，或者把本地压缩包拖进窗口；VI MOD 会先识别安装位置和前置，再由你确认安装。': 'Trouvez des mods dans l’accueil ou glissez une archive dans la fenêtre ; VI MOD détecte le dossier et les prérequis avant votre confirmation.',
    '去 Mod 主页': 'Aller à l’accueil',
    '导入本地文件': 'Importer un fichier',
    '还没有操作记录': 'Aucune activité',
    '安装、启用、停用或卸载 Mod 后，会在这里留下带时间的记录。': 'Installer, activer, désactiver ou désinstaller un mod ajoute une entrée horodatée ici.',
    '正在读取安装记录…': 'Chargement de l’historique…',
    '曜夜': 'Nuit', '近黑 + 珊瑚橙': 'Noir profond + corail', '深海': 'Abysses', '深蓝 + 青绿': 'Bleu profond + turquoise',
    '暖棕': 'Ambre chaud', '炭棕 + 琥珀': 'Charbon + ambre', '浅昼': 'Clair', '暖白 + 朱橙': 'Blanc chaud + vermillon',
    '曜夜珊瑚': 'Corail nocturne', '赛博紫青': 'Violet cyber', '电光青蓝': 'Cyan électrique', '日落玫金': 'Rose coucher',
    '极光绿蓝': 'Aurore verte', '冰银蓝': 'Argent glacé', '暗金': 'Or sombre',
    '确认卸载并还原？': 'Désinstaller et restaurer ?',
    '仍要继续下载吗？缺少前置时 Mod 可能无法加载。安装前建议先到「前置环境」页确认。': 'Continuer le téléchargement ? Le mod risque de ne pas se charger sans ses prérequis. Vérifiez d’abord la page Prérequis.',
    '仍然下载': 'Télécharger quand même',
    '先不装': 'Plus tard',
    '主题': 'Thème',
    '已恢复当前主题默认配色': 'Couleurs du thème restaurées',
    '配色': 'Palette',
    '已就绪': 'Prêt',
    '就绪': 'Prêt',
    '搜索 Mod、跳转页面、执行操作…': 'Rechercher des mods, ouvrir une page, exécuter une action…',
    '↑↓ 选择': '↑↓ Naviguer',
    'Enter 执行': 'Entrée Exécuter',
    'Ctrl / ⌘ + K 打开': 'Ctrl / ⌘ + K Ouvrir',
    '跳转到页面': 'Aller à la page',
    '操作': 'Actions',
    '搜索结果': 'Résultats',
    '没有匹配的结果': 'Aucun résultat',
    '切换配色主题': 'Changer de thème',
    '保存配置快照': 'Enregistrer un instantané',
    '生成诊断报告': 'Générer un diagnostic',
    "可选：未认证 GitHub 搜索每小时限额较低；填写后能提高搜索和 Release 查询稳定性。": "Optionnel : la recherche GitHub non authentifiée a une limite horaire faible ; un jeton améliore la fiabilité des recherches et des Releases.",
    "评论已发表，所有 VI MOD 用户都能看到": "Commentaire publié — visible par tous les utilisateurs VI MOD",
    "请先写评论内容": "Veuillez d'abord écrire un commentaire",
    "社区频道暂时连不上，已保存在本机，联网后自动同步": "Canal communautaire indisponible ; enregistré localement et synchronisé dès la connexion",
    "社区频道暂时连不上，评论已保存在本机，联网后自动同步": "Canal communautaire indisponible ; commentaire enregistré localement et synchronisé dès la connexion",
    "还没有收藏任何 Mod": "Aucun mod favori pour le moment",
    "去逛全部 Mod": "Parcourir tous les mods",
    "查看全部 Mod": "Voir tous les mods",
    "收藏里没有匹配的 Mod": "Aucun mod correspondant dans les favoris",
    "在 Mod 预览里点「收藏」，收藏的 Mod 会集中显示在这里，方便下次快速找到。": "Cliquez sur Favori dans l'aperçu ; vos favoris sont regroupés ici pour y accéder rapidement.",
    "换个关键词、分类或来源再试；也可以清空搜索后查看全部收藏。": "Essayez un autre mot-clé, une catégorie ou une source ; effacez la recherche pour voir tous les favoris.",
    "个受管 Mod": "mods gérés",
    "个启用": "activés",
    "快照": "Instantané",
    "启用": "Activer",
    "停用": "Désactiver",
    "总计": "Total",
    "当前启停状态已经和该快照一致": "L'état actuel correspond déjà à cet instantané",
    "已保存配置快照": "Instantané de configuration enregistré",
    "Mod 列表尚未加载，请稍后重试": "La liste des mods n'est pas encore chargée, réessayez plus tard",
    "当前没有由 VI MOD 管理的 Mod 可写入快照": "Aucun mod géré par VI MOD à inclure dans l'instantané",
    "正在还原配置快照…": "Restauration de l'instantané…",
    "还原配置快照？": "Restaurer l'instantané de configuration ?",
    "将切换": "Va basculer",
    "个 Mod 的启停状态：": "mods (activation) :",
    "还原快照": "Restaurer l'instantané",
    "配置快照已还原": "Instantané de configuration restauré",
    "已切换": "Basculé",
    "失败": "Échec",
    "诊断报告已复制": "Rapport de diagnostic copié",
    "复制失败，请手动选择文本": "Échec de la copie, sélectionnez le texte manuellement",
    "诊断报告": "Rapport de diagnostic",
    "复制报告": "Copier le rapport",
    "快照已删除": "Instantané supprimé",
    "已开启浏览器下载自动识别": "Détection automatique des téléchargements activée",
    "已关闭浏览器下载自动识别": "Détection automatique des téléchargements désactivée",
    "发现浏览器新下载：": "Nouveau téléchargement détecté :",
    "已重新检测环境": "Environnement vérifié à nouveau",
    "还原": "Restaurer",
    "删除": "Supprimer",
    "GitHub 实时": "GitHub en direct",
    "网页聚合暂未找到结果": "Aucun résultat pour l'agrégateur web",
    "可以输入更具体的关键词（例如 reflection、vehicle、phone-kit），或切换到全部来源 / GitHub 再试。": "Essayez un mot-clé plus précis (reflection, vehicle, phone-kit) ou la source Toutes / GitHub.",
    "实时来源部分失败": "Certaines sources en direct ont échoué",
    "自动监听下载并识别安装": "Surveiller les téléchargements et installer",
    "开启后持续监听「下载」文件夹：支持分卷压缩包（.001 等）；新 Mod 自动识别安装位置与前置，就绪时自动安装；遇到覆盖已有文件、缺前置或加密压缩包会停下并弹窗确认/输入密码": "Surveille le dossier Téléchargements : prend en charge les archives fractionnées (.001, etc.) ; détecte le dossier et les prérequis et installe automatiquement ; s'arrête pour confirmation/mot de passe en cas d'écrasement, prérequis manquant ou archive chiffrée.",
    "发现新下载：": "Nouveau téléchargement détecté :",
    "（分卷压缩包，已自动合并第一卷）": " (archive fractionnée, première partie fusionnée automatiquement)",
    "，正在自动识别…": ", analyse automatique…",
    "已开启下载自动监听：新下载会自动识别、检查前置并进入安装确认": "Surveillance activée : les nouveaux téléchargements sont analysés, vérifiés et envoyés à la confirmation d'installation",
    "已关闭下载自动监听": "Surveillance des téléchargements désactivée",
    "加密压缩包": "Archive chiffrée",
    "请输入解压密码": "Saisissez le mot de passe de l'archive",
    "这个压缩包已加密，请输入解压密码。": "Cette archive est chiffrée. Saisissez le mot de passe.",
    "解压密码": "Mot de passe de l'archive",
    "输入密码（不会保存）": "Saisir le mot de passe (non enregistré)",
    "解压并继续识别": "Extraire et continuer",
    "上一次输入的密码不正确，请重新输入。": "Le mot de passe précédent est incorrect. Réessayez.",
    "密码只在本次识别中使用，不会保存。": "Le mot de passe sert uniquement à cette analyse et n'est pas enregistré.",
    "已取消解压加密压缩包": "Extraction de l'archive chiffrée annulée",
    "确认覆盖": "Confirmer l'écrasement",
    "备份并覆盖安装": "Sauvegarder et écraser",
    "取消，不改动文件": "Annuler sans modifier",
    "已取消安装，没有覆盖任何文件": "Installation annulée — aucun fichier écrasé",
    "正在备份原有文件并安装…": "Sauvegarde des fichiers existants et installation…",
    "自动安装失败：": "Échec de l'installation automatique : ",
    "一键补齐": "Correction en un clic",
    "一键修正到 ≥4.5:1": "Corriger à ≥4.5:1",
    "这个前置没有可用的一键处理方式，请打开原帖手动安装": "Aucune correction automatique pour ce prérequis ; ouvrez la page d'origine pour l'installer manuellement",
    "请在设置中填写游戏目录": "Veuillez définir le dossier du jeu dans les paramètres",
    "一键安装失败：": "Échec de l'installation en un clic : ",
    "已打开前置下载页；下载完成后会自动识别并提示安装": "Page de téléchargement du prérequis ouverte ; le téléchargement sera détecté et l'installation proposée",
    "请按提示处理": "Suivez l'indication",
    "依赖关系图": "Graphe des dépendances",
    "暂未发现 Mod ↔ 前置依赖": "Aucune dépendance mod ↔ prérequis détectée",
    "文件级冲突双方": "Parties du conflit de fichiers",
    "按目标文件逐项比对": "Comparé fichier cible par fichier cible",
    "文件大小": "Taille du fichier",
    "多个启用项写入同一文件（高优先级冲突）": "Plusieurs mods actifs écrivent le même fichier (conflit prioritaire)",
    "同一文件被多个 Mod 写入（当前仅一个启用）": "Même fichier écrit par plusieurs mods (un seul actif)",
    "两者均启用": "Les deux sont actifs",
    "WCAG 对比度自检": "Contraste WCAG",
    "按钮文字对比度达标": "Contraste du texte des boutons conforme",
    "保存为预设": "Enregistrer comme préréglage",
    "导出主题": "Exporter le thème",
    "导入主题": "Importer un thème",
    "已保存为自定义预设": "Enregistré comme préréglage personnalisé",
    "这组配色已在自定义预设里": "Cette palette est déjà dans les préréglages personnalisés",
    "自定义预设最多 8 个，右键可删除旧预设": "Jusqu'à 8 préréglages personnalisés ; clic droit pour supprimer",
    "已删除自定义预设：": "Préréglage personnalisé supprimé : ",
    "主题 JSON 已导出，可分享给别人导入": "Thème JSON exporté — partagez-le pour l'importer ailleurs",
    "主题文件不是合法 JSON": "Le fichier de thème n'est pas un JSON valide",
    "主题文件缺少合法的 c1 / c2 颜色": "Le fichier de thème n'a pas de couleurs c1 / c2 valides",
    "导入预设": "Préréglage importé",
    "已应用导入的主题配色": "Couleurs du thème importé appliquées",
    "当前按钮文字对比度已达标": "Le contraste du texte des boutons est déjà suffisant",
    "这组色相/饱和度无法达标，请降低饱和度后重试": "Cette teinte/saturation ne peut pas atteindre la cible ; réduisez la saturation et réessayez",
    "反馈日志 ZIP": "ZIP des journaux de retour",
    "打包反馈日志 ZIP": "Créer le ZIP de retour",
    "自动收集诊断报告、脱敏后的设置、Mod 摘要与最近日志；不包含 GitHub Token。作者 XI MOD contributors · GitHub Issues": "Collecte le diagnostic, les paramètres expurgés, le résumé des mods et les journaux récents ; sans jeton GitHub. Auteur XI MOD contributors · GitHub Issues",
    "反馈日志包已生成并开始下载": "Paquet de journaux créé et téléchargement lancé",
    "反馈日志包已生成并开始下载：": "Paquet de journaux créé et téléchargement lancé : ",
    "打包反馈日志失败：": "Échec de la création du paquet de journaux : ",
    "正在打包反馈日志 ZIP…": "Création du ZIP de journaux…",
    "当前没有可写入快照的 Mod（受管或扫描发现）": "Aucun mod disponible pour un instantané (géré ou détecté)",
    "当前所有已识别 Mod 的启停状态。": "l'état d'activation de tous les mods détectés.",
    "关于 VI MOD": "À propos de VI MOD",
    "辅色标签": "Étiquette secondaire",
    "按住色轮拖动即可取色；中心偏白、外圈最鲜艳。点击色块套用内置或自定义预设；右键自定义预设可删除；主题配色可导出 JSON 分享给其他 VI MOD 用户导入。": "Faites glisser sur une roue pour choisir une couleur : le centre est pâle, le bord extérieur est le plus vif. Cliquez sur les pastilles pour appliquer un préréglage intégré ou personnalisé ; clic droit pour supprimer un préréglage personnalisé ; exportez le thème en JSON pour le partager avec d'autres utilisateurs VI MOD.",
    '打开语言设置': 'Ouvrir les paramètres de langue',
  };

  /* ---------------- Dictionary: 日本語 ---------------- */
  const JA = {
    'VI MOD · GTA6 模组管理器': 'VI MOD · GTA6 Modマネージャー',
    'GTA6 模组管理器': 'GTA6 Modマネージャー',
    'Mod 主页': 'Modホーム',
    '我的 Mod': 'マイMod',
    '启动器': 'ランチャー',
    '前置环境': '前提環境',
    '安装记录': 'インストール履歴',
    'AI 助手': 'AIアシスタント',
    '设置': '設定',
    '界面大小': 'UIサイズ',
    'Ctrl + 滚轮 / Ctrl+0 恢复': 'Ctrl + ホイール / Ctrl+0 でリセット',
    '作者': '作者',
    '反馈': 'フィードバック',
    '正在检测环境…': '環境を確認中…',
    '搜索、预览并一键安装 GTA6 Mod': 'GTA6 Modを検索・プレビュー・インストール',
    '切换主题': 'テーマを切替',
    '导入本地 Mod': 'ローカルModをインポート',
    '找 Mod': 'Modを探す',
    '搜索 Mod，或直接粘贴原帖 / GitHub 链接…': 'Modを検索、または元ページ / GitHub リンクを貼り付け…',
    '清空': 'クリア',
    '搜索': '検索',
    '全部来源': 'すべてのソース',
    'LibertyCity': 'LibertyCity',
    'N网': 'Nexus Mods',
    '网页聚合': 'Web',
    '来源：': 'ソース：',
    ' · GTA6 分区暂时没有 Mod': ' · GTA6 の Mod はまだありません',
    'N网（Nexus Mods）暂时没有 GTA6 Mod': 'N網（Nexus Mods）に GTA6 の Mod はまだありません',
    'Nexus Mods 目前还没有上架 GTA6 的 Mod；等 N 网有可用条目后会自动显示在这里。你可以先切到 LibertyCity、GitHub 或在全部来源中浏览。': 'Nexus Mods にはまだ GTA6 の Mod が登録されていません。登録され次第ここに自動表示されます。それまでは LibertyCity、GitHub、すべてのソースをお試しください。',
    '打开 Nexus Mods 官网': 'Nexus Mods 公式サイトを開く',
    'GitHub 暂无 GTA6 Mod 仓库': 'GitHub に GTA6 の Mod リポジトリはまだありません',
    '排序': '並び替え',
    '最热门': '人気順',
    '最近更新': '新着順',
    '按名称': '名前順',
    '全部': 'すべて',
    '画质': '画質',
    '载具': '車両',
    '玩法': 'ゲームプレイ',
    '手机 / 外观': 'スマホ / 外見',
    '工具': 'ツール',
    '修改器': 'チート系',
    '主页已接入 GTA6 全量 Mod 目录（自动抓取更新）；点开卡片选择「在内置浏览器中打开并下载」，下载就在 VI MOD 内置浏览器里完成，不需要跳到外部浏览器。下载完把文件拖进窗口，自动识别安装位置并一键安装。': 'GTA6 Mod の全カタログを自動更新で表示。カードを選び「内蔵ブラウザで開いてダウンロード」を押すと、VI MOD 内でダウンロードが完了します。ダウンロードしたファイルをウィンドウへドラッグすると、インストール先を自動判定してインストールします。',
    'Mod 预览': 'Modプレビュー',
    '关闭预览': 'プレビューを閉じる',
    '导入文件夹': 'フォルダーをインポート',
    '刷新': '更新',
    '已启用': '有効',
    '已停用': '無効',
    '手机 App': 'スマホアプリ',
    '插件 / 脚本': 'プラグイン / スクリプト',
    '需关注': '要確認',
    '筛选已安装 Mod…': 'インストール済みModを絞り込み…',
    '启动器社区排行': 'コミュニティ起動ツールランキング',
    '当今社区公开榜单与各启动器介绍、链接；本机检测只显示“当前使用/匹配”状态，不计入社区排名。': '公開コミュニティのランキング、各ランチャーの紹介とリンク。ローカル検出は「使用中／一致」の表示のみで、ランキングには含まれません。',
    '重新检测': '再検出',
    'VODKA、VISE、ViceHook、phone-kit、vicerpf 与游戏目录的实时体检。': 'VODKA・VISE・ViceHook・phone-kit・vicerpf とゲームフォルダーのリアルタイム確認。',
    '每次安装、启停、卸载与备份的操作时间线。': 'インストール・有効化・削除・バックアップの履歴。',
    'VI MOD 智能助手': 'VI MOD スマートアシスタント',
    '联网读社区排行，结合本机 Mod、前置检测和硬件回答；不擅自改文件': 'オンラインのランキングとローカルMod・前提・ハードウェア情報を組み合わせて回答。無断でファイル変更なし',
    '我 4060 适合用什么？': '4060 なら何がおすすめ？',
    '现在缺什么前置？': '不足している前提は？',
    '总结已安装 Mod': 'インストール済みModを要約',
    '检查路径冲突': 'パス競合を確認',
    'PhoneUnlock 怎么用？': 'PhoneUnlock の使い方',
    '启动器排行与推荐': 'ランチャーランキングとおすすめ',
    '问点什么，例如：罪城通安装在哪？/ 这个 Mod 怎么用？': '質問を入力（例：罪城通はどこにインストール？ / このModの使い方）',
    '发送': '送信',
    '路径与连接': 'パスと接続',
    '游戏目录': 'ゲームフォルダー',
    '启动器 / VODKA 目录（loaderDir）': 'ランチャー / VODKA フォルダー（loaderDir）',
    '支持 VODKA 0.8.1 / 0.9.x、VISE 独立环境与通用 plugins/scripts/mods 目录结构；安装器只往这个目录写入。': 'VODKA 0.8.1 / 0.9.x、VISE 単体構成、一般的な plugins/scripts/mods 構成に対応。VI MOD はこのフォルダー内にのみ書き込みます。',
    'VODKA 显示版本（选填，未知时留空）': '表示用 VODKA バージョン（おすすめ・記録用。不明なら空欄）',
    '例如 0.8.1': '例：0.8.1',
    'GitHub Token（可选，提升 API 限额）': 'GitHub Token（任意、API 上限を緩和）',
    '未设置；填写后保存': '未設定。入力して保存',
    '启用网页聚合搜索': 'Web検索を有効化',
    '通过 Bing RSS 检索 GTA6 Mod 网页；关闭后只搜 GitHub': 'Bing RSS で GTA6 Mod ページを検索。オフ時は GitHub のみ',
    '自动识别浏览器下载': 'ブラウザーのダウンロードを自動検出',
    '在内置浏览器下载完成后，监听「下载」文件夹中新出现的 Mod 压缩包并弹出识别确认（只读文件名，不自动执行）': '内蔵ブラウザでのダウンロード後、「ダウンロード」内の新しい Mod アーカイブを監視して確認ダイアログを表示（ファイル名のみ参照、自動実行なし）',
    '保存设置': '設定を保存',
    '仅重新检测': '再検出のみ',
    '清除 Token': 'Tokenを削除',
    '主题与外观': 'テーマと外観',
    '轮盘自定义配色': 'カラーホイールで配色変更',
    '拖动色轮选主色 / 辅色，按钮、高亮、图标和背景光晕会跟着变；可保存到本机': 'ホイールをドラッグしてメイン／サブカラーを選択。ボタン・ハイライト・アイコン・背景の光も連動し、端末に保存されます。',
    '恢复主题默认': 'テーマ色に戻す',
    '主色': 'メイン',
    '辅色': 'サブ',
    '明度': '明度',
    '主按钮预览': 'メインボタンPreview',
    'PNG 胶囊 / 高亮': 'ピルボタン / ハイライト',
    '按住色轮拖动即可取色；中心偏白、外圈最鲜艳。点击主题会先恢复该主题的配色，再用色轮覆盖。': 'ホイールをドラッグして色を選択。中心は白っぽく外側は鮮やか。テーマ選択でその配色に戻り、その後ホイールで上書きできます。',
    '柔和动画': '柔らかいアニメーション',
    '页面切换、卡片入场、弹窗与提示的过渡；关闭后立即切换': '画面切替・カード表示・ダイアログ・通知のトランジション。オフで即時切替',
    '界面大小（75% – 150%，也可用 Ctrl + 滚轮）': 'UIサイズ（75%～150%、Ctrl + ホイールも可）',
    '关于 VI MOD': 'VI MOD について',
    '本地桌面工具。所有安装/停用/卸载都在 VODKA 目录内做备份与回滚；不会执行 Mod 包里的 exe/bat，也不会把文件丢到根目录。数据保存在应用目录 data\\。': 'ローカルデスクトップツール。インストール／無効化／削除はすべて VODKA フォルダー内でバックアップと復元を行います。Mod 内の exe/bat は実行せず、ルートへファイルを置きません。データはアプリの data\\ に保存されます。',
    '作者：': '作者：',
    '反馈邮箱：': 'フィードバック：',
    '安装识别': 'インストール解析',
    '正在识别…': '解析中…',
    '已安装 Mod': 'インストール済みMod',
    '内置浏览器': '内蔵ブラウザ',
    '加载中…': '読み込み中…',
    '后退': '戻る',
    '在外部浏览器打开': '外部ブラウザで開く',
    '关闭': '閉じる',
    '正在加载 Mod 页面…': 'Modページを読み込み中…',
    'VI MOD 内置浏览器': 'VI MOD 内蔵ブラウザ',
    '确认': '確認',
    '取消': 'キャンセル',
    '松开即可自动识别并安装': 'ドロップで自動判定・インストール',
    '自动上传 → 读取说明/功能/前置 → 识别安装位置 → 自动安装启用（缺失前置或需确认时会先停下让你决定）': 'アップロード → 説明・機能・前提を読み取り → インストール先を判定 → 自動インストール（前提不足や要確認時は停止します）',
    '处理中…': '処理中…',
    '语言与翻译': '言語と翻訳',
    '显示语言': '表示言語',
    '默认跟随系统语言；界面文字与 Mod 介绍会自动切换为所选语言。': '既定ではシステム言語に従います。UI と Mod の説明は選択した言語へ自動で切り替わります。',
    '跟随系统': 'システムに従う',
    '简体中文': '簡体字中国語',
    '繁體中文': '繁体字中国語',
    'Mod 介绍会自动翻译为当前语言并缓存到本机；翻译服务暂时不可用时保留原文，不影响安装与下载。': 'Mod の説明は現在の言語へ自動翻訳され端末にキャッシュされます。翻訳サービスが使えない場合は原文のまま表示し、インストールには影響しません。',
    '自动翻译已开启': '自動翻訳 ON',
    '本地桌面工具。所有安装/停用/卸载都在 VODKA 目录内做备份与回滚；不会执行 Mod 包里的 exe/bat，也不会把文件丢到根目录。数据保存在应用目录': 'ローカルデスクトップツール。インストール・無効化・アンインストールはすべて VODKA フォルダー内でバックアップとロールバックを行います。Mod パッケージ内の exe/bat は実行せず、ゲームのルートにファイルを置くこともありません。データはアプリフォルダー',
    '· 反馈邮箱：': ' · フィードバック：',
    '我的收藏': 'お気に入り',
    '已点赞': 'いいね済み',
    '点赞': 'いいね',
    '已收藏': '保存済み',
    '收藏': 'お気に入り',
    '社区评论': 'コミュニティコメント',
    '所有 VI MOD 用户可见': 'すべての VI MOD ユーザーに公開',
    '当前离线，联网后自动同步': 'オフライン — オンライン時に自動同期',
    '社区在线': 'コミュニティ接続中',
    '离线缓存': 'オフラインキャッシュ',
    '昵称（可选）': 'ニックネーム（任意）',
    '写下你的使用体验、问题或建议…': '使用感・質問・提案を書いてください…',
    '发表': '投稿',
    '还没有评论，来写第一条使用体验吧。': 'コメントはまだありません。最初のコメントを書きましょう。',
    '评论、点赞与收藏会同步给所有 VI MOD 用户；公共频道保留最近约 12 小时消息，请勿发布个人隐私。': 'コメント・いいね・お気に入りはすべての VI MOD ユーザーに同期されます。公共チャンネルのメッセージは約 12 時間保持されます。個人情報は投稿しないでください。',
    '正在加载社区评论…': 'コミュニティコメントを読み込み中…',
    '本地桌面工具。所有安装/停用/卸载都在 VODKA 目录内做备份与回滚；不会执行 Mod 包里的 exe/bat，也不会把文件丢到根目录。数据保存在应用目录 ': 'ローカルデスクトップツール。インストール・無効化・アンインストールはすべて VODKA フォルダー内でバックアップとロールバックを行います。Mod パッケージ内の exe/bat は実行せず、ゲームのルートにファイルを置くこともありません。データはアプリフォルダー ',
    '作者：': '作者：',
    ' · 反馈邮箱：': ' · フィードバック：',
    '配置快照与诊断': '設定スナップショットと診断',
    '保存当前配置快照': '現在の設定スナップショットを保存',
    '生成诊断报告': '診断レポートを作成',
    '快照只记录 Mod 启停状态，可一键还原整套开关组合；诊断只读本机状态，不修改任何文件。': 'スナップショットは Mod の有効/無効状態のみを記録し、ワンクリックで一括復元できます。診断は読み取り専用で、ファイルを変更しません。',
    '还没有快照；点击「保存当前配置快照」记录当前启停状态。': 'スナップショットはまだありません。「現在の設定スナップショットを保存」をクリックして有効/無効状態を記録してください。',
    '跟随系统': 'システムに従う',
    '正在切换语言…': '言語を切り替えています…',
    'Mod 介绍会自动翻译为当前语言并缓存到本机；翻译服务暂时不可用时保留原文，不影响安装与下载。': 'Mod の紹介は現在の言語へ自動翻訳され、ローカルにキャッシュされます。翻訳サービスが一時的に利用できない場合は原文を表示し、インストールやダウンロードには影響しません。',
    '自动翻译已关闭': '自動翻訳 OFF',
    'GTA6 全量 Mod 目录，预览并在内置浏览器中下载': 'GTA6 Mod 全カタログ。内蔵ブラウザでプレビュー・ダウンロード',
    '管理已安装的 Mod：启用、停用、查看详情、卸载还原': 'インストール済み Mod の有効化・無効化・詳細・削除と復元',
    '汇总社区公开榜单、版本介绍与链接，并显示本机当前匹配状态': '公開ランキング・バージョン紹介・リンクと、ローカルの一致状態を表示',
    'VODKA、VISE、ViceHook、phone-kit 与游戏目录实时检测': 'VODKA・VISE・ViceHook・phone-kit・ゲームフォルダーをリアルタイム検出',
    '每次安装、启停、卸载与备份的操作时间线': 'インストール・有効化・削除・バックアップの履歴',
    '联网读社区排行，结合本机 Mod、前置与硬件回答': 'オンラインランキングとローカルMod・前提・ハードウェアを踏まえて回答',
    '路径、GitHub、主题、动画与界面大小': 'パス・GitHub・テーマ・アニメーション・UIサイズ',
    '正在加载 GTA6 全量 Mod 目录…': 'GTA6 Mod 全カタログを読み込み中…',
    '部分来源刷新失败': '一部ソースの更新に失敗',
    '部分来源不可用': '一部ソースが利用不可',
    '目录更新': 'カタログ更新',
    '共': '全',
    '已显示': '表示中',
    '加载更多 Mod': 'もっと見る',
    '正在加载更多…': 'さらに読み込み中…',
    '个 GTA6 Mod': '件の GTA6 Mod',
    '已显示全部': '全件表示：',
    '个 GTA6 Mod · 目录更新于': '件の GTA6 Mod · カタログ更新',
    '点击卡片查看大图预览与安装位置': 'カードをクリックしてプレビューとインストール先を確認',
    '下载': 'DL',
    '网页来源': 'Webソース',
    '来源': 'ソース',
    '未命名 Mod': '名称未設定のMod',
    '没有找到匹配的 Mod': '一致するModが見つかりません',
    '来搜一个 Mod': 'Modを探しましょう',
    '换个关键词、放宽来源或分类再试；也可以直接粘贴 Mod 原帖 / GitHub 链接。': '別のキーワードやソース・カテゴリをお試しください。元ページや GitHub リンクの貼り付けも可能です。',
    '预览加载失败': 'プレビューの読み込みに失敗',
    '重试': '再試行',
    '在内置浏览器中打开': '内蔵ブラウザで開く',
    '选择一张卡片看预览': 'カードを選んでプレビュー',
    '这里会显示 Mod 的功能总结、前置检查、建议安装目录，以及 GitHub 成品包 / 网页直链的一键下载入口。': 'Mod の機能概要、前提確認、推奨インストール先、GitHub リリース／直リンクのワンクリック入手を表示します。',
    '这个来源没有提供摘要，打开原帖查看详情。': 'このソースには概要がありません。元ページで詳細を確認してください。',
    '这个 Mod 是什么': 'この Mod について',
    '原帖没有提供摘要，打开官方页面查看完整介绍。': '元ページに概要がありません。公式ページで全文を確認してください。',
    '下载与安装': 'ダウンロードとインストール',
    '前往官方下载页': '公式ダウンロードページへ',
    '仍然在内置浏览器里完成下载，不会强制跳出到系统浏览器。': 'ダウンロードは内蔵ブラウザ内で完了し、システムブラウザへ強制移動しません。',
    '点「前往官方下载页」，这里会切换到 LibertyCity 官方原帖，不需要离开 VI MOD。': '「公式ダウンロードページへ」を押すと VI MOD 内で LibertyCity の元ページへ切り替わります。',
    '在官方页面点 Download；站点可能先倒计时 30 秒，属正常流程。': '公式ページで Download を押します。30 秒のカウントダウンは正常です。',
    '下载完成后，把文件直接拖进 VI MOD 窗口：自动识别安装位置、检查前置，并一键安装启用。': '完了後、ファイルを VI MOD ウィンドウへドラッグ。インストール先と前提を確認してインストールします。',
    '下载方式：': 'ダウンロード方法：',
    '点下方按钮会在 VI MOD 内置浏览器里打开 LibertyCity 原帖，在页面内点击下载按钮即可完成下载，不会跳到外部浏览器。': '下のボタンで内蔵ブラウザに LibertyCity ページを開きます。ページ内の Download で完了し、外部ブラウザへ移動しません。',
    '安装位置预判：': 'インストール先予測：',
    '功能要点': '主な機能',
    '用法 / 按键': '使い方 / 操作',
    '前置检查': '前提チェック',
    '问 AI': 'AIに聞く',
    '重新找直链': '直リンクを再検索',
    '内置浏览器打开仓库': '内蔵ブラウザでリポジトリを開く',
    '在内置浏览器中打开并下载': '内蔵ブラウザで開いてダウンロード',
    '一键下载并启用': 'ダウンロードして有効化',
    '正在下载并处理…': 'ダウンロードと準備中…',
    '缺失': '不足',
    '已安装': 'インストール済み',
    '已扫描': '検出済み',
    '已拦截': 'ブロック',
    '可安装': 'インストール可能',
    '需要确认': '要確認',
    '安装计划': 'インストール計画',
    '安装路径': 'インストール先',
    '安装时间': 'インストール日時',
    '打开目录': 'フォルダーを開く',
    '详情': '詳細',
    '目录': 'フォルダー',
    '卸载': '削除',
    '没有符合条件的 Mod': '条件に合うModがありません',
    '换个筛选条件或清空搜索框。': 'フィルターを変えるか検索を空にしてください。',
    '还没有识别到已安装的 Mod': 'インストール済みModはまだありません',
    '从「Mod 主页」找 Mod，或者把本地压缩包拖进窗口；VI MOD 会先识别安装位置和前置，再由你确认安装。': 'Modホームから探すか、圧縮ファイルをウィンドウへドラッグ。VI MOD がインストール先と前提を確認してから実行します。',
    '去 Mod 主页': 'Modホームへ',
    '导入本地文件': 'ローカルファイルをインポート',
    '还没有操作记录': '操作履歴はありません',
    '安装、启用、停用或卸载 Mod 后，会在这里留下带时间的记录。': 'Mod のインストール・有効化・無効化・削除を行うと、日時付きでここに記録されます。',
    '正在读取安装记录…': '履歴を読み込み中…',
    '曜夜': 'ナイト', '近黑 + 珊瑚橙': '漆黒 + コーラル', '深海': 'ディープシー', '深蓝 + 青緑': '濃紺 + ティール', '深蓝 + 青绿': '濃紺 + ティール',
    '暖棕': 'ウォームアンバー', '炭棕 + 琥珀': 'チャコール + アンバー', '浅昼': 'デイライト', '暖白 + 朱橙': 'ウォームホワイト + 朱橙',
    '曜夜珊瑚': 'ナイトコーラル', '赛博紫青': 'サイバーパープル', '电光青蓝': 'エレクトリックシアン', '日落玫金': 'サンセットローズ',
    '极光绿蓝': 'オーロラグリーン', '冰银蓝': 'アイスシルバー', '暗金': 'ダークゴールド',
    '确认卸载并还原？': '削除して復元しますか？',
    '仍要继续下载吗？缺少前置时 Mod 可能无法加载。安装前建议先到「前置环境」页确认。': 'このままダウンロードしますか？前提が不足すると Mod が読み込めない場合があります。先に「前提環境」を確認してください。',
    '仍然下载': 'このままダウンロード',
    '先不装': 'やめておく',
    '主题': 'テーマ',
    '已恢复当前主题默认配色': 'テーマの既定色に戻しました',
    '配色': '配色',
    '已就绪': '準備完了',
    '就绪': '準備完了',
    '搜索 Mod、跳转页面、执行操作…': 'Mod検索、ページ移動、操作を実行…',
    '↑↓ 选择': '↑↓ 選択',
    'Enter 执行': 'Enter 実行',
    'Ctrl / ⌘ + K 打开': 'Ctrl / ⌘ + K で開く',
    '跳转到页面': 'ページへ移動',
    '操作': '操作',
    '搜索结果': '検索結果',
    '没有匹配的结果': '一致する結果なし',
    '切换配色主题': 'テーマを切替',
    '保存配置快照': '設定スナップショットを保存',
    '生成诊断报告': '診断レポートを作成',
    "可选：未认证 GitHub 搜索每小时限额较低；填写后能提高搜索和 Release 查询稳定性。": "任意：未認証の GitHub 検索は 1 時間あたりの上限が低く、トークンを入力すると検索と Release 取得が安定します。",
    "评论已发表，所有 VI MOD 用户都能看到": "コメントを投稿しました — すべての VI MOD ユーザーに表示されます",
    "请先写评论内容": "先にコメントを入力してください",
    "社区频道暂时连不上，已保存在本机，联网后自动同步": "コミュニティチャンネルに接続できません。ローカルに保存し、オンライン時に自動同期します",
    "社区频道暂时连不上，评论已保存在本机，联网后自动同步": "コミュニティチャンネルに接続できません。コメントをローカルに保存し、オンライン時に自動同期します",
    "还没有收藏任何 Mod": "お気に入りの Mod はまだありません",
    "去逛全部 Mod": "すべての Mod を見る",
    "查看全部 Mod": "すべての Mod を表示",
    "收藏里没有匹配的 Mod": "お気に入りに一致する Mod はありません",
    "在 Mod 预览里点「收藏」，收藏的 Mod 会集中显示在这里，方便下次快速找到。": "Mod プレビューの「お気に入り」を押すと、ここにまとめて表示されます。",
    "换个关键词、分类或来源再试；也可以清空搜索后查看全部收藏。": "別のキーワード・カテゴリ・ソースを試すか、検索をクリアしてお気に入りをすべて表示してください。",
    "个受管 Mod": "管理中の Mod",
    "个启用": "有効",
    "快照": "スナップショット",
    "启用": "有効化",
    "停用": "無効化",
    "总计": "合計",
    "当前启停状态已经和该快照一致": "現在の有効/無効状態はこのスナップショットと一致しています",
    "已保存配置快照": "設定スナップショットを保存しました",
    "Mod 列表尚未加载，请稍后重试": "Mod 一覧がまだ読み込まれていません。少し待って再試行してください",
    "当前没有由 VI MOD 管理的 Mod 可写入快照": "スナップショットに保存できる VI MOD 管理 Mod がありません",
    "正在还原配置快照…": "設定スナップショットを復元中…",
    "还原配置快照？": "設定スナップショットを復元しますか？",
    "将切换": "切替対象",
    "个 Mod 的启停状态：": "件の Mod の有効状態：",
    "还原快照": "スナップショットを復元",
    "配置快照已还原": "設定スナップショットを復元しました",
    "已切换": "切替済み",
    "失败": "失敗",
    "诊断报告已复制": "診断レポートをコピーしました",
    "复制失败，请手动选择文本": "コピーに失敗しました。テキストを手動で選択してください",
    "诊断报告": "診断レポート",
    "复制报告": "レポートをコピー",
    "快照已删除": "スナップショットを削除しました",
    "已开启浏览器下载自动识别": "ブラウザのダウンロード自動検出を有効にしました",
    "已关闭浏览器下载自动识别": "ブラウザのダウンロード自動検出を無効にしました",
    "发现浏览器新下载：": "新しいダウンロードを検出：",
    "已重新检测环境": "環境を再確認しました",
    "还原": "復元",
    "删除": "削除",
    "GitHub 实时": "GitHub ライブ",
    "网页聚合暂未找到结果": "Web 集約の結果はまだありません",
    "可以输入更具体的关键词（例如 reflection、vehicle、phone-kit），或切换到全部来源 / GitHub 再试。": "より具体的なキーワード（reflection、vehicle、phone-kit など）を入力するか、すべてのソース / GitHub に切り替えてください。",
    "实时来源部分失败": "ライブソースの一部が失敗",
    "自动监听下载并识别安装": "ダウンロードを監視して自動インストール",
    "开启后持续监听「下载」文件夹：支持分卷压缩包（.001 等）；新 Mod 自动识别安装位置与前置，就绪时自动安装；遇到覆盖已有文件、缺前置或加密压缩包会停下并弹窗确认/输入密码": "「ダウンロード」フォルダを常時監視：分割アーカイブ（.001 など）に対応。新しい Mod はインストール先と前提を自動判定し、準備完了なら自動インストール。上書き・前提不足・暗号化アーカイブ時は確認/パスワード入力で停止します。",
    "发现新下载：": "新しいダウンロードを検出：",
    "（分卷压缩包，已自动合并第一卷）": "（分割アーカイブ、最初のパートを自動結合）",
    "，正在自动识别…": "、自動解析中…",
    "已开启下载自动监听：新下载会自动识别、检查前置并进入安装确认": "ダウンロード監視を有効化：新しいダウンロードを自動解析し、前提確認後にインストール確認へ進みます",
    "已关闭下载自动监听": "ダウンロード監視を無効化しました",
    "加密压缩包": "暗号化アーカイブ",
    "请输入解压密码": "解凍パスワードを入力",
    "这个压缩包已加密，请输入解压密码。": "このアーカイブは暗号化されています。パスワードを入力してください。",
    "解压密码": "解凍パスワード",
    "输入密码（不会保存）": "パスワードを入力（保存されません）",
    "解压并继续识别": "解凍して続行",
    "上一次输入的密码不正确，请重新输入。": "前回のパスワードが正しくありません。もう一度入力してください。",
    "密码只在本次识别中使用，不会保存。": "パスワードは今回の解析のみに使用され、保存されません。",
    "已取消解压加密压缩包": "暗号化アーカイブの解凍をキャンセルしました",
    "确认覆盖": "上書きを確認",
    "备份并覆盖安装": "バックアップして上書き",
    "取消，不改动文件": "キャンセル（変更なし）",
    "已取消安装，没有覆盖任何文件": "インストールをキャンセルしました。ファイルは上書きされていません",
    "正在备份原有文件并安装…": "既存ファイルをバックアップしてインストール中…",
    "自动安装失败：": "自動インストールに失敗：",
    "一键补齐": "ワンクリック補完",
    "一键修正到 ≥4.5:1": "≥4.5:1 に自動修正",
    "这个前置没有可用的一键处理方式，请打开原帖手动安装": "この前提にはワンクリック処理がありません。元ページを開いて手動インストールしてください",
    "请在设置中填写游戏目录": "設定でゲームフォルダを指定してください",
    "一键安装失败：": "ワンクリックインストールに失敗：",
    "已打开前置下载页；下载完成后会自动识别并提示安装": "前提のダウンロードページを開きました。ダウンロード完了後に自動検出してインストールを案内します",
    "请按提示处理": "案内に従って処理してください",
    "依赖关系图": "依存関係グラフ",
    "暂未发现 Mod ↔ 前置依赖": "Mod ↔ 前提の依存関係は未検出",
    "文件级冲突双方": "ファイル単位の競合双方",
    "按目标文件逐项比对": "対象ファイルごとに比較",
    "文件大小": "ファイルサイズ",
    "多个启用项写入同一文件（高优先级冲突）": "複数の有効 Mod が同じファイルに書き込み（高優先度の競合）",
    "同一文件被多个 Mod 写入（当前仅一个启用）": "同じファイルに複数 Mod が書き込み（現在 1 つのみ有効）",
    "两者均启用": "両方有効",
    "WCAG 对比度自检": "WCAG コントラスト診断",
    "按钮文字对比度达标": "ボタン文字のコントラスト基準達成",
    "保存为预设": "プリセットとして保存",
    "导出主题": "テーマをエクスポート",
    "导入主题": "テーマをインポート",
    "已保存为自定义预设": "カスタムプリセットとして保存しました",
    "这组配色已在自定义预设里": "この配色はすでにカスタムプリセットにあります",
    "自定义预设最多 8 个，右键可删除旧预设": "カスタムプリセットは最大 8 件。右クリックで削除できます",
    "已删除自定义预设：": "カスタムプリセットを削除：",
    "主题 JSON 已导出，可分享给别人导入": "テーマ JSON をエクスポートしました。共有してインポートできます",
    "主题文件不是合法 JSON": "テーマファイルが有効な JSON ではありません",
    "主题文件缺少合法的 c1 / c2 颜色": "テーマファイルに有効な c1 / c2 カラーがありません",
    "导入预设": "インポートしたプリセット",
    "已应用导入的主题配色": "インポートしたテーマ配色を適用しました",
    "当前按钮文字对比度已达标": "ボタン文字のコントラストはすでに基準を満たしています",
    "这组色相/饱和度无法达标，请降低饱和度后重试": "この色相/彩度では基準に届きません。彩度を下げて再試行してください",
    "反馈日志 ZIP": "フィードバックログ ZIP",
    "打包反馈日志 ZIP": "フィードバックログ ZIP を作成",
    "自动收集诊断报告、脱敏后的设置、Mod 摘要与最近日志；不包含 GitHub Token。作者 XI MOD contributors · GitHub Issues": "診断レポート、秘匿化した設定、Mod 概要、最近のログを収集します。GitHub Token は含みません。作者 XI MOD contributors · GitHub Issues",
    "反馈日志包已生成并开始下载": "フィードバックログ ZIP を作成してダウンロードを開始しました",
    "反馈日志包已生成并开始下载：": "フィードバックログ ZIP を作成してダウンロードを開始：",
    "打包反馈日志失败：": "フィードバックログの作成に失敗：",
    "正在打包反馈日志 ZIP…": "フィードバックログ ZIP を作成中…",
    "当前没有可写入快照的 Mod（受管或扫描发现）": "スナップショットに保存できる Mod がありません（管理対象または検出済み）",
    "当前所有已识别 Mod 的启停状态。": "検出済みすべての Mod の有効状態。",
    "关于 VI MOD": "VI MOD について",
    "辅色标签": "アクセントタグ",
    "按住色轮拖动即可取色；中心偏白、外圈最鲜艳。点击色块套用内置或自定义预设；右键自定义预设可删除；主题配色可导出 JSON 分享给其他 VI MOD 用户导入。": "カラーホイールをドラッグして色を選択：中心は淡く、外側ほど鮮やかです。色見本をクリックすると内蔵またはカスタムプリセットを適用。カスタムプリセットは右クリックで削除できます。テーマ配色は JSON でエクスポートし、他の VI MOD ユーザーと共有できます。",
    '打开语言设置': '言語設定を開く',
  };

  const DICT = { en: EN, fr: FR, ja: JA };

  /* ---------------- Dynamic regex rules ---------------- */
  const RULES = {
    en: [
      [/^我的收藏 · 共 (\d+) 个 Mod · 已显示 (\d+)$/, 'My favorites · $1 mods · showing $2'],
      [/^已显示 (\d+) \/ 共 (\d+) 个收藏 Mod$/, 'Showing $1 / $2 favorite mods'],
      [/^已显示全部 (\d+) 个收藏 Mod$/, 'All $1 favorite mods shown'],
      [/^共 (\d+) 个 GTA6 Mod · 已显示 (\d+)$/, 'Total $1 GTA6 Mods · showing $2'],
      [/^来源：(.+?) · 共 (\d+) 个 GTA6 Mod · 已显示 (\d+)$/, 'Source: $1 · $2 GTA6 Mods · showing $3'],
      [/^共 (\d+) 个 GTA6 Mod · 搜索“(.+?)”匹配 (\d+) 个 · 已显示 (\d+)$/, 'Total $1 GTA6 Mods · “$2”: $3 matches · showing $4'],
      [/^来源：(.+?) · 共 (\d+) 个 GTA6 Mod · 搜索“(.+?)”匹配 (\d+) 个 · 已显示 (\d+)$/, 'Source: $1 · $2 GTA6 Mods · “$3”: $4 matches · showing $5'],
      [/^来源：(.+?) · GTA6 分区暂时没有 Mod · 共 0 个$/, 'Source: $1 · no GTA6 mods yet · 0 total'],
      [/^来源：(.+?) · 暂未发现 GTA6 Mod 仓库 · 共 0 个$/, 'Source: $1 · no GTA6 mod repositories found yet · 0 total'],
      [/^个 GTA6 Mod · 已显示 (\d+)$/, '$1 GTA6 Mods · showing $1'],
      [/^已显示 (\d+) \/ 共 (\d+) 个 GTA6 Mod$/, 'Showing $1 / $2 GTA6 Mods'],
      [/^已显示全部 (\d+) 个 GTA6 Mod(?: · 目录更新于 (.+))?$/, 'All $1 GTA6 Mods shown$1'],
      [/^(\d+) 个 GTA6 Mod · 已显示 (\d+)$/, '$1 GTA6 Mods · showing $2'],
      [/^下载 ([\d.,]+k?)(?: · (.+))?$/i, 'Downloads $1$2'],
      [/^发布 (.+)$/, 'Released $1'],
      [/^更新 (.+)$/, 'Updated $1'],
      [/^找到 (.+?) 个候选$/, 'Found $1 candidates'],
      [/^目录更新 (.+)$/, 'Catalog updated $1'],
      [/^正在上传 (\d+)\/(\d+)：(.+)$/, 'Uploading $1/$2: $3'],
      [/^已自动识别并安装启用：(.+)$/, 'Detected and installed: $1'],
      [/^已自动识别安装位置，正在自动安装并启用…$/, 'Install path detected — installing and enabling…'],
      [/^已重新检测环境$/, 'Environment re-checked'],
      [/^主题：(.+)$/, 'Theme: $1'],
      [/^配色：(.+)$/, 'Palette: $1'],
      [/^已安装并启用：(.+)$/, 'Installed and enabled: $1'],
      [/^按钮文字 ([\d.]+):1 · (.+)$/, 'Button text $1:1 · $2'],
      [/^主色对背景 ([\d.]+):1 · 辅色对背景 ([\d.]+):1$/, 'Primary on background $1:1 · Accent on background $2:1'],
      [/^确认覆盖 (\d+) 个已有文件？$/, 'Overwrite $1 existing files?'],
      [/^已校正主色亮度 → (#[0-9A-F]+)，按钮文字对比度 ([\d.]+):1$/, 'Primary brightness fixed → $1 · button text contrast $2:1'],
      [/^快照 (\d+) · (\d+) 启用 \/ (\d+) 总计$/, 'Snapshot $1 · $2 enabled / $3 total'],
      [/^(\d+) 个 Mod（含 (\d+) 个扫描发现） · (\d+) 个启用$/, '$1 mods (including $2 scanned) · $3 enabled'],
      [/^(\d+) 个 Mod · (\d+) 个启用$/, '$1 mods · $2 enabled'],
    ],
    fr: [
      [/^我的收藏 · 共 (\d+) 个 Mod · 已显示 (\d+)$/, 'Mes favoris · $1 mods · affichés : $2'],
      [/^已显示 (\d+) \/ 共 (\d+) 个收藏 Mod$/, 'Affichés : $1 / $2 mods favoris'],
      [/^已显示全部 (\d+) 个收藏 Mod$/, 'Tous les $1 mods favoris sont affichés'],
      [/^共 (\d+) 个 GTA6 Mod · 已显示 (\d+)$/, 'Total $1 mods GTA6 · affichés : $2'],
      [/^来源：(.+?) · 共 (\d+) 个 GTA6 Mod · 已显示 (\d+)$/, 'Source : $1 · $2 mods GTA6 · affichés : $3'],
      [/^共 (\d+) 个 GTA6 Mod · 搜索“(.+?)”匹配 (\d+) 个 · 已显示 (\d+)$/, 'Total $1 mods GTA6 · « $2 » : $3 résultats · affichés : $4'],
      [/^来源：(.+?) · 共 (\d+) 个 GTA6 Mod · 搜索“(.+?)”匹配 (\d+) 个 · 已显示 (\d+)$/, 'Source : $1 · $2 mods GTA6 · « $3 » : $4 résultats · affichés : $5'],
      [/^来源：(.+?) · GTA6 分区暂时没有 Mod · 共 0 个$/, 'Source : $1 · aucun mod GTA6 pour le moment · 0 au total'],
      [/^来源：(.+?) · 暂未发现 GTA6 Mod 仓库 · 共 0 个$/, 'Source : $1 · aucun dépôt de mods GTA6 trouvé · 0 au total'],
      [/^个 GTA6 Mod · 已显示 (\d+)$/, '$1 mods GTA6 · affichés : $1'],
      [/^已显示 (\d+) \/ 共 (\d+) 个 GTA6 Mod$/, '$1 / $2 mods GTA6 affichés'],
      [/^已显示全部 (\d+) 个 GTA6 Mod(?: · 目录更新于 (.+))?$/, 'Tous les $1 mods GTA6 sont affichés$1'],
      [/^(\d+) 个 GTA6 Mod · 已显示 (\d+)$/, '$1 mods GTA6 · affichés : $2'],
      [/^下载 ([\d.,]+k?)(?: · (.+))?$/i, 'Téléchargements $1$2'],
      [/^发布 (.+)$/, 'Publié le $1'],
      [/^更新 (.+)$/, 'Mis à jour le $1'],
      [/^找到 (.+?) 个候选$/, '$1 candidats trouvés'],
      [/^目录更新 (.+)$/, 'Catalogue mis à jour le $1'],
      [/^正在上传 (\d+)\/(\d+)：(.+)$/, 'Envoi $1/$2 : $3'],
      [/^已自动识别并安装启用：(.+)$/, 'Détecté et installé : $1'],
      [/^已自动识别安装位置，正在自动安装并启用…$/, 'Dossier détecté — installation et activation…'],
      [/^已重新检测环境$/, 'Environnement revérifié'],
      [/^主题：(.+)$/, 'Thème : $1'],
      [/^配色：(.+)$/, 'Palette : $1'],
      [/^已安装并启用：(.+)$/, 'Installé et activé : $1'],
      [/^按钮文字 ([\d.]+):1 · (.+)$/, 'Texte des boutons $1:1 · $2'],
      [/^主色对背景 ([\d.]+):1 · 辅色对背景 ([\d.]+):1$/, 'Principale sur fond $1:1 · Accent sur fond $2:1'],
      [/^确认覆盖 (\d+) 个已有文件？$/, 'Écraser $1 fichiers existants ?'],
      [/^已校正主色亮度 → (#[0-9A-F]+)，按钮文字对比度 ([\d.]+):1$/, 'Luminosité principale corrigée → $1 · contraste du texte $2:1'],
      [/^快照 (\d+) · (\d+) 启用 \/ (\d+) 总计$/, 'Instantané $1 · $2 activés / $3 au total'],
      [/^(\d+) 个 Mod（含 (\d+) 个扫描发现） · (\d+) 个启用$/, '$1 mods (dont $2 détectés) · $3 activés'],
      [/^(\d+) 个 Mod · (\d+) 个启用$/, '$1 mods · $2 activés'],
    ],
    ja: [
      [/^我的收藏 · 共 (\d+) 个 Mod · 已显示 (\d+)$/, 'お気に入り · 全 $1 件 · $2 件表示'],
      [/^已显示 (\d+) \/ 共 (\d+) 个收藏 Mod$/, '$1 / 全 $2 件のお気に入り'],
      [/^已显示全部 (\d+) 个收藏 Mod$/, 'お気に入り $1 件をすべて表示'],
      [/^共 (\d+) 个 GTA6 Mod · 已显示 (\d+)$/, '全 $1 件の GTA6 Mod · $2 件表示'],
      [/^来源：(.+?) · 共 (\d+) 个 GTA6 Mod · 已显示 (\d+)$/, 'ソース：$1 · 全 $2 件の GTA6 Mod · $3 件表示'],
      [/^共 (\d+) 个 GTA6 Mod · 搜索“(.+?)”匹配 (\d+) 个 · 已显示 (\d+)$/, '全 $1 件の GTA6 Mod · 「$2」の検索結果 $3 件 · $4 件表示'],
      [/^来源：(.+?) · 共 (\d+) 个 GTA6 Mod · 搜索“(.+?)”匹配 (\d+) 个 · 已显示 (\d+)$/, 'ソース：$1 · 全 $2 件の GTA6 Mod · 「$3」の検索結果 $4 件 · $5 件表示'],
      [/^来源：(.+?) · GTA6 分区暂时没有 Mod · 共 0 个$/, 'ソース：$1 · GTA6 の Mod はまだありません · 合計 0 件'],
      [/^来源：(.+?) · 暂未发现 GTA6 Mod 仓库 · 共 0 个$/, 'ソース：$1 · GTA6 Mod リポジトリはまだ見つかりません · 合計 0 件'],
      [/^个 GTA6 Mod · 已显示 (\d+)$/, '件の GTA6 Mod · $1 件表示'],
      [/^已显示 (\d+) \/ 共 (\d+) 个 GTA6 Mod$/, '$1 / $2 件の GTA6 Mod を表示'],
      [/^已显示全部 (\d+) 个 GTA6 Mod(?: · 目录更新于 (.+))?$/, '全 $1 件の GTA6 Mod を表示$1'],
      [/^(\d+) 个 GTA6 Mod · 已显示 (\d+)$/, '$1 件の GTA6 Mod · $2 件表示'],
      [/^下载 ([\d.,]+k?)(?: · (.+))?$/i, 'DL $1$2'],
      [/^发布 (.+)$/, '公開 $1'],
      [/^更新 (.+)$/, '更新 $1'],
      [/^找到 (.+?) 个候选$/, '$1 件の候補'],
      [/^目录更新 (.+)$/, 'カタログ更新 $1'],
      [/^正在上传 (\d+)\/(\d+)：(.+)$/, 'アップロード $1/$2：$3'],
      [/^已自动识别并安装启用：(.+)$/, '自動検出してインストール：$1'],
      [/^已自动识别安装位置，正在自动安装并启用…$/, 'インストール先を検出 — インストール・有効化中…'],
      [/^已重新检测环境$/, '環境を再確認しました'],
      [/^主题：(.+)$/, 'テーマ：$1'],
      [/^配色：(.+)$/, '配色：$1'],
      [/^已安装并启用：(.+)$/, 'インストールして有効化：$1'],
      [/^按钮文字 ([\d.]+):1 · (.+)$/, 'ボタン文字 $1:1 · $2'],
      [/^主色对背景 ([\d.]+):1 · 辅色对背景 ([\d.]+):1$/, 'メイン対背景 $1:1 · アクセント対背景 $2:1'],
      [/^确认覆盖 (\d+) 个已有文件？$/, '既存の $1 ファイルを上書きしますか？'],
      [/^已校正主色亮度 → (#[0-9A-F]+)，按钮文字对比度 ([\d.]+):1$/, 'メイン色の明度を修正 → $1 · ボタン文字コントラスト $2:1'],
      [/^快照 (\d+) · (\d+) 启用 \/ (\d+) 总计$/, 'スナップショット $1 · $2 有効 / 合計 $3'],
      [/^(\d+) 个 Mod（含 (\d+) 个扫描发现） · (\d+) 个启用$/, '$1 件の Mod（検出 $2 件を含む） · $3 件有効'],
      [/^(\d+) 个 Mod · (\d+) 个启用$/, '$1 件の Mod · $2 件有効'],
    ],
  };

  function normalizeText(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function exactTranslate(core) {
    if (lang === 'zh-CN' || !core) return core;
    if (lang === 'zh-TW') return toTraditional(core);
    const d = DICT[lang];
    if (!d) return core;
    if (Object.prototype.hasOwnProperty.call(d, core)) return d[core];
    const rules = RULES[lang] || [];
    for (const [re, rep] of rules) if (re.test(core)) return core.replace(re, rep);
    return '';
  }
  function translate(text) {
    const s = String(text == null ? '' : text);
    if (lang === 'zh-CN') return s;
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const lead = m ? m[1] : '', core = normalizeText(m ? m[2] : s), tail = m ? m[3] : '';
    const out = exactTranslate(core);
    return out ? lead + out + tail : s;
  }

  /* ---------------- Dynamic fallback (API + cache) ---------------- */
  const memCache = new Map();
  const STORE_KEY = 'xmod_ui_tr_v1_' + lang;
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    for (const [k, v] of Object.entries(saved)) memCache.set(k, v);
  } catch {}
  function saveMemCache() {
    try {
      const obj = {}; let n = 0;
      for (const [k, v] of memCache) { obj[k] = v; if (++n >= 500) break; }
      localStorage.setItem(STORE_KEY, JSON.stringify(obj));
    } catch {}
  }
  let pending = new Map(); // node -> { src, attr }
  let flushTimer = 0;
  let flushing = false;
  function canAutoTranslate() { return lang === 'en' || lang === 'fr' || lang === 'ja'; }
  function hasChinese(s) { return /[\u4e00-\u9fff]/.test(s); }
  function queueFallback(node, src, attr) {
    if (!canAutoTranslate() || !hasChinese(src) || flushing || src.length <= 1) return;
    if (memCache.has(src)) { applyToNode(node, memCache.get(src), attr); return; }
    pending.set(node, { src, attr });
    clearTimeout(flushTimer);
    flushTimer = setTimeout(flushFallback, 180);
  }
  async function flushFallback() {
    if (flushing || !pending.size) return;
    const entries = [...pending.entries()].slice(0, 16);
    pending = new Map([...pending.entries()].slice(16));
    const texts = [...new Set(entries.map(([, v]) => v.src))];
    flushing = true;
    try {
      const res = await fetch('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texts, target: lang, source: 'zh-CN' }) });
      const data = await res.json();
      const map = new Map();
      if (data && data.ok && Array.isArray(data.results)) data.results.forEach((r, i) => { const src = texts[i]; if (r && r.text) { map.set(src, r.text); memCache.set(src, r.text); } });
      saveMemCache();
      for (const [node, v] of entries) {
        const tr = map.get(v.src);
        if (tr && tr !== v.src) applyToNode(node, tr, v.attr);
      }
    } catch {}
    finally {
      flushing = false;
      if (pending.size) { clearTimeout(flushTimer); flushTimer = setTimeout(flushFallback, 220); }
    }
  }
  function applyToNode(node, value, attr) {
    if (attr) {
      if (node.isConnected && node.getAttribute(attr) !== value) node.setAttribute(attr, value);
    } else {
      if (node.isConnected && node.nodeValue !== value) node.nodeValue = value;
    }
  }

  const SKIP_SELECTOR = '[data-no-i18n],[data-mod-desc],[data-i18n-skip],.mod-title,.preview-title,.bip-title,#detailTitle,#inspectTitle,.lib-name,.browser-title,.ai-msg.user,.source-link,code,pre,script,style,textarea,svg,noscript,#browserFrame';
  function skipNode(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.closest && el.closest(SKIP_SELECTOR)) return true;
    if (el.id === 'browserUrl' || el.id === 'discoverInput' || el.id === 'aiInput' || el.id === 'paletteInput') return true;
    return false;
  }
  function translateTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    const val = node.nodeValue;
    if (!val || !val.trim()) return;
    const el = node.parentElement;
    if (skipNode(el)) return;
    if (lang === 'zh-TW') {
      if (!hasChinese(val)) return;
      const out = toTraditional(val);
      if (out !== val) node.nodeValue = out;
      return;
    }
    if (lang === 'zh-CN') return;
    if (!hasChinese(val)) return;
    // exact dictionary / regex rules keep whitespace
    const m = val.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const lead = m ? m[1] : '', core = normalizeText(m ? m[2] : val), tail = m ? m[3] : '';
    let out = '';
    const d = DICT[lang] || {};
    if (Object.prototype.hasOwnProperty.call(d, core)) out = d[core];
    else {
      for (const [re, rep] of (RULES[lang] || [])) { if (re.test(core)) { out = core.replace(re, rep); break; } }
    }
    if (out) { node.nodeValue = lead + out + tail; return; }
    queueFallback(node, core, null);
  }
  function translateAttrs(el) {
    if (!el || el.nodeType !== 1 || skipNode(el)) return;
    for (const attr of ['placeholder', 'title', 'aria-label']) {
      if (!el.hasAttribute(attr)) continue;
      const val = el.getAttribute(attr);
      if (!val || !val.trim() || !hasChinese(val)) continue;
      const translated = translate(val);
      if (translated && translated !== val) { el.setAttribute(attr, translated); continue; }
      if (lang === 'zh-TW') { const t = toTraditional(val); if (t !== val) el.setAttribute(attr, t); }
      else queueFallback(el, normalizeText(val), attr);
    }
  }
  function translateNodeTree(root) {
    if (!root) return;
    if (root.nodeType === 3) { translateTextNode(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) { translateAttrs(root); if (skipNode(root)) return; }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null);
    let n; let count = 0;
    while ((n = walker.nextNode()) && count++ < 4000) {
      if (n.nodeType === 3) translateTextNode(n);
      else if (n.nodeType === 1) { translateAttrs(n); if (skipNode(n)) { /* still descend into children unless strict skip */ } }
    }
  }

  /* ---------------- Mod description translation ---------------- */
  let descTimer = 0;
  function looksLikeEnglish(s) { const cjk = (s.match(/[\u4e00-\u9fff]/g) || []).length; return cjk / Math.max(1, s.length) < 0.15; }
  function shouldTranslateDesc(text) {
    if (!text) return false;
    if (lang === 'zh-CN') return !hasChinese(text);
    if (lang === 'zh-TW') return !hasChinese(text);
    if (lang === 'en') return hasChinese(text);
    if (lang === 'ja') return !/[\u3040-\u30ff]/.test(text) || !hasChinese(text);
    return true;
  }
  function latinHeavy(s) {
    const str = String(s || '');
    const cjk = (str.match(/[\u4e00-\u9fff]/g) || []).length;
    const latin = (str.match(/[A-Za-z]/g) || []).length;
    return latin >= 8 && latin > cjk * 1.5;
  }
  function shouldTranslateDesc(text) {
    if (!text) return false;
    if (lang === 'zh-CN' || lang === 'zh-TW') return latinHeavy(text);
    if (lang === 'en') return hasChinese(text);
    if (lang === 'ja') return !/[\u3040-\u30ff]/.test(text) || latinHeavy(text);
    return true;
  }
  function cleanModCopy(s) {
    return String(s == null ? '' : s)
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^\s*\|/, '')
      .replace(/\|\s*$/, '')
      .replace(/\s*\|\s*/g, ' · ')
      .replace(/^\s*[-*]\s+/, '')
      .replace(/\*+/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
  function looksLikeEnglish(s) { return latinHeavy(s); }
  function translateModNodes(root = document) {
    if (!root || !root.querySelectorAll) return;
    const nodes = [...root.querySelectorAll('[data-mod-desc]')].filter(el => el.dataset.descDone !== '1' && el.dataset.descState !== 'pending' && el.textContent.trim());
    if (!nodes.length) return;
    const list = [];
    for (const el of nodes) {
      if (!el.dataset.descOrig) el.dataset.descOrig = el.textContent.trim();
      const orig = el.dataset.descOrig;
      if (!orig) { el.dataset.descDone = '1'; continue; }
      if (lang === 'zh-TW' && hasChinese(orig) && !latinHeavy(orig)) { el.textContent = toTraditional(orig); el.dataset.descDone = '1'; continue; }
      if (!shouldTranslateDesc(orig)) { el.dataset.descDone = '1'; continue; }
      list.push(el);
    }
    if (!list.length) return;
    const batch = list.slice(0, 12);
    batch.forEach(el => {
      el.dataset.descState = 'pending';
      el.classList.add('desc-translating');
      el.title = '正在翻译…';
    });
    const targetLang = lang;
    const texts = batch.map(el => el.dataset.descOrig);
    fetch('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texts, target: targetLang, source: 'auto' }) })
      .then(res => res.json())
      .then(data => {
        if (!data || !data.ok || !Array.isArray(data.results)) throw new Error('bad translate response');
        batch.forEach((el, i) => {
          if (!el.isConnected) return;
          const r = data.results[i];
          if (r && r.translated && r.text) {
            el.textContent = cleanModCopy(r.text);
            el.dataset.translated = '1';
            el.dataset.descDone = '1';
            el.removeAttribute('data-desc-retry');
            el.title = targetLang === 'ja' ? 'VI MOD 自動翻訳' : targetLang === 'fr' ? 'Traduction automatique VI MOD' : (targetLang === 'zh-CN' || targetLang === 'zh-TW' ? 'VI MOD 自动翻译' : 'Auto-translated by VI MOD');
          } else { el.dataset.descDone = '1'; el.removeAttribute('title'); }
        });
      })
      .catch(() => {
        batch.forEach(el => {
          const n = Number(el.dataset.descRetry || 0) + 1;
          el.dataset.descRetry = String(n);
          if (n >= 3) el.dataset.descDone = '1';
        });
      })
      .finally(() => {
        batch.forEach(el => { el.classList.remove('desc-translating'); delete el.dataset.descState; if (el.title === '正在翻译…') el.removeAttribute('title'); });
        if (list.length > batch.length) queueModNodes(root);
        else if (batch.some(el => el.isConnected && el.dataset.descDone !== '1')) setTimeout(() => queueModNodes(root), 2500);
      });
  }
  function queueModNodes(root) {
    clearTimeout(descTimer);
    descTimer = setTimeout(() => translateModNodes(root || document), 80);
  }

  /* ---------------- Observer + API ---------------- */
  function startObserver() {
    const mo = new MutationObserver((muts) => {
      let hasMod = false;
      for (const m of muts) {
        if (m.type === 'childList') {
          m.addedNodes.forEach(n => {
            if (n.nodeType === 1 && (n.matches && n.matches('[data-mod-desc]') || n.querySelector && n.querySelector('[data-mod-desc]'))) hasMod = true;
            translateNodeTree(n);
          });
          if (m.removedNodes.length) { /* ignore */ }
        } else if (m.type === 'characterData') {
          translateTextNode(m.target);
        } else if (m.type === 'attributes') {
          translateAttrs(m.target);
        }
      }
      if (hasMod) queueModNodes(document);
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
  }

  async function setPref(next, reload = true) {
    if (next !== 'auto' && !LANGS[next]) next = 'auto';
    try { localStorage.setItem(PREF_KEY, next); } catch {}
    pref = next;
    try {
      await fetch('/api/ui-prefs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang: next }), keepalive: true });
    } catch {}
    if (reload) { try { sessionStorage.setItem('xmod_reopen_settings', '1'); } catch {} location.reload(); }
  }
  function refresh() { translateNodeTree(document.body); queueModNodes(document); }

  document.documentElement.lang = lang;
  document.documentElement.setAttribute('data-lang', lang);
  document.documentElement.setAttribute('dir', 'ltr');

  window.XI18N = {
    pref, lang, systemLang, langs: LANGS, sysLabels: SYS_LABELS,
    t: translate, toTraditional, setPref, refresh, translateModNodes, queueModNodes,
    translateTextNode,
    _debug: { dict: DICT, rules: RULES, pending },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { refresh(); startObserver(); });
  else { refresh(); startObserver(); }
})();