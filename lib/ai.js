'use strict';
const os = require('os');
const { execFileSync } = require('child_process');

const TYPE_LABELS = {
  phone_kit_app: 'phone-kit App',
  vise_plugin: 'VISE 插件',
  mixed_plugin: 'VISE 插件 + Luau',
  asi_dll: 'ASI / DLL Mod',
  luau_script: 'Luau 脚本',
  rpf_override: 'RPF 覆写',
  kaw_package: 'KAW 武器包',
  installer_package: '自带安装器 Mod',
  needs_review: '需要确认',
};

const KNOWN = {
  phoneunlock: {
    name: 'PhoneUnlock', version: '1.0.0', category: '桌面扩展', type: 'installer_package',
    summary: '让手机桌面纵向滚动，突破原生 4×4 的图标上限，最多容纳 1000+ 个 App；安装包会修改游戏文件，必须运行包内 install.bat，仅复制 PhoneUnlock.asi 不生效。',
    features: ['首页变成可滚动长桌面，最多支持 1000+ 个 App', '自动接入 VISE / phone-kit 的自定义 App，原生 4×4 布局不变', '由包内 install.bat 调用 KAW 写入游戏文件，并保留卸载还原'],
    usage: ['先完全退出游戏', '点击「打开安装器文件夹」，按 README 运行包内 install.bat', '启动游戏，正常打开手机首页，用十字键/方向键向下滚动'],
    categoryKey: 'phone',
  },
  fullreflections: {
    name: 'FullReflections 全反射', version: '1.0', category: '画质补丁', type: 'vise_plugin',
    summary: '为 VODKA 0.8.1 复刻 0.9.2 全反射效果；通过 VISE 插件加载，实机效果以游戏画面与日志为准。',
    features: ['在 VODKA 0.8.1 上复刻 0.9.2 的全反射效果', '以 VISE 插件形式加载，不改动画质设置文件'],
    usage: ['确认 plugins\\FullReflections.asi 存在', '启动游戏，由 VISE 自动加载插件', '检查 FullReflections 日志与实机画面确认生效'],
  },
  guide: {
    name: '罪城通', version: '', category: '攻略图鉴', type: 'phone_kit_app',
    summary: '游戏内攻略图鉴：任务、点位、保险箱、载具与人物关系；支持一键导航与存档进度。',
    features: ['游戏内查看图鉴、任务、点位与人物关系', '支持一键导航与存档进度识别'],
    usage: ['在游戏内打开手机', '点击「罪城通」图标进入', '用十字键/摇杆选择，ESC / ○ 返回'],
  },
  arcade: {
    name: '小游盒', version: '', category: '小游戏合集', type: 'phone_kit_app',
    summary: '小游戏合集：斗地主、五子棋、象棋、2048 等多款可玩游戏；键盘与手柄单焦点操作。',
    features: ['多款小游戏集中在手机里的一个 App', '只适配键盘与手柄，保持单一焦点选中'],
    usage: ['在游戏内打开手机', '点击「小游盒」图标进入', '方向键/十字键选择游戏，确认键进入，ESC / ○ 返回'],
  },
  douyin: {
    name: '抖音', version: '', category: '手机 App', type: 'phone_kit_app',
    summary: '游戏内刷抖音：推荐流、主页、搜索、评论与视频播放。',
    features: ['在游戏内手机里浏览抖音推荐流', '支持搜索、主页、评论与视频播放'],
    usage: ['打开手机，点击「抖音」图标', '按界面提示滑动和确认，ESC / ○ 退出'],
  },
  bili: {
    name: 'B站', version: '', category: '手机 App', type: 'phone_kit_app',
    summary: '游戏内浏览 B站：推荐、搜索与视频播放，依赖 bili_proxy.asi 提供联网支持。',
    features: ['在游戏内手机里打开 B站页面', '支持推荐流与视频播放'],
    usage: ['打开手机，点击「B站」图标', '按界面提示操作，ESC / ○ 退出'],
  },
  youtube: {
    name: '油管', version: '', category: '手机 App', type: 'phone_kit_app',
    summary: '游戏内 YouTube 视频浏览入口，配合 yt_mouse.asi 使用鼠标操作。',
    features: ['在游戏内手机里浏览 YouTube', '配合 yt_mouse.asi 支持鼠标点击'],
    usage: ['打开手机，点击「油管」图标', '按界面提示操作，ESC / ○ 退出'],
  },
  x: {
    name: 'X', version: '', category: '手机 App', type: 'phone_kit_app',
    summary: '游戏内 X（推特）浏览入口，打开手机后点击图标使用。',
    features: ['在游戏内手机里打开 X'],
    usage: ['打开手机，点击「X」图标', '按界面提示操作，ESC / ○ 退出'],
  },
};

