'use strict';
/**
 * XI MOD 2.3.3 · 真实游戏前置检测
 * 不做“万能加载器”占位：按游戏知识库 + 引擎识别 + 真实文件探测，
 * 区分必需 / 按 Mod 类型 / 可选 / 无需 / 在线反作弊不支持。
 */
const fs = require('fs');
const path = require('path');
const os = require('os');

function isFile(p) { try { return !!p && fs.statSync(p).isFile(); } catch { return false; } }
function isDir(p) { try { return !!p && fs.statSync(p).isDirectory(); } catch { return false; } }
function exists(p) { try { return !!p && fs.existsSync(p); } catch { return false; } }
function readText(p, max) { try { return fs.readFileSync(p, 'utf8').slice(0, max || 4000); } catch { return ''; } }
function expand(s) { return String(s || '').replace(/%([^%]+)%/g, (_, k) => process.env[k] || process.env[k.toUpperCase()] || ''); }

function makeCtx(game, adapter) {
  adapter = adapter || {};
  const gameDir = adapter.gameDir && isDir(adapter.gameDir) ? path.resolve(adapter.gameDir) : (adapter.gameDir || '');
  const exePath = adapter.exePath || '';
  let exeDir = exePath ? path.dirname(exePath) : gameDir;
  if (exePath && !isDir(exeDir)) exeDir = gameDir;
  const home = process.env.USERPROFILE || os.homedir();
  const bases = {
    gameDir,
    game: gameDir,
    exeDir,
    exe: exeDir,
    loaderDir: adapter.loaderDir || '',
    loader: adapter.loaderDir || '',
    appdata: process.env.APPDATA || path.join(home, 'AppData', 'Roaming'),
    localappdata: process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'),
    userprofile: home,
    docs: path.join(home, 'Documents'),
  };
  return { game: game || {}, adapter, gameDir, exePath, exeDir, installed: !!gameDir && isDir(gameDir), bases };
}

function specPath(ctx, spec) {
  if (!spec) return '';
  if (typeof spec === 'string') {
    let s = expand(spec);
    if (!s) return '';
    if (/^[A-Za-z]:[\\/]/.test(s) || s.startsWith('/')) return path.resolve(s);
    return path.join(ctx.gameDir || '', s);
  }
  if (spec.abs) return path.resolve(expand(spec.abs));
  const map = { game: 'gameDir', gameDir: 'gameDir', exe: 'exeDir', exeDir: 'exeDir', loader: 'loaderDir', loaderDir: 'loaderDir', appdata: 'appdata', localappdata: 'localappdata', userprofile: 'userprofile', docs: 'docs' };
  const base = ctx.bases[map[spec.base || 'game']] || ctx.gameDir || '';
  if (!base) return '';
  const rel = expand(spec.rel || '');
  return rel ? path.join(base, rel) : base;
}
function probeOne(ctx, spec) {
  const p = specPath(ctx, spec);
  if (!p) return '';
  const type = typeof spec === 'object' && spec.type;
  if (type === 'dir') return isDir(p) ? p : '';
  if (type === 'file') return isFile(p) ? p : '';
  return exists(p) ? p : '';
}
function runProbe(ctx, probe) {
  const specs = Array.isArray(probe.specs) ? probe.specs : [probe];
  const matches = [];
  const candidates = [];
  for (const s of specs) {
    const p = specPath(ctx, s);
    if (p) candidates.push(p);
    const f = probeOne(ctx, s);
    if (f) matches.push(f);
  }
  const mode = probe.mode || 'any';
  const ok = mode === 'all' ? (specs.length > 0 && matches.length >= specs.length) : matches.length > 0;
  return { ok, matches, path: matches[0] || candidates[0] || '', candidates, label: probe.label || '' };
}

const REQ_LABEL = { required: '必需', conditional: '按 Mod 类型', optional: '可选', none: '无需', blocked: '不支持' };

function decorate(def, state, ctx) {
  const required = state.required || def.required || 'conditional';
  const kind = def.kind || 'loader';
  const group = def.group || (kind === 'base' ? 'base' : kind === 'note' ? 'note' : kind === 'location' ? 'location' : 'dependency');
  const blocked = required === 'blocked';
  const ok = blocked ? false : !!state.ok;
  let status = def.status || state.status || '';
  if (!status) {
    if (blocked) status = 'blocked';
    else if (ok) status = 'ok';
    else if (required === 'required') status = 'missing';
    else if (required === 'conditional' || required === 'optional') status = 'optional';
    else if (kind === 'location') status = 'location';
    else status = 'info';
  }
  if (status === 'blocked') status = 'blocked';
  let tone = 'info';
  if (status === 'blocked') tone = 'fail';
  else if (status === 'warn') tone = 'warn';
  else if (status === 'info' || status === 'location') tone = 'info';
  else if (ok) tone = 'ok';
  else if (required === 'required') tone = 'fail';
  else if (required === 'conditional') tone = 'warn';
  else tone = 'info';
  let pill = def.pill || '';
  if (!pill) {
    if (blocked) pill = '不支持';
    else if (status === 'warn') pill = '需注意';
    else if (kind === 'location' || status === 'location') pill = ok ? (def.pillOk || '已创建') : (def.pillBad || '待创建');
    else if (status === 'info') pill = '说明';
    else if (kind === 'base') pill = ok ? (def.pillOk || '正常') : (def.pillBad || '未找到');
    else if (ok) pill = required === 'optional' ? '可选已装' : required === 'conditional' ? '已安装' : '正常';
    else if (required === 'required') pill = def.pillBad || '缺少';
    else if (required === 'conditional') pill = '按需安装';
    else if (required === 'optional') pill = '可选';
    else pill = '提示';
  }
  let fix = def.fix;
  if (typeof fix === 'function') { try { fix = fix(ctx); } catch { fix = null; } }
  if (blocked) fix = null;
  const count = group === 'dependency' && !blocked && (def.count === true || (def.count !== false && required === 'required'));
  return {
    id: def.id, name: def.name || def.short || def.id, short: def.short || def.name || def.id,
    kind, group, required, requiredLabel: def.requiredLabel || REQ_LABEL[required] || required,
    count, ok, status, tone, pill,
    version: state.version || '', path: state.path || '', detail: state.detail || '',
    description: def.description || '', installTo: typeof def.installTo === 'function' ? def.installTo(ctx) : (def.installTo || ''),
    fix: fix || null,
  };
}

function evaluateDef(ctx, def) {
  if (def.static) {
    const ok = def.ok !== false;
    const detail = typeof def.detail === 'function' ? def.detail(ctx, { ok }) : (def.detail || def.description || '');
    return decorate(def, { ok, status: def.status, path: typeof def.path === 'function' ? def.path(ctx) : def.path, version: def.version || '', detail }, ctx);
  }
  if (typeof def.check === 'function') {
    let r; try { r = def.check(ctx) || {}; } catch (e) { r = { ok: false, detail: '检测失败：' + e.message }; }
    const found = r.found ? (Array.isArray(r.found) ? r.found : [r.found]) : [];
    const detail = r.detail || (r.ok ? (def.okDetail || def.description || '') : (def.missingDetail || def.description || ''));
    return decorate(def, { ok: !!r.ok, status: r.status || def.status, path: r.path || found[0] || (typeof def.path === 'function' ? def.path(ctx) : def.path) || '', version: r.version || '', detail }, ctx);
  }
  const probes = (def.probes || []).map(p => runProbe(ctx, p));
  const matchAll = def.matchAll === true;
  let ok = matchAll ? (probes.length > 0 && probes.every(p => p.ok)) : probes.some(p => p.ok);
  if (def.forceOk) ok = true;
  const found = [];
  probes.forEach(p => { if (p.ok) p.matches.forEach(m => { if (!found.includes(m)) found.push(m); }); });
  let detail = '';
  if (typeof def.detail === 'function') detail = def.detail(ctx, { ok, probes, found });
  else detail = ok ? (def.okDetail || def.detailOk || def.description || '') : (def.missingDetail || def.description || '');
  let version = '';
  if (ok && typeof def.version === 'function') { try { version = def.version(ctx, { probes, found }) || ''; } catch {} }
  else if (ok && def.version) version = String(def.version);
  let p = found[0] || probes.map(x => x.path).find(Boolean) || '';
  if (typeof def.path === 'function') p = def.path(ctx) || p;
  const blockedDef = def.required === 'blocked';
  return decorate(def, { ok: blockedDef ? false : ok, status: blockedDef ? 'blocked' : def.status, path: p, version, detail }, ctx);
}

function makeSummary(items) {
  const counted = items.filter(i => i.group === 'dependency' && i.count && i.required !== 'blocked');
  const requiredItems = counted.filter(i => i.required === 'required');
  const condCounted = counted.filter(i => i.required === 'conditional');
  const blocked = items.filter(i => i.required === 'blocked' || i.status === 'blocked');
  return {
    checkedTotal: counted.length,
    checkedOk: counted.filter(i => i.ok).length,
    requiredTotal: requiredItems.length,
    requiredOk: requiredItems.filter(i => i.ok).length,
    requiredMissing: requiredItems.filter(i => !i.ok).length,
    conditionalCounted: condCounted.length,
    hasBlocked: blocked.length > 0,
    blockedCount: blocked.length,
  };
}

function profileModLocations(ctx, profile) {
  let list = profile && profile.modLocations;
  if (typeof list === 'function') { try { list = list(ctx); } catch { list = []; } }
  if (!Array.isArray(list) || !list.length) list = (ctx.adapter.modDirs || []).map(p => ({ abs: p, type: 'dir' }));
  return list;
}

