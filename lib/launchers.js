'use strict';
const fs = require('fs');
const path = require('path');
const U = require('./util');
const S = require('./store');
const P = require('./prereqs');
const C = require('./community');
const CL = require('./community-live');

function readJsonSafe(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } }
function readTextSafe(file, max = 200000) { try { return fs.readFileSync(file, 'utf8').slice(0, max); } catch { return ''; } }
function fileExistsSafe(p) { try { return !!p && fs.statSync(p).isFile(); } catch { return false; } }
function safeEntries(dir, limit = 400) {
  try { return fs.readdirSync(dir, { withFileTypes: true }).slice(0, limit); } catch { return []; }
}
function realKey(p) { try { return fs.realpathSync(p).toLowerCase(); } catch { return path.resolve(p).toLowerCase(); } }

/* GTA VI 启动器探测：文件夹布局 + 已知启动文件 + 嵌套目录自动定位。
   只认实际存在的文件，不凭文件夹名字伪造可启动；父目录里套了版本子目录会自动下钻。 */
const GTA_LAUNCHER_PROFILES = [
  {
    id: 'vodka-continued', label: 'Vodka Continued（VODKA 继续）', short: 'Vodka Continued',
    dirRe: /vodka[\s_.-]*continued|vodkacontinued/i,
    files: ['vodka-continued-launcher.exe', 'vodka-continued.exe', 'vodka-launcher.exe', 'vodka.exe'],
    markers: ['vodka-continued.exe', 'vodka-continued-launcher.exe', 'vodka-continued.version'],
  },
  {
    id: 'vodka', label: 'VODKA', short: 'VODKA',
    dirRe: /^vodka(?:[\s_.-]*(?:\d+(?:\.\d+)*|win64|x64))?$/i,
    files: ['vodka-launcher.exe', 'vodka_launcher.exe', 'vodka.exe'],
    markers: ['vodka.exe', 'vodka-launcher.exe', 'vodka.version'],
  },
  {
    id: 'lmb', label: 'Larp More Better（LMB）', short: 'LMB',
    dirRe: /morebetter|more[\s_.-]*better|moonshot|\blmb\b|larp[_.-]*(?:launcher|more)/i,
    files: ['larp-launcher.exe', 'larp.exe', 'bin\\larp-launcher.exe', 'bin\\larp.exe', 'larp-znver5.exe', 'bin\\larp-znver5.exe', 'Launch-Larp.cmd', 'launch-larp.ps1'],
    markers: ['lmb.toml', 'larp-launcher.exe', 'larp_runtime.dll', 'release-manifest.json'],
    launchArgs: ['--play'],
  },
  {
    id: 'larpcity', label: 'LarpCity / LARP', short: 'LarpCity',
    dirRe: /larpcity|cnf-?larp/i,
    files: ['series-x.cmd', 'bin\\larp.exe', 'larp.exe', 'LarpCity.exe'],
    markers: ['series-x.cmd', 'LarpCity.exe'],
  },
  {
    id: 'larp-amd', label: 'larp-amd（LARP AMD）', short: 'larp-amd',
    dirRe: /larp[\s_.-]*amd/i,
    files: ['series-x.cmd', 'bin\\larp.exe', 'larp.exe'],
    markers: ['larp-amd.exe', 'LarpAMD.exe'],
  },
  {
    id: 'vodka-rdna', label: 'VODKA-RDNA', short: 'VODKA-RDNA',
    dirRe: /vodka.*rdna|rdna.*vodka|vodka-rdna/i,
    files: ['vodka-rdna.exe', 'vodka-rdna-launcher.exe', 'vodka-launcher.exe', 'vodka.exe'],
    markers: ['vodka-rdna.exe', 'vodka-rdna-launcher.exe'],
  },
  {
    id: 'vise', label: 'VISE 独立环境', short: 'VISE',
    dirRe: /^vise(?:[\s_.-]*(?:\d+(?:\.\d+)*|standalone|loader))?$/i,
    files: ['vise-launcher.exe', 'vise-loader.exe', 'ViseLauncher.exe', 'vise.exe'],
    markers: ['vise-bundle.json', 'vise.ini'],
  },
  {
    id: 'minixs', label: 'MiniXS', short: 'MiniXS',
    dirRe: /minixs|mini[\s_.-]*xs/i,
    files: ['MiniXS.exe', 'minixs.exe', 'MiniXS-Launcher.exe'],
    markers: ['MiniXS.exe', 'minixs.exe'],
  },
  {
    id: 'victory', label: 'VIctory / victory-bogdy', short: 'VIctory',
    dirRe: /victory|bogdy/i,
    files: ['VIctory-Bogdy-Launcher.exe', 'VIctory-Launcher.exe', 'VIctory.exe', 'victory.exe', 'VI-Launcher.exe'],
    markers: ['VIctory-Bogdy-Launcher.exe', 'VIctory.exe', 'victory.exe', 'victorybogdy.com'],
  },
  {
    id: 'darner', label: 'Darner', short: 'Darner',
    dirRe: /darner/i,
    files: ['Darner.exe', 'darner.exe', 'DarnerLauncher.exe', 'darner-launcher.exe'],
    markers: ['Darner.exe', 'darner.exe', 'DarnerLauncher.exe'],
  },
];
const GTA_GAME_EXE_RE = /^(game_scarlett_master|gta6|gtavi|playgta6)\.exe$/i;
const GTA_AUX_EXE_RE = /^(unins\d*|uninstall|vcredist.*|dxsetup|dxwebsetup|setup|install.*|update.*|updater|crash.*|report.*|larp-convert|larp-baker|larp-shader-baker|convert.*|baker.*|.*helper.*|.*service.*|7z.*|winrar.*)\.(exe|cmd|bat)$/i;
const SCAN_SKIP_DIR_RE = /^(mods?|plugins?|scripts?|cache|data|logs?|packs?|d3d12|tools?|profiles?|screenshots?|settings-backup|shortcut_backups|_backup.*|.*\.disabled.*|.*disabled.*|node_modules|redist|_commonredist|support|shader.*|streamline?|xess|fsr|mfg|sm86|locales?|fonts?|configs?)$/i;