const FALLBACK_USAGE = {
  vise_plugin: ['确认文件安装到 VODKA 的 plugins\\ 目录', '启动游戏，由 VISE 自动加载插件', '如果插件有按键或菜单，请查看压缩包内 README 或原帖'],
  mixed_plugin: ['确认 plugins\\ 与 scripts\\ 下的文件都按原结构安装', '启动游戏，由 VISE 加载插件与 Luau 脚本', '如果脚本需要快捷键，请查看 README 或原帖'],
  asi_dll: ['确认文件安装到 VODKA 的 mods\\ 目录', '启动游戏，由 ViceHook / ASI 加载器自动加载', '如果 Mod 带 .ini 配置，可在 mods\\ 中调整；按键或菜单以原帖为准'],
  luau_script: ['确认脚本安装到 VODKA 的 scripts\\ 目录', '启动游戏，由 VISE Luau 自动加载', '如果脚本有命令或快捷键，请查看 README 或原帖'],
  phone_kit_app: ['启动游戏并打开游戏内手机', '在手机桌面找到该 App 图标并点击进入', '按 App 内提示操作，ESC / ○ 退出'],
  rpf_override: ['确认 RPF 文件已放到 mods\\rpf\\ 并已备份原文件', '启动游戏，由 vicerpf_mods.dll 挂载', '如果同时装有其他 RPF Mod，请确认没有互相覆盖'],
  kaw_package: ['该包需要用 KAW 安装器写入游戏 RPF，不能直接复制到普通 Mod 目录', '确认已安装 kaw.exe 并关闭游戏后再安装'],
  installer_package: ['这是自带安装器的 Mod 包，普通复制安装不完整', '完全退出游戏后按 README 手动运行包内 install.bat / Setup.cmd', 'XI MOD 不会自动执行第三方 bat / ps1 / exe'],
  needs_review: ['请先查看压缩包内 README 或原帖说明', 'ViceMod 不会把它放到游戏或 VODKA 根目录'],
};

const TYPE_FEATURES = {
  vise_plugin: ['以 VISE 插件形式随游戏启动加载', '不会自动执行压缩包内的可执行文件'],
  mixed_plugin: ['包含 VISE 插件与 Luau 脚本，按目录结构安装', '由 VISE 在启动时加载'],
  asi_dll: ['由 ViceHook / ASI 加载器随游戏启动加载'],
  luau_script: ['由 VISE Luau 在启动时加载脚本'],
  phone_kit_app: ['游戏内手机 App，从手机桌面进入'],
  rpf_override: ['RPF 容器覆写，由 vicerpf_mods.dll 挂载'],
  kaw_package: ['KAW 附加武器包，需要 kaw.exe 写入 RPF'],
  installer_package: ['已检测到包内安装器与主文件', '需要运行自带安装脚本，不会自动执行'],
};

function isProbablyEnglish(text) {
  const s = String(text || '');
  const zh = (s.match(/[\u4e00-\u9fa5]/g) || []).length;
  const en = (s.match(/[A-Za-z]/g) || []).length;
  return en > zh * 2;
}

