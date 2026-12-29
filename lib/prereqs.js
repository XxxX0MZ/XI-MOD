'use strict';
const path = require('path');
const fs = require('fs');
const U = require('./util');
const S = require('./store');

function findKaw(loaderDir) {
  if (!loaderDir) return '';
  const direct = [
    path.join(loaderDir, 'tools', '_incoming_phoneunlock_bili', 'unlock', 'PhoneUnlock-v1.0.0', 'installer', 'kaw.exe'),
    path.join(loaderDir, 'tools', 'kaw', 'kaw.exe'),
    path.join(loaderDir, 'kaw.exe'),
  ];
  for (const p of direct) if (U.isFile(p)) return p;
  try {
    const toolsDir = path.join(loaderDir, 'tools');
    const stack = [{ d: toolsDir, depth: 0 }];
    while (stack.length) {
      const { d, depth } = stack.pop();
      let ents; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
      for (const e of ents) {
        if (e.isFile() && /^kaw\.exe$/i.test(e.name)) return path.join(d, e.name);
        if (e.isDirectory() && depth < 5) stack.push({ d: path.join(d, e.name), depth: depth + 1 });
      }
    }
  } catch {}
  return '';
}

function readBundle(loaderDir) {
  const b = U.readJson(path.join(loaderDir || '', 'vise-bundle.json'), null)
    || U.readJson(path.join(loaderDir || '', 'bin', 'vise-bundle.json'), null);
  return b && typeof b === 'object' ? b : {};
}
function readViseLogHead(loaderDir) {
  return U.readTextSafe(path.join(loaderDir, 'vise.log'), 5000).slice(0, 1500)
    || U.readTextSafe(path.join(loaderDir, 'bin', 'vise.log'), 5000).slice(0, 1500);
}

const fixes = {
  game: { type: 'settings', label: '去设置游戏目录', hint: '在设置中填写 GTA6 游戏目录后会自动重新检测。' },
  vodka: { type: 'open-url', label: '打开 VODKA 发布页', url: 'https://git.gtahub.st/skuza/vodka/releases/tag/v0.9.2', hint: '打开官方 / 社区发布页，下载后按说明安装到 VODKA 目录。' },
  vise: { type: 'open-url', label: '打开 VISE 下载页', url: 'https://gtavi-mods.net/downloads/vise/', hint: 'VISE 属于受保护核心组件，不会自动覆盖；打开下载页后手动安装。' },
  vicehook: { type: 'auto', label: '一键安装 ViceHook', url: 'https://github.com/0x000NULL/vicehook/releases/latest', hint: '从 GitHub 最新 Release 下载并安装 ViceHook.dll 到 mods\（自动备份旧文件）；失败时可打开原帖手动安装。' },
  vicerpf_mods: { type: 'open-url', label: '打开 VISE / vicerpf 页面', url: 'https://gtavi-mods.net/downloads/vise/', hint: 'vicerpf_mods.dll 随 VISE 套件分发；请先安装 VISE，再确认 mods\vicerpf_mods.dll 存在。' },
  phone_kit: { type: 'open-url', label: '搜索 phone-kit 下载页', url: 'https://libertycity.net/files/gta-6/?search=phone-kit', hint: 'phone-kit 是游戏内手机 App 宿主，请从原帖下载并安装到 plugins\phone-kit.asi。' },
  vise_luau: { type: 'open-url', label: '打开 VISE 下载页', url: 'https://gtavi-mods.net/downloads/vise/', hint: 'vise-luau.asi 随 VISE 套件提供；安装完整 VISE 后会自动检测到。' },
  kaw: { type: 'open-url', label: '搜索 KAW 安装器', url: 'https://libertycity.net/files/gta-6/?search=KAW', hint: '只有安装 .kawpak 武器包时才需要 kaw.exe；普通 Mod 可忽略。' },
};
async function runningProcesses() {
  const names = new Set();
  try {
    const r = await U.run('tasklist', ['/FO', 'CSV', '/NH'], { timeout: 8000 });
    const out = (r.stdout || '').toLowerCase();
    const watch = [
      'game_scarlett_master.exe', 'gta6.exe', 'playgta6.exe', 'gtavi.exe',
      'vodka.exe', 'vodka-launcher.exe', 'vodka-continued.exe', 'vodka-continued-launcher.exe', 'vodka-rdna.exe', 'vodka_rdna.exe',
      'larp.exe', 'larp-launcher.exe', 'larp-znver5.exe', 'larp-znver4.exe', 'larp_znver5.exe',
      'minixs.exe', 'minixs-launcher.exe', 'darner.exe', 'darnerlauncher.exe', 'victory.exe', 'victory-bogdy-launcher.exe', 'victory-launcher.exe', 'vi-launcher.exe',
    ];
    for (const w of watch) if (out.includes('"' + w + '"')) names.add(w);
  } catch {}
  return [...names];
}
function uniqueDirList(list) {
  const out = []; const seen = new Set();
  for (const d of list) {
    if (!d || !U.isDir(d)) continue;
    let k = '';
    try { k = fs.realpathSync(d).toLowerCase(); } catch { k = path.resolve(d).toLowerCase(); }
    if (seen.has(k)) continue;
    seen.add(k); out.push(d);
  }
  return out;
}