function firstExistingFile(dir, rels) {
  for (const rel of rels || []) {
    const p = path.join(dir, rel);
    if (fileExistsSafe(p)) return p;
  }
  return '';
}
function shallowDirs(dir, max = 40) {
  return safeEntries(dir, 160).filter(e => e.isDirectory() && !SCAN_SKIP_DIR_RE.test(e.name)).slice(0, max).map(e => path.join(dir, e.name));
}
function findFileDeep(root, rels, depth = 1) {
  const bases = [root, path.join(root, 'bin')];
  for (const base of bases) for (const rel of rels || []) {
    const p = path.join(base, rel);
    if (fileExistsSafe(p)) return p;
  }
  if (depth <= 0) return '';
  for (const child of shallowDirs(root, 24)) {
    for (const base of [child, path.join(child, 'bin')]) for (const rel of rels || []) {
      const p = path.join(base, rel);
      if (fileExistsSafe(p)) return p;
    }
  }
  return '';
}
function findPathDeep(root, rel, depth = 1) {
  const bases = [root, path.join(root, 'bin')];
  for (const base of bases) { const p = path.join(base, rel); if (U.exists(p)) return p; }
  if (depth <= 0) return '';
  for (const child of shallowDirs(root, 24)) {
    for (const base of [child, path.join(child, 'bin')]) { const p = path.join(base, rel); if (U.exists(p)) return p; }
  }
  return '';
}
function scoreLoaderSignals(dir) {
  if (!dir || !U.isDir(dir)) return 0;
  let s = 0;
  for (const p of GTA_LAUNCHER_PROFILES) {
    if (firstExistingFile(dir, p.files)) s += 12;
    if ((p.markers || []).some(rel => U.exists(path.join(dir, rel)))) s += 4;
  }
  for (const f of ['vodka.exe', 'vodka-launcher.exe', 'vodka-continued.exe', 'larp-launcher.exe', 'larp.exe', 'lmb.toml', 'ViceHook.dll', 'vise_core.dll', 'vise-bundle.json', 'larp_runtime.dll', 'series-x.cmd']) {
    if (fileExistsSafe(path.join(dir, f))) s += 2;
  }
  const bin = path.join(dir, 'bin');
  if (U.isDir(bin) && (fileExistsSafe(path.join(bin, 'larp.exe')) || fileExistsSafe(path.join(bin, 'larp-launcher.exe')) || U.isDir(path.join(bin, 'plugins')))) s += 3;
  if (U.isDir(path.join(dir, 'mods')) && (U.isDir(path.join(dir, 'plugins')) || U.isDir(path.join(dir, 'scripts')) || fileExistsSafe(path.join(dir, 'larp-launcher.exe')))) s += 1;
  return s;
}
function resolveLoaderRoot(dir) {
  if (!dir || !U.isDir(dir)) return dir ? path.resolve(dir) : '';
  let current = path.resolve(dir);
  const seen = new Set([current.toLowerCase()]);
  for (let depth = 0; depth < 2; depth++) {
    if (scoreLoaderSignals(current) >= 5) return current;
    const entries = safeEntries(current, 120).filter(e => e.isDirectory());
    let children = entries.filter(e => /vodka|larp|morebetter|more[\s_.-]*better|moonshot|lmb|vise|loader|victory|bogdy|darner|minixs|rdna|launcher|bin/i.test(e.name));
    if (!children.length) children = entries;
    const scored = children.map(e => {
      const p = path.join(current, e.name);
      return { p, s: scoreLoaderSignals(p) };
    }).filter(x => x.s > 0).sort((a, b) => b.s - a.s || a.p.localeCompare(b.p));
    if (!scored.length) return current;
    const next = scored[0].p;
    if (seen.has(next.toLowerCase())) return next;
    seen.add(next.toLowerCase()); current = next;
  }
  return current;
}
function scanLaunchCandidates(root) {
  const out = [];
  const visited = new Set();
  const addDir = (d, relBase, bonus) => {
    const key = realKey(d); if (visited.has(key)) return; visited.add(key);
    for (const e of safeEntries(d, 260)) {
      if (!e.isFile()) continue;
      const isExe = /\.exe$/i.test(e.name);
      const isScript = /\.(cmd|bat)$/i.test(e.name);
      if (!isExe && !isScript) continue;
      if (isExe && (GTA_GAME_EXE_RE.test(e.name) || GTA_AUX_EXE_RE.test(e.name))) continue;
      if (isScript && GTA_AUX_EXE_RE.test(e.name)) continue;
      let pref = bonus;
      if (isExe) pref += 3;
      if (/launcher|play|start|boot|run/i.test(e.name)) pref += 5;
      if (/larp|vodka|vise|vice|lmb|moonshot|victory|darner|minixs/i.test(e.name)) pref += 4;
      if (isScript && !/launcher|launch|start|play|larp|vodka/i.test(e.name)) continue;
      const rel = relBase ? relBase + '\\' + e.name : e.name;
      out.push({ rel, p: path.join(d, e.name), pref });
    }
  };
  addDir(root, '', 4);
  addDir(path.join(root, 'bin'), 'bin', 2);
  for (const child of shallowDirs(root, 24)) {
    const name = path.basename(child);
    if (U.isDir(path.join(child, 'bin')) && /bin|launcher|app/i.test(name)) addDir(path.join(child, 'bin'), name + '\\bin', 1);
    addDir(child, name, 1);
  }
  out.sort((a, b) => b.pref - a.pref || a.rel.localeCompare(b.rel));
  return out;
}