function cleanDoc(raw) {
  let t = String(raw || '');
  t = t.replace(/```[\s\S]*?```/g, '\n');
  t = t.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
  t = t.replace(/<img[^>]*alt=["']([^"']*)["'][^>]*>/gi, ' $1 ');
  t = t.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|li|tr)>/gi, '\n').replace(/<[^>]+>/g, ' ');
  t = t.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ');
  t = t.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  t = t.replace(/https?:\/\/[^\s)"'<>]+/g, ' ');
  t = t.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  // drop decorative separators / file banners like "===== INSTALL.txt ====="
  t = t.replace(/^[ \t]*[=#*_~-]{2,}[^\n]{0,80}?[=#*_~-]{2,}[ \t]*$/gm, '\n');
  t = t.replace(/^[ \t]*[=#*_~-]{2,}[ \t]*$/gm, '\n');
  t = t.replace(/[ \t\r]+/g, ' ').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n');
  return t.trim();
}

function isSectionHeading(line) {
  const s = String(line || '').trim();
  if (!s || s.length > 42) return false;
  return /^(?:#+\s*)?(?:features?|what(?:'s| is| it does| can it do)|overview|description|功能|特性|主要功能|亮点|highlights|usage|how to use|how to install|install|installation|controls?|keybinds?|keys?|用法|使用方法|怎么用|安装|安装方法|操作|按键|快捷键|requirements?|前置|依赖|configuration|config|options?|settings?|credits?|license|许可|changelog|更新日志|known issues?|notes?|说明|注意事项)\s*[:：]?\s*$/i.test(s);
}

function extractUrls(raw) {
  const t = String(raw || '');
  const out = [];
  const re = /https?:\/\/[^\s)\]"'<>，。；）]+/gi;
  let m;
  while ((m = re.exec(t))) {
    let u = m[0].replace(/[.,;:]+$/g, '');
    if (!/shields\.io|img\.shields\.io|badge|license|github\.com\/.*\/releases\/latest$|github\.com\/.*\/actions/i.test(u)) out.push(u);
  }
  return [...new Set(out)];
}

function extractVersion(text, fallback) {
  const m = /(?:version|版本|ver\.?)[\s:：-]*v?([0-9]+(?:\.[0-9]+){1,3})/i.exec(text || '');
  return m ? 'v' + m[1] : (fallback || '');
}

function extractRequirements(text, type) {
  const ids = [];
  const t = String(text || '');
  if (/VISE|Vice\s*script/i.test(t)) ids.push('vise');
  if (/ViceHook/i.test(t)) ids.push('vicehook');
  if (/VODKA/i.test(t)) ids.push('vodka');
  if (/vicerpf/i.test(t)) ids.push('vicerpf_mods');
  if (/phone[- ]?kit/i.test(t)) ids.push('phone_kit');
  if (/\bLuau\b/i.test(t)) ids.push('vise_luau');
  if (/\bKAW\b|\.kawpak/i.test(t)) ids.push('kaw');
  const base = {
    phone_kit_app: ['vise', 'phone_kit'],
    vise_plugin: ['vise', 'vicehook'],
    mixed_plugin: ['vise', 'vicehook', 'vise_luau'],
    asi_dll: ['vodka', 'vicehook'],
    luau_script: ['vise', 'vise_luau'],
    rpf_override: ['vodka', 'vicerpf_mods'],
    kaw_package: ['vodka', 'kaw'],
    installer_package: ['vodka', 'vicehook'],
  }[type] || [];
  /* README 里常顺带提到其它组件（比如安装器附带 kaw.exe / vicerpf）；只保留对当前 Mod 类型有意义的前置，避免误报缺失 */
  const relevant = {
    phone_kit_app: ['vise', 'phone_kit', 'vodka', 'vicehook'],
    vise_plugin: ['vise', 'vicehook', 'vodka'],
    mixed_plugin: ['vise', 'vicehook', 'vise_luau', 'vodka'],
    asi_dll: ['vodka', 'vicehook', 'vise'],
    luau_script: ['vise', 'vise_luau', 'vodka'],
    rpf_override: ['vodka', 'vicerpf_mods'],
    kaw_package: ['vodka', 'kaw'],
    installer_package: ['vodka', 'vicehook', 'vise'],
  }[type] || ids;
  return [...new Set([...base, ...ids.filter(id => relevant.includes(id))])];
}

function extractVersionHints(text) {
  const hints = [];
  const pats = [
    /(?:VISE|VODKA|game\s+build|游戏版本|build)[^\n.]{0,24}?(\d+\.\d+(?:\.\d+){0,2})/gi,
    /(?:requires?|needs?|需要|要求)[^\n.。]{0,30}/gi,
  ];
  for (const p of pats) {
    let m, c = 0;
    while ((m = p.exec(String(text || ''))) && c < 4) {
      const s = m[0].replace(/\s+/g, ' ').trim().slice(0, 90);
      if (s && !hints.includes(s)) { hints.push(s); c++; }
    }
  }
  return hints.slice(0, 4);
}

function linesClean(text) {
  return String(text || '').split(/\r?\n/).map(s => s.replace(/^[\s>*#-]+/, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
}

function pickFeatures(text, type) {
  const lines = linesClean(text);
  const found = [];
  const sectionHead = /^(features?|what(?:'s| is| it does| can it do)|功能|特性|主要功能|亮点|highlights)\b/i;
  for (let i = 0; i < lines.length && found.length < 4; i++) {
    if (sectionHead.test(lines[i]) || /功能|特性|亮点/.test(lines[i])) {
      for (let j = i + 1; j < lines.length && j <= i + 9 && found.length < 4; j++) {
        const l = lines[j];
        if (isSectionHeading(l)) break;
        if (l.length >= 12 && l.length <= 160 && !/install|安装|download|下载|license|许可/i.test(l)) found.push(l);
      }
    }
  }
  if (found.length < 2) {
    for (const l of lines) {
      if (found.length >= 3) break;
      if (l.length < 14 || l.length > 140) continue;
      if (/badge|shields|http|license|install|download|backup|备份|安装|下载|README/i.test(l)) continue;
      if (/[.!。]$/.test(l) && !found.includes(l)) found.push(l);
    }
  }
  if (!found.length) return (TYPE_FEATURES[type] || ['未找到说明文档；功能以原帖为准']).slice();
  return found.slice(0, 4).map(s => s.replace(/^[-*•]\s*/, ''));
}

function pickUsage(text, type) {
  const lines = linesClean(text);
  const steps = [];
  const useHead = /^(usage|how to use|how to install|install|installation|controls?|keybinds?|keys?|用法|使用方法|怎么用|安装|安装方法|操作|按键|快捷键)\b/i;
  for (let i = 0; i < lines.length && steps.length < 4; i++) {
    if (useHead.test(lines[i]) || /^(用法|使用方法|操作说明|按键说明)/.test(lines[i])) {
      for (let j = i + 1; j < lines.length && j <= i + 10 && steps.length < 4; j++) {
        const l = lines[j];
        if (isSectionHeading(l) && !useHead.test(l)) break;
        if (/^(?:[0-9]+[.)、]|[-*•])/.test(lines[j]) || /press|key|按|打开|启动|进入|点选|exit|退出|F\d+|ESC|○|Insert/i.test(l)) {
          const v = l.replace(/^(?:[0-9]+[.)、]|[-*•])\s*/, '');
          if (v.length >= 4 && v.length <= 150 && !steps.includes(v)) steps.push(v);
        }
      }
    }
  }
  if (steps.length < 2) {
    for (const l of lines) {
      if (steps.length >= 3) break;
      if (l.length < 6 || l.length > 140) continue;
      if (/\b(press|tap|hold|open|launch|run|install to|keybind|hotkey)\b|按.{0,8}键|打开|启动|进入|十字键|ESC|○/i.test(l) && !/license|http/i.test(l)) {
        if (!steps.includes(l)) steps.push(l);
      }
    }
  }
  if (!steps.length) return (FALLBACK_USAGE[type] || FALLBACK_USAGE.needs_review).slice();
  return steps.slice(0, 4).map(s => s.replace(/^[-*•]\s*/, ''));
}

function summarizeText(text, type) {
  const lines = linesClean(text);
  const skip = /^(readme|table of contents|contents|目录|install|installation|requirements?|前置|license|许可|badge|download|下载|changelog|更新日志|start here|thanks|credits|note|notes)/i;
  const cands = [];
  for (const l of lines) {
    if (l.length < 18 || l.length > 170) continue;
    if (skip.test(l) || isSectionHeading(l)) continue;
    if (/^[A-Za-z0-9 _.-]+\.(txt|md|json|ini|cfg|dll|asi|luau|zip|rar|7z)$/i.test(l)) continue;
    if (/http|shields|badge|\.png|\.jpg|\.gif|\|/.test(l)) continue;
    if (/^[-*•]\s?/.test(l) && l.length < 40) continue;
    cands.push(l);
    if (cands.length >= 6) break;
  }
  const best = cands.find(l => /[\u4e00-\u9fa5]/.test(l)) || cands[0] || '';
  if (!best) return '';
  return best.replace(/^#+\s*/, '').slice(0, 150);
}

function analyzeDoc({ type, title, readmeText, manifest, sourceUrl, files, targetText }) {
  const clean = cleanDoc(readmeText || '');
  const en = isProbablyEnglish(clean);
  const manifestSummary = manifest && (manifest.description || manifest.desc || manifest.summary) ? String(manifest.description || manifest.desc || manifest.summary) : '';
  let summary = manifestSummary || summarizeText(clean, type) || '';
  summary = summary.replace(/^(?:功能|简介|说明|description|overview)\s*[:：]\s*/i, '').trim();
  if (!summary) {
    summary = {
      phone_kit_app: 'phone-kit 游戏内 App：安装到手机 App 目录后，从手机桌面打开。',
      vise_plugin: 'VISE 插件：由 VISE 在游戏启动时加载，具体功能以插件说明和原帖为准。',
      mixed_plugin: 'VISE 插件与 Luau 脚本组合包：按目录结构放到 plugins 与 scripts。',
      asi_dll: 'ASI / DLL Mod：放入 mods 目录，由 ViceHook / ASI 加载器在启动时加载。',
      luau_script: 'VISE Luau 脚本：放入 scripts 目录，由 VISE 脚本环境在启动时加载。',
      rpf_override: 'RPF 容器覆写：由 vicerpf_mods.dll 在启动时挂载到 mods\\rpf。',
      kaw_package: 'KAW 附加武器包：需要 kaw.exe 写入游戏 RPF。',
      installer_package: '自带安装器的 Mod 包：已识别到主文件与安装脚本，需要运行包内安装器。',
      needs_review: '没有识别到可直接安装的 Mod 文件；需要人工确认安装目标。',
    }[type] || '未找到可读说明；AI 仅按文件结构分类。';
  }
  if (en && !manifestSummary && !/[\u4e00-\u9fa5]/.test(summary)) {
    const prefix = TYPE_LABELS[type] || 'Mod';
    summary = prefix + '（英文原说明）：' + summary;
  }
  const features = pickFeatures(clean, type);
  const usage = pickUsage(clean, type);
  const reqIds = extractRequirements(clean + '\n' + (manifestSummary || ''), type);
  const hints = extractVersionHints(clean);
  const warnings = [];
  if (!clean) warnings.push('未找到 README / 使用说明，功能与用法是 AI 按文件类型推断的，建议查看原帖确认。');
  if (en) warnings.push('说明文档为英文，功能与用法保留原文摘录。');
  return { summary, features, usage, requirementIds: reqIds, hints, warnings, hasReadme: !!clean, englishDoc: en, confidence: clean ? 88 : 58 };
}

function knownForName(name) {
  const key = String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (KNOWN[key]) return KNOWN[key];
  const aliases = { phoneunlock: 'phoneunlock', fullreflections: 'fullreflections', guide: 'guide', 罪城通: 'guide', arcade: 'arcade', 小游盒: 'arcade', douyin: 'douyin', 抖音: 'douyin', bili: 'bili', b站: 'bili', youtube: 'youtube', 油管: 'youtube' };
  for (const [k, v] of Object.entries(aliases)) if (String(name || '').toLowerCase().includes(k)) return KNOWN[v];
  return null;
}

let HW_CACHE = null;

function detectHardware() {
  if (HW_CACHE) return HW_CACHE;
  const info = { gpu: '', cpu: '', ramGb: 0, os: '' };
  try {
    const cpu = os.cpus && os.cpus()[0];
    info.cpu = cpu && cpu.model ? String(cpu.model).trim() : '';
    info.ramGb = Math.round(os.totalmem() / 1073741824);
    info.os = os.platform() + ' ' + os.release();
  } catch (e) {}
  try {
    const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name'], {
      timeout: 4500, encoding: 'utf8', windowsHide: true,
    });
    info.gpu = String(out || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).join(' / ');
  } catch (e) {}
  HW_CACHE = info;
  return info;
}

function answerQuestion(question, ctx) {
  const q = String(question || '').trim();
  const ql = q.toLowerCase();
  const qCompact = ql.replace(/\s+/g, '');
  const library = (ctx && ctx.library) || [];
  const preview = ctx && ctx.preview;
  const launchers = ctx && ctx.launchers;
  const prereqs = (ctx && Array.isArray(ctx.prereqs)) ? ctx.prereqs : [];
  const cfg = (ctx && ctx.config) || {};
  const knownAliasMap = [
    ['phoneunlock', 'phoneunlock'], ['phone unlock', 'phoneunlock'],
    ['fullreflections', 'fullreflections'], ['全反射', 'fullreflections'],
    ['罪城通', 'guide'], ['小游盒', 'arcade'], ['抖音', 'douyin'],
    ['b站', 'bili'], ['哔哩', 'bili'], ['油管', 'youtube'], ['youtube', 'youtube'],
  ];

  function findTargets() {
    const found = [];
    const seen = new Set();
    for (const m of library) {
      const n = String(m.name || '').toLowerCase();
      const base = n.replace(/\s+v?[\d.]+$/, '');
      if (n && (ql.includes(n) || qCompact.includes(n.replace(/\s+/g, '')) || (base.length >= 3 && ql.includes(base)))) {
        if (!seen.has(m.id || m.name)) { seen.add(m.id || m.name); found.push(m); }
      }
    }
    if (preview) {
      const n = String(preview.title || preview.name || '').toLowerCase();
      if (n && (ql.includes(n) || qCompact.includes(n.replace(/\s+/g, '')) || n.split(/\s+/).some(w => w.length > 3 && ql.includes(w)))) {
        if (!seen.has(preview.id || preview.name || preview.title)) found.push(preview);
      }
    }
    if (!found.length) {
      for (const [alias, key] of knownAliasMap) {
        if (qCompact.includes(alias.replace(/\s+/g, ''))) {
          const installed = library.find(m => {
            const n = String(m.name || '').toLowerCase().replace(/\s+/g, '');
            return n.includes(key) || n.includes(alias.replace(/\s+/g, ''));
          });
          found.push(installed || Object.assign({ name: KNOWN[key].name, _known: true }, KNOWN[key]));
          break;
        }
      }
    }
    return found;
  }

  function describeMod(m) {
    const lines = [];
    lines.push((m.name || m.title || '这个 Mod') + (m.version ? ' ' + m.version : '') + (m.category ? '（' + m.category + '）' : ''));
    if (m._known) lines.push('本机安装清单里没有检测到它，以下是内置资料；可在「Mod 主页」搜索或导入安装。');
    if (m.summary) lines.push('功能：' + m.summary);
    const feats = m.features || [];
    if (feats.length) lines.push('要点：\n' + feats.slice(0, 3).map(x => '• ' + x).join('\n'));
    const usage = m.usage || [];
    if (usage.length) lines.push('怎么用：\n' + usage.slice(0, 4).map((x, i) => (i + 1) + '. ' + x).join('\n'));
    const pre = m.prereqs || m.requirements || [];
    if (pre.length) {
      const missing = pre.filter(x => !x.ok);
      lines.push(missing.length ? '缺少前置：' + missing.map(x => x.short || x.name).join('、') : '前置已满足：' + pre.map(x => x.short || x.name).join('、'));
    } else if (m.missing && m.missing.length) {
      lines.push('缺少前置：' + m.missing.map(x => x.short || x.name).join('、'));
    }
    const paths = m.paths || m.planPaths || [];
    if (paths.length) lines.push('安装位置：' + paths.slice(0, 4).join('；'));
    if (m.sourceUrl) lines.push('原帖：' + m.sourceUrl);
    return lines.join('\n');
  }

  function hardwareAdvice() {
    const hw = detectHardware();
    const gpu = (q.match(/(?:rtx|gtx|rx)\s*\d{3,4}(?:\s?(?:ti|super|xt|xtx))?/i) || [])[0] || '';
    const is4060 = /4060/i.test(ql) || /4060/i.test(hw.gpu || '');
    const cur = launchers && launchers.current;
    const curLabel = (cur && (cur.displayVersion || cur.label)) || ('VODKA ' + (cfg.vodkaVersion || '0.8.1'));
    const dir = cfg.loaderDir || '（未设置加载器目录）';
    if (is4060) {
      return [
        'RTX 4060 8GB 笔记本 玩 GTA6 的建议（结合你现在的 VODKA 路线）：',
        '• 分辨率：1080p 高画质最稳；跑 2K 就把 DLSS 开「平衡/性能」，不要同时把纹理和光追拉满。',
        '• 超分与帧生成：保留你现在验证过的 OptiScaler + DLSS 帧生成/四倍帧生成；觉得延迟高就降到 2x，别叠加多个帧生成。',
        '• 光线追踪：只保留 RR / raw_reflections / full_reflections 这套已验证组合，不要开 Ultra 反射——8GB 显存很容易爆，之前卡顿、慢动作、显存涨到 8-9G 就是这类设置导致的。',
        '• 纹理与显存：纹理流送最多降 3 档，不要靠把贴图降成低清来换帧数；掉帧先看显存和内存占用，超过 8GB 就降一档纹理流送或关后台。',
        '• 启动器组合：继续用你当前的 ' + curLabel + '（' + dir + '）搭配 ViceHook，别为了追新直接覆盖成 0.9.2；切换前先备份。',
        '• Mod 搭配：底座用 VISE + ViceHook；手机里的罪城通/小游盒按需装；画质补丁只保留你在用的 FullReflections，不要叠加 Ultra 反射。',
        '• 如果还卡：先在「我的 Mod」看有没有共享路径冲突，再关掉浏览器/录屏等占显存程序；不建议乱改 settings.ini，优先调游戏内画质档。',
      ].join('\n');
    }
    const lines = ['按你这台机器的配置给建议：'];
    if (hw.gpu) lines.push('• 检测到显卡：' + hw.gpu + (hw.cpu ? '，CPU：' + hw.cpu : '') + (hw.ramGb ? '，内存 ' + hw.ramGb + 'GB' : ''));
    lines.push('• 当前启动器：' + curLabel + '（' + dir + '），已识别 ' + library.length + ' 个 Mod。');
    lines.push('• 画质/帧数：先用「游戏内画质档 + DLSS 质量/平衡 + 帧生成」调，8GB 显存级别尽量别开 Ultra 反射；纹理流送最多降 3 档，别靠降贴图质量换帧数。');
    lines.push('• 卡顿排查顺序：看显存/内存占用 → 查共享路径冲突 → 关后台占显存程序 → 再降一档纹理流送；涉及 Mod 开关先用「我的 Mod」停用对比。');
    return lines.join('\n');
  }

  function prereqAnswer() {
    if (!prereqs.length) {
      const missingMods = library.filter(m => m.missing && m.missing.length);
      if (missingMods.length) return '目前有 ' + missingMods.length + ' 个 Mod 缺少前置：\n' + missingMods.map(m => '• ' + m.name + '：缺 ' + m.missing.map(x => x.short || x.name).join('、')).join('\n') + '\n可到「前置环境」页查看详情。';
      return '这次没有拿到前置环境检测结果；请打开「前置环境」页点一次重新检测。仅按 Mod 清单看，目前没有标记缺少前置的条目。';
    }
    const bad = prereqs.filter(x => !x.ok);
    const okList = prereqs.filter(x => x.ok);
    if (!bad.length) {
      const missingMods = library.filter(m => m.missing && m.missing.length);
      const lines = ['前置环境完整，目前没有缺失项：'];
      lines.push(okList.map(x => '• ' + (x.short || x.name) + (x.version ? ' ' + x.version : '') + ' — 正常').join('\n'));
      lines.push('已识别 ' + library.length + ' 个 Mod，' + (missingMods.length ? '其中 ' + missingMods.length + ' 个 Mod 仍缺依赖：' + missingMods.map(m => m.name + '（缺 ' + m.missing.map(x => x.short || x.name).join('、') + '）').join('；') : 'Mod 清单里也没有缺依赖的条目') + '。');
      return lines.join('\n');
    }
    const lines = ['检测到 ' + bad.length + ' 项前置缺失：'];
    lines.push(bad.map(x => '• ' + (x.short || x.name) + (x.version ? ' ' + x.version : '') + ' — ' + (x.detail || '未检测到') + (x.hint ? '；' + x.hint : '')).join('\n'));
    if (okList.length) lines.push('已就绪：' + okList.map(x => x.short || x.name).join('、') + '。');
    lines.push('到「前置环境」页可以看每一项的具体路径和修复提示；补齐后再启动游戏。');
    return lines.join('\n');
  }

  function launcherAnswer() {
    const L = launchers || {};
    const C = L.community || {};
    const ranking = C.ranking || [];
    const snap = C.snapshot || {};
    const live = C.live || {};
    const wantTrainer = /修改器|trainer|mod menu|菜单|kerosene|vimenu|menyoo|vicehook/i.test(q);
    const lines = [];
    if (ranking.length) {
      const liveNote = live && live.ok
        ? (live.cached ? '联网缓存' : '联网实时') + (live.reportDate ? ' · ' + live.reportDate : '')
        : '离线快照' + ((snap.primary && snap.primary.date) ? ' · ' + snap.primary.date : '');
      lines.push('社区启动器排行（Vice Port Radar，' + liveNote + '，共 ' + ranking.length + ' 款）：');
      lines.push(ranking.slice(0, 5).map(x => '• ' + x.rank + '. ' + x.name + ' — ' + x.score + ' 分 · ' + x.fps + ' FPS · 样本 ' + x.testers + ' 人' + (x.status ? ' · ' + x.status : '') + (x.platforms && x.platforms.length ? ' · ' + x.platforms.join('/') : '')).join('\n'));
      const winRows = ranking.filter(x => (x.platforms || []).some(p => /windows/i.test(p)));
      const linuxRows = ranking.filter(x => (x.platforms || []).some(p => /linux/i.test(p)) && !(x.platforms || []).some(p => /windows/i.test(p)));
      if (winRows.length) lines.push('Windows 侧本期靠前：' + winRows.slice(0, 3).map(x => x.name + '（' + x.score + ' 分 / ' + x.fps + ' FPS）').join('、') + '。');
      if (linuxRows.length) lines.push('Linux 侧靠前：' + linuxRows.slice(0, 2).map(x => x.name + '（' + x.score + ' 分 / ' + x.fps + ' FPS）').join('、') + '，Windows 不能直接用。');
      if (/4060|nvidia|英伟达/i.test(ql)) {
        const nvTop = ranking.find(x => (x.gpuTags || []).some(g => /nvidia/i.test(g)) && (x.platforms || []).some(p => /windows/i.test(p))) || winRows[0];
        if (nvTop) lines.push('RTX 4060 8GB 属于 Windows + NVIDIA，榜单里对应靠前的是 ' + nvTop.name + '（' + nvTop.score + ' 分 / ' + nvTop.fps + ' FPS）；不过你当前实机跑通的 0.8.1 组合已经稳定，优先保持，不必为了名次换启动器。');
      }
      if (live && live.url) lines.push('榜单来源：' + live.url + (live.error ? '（实时抓取失败，已回退缓存/快照）' : ''));
    } else {
      const rec = L.recommendation || {};
      lines.push('推荐：' + (rec.title || '—')); if (rec.reason) lines.push('理由：' + rec.reason);
    }
    if (L.current) lines.push('本机当前：' + (L.current.displayVersion || L.current.label) + '（' + L.current.path + '），不计入社区排名。保持你当前实机验证过的稳定组合；切换前请先备份 ' + cfg.loaderDir || '当前加载器目录' + '。');
    if (wantTrainer) {
      if ((C.trainers || []).length) lines.push('社区 GitHub / 开源修改器：\n' + C.trainers.slice(0, 5).map(x => '• ' + x.name + ' — ' + x.kind + ' · ' + x.version + '：' + x.summary).join('\n'));
      lines.push('修改器建议：VODKA 0.8.1 可用 ViceHook + ViceMenu 或 VImenu（VISE 插件放 plugins/）；Kerosene 选 -larp.zip 版（VODKA 兼容，F4），不要和 Riptide / Cookie / SunBurn 同开；Menyoo DX12 若带 dxgi.dll 会和 OptiScaler 冲突，需选 version.dll 版。');
    }
    lines.push('完整排行、亮点/限制和下载入口都在「启动器」页；ViceMod 不会自动下载或切换启动器。');
    return lines.join('\n');
  }

  function listInstalled(limit) {
    const enabled = library.filter(m => m.enabled).length;
    const lines = ['当前共识别到 ' + library.length + ' 个 Mod，其中 ' + enabled + ' 个已启用。'];
    const show = library.slice(0, limit || 10);
    lines.push(show.map(m => '• ' + m.name + (m.enabled ? '' : '（已停用）') + (m.type ? ' · ' + (TYPE_LABELS[m.type] || m.type) : '') + ' — ' + (m.summary || '').slice(0, 38)).join('\n'));
    if (library.length > show.length) lines.push('…还有 ' + (library.length - show.length) + ' 个，完整清单在「我的 Mod」。');
    return lines.join('\n');
  }

  const targets = findTargets();
  const target = targets[0] || null;

  if (/^(你好|hi|hello|嗨|在吗)/.test(ql) && q.length < 12) {
    return '你好，我是 VI MOD 内置助手。我不只会查清单，还能结合你本机的 Mod、前置检测和联网社区榜单回答：\n• “我 4060 适合用什么？”——按显卡给画质和 Mod 建议\n• “现在缺什么前置？”——看真实前置检测\n• “启动器排行 / 哪个版本适合我？”——读实时榜单\n• “罪城通怎么用 / 那些 Mod 冲突？”——读说明和安装路径';
  }
  if (/你能做什么|能干什么|怎么用你|帮助|help|你是谁/.test(ql)) {
    const hw = detectHardware();
    return [
      '我能结合本机情况回答，不是只会套模板：',
      '• 配置/画质：按显卡（' + (hw.gpu || '当前机器') + '）和你的启动器配置给分辨率、DLSS、帧生成、显存建议',
      '• 前置检查：读取「前置环境」真实检测，告诉你缺什么、去哪补',
      '• 启动器/修改器：实时联网抓社区每日排行，按 Windows/Linux/NVIDIA/AMD 给建议',
      '• Mod 问答：查已安装 Mod 的功能、用法、安装位置、原帖、共享路径冲突',
      '• 安装与备份：指导导入、停用、回滚和备份，只在游戏对应目录内操作',
    ].join('\n');
  }

  if (/缺.*前置|前置|依赖|prereq|missing/.test(ql)) return prereqAnswer();

  if (target && /冲突|覆盖|一起装|同时/.test(ql)) {
    const others = library.filter(m => m.id !== target.id);
    const paths = target.paths || [];
    const overlap = others.filter(o => (o.paths || []).some(p => paths.includes(p)));
    if (overlap.length) return '需要注意：' + (target.name || target.title) + ' 和 ' + overlap.map(x => x.name).join('、') + ' 会作用于同一个路径。ViceMod 安装前会自动备份；如果涉及 data.rpf，请不要让两份 Mod 互相覆盖。';
    return '按当前安装清单，' + (target.name || target.title) + ' 没有和其他已安装 Mod 落在同一个文件上。涉及 RPF 的 Mod 仍建议安装前备份。';
  }

  if ((/对比|比较|区别|哪个好|还是/.test(ql)) && targets.length >= 2) {
    const lines = ['这两个（或多个）按当前清单对比：'];
    for (const m of targets.slice(0, 4)) {
      lines.push('• ' + (m.name || m.title) + (m.version ? ' ' + m.version : '') + (m.category ? '（' + m.category + '）' : '') + '：' + (m.summary || '暂无说明'));
    }
    return lines.join('\n');
  }

  const asksHardware = /适合用什么|适合什么|用什么设置|怎么设置|画质设置|帧率|fps|卡顿|掉帧|带得动|跑得动|光追|dlss|显存|2k|4k|4060|配置怎么样|硬件/i.test(ql);
  const asksLauncher = /启动器|排行|版本推荐|推荐.*版本|哪个版本|用哪个版本|选哪个版本|trainer|修改器|mod menu|菜单|kerosene|vimenu|menyoo/i.test(ql);
  if (asksHardware && !target && !asksLauncher) return hardwareAdvice();
  if (asksLauncher && (launchers || !target)) return launcherAnswer();

  if (target) {
    const m = target;
    if (/装在哪|安装位置|路径|在哪/.test(ql)) {
      const paths = m.paths || m.planPaths || [];
      return (m.name || m.title) + (paths.length ? ' 装在：\n' + paths.slice(0, 6).map(p => '• ' + p).join('\n') : ' 当前没有记录到安装路径；如果还没安装，安装前会在确认弹窗里列出目标路径。');
    }
    if (/卸载|删除|停用|关闭/.test(ql)) return '要停用或卸载「' + (m.name || m.title) + '」，到「我的 Mod」找到它，先点停用对比效果；卸载时安装器会按安装记录还原备份文件，不要直接到加载器目录里手删。';
    return describeMod(m);
  }

  if (/冲突|覆盖|合并|同一个文件/.test(ql)) {
    const groups = {};
    for (const m of library) for (const p of (m.paths || [])) (groups[p] = groups[p] || []).push(m.name);
    const conflicts = Object.entries(groups).filter(([, v]) => v.length > 1);
    if (conflicts.length) return '发现这些共享路径：\n' + conflicts.map(([p, v]) => '• ' + p + '：' + v.join('、')).join('\n') + '\n共享 RPF 时安装器会先备份，避免直接覆盖。';
    return '当前安装清单里没有发现两个 Mod 指向同一个文件。';
  }

  if (/怎么装|安装mod|安装 Mod|导入|拖进去|拖拽|备份|还原|回滚|更新失败|报错|打不开/.test(ql)) {
    return [
      '安装/回滚流程：',
      '1. 在「Mod 主页」搜索下载，或把压缩包拖进「我的 Mod」；先识别类型与目标路径。',
      '2. 确认前置已满足（看「前置环境」页），再点安装；涉及覆盖会弹窗列出文件并自动备份。',
      '3. 安装后重启游戏或按提示重启 VODKA 生效；出问题就在「我的 Mod」停用/卸载，安装器会回滚备份。',
      '4. VI MOD 不会执行 Mod 里的 exe/bat，也不会把文件写进加载器根目录或改动存档。',
    ].join('\n');
  }

  if (/装在哪|安装位置|路径|在哪/.test(ql)) {
    const withPaths = library.filter(m => (m.paths || []).length);
    if (!withPaths.length) return '还没有已安装的 Mod。把 Mod 文件拖进来，我会先识别安装位置，确认后再安装。';
    return withPaths.slice(0, 8).map(m => '• ' + m.name + '：' + (m.paths || []).slice(0, 2).join('，')).join('\n');
  }
  if (/原帖|链接|来源/.test(ql)) {
    const withSrc = library.filter(m => m.sourceUrl);
    if (!withSrc.length) return '当前这些 Mod 没有记录到原帖链接。之后从 Mod 主页下载时会自动保留原帖链接。';
    return withSrc.slice(0, 8).map(m => '• ' + m.name + '：' + m.sourceUrl).join('\n');
  }

  if (/推荐.*mod|推荐什么|装什么|有哪些.*mod|好玩|画质.*mod|帧数.*mod|手机.*app|哪些.*app/i.test(ql)) {
    const isGraphics = /画质|帧数|光追|反射|纹理|性能/.test(ql);
    const isPhone = /手机|app/i.test(ql);
    const pool = library.filter(m => {
      const hay = ((m.name || '') + ' ' + (m.category || '') + ' ' + (m.summary || '') + ' ' + ((m.features || []).join(' '))).toLowerCase();
      if (isGraphics) return /画质|反射|纹理|光追|图形|优化|dlss|reflection|graphics|fps|性能/i.test(hay);
      if (isPhone) return /手机|app|phone|桌面/.test(hay);
      return true;
    });
    const picks = (pool.length ? pool : library).slice(0, 6);
    if (picks.length) {
      return (isGraphics ? '已安装里和画质/性能相关的：' : isPhone ? '已安装的手机 App：' : '你当前装了的 Mod 里可以先看这些：') + '\n' + picks.map(m => '• ' + m.name + (m.enabled ? '' : '（已停用）') + ' — ' + (m.summary || '').slice(0, 44)).join('\n') + '\n如果要找新 Mod，去「Mod 主页」按分类看；装之前先看前置和共享路径冲突。';
    }
    return '当前还没安装 Mod。可以先到「Mod 主页」挑选，安装前我会帮你检查前置和路径冲突。';
  }

  if (/怎么用|用法|功能|是什么|怎么开|按键/.test(ql)) {
    if (!library.length) return '还没有已安装的 Mod。可以从「Mod 主页」找 Mod，或在「我的 Mod」里导入本地文件。';
    return '你想问哪一个 Mod？我没在问题里匹配到具体名字。已安装的可以问：' + library.slice(0, 8).map(m => m.name).join('、') + '。\n例如问“罪城通怎么用”或“PhoneUnlock 需要什么前置”。';
  }

  if (/现在|状态|总结|有什么|几个|已安装|清单|列表/.test(ql)) return listInstalled(12);

  // 语义兜底：按描述关键词匹配已安装 Mod
  const tokens = ql.split(/[\s,，。？?、；;:：]+/).filter(t => t.length >= 2);
  let best = null, bestScore = 0;
  for (const m of library) {
    const hay = ((m.name || '') + ' ' + (m.category || '') + ' ' + (m.summary || '') + ' ' + ((m.features || []).join(' '))).toLowerCase();
    let score = 0;
    for (const t of tokens) if (hay.includes(t)) score++;
    if (score > bestScore) { best = m; bestScore = score; }
  }
  if (best && bestScore >= 1) return describeMod(best);

  const hw = detectHardware();
  const missingCount = prereqs.filter(x => !x.ok).length;
  return [
    '这个问题我没匹配到具体 Mod 或命令，不过先给你当前本机情况：',
    '• 启动器：' + ((launchers && launchers.current && (launchers.current.displayVersion || launchers.current.label)) || ('VODKA ' + (cfg.vodkaVersion || '0.8.1'))) + '，已识别 ' + library.length + ' 个 Mod' + (prereqs.length ? '，前置环境' + (missingCount ? '缺 ' + missingCount + ' 项' : '完整') : '') + '。' + (hw.gpu ? ' 显卡：' + hw.gpu + '。' : ''),
    '你可以直接问得更具体些，例如：',
    '• “我 4060 适合用什么画质设置？”',
    '• “现在缺什么前置？”',
    '• “启动器排行里哪个适合 Windows？”',
    '• “罪城通怎么用 / 装在哪？”',
  ].join('\n');
}

module.exports = {
  TYPE_LABELS, KNOWN, FALLBACK_USAGE, cleanDoc, extractUrls, extractVersion, extractRequirements,
  extractVersionHints, analyzeDoc, knownForName, answerQuestion, isProbablyEnglish, detectHardware,
};