function baseItems(ctx, profile) {
  const game = ctx.game || {};
  const short = game.short || game.name || '游戏';
  const items = [];
  const gameOk = ctx.installed;
  items.push(decorate({
    id: 'game', name: `${short} 游戏目录`, short: '游戏目录', kind: 'base', group: 'base', required: 'required', requiredLabel: '基础',
    description: '游戏安装根目录；前置检测、Mod 目录和存档定位都以它为基准。',
    pillOk: '已定位', pillBad: '未设置',
    fix: gameOk ? null : { type: 'settings', label: '去适配器设置目录' },
  }, { ok: gameOk, path: ctx.gameDir || '', detail: gameOk ? '已找到游戏安装目录' : '尚未指定或未找到游戏目录，请到适配器确认路径' }, ctx));
  const exeOk = !!ctx.exePath && isFile(ctx.exePath);
  items.push(decorate({
    id: 'exe', name: '游戏可执行文件', short: 'EXE', kind: 'base', group: 'base', required: 'required', requiredLabel: '基础',
    description: '用于 App 内直接启动游戏，并用来判断可执行文件所在目录（部分加载器必须与 exe 同级）。',
    pillOk: '已定位', pillBad: '未找到',
  }, { ok: exeOk, path: ctx.exePath || '', detail: exeOk ? '已定位启动文件' : '尚未定位可执行文件，可在适配器手动指定' }, ctx));
  if (profile && profile.online) return items;
  const locations = profileModLocations(ctx, profile);
  const existing = [];
  const expected = [];
  for (const spec of locations) {
    const p = specPath(ctx, spec);
    if (p) { expected.push(p); if (isDir(p) && !existing.includes(p)) existing.push(p); }
  }
  const modOk = existing.length > 0;
  items.push(decorate({
    id: 'moddir', name: 'Mod 放置目录', short: 'Mod目录', kind: 'location', group: 'location', required: 'none', requiredLabel: '位置',
    description: profile && profile.modHint ? profile.modHint : '实际加载 Mod 的目录；不同格式/加载器的位置可能不同，首次导入时会自动创建对应目录。',
    installTo: expected.join(' ; '), pillOk: '已创建', pillBad: '待创建',
    fix: modOk ? null : { type: 'calibrate', label: '按需精校' },
  }, { ok: modOk, path: existing.join(' ; ') || expected[0] || '', detail: modOk ? `已发现 ${existing.length} 个真实存在的 Mod 目录` : '尚未创建 Mod 目录；导入第一个 Mod 时按格式自动创建或按右侧说明放置' }, ctx));
  const saves = (ctx.adapter.saveDirs || []).filter(isDir);
  const savesWarn = ctx.game && ctx.game.id === 'gta6'
    ? '未找到含存档文件的目录；可先运行游戏生成存档，或到路径与适配粘贴实际路径（如 E:\\vodka\\data\\<账号ID>\\saves）'
    : '尚未定位存档路径，可在适配器或精校中指定';
  items.push(decorate({
    id: 'saves', name: '存档目录', short: '存档', kind: 'base', group: 'base', required: 'required', requiredLabel: '基础',
    description: '用于存档备份与回滚；未找到不影响 Mod 加载。', pillOk: '已定位', pillBad: '未设置',
    fix: saves.length ? null : { type: 'go-tab', tab: 'adapter', label: '去路径与适配' },
  }, { ok: saves.length > 0, path: saves.join(' ; ') || '未找到', detail: saves.length ? `已定位 ${saves.length} 个存档路径` : savesWarn }, ctx));
  return items;
}

/* ------------------------- 版本读取辅助 ------------------------- */
function readUeVersion(ctx) {
  const cands = [
    { base: 'gameDir', rel: 'Engine\\Build\\Build.version' },
    { base: 'exeDir', rel: 'Engine\\Build\\Build.version' },
    { base: 'gameDir', rel: 'ProjectPBZ\\..\\Engine\\Build\\Build.version' },
    { base: 'gameDir', rel: 'PBZ\\Engine\\Build\\Build.version' },
    { base: 'gameDir', rel: '..\\Engine\\Build\\Build.version' },
  ];
  for (const s of cands) {
    const p = specPath(ctx, s);
    if (!p || !isFile(p)) continue;
    try {
      const j = JSON.parse(readText(p, 4000));
      const a = [j.MajorVersion, j.MinorVersion, j.PatchVersion].filter(x => x !== undefined && x !== null);
      if (a.length >= 2) return a.join('.');
    } catch {}
  }
  return '';
}
function readUe4ssVersion(ctx) {
  const cands = [
    { base: 'exeDir', rel: 'ue4ss\\UE4SS.log' },
    { base: 'gameDir', rel: 'platform\\steam\\ue4ss\\UE4SS.log' },
    { base: 'gameDir', rel: 'ue4ss\\UE4SS.log' },
  ];
  for (const s of cands) {
    const p = specPath(ctx, s);
    if (!p || !isFile(p)) continue;
    const text = readText(p, 8000);
    const m = /UE4SS[^\d\n]{0,50}v?(\d+\.\d+(?:\.\d+)?)/i.exec(text);
    if (m) return m[1];
  }
  return '';
}
function ue4ssProbes(exeRelPrefix) {
  const exeSpec = (rel) => [{ base: 'exeDir', rel, type: rel === 'dwmapi.dll' ? 'file' : undefined }, { base: 'gameDir', rel: (exeRelPrefix ? exeRelPrefix + '\\' : '') + rel, type: rel === 'dwmapi.dll' ? 'file' : undefined }];
  return [
    { label: 'dwmapi.dll', specs: [{ base: 'exeDir', rel: 'dwmapi.dll', type: 'file' }, ...(exeRelPrefix ? [{ base: 'gameDir', rel: exeRelPrefix + '\\dwmapi.dll', type: 'file' }] : [])] },
    { label: 'ue4ss 目录', specs: [{ base: 'exeDir', rel: 'ue4ss', type: 'dir' }, ...(exeRelPrefix ? [{ base: 'gameDir', rel: exeRelPrefix + '\\ue4ss', type: 'dir' }] : [])] },
  ];
}

/* ------------------------- 游戏知识库 ------------------------- */
function onlineProfile(label, engine, acPaths) {
  return {
    online: true,
    title: `${label} · 前置知识`,
    engine,
    summary: `${label} 是带反作弊的在线竞技游戏，官方不支持 Mod / 注入 / 改文件，本页只检测并提示风险。`,
    modLocations: [],
    requirements: [{
      id: 'blocked-anticheat', name: '在线反作弊保护 · 不支持 Mod', short: '反作弊', kind: 'anti-cheat', required: 'blocked',
      probes: acPaths.map(rel => ({ specs: [{ base: 'gameDir', rel, type: 'dir' }, { base: 'gameDir', rel: rel + '.exe', type: 'file' }] })),
      detail: (ctx, r) => {
        const found = r.probes.flatMap(p => p.matches).filter(Boolean);
        return found.length ? `检测到反作弊组件：${[...new Set(found)].join(' ; ')}。请勿注入或修改游戏文件。` : '反作弊通常由启动器（Steam / EA / Riot / Tencent）安装；该游戏不支持 Mod，请勿注入或修改。';
      },
      description: '这类在线多人游戏受 Easy Anti-Cheat / BattlEye / ACE 等保护。使用 Mod、注入器或修改游戏文件可能导致封号，XI MOD 不会为它安装前置或导入 Mod。',
    }],
  };
}