function detectGtaLauncher(dir) {
  if (!dir || !U.isDir(dir)) return { id: 'none', label: '未识别', short: '', kind: 'none', launchPath: '', launchArgs: [], candidates: [], matched: false, rootDir: '', resolvedFrom: '' };
  const originalDir = path.resolve(dir);
  const abs = resolveLoaderRoot(originalDir);
  const resolvedFrom = abs.toLowerCase() !== originalDir.toLowerCase() ? originalDir : '';
  const base = path.basename(abs);
  const origBase = path.basename(originalDir);
  const scored = [];
  for (const p of GTA_LAUNCHER_PROFILES) {
    const exe = findFileDeep(abs, p.files, 1);
    const marker = (p.markers || []).some(rel => findPathDeep(abs, rel, 1));
    const nameHit = !!(p.dirRe && (p.dirRe.test(base) || (origBase !== base && p.dirRe.test(origBase))));
    if (!exe && !marker && !nameHit) continue;
    let score = (exe ? 12 : 0) + (marker ? 5 : 0) + (nameHit ? 2 : 0);
    // 独特启动文件名优先：例如同目录既有 vodka.exe 又有 vodka-rdna.exe 时，rdna 分支更具体
    if (exe) {
      const bn = path.basename(exe).toLowerCase();
      if (p.id === 'vodka-rdna' && bn.includes('rdna')) score += 4;
      if (p.id === 'vodka-continued' && bn.includes('continued')) score += 4;
      if (p.id === 'vodka' && /vodka-rdna/i.test(bn)) score -= 20;
    }
    scored.push({ profile: p, exe, marker, nameHit, score });
  }
  scored.sort((a, b) => b.score - a.score || (a.profile.id === 'lmb' ? -1 : 1));
  const picked = scored[0] || null;
  // 已知启动器都没有可启动文件时，扫描根目录 / bin / 浅层子目录里的普通启动 exe（及少量启动脚本）
  if (!picked || !picked.exe) {
    const exeCands = scanLaunchCandidates(abs);
    if (exeCands.length) {
      const first = exeCands[0];
      const p = picked && picked.profile && (picked.marker || picked.nameHit) ? picked.profile : null;
      const isScript = /\.(cmd|bat)$/i.test(first.p);
      return {
        id: p ? p.id : 'generic-gta-launcher',
        label: p ? p.label : ('自定义启动器（' + path.basename(first.p) + '）'),
        short: p ? p.short : path.basename(first.p, path.extname(first.p)),
        kind: p ? p.id : 'generic',
        launchPath: first.p,
        launchArgs: p && p.launchArgs && /larp-launcher\.exe$/i.test(first.p) ? p.launchArgs.slice() : [],
        candidates: exeCands.map(x => x.p),
        matched: true,
        matchedBy: p ? 'profile+exe-scan' : 'exe-scan',
        script: isScript,
        directory: abs, rootDir: abs, resolvedFrom,
      };
    }
  }
  const p = picked && picked.profile;
  const launchPath = (picked && picked.exe) || '';
  const args = p && p.launchArgs && /larp-launcher\.exe$/i.test(launchPath) ? p.launchArgs.slice() : [];
  return {
    id: p ? p.id : 'none', label: p ? p.label : '未识别', short: p ? p.short : '',
    kind: p ? p.id : 'none', launchPath,
    launchArgs: args,
    candidates: p ? Array.from(new Set((p.files || []).flatMap(rel => [path.join(abs, rel), path.join(abs, 'bin', rel)]))).filter(fileExistsSafe) : [],
    matched: !!(picked && (picked.nameHit || picked.marker)),
    matchedBy: picked ? (picked.exe ? 'file' : (picked.marker ? 'marker' : 'name')) : '',
    directory: abs, rootDir: abs, resolvedFrom,
  };
}

function findInDirs(dirs, names) {
  const wanted = (names || []).map(n => String(n).toLowerCase());
  for (const dir of dirs) {
    if (!dir) continue;
    let ok = false;
    for (const n of wanted) {
      try { if (fs.statSync(path.join(dir, n)).isFile()) { ok = true; break; } } catch {}
    }
    if (ok) { for (const n of wanted) { const p = path.join(dir, n); if (fileExistsSafe(p)) return p; } }
    // Windows / 大小写或实际文件名不完全一致时，再做一次目录枚举匹配
    for (const e of safeEntries(dir, 500)) {
      if (!e.isFile()) continue;
      if (wanted.includes(e.name.toLowerCase())) return path.join(dir, e.name);
    }
  }
  return '';
}
function findDisabledInDirs(dirs, names) {
  const wanted = (names || []).map(n => String(n).toLowerCase());
  for (const dir of dirs) {
    if (!dir) continue;
    for (const e of safeEntries(dir, 600)) {
      if (!e.isFile()) continue;
      const low = e.name.toLowerCase();
      for (const n of wanted) {
        if (!low.startsWith(n)) continue;
        const tail = low.slice(n.length);
        if (/^\.(disabled|disable|off|bak|old)/i.test(tail) || /^(disabled|disable)/i.test(tail)) return path.join(dir, e.name);
      }
    }
  }
  return '';
}
function findDisabledComponent(root, names) {
  const bases = [root, path.join(root, 'bin')];
  const dirs = [];
  const push = d => { if (d && U.isDir(d)) dirs.push(d); };
  for (const base of bases) {
    push(base);
    for (const sub of ['plugins', 'mods', 'scripts']) push(path.join(base, sub));
    for (const e of safeEntries(base, 180)) {
      if (!e.isDirectory()) continue;
      if (/disabled|disable|backup|bak|old|off/i.test(e.name)) {
        push(path.join(base, e.name));
        for (const sub of ['plugins', 'mods', 'scripts']) push(path.join(base, e.name, sub));
      }
    }
  }
  return findDisabledInDirs(Array.from(new Set(dirs)), names);
}
function findKawFile(root) {
  const direct = [path.join(root, 'kaw.exe'), path.join(root, 'tools', 'kaw', 'kaw.exe'), path.join(root, 'bin', 'kaw.exe')];
  for (const p of direct) if (fileExistsSafe(p)) return p;
  const stack = [{ d: path.join(root, 'tools'), depth: 0 }];
  while (stack.length) {
    const { d, depth } = stack.pop();
    for (const e of safeEntries(d, 200)) {
      if (e.isFile() && /^kaw\.exe$/i.test(e.name)) return path.join(d, e.name);
      if (e.isDirectory() && depth < 4) stack.push({ d: path.join(d, e.name), depth: depth + 1 });
    }
  }
  return '';
}
function readLauncherVersion(root, kind) {
  const cands = [];
  const rm = readJsonSafe(path.join(root, 'release-manifest.json'));
  if (rm && /\d/.test(String(rm.version || ''))) cands.push(String(rm.version));
  const lmb = readTextSafe(path.join(root, 'lmb.toml'), 30000);
  for (const key of ['last_version', 'launcher_version', 'version']) {
    const m = new RegExp('^\\s*' + key + '\\s*=\\s*["\']?v?(\\d+(?:\\.\\d+)+)', 'mi').exec(lmb);
    if (m) { cands.push(m[1]); break; }
  }
  for (const rel of ['version.txt', 'vodka.version', 'lmb-version.txt', 'launcher-version.txt', 'bin\\version.txt']) {
    const t = readTextSafe(path.join(root, rel), 300).trim();
    const m = /^v?(\d+(?:\.\d+)+)/i.exec(t);
    if (m) { cands.push(m[1]); break; }
  }
  if (!cands.length) {
    const bv = readJsonSafe(path.join(root, 'bin', 'version.json'));
    const raw = bv && (bv.version || bv.Version || bv.tag || bv.name);
    const m = raw && /(\d+(?:\.\d+)+)/.exec(String(raw));
    if (m) cands.push(m[1]);
  }
  if (!cands.length) {
    const names = [path.basename(root), path.basename(path.dirname(root))].join(' ');
    const patterns = [
      /(?:vodka|larp|darner|victory|minixs|rdna)[_\-\s]*(?:continued[_\-\s]*)?v?(\d+(?:\.\d+)+)/i,
      /(?:morebetter|more[\s_-]*better|moonshot|lmb)[_\-\s]*v?(\d+(?:\.\d+)+)/i,
    ];
    for (const re of patterns) { const m = re.exec(names); if (m) { cands.push(m[1]); break; } }
  }
  const v = cands.find(x => /^\d+(\.\d+)+/.test(x));
  return v ? String(v).replace(/^v/i, '') : '';
}