async function checkPrereqs(config) {
  const cfg = config || S.getConfig();
  const configuredLoaderDir = cfg.loaderDir || '';
  const gameDir = cfg.gameDir || '';
  const loaderExistsInit = !!configuredLoaderDir && U.isDir(configuredLoaderDir);

  // 启动环境不是写死的：先自动定位嵌套目录（如 D:\LarpMoreBetter-0.9.1\LarpMoreBetter-0.9.1），
  // 再按真实布局识别 VODKA / LMB / LarpCity / VIctory / VISE 独立版 / 通用目录。
  let adapterInfo = { adapter: 'none', label: '未识别', capabilities: {}, launcherVersion: '', viseVersion: '', disabled: {}, keyPaths: {} };
  let discovered = [];
  try {
    const LN = require('./launchers');
    adapterInfo = LN.detectAdapter(configuredLoaderDir) || adapterInfo;
    discovered = LN.discover(cfg) || [];
  } catch {}
  const loaderDir = adapterInfo.rootDir || configuredLoaderDir;
  const resolvedFrom = configuredLoaderDir && loaderDir && path.resolve(loaderDir).toLowerCase() !== path.resolve(configuredLoaderDir).toLowerCase() ? configuredLoaderDir : '';
  const L = (...p) => path.join(loaderDir, ...p);
  const LB = (...p) => path.join(loaderDir, 'bin', ...p);
  const loaderExists = !!loaderDir && U.isDir(loaderDir);
  const gameExists = !!gameDir && U.isDir(gameDir);
  const bundle = loaderExists ? readBundle(loaderDir) : {};
  const viseVer = String(adapterInfo.viseVersion || bundle.version || bundle.vise_version || (/version=([\d.]+)/i.exec(readViseLogHead(loaderDir)) || [])[1] || '').replace(/^v/i, '');
  const vicehookVer = adapterInfo.vicehookAbi || bundle.vicehook_abi || bundle.vicehookAbi || '';
  const kawPath = loaderExists ? ((adapterInfo.keyPaths && adapterInfo.keyPaths.kaw) || findKaw(loaderDir)) : '';
  const running = await runningProcesses();

  const caps = adapterInfo.capabilities || {};
  const disabled = adapterInfo.disabled || {};
  const keyPaths = adapterInfo.keyPaths || {};
  const has = (...rels) => rels.some(r => U.exists(L(r)));
  const pluginDirs = uniqueDirList([L('plugins'), LB('plugins')]);
  const modDirs = uniqueDirList([L('mods'), LB('mods')]);
  const firstPlugin = (...rels) => {
    for (const d of pluginDirs) { const p = path.join(d, ...rels); if (U.exists(p)) return p; }
    return '';
  };
  const firstMod = (...rels) => {
    for (const d of modDirs) { const p = path.join(d, ...rels); if (U.exists(p)) return p; }
    return '';
  };
  const firstAny = (...cands) => cands.find(p => p && U.exists(p)) || '';
  const launcherExe = String(adapterInfo.launcherExe || '');
  let adapter = adapterInfo.adapter || 'none';
  const hasVodka = loaderExists && (!!launcherExe || has('vodka.exe', 'vodka-launcher.exe', 'vodka-continued.exe', 'vodka-continued-launcher.exe', 'bin\\vodka.exe', 'bin\\vodka-launcher.exe'));
  const hasVise = loaderExists && (!!caps.vise || !!firstAny(L('vise_core.dll'), L('vise-bundle.json'), LB('vise_core.dll'), LB('vise-bundle.json'), firstPlugin('vise-menu.asi')));
  const hasViceHook = loaderExists && (!!caps.vicehook || !!firstAny(L('ViceHook.dll'), LB('ViceHook.dll'), firstMod('ViseLoader.dll'), firstMod('ViceHook.dll')));
  const hasGenericDirs = loaderExists && (pluginDirs.length > 0 || modDirs.length > 0 || has('scripts') || U.isDir(LB('scripts')));
  if (adapter === 'none' && loaderExists) adapter = hasVodka ? 'vodka' : (hasVise ? 'vise-standalone' : (hasGenericDirs ? 'generic' : 'none'));
  const isGeneric = adapter === 'generic';
  const isVise = adapter === 'vise-standalone';
  const isVodka = adapter === 'vodka';
  const isOtherLauncher = !isGeneric && !isVise && !isVodka && adapter !== 'none';
  const flexibleFramework = isGeneric || isOtherLauncher;
  const visePath = loaderExists ? (keyPaths.vise || firstAny(L('vise_core.dll'), LB('vise_core.dll'), L('vise-bundle.json'), LB('vise-bundle.json'), firstPlugin('vise-menu.asi'))) : '';
  const vicehookPath = loaderExists ? (keyPaths.vicehook || firstAny(L('ViceHook.dll'), LB('ViceHook.dll'), firstMod('ViseLoader.dll'), firstMod('ViceHook.dll'))) : '';
  const vicerpfPath = loaderExists ? (keyPaths.vicerpf || firstAny(firstMod('vicerpf_mods.dll'), L('mods', 'vicerpf_mods.dll'), LB('mods', 'vicerpf_mods.dll'))) : '';
  const phoneKitPath = loaderExists ? (keyPaths.phoneKit || firstAny(firstPlugin('phone-kit.asi'), firstPlugin('PhoneKit', 'phone-kit-host.exe'), L('plugins', 'phone-kit.asi'))) : '';
  const luauPath = loaderExists ? (keyPaths.luau || firstAny(firstPlugin('vise-luau.asi'))) : '';
  const mnkPath = loaderExists ? (keyPaths.mnk || firstAny(firstPlugin('vise-mnk.asi'))) : '';
  const hasPhoneKit = loaderExists && (!!caps.phone_kit || !!firstAny(firstPlugin('phone-kit.asi'), firstPlugin('PhoneKit', 'phone-kit-host.exe')));
  const hasLuau = loaderExists && (!!caps.luau || !!firstPlugin('vise-luau.asi'));
  const hasMnk = loaderExists && (!!caps.mnk || !!firstPlugin('vise-mnk.asi'));
  const hasVicerpf = loaderExists && (!!caps.vicerpf || !!firstAny(firstMod('vicerpf_mods.dll'), L('mods', 'vicerpf_mods.dll')));
  const runtimeOk = isVodka ? hasVodka : isVise ? hasVise : isGeneric ? hasGenericDirs : isOtherLauncher ? (!!launcherExe || hasGenericDirs || hasVise || hasVodka) : false;
  const runtimeName = isVodka ? 'VODKA 启动器' : isOtherLauncher ? (adapterInfo.launcherLabel || adapterInfo.label || 'GTA VI 启动器') : isVise ? 'VISE 独立运行环境' : isGeneric ? '通用 Mod 加载目录' : 'GTA VI 加载环境（未识别）';
  const runtimeShort = isVodka ? 'VODKA' : isOtherLauncher ? (adapterInfo.launcherShort || adapterInfo.launcherLabel || '启动器') : isVise ? 'VISE 独立' : isGeneric ? '通用加载' : '加载环境';
  const vodkaVer = String(adapterInfo.launcherVersion || cfg.vodkaVersion || (loaderExists ? '已连接' : '')).replace(/^v/i, '');
  const runtimeVer = isVodka ? vodkaVer : isVise ? (adapterInfo.launcherVersion || viseVer || '') : isGeneric ? String(adapterInfo.launcherVersion || '') : isOtherLauncher ? String(adapterInfo.launcherVersion || '') : '';
  const resolvedNote = resolvedFrom ? `（已在父目录中自动定位到 ${loaderDir}）` : '';
  const visePluginNote = Array.isArray(adapterInfo.visePlugins) && adapterInfo.visePlugins.length ? ' · 活跃组件：' + adapterInfo.visePlugins.join(' / ') : '';
  const disText = p => p ? ('已找到但被禁用：' + p) : '';

  const runtimeDetail = !loaderExists
    ? '尚未找到加载器目录。请在「路径与适配」选择 VODKA / LMB / LarpCity / VIctory / VISE 文件夹（或含 mods、plugins 的目录）。'
    : isVodka ? (runtimeOk ? ('已安装 · ' + (vodkaVer || '版本未知') + '（当前启动环境：VODKA + VISE）' + resolvedNote) : '未找到可启动的 VODKA 程序' + resolvedNote)
    : isOtherLauncher ? (runtimeOk ? ('已安装 · ' + runtimeName + (runtimeVer ? ' ' + runtimeVer : '') + (launcherExe ? ' · 启动程序 ' + path.basename(launcherExe) + (Array.isArray(adapterInfo.launchArgs) && adapterInfo.launchArgs.length ? ' ' + adapterInfo.launchArgs.join(' ') : '') : ' · 未找到启动 exe（仍可管理 Mod，可在「路径与适配」指定启动 exe）') + resolvedNote) : '未检测到可用的启动程序或 Mod 目录' + resolvedNote)
    : isVise ? (runtimeOk ? ('VISE 独立环境' + (viseVer ? ' · VISE ' + viseVer : '') + '（不依赖 VODKA，可直接管理 VISE 插件 / Luau / phone-kit）' + resolvedNote) : '未检测到 VISE 独立环境核心文件' + resolvedNote)
    : isGeneric ? (runtimeOk ? ('通用 Mod 目录（plugins / scripts / mods）' + (runtimeVer ? ' · ' + runtimeVer : '') + '；没有 VISE 时只能管理普通 ASI/DLL Mod' + resolvedNote) : '未发现 plugins / scripts / mods 目录' + resolvedNote)
    : '当前启动器目录未识别到 VODKA / LMB / LarpCity / VIctory / VISE 独立版 / 通用 Mod 目录，请到设置确认或切换启动器目录';
  const runtimeFix = !runtimeOk ? (isVise
    ? { type: 'open-url', label: '打开 VISE 下载页', url: 'https://gtavi-mods.net/downloads/vise/' }
    : isGeneric ? { type: 'settings', label: '去设置确认加载目录' }
    : { type: 'settings', label: '去设置启动器目录' }) : null;

  const items = [
    {
      id: 'game', name: 'GTA6 游戏目录', short: '游戏', group: 'base', kind: 'base', required: 'required', requiredLabel: '基础', count: false,
      ok: gameExists, version: gameExists ? '1.0.2.1' : '',
      path: gameDir || '未设置',
      detail: gameExists ? '已找到游戏目录' : '未找到 GTA6 游戏目录，请在设置中修改',
      description: '安装 Mod 的最终目标游戏。XI MOD 只读取游戏目录信息，不会把 Mod 散落到游戏根目录。',
      pillOk: '已定位', pillBad: '未设置',
    },
    {
      id: 'vodka', name: runtimeName, short: runtimeShort, group: 'dependency', kind: 'runtime', required: 'required', count: true,
      ok: runtimeOk, version: runtimeVer || (runtimeOk ? '' : '未检测到'),
      path: loaderDir || '未设置',
      detail: runtimeDetail,
      description: 'GTA VI 的 Mod 加载环境由当前设置的加载器目录（loaderDir）决定：App 会自动识别 VODKA、Vodka Continued（VODKA 继续）、Larp More Better（LMB）、LarpCity、VODKA-RDNA、MiniXS、VIctory、Darner、VISE 独立环境，或任意带 plugins / scripts / mods 结构的通用目录。若选择的是外层父目录，会自动下钻到真正含启动程序的版本子目录；换启动器后本页按新环境重新检测，只把当前环境真正需要的组件列为必需。',
      fix: runtimeFix,
    },
    {
      id: 'vise', name: isVise ? 'VISE 核心（独立环境自带）' : 'VISE 脚本与插件环境', short: 'VISE',
      group: 'dependency', kind: 'framework', required: flexibleFramework ? 'conditional' : 'required', count: !flexibleFramework,
      ok: hasVise, version: viseVer || (hasVise ? '已检测到' : '未检测到'),
      path: loaderExists ? visePath : '未设置',
      status: !hasVise && disabled.vise ? 'warn' : undefined,
      detail: hasVise ? ('已安装' + (viseVer ? ' · ' + viseVer : '') + visePluginNote) : (disabled.vise ? (disText(disabled.vise) + '；启用后才能加载 VISE 插件 / Luau / phone-kit') : (flexibleFramework ? '当前启动器不强制 VISE；只有安装 VISE 插件 / phone-kit 时再装' : (loaderExists ? '未检测到 vise_core.dll / vise-bundle.json' : '尚未设置加载器目录；在「路径与适配」选择加载器文件夹后检测'))),
      description: '提供 VISE 插件、Luau 脚本和 phone-kit 运行环境。使用 VODKA 或 VISE 独立版时属于核心前置；使用纯通用 ASI/DLL 目录时按 Mod 类型可选。',
      fix: fixes.vise,
    },
    {
      id: 'vicehook', name: 'ViceHook 加载层', short: 'ViceHook', group: 'dependency', kind: 'loader', required: flexibleFramework ? 'conditional' : 'required', count: !flexibleFramework,
      ok: hasViceHook, version: vicehookVer || '',
      path: loaderExists ? vicehookPath : '未设置',
      status: !hasViceHook && disabled.vicehook ? 'warn' : undefined,
      detail: hasViceHook ? ('已安装' + (vicehookVer ? ' · ABI ' + vicehookVer : '')) : (disabled.vicehook ? (disText(disabled.vicehook) + '；启用后才能加载 ASI / VISE 插件') : (flexibleFramework ? '当前启动器未检测到 ViceHook；普通 ASI/DLL Mod 可用当前启动器自带的加载器，VISE 插件才需要它' : '加载器目录中未找到 ViceHook.dll 或 mods\\ViseLoader.dll')),
      description: '负责加载 .asi 插件和 Lua 脚本；普通 ASI/DLL Mod 与 VISE 插件通常都需要它。使用其他启动器时按 Mod 类型按需。',
      fix: fixes.vicehook,
    },
    {
      id: 'vicerpf_mods', name: 'vicerpf_mods.dll（RPF 影子挂载）', short: 'vicerpf', group: 'dependency', kind: 'framework', required: 'conditional', count: false,
      ok: hasVicerpf,
      version: hasVicerpf ? '已启用' : '', path: loaderExists ? (vicerpfPath || (disabled.vicerpf_mods || '未检测到')) : '未设置',
      status: !hasVicerpf && disabled.vicerpf_mods ? 'warn' : undefined,
      detail: hasVicerpf ? '已安装' : (disabled.vicerpf_mods ? (disText(disabled.vicerpf_mods) + '；启用后才能挂载 RPF 类 Mod') : '未检测到 mods\\vicerpf_mods.dll'),
      description: '把 mods\\rpf 下的 RPF 文件挂载进游戏，用于替换 data.rpf / textures.rpf 等容器；只有 RPF 类 Mod 需要。',
      fix: fixes.vicerpf_mods,
    },
    {
      id: 'phone_kit', name: 'phone-kit 手机宿主', short: 'phone-kit', group: 'dependency', kind: 'framework', required: 'conditional', count: false,
      ok: hasPhoneKit,
      version: hasPhoneKit ? '已启用' : '',
      path: loaderExists ? (phoneKitPath || (disabled.phone_kit || '未检测到')) : '未设置',
      status: !hasPhoneKit && disabled.phone_kit ? 'warn' : undefined,
      detail: hasPhoneKit ? '已安装' : (disabled.phone_kit ? (disText(disabled.phone_kit) + '；启用后才能运行 phone-kit App') : '未检测到 phone-kit.asi'),
      description: '游戏内手机 App 的运行宿主；只有 phone-kit App 类 Mod 需要，需要安装到 scripts\\phone_kit\\apps 下。',
      fix: fixes.phone_kit,
    },
    {
      id: 'vise_luau', name: 'VISE Luau 脚本支持', short: 'Luau', group: 'dependency', kind: 'framework', required: 'conditional', count: false,
      ok: hasLuau,
      version: hasLuau ? '已启用' : '', path: loaderExists ? (luauPath || (disabled.vise_luau || '未检测到')) : '未设置',
      status: !hasLuau && disabled.vise_luau ? 'warn' : undefined,
      detail: hasLuau ? '已安装（vise-luau.asi）' : (disabled.vise_luau ? (disText(disabled.vise_luau) + '；启用后才能执行 .luau 脚本') : '未检测到 plugins\\vise-luau.asi'),
      description: '让 VISE 执行 scripts 目录下的 .luau 脚本；只有 .luau 脚本类 Mod 需要。',
      fix: fixes.vise_luau,
    },
    {
      id: 'vise_mnk', name: 'VISE 键鼠菜单组件', short: 'vise-mnk', group: 'dependency', kind: 'framework', required: 'conditional', count: false,
      ok: hasMnk,
      version: hasMnk ? '已启用' : '',
      path: loaderExists ? (mnkPath || (disabled.vise_mnk || '未检测到')) : '未设置',
      status: !hasMnk && disabled.vise_mnk ? 'warn' : undefined,
      pill: hasMnk ? '正常' : (disabled.vise_mnk ? '已禁用' : '按需'),
      detail: hasMnk ? '已启用 · VISE 菜单键鼠操作组件' : (disabled.vise_mnk ? (disText(disabled.vise_mnk) + '；启用后 VISE 菜单键鼠操作才可用') : '未检测到（不使用 VISE 键鼠菜单可忽略）'),
      description: 'VISE 菜单的键盘 / 鼠标操作组件（vise-mnk.asi），位于 plugins 目录；被改名成 .disabled 或放进禁用目录后不会加载，菜单可能只能用手柄或无法正常操作。',
    },
    {
      id: 'kaw', name: 'KAW 武器包安装器', short: 'KAW', group: 'dependency', kind: 'tool', required: 'optional', count: false,
      ok: !!kawPath, version: '',
      path: kawPath || '未找到 kaw.exe',
      detail: kawPath ? '已找到 kaw.exe' : '未找到 kaw.exe（只有安装 .kawpak 时才需要）',
      description: '用于把 .kawpak 附加武器包写入游戏 RPF；普通 .asi/.luau 插件不需要它。',
      fix: fixes.kaw,
    },
  ];

  // 记录其它已发现的可切换启动环境（同级的 vodka/vise/loader 目录也会被自动发现）
  const otherEnvs = discovered.filter(d => path.resolve(d.path || '') !== path.resolve(loaderDir || ''));
  const envDesc = otherEnvs.length
    ? otherEnvs.slice(0, 5).map(d => `${d.label || d.adapter || '加载环境'}${d.launcherVersion ? ' ' + d.launcherVersion : ''}（${d.path}）`).join('、')
    : '暂未在同级发现其它加载器目录；安装 VISE 独立版或指向任意通用 plugins/mods/scripts 目录后即可切换';
  items.push({
    id: 'launcher-switch', name: '多启动器环境切换', short: '多启动器', group: 'note', kind: 'note', required: 'none', requiredLabel: '说明', status: 'info', pill: '可切换', count: false,
    ok: true, version: '', path: '',
    detail: `当前使用：${runtimeName}${runtimeVer ? ' ' + runtimeVer : ''}${resolvedFrom ? ' · 已自动定位子目录' : ''}${otherEnvs.length ? ' · 本机另发现 ' + otherEnvs.length + ' 个可切换环境' : ''}`,
    description: `在设置里修改加载器目录即可切换，前置检测会按新环境实时重算：VODKA 环境检测 VODKA + VISE + ViceHook；VISE 独立环境不要求 VODKA；通用目录只要求 plugins/scripts/mods。本机另发现：${envDesc}。`,
  });

  items.forEach(it => { if (!it.fix && fixes[it.id]) it.fix = fixes[it.id]; });

  const runtime = {
    loaderDir, configuredLoaderDir, rootDir: loaderDir, resolvedFrom, gameDir, loaderExists, gameExists, running, busy: running.length > 0,
    adapter, adapterLabel: runtimeName, capabilities: caps, visePlugins: adapterInfo.visePlugins || [],
    launcherExe, launcherLabel: adapterInfo.launcherLabel || '', launchArgs: Array.isArray(adapterInfo.launchArgs) ? adapterInfo.launchArgs : [],
    discovered: discovered.map(d => ({ path: d.path, adapter: d.adapter, label: d.label, launcherVersion: d.launcherVersion || '', viseVersion: d.viseVersion || '' })),
    vodkaVersion: isVodka ? (vodkaVer || '') : '', viseVersion: viseVer || '', vicehookVersion: vicehookVer || '',
    kawPath, disabled, paths: { game: gameDir, loader: loaderDir, configuredLoader: configuredLoaderDir },
  };
  return { runtime, items };
}