const PROFILES = {
  stardew: {
    title: '星露谷物语 · 前置知识',
    engine: 'MonoGame / .NET（SMAPI 注入）',
    summary: '星露谷的所有 Mod 都通过 SMAPI 加载；没有 SMAPI，Mods 文件夹里的 Mod 不会生效。',
    modHint: 'SMAPI 的 Mod 统一放在游戏根目录的 Mods 文件夹。',
    modLocations: ['Mods'],
    requirements: [{
      id: 'smapi', name: 'SMAPI 模组加载器', short: 'SMAPI', kind: 'loader', required: 'required',
      probes: [{ specs: [{ base: 'gameDir', rel: 'StardewModdingAPI.exe', type: 'file' }, { base: 'gameDir', rel: 'StardewModdingAPI.dll', type: 'file' }] }],
      description: '星露谷物语 Mod 的必需加载器：它会注入游戏并读取 Mods 文件夹；启动时应运行 SMAPI，而不是原版启动器。',
      okDetail: '已检测到 SMAPI；请通过 StardewModdingAPI.exe 启动游戏',
      missingDetail: '未检测到 SMAPI：请先安装到游戏根目录并运行一次 install on Windows.bat',
      installTo: '游戏根目录（Stardew Valley 文件夹）',
      fix: { type: 'open-url', label: '打开 SMAPI 官网', url: 'https://smapi.io/' },
    }],
  },

  balatro: {
    title: 'Balatro · 前置知识',
    engine: 'LÖVE 2D（Lovely 注入）',
    summary: 'Balatro 的 Mod 需要 Lovely 注入器；大量内容 Mod 还依赖 Steamodded 框架，Mod 本体放在 %APPDATA%\\Balatro\\Mods。',
    modHint: 'Mod 放在 %APPDATA%\\Balatro\\Mods；Steamodded 框架解压到该目录内的 steamodded 文件夹。',
    modLocations: [{ base: 'appdata', rel: 'Balatro\\Mods', type: 'dir' }],
    requirements: [
      {
        id: 'lovely', name: 'Lovely 注入加载器', short: 'Lovely', kind: 'loader', required: 'required',
        probes: [{ specs: [{ base: 'exeDir', rel: 'version.dll', type: 'file' }, { base: 'exeDir', rel: 'lovely', type: 'dir' }, { base: 'gameDir', rel: 'version.dll', type: 'file' }] }],
        description: 'Lovely 是 Balatro 运行时 Mod 加载器（Steam / GOG 都需要），安装后 version.dll 与 lovely 文件夹会出现在 Balatro.exe 同目录。',
        okDetail: '已检测到 Lovely（Balatro.exe 同目录）',
        missingDetail: '未检测到 Lovely：请把 Lovely Injector 解压到 Balatro.exe 同目录',
        installTo: 'Balatro.exe 同目录',
        fix: { type: 'open-url', label: '打开 Lovely 发布页', url: 'https://github.com/ethangreen-dev/lovely-injector/releases' },
      },
      {
        id: 'steamodded', name: 'Steamodded 框架（大量 Mod 依赖）', short: 'Steamodded', kind: 'framework', required: 'conditional',
        probes: [{ specs: [{ base: 'appdata', rel: 'Balatro\\Mods\\steamodded', type: 'dir' }, { base: 'appdata', rel: 'Balatro\\Mods\\smods', type: 'dir' }, { base: 'appdata', rel: 'Balatro\\Mods\\Steamodded', type: 'dir' }] }],
        description: 'Steamodded（smods）是 Balatro 最常见的 Mod 框架；内容型/卡牌/小丑 Mod 通常同时要求 Lovely + Steamodded，纯 Lovely 原生 Mod 可不需要。',
        okDetail: '已检测到 Steamodded 框架',
        missingDetail: '未检测到 Steamodded（只影响依赖它的 Mod；按 Mod 说明安装到 %APPDATA%\\Balatro\\Mods）',
        installTo: '%APPDATA%\\Balatro\\Mods\\steamodded',
        fix: { type: 'open-url', label: '打开 Steamodded 发布页', url: 'https://github.com/Steamodded/smods' },
      },
    ],
  },

  phantom_blade_zero: {
    title: '影之刃零 · 前置知识',
    engine: 'Unreal Engine 5.7.4（加载器名称仍叫 UE4SS）',
    summary: '纯 .pak 资源 Mod 直接放 ProjectPBZ\\Content\\Paks\\~mods，无需加载器；Lua / C++ / Blueprint(LogicMods) Mod 需要影之刃零专用 UE4SS（dwmapi.dll + ue4ss 文件夹放在 PBZ.exe 同目录 platform\\steam）；部分 Mod 另需 PBZModLoader。',
    modHint: 'PAK → ProjectPBZ\\Content\\Paks\\~mods；Blueprint → ProjectPBZ\\Content\\Paks\\LogicMods；Lua → platform\\steam\\ue4ss\\Mods。',
    modLocations: [
      { base: 'gameDir', rel: 'ProjectPBZ\\Content\\Paks\\~mods', type: 'dir' },
      { base: 'gameDir', rel: 'ProjectPBZ\\Content\\Paks\\LogicMods', type: 'dir' },
      { base: 'exeDir', rel: 'ue4ss\\Mods', type: 'dir' },
      { base: 'gameDir', rel: 'platform\\steam\\ue4ss\\Mods', type: 'dir' },
    ],
    requirements: [
      {
        id: 'ue-runtime', name: '虚幻引擎运行环境（UE5）', short: 'UE 引擎', kind: 'runtime', required: 'required',
        probes: [{ specs: [
          { base: 'gameDir', rel: 'ProjectPBZ\\Content\\Paks', type: 'dir' },
          { base: 'gameDir', rel: 'PBZ\\ProjectPBZ\\Content\\Paks', type: 'dir' },
          { base: 'gameDir', rel: 'Engine', type: 'dir' },
          { base: 'gameDir', rel: 'PBZ\\Engine', type: 'dir' },
        ] }],
        version: (ctx) => readUeVersion(ctx),
        description: '影之刃零当前版本基于 Unreal Engine 5.7.4；引擎运行环境随游戏自带，不是要另装的组件。社区常说的“UE4 前置”实际指的是 UE4SS 加载器（名字带 UE4，但用于 UE4/UE5）。只有纯 .pak Mod 时不需要 UE4SS。',
        detail: (ctx, r) => r.ok ? `已识别 UE${r.version ? ' ' + r.version : ''} 资源结构（ProjectPBZ/Content/Paks）` : '未识别到 ProjectPBZ\\Content\\Paks：请确认游戏目录指向 PBZ 根目录',
        fix: { type: 'settings', label: '去适配器修正目录' },
      },
      {
        id: 'ue4ss', name: 'UE4SS 加载器（影之刃零专用配置版）', short: 'UE4SS', kind: 'loader', required: 'conditional', count: true,
        probes: ue4ssProbes('platform\\steam'), matchAll: true,
        version: (ctx) => readUe4ssVersion(ctx),
        description: 'Lua / C++ / Blueprint(LogicMods) Mod 需要 UE4SS；纯 .pak 资源 Mod 不需要。正确安装：PBZ.exe 同目录（platform\\steam）同时有 dwmapi.dll 与 ue4ss 文件夹；Lua Mod 放 ue4ss\\Mods，Blueprint Mod 放 ProjectPBZ\\Content\\Paks\\LogicMods。请使用适配当前游戏版本的影之刃零专用 UE4SS 配置包（通用版可能不加载 Mod）。',
        detail: (ctx, r) => {
          if (r.ok) return '已检测到 dwmapi.dll + ue4ss 文件夹（位于 PBZ.exe 同目录，位置正确）';
          const partial = r.probes.some(p => p.ok);
          if (partial) return '只检测到部分文件：' + r.probes.map(p => `${p.label || '组件'} ${p.ok ? '✓' : '✗'}`).join(' · ') + '；两者需同时放在 PBZ.exe 同目录';
          return '未在 PBZ.exe 同目录检测到 dwmapi.dll + ue4ss 文件夹（纯 .pak Mod 可不装；Lua / Blueprint Mod 需要）';
        },
        installTo: 'PBZ\\platform\\steam（与 PBZ.exe 同级）：dwmapi.dll + ue4ss\\',
        fix: { type: 'open-url', label: '打开 Nexus UE4SS 页面', url: 'https://www.nexusmods.com/phantombladezero/mods/13' },
      },
      {
        id: 'pbzmodloader', name: 'PBZModLoader（仅部分 Mod 需要）', short: 'PBZModLoader', kind: 'loader', required: 'optional',
        probes: [{ specs: [
          { base: 'exeDir', rel: 'PBZModLoader', type: 'dir' },
          { base: 'exeDir', rel: 'PBZModLoader.dll', type: 'file' },
          { base: 'exeDir', rel: 'PBZModLoader.asi', type: 'file' },
          { base: 'gameDir', rel: 'platform\\steam\\PBZModLoader', type: 'dir' },
        ] }],
        description: '少数影之刃零 Mod（例如 Boss Rush）使用 PBZModLoader 作为独立加载器，它和 UE4SS 不是同一个东西；只在 Mod 作者明确要求时安装。',
        okDetail: '已检测到 PBZModLoader',
        missingDetail: '未检测到 PBZModLoader（大多数 Mod 不需要；按 Mod 作者说明安装）',
        installTo: 'PBZ.exe 同目录（platform\\steam），按 Mod 说明',
        fix: { type: 'open-url', label: '查看影之刃零前置列表', url: 'https://www.xmodbox.com/zh-CN/games/phantom-blade-zero-5903/mods?sort=downloadCount' },
      },
    ],
  },

  wukong: {
    title: '黑神话：悟空 · 前置知识',
    engine: 'Unreal Engine 5',
    summary: '黑神话：悟空 的常见 Mod 是 .pak 资源包，直接放 b1\\Content\\Paks\\~mods，不需要先装加载器；只有 Lua / C++ / Blueprint 脚本类 Mod 才按作者说明安装对应 UE4SS/加载器。',
    modHint: '常见 .pak Mod 放 b1\\Content\\Paks\\~mods；Blueprint/LogicMods 与脚本 Mod 按作者说明分别放 LogicMods 或加载器目录。',
    modLocations: [
      { base: 'gameDir', rel: 'b1\\Content\\Paks\\~mods', type: 'dir' },
      { base: 'gameDir', rel: 'b1\\Content\\Paks\\LogicMods', type: 'dir' },
      { base: 'exeDir', rel: 'ue4ss\\Mods', type: 'dir' },
    ],
    requirements: [
      {
        id: 'ue-runtime', name: '虚幻引擎运行环境（UE5）', short: 'UE 引擎', kind: 'runtime', required: 'required',
        probes: [{ specs: [
          { base: 'gameDir', rel: 'b1\\Content\\Paks', type: 'dir' },
          { base: 'gameDir', rel: 'b1\\Binaries\\Win64\\b1-Win64-Shipping.exe', type: 'file' },
          { base: 'gameDir', rel: 'Engine', type: 'dir' },
        ] }],
        version: (ctx) => readUeVersion(ctx),
        description: '黑神话：悟空基于 Unreal Engine 5；引擎运行环境由游戏自带，无需单独安装。检测到 b1\\Content\\Paks 即说明 Pak Mod 所需资源结构正常。',
        detail: (ctx, r) => r.ok ? `已识别 UE${r.version ? ' ' + r.version : ''} 资源结构（b1\\Content\\Paks）` : '未识别到 b1\\Content\\Paks：请确认游戏目录指向黑神话：悟空根目录',
        fix: { type: 'settings', label: '去适配器修正目录' },
      },
      {
        id: 'ue4ss', name: 'UE4SS / 脚本 Mod 加载器（仅脚本类需要）', short: 'UE4SS', kind: 'loader', required: 'conditional',
        probes: ue4ssProbes('b1\\Binaries\\Win64'), matchAll: true,
        description: '只有 Lua / C++ / Blueprint(LogicMods) 脚本类 Mod 才需要；普通 .pak Mod 不需要先装它。需要时请按 Mod 作者给出的版本与安装位置安装，不要直接套用其他游戏的配置包。',
        detail: (ctx, r) => r.ok ? '已检测到 dwmapi.dll + ue4ss 文件夹' : '未检测到 UE4SS（纯 .pak Mod 不需要；脚本类 Mod 按作者说明安装）',
        installTo: 'b1\\Binaries\\Win64（可执行文件同目录）或按 Mod 作者说明',
        fix: { type: 'open-url', label: '打开 UE4SS 发布页', url: 'https://github.com/UE4SS-RE/RE-UE4SS/releases' },
      },
    ],
  },

  cyberpunk: {
    title: '赛博朋克 2077 · 前置知识',
    engine: 'REDengine 4（REDmod / 社区加载器）',
    summary: '2077 的 Mod 前置取决于 Mod 类型：CET（控制台/脚本）、RED4ext（原生插件基础）、REDscript（脚本编译）、ArchiveXL / TweakXL（资源与数据扩展）；纯 .archive 资源包可以不需要脚本加载器。',
    modHint: 'archive 类放 archive\\pc\\mod；CET Lua 放 bin\\x64\\plugins\\cyber_engine_tweaks\\mods；REDscript 放 r6\\scripts。',
    modLocations: ['archive\\pc\\mod', 'bin\\x64\\plugins\\cyber_engine_tweaks\\mods', 'r6\\scripts'],
    requirements: [
      {
        id: 'cet', name: 'Cyber Engine Tweaks（CET）', short: 'CET', kind: 'loader', required: 'conditional', count: true,
        probes: [{ specs: [{ base: 'gameDir', rel: 'bin\\x64\\plugins\\cyber_engine_tweaks\\dinput8.dll', type: 'file' }, { base: 'gameDir', rel: 'bin\\x64\\plugins\\cyber_engine_tweaks\\mods', type: 'dir' }] }],
        description: '很多脚本/控制台 Mod 需要 CET；它提供 Lua 运行环境和游戏内控制台。只有纯 .archive 外观 Mod 时可不装。',
        okDetail: '已检测到 CET', missingDetail: '未检测到 CET（按 Mod 说明安装；纯 archive Mod 可不需要）', installTo: '游戏根目录解压 bin 与 engine 文件夹',
        fix: { type: 'open-url', label: '打开 CET 页面', url: 'https://www.nexusmods.com/cyberpunk2077/mods/107' },
      },
      {
        id: 'red4ext', name: 'RED4ext 原生插件基础', short: 'RED4ext', kind: 'framework', required: 'conditional', count: true,
        probes: [{ specs: [{ base: 'gameDir', rel: 'red4ext\\RED4ext.dll', type: 'file' }] }],
        description: 'RED4ext 是大量原生插件（ArchiveXL、TweakXL、redscript 编译器等）的底层前置，装好后位于游戏根目录 red4ext\\RED4ext.dll。',
        okDetail: '已检测到 RED4ext', missingDetail: '未检测到 RED4ext（修复类/资源扩展类 Mod 常需要）', installTo: '游戏根目录（red4ext\\RED4ext.dll）',
        fix: { type: 'open-url', label: '打开 RED4ext 页面', url: 'https://www.nexusmods.com/cyberpunk2077/mods/2380' },
      },
      {
        id: 'redscript', name: 'REDscript 脚本编译器', short: 'REDscript', kind: 'framework', required: 'conditional',
        probes: [{ specs: [{ base: 'gameDir', rel: 'engine\\tools\\scc.exe', type: 'file' }, { base: 'gameDir', rel: 'r6\\scripts', type: 'dir' }] }],
        description: '修改游戏脚本的 Mod 需要 REDscript；运行时把 .reds 脚本编译进游戏。',
        okDetail: '已检测到 REDscript 编译环境', missingDetail: '未检测到 REDscript（纯外观/数据 Mod 可不需要）', installTo: '游戏根目录（engine\\tools 与 r6\\scripts）',
        fix: { type: 'open-url', label: '打开 REDscript 页面', url: 'https://www.nexusmods.com/cyberpunk2077/mods/1511' },
      },
      {
        id: 'archivexl', name: 'ArchiveXL 资源扩展', short: 'ArchiveXL', kind: 'framework', required: 'optional',
        probes: [{ specs: [{ base: 'gameDir', rel: 'red4ext\\plugins\\ArchiveXL\\ArchiveXL.dll', type: 'file' }] }],
        description: '给新增服装/车辆/武器等资源 Mod 提供加载支持；很多新资源 Mod 会把它列为前置。',
        okDetail: '已检测到 ArchiveXL', missingDetail: '未检测到 ArchiveXL（依赖它的资源 Mod 需要）', installTo: 'red4ext\\plugins\\ArchiveXL',
        fix: { type: 'open-url', label: '打开 ArchiveXL 页面', url: 'https://www.nexusmods.com/cyberpunk2077/mods/4198' },
      },
      {
        id: 'tweakxl', name: 'TweakXL 数据扩展', short: 'TweakXL', kind: 'framework', required: 'optional',
        probes: [{ specs: [{ base: 'gameDir', rel: 'red4ext\\plugins\\TweakXL\\TweakXL.dll', type: 'file' }] }],
        description: '给新增物品/数值/配方等 .tweak 数据 Mod 提供加载支持；按 Mod 说明安装。',
        okDetail: '已检测到 TweakXL', missingDetail: '未检测到 TweakXL（依赖它的数据 Mod 需要）', installTo: 'red4ext\\plugins\\TweakXL',
        fix: { type: 'open-url', label: '打开 TweakXL 页面', url: 'https://www.nexusmods.com/cyberpunk2077/mods/4197' },
      },
    ],
  },

  elden: {
    title: '艾尔登法环 · 前置知识',
    engine: 'FromSoftware / Mod Engine 2',
    summary: '多数 Mod 通过 Mod Engine 2 离线启动，不需要把文件塞进游戏根目录；请用 Mod Engine 2 的启动脚本进入游戏，并始终离线使用 Mod，避免官方联机反作弊封号。',
    modHint: 'Mod Engine 2 的 Mod 放 Mods 或 ModEngine2\\mod；不要直接改游戏原文件。',
    modLocations: ['mods', 'ModEngine2\\mod', 'mod_engine_2\\mod'],
    requirements: [
      {
        id: 'modengine2', name: 'Mod Engine 2 加载器', short: 'Mod Engine 2', kind: 'loader', required: 'required',
        probes: [{ specs: [
          { base: 'gameDir', rel: 'ModEngine2\\launchmod_eldenring.bat', type: 'file' },
          { base: 'gameDir', rel: 'ModEngine2\\mod_engine_2_launch.bat', type: 'file' },
          { base: 'gameDir', rel: 'mod_engine_2\\mod_engine_2_launch.bat', type: 'file' },
          { base: 'gameDir', rel: 'mod_engine_2\\mod_engine_2_launcher.exe', type: 'file' },
          { base: 'gameDir', rel: 'launchmod_eldenring.bat', type: 'file' },
        ] }],
        description: 'Mod Engine 2 是艾尔登法环 Mod 的通用加载器，负责离线绕过 EAC 并加载 Mod 文件；安装后请用它的 launchmod_eldenring.bat 启动游戏，而不是 Steam 直接启动。',
        okDetail: '已检测到 Mod Engine 2', missingDetail: '未检测到 Mod Engine 2：请先安装到游戏目录或独立目录，并用它的启动脚本运行',
        installTo: '游戏根目录或任意独立目录（如 ModEngine2）',
        fix: { type: 'open-url', label: '打开 Mod Engine 2 发布页', url: 'https://github.com/soulsmods/ModEngine2/releases' },
      },
      {
        id: 'offline-note', name: '反作弊 / 联机安全提醒', short: '联机提醒', kind: 'note', group: 'note', required: 'none', static: true, ok: true, status: 'info',
        description: '使用 Mod 必须离线启动；不要带 Mod 进入官方联机模式（有软封/封号风险）。大改前建议先在「存档备份」备份一次。',
      },
    ],
  },

  minecraft: {
    title: 'Minecraft · 前置知识',
    engine: 'Java / 多 Mod 加载器',
    summary: 'Minecraft 没有唯一加载器：Fabric、Forge、NeoForge、Quilt 按 Mod 选择并匹配游戏版本；Fabric API、Architectury API 等是具体 Mod 的依赖，不是所有游戏都共用同一个前置。',
    modHint: '.minecraft\\mods 或对应版本实例的 mods 目录；不同加载器/版本的 Mod 不能混放。',
    modLocations: ['mods', '.minecraft\\mods'],
    requirements: [
      {
        id: 'modloader', name: 'Mod 加载器（Fabric / Forge / NeoForge / Quilt）', short: '加载器', kind: 'loader', required: 'conditional', count: true,
        check: (ctx) => {
          const roots = [path.join(ctx.gameDir || '', 'versions'), path.join(ctx.gameDir || '', '.minecraft', 'versions')];
          const found = [];
          for (const r of roots) {
            if (!isDir(r)) continue;
            try {
              for (const e of fs.readdirSync(r, { withFileTypes: true })) {
                if (e.isDirectory() && /fabric|forge|neoforge|quilt|liteloader/i.test(e.name)) found.push(path.join(r, e.name));
              }
            } catch {}
          }
          const names = [...new Set(found.map(p => path.basename(p).toLowerCase()))];
          return {
            ok: found.length > 0, found, path: found[0] || '',
            version: names.length ? names[0].slice(0, 40) : '',
            detail: found.length ? `已发现 ${found.length} 个加载器版本目录：${names.slice(0, 4).join('、')}` : '未在 versions 目录检测到 Fabric / Forge / NeoForge / Quilt（请按 Mod 所需安装并匹配游戏版本）',
          };
        },
        description: '按 Mod 页面选择加载器并匹配游戏版本（例如 Fabric 装 fabric-loader，Forge 装对应 Forge 版本）；加载器装好后会在 .minecraft\\versions 下生成对应版本目录。',
        installTo: '官方启动器通过对应安装器安装；第三方启动器一般内置选择',
        fix: { type: 'open-url', label: '打开 Fabric 官网', url: 'https://fabricmc.net/' },
      },
      {
        id: 'java', name: 'Java 运行环境', short: 'Java', kind: 'runtime', required: 'conditional',
        check: (ctx) => {
          const cands = [
            { base: 'gameDir', rel: 'runtime' }, { base: 'gameDir', rel: 'jre' }, { base: 'gameDir', rel: 'javaw.exe' },
            { base: 'abs', rel: path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Minecraft Launcher', 'runtime') },
            { base: 'abs', rel: path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Minecraft Launcher', 'runtime') },
            { base: 'appdata', rel: '.minecraft\\runtime' },
          ];
          for (const s of cands) { const p = specPath(ctx, s); if (p && exists(p)) return { ok: true, path: p, detail: '已检测到 Java 运行时（官方启动器/游戏目录）' }; }
          return { ok: false, path: '', detail: '未在常见位置检测到 Java 运行时；若启动器能正常进游戏可忽略，本项只提醒加载器/Mod 要与 Java 版本匹配' };
        },
        description: 'Minecraft 需要 Java；官方启动器通常自带运行时，第三方启动器也自带。只有出现版本不兼容或手动装加载器时才需要单独确认 Java 版本。',
      },
    ],
  },

  rdr2: {
    title: '荒野大镖客 2 · 前置知识',
    engine: 'RAGE（ScriptHookRDR2 / LML）',
    summary: '荒野大镖客 2 的 Mod 主要分两套：ASI 插件需要 ScriptHookRDR2 + dinput8.dll（ASI Loader）；.lmlmod 包需要 Lenny\'s Mod Loader（LML）。按 Mod 类型安装，不需要全部装。',
    modHint: 'LML 的 .lmlmod 放 lml 文件夹；ASI/DLL 插件放游戏根目录；请保持游戏版本与 ScriptHookRDR2 匹配。',
    modLocations: ['lml', 'Mods'],
    requirements: [
      {
        id: 'scripthook', name: 'ScriptHookRDR2 + ASI Loader', short: 'ScriptHook', kind: 'loader', required: 'conditional', count: true,
        probes: [
          { label: 'ScriptHookRDR2.dll', specs: [{ base: 'gameDir', rel: 'ScriptHookRDR2.dll', type: 'file' }] },
          { label: 'dinput8.dll', specs: [{ base: 'gameDir', rel: 'dinput8.dll', type: 'file' }] },
        ], matchAll: true,
        description: 'ASI 插件类 Mod（.asi/.dll）需要 ScriptHookRDR2.dll 和 dinput8.dll 同时放在游戏根目录；纯 .lmlmod 或替换文件型 Mod 不一定需要。',
        detail: (ctx, r) => r.ok ? '已检测到 ScriptHookRDR2.dll + dinput8.dll' : '只检测到部分/未检测到 ScriptHookRDR2.dll + dinput8.dll（ASI 插件 Mod 需要，两者需匹配游戏版本）',
        installTo: 'RDR2.exe 同目录',
        fix: { type: 'open-url', label: '打开 ScriptHookRDR2 官网', url: 'https://www.dev-c.com/rdr2/scripthookrdr2/' },
      },
      {
        id: 'lml', name: 'Lenny\'s Mod Loader（LML）', short: 'LML', kind: 'loader', required: 'conditional', count: true,
        probes: [{ specs: [{ base: 'gameDir', rel: 'lml', type: 'dir' }, { base: 'gameDir', rel: 'vfs.asi', type: 'file' }, { base: 'gameDir', rel: 'ModManager.Core.dll', type: 'file' }] }],
        description: '.lmlmod 格式 Mod 需要 LML；它通过虚拟文件系统加载 lml 文件夹里的 Mod，不直接覆盖原文件。',
        okDetail: '已检测到 LML', missingDetail: '未检测到 LML（仅 .lmlmod 类 Mod 需要）', installTo: '游戏根目录（lml 文件夹与 vfs.asi）',
        fix: { type: 'open-url', label: '搜索 Lenny\'s Mod Loader', url: 'https://www.nexusmods.com/reddeadredemption2/search/?gsearch=Lenny%27s%20Mod%20Loader' },
      },
    ],
  },

  skyrim: {
    title: '上古卷轴 5：天际特别版 · 前置知识',
    engine: 'Creation Engine（SKSE64）',
    summary: 'SKSE64 是大多数 Mod 的基础（必须通过 skse64_loader.exe 启动）；很多 DLL 插件还要求与游戏版本匹配的 Address Library。',
    modHint: 'MOD 管理器或 Data 目录；SKSE 插件放 Data\\SKSE\\Plugins，版本库文件也在这里。',
    modLocations: ['Data', 'Mods'],
    requirements: [
      {
        id: 'skse64', name: 'SKSE64 脚本扩展加载器', short: 'SKSE64', kind: 'loader', required: 'required',
        probes: [{ specs: [
          { base: 'gameDir', rel: 'skse64_loader.exe', type: 'file' },
          { base: 'gameDir', rel: 'Data\\SKSE\\skse64_1_6_1170.dll', type: 'file' },
          { base: 'gameDir', rel: 'Data\\SKSE\\Plugins', type: 'dir' },
        ] }],
        description: '大多数 Skyrim SE Mod 需要 SKSE64；安装后必须用 skse64_loader.exe 启动游戏，直接启动 SkyrimSE.exe 不会加载 SKSE 插件。',
        okDetail: '已检测到 SKSE64', missingDetail: '未检测到 SKSE64：请按你的 SkyrimSE.exe 版本安装，并用 skse64_loader.exe 启动',
        installTo: '游戏根目录（skse64_loader.exe 与 Data\\SKSE）',
        fix: { type: 'open-url', label: '打开 SKSE 官网', url: 'https://skse.silverlock.org/' },
      },
      {
        id: 'address-library', name: 'Address Library for SKSE Plugins', short: 'Address Library', kind: 'framework', required: 'conditional',
        check: (ctx) => {
          const d = specPath(ctx, { base: 'gameDir', rel: 'Data\\SKSE\\Plugins', type: 'dir' });
          if (!d || !isDir(d)) return { ok: false, path: '', detail: '未检测到 Data\\SKSE\\Plugins（先安装 SKSE64）' };
          let files = [];
          try { files = fs.readdirSync(d).filter(f => /^(version|versionlib)[-_].*\.bin$/i.test(f)); } catch {}
          return { ok: files.length > 0, found: files.map(f => path.join(d, f)), path: files[0] ? path.join(d, files[0]) : '', detail: files.length ? `已检测到版本库文件：${files.slice(0, 2).join('、')}` : '未检测到 version-*.bin（很多 SKSE DLL 插件需要；请按 SkyrimSE.exe 版本安装）' };
        },
        description: '很多 SKSE DLL 插件依赖 Address Library，且必须与你的 SkyrimSE.exe 游戏版本匹配；它不替代 SKSE64，只是 SKSE 插件的前置数据。',
        installTo: 'Data\\SKSE\\Plugins（version-*.bin）',
        fix: { type: 'open-url', label: '打开 Address Library 页面', url: 'https://www.nexusmods.com/skyrimspecialedition/mods/32444' },
      },
    ],
  },

  bg3: {
    title: '博德之门 3 · 前置知识',
    engine: 'Divinity Engine 4（BG3 Mod Manager / Script Extender）',
    summary: 'BG3 的普通 Mod 可以通过游戏内 Mod 管理器或 BG3 Mod Manager 调整加载顺序；需要脚本扩展的 Mod 才依赖 BG3 Script Extender（bin\\DWrite.dll）。',
    modHint: 'Mod 放游戏根目录 Mods；加载顺序在游戏内 Mod 管理器或 BG3 Mod Manager 中调整。',
    modLocations: ['Mods'],
    requirements: [
      {
        id: 'bg3se', name: 'BG3 Script Extender（DWrite.dll）', short: 'Script Extender', kind: 'framework', required: 'conditional', count: true,
        probes: [{ specs: [{ base: 'gameDir', rel: 'bin\\DWrite.dll', type: 'file' }, { base: 'gameDir', rel: 'ScriptExtender', type: 'dir' }] }],
        description: 'Norbyte 的 BG3 Script Extender 提供 Lua/Osiris 扩展；依赖它的 Mod 没有它就不会运行，普通数据/外观 Mod 可不需要。',
        okDetail: '已检测到 BG3 Script Extender', missingDetail: '未检测到 bin\\DWrite.dll（仅依赖 Script Extender 的 Mod 需要）', installTo: '游戏根目录\\bin\\DWrite.dll',
        fix: { type: 'open-url', label: '打开 BG3SE 发布页', url: 'https://github.com/Norbyte/bg3se/releases' },
      },
      {
        id: 'load-order-note', name: '加载顺序工具提醒', short: '加载顺序', kind: 'note', group: 'note', required: 'none', static: true, ok: true, status: 'info',
        description: '多个 Mod 冲突时，用游戏内 Mod 管理器或 BG3 Mod Manager 调整加载顺序（modsettings.lsx）；安装包体 Mod 时注意不要把旧版 Mod Fixer 与新版本重复安装。',
      },
    ],
  },

  mass_effect: {
    title: '质量效应：传奇版 · 前置知识',
    engine: 'Unreal Engine 3（ME1）',
    summary: '质量效应传奇版 多数 DLC 型 Mod 用 ME3Tweaks Mod Manager 安装，不需要运行时加载器；只有 .asi / DLL 插件才需要 ME1 的 dinput8.dll。',
    modHint: 'LE1 插件放 Game\\ME1\\Binaries\\Win64\\Mods 或按 Mod 说明；DLC 型 Mod 用 ME3Tweaks Mod Manager 安装。',
    modLocations: ['Game\\ME1\\Binaries\\Win64\\Mods', 'Mods'],
    requirements: [{
      id: 'me1-asi', name: 'ME1 ASI Loader（dinput8.dll）', short: 'dinput8', kind: 'loader', required: 'optional',
      probes: [{ specs: [{ base: 'gameDir', rel: 'Game\\ME1\\Binaries\\Win64\\dinput8.dll', type: 'file' }] }],
      description: '只有 LE1 的 .asi / DLL 插件 Mod 才需要 Game\\ME1\\Binaries\\Win64\\dinput8.dll；普通 DLC 型 Mod 用 ME3Tweaks Mod Manager 安装即可，不需要它。',
      okDetail: '已检测到 ME1 ASI Loader', missingDetail: '未检测到 dinput8.dll（多数 DLC 型 Mod 不需要；仅 .asi/DLL 插件需要）',
      installTo: 'Game\\ME1\\Binaries\\Win64\\dinput8.dll',
      fix: { type: 'open-url', label: '打开 ME3Tweaks Mod Manager', url: 'https://me3tweaks.com/modmanager' },
    }],
  },

  gow: {
    title: '战神：诸神黄昏 · 前置知识',
    engine: 'Santa Monica 专有引擎 / 数据包替换',
    summary: '战神：诸神黄昏 没有统一的运行时加载器；常见 Mod 是数据包/工具型替换，按 Mod 作者的说明安装即可。本页不会虚构一个并不存在的前置。',
    modHint: '没有统一加载器：按 Mod 作者说明放入对应 Mod/数据目录，勿覆盖原文件，先备份。',
    modLocations: ['mods', 'Mods'],
    requirements: [{
      id: 'no-universal-loader', name: '无统一前置加载器', short: '按 Mod 说明', kind: 'note', group: 'dependency', required: 'none', static: true, ok: true, status: 'info', pill: '按 Mod 说明', count: false,
      description: '该游戏没有像 SMAPI / SKSE / Mod Engine 2 那样人人必装的通用加载器；不同 Mod 可能自带安装工具或直接替换资源文件。请只按 Mod 作者说明操作，安装前备份存档。',
    }],
  },

  witcher: {
    title: '巫师 3：狂猎 · 前置知识',
    engine: 'REDengine 3（直接放 Mods / DLC）',
    summary: '巫师 3 没有统一运行时加载器：Mod 直接放 Mods / DLC 文件夹。多个脚本 Mod 修改同一文件时会冲突，Remastered/Next-Gen 用 Script Merger 合并；这不是必装运行时前置。',
    modHint: '普通 Mod 放游戏根目录 Mods；DLC 放 DLC；脚本冲突用 Script Merger（Remastered 用 Fresh and Automated Edition）合并。',
    modLocations: ['Mods', 'DLC'],
    requirements: [{
      id: 'script-merger', name: '脚本冲突合并工具（按需，不是加载器）', short: 'Script Merger', kind: 'tool', group: 'dependency', required: 'none', static: true, ok: true, status: 'info', pill: '按需工具', count: false,
      description: '多个 Mod 改了同一份脚本时需要 Script Merger 合并（Remastered 5.x 请用 Script Merger - Fresh and Automated Edition）；只有纯贴图/模型替换 Mod 时不需要。',
      fix: { type: 'open-url', label: '打开 Script Merger 页面', url: 'https://www.nexusmods.com/witcher3/mods/8405' },
    }],
  },

  battlefield1: onlineProfile('战地 1', 'Frostbite（EA App / Steam）', ['EasyAntiCheat', 'BattlEye', '__Installer\\EAAntiCheat', 'EAAntiCheat']),
  battlefield6: onlineProfile('战地 6', 'Frostbite（EA App / Steam）', ['EasyAntiCheat', 'BattlEye', '__Installer\\EAAntiCheat', 'EAAntiCheat']),
  valorant: onlineProfile('无畏契约（VALORANT）', 'Unreal Engine 4（Riot Vanguard）', ['Riot Vanguard', 'vgc', 'ShooterGame\\Binaries\\Win64']),
  pubg: onlineProfile('PUBG: BATTLEGROUNDS', 'Unreal Engine 4（ACE / BattlEye）', ['EasyAntiCheat', 'BattlEye', 'AntiCheatExpert', 'ACE']),
};

const ALIASES = {
  phantombladezero: 'phantom_blade_zero', pbz: 'phantom_blade_zero', phantom_blade: 'phantom_blade_zero',
  bf1: 'battlefield1', bf6: 'battlefield6', valorantcn: 'valorant', pubg_battlegrounds: 'pubg',
  stardewvalley: 'stardew', blackmythwukong: 'wukong', wukong: 'wukong', balatro_game: 'balatro',
  cyberpunk2077: 'cyberpunk', eldenring: 'elden', minecraftjava: 'minecraft', rdr2: 'rdr2', reddeadredemption2: 'rdr2',
  skyrimse: 'skyrim', baldursgate3: 'bg3', bg3: 'bg3', masseffectlegendaryedition: 'mass_effect', godofwarragnarok: 'gow', witcher3: 'witcher',
};
const STEAM_APP_MAP = {
  '4115450': 'phantom_blade_zero', '578080': 'pubg', '1238840': 'battlefield1', '2807960': 'battlefield6', '2379780': 'balatro',
  '413150': 'stardew', '2358720': 'wukong', '1091500': 'cyberpunk', '1245620': 'elden', '1174180': 'rdr2',
  '489830': 'skyrim', '1086940': 'bg3', '1328670': 'mass_effect', '2322010': 'gow', '292030': 'witcher',
};

function resolveProfileKey(game) {
  const id = String((game && game.id) || '').toLowerCase();
  if (PROFILES[id]) return id;
  if (ALIASES[id]) return ALIASES[id];
  const appid = String((game && (game.steamAppId || (game.sources && game.sources.steam))) || '').replace(/\D/g, '');
  if (appid && STEAM_APP_MAP[appid]) return STEAM_APP_MAP[appid];
  const text = `${(game && game.name) || ''} ${(game && game.short) || ''} ${id}`.toLowerCase();
  if (/影之刃|phantom\s*blade|phantomblade/.test(text)) return 'phantom_blade_zero';
  if (/battlefield\s*1|战地\s*1/.test(text)) return 'battlefield1';
  if (/battlefield\s*6|战地\s*6/.test(text)) return 'battlefield6';
  if (/valorant|无畏契约/.test(text)) return 'valorant';
  if (/pubg|绝地求生/.test(text)) return 'pubg';
  if (/stardew|星露谷/.test(text)) return 'stardew';
  if (/black\s*myth|黑神话|wukong/.test(text)) return 'wukong';
  if (/balatro|小丑牌/.test(text)) return 'balatro';
  if (/cyberpunk|赛博朋克/.test(text)) return 'cyberpunk';
  if (/elden/.test(text)) return 'elden';
  if (/minecraft|我的世界/.test(text)) return 'minecraft';
  if (/red\s*dead|荒野大镖客|rdr\s*2/.test(text)) return 'rdr2';
  if (/skyrim|上古卷轴/.test(text)) return 'skyrim';
  if (/baldur|博德之门/.test(text)) return 'bg3';
  if (/mass\s*effect|质量效应/.test(text)) return 'mass_effect';
  if (/god\s*of\s*war|战神/.test(text)) return 'gow';
  if (/witcher|巫师/.test(text)) return 'witcher';
  return '';
}

/* ------------------------- 未知游戏：引擎识别，不瞎猜 ------------------------- */
function detectEngine(ctx) {
  const gd = ctx.gameDir;
  if (!gd || !isDir(gd)) return { key: 'unknown', label: '未知（游戏目录不存在）' };
  const top = [];
  try { fs.readdirSync(gd, { withFileTypes: true }).forEach(e => top.push(e)); } catch {}
  const names = top.map(e => e.name);
  const lower = names.map(n => n.toLowerCase());
  if (lower.includes('unityplayer.dll') || top.some(e => e.isDirectory() && /_data$/i.test(e.name) && isDir(path.join(gd, e.name, 'Managed')))) return { key: 'unity', label: 'Unity' };
  if (lower.includes('data.win')) return { key: 'gamemaker', label: 'GameMaker' };
  if (lower.includes('engine') && isDir(path.join(gd, 'Engine', 'Binaries'))) return { key: 'ue', label: 'Unreal Engine' };
  if (top.some(e => e.isDirectory() && isDir(path.join(gd, e.name, 'Content', 'Paks')))) return { key: 'ue', label: 'Unreal Engine' };
  if (lower.some(n => n.endsWith('.rpf'))) return { key: 'rage', label: 'RAGE / RPF' };
  if (lower.some(n => n.endsWith('.pck')) || lower.includes('project.godot')) return { key: 'godot', label: 'Godot' };
  if (lower.includes('game.rgss3a') || lower.includes('game.rgss2a') || lower.includes('game.exe') && top.some(e => e.isDirectory() && /^www$/i.test(e.name))) return { key: 'rpgmaker', label: 'RPG Maker' };
  if (top.some(e => e.isDirectory() && /^renpy$/i.test(e.name)) || lower.some(n => n.endsWith('.rpa'))) return { key: 'renpy', label: "Ren'Py" };
  if (top.some(e => e.isDirectory() && isDir(path.join(gd, e.name, 'Binaries', 'Win64')) && lower.some(n => n.endsWith('.upipelinecache') || n.endsWith('.utoc')))) return { key: 'ue', label: 'Unreal Engine' };
  return { key: 'unknown', label: '未识别引擎' };
}
/* 对未知游戏只做“发现式”扫描：看到什么真实加载器文件就如实报告，不替它下结论 */
function scanGenericLoaders(ctx) {
  const exeDir = ctx.exeDir || ctx.gameDir || '';
  const defs = [
    ['ue4ss', 'UE4SS', [{ base: 'exeDir', rel: 'dwmapi.dll', type: 'file' }, { base: 'exeDir', rel: 'ue4ss', type: 'dir' }], true],
    ['bepinex', 'BepInEx', [{ base: 'exeDir', rel: 'BepInEx\\core\\BepInEx.dll', type: 'file' }, { base: 'exeDir', rel: 'winhttp.dll', type: 'file' }], false],
    ['melonloader', 'MelonLoader', [{ base: 'exeDir', rel: 'MelonLoader\\MelonLoader.dll', type: 'file' }], false],
    ['smapi', 'SMAPI', [{ base: 'gameDir', rel: 'StardewModdingAPI.exe', type: 'file' }], false],
    ['skse', 'SKSE64', [{ base: 'gameDir', rel: 'skse64_loader.exe', type: 'file' }], false],
    ['modengine', 'Mod Engine', [{ base: 'gameDir', rel: 'launchmod_eldenring.bat', type: 'file' }, { base: 'gameDir', rel: 'mod_engine_2\\mod_engine_2_launch.bat', type: 'file' }], false],
    ['cet', 'Cyber Engine Tweaks', [{ base: 'gameDir', rel: 'bin\\x64\\plugins\\cyber_engine_tweaks\\dinput8.dll', type: 'file' }], false],
    ['red4ext', 'RED4ext', [{ base: 'gameDir', rel: 'red4ext\\RED4ext.dll', type: 'file' }], false],
    ['scripthook', 'ScriptHookRDR2', [{ base: 'gameDir', rel: 'ScriptHookRDR2.dll', type: 'file' }], false],
    ['lml', "Lenny's Mod Loader", [{ base: 'gameDir', rel: 'vfs.asi', type: 'file' }, { base: 'gameDir', rel: 'lml', type: 'dir' }], false],
    ['lovely', 'Lovely Injector', [{ base: 'exeDir', rel: 'lovely', type: 'dir' }, { base: 'exeDir', rel: 'version.dll', type: 'file' }], false],
    ['bg3se', 'BG3 Script Extender', [{ base: 'gameDir', rel: 'bin\\DWrite.dll', type: 'file' }], false],
    ['asi', 'ASI Loader', [{ base: 'exeDir', rel: 'dinput8.dll', type: 'file' }, { base: 'exeDir', rel: 'dsound.dll', type: 'file' }, { base: 'exeDir', rel: 'winmm.dll', type: 'file' }], false],
  ];
  const found = [];
  for (const [id, name, specs, all] of defs) {
    const hits = specs.map(s => probeOne(ctx, s)).filter(Boolean);
    if ((all && hits.length === specs.length) || (!all && hits.length > 0)) found.push({ id, name, path: hits.join(' ; ') });
  }
  return found;
}
function findUePakDirs(ctx) {
  const out = [];
  const gd = ctx.gameDir;
  if (!gd) return out;
  if (isDir(path.join(gd, 'Content', 'Paks'))) out.push(path.join(gd, 'Content', 'Paks'));
  try {
    for (const e of fs.readdirSync(gd, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const p = path.join(gd, e.name, 'Content', 'Paks');
      if (isDir(p)) out.push(p);
    }
  } catch {}
  return [...new Set(out)];
}
function unknownProfile(ctx) {
  const eng = detectEngine(ctx);
  const baseTitle = `${ctx.game.short || ctx.game.name || '该游戏'} · 引擎识别`;
  if (eng.key === 'ue') {
    const paks = findUePakDirs(ctx);
    const paksDirs = paks.map(p => ({ abs: p, type: 'dir' }));
    const locs = [];
    paks.forEach(p => { locs.push({ abs: path.join(p, '~mods'), type: 'dir' }, { abs: path.join(p, 'LogicMods'), type: 'dir' }); });
    if (!locs.length) locs.push({ base: 'gameDir', rel: 'Content\\Paks\\~mods', type: 'dir' });
    locs.push({ base: 'exeDir', rel: 'ue4ss\\Mods', type: 'dir' });
    return {
      title: baseTitle, engine: `Unreal Engine${readUeVersion(ctx) ? ' ' + readUeVersion(ctx) : ''}`,
      summary: '检测到 Unreal Engine 结构：多数 .pak 资源 Mod 放入 Content\\Paks\\~mods 即可，无需加载器；Lua / C++ / Blueprint 脚本 Mod 才可能需要匹配版本的 UE4SS。',
      modHint: 'PAK 放 Content\\Paks\\~mods；Blueprint 放 Content\\Paks\\LogicMods；Lua 放 exe 同目录 ue4ss\\Mods。',
      modLocations: locs,
      requirements: [
        {
          id: 'ue-runtime', name: '虚幻引擎运行环境', short: 'UE 引擎', kind: 'runtime', required: 'required',
          probes: [{ specs: [...paksDirs, { base: 'gameDir', rel: 'Engine', type: 'dir' }] }],
          version: () => readUeVersion(ctx),
          description: '检测到 Unreal Engine 的 Content\\Paks 或 Engine 结构；这是游戏自带运行环境，不需要另外安装。',
          detail: (c, r) => r.ok ? `已识别 UE 引擎资源结构（${paks[0] || 'Engine'}）` : '未找到 Content\\Paks / Engine 目录',
          fix: { type: 'settings', label: '去适配器修正目录' },
        },
        {
          id: 'ue4ss', name: 'UE4SS 脚本加载器（仅脚本类需要）', short: 'UE4SS', kind: 'loader', required: 'conditional', count: true,
          probes: ue4ssProbes(''), matchAll: true,
          description: '通用 UE4SS 必须匹配游戏引擎版本与构建；只有 Lua / C++ / Blueprint Mod 才需要，普通 .pak Mod 不需要。请按 Mod 作者给出的版本安装，不要使用其他游戏的 UE4SS 配置包。',
          detail: (c, r) => r.ok ? '已检测到 dwmapi.dll + ue4ss 文件夹' : '未检测到 UE4SS（纯 .pak Mod 不需要；脚本类 Mod 按作者说明安装）',
          installTo: '可执行文件同目录：dwmapi.dll + ue4ss\\',
          fix: { type: 'open-url', label: '打开 UE4SS 发布页', url: 'https://github.com/UE4SS-RE/RE-UE4SS/releases' },
        },
      ],
    };
  }
  if (eng.key === 'unity') {
    return {
      title: baseTitle, engine: 'Unity',
      summary: '检测到 Unity 结构：Unity Mod 通常需要 BepInEx 或 MelonLoader（二选一，不能同时装），并使用对应插件目录。',
      modHint: 'BepInEx 插件放 BepInEx\\plugins；MelonLoader Mod 放 Mods；按 Mod 说明选择，不要同时装两个框架。',
      modLocations: [{ base: 'exeDir', rel: 'BepInEx\\plugins', type: 'dir' }, { base: 'exeDir', rel: 'Mods', type: 'dir' }],
      requirements: [
        {
          id: 'bepinex', name: 'BepInEx 框架（与 MelonLoader 二选一）', short: 'BepInEx', kind: 'loader', required: 'conditional', count: true,
          probes: [{ specs: [{ base: 'exeDir', rel: 'BepInEx\\core\\BepInEx.dll', type: 'file' }, { base: 'exeDir', rel: 'winhttp.dll', type: 'file' }, { base: 'gameDir', rel: 'BepInEx\\core\\BepInEx.dll', type: 'file' }] }],
          description: '大量 Unity Mod 使用 BepInEx；安装到游戏可执行文件同目录后会生成 BepInEx\\plugins。MelonLoader 是另一套框架，按 Mod 说明二选一。',
          okDetail: '已检测到 BepInEx', missingDetail: '未检测到 BepInEx（Unity Mod 按作者说明选择 BepInEx 或 MelonLoader，二选一）', installTo: '可执行文件同目录（winhttp.dll + BepInEx\\）',
          fix: { type: 'open-url', label: '打开 BepInEx 发布页', url: 'https://github.com/BepInEx/BepInEx/releases' },
        },
        {
          id: 'melonloader', name: 'MelonLoader 框架（可选，与 BepInEx 二选一）', short: 'MelonLoader', kind: 'framework', required: 'optional',
          probes: [{ specs: [{ base: 'exeDir', rel: 'MelonLoader\\MelonLoader.dll', type: 'file' }, { base: 'exeDir', rel: 'version.dll', type: 'file' }, { base: 'gameDir', rel: 'MelonLoader\\MelonLoader.dll', type: 'file' }] }],
          description: '部分 Unity 游戏/MOD 只支持 MelonLoader；与 BepInEx 不要同时安装，否则会冲突。',
          okDetail: '已检测到 MelonLoader', missingDetail: '未检测到 MelonLoader（按 Mod 说明选择；与 BepInEx 二选一）', installTo: '可执行文件同目录（MelonLoader\\）',
          fix: { type: 'open-url', label: '打开 MelonLoader 发布页', url: 'https://github.com/LavaGang/MelonLoader/releases' },
        },
      ],
    };
  }
  if (eng.key === 'gamemaker') {
    return {
      title: baseTitle, engine: 'GameMaker',
      summary: '检测到 GameMaker 数据文件（data.win）：没有统一运行时加载器，不要乱装 BepInEx/UE4SS；按 Mod 作者给出的补丁器或加载器操作。',
      modHint: '按 Mod 作者说明放置或使用其提供的安装器；改 data.win 前先备份。',
      modLocations: ['mods', 'Mods'],
      requirements: [{
        id: 'no-universal-loader', name: 'GameMaker 无统一加载器', short: '按 Mod 说明', kind: 'note', group: 'dependency', required: 'none', static: true, ok: true, status: 'info', pill: '按 Mod 说明', count: false,
        description: '检测到 data.win，说明游戏是 GameMaker 制作；这类游戏通常没有通用加载器，Mod 往往需要作者自带的 xdelta/补丁器或专用加载器。请按 Mod 页面说明，先备份 data.win。',
      }],
    };
  }
  if (eng.key === 'rage') {
    return {
      title: baseTitle, engine: 'RAGE / RPF',
      summary: '检测到 RAGE 的 .rpf 资源结构：此类游戏通常依赖脚本 Hook/ASI Loader 与 RPF 挂载工具，不同版本差异很大，按 Mod 说明确认，不要套用 GTA VI 的 VISE/VODKA。',
      modHint: '按 Mod 作者说明放置脚本与 RPF；不要直接覆盖原始 .rpf，先备份。',
      modLocations: ['mods', 'scripts', 'plugins'],
      requirements: [{
        id: 'rage-note', name: 'RAGE 游戏没有统一前置', short: '按 Mod 说明', kind: 'note', group: 'dependency', required: 'none', static: true, ok: true, status: 'info', pill: '按 Mod 说明', count: false,
        description: '不同 RAGE 游戏的脚本 Hook、ASI Loader 与 RPF 挂载工具互不通用（例如 GTA VI 用 VODKA/VISE/ViceHook，其他 RAGE 游戏不同）。请按本游戏 Mod 作者说明安装，避免混用。',
      }],
    };
  }
  if (eng.key === 'godot') {
    return {
      title: baseTitle, engine: 'Godot',
      summary: '检测到 Godot 资源包（.pck）：没有统一运行时加载器，Mod 常见为替换/附加 .pck 或作者指定的 Mod 加载器；请按 Mod 说明，不要套用 UE4SS / BepInEx。',
      modHint: '按 Mod 作者说明替换或新增 .pck / 使用其指定加载器；修改前先备份原 .pck。',
      modLocations: ['mods', 'Mods'],
      requirements: [{
        id: 'godot-note', name: 'Godot 没有统一加载器', short: '按 Mod 说明', kind: 'note', group: 'dependency', required: 'none', static: true, ok: true, status: 'info', pill: '按 Mod 说明', count: false,
        description: '检测到 .pck / project.godot，说明是 Godot 游戏；这类游戏通常没有通用运行时加载器，不要安装 UE4SS 或 BepInEx。请按 Mod 页面说明操作，先备份原文件。',
      }],
    };
  }
  if (eng.key === 'rpgmaker' || eng.key === 'renpy') {
    return {
      title: baseTitle, engine: eng.label,
      summary: `检测到 ${eng.label} 结构：这类游戏通常没有统一运行时加载器，Mod 以数据包/脚本补丁或作者自带工具为主；按 Mod 作者说明操作。`,
      modHint: '按 Mod 作者说明放入游戏目录或数据目录；不要注入其他引擎的加载器，改文件前先备份。',
      modLocations: ['mods', 'Mods'],
      requirements: [{
        id: 'script-engine-note', name: `${eng.label} 无统一加载器`, short: '按 Mod 说明', kind: 'note', group: 'dependency', required: 'none', static: true, ok: true, status: 'info', pill: '按 Mod 说明', count: false,
        description: `${eng.label} 游戏没有像 SMAPI / SKSE 那样通用的前置加载器；不同 Mod 可能是补丁器、数据包替换或作者专用加载器，请以 Mod 说明为准。`,
      }],
    };
  }
  const foundLoaders = scanGenericLoaders(ctx);
  const genericItems = foundLoaders.map(x => ({
    id: `generic-${x.id}`, name: `${x.name}（本机已发现）`, short: x.name, kind: 'loader', required: 'conditional', count: false, static: true, ok: true, status: 'ok', pill: '已发现',
    description: `在游戏目录/可执行文件目录扫描到 ${x.name} 文件；这只是“发现”，是否适用于当前游戏与当前 Mod，请以 Mod 作者说明为准。`,
    detail: `检测到 ${x.name}：${x.path}`,
  }));
  return {
    title: baseTitle, engine: eng.label,
    summary: foundLoaders.length ? `未识别具体引擎，但扫描到本机已有的加载器文件（${foundLoaders.map(x => x.name).join('、')}）；XI MOD 不瞎猜用途，请按 Mod 说明确认。` : '没有识别到该游戏的引擎或通用加载器。XI MOD 不瞎猜前置：请按 Mod 作者说明确认是否需要加载器，再到适配器指定实际 Mod 目录。',
    modHint: '尚未识别具体 Mod 格式；可在适配器手动指定 Mod 目录，或按 Mod 作者说明放置后重新扫描。',
    modLocations: (ctx.adapter.modDirs || []).length ? (ctx.adapter.modDirs || []).map(p => ({ abs: p, type: 'dir' })) : ['mods', 'Mods'],
    requirements: [...genericItems, {
      id: 'unknown-loader', name: foundLoaders.length ? '其余未识别前置按 Mod 说明' : '未识别到通用加载器（不瞎猜）', short: '按 Mod 说明', kind: 'note', group: 'dependency', required: 'none', static: true, ok: true, status: 'info', pill: '按 Mod 说明', count: false,
      description: foundLoaders.length ? '本机已发现上面的加载器文件，但不知道是否为本游戏所用；请按 Mod 作者说明确认，不要因为“文件存在”就认定 Mod 一定生效。' : '该游戏不在内置前置知识库里，且从目录未识别到 UE / Unity / GameMaker / RAGE / Godot 等常见结构，也没扫描到常见加载器文件。请按 Mod 作者说明确认前置；只有拿到真实检测依据后，XI MOD 才会把它标为已安装。',
    }],
  };
}

function checkGame(game, adapter) {
  const ctx = makeCtx(game, adapter);
  let key = resolveProfileKey(game);
  let profile;
  if (key && PROFILES[key]) profile = PROFILES[key];
  else profile = unknownProfile(ctx);
  const reqItems = (profile.requirements || []).map(def => evaluateDef(ctx, def));
  const base = baseItems(ctx, profile);
  const items = [...reqItems, ...base];
  const summary = makeSummary(items);
  return {
    items,
    summary,
    profile: { key: key || 'engine-auto', title: profile.title, engine: profile.engine, summary: profile.summary, online: !!profile.online },
    runtime: { gameDir: ctx.gameDir, exePath: ctx.exePath, exeDir: ctx.exeDir, loaderDir: ctx.bases.loaderDir || '', online: !!profile.online },
    deep: false,
  };
}

const GTA6_META = {
  game: { group: 'base', kind: 'base', required: 'required', requiredLabel: '基础', pillOk: '已定位', pillBad: '未设置', count: false },
  vodka: { kind: 'runtime', required: 'required' },
  vise: { kind: 'framework', required: 'required' },
  vicehook: { kind: 'loader', required: 'required' },
  vicerpf_mods: { kind: 'framework', required: 'conditional', count: false },
  phone_kit: { kind: 'framework', required: 'conditional', count: false },
  vise_luau: { kind: 'framework', required: 'conditional', count: false },
  vise_mnk: { kind: 'framework', required: 'conditional', count: false },
  kaw: { kind: 'tool', required: 'optional', count: false },
};
function decorateLegacy(items) {
  const out = (items || []).map(it => {
    const meta = GTA6_META[it.id] || {};
    const def = Object.assign({}, meta, it, {
      id: it.id, name: it.name || meta.name, short: it.short || it.name, description: it.description || '',
      fix: it.fix || null, required: it.required || meta.required || 'conditional',
      count: it.count !== undefined ? it.count : meta.count,
      group: it.group || meta.group, kind: it.kind || meta.kind || 'loader',
    });
    return decorate(def, { ok: !!it.ok, path: it.path || '', version: it.version || '', detail: it.detail || '', status: it.status || meta.status || undefined }, {});
  });
  const summary = makeSummary(out);
  return {
    items: out,
    summary,
    profile: {
      key: 'gta6', title: 'GTA VI · 前置知识', engine: 'RAGE + 多启动环境（VODKA / VISE 独立版 / 通用 ASI-DLL）',
      summary: 'GTA VI 会按当前设置的加载器目录自动识别启动环境：VODKA 环境检查 VODKA + VISE + ViceHook；VISE 独立版不要求 VODKA；通用 plugins / mods / scripts 目录只要求目录就绪。换启动器后重算，只有特定格式的 Mod 才额外需要 vicerpf_mods、phone-kit、VISE Luau 或 KAW。',
      online: false,
    },
  };
}

module.exports = { checkGame, decorateLegacy, makeCtx, detectEngine, resolveProfileKey, makeSummary, PROFILES };