function detectAdapter(dir) {
  if (!dir || !U.isDir(dir)) return { detected: false, adapter: 'none' };
  const originalDir = path.resolve(dir);
  const gtaL = detectGtaLauncher(originalDir);
  const abs = gtaL.rootDir || resolveLoaderRoot(originalDir);
  const resolvedFrom = abs.toLowerCase() !== originalDir.toLowerCase() ? originalDir : '';
  const binDir = path.join(abs, 'bin');
  const has = (...rels) => rels.some(r => U.exists(path.join(abs, r)));
  const hasBin = (...rels) => rels.some(r => U.exists(path.join(binDir, r)));
  const lmbMarkers = has('lmb.toml', 'larp-launcher.exe', 'larp.exe', 'larp_runtime.dll', 'release-manifest.json') || hasBin('larp.exe', 'larp-launcher.exe');
  const isLmbLayout = gtaL.id === 'lmb' || lmbMarkers || (U.isDir(binDir) && U.isDir(path.join(binDir, 'plugins')) && has('moonshot-setup.json'));
  const rawPluginDirs = [path.join(abs, 'plugins'), path.join(binDir, 'plugins')].filter(U.isDir);
  const pluginDirs = [];
  const seenDir = new Set();
  for (const d of rawPluginDirs) { const k = realKey(d); if (!seenDir.has(k)) { seenDir.add(k); pluginDirs.push(d); } }
  const rawModDirs = [path.join(abs, 'mods'), path.join(binDir, 'mods')].filter(U.isDir);
  const modDirs = [];
  const seenMod = new Set();
  for (const d of rawModDirs) { const k = realKey(d); if (!seenMod.has(k)) { seenMod.add(k); modDirs.push(d); } }
  const activeVisePlugins = [];
  for (const pd of pluginDirs) {
    for (const e of safeEntries(pd, 500)) {
      if (e.isFile() && /^vise-.*\.asi$/i.test(e.name)) activeVisePlugins.push(path.join(pd, e.name));
    }
  }
  const pluginAsi = activeVisePlugins.length;
  const pluginHas = (...rels) => pluginDirs.some(pd => rels.every(r => U.exists(path.join(pd, r))));
  const rootBinDirs = [abs, binDir];
  const allModDirs = modDirs.concat([abs, binDir]);
  const viseCorePath = findInDirs(rootBinDirs, ['vise_core.dll', 'vise-bundle.json', 'vise.ini']) || (activeVisePlugins[0] || '');
  const viceHookPath = findInDirs([abs, binDir].concat(modDirs), ['ViceHook.dll']) || findInDirs([abs, binDir].concat(modDirs), ['ViseLoader.dll']);
  const vicerpfPath = findInDirs([abs, binDir].concat(modDirs), ['vicerpf_mods.dll']);
  const phoneKitPath = findInDirs(pluginDirs, ['phone-kit.asi']) || pluginDirs.map(pd => path.join(pd, 'PhoneKit', 'phone-kit-host.exe')).find(fileExistsSafe) || findInDirs([abs, binDir], ['phone-kit.asi']);
  const luauPath = activeVisePlugins.find(p => /^vise-luau\.asi$/i.test(path.basename(p))) || '';
  const mnkPath = activeVisePlugins.find(p => /^vise-mnk\.asi$/i.test(path.basename(p))) || '';
  const kawPath = findKawFile(abs);
  const disabled = {
    vise_mnk: mnkPath ? '' : findDisabledComponent(abs, ['vise-mnk.asi']),
    vise_luau: luauPath ? '' : findDisabledComponent(abs, ['vise-luau.asi']),
    phone_kit: phoneKitPath ? '' : findDisabledComponent(abs, ['phone-kit.asi']),
    vicerpf_mods: vicerpfPath ? '' : findDisabledComponent(abs, ['vicerpf_mods.dll']),
    vicehook: viceHookPath ? '' : findDisabledComponent(abs, ['ViceHook.dll', 'ViseLoader.dll']),
    vise: viseCorePath ? '' : findDisabledComponent(abs, ['vise_core.dll', 'vise-menu.asi', 'vise-bundle.json']),
  };
  const hasGenericDirs = U.isDir(path.join(abs, 'plugins')) || U.isDir(path.join(binDir, 'plugins')) || modDirs.length > 0 || U.isDir(path.join(abs, 'scripts')) || U.isDir(path.join(binDir, 'scripts'));
  const caps = {
    vise: !!viseCorePath,
    vicehook: !!viceHookPath,
    phone_kit: !!phoneKitPath,
    vicerpf: !!vicerpfPath,
    kaw: !!kawPath,
    asihook: !!viceHookPath,
    luau: !!luauPath,
    mnk: !!mnkPath,
  };
  let kind = 'none', label = '未识别';
  if (gtaL.launchPath && gtaL.id === 'vodka') { kind = 'vodka'; label = 'VODKA 启动器'; }
  else if (gtaL.launchPath && gtaL.id === 'vise') { kind = 'vise-standalone'; label = 'VISE 独立环境'; }
  else if (gtaL.launchPath && gtaL.id !== 'none') { kind = gtaL.id; label = gtaL.label; }
  else if (caps.vise) { kind = 'vise-standalone'; label = 'VISE 独立环境'; }
  else if (hasGenericDirs) { kind = 'generic'; label = '通用 Mod 目录'; }
  else if (gtaL.matched) { kind = gtaL.id; label = gtaL.label; }
  const bundleFile = [path.join(abs, 'vise-bundle.json'), path.join(binDir, 'vise-bundle.json')].find(p => U.exists(p));
  const bundle = (bundleFile && readJsonSafe(bundleFile)) || {};
  const iniFile = [path.join(abs, 'vise.ini'), path.join(binDir, 'vise.ini')].find(p => U.exists(p));
  const ini = iniFile ? readTextSafe(iniFile) : '';
  const iniFlag = (k) => { const m = new RegExp('^\\s*' + k + '\\s*=\\s*([^\\r\\n#]+)', 'm').exec(ini); return m ? m[1].trim().toLowerCase() : ''; };
  let launcherVersion = readLauncherVersion(abs, kind);
  const viseVersion = String(bundle.version || bundle.vise_version || '').replace(/^v/i, '');
  if (!launcherVersion && kind === 'vise-standalone') launcherVersion = viseVersion;
  return {
    detected: kind !== 'none', adapter: kind, label, launcherLabel: gtaL.label, launcherShort: gtaL.short || '', launcherExe: gtaL.launchPath || '',
    launchArgs: Array.isArray(gtaL.launchArgs) ? gtaL.launchArgs : [],
    launchKind: gtaL.id, launchCandidates: gtaL.candidates || [],
    rootDir: abs, resolvedFrom: resolvedFrom || gtaL.resolvedFrom || '',
    launcherVersion, viseVersion,
    vicehookAbi: String(bundle.vicehook_abi || bundle.vicehookAbi || ''),
    targetBuild: String(bundle.target_build || bundle.targetBuild || ''),
    bundleVersion: String(bundle.version || ''),
    capabilities: caps, pluginAsiCount: pluginAsi, visePlugins: activeVisePlugins.map(p => path.basename(p)),
    vicePluginsCount: activeVisePlugins.length,
    keyPaths: { vise: viseCorePath || '', vicehook: viceHookPath || '', vicerpf: vicerpfPath || '', phoneKit: phoneKitPath || '', luau: luauPath || '', mnk: mnkPath || '', kaw: kawPath || '' },
    disabled,
    ini: { luauWatch: iniFlag('enable_luau_watch'), tickHz: iniFlag('tick_hz'), updateReminder: iniFlag('update_reminder') },
  };
}