function requiredForType(type) {
  switch (type) {
    case 'phone_kit_app': return ['vise', 'phone_kit'];
    case 'vise_plugin': return ['vise', 'vicehook'];
    case 'mixed_plugin': return ['vise', 'vicehook', 'vise_luau'];
    case 'asi_dll': return ['vodka', 'vicehook'];
    case 'luau_script': return ['vise', 'vise_luau'];
    case 'rpf_override': return ['vodka', 'vicerpf_mods'];
    case 'kaw_package': return ['vodka', 'kaw'];
    case 'installer_package': return ['vodka', 'vicehook'];
    default: return ['vodka', 'vise'];
  }
}

function evaluateRequirements(ids, prereqResult) {
  const uniq = [...new Set(ids || [])];
  const byId = new Map((prereqResult.items || []).map(i => [i.id, i]));
  return uniq.map(id => {
    const it = byId.get(id);
    return {
      id,
      name: it ? it.name : id,
      short: it ? it.short : id,
      ok: !!(it && it.ok),
      detail: it ? it.detail : '未检测',
      version: it ? (it.version || '') : '',
      path: it ? (it.path || '') : '',
      fix: it && it.fix ? it.fix : null,
    };
  });
}

module.exports = { checkPrereqs, requiredForType, evaluateRequirements, findKaw, runningProcesses, fixes };