function countDir(dir) { try { return fs.readdirSync(dir).filter(f => !f.startsWith('.')).length; } catch { return 0; } }
function quickModCounts(dir) {
  const abs = dir ? path.resolve(dir) : '';
  const binDir = path.join(abs, 'bin');
  const seenPluginDirs = new Set();
  const pluginDirs = [path.join(abs, 'plugins'), path.join(binDir, 'plugins')].filter(d => U.isDir(d) && !seenPluginDirs.has(realKey(d)) && seenPluginDirs.add(realKey(d)));
  const seenModDirs = new Set();
  const modDirs = [path.join(abs, 'mods'), path.join(binDir, 'mods')].filter(d => U.isDir(d) && !seenModDirs.has(realKey(d)) && seenModDirs.add(realKey(d)));
  let apps = 0;
  for (const sd of [path.join(abs, 'scripts'), path.join(binDir, 'scripts')]) {
    try { apps = Math.max(apps, fs.readdirSync(path.join(sd, 'phone_kit', 'apps')).filter(d => U.isDir(path.join(sd, 'phone_kit', 'apps', d))).length); } catch {}
  }
  let plugins = 0;
  for (const pd of pluginDirs) {
    try { plugins += fs.readdirSync(pd).filter(f => /\.(asi|dll)$/i.test(f) && !/^vise-/i.test(f) && !/^phone-kit/i.test(f)).length; } catch {}
  }
  let modsTop = 0;
  for (const md of modDirs) {
    try { modsTop += fs.readdirSync(md).filter(f => /\.(asi|dll)$/i.test(f) && !/^(vicerpf_mods|viseloader|phone-kit|vise_core|vicehook|uikit)/i.test(f)).length; } catch {}
  }
  let rpf = 0;
  for (const md of modDirs) {
    try { rpf += fs.readdirSync(path.join(md, 'rpf')).filter(f => /\.rpf$/i.test(f)).length; } catch {}
  }
  return { apps, plugins, mods: modsTop, rpf, total: apps + plugins + modsTop };
}

function baseProfiles() {
  return [
    {
      id: 'vodka-081-vise-099', launcher: 'VODKA + VISE', launcherVersion: '0.8.1', viseVersion: '0.9.9',
      vicehookAbi: '0.30.0', badge: '稳妥推荐', status: 'recommended',
      score: 92, stability: 96, compat: 95, freshness: 64,
      reasons: ['你当前实机验证过的组合：VODKA 0.8.1 + VISE 0.9.9（ViceHook ABI 0.30.0）', '已有 Mod、全反射补丁、phone-kit App 与存档环境无需迁移', '不追新，风险最低'],
      bestFor: '日常游玩、Mod 较多、不想重测兼容性的环境',
      caveats: ['对新版 VISE 专属 API 的插件可能不兼容', '需要新功能时再考虑升级，不要为了小版本号折腾'],
    },
    {
      id: 'vodka-081-vise-0910', launcher: 'VODKA + VISE', launcherVersion: '0.8.1', viseVersion: '0.9.10',
      vicehookAbi: '', badge: '谨慎测试', status: 'testing',
      score: 78, stability: 68, compat: 74, freshness: 88,
      reasons: ['VISE 更新，适合只测试插件/脚本兼容性', '保留 VODKA 0.8.1 可以少动画面与帧生成配置'],
      bestFor: '愿意备份后用测试目录验证新版插件的人',
      caveats: ['此前实测出现过兼容问题并回退；切换前必须备份整个 VODKA 目录', '安装器只支持当前 loaderDir，切换版本前请先停用测试 Mod 或保留快照'],
    },
    {
      id: 'vodka-092', launcher: 'VODKA + VISE', launcherVersion: '0.9.2', viseVersion: '',
      vicehookAbi: '', badge: '画质尝鲜', status: 'testing',
      score: 71, stability: 62, compat: 66, freshness: 82,
      reasons: ['内置新版画质与全反射路线', '适合单独测试画面，再决定是否迁移'],
      bestFor: '想对比新画质效果、愿意逐项复测 Mod 的环境',
      caveats: ['离线纯净版曾出现贴图加载滞后、显存占用高与卡顿记录', '与 0.8.1 的 OptiScaler 四倍帧生成/全反射补丁配置不通用，切勿直接覆盖原目录'],
    },
    {
      id: 'vise-099-standalone', launcher: 'VISE 独立版', launcherVersion: '', viseVersion: '0.9.9',
      vicehookAbi: '0.30.0', badge: '轻量可用', status: 'available',
      score: 66, stability: 72, compat: 60, freshness: 66,
      reasons: ['不依赖 VODKA 大版本，目录结构更轻', '适合只放 VISE 插件 + phone-kit App 的干净环境'],
      bestFor: '只折腾 VISE 插件、不要画质补丁与帧生成的环境',
      caveats: ['当前本机未检测到独立版目录（如已安装可在设置里切换 loaderDir）', '不提供 VODKA 的画质与帧生成能力'],
    },
    {
      id: 'generic-loader', launcher: '通用 ASI / DLL 加载器', launcherVersion: '', viseVersion: '',
      vicehookAbi: '', badge: '兜底适配', status: 'available',
      score: 52, stability: 60, compat: 45, freshness: 40,
      reasons: ['按标准 plugins / scripts / mods 目录结构识别与安装', '没有 VISE 时仍可管理普通 ASI / DLL Mod'],
      bestFor: '其他自定义加载器或手动目录',
      caveats: ['无法保证 VISE 插件、phone-kit App、RPF 覆写的前置与加载顺序', '仅作为兜底，不建议作为主力启动器'],
    },
  ];
}

function detectLoaderDirs(config) {
  const out = [];
  const seen = new Set();
  const add = (dir) => {
    if (!dir) return;
    const norm = path.resolve(dir);
    if (!U.isDir(norm)) return;
    const ad = detectAdapter(norm);
    if (!ad.detected) return;
    const eff = ad.rootDir || norm;
    const key = eff.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ path: eff, configuredPath: norm.toLowerCase() === key ? undefined : norm, ...ad });
  };
  add(config.loaderDir);
  // 也查找当前加载器目录的兄弟目录（不递归多找，最多 5 个），兼容父目录套版本子目录
  try {
    if (config.loaderDir) {
      const eff = resolveLoaderRoot(config.loaderDir) || config.loaderDir;
      const parent = path.dirname(path.resolve(eff));
      let entries = [];
      try { entries = fs.readdirSync(parent, { withFileTypes: true }); } catch {}
      let added = 0;
      for (const e of entries) {
        if (added >= 5) break;
        if (!e.isDirectory()) continue;
        if (!/vodka|vise|vicehook|loader|larp|morebetter|more[\s_.-]*better|moonshot|lmb|victory|bogdy|darner|minixs|rdna/i.test(e.name)) continue;
        const full = path.join(parent, e.name);
        const effChild = resolveLoaderRoot(full);
        if (seen.has(path.resolve(effChild).toLowerCase())) continue;
        const ad = detectAdapter(full);
        if (ad.detected) { add(full); added++; }
      }
    }
  } catch {}
  return out;
}

function buildRecommendation(profiles, currentProfile) {
  const sorted = profiles.slice().sort((a, b) => (b.score || 0) - (a.score || 0));
  const top = sorted[0];
  return {
    profileId: top.id,
    title: top.title || (top.launcher + (top.launcherVersion ? ' ' + top.launcherVersion : '') + (top.viseVersion ? ' + VISE ' + top.viseVersion : '')),
    reason: top.isCurrent ? '当前正在使用，综合评分最高：已实机验证且无需迁移，最稳妥。' : (top.reasons && top.reasons[0]) || '综合评分最高',
    advice: currentProfile && top.isCurrent ? '保持现状即可；只有确实需要新功能时再考虑测试版，切换前先备份当前加载器目录。' : '不要直接覆盖现有目录，先备份并另建测试目录。',
    disclaimer: '本机兼容评分由内置规则与本机扫描结果估算（满分 100）；完整社区排行见下一栏。',
  };
}

async function getLauncherReport(config, opts = {}) {
  const cfg = config || S.getConfig();
  const detected = detectLoaderDirs(cfg);
  const curRaw = cfg.loaderDir ? path.resolve(cfg.loaderDir) : '';
  const curResolved = curRaw ? (resolveLoaderRoot(curRaw) || curRaw) : '';
  const curPath = curResolved || curRaw;
  const curDetected = detected.find(d => d.path.toLowerCase() === curPath.toLowerCase() || (d.configuredPath && d.configuredPath.toLowerCase() === curRaw.toLowerCase()) || d.path.toLowerCase() === curRaw.toLowerCase()) || null;
  let running = [];
  try { running = await P.runningProcesses(); } catch {}

  let current = null;
  if (curDetected) {
    curDetected.launcherVersion = curDetected.launcherVersion || (curDetected.adapter === 'vodka' ? String(cfg.vodkaVersion || '').replace(/^v/i, '') : '');
    const counts = quickModCounts(curDetected.path);
    const health = [
      { id: 'launcher', label: '启动器主程序', ok: !!(curDetected.launcherExe && fileExistsSafe(curDetected.launcherExe)) || curDetected.adapter === 'vodka' || curDetected.adapter === 'vise-standalone', detail: curDetected.launcherLabel || curDetected.label + (curDetected.launcherExe ? ' · ' + path.basename(curDetected.launcherExe) : (curDetected.launcherVersion ? ' ' + curDetected.launcherVersion : '')) },
      { id: 'vise', label: 'VISE 核心', ok: !!curDetected.capabilities.vise, detail: curDetected.viseVersion ? 'v' + curDetected.viseVersion : (curDetected.capabilities.vise ? '已检测到 VISE 文件' : '未检测到') },
      { id: 'vicehook', label: 'ViceHook / ASI 加载', ok: !!curDetected.capabilities.vicehook, detail: curDetected.vicehookAbi ? 'ABI ' + curDetected.vicehookAbi : (curDetected.capabilities.vicehook ? '已检测到' : '未检测到') },
      { id: 'phone_kit', label: 'phone-kit 手机插件', ok: !!curDetected.capabilities.phone_kit, detail: curDetected.capabilities.phone_kit ? 'plugins\\phone-kit.asi' : '未检测到' },
      { id: 'vicerpf', label: 'vicerpf RPF 挂载', ok: !!curDetected.capabilities.vicerpf, detail: curDetected.capabilities.vicerpf ? 'mods\\vicerpf_mods.dll' : '未检测到' },
      { id: 'game_dir', label: '游戏目录', ok: U.isDir(cfg.gameDir || ''), detail: cfg.gameDir || '未设置' },
      { id: 'not_running', label: '游戏未运行（安装/停用安全）', ok: running.length === 0, detail: running.length ? '正在运行：' + running.join('、') : '当前未检测到游戏 / VODKA 进程' },
    ];
    current = {
      ...curDetected,
      path: curDetected.path,
      label: curDetected.label,
      displayVersion: [curDetected.launcherLabel && curDetected.launcherLabel !== '未识别' ? curDetected.launcherLabel + (curDetected.launcherVersion ? ' ' + curDetected.launcherVersion : '') : (curDetected.adapter === 'vodka' ? 'VODKA（版本未标注）' : curDetected.label), curDetected.viseVersion ? 'VISE ' + curDetected.viseVersion : ''].filter(Boolean).join(' + '),
      counts, health, running,
    };
  }

  const profiles = baseProfiles().map(p => ({ ...p }));
  // Add a dynamic profile if the detected launcher combination is unknown to the built-in list.
  if (current) {
    const match = profiles.find(p => {
      if (current.adapter === 'vodka' && p.launcherVersion && current.launcherVersion && p.launcherVersion !== current.launcherVersion) return false;
      if (current.adapter === 'vodka' && p.launcherVersion && !current.launcherVersion) return false;
      if (current.adapter === 'vise-standalone' && !/独立/.test(p.launcher)) return false;
      if (current.adapter === 'generic' && !/通用/.test(p.launcher)) return false;
      if (p.viseVersion && current.viseVersion && p.viseVersion !== current.viseVersion) return false;
      if (p.viseVersion && !current.viseVersion && /VISE/.test(p.launcher)) return false;
      return true;
    });
    if (match) {
      match.isCurrent = true;
      match.score = Math.min(99, (match.score || 80) + 3);
      match.currentDetail = current.displayVersion + ' · ' + current.path;
    } else {
      const launcherName = curDetected.launcherLabel && curDetected.launcherLabel !== '未识别' ? curDetected.launcherLabel : (current.adapter === 'vodka' ? 'VODKA' : current.adapter === 'vise-standalone' ? 'VISE 独立版' : '通用 Mod 目录');
      const dyn = {
        id: 'detected-custom', launcher: launcherName,
        launcherVersion: current.launcherVersion || '', viseVersion: current.viseVersion || '', vicehookAbi: current.vicehookAbi || '',
        badge: '本机当前', status: 'current', isCurrent: true,
        score: 82, stability: 80, compat: current.capabilities.vise ? 80 : 55, freshness: 65,
        reasons: ['根据本机实际扫描到的目录生成', '已读取 vise-bundle.json / 关键文件判断能力'],
        bestFor: '你当前正在使用的环境', caveats: ['该组合不在内置记录中，建议只在备份后测试改动'],
        currentDetail: current.displayVersion + ' · ' + current.path,
      };
      profiles.push(dyn);
    }
  }
  // If the user has a custom loader path but no detection, add a soft entry so settings mistakes are visible.
  if (cfg.loaderDir && !curDetected) {
    profiles.push({
      id: 'invalid-current', launcher: '未识别的加载器目录', launcherVersion: '', viseVersion: '', badge: '需检查',
      status: 'invalid', isCurrent: true, score: 20, stability: 10, compat: 10, freshness: 0,
      reasons: ['当前设置的 loaderDir 没有检测到 VODKA / VISE / plugins / mods 结构'],
      bestFor: '—', caveats: ['请到「路径与适配」确认加载器目录是否正确'],
      currentDetail: cfg.loaderDir,
    });
  }
  for (const p of profiles) {
    p.title = [p.launcher, p.launcherVersion ? p.launcherVersion : '', p.viseVersion ? 'VISE ' + p.viseVersion : ''].filter(Boolean).join(' ');
    p.current = !!p.isCurrent;
  }
  const ranked = profiles.slice().sort((a, b) => (b.score || 0) - (a.score || 0));
  ranked.forEach((p, i) => { p.rank = i + 1; });
  const localRecommendation = buildRecommendation(ranked, current && ranked.find(p => p.isCurrent));

  let liveCom;
  if (opts.offline) liveCom = CL.buildFallback('');
  else { try { liveCom = await CL.getLiveCommunity({ force: !!opts.refresh }); } catch (e) { liveCom = CL.buildFallback(e && e.message ? e.message : String(e)); } }

  // 2.3.4：启动器排行以社区实测主榜为准（Vice Port Radar / gta6pclab）。
  // 原先的“本机适配组合评分”只是根据本机文件算出的本地建议，不再冒充社区排行。
  const isCurrentRow = (row) => {
    if (!current || !row) return false;
    const n = String(row.name || row.launcher || '').trim();
    const id = String(row.id || '').toLowerCase();
    if (current.adapter === 'vodka-continued') return /vodka[\s_-]*continued|vodka continued/i.test(n) || /vodka-continued/.test(id);
    if (current.adapter === 'vodka') return /^vodka$/i.test(n);
    if (current.adapter === 'lmb') return /larp\s*more\s*better|\blmb\b/i.test(n) || /larp-more-better/.test(id);
    if (current.adapter === 'larpcity') return /larpcity|^larp$|cnf/i.test(n) || /larpcity/.test(id);
    if (current.adapter === 'larp-amd') return /larp[\s_-]*amd/i.test(n) || /larp-amd/.test(id);
    if (current.adapter === 'vodka-rdna') return /vodka[\s_-]*rdna/i.test(n) || /vodka-rdna/.test(id);
    if (current.adapter === 'minixs') return /minixs|mini[\s_-]*xs/i.test(n) || /minixs/.test(id);
    if (current.adapter === 'victory') return /victory|bogdy/i.test(n) || /victory/.test(id);
    if (current.adapter === 'darner') return /darner/i.test(n) || /darner/.test(id);
    return false;
  };
  const communityRanking = (liveCom.ranking || []).map(r => ({
    ...r,
    launcher: r.name,
    launcherVersion: r.version || '',
    isCurrent: isCurrentRow(r),
  }));
  const offBoardItems = (liveCom.offBoardItems || (C.RANKING || []).filter(x => !communityRanking.some(r => r.id === x.id)).map(x => ({ ...x, live: false }))).map(r => ({
    ...r,
    launcher: r.name,
    launcherVersion: r.version || '',
    isCurrent: isCurrentRow(r),
  }));
  let recommendation = localRecommendation;
  if (communityRanking.length) {
    const top = communityRanking[0];
    const curText = current ? (current.displayVersion || current.label) : '';
    recommendation = {
      profileId: top.id || '',
      title: top.name + (top.score != null ? ' · ' + top.score + ' 分' : ''),
      reason: top.tagline || top.summary || ('社区主榜第 ' + top.rank + ' 名'),
      advice: curText ? ('你当前环境是 ' + curText + '，已实机跑通；换启动器前先备份整个加载器目录，不要直接覆盖旧环境。') : '切换启动器前先备份并另建目录。',
      disclaimer: '社区排名来自 Vice Port Radar 日报；本机适配组合另作本地兼容参考。',
      source: liveCom.live && liveCom.live.reportUrl ? liveCom.live.reportUrl : '',
    };
  }

  const adapters = [
    { id: 'vodka', name: 'VODKA 启动器', detail: '识别 vodka-launcher.exe / vodka.exe / plugins / mods / scripts，支持 0.8.1 与 0.9.x 目录结构', supported: true },
    { id: 'vodka-continued', name: 'Vodka Continued（VODKA 继续）', detail: '识别 vodka-continued-launcher.exe / vodka-continued.exe，支持 1.0.x 与 1.1.x 目录结构', supported: true },
    { id: 'lmb', name: 'Larp More Better（LMB）', detail: '识别 larp-launcher.exe / larp.exe / bin\\larp.exe 与 lmb.toml，可管理 mods、plugins、scripts', supported: true },
    { id: 'larpcity', name: 'LarpCity / LARP', detail: '识别 series-x.cmd / bin\\larp.exe，通过目录布局管理 Mod；AMD 分支 larp-amd 同样支持', supported: true },
    { id: 'vodka-rdna', name: 'VODKA-RDNA', detail: '识别 vodka-rdna.exe / vodka.exe 等 VODKA 分支启动文件', supported: true },
    { id: 'minixs', name: 'MiniXS', detail: '识别 MiniXS.exe 与 mods / plugins / scripts 目录', supported: true },
    { id: 'victory', name: 'VIctory / victory-bogdy', detail: '识别 VIctory-Bogdy-Launcher.exe / VIctory.exe 等启动文件', supported: true },
    { id: 'darner', name: 'Darner', detail: '识别 Darner.exe / darner.exe 等启动文件', supported: true },
    { id: 'vise-standalone', name: 'VISE 独立环境', detail: '有 vise_core.dll / vise-bundle.json 即可识别，管理 VISE 插件、Luau 脚本与手机 App', supported: true },
    { id: 'generic', name: '通用 ASI / DLL 目录', detail: '按 plugins / scripts / mods 标准目录与文件夹内普通启动 exe 管理，缺少前置时只提示不乱放', supported: true },
  ];

  // Snapshot source info for settings UI: e.g. current bundle summary
  return {
    ok: true, current, launchers: detected.map(d => ({ path: d.path, kind: d.adapter, label: d.label, launcherVersion: d.launcherVersion || (d.adapter === 'vodka' ? String(cfg.vodkaVersion || '').replace(/^v/i, '') : ''), viseVersion: d.viseVersion, isCurrent: curPath.toLowerCase() === d.path.toLowerCase() || (d.configuredPath && curPath.toLowerCase() === d.configuredPath.toLowerCase()) })),
    ranking: communityRanking, offBoardItems, localRanking: ranked, recommendation, adapters,
    community: {
      snapshot: liveCom.snapshot,
      ranking: communityRanking,
      offBoard: liveCom.offBoard || offBoardItems.map(x => x.name),
      offBoardItems,
      live: liveCom.live,
      sources: liveCom.sources,
      note: liveCom.note,
      extras: C.EXTRAS,
      modTools: C.MOD_TOOLS,
      trainers: C.TRAINERS,
      trainerHub: C.TRAINER_HUB,
    },
    generatedAt: new Date().toISOString(),
  };
}

module.exports = { detectAdapter, detectGtaLauncher, resolveLoaderRoot, GTA_LAUNCHER_PROFILES, discover: detectLoaderDirs, getLauncherReport, baseProfiles };