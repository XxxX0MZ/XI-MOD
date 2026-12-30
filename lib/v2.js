'use strict';
try { require('dns').setDefaultResultOrder('ipv4first'); } catch {}
/*
 * XI MOD 2.0 core: 多游戏库 · 按需精校 · 四站发现 · 内置多线程下载
 * 说明：所有探测结果都带证据与置信度；未精校的游戏不直接写盘。
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');
const { URL } = require('url');

const S = require('./store');
const U = require('./util');
const L = require('./library');
const P = require('./prereqs');
const PR = require('./v2-prereqs');
const LAUNCH = require('./launchers');
const PLUS = require('./v2-plus');
const CAT = require('./catalog');
const CONTENT = require('./v2-content');
const LCAT = require('./v2-library-catalog');
const SEARCH_TRANS = require('./v2-search-translate');
const G6M = require('./v2-gta6mod');
const TDM = require('./v2-3dm');
const MRD = require('./v2-modrinth');
const MOD_COMM = require('./v2-mod-communities');
const PROG = require('./v2-progress');
const A = require('./analyzer');
const NEXUS = require('./v2-nexus');
const IMPORT = require('./v2-import');
const INSTALLER = require('./installer');
const SYNC = require('./v2-source-sync');
const GAMECAT = require('./v2-game-catalog');
const ACH = require('./v2-steam-achievements');
const LIFE = require('./v2-mods-lifecycle');
const COLL = require('./v2-collections');
const AV = require('./v2-antivirus');
const FLING = require('./v2-fling');
const UI18N = require('./v2-i18n');
const TOOLS = require('./v2-game-tools');
const X = require('./v2-extras');
const MOTRIX = require('./v2-motrix');

const V2_DIR = path.join(S.dirs.data, 'v2');
const PROFILES_FILE = path.join(V2_DIR, 'profiles.json');
const SETTINGS_FILE = path.join(V2_DIR, 'settings.json');
const STEAM_CFG_FILE = path.join(V2_DIR, 'steam-api.json');
const CUSTOM_FILE = path.join(V2_DIR, 'custom-games.json');
const REMOTE_FILE = path.join(V2_DIR, 'remote-games.json');
const HIDDEN_FILE = path.join(V2_DIR, 'hidden-games.json');
const LIBRARY_FILE = path.join(V2_DIR, 'library-games.json');
const REMOVED_FILE = path.join(V2_DIR, 'removed-games.json');
const MODINDEX_FILE = path.join(V2_DIR, 'mod-index.json');
const DL_INDEX_FILE = path.join(V2_DIR, 'downloads-index.json');
const CACHE_DIR = path.join(V2_DIR, 'cache');
const PARTS_DIR = path.join(V2_DIR, 'parts');
const SAVES_DIR = path.join(V2_DIR, 'saves');
const DOWNLOADS_DIR = S.dirs.downloads || path.join(S.dirs.data, 'downloads');
[V2_DIR, CACHE_DIR, PARTS_DIR, SAVES_DIR, DOWNLOADS_DIR].forEach(d => { try { fs.mkdirSync(d, { recursive: true }); } catch {} });

function readJson(file, def) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return def; }
}
function writeJson(file, obj) {
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(obj, null, 2), 'utf8'); } catch {}
}
function nowIso() { return new Date().toISOString(); }
function sha1(s) { return crypto.createHash('sha1').update(String(s)).digest('hex'); }
function clampNum(n, a, b, d) { n = Number(n); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; }
function safeName(s) {
  let n = String(s || '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/^\.+/, '').trim();
  if (!n) n = 'download.bin';
  if (n.length > 150) { const ext = path.extname(n).slice(0, 12); n = n.slice(0, 150 - ext.length) + ext; }
  return n;
}
function uniquePath(dir, name) {
  let p = path.join(dir, name); if (!fs.existsSync(p)) return p;
  const ext = path.extname(name), base = name.slice(0, name.length - ext.length);
  for (let i = 2; i < 999; i++) { p = path.join(dir, `${base} (${i})${ext}`); if (!fs.existsSync(p)) return p; }
  return path.join(dir, `${base} (${Date.now()})${ext}`);
}
function isDirSafe(p) { try { return !!p && fs.existsSync(p) && fs.statSync(p).isDirectory(); } catch { return false; } }
function isFileSafe(p) { try { return !!p && fs.existsSync(p) && fs.statSync(p).isFile(); } catch { return false; } }
async function publicFetch(rawUrl, opts) {
  let cur = String(rawUrl || '');
  opts = opts || {};
  for (let i = 0; i < 6; i++) {
    await U.assertPublicHttpUrl(cur);
    const r = await fetch(cur, Object.assign({}, opts, { redirect: 'manual' }));
    const loc = r.status >= 300 && r.status < 400 ? r.headers.get('location') : '';
    if (loc) {
      try { await r.body && await r.body.cancel(); } catch {}
      cur = new URL(loc, cur).href;
      continue;
    }
    return { r, finalUrl: cur };
  }
  throw new Error('重定向次数过多');
}

/* ------------------------------------------------------------------ */
/* 设置                                                                 */
/* ------------------------------------------------------------------ */
const DEFAULT_SETTINGS = { connections: 8, manifestUrl: '', nexusApiKey: '', curseApiKey: '', modioApiKey: '', steamWebApiKey: '', githubToken: '', githubRepo: '', virusTotalApiKey: '', language: 'auto', autoRefreshCatalog: true, autoSyncCatalog: true, autoCheckUpdate: true, reduceMotion: false, theme: 'dark', themeSkin: 'default', themeBgColor: '#0b1220', themeBgImage: '', customSources: '', coverProxy: true, uiScale: 100, uiOpacity: 100, gamepad: true, welcomeSeen: false, nightlySync: false, nightlyHour: 3, saveAutoSnapshot: true, wallpaperAutoFollow: true, wallpaperSource: '', wallpaperSyncedAt: '', wallpaperFingerprint: '', showAdult18: false };
const THEME_SKINS = ['default', 'christmas', 'spring', 'custom-color', 'custom-image', 'wallpaper', 'obsidian', 'pearl', 'arctic', 'amethyst', 'emerald', 'ember'];
const SECRET_SETTING_KEYS = ['nexusApiKey', 'curseApiKey', 'modioApiKey', 'steamWebApiKey', 'githubToken', 'virusTotalApiKey'];
function decryptSettings(raw) {
  const out = { ...(raw || {}) };
  for (const k of SECRET_SETTING_KEYS) if (typeof out[k] === 'string' && out[k].startsWith('dpapi:')) out[k] = U.dpapiUnprotect(out[k]);
  return out;
}
function settingsForDisk(s) {
  const out = { ...s };
  for (const k of SECRET_SETTING_KEYS) if (out[k] && !String(out[k]).startsWith('dpapi:')) { try { out[k] = U.dpapiProtect(String(out[k])); } catch {} }
  return out;
}
function readSteamCfg() {
  const c = readJson(STEAM_CFG_FILE, {});
  if (typeof c.apiKey === 'string' && c.apiKey.startsWith('dpapi:')) {
    try { c.apiKey = U.dpapiUnprotect(c.apiKey); } catch { c.apiKey = ''; }
  }
  return c;
}
function writeSteamCfg(cfg) {
  const out = { ...(cfg || {}) };
  if (out.apiKey && !String(out.apiKey).startsWith('dpapi:')) { try { out.apiKey = U.dpapiProtect(String(out.apiKey)); } catch {} }
  writeJson(STEAM_CFG_FILE, out);
}
/* 2.3.18 前新手引导只记在 localStorage，而 WebView2 以前每次换随机端口，导致老用户升级后又被当成新用户。
   进程启动时若已存在任何用户数据文件，就把这份旧数据视为见过引导，直接迁移为 welcomeSeen=true。 */
const LEGACY_PROFILE_AT_BOOT = (() => {
  for (const f of [SETTINGS_FILE, PROFILES_FILE, CUSTOM_FILE, REMOTE_FILE, LIBRARY_FILE, REMOVED_FILE, MODINDEX_FILE, STEAM_CFG_FILE]) {
    try { if (fs.existsSync(f) && fs.statSync(f).size > 2) return true; } catch {}
  }
  return false;
})();
function getSettings() {
  const raw = decryptSettings(readJson(SETTINGS_FILE, {}));
  if (!pObj(raw, 'welcomeSeen') && LEGACY_PROFILE_AT_BOOT) {
    raw.welcomeSeen = true;
    try { writeJson(SETTINGS_FILE, settingsForDisk({ ...DEFAULT_SETTINGS, ...raw })); } catch {}
  }
  return { ...DEFAULT_SETTINGS, ...raw };
}
function saveSettings(patch) {
  const cur = getSettings();
  for (const k of Object.keys(DEFAULT_SETTINGS)) {
    if (pObj(patch, k)) {
      if (k === 'connections') cur[k] = clampNum(patch[k], 1, 16, 8);
      else if (k === 'uiScale') cur[k] = Math.round(clampNum(patch[k], 75, 150, 100));
      else if (k === 'uiOpacity') cur[k] = Math.round(clampNum(patch[k], 50, 100, 100));
      else if (k === 'nightlyHour') cur[k] = Math.round(clampNum(patch[k], 0, 23, 3));
      else if (k === 'theme') cur[k] = ['dark', 'light', 'auto'].includes(String(patch[k])) ? String(patch[k]) : 'dark';
      else if (k === 'customSources') cur[k] = String(patch[k] == null ? '' : patch[k]).trim().slice(0, 16000);
      else if (k === 'themeSkin') cur[k] = THEME_SKINS.includes(String(patch[k])) ? String(patch[k]) : 'default';
      else if (k === 'themeBgColor') cur[k] = /^#[0-9a-fA-F]{6}$/.test(String(patch[k] || '')) ? String(patch[k]).toLowerCase() : '#0b1220';
      else if (k === 'themeBgImage') cur[k] = String(patch[k] == null ? '' : patch[k]).trim().slice(0, 2000);
      else if (k === 'language') cur[k] = (String(patch[k]) === 'auto' || UI18N.CODES.includes(String(patch[k]))) ? String(patch[k]) : 'auto';
      else if (typeof DEFAULT_SETTINGS[k] === 'boolean') cur[k] = !!patch[k];
      else cur[k] = String(patch[k] == null ? '' : patch[k]).trim();
    }
  }
  writeJson(SETTINGS_FILE, settingsForDisk(cur));
  return cur;
}
function pObj(o, k) { return o && Object.prototype.hasOwnProperty.call(o, k); }
function publicSettings() {
  const s = getSettings();
  return {
    connections: s.connections, manifestUrl: s.manifestUrl, githubRepo: s.githubRepo || '', autoRefreshCatalog: s.autoRefreshCatalog, reduceMotion: s.reduceMotion, theme: s.theme || 'dark', themeSkin: THEME_SKINS.includes(String(s.themeSkin || '')) ? String(s.themeSkin) : 'default', themeBgColor: /^#[0-9a-fA-F]{6}$/.test(String(s.themeBgColor || '')) ? String(s.themeBgColor).toLowerCase() : '#0b1220', themeBgImage: String(s.themeBgImage || ''), customSources: String(s.customSources || ''), language: s.language || 'auto', coverProxy: s.coverProxy !== false, uiScale: clampNum(s.uiScale, 75, 150, 100), uiOpacity: clampNum(s.uiOpacity, 50, 100, 100), gamepad: s.gamepad !== false, welcomeSeen: s.welcomeSeen === true,
    hasNexusKey: !!s.nexusApiKey, hasCurseKey: !!s.curseApiKey, hasModioKey: !!s.modioApiKey, hasSteamKey: !!s.steamWebApiKey, hasGithubToken: !!s.githubToken, hasVtKey: !!s.virusTotalApiKey,
    autoSyncCatalog: s.autoSyncCatalog !== false,
    autoCheckUpdate: s.autoCheckUpdate !== false,
    nightlySync: s.nightlySync === true,
    nightlyHour: Math.round(clampNum(s.nightlyHour, 0, 23, 3)),
    saveAutoSnapshot: s.saveAutoSnapshot !== false,
    wallpaperAutoFollow: s.wallpaperAutoFollow !== false,
    wallpaperSource: String(s.wallpaperSource || ''),
    wallpaperSyncedAt: String(s.wallpaperSyncedAt || ''),
    wallpaperFingerprint: String(s.wallpaperFingerprint || ''),
    showAdult18: s.showAdult18 === true,
    defaultGithubRepo: builtinUpdateRepo(),
    resolvedGithubRepo: updateRepo(),
    nexusKeyTail: s.nexusApiKey ? s.nexusApiKey.slice(-4) : '', curseKeyTail: s.curseApiKey ? s.curseApiKey.slice(-4) : '', vtKeyTail: s.virusTotalApiKey ? s.virusTotalApiKey.slice(-4) : '',
  };
}
AV.configure({ dataDir: V2_DIR, getSettings: () => getSettings() });
UI18N.configure({ dataDir: V2_DIR });
X.configure({ getGames, getGame, getGameMods, getGtaLibraryCached, getPrereqs, listSaves, backupSaves, listDownloads });
FLING.configure({
  dataDir: V2_DIR,
  getGameBaseDir: async (gameId) => {
    if (!gameId) return '';
    try {
      const def = allGameDefs().find(g => g.id === gameId); if (!def) return '';
      const det = detectGamePath(def);
      const prof = getProfile(gameId);
      const adapter = adapterFor(def, det, prof);
      for (const p of [adapter && adapter.gameDir, adapter && adapter.loaderDir, det && det.gameDir, det && det.loaderDir]) if (p && isDirSafe(p)) return p;
    } catch {}
    return '';
  },
});
SYNC.configure({
  getGames: () => userLibraryDefs(),
  getSettings: () => getSettings(),
  getSteamConfig: () => readSteamCfg(),
});
NEXUS.configure({ getSettings: () => getSettings() });
LCAT.configure({ getSettings: () => getSettings() });

/* ------------------------------------------------------------------ */
/* 内置 12 款游戏预设（其他游戏通过「添加游戏」/「联网更新」进入，不设上限）   */
/* ------------------------------------------------------------------ */
const SEED_GAMES = [
  {
    id: 'gta6', name: 'Grand Theft Auto VI', short: 'GTA VI', tagline: '罪恶之城 · 阳光、霓虹与野心', genres: ['开放世界', '动作冒险'], year: '2026', deep: true,
    cover: '/covers-md/gta6.webp', palette: { primary: '#ff4d8d', secondary: '#2f7bff', accent: '#ffb347', deep: '#13060f', mid: '#241026', onPrimary: '#1c0713' },
    exeRel: ['game_scarlett_master.exe', 'GTA6.exe', 'GTAVI.exe', 'PlayGTA6.exe'], folderNames: ['GTA6', 'Grand Theft Auto VI', 'GTA VI'], modDirs: ['mods', 'plugins', 'scripts'],
    loaderFiles: ['vodka.exe', 'vise_core.dll'], savePaths: ['%USERPROFILE%\\Documents\\Rockstar Games\\GTA VI'],
    sources: { nexus: 'gta6', moddb: 'grand-theft-auto-vi', curse: null, thunderstore: null },
  },
  {
    id: 'cyberpunk', name: 'Cyberpunk 2077', short: 'Cyberpunk 2077', tagline: '夜之城 · 义体、霓虹与反叛', genres: ['开放世界', '角色扮演'], year: '2020',
    cover: '/covers-md/cyberpunk.webp', palette: { primary: '#f2dc52', secondary: '#2ec9e6', accent: '#ff5a5f', deep: '#0e0d05', mid: '#1e1a0a', onPrimary: '#171302' },
    exeRel: ['bin\\x64\\Cyberpunk2077.exe', 'Cyberpunk2077.exe'], folderNames: ['Cyberpunk 2077'], modDirs: ['mods', 'archive\\pc\\mod', 'bin\\x64\\plugins'],
    loaderFiles: ['bin\\x64\\plugins\\cyber_engine_tweaks\\dinput8.dll', 'red4ext\\RED4ext.dll'], savePaths: ['%USERPROFILE%\\Saved Games\\CD Projekt Red\\Cyberpunk 2077'],
    steamAppId: '1091500', sources: { nexus: 'cyberpunk2077', moddb: 'cyberpunk-2077', curse: null, thunderstore: null },
  },
  {
    id: 'elden', name: 'ELDEN RING', short: 'Elden Ring', tagline: '交界地 · 破碎黄金与褪色者', genres: ['动作角色扮演', '魂系'], year: '2022',
    cover: '/covers-md/elden.webp', palette: { primary: '#d8ae62', secondary: '#46a89c', accent: '#c6783f', deep: '#0a0d08', mid: '#172014', onPrimary: '#1a1204' },
    exeRel: ['Game\\eldenring.exe', 'eldenring.exe'], folderNames: ['ELDEN RING', 'Elden Ring'], modDirs: ['mods', 'ModEngine2\\mod'], loaderFiles: ['mod_engine_2\\mod_engine_2_launch.bat', 'modengine2_launcher.exe'], savePaths: ['%APPDATA%\\EldenRing'],
    steamAppId: '1245620', sources: { nexus: 'eldenring', moddb: 'elden-ring', curse: null, thunderstore: null },
  },
  {
    id: 'minecraft', name: 'Minecraft', short: 'Minecraft', tagline: '方块世界 · 无限创造', genres: ['沙盒', '生存建造'], year: '2011',
    cover: '/covers-md/minecraft.webp', palette: { primary: '#6db5e8', secondary: '#8fbf5a', accent: '#c49a62', deep: '#07101a', mid: '#101d2a', onPrimary: '#04121d' },
    exeRel: ['javaw.exe', 'Minecraft.exe', 'minecraft.exe'], folderNames: ['Minecraft', '.minecraft'], modDirs: ['mods', '.minecraft\\mods'], loaderFiles: ['mods', 'versions'], savePaths: ['%APPDATA%\\.minecraft\\saves'],
    sources: { nexus: 'minecraft', moddb: 'minecraft', curse: 432, thunderstore: null },
  },
  {
    id: 'rdr2', name: 'Red Dead Redemption 2', short: 'RDR 2', tagline: '西部荒野 · 亡命之徒的黄昏', genres: ['开放世界', '动作冒险'], year: '2018',
    cover: '/covers-md/rdr2.webp', palette: { primary: '#d33a2f', secondary: '#e39a2f', accent: '#e8c98c', deep: '#100605', mid: '#25100d', onPrimary: '#ffffff' },
    exeRel: ['RDR2.exe'], folderNames: ['Red Dead Redemption 2'], modDirs: ['lml', 'Mods'], loaderFiles: ['dinput8.dll', 'ScriptHookRDR2.dll'], savePaths: ['%USERPROFILE%\\Documents\\Rockstar Games\\Red Dead Redemption 2\\Profiles'],
    steamAppId: '1174180', sources: { nexus: 'reddeadredemption2', moddb: 'red-dead-redemption-2', curse: null, thunderstore: null },
  },
  {
    id: 'skyrim', name: 'The Elder Scrolls V: Skyrim Special Edition', short: 'Skyrim SE', tagline: '天际省 · 龙裔的传说', genres: ['角色扮演', '开放世界'], year: '2016',
    cover: '/covers-md/skyrim.webp', palette: { primary: '#8fb6e0', secondary: '#56789f', accent: '#d6e2ef', deep: '#060a0f', mid: '#0e1722', onPrimary: '#06101c' },
    exeRel: ['SkyrimSE.exe'], folderNames: ['Skyrim Special Edition', 'The Elder Scrolls V Skyrim Special Edition'], modDirs: ['Mods', 'Data'], loaderFiles: ['skse64_loader.exe', 'Data\\SKSE'], savePaths: ['%USERPROFILE%\\Documents\\My Games\\Skyrim Special Edition\\Saves'],
    steamAppId: '489830', sources: { nexus: 'skyrimspecialedition', moddb: 'the-elder-scrolls-v-skyrim', curse: null, thunderstore: null },
  },
  {
    id: 'stardew', name: "Stardew Valley", short: 'Stardew Valley', tagline: '星露谷 · 种田与慢生活', genres: ['模拟经营', '像素'], year: '2016',
    cover: '/covers-md/stardew.webp', palette: { primary: '#e3a044', secondary: '#69ad5d', accent: '#58bdea', deep: '#0e0904', mid: '#1f1409', onPrimary: '#1c0f02' },
    exeRel: ['Stardew Valley.exe', 'StardewValley.exe'], folderNames: ['Stardew Valley'], modDirs: ['Mods'], loaderFiles: ['StardewModdingAPI.exe'], savePaths: ['%APPDATA%\\StardewValley\\Saves'],
    steamAppId: '413150', sources: { nexus: 'stardewvalley', moddb: 'stardew-valley', curse: null, thunderstore: null },
  },
  {
    id: 'bg3', name: "Baldur's Gate 3", short: "Baldur's Gate 3", tagline: '被遗忘国度 · 骰子与宿命', genres: ['角色扮演', '回合制'], year: '2023',
    cover: '/covers-md/bg3.webp', palette: { primary: '#cda363', secondary: '#4e93d8', accent: '#b95f4b', deep: '#08070d', mid: '#13111d', onPrimary: '#1b1305' },
    exeRel: ['bin\\bg3.exe', 'bin\\bg3_dx11.exe'], folderNames: ['Baldurs Gate 3', "Baldur's Gate 3"], modDirs: ['Mods', 'Data'], loaderFiles: ['bin\\bg3.exe'], savePaths: ['%LOCALAPPDATA%\\Larian Studios\\Baldur\'s Gate 3\\PlayerProfiles'],
    steamAppId: '1086940', sources: { nexus: 'baldursgate3', moddb: 'baldurs-gate-3', curse: null, thunderstore: null },
  },
  {
    id: 'mass_effect', name: 'Mass Effect Legendary Edition', short: 'Mass Effect LE', tagline: '银河史诗 · 指挥官的抉择', genres: ['角色扮演', '科幻'], year: '2021',
    cover: '/covers-md/mass_effect.webp', palette: { primary: '#4a86dc', secondary: '#c33a46', accent: '#f1a23a', deep: '#08060d', mid: '#110d18', onPrimary: '#ffffff' },
    exeRel: ['Game\\ME1\\Binaries\\Win64\\MassEffect1.exe', 'MassEffectLegendaryEdition.exe'], folderNames: ['Mass Effect Legendary Edition'], modDirs: ['Mods', 'Game\\ME1\\Binaries\\Win64\\Mods'], loaderFiles: ['Game\\ME1\\Binaries\\Win64\\dinput8.dll'], savePaths: ['%USERPROFILE%\\Documents\\BioWare\\Mass Effect Legendary Edition\\Save'],
    steamAppId: '1328670', sources: { nexus: 'masseffectlegendaryedition', moddb: 'mass-effect-legendary-edition', curse: null, thunderstore: null },
  },
  {
    id: 'gow', name: 'God of War Ragnarök', short: 'God of War Ragnarök', tagline: '九界终章 · 父子与诸神黄昏', genres: ['动作冒险', '神话'], year: '2022',
    cover: '/covers-md/gow.webp', palette: { primary: '#8fbbe6', secondary: '#c8a46a', accent: '#e05c5c', deep: '#060b10', mid: '#0e1924', onPrimary: '#06121f' },
    exeRel: ['GoWR.exe'], folderNames: ['God of War Ragnarok', 'God of War Ragnarök'], modDirs: ['mods', 'Mods'], loaderFiles: [], savePaths: ['%USERPROFILE%\\Saved Games\\God of War Ragnarok'],
    steamAppId: '2322010', sources: { nexus: 'godofwarragnarok', moddb: 'god-of-war-ragnarok', curse: null, thunderstore: null },
  },
  {
    id: 'witcher', name: 'The Witcher 3: Wild Hunt', short: 'The Witcher 3', tagline: '猎魔人 · 两把剑与命运', genres: ['角色扮演', '开放世界'], year: '2015',
    cover: '/covers-md/witcher.webp', palette: { primary: '#e89a4c', secondary: '#b34b3f', accent: '#dcc9a0', deep: '#0f0b09', mid: '#221711', onPrimary: '#1b0f04' },
    exeRel: ['bin\\x64\\witcher3.exe', 'witcher3.exe'], folderNames: ['The Witcher 3', 'The Witcher 3 Wild Hunt'], modDirs: ['Mods', 'mods'], loaderFiles: ['bin\\x64\\dinput8.dll'], savePaths: ['%USERPROFILE%\\Documents\\The Witcher 3\\gamesaves'],
    steamAppId: '292030', sources: { nexus: 'witcher3', moddb: 'the-witcher-3-wild-hunt', curse: null, thunderstore: null },
  },
  {
    id: 'wukong', name: 'Black Myth: Wukong', short: 'Black Myth: Wukong', tagline: '黑神话 · 踏碎凌霄', genres: ['动作角色扮演', '神话'], year: '2024',
    cover: '/covers-md/wukong.webp', palette: { primary: '#dba35a', secondary: '#b9563d', accent: '#e8d19a', deep: '#0d0907', mid: '#1e140f', onPrimary: '#1b0f05' },
    exeRel: ['b1\\Binaries\\Win64\\b1-Win64-Shipping.exe', 'b1-Win64-Shipping.exe'], folderNames: ['Black Myth Wukong', 'BlackMythWukong'], modDirs: ['b1\\Content\\Paks\\~mods', '~mods'], loaderFiles: [], savePaths: ['%LOCALAPPDATA%\\b1\\Saved\\SaveGames'],
    steamAppId: '2358720', sources: { nexus: 'blackmythwukong', moddb: 'black-myth-wukong', curse: null, thunderstore: null },
  },
];

const COVER_CACHE = {};
function paletteFromString(str) {
  const h = parseInt(sha1(str).slice(0, 6), 16) / 0xffffff;
  const toHex = (h1, s, l) => {
    const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h1 * 12) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
  };
  return { primary: toHex(h, 0.68, 0.62), secondary: toHex((h + 0.12) % 1, 0.58, 0.55), accent: toHex((h + 0.82) % 1, 0.7, 0.62), deep: toHex(h, 0.45, 0.055), mid: toHex(h, 0.42, 0.12), onPrimary: '#ffffff' };
}

function getCustomGames() { return readJson(CUSTOM_FILE, []); }
function getRemoteGames() { return readJson(REMOTE_FILE, []); }
function getHiddenGames() { const a = readJson(HIDDEN_FILE, []); return Array.isArray(a) ? a : []; }
function readLibraryStateRaw() {
  const raw = readJson(LIBRARY_FILE, null);
  if (Array.isArray(raw)) return { initialized: true, ids: raw.map(String), onboardedAt: '', autoScan: null };
  if (raw && typeof raw === 'object' && Array.isArray(raw.ids)) return { initialized: raw.initialized !== false, ids: raw.ids.map(String), onboardedAt: raw.onboardedAt || '', autoScan: raw.autoScan || null };
  return null;
}
function writeLibraryState(st) {
  writeJson(LIBRARY_FILE, { initialized: st.initialized !== false, ids: [...new Set((st.ids || []).map(String))], onboardedAt: st.onboardedAt || '', autoScan: st.autoScan || null });
}
function getLibraryState() {
  const st = readLibraryStateRaw(); if (st) return st;
  // 旧版数据迁移：如果已有 custom/remote/hidden 数据，保留旧版“全部未移除的预设都在库中”的行为。
  // 全新安装（没有 custom-games / hidden-games）不再默认把 12 款预设全塞进游戏库，而是由首次启动自动扫描本机填充。
  const hidden = new Set(getHiddenGames());
  const custom = getCustomGames(); const remote = getRemoteGames();
  const legacy = custom.length > 0 || remote.length > 0 || fs.existsSync(HIDDEN_FILE);
  if (legacy) {
    // 旧版迁移：不再把未安装的 12 款预设全塞进游戏库，也不再展示旧 2.3.6 发布包里自带但本机并不存在的扫描游戏。
    const ids = [];
    const profiles = loadProfiles();
    for (const g of [...SEED_GAMES, ...remote]) {
      if (!g || !g.id || hidden.has(g.id)) continue;
      try { const det = detectGamePath(g); const ad = adapterFor(g, det, profiles[g.id] || null); if (ad && ad.installed) ids.push(g.id); } catch {}
    }
    for (const g of [...custom, ...remote]) {
      if (!g || !g.id || hidden.has(g.id)) continue;
      const fromUser = g.scannedFrom === 'manual' || g.scannedFrom === 'catalog-search' || !g.scannedFrom;
      const dirs = (g.pathCands || []).filter(p => p && isDirSafe(p));
      if (fromUser || dirs.length) ids.push(g.id);
    }
    const migrated = { initialized: true, ids: [...new Set(ids)], onboardedAt: '', autoScan: { skipped: true, reason: 'legacy' } };
    writeLibraryState(migrated);
    return migrated;
  }
  return { initialized: false, ids: [], onboardedAt: '', autoScan: null };
}
function libraryCtx() { const st = getLibraryState(); return { initialized: st.initialized, ids: new Set(st.ids || []), hidden: new Set(getHiddenGames()) }; }
function isMemberDef(def, ctx) {
  if (!def || !def.id) return false;
  if (ctx.hidden.has(def.id)) return false;
  return ctx.ids.has(def.id);
}
function userLibraryDefs() { const ctx = libraryCtx(); return allGameDefs().filter(g => isMemberDef(g, ctx)); }
function addLibraryMember(id) {
  const st = getLibraryState();
  const ids = new Set(st.ids || []); ids.add(String(id));
  writeLibraryState({ ...st, initialized: true, ids: [...ids] });
}
function removeLibraryMember(id) {
  const st = getLibraryState();
  const ids = (st.ids || []).filter(x => x !== String(id));
  writeLibraryState({ ...st, initialized: true, ids });
}
function getRemovedArchive() { const o = readJson(REMOVED_FILE, {}); return o && typeof o === 'object' ? o : {}; }
function saveRemovedArchive(o) { writeJson(REMOVED_FILE, o); }
function allGameDefs() {
  const map = new Map();
  SEED_GAMES.forEach(g => map.set(g.id, { ...g, builtin: true, source: 'preset' }));
  getRemoteGames().forEach(g => { if (g && g.id && !map.has(g.id)) map.set(g.id, normalizeGameDef(g, 'remote')); });
  getCustomGames().forEach(g => { if (g && g.id && !map.has(g.id)) map.set(g.id, normalizeGameDef(g, 'custom')); });
  const hidden = new Set(getHiddenGames());
  return [...map.values()].filter(g => !hidden.has(g.id));
}
/* 2.3.1：从游戏库删除游戏（不删本机游戏文件/存档；自定义与联网游戏移除条目，内置游戏加入隐藏列表，可恢复） */
function removeGameFromLibrary(gameId, body) {
  gameId = String(gameId || '').trim(); if (!gameId) throw new Error('缺少 gameId');
  const all = (function () { const map = new Map(); SEED_GAMES.forEach(g => map.set(g.id, g)); getRemoteGames().forEach(g => { if (g && g.id) map.set(g.id, g); }); getCustomGames().forEach(g => { if (g && g.id && !map.has(g.id)) map.set(g.id, g); }); return map; })();
  const target = all.get(gameId); if (!target) throw new Error('游戏不在库中：' + gameId);
  let removedCustom = false, removedRemote = false;
  let custom = getCustomGames(); const c2 = custom.filter(g => g.id !== gameId); if (c2.length !== custom.length) { removedCustom = true; writeJson(CUSTOM_FILE, c2); }
  let remote = getRemoteGames(); const r2 = remote.filter(g => g.id !== gameId); if (r2.length !== remote.length) { removedRemote = true; writeJson(REMOTE_FILE, r2); }
  const isSeed = SEED_GAMES.some(g => g.id === gameId);
  // 非内置游戏在被移除前先把完整定义存入归档，恢复时可原样回到自定义/联网游戏列表，不会丢失目录与配色
  if (!isSeed) { const arc = getRemovedArchive(); arc[gameId] = { game: target, kind: removedRemote && !removedCustom ? 'remote' : 'custom', removedAt: nowIso() }; saveRemovedArchive(arc); }
  // 所有被移除的 id 都记入隐藏列表：内置游戏是隐藏，自定义游戏防止下一次本机扫描又自动加回来；手动重新添加时会自动解除隐藏
  { const hidden = new Set(getHiddenGames()); hidden.add(gameId); writeJson(HIDDEN_FILE, [...hidden]); }
  try { removeLibraryMember(gameId); } catch {}
  const hiddenType = isSeed ? 'builtin-hidden' : (removedCustom ? 'custom' : (removedRemote ? 'remote' : 'hidden'));
  // 清理当前页临时状态（不影响本机存档、已下载 Mod 与目录缓存）
  try { const ov = readJson(path.join(V2_DIR, 'overrides.json'), {}); if (body && body.purgeConfig) { delete ov[gameId]; writeJson(path.join(V2_DIR, 'overrides.json'), ov); const prof = loadProfiles(); if (prof[gameId]) { delete prof[gameId]; writeJson(PROFILES_FILE, prof); } } } catch {}
  // 把该游戏从同步队列移除，防止后台继续排队
  try { const st = SYNC._state(); st.queue = (st.queue || []).filter(g => g !== gameId); } catch {}
  try { LCAT.invalidate(); } catch {}
  return { ok: true, gameId, name: target.name || target.short || gameId, removedCustom, removedRemote, hidden: !!hiddenType, type: removedCustom ? 'custom' : (removedRemote ? 'remote' : hiddenType), message: '已从游戏库移除「' + (target.short || target.name || gameId) + '」' + (isSeed ? '（内置游戏仅隐藏，可在「添加游戏」→「恢复已移除游戏」恢复）' : '') + '；本机游戏文件、存档与下载的 Mod 文件未被删除。' };
}
function restoreHiddenGame(gameId) {
  const id = String(gameId || '').trim(); const hidden = getHiddenGames().filter(x => x !== id); writeJson(HIDDEN_FILE, hidden);
  let restoredKind = 'builtin'; const arc = getRemovedArchive(); const entry = arc[id];
  if (entry && entry.game) {
    restoredKind = entry.kind === 'remote' ? 'remote' : 'custom';
    if (restoredKind === 'remote') { const list = getRemoteGames(); if (!list.some(g => g && g.id === id)) { list.push(entry.game); writeJson(REMOTE_FILE, list); } }
    else { const list = getCustomGames(); if (!list.some(g => g && g.id === id)) { list.push(entry.game); writeJson(CUSTOM_FILE, list); } }
    delete arc[id]; saveRemovedArchive(arc);
  }
  try { addLibraryMember(id); } catch {}
  try { LCAT.invalidate(); } catch {}
  return { ok: true, gameId: id, restored: true, kind: restoredKind, hidden };
}
function normalizeGameDef(g, source) {
  const pal = g.palette && g.palette.primary ? g.palette : paletteFromString(g.id + g.name);
  return {
    id: g.id, name: g.name || g.id, short: g.short || g.name || g.id, tagline: g.tagline || '我的游戏 · 按需精校',
    genres: Array.isArray(g.genres) ? g.genres : ['自定义游戏'], year: String(g.year || ''),
    cover: g.cover || '', palette: pal, builtin: false, source: source || 'custom',
    exeRel: Array.isArray(g.exeRel) && g.exeRel.length ? g.exeRel : ['game.exe'],
    folderNames: Array.isArray(g.folderNames) && g.folderNames.length ? g.folderNames : [g.name || g.id],
    modDirs: Array.isArray(g.modDirs) && g.modDirs.length ? g.modDirs : ['mods', 'Mods'],
    loaderFiles: Array.isArray(g.loaderFiles) ? g.loaderFiles : [],
    savePaths: Array.isArray(g.savePaths) ? g.savePaths : [],
    sources: g.sources && typeof g.sources === 'object' ? g.sources : {},
  };
}

/* ------------------------------------------------------------------ */
/* 路径探测与适配器                                                     */
/* ------------------------------------------------------------------ */
let steamCache = { at: 0, dirs: [] };
function getSteamCommonDirs() {
  if (Date.now() - steamCache.at < 120000) return steamCache.dirs;
  const roots = new Set();
  const vdfCandidates = [
    'C:\\Program Files (x86)\\Steam\\steamapps\\libraryfolders.vdf',
    'C:\\Program Files\\Steam\\steamapps\\libraryfolders.vdf',
    'D:\\Steam\\steamapps\\libraryfolders.vdf', 'D:\\SteamLibrary\\steamapps\\libraryfolders.vdf',
    'E:\\Steam\\steamapps\\libraryfolders.vdf', 'E:\\SteamLibrary\\steamapps\\libraryfolders.vdf',
  ];
  for (const vf of vdfCandidates) {
    try {
      const txt = fs.readFileSync(vf, 'utf8');
      const re = /"path"\s+"([^"]+)"/g; let m;
      while ((m = re.exec(txt))) roots.add(m[1].replace(/\\\\/g, '\\') + '\\steamapps\\common');
    } catch {}
  }
  for (const d of ['C', 'D', 'E', 'F', 'G']) {
    for (const sub of ['Program Files (x86)\\Steam\\steamapps\\common', 'Program Files\\Steam\\steamapps\\common', 'Steam\\steamapps\\common', 'SteamLibrary\\steamapps\\common', 'Games\\Steam\\steamapps\\common', 'Games']) {
      const p = `${d}:\\${sub}`; try { if (fs.existsSync(p)) roots.add(p); } catch {}
    }
  }
  steamCache = { at: Date.now(), dirs: [...roots] };
  return steamCache.dirs;
}
function safeReaddir(dir, limit) {
  try {
    const list = fs.readdirSync(dir, { withFileTypes: true });
    return limit ? list.slice(0, limit) : list;
  } catch { return []; }
}
function findGtaExeDeep(dir, depth) {
  let queue = [{ d: dir, n: 0 }], seen = 0, fallback = '';
  while (queue.length && seen < 800) {
    const cur = queue.shift();
    for (const e of safeReaddir(cur.d, 220)) {
      if (++seen > 800) break;
      const p = path.join(cur.d, e.name);
      if (e.isFile() && /\.exe$/i.test(e.name)) {
        if (/(gta|scarlett)/i.test(e.name) && !/unins|redist|setup|crash|helper/i.test(e.name)) return p;
        if (!fallback && !/unins|redist|setup|crash|helper|vcredist|dxsetup/i.test(e.name)) fallback = p;
      }
      if (e.isDirectory() && cur.n < depth && !/^(mods|plugins|scripts|redist|_commonredist|support|engine)$/i.test(e.name)) queue.push({ d: p, n: cur.n + 1 });
    }
  }
  return fallback;
}
function findExeInDir(game, dir) {
  if (!isDirSafe(dir)) return '';
  for (const rel of (game.exeRel || [])) {
    const p = path.join(dir, rel);
    if (isFileSafe(p)) return p;
  }
  if (game.id === 'gta6') return findGtaExeDeep(dir, 3);
  return '';
}
let gtaLoaderDetectCache = { key: '', at: 0, dir: '' };
function hasGtaLoaderMarker(dir) {
  if (!isDirSafe(dir)) return false;
  if (LAUNCH.detectGtaLauncher(dir).launchPath) return true;
  if (['vodka.exe', 'vodka-launcher.exe', 'vodka-continued.exe', 'vodka-continued-launcher.exe', 'vise_core.dll', 'ViceHook.dll'].some(f => isFileSafe(path.join(dir, f)))) return true;
  const hasMods = isDirSafe(path.join(dir, 'mods')) || isDirSafe(path.join(dir, 'plugins')) || isDirSafe(path.join(dir, 'scripts'));
  return hasMods;
}
function gtaLoaderScore(dir) {
  if (!isDirSafe(dir)) return 0;
  let n = 0;
  const lp = LAUNCH.detectGtaLauncher(dir);
  if (lp && lp.launchPath) n += 8;
  if (lp && ['vodka', 'vodka-continued', 'lmb', 'larpcity', 'larp-amd', 'vodka-rdna', 'minixs', 'victory', 'darner'].includes(lp.id)) n += 4;
  if (isFileSafe(path.join(dir, 'vodka.exe')) || isFileSafe(path.join(dir, 'vodka-launcher.exe')) || isFileSafe(path.join(dir, 'vodka-continued.exe')) || isFileSafe(path.join(dir, 'vodka-continued-launcher.exe'))) n += 5;
  if (isFileSafe(path.join(dir, 'vise_core.dll'))) n += 4;
  if (isDirSafe(path.join(dir, 'mods'))) n += 2;
  if (isDirSafe(path.join(dir, 'plugins'))) n += 2;
  if (isDirSafe(path.join(dir, 'scripts'))) n += 1;
  return n;
}
function autoDetectGtaLoader(gameDir) {
  if (!isDirSafe(gameDir)) return '';
  const key = path.resolve(gameDir).toLowerCase();
  if (gtaLoaderDetectCache.key === key && Date.now() - gtaLoaderDetectCache.at < 15000) return gtaLoaderDetectCache.dir;
  const picked = [];
  // 1) 加载器与游戏放在同一目录，或游戏目录内自带 mods / plugins / scripts
  if (hasGtaLoaderMarker(gameDir)) picked.push(gameDir);
  const absGame = path.resolve(gameDir);
  // 2) 游戏目录的兄弟目录（如 D:\\GTA6 旁边的 D:\\VODKA、LarpMoreBetter 等）
  const parent = path.dirname(absGame);
  const skip = /^(windows|program files|program files \(x86\)|users|programdata|\$recycle\.bin|system volume information|perflogs|recovery|documents and settings)$/i;
  const sibDirs = safeReaddir(parent, 80).filter(e => e.isDirectory() && path.resolve(parent, e.name).toLowerCase() !== absGame.toLowerCase() && !skip.test(e.name));
  for (const e of sibDirs) {
    const p = path.join(parent, e.name);
    if (/vodka|vise|larp|morebetter|moonshot|lmb|loader|mod|victory|bogdy|darner|minixs|rdna|americas|tequila|frontier/i.test(e.name) && hasGtaLoaderMarker(p)) picked.push(p);
  }
  // 2.5) 游戏同盘 / 兄弟目录里已有候选时直接选分数最高的，避免被其他盘旧目录抢走
  const localUniq = [...new Set(picked.map(p => path.resolve(p)))].sort((a, b) => gtaLoaderScore(b) - gtaLoaderScore(a));
  if (localUniq.length) {
    gtaLoaderDetectCache = { key, at: Date.now(), dir: localUniq[0] };
    return localUniq[0];
  }
  // 3) 固定盘根目录下名字像加载器的目录
  const roots = new Set([path.parse(absGame).root]);
  for (const l of ['C', 'D', 'E', 'F']) roots.add(l + ':\\');
  for (const r of roots) {
    for (const e of safeReaddir(r, 160)) {
      if (!e.isDirectory()) continue;
      if (!/vodka|vise|larp|morebetter|moonshot|lmb|loader|victory|bogdy|darner|minixs|rdna|americas|tequila|frontier/i.test(e.name)) continue;
      const p = path.join(r, e.name);
      if (hasGtaLoaderMarker(p)) picked.push(p);
    }
  }
  const uniq = [...new Set(picked.map(p => path.resolve(p)))].sort((a, b) => gtaLoaderScore(b) - gtaLoaderScore(a));
  // 同分时优先非游戏目录的独立加载器目录（如 VODKA 目录本身带 mods，score 更高）
  const found = uniq[0] || '';
  gtaLoaderDetectCache = { key, at: Date.now(), dir: found };
  return found;
}
function looksLikeSaveDir(dir, depth) {
  if (depth == null) depth = 2;
  if (!isDirSafe(dir)) return false;
  let list = [];
  try { list = fs.readdirSync(dir, { withFileTypes: true }).slice(0, 160); } catch { return false; }
  for (const e of list) {
    const n = e.name;
    if (!e.isDirectory()) {
      if (/^(SGTA|SARC|Player~|SettingsProfile|savegame|save)|\.sav(\.bak)?$/i.test(n)) return true;
      continue;
    }
    // GTA VI 存档根目录下的角色/存档目录（如 0009000000000001、00000000-... 或 Player 目录）
    if (/^0009[0-9a-f]{12}$/i.test(n) || /^(Player~|SARC000|SettingsProfile)/i.test(n)) return true;
    if (depth <= 0) continue;
    if (/^(saves?|profiles?|rockstar|gta\s*(vi|6)|[0-9a-f]{8,}|[0-9a-f-]{8,})$/i.test(n) || /^0000[0-9a-f-]{8,}$/i.test(n) || /gta\s*(vi|6)|rockstar/i.test(dir)) {
      if (looksLikeSaveDir(path.join(dir, n), depth - 1)) return true;
    }
  }
  return false;
}
function winMyDocumentsDir() {
  if (process.platform !== 'win32') return '';
  try {
    const { execFileSync } = require('child_process');
    const out = execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders', '/v', 'Personal'], { encoding: 'utf8', windowsHide: true, timeout: 1500 });
    const m = String(out || '').match(/Personal\s+REG_(?:EXPAND_)?SZ\s+(.+)/);
    if (m) return expandPath(m[1].trim());
  } catch {}
  return '';
}
function gtaSaveDirs(loaderDir, gameDir) {
  const out = [];
  const add = p => { p = String(p || ''); if (!p || !isDirSafe(p)) return; const abs = path.resolve(p); if (!out.some(x => x.toLowerCase() === abs.toLowerCase())) out.push(abs); };
  // VODKA / VISE / LMB 等存档：<加载器或游戏目录>\data\<账号ID>\saves、saves、savegames
  const vodkaCands = [];
  for (const base of [loaderDir, gameDir].filter(Boolean)) {
    for (const name of ['saves', 'savegames', 'save']) {
      const direct = path.join(base, name);
      if (looksLikeSaveDir(direct)) vodkaCands.push({ p: direct, mtime: (() => { try { return fs.statSync(direct).mtimeMs; } catch { return 0; } })() });
    }
    const dataDir = path.join(base, 'data');
    if (!isDirSafe(dataDir)) continue;
    for (const name of ['saves', 'savegames']) {
      const direct = path.join(dataDir, name);
      if (looksLikeSaveDir(direct)) vodkaCands.push({ p: direct, mtime: (() => { try { return fs.statSync(direct).mtimeMs; } catch { return 0; } })() });
    }
    for (const e of safeReaddir(dataDir, 200)) {
      if (!e.isDirectory()) continue;
      if (/^(screenshots?|temp|cache|logs?)$/i.test(e.name)) continue;
      for (const name of ['saves', 'savegames']) {
        const sd = path.join(dataDir, e.name, name);
        if (looksLikeSaveDir(sd)) vodkaCands.push({ p: sd, mtime: (() => { try { return fs.statSync(sd).mtimeMs; } catch { return 0; } })() });
      }
    }
  }
  vodkaCands.sort((a, b) => b.mtime - a.mtime).slice(0, 5).forEach(v => add(v.p));
  // Rockstar Documents（含 OneDrive 与系统重定向后的“文档”路径）
  const docsRoots = [];
  const pushDocsRoot = d => { if (d) docsRoots.push(d); };
  pushDocsRoot(path.join(os.homedir(), 'Documents', 'Rockstar Games'));
  pushDocsRoot(process.env.OneDrive ? path.join(process.env.OneDrive, 'Documents', 'Rockstar Games') : '');
  pushDocsRoot(process.env.OneDriveConsumer ? path.join(process.env.OneDriveConsumer, 'Documents', 'Rockstar Games') : '');
  try {
    for (const e of safeReaddir(os.homedir(), 100)) {
      if (e.isDirectory() && /^OneDrive/i.test(e.name)) pushDocsRoot(path.join(os.homedir(), e.name, 'Documents', 'Rockstar Games'));
    }
  } catch {}
  const myDocs = winMyDocumentsDir();
  if (myDocs) pushDocsRoot(path.join(myDocs, 'Rockstar Games'));
  for (const rr of [...new Set(docsRoots.map(x => path.resolve(x).toLowerCase()))]) {
    const root = docsRoots.find(x => path.resolve(x).toLowerCase() === rr);
    if (!isDirSafe(root)) continue;
    for (const e of safeReaddir(root, 80)) {
      if (e.isDirectory() && /gta\s*(vi|6)|grand\s*theft\s*auto\s*(vi|6)/i.test(e.name)) {
        const cand = path.join(root, e.name);
        if (looksLikeSaveDir(cand)) add(cand);
      }
    }
  }
  const envDoc = expandPath('%USERPROFILE%\\Documents\\Rockstar Games\\GTA VI');
  if (looksLikeSaveDir(envDoc) && !out.some(x => x.toLowerCase() === path.resolve(envDoc).toLowerCase())) add(envDoc);
  // 旧版加载器 profiles / profile 目录：仅当里面真的有存档文件时才采纳，避免把配置 json 当作存档
  for (const base of [loaderDir, gameDir].filter(Boolean)) {
    for (const name of ['profiles', 'profile']) {
      const cand = path.join(base, name);
      if (looksLikeSaveDir(cand)) add(cand);
    }
  }
  return out;
}
function detectGamePath(game) {
  const cfg = S.getConfig();
  const overrides = readJson(path.join(V2_DIR, 'overrides.json'), {});
  const ov = overrides[game.id] || {};
  if (game.id === 'gta6') {
    const gameDir = ov.gameDir || cfg.gameDir || '';
    const rawLoader = ov.loaderDir || cfg.loaderDir || '';
    const configuredLoader = rawLoader && isDirSafe(rawLoader) ? ((LAUNCH.resolveLoaderRoot && LAUNCH.resolveLoaderRoot(rawLoader)) || rawLoader) : '';
    // 已配置加载器仅在真实存在时采用；否则在游戏同盘 / 根目录自动查找
    const loaderDir = configuredLoader || autoDetectGtaLoader(gameDir);
    return { gameDir, loaderDir, exePath: findExeInDir(game, gameDir), source: 'gta6-config' };
  }
  if (ov.gameDir && isDirSafe(ov.gameDir)) return { gameDir: ov.gameDir, loaderDir: ov.loaderDir || '', exePath: findExeInDir(game, ov.gameDir) || ov.launchExe || '', source: 'manual' };
  const cands = [];
  if (Array.isArray(game.pathCands)) game.pathCands.forEach(p => cands.push(p));
  for (const base of getSteamCommonDirs()) {
    for (const fn of (game.folderNames || [game.name])) cands.push(path.join(base, fn));
  }
  for (const c of cands) {
    if (!isDirSafe(c)) continue;
    const exe = findExeInDir(game, c);
    if (exe || game.folderNames.some(f => c.toLowerCase().endsWith(f.toLowerCase()))) {
      return { gameDir: c, loaderDir: ov.loaderDir || '', exePath: exe, source: 'auto-scan' };
    }
  }
  return { gameDir: '', loaderDir: ov.loaderDir || '', exePath: '', source: 'none' };
}
function loadProfiles() { return readJson(PROFILES_FILE, {}); }
function saveProfile(profile) { const all = loadProfiles(); all[profile.gameId] = profile; writeJson(PROFILES_FILE, all); return profile; }
function getProfile(gameId) { return loadProfiles()[gameId] || null; }
function effectiveProfile(game, adapter, installed) {
  const p = getProfile(game.id); if (p) return p;
  if (game.id === 'gta6' && installed) return { gameId: 'gta6', status: 'ready', confidence: 100, source: 'deep-preset', updatedAt: '', steps: [], questions: [], adapter: { gameId: 'gta6', gameDir: adapter.gameDir, loaderDir: adapter.loaderDir, exePath: adapter.exePath, launchPath: adapter.launchPath, launchLabel: adapter.launchLabel, launchKind: adapter.launchKind, launchManual: adapter.launchManual, launchArgs: [], modDirs: adapter.modDirs, saveDirs: adapter.saveDirs } };
  return null;
}
function expandPath(p) {
  return String(p || '').replace(/%APPDATA%/gi, process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'))
    .replace(/%LOCALAPPDATA%/gi, process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'))
    .replace(/%USERPROFILE%/gi, process.env.USERPROFILE || os.homedir())
    .replace(/%DOCUMENTS%/gi, path.join(os.homedir(), 'Documents'));
}
function adapterFor(game, det, profile) {
  const cfg = S.getConfig();
  const overrides = readJson(path.join(V2_DIR, 'overrides.json'), {});
  const ov = overrides[game.id] || {};
  // 显式配置 / 自动探测优先于旧档案，避免改了目录后页面仍显示旧路径
  const gameDir = det.gameDir || (profile && profile.adapter && profile.adapter.gameDir) || '';
  let loaderDir = det.loaderDir || (profile && profile.adapter && profile.adapter.loaderDir) || '';
  if (game.id === 'gta6' && !loaderDir) loaderDir = cfg.loaderDir || '';
  let exePath = det.exePath || (profile && profile.adapter && profile.adapter.exePath) || '';
  let launchPath = '', launchArgs = [], launchKind = '', launchLabel = '', launchManual = false;
  if (game.id === 'gta6') {
    let manualExe = (ov.launchExe && isFileSafe(ov.launchExe)) ? ov.launchExe : '';
    let detL = LAUNCH.detectGtaLauncher(loaderDir);
    // 如果用户选的是外层父目录，自动下钻到真正含启动程序的版本子目录（例如 D:\LarpMoreBetter-0.9.1\LarpMoreBetter-0.9.1）
    if (detL && detL.rootDir && isDirSafe(detL.rootDir)) {
      if (path.resolve(detL.rootDir).toLowerCase() !== path.resolve(loaderDir || '').toLowerCase()) loaderDir = detL.rootDir;
      detL = LAUNCH.detectGtaLauncher(loaderDir);
    }
    // 自动扫描会把游戏本体 exe 记进 overrides.launchExe；识别到启动器时，这个自动记录不能反过来绕过启动器
    if (manualExe && detL.launchPath && exePath && path.resolve(manualExe).toLowerCase() === path.resolve(exePath).toLowerCase()) manualExe = '';
    if (manualExe) {
      launchPath = manualExe;
      launchManual = true;
      const sameAsDetected = !!(detL.launchPath && path.resolve(detL.launchPath).toLowerCase() === path.resolve(manualExe).toLowerCase());
      launchKind = sameAsDetected ? detL.id : 'custom';
      launchLabel = sameAsDetected ? detL.label : ('自定义启动器（' + path.basename(manualExe) + '）');
      launchArgs = sameAsDetected && Array.isArray(detL.launchArgs) ? detL.launchArgs.slice() : [];
    } else if (detL.launchPath) {
      launchPath = detL.launchPath;
      launchKind = detL.id;
      launchLabel = detL.label;
      launchArgs = Array.isArray(detL.launchArgs) ? detL.launchArgs.slice() : [];
    } else {
      launchKind = detL.id;
      launchLabel = detL.label && detL.label !== '未识别' ? detL.label : '';
      launchArgs = [];
    }
  } else if (profile && profile.adapter && profile.adapter.launchPath && isFileSafe(profile.adapter.launchPath)) {
    launchPath = profile.adapter.launchPath;
    launchLabel = path.basename(launchPath);
  } else {
    launchPath = exePath;
    launchLabel = launchPath ? path.basename(launchPath) : '';
  }
  let modDirs = (profile && profile.adapter && Array.isArray(profile.adapter.modDirs) && profile.adapter.modDirs.length) ? profile.adapter.modDirs.slice() : [];
  if (!modDirs.length || (game.id === 'gta6' && loaderDir && modDirs.every(d => !path.resolve(String(d)).toLowerCase().startsWith(path.resolve(loaderDir).toLowerCase())))) {
    const base = game.id === 'gta6' ? (loaderDir || gameDir) : gameDir;
    if (base) modDirs = (game.modDirs || []).map(rel => path.join(base, rel));
    else modDirs = [];
  }
  let saveDirs = [];
  if (ov.saveDir && isDirSafe(ov.saveDir)) {
    const resolvedOv = game.id === 'gta6' ? resolveGtaSaveDirInput(ov.saveDir) : ov.saveDir;
    if (resolvedOv) saveDirs = [resolvedOv];
  }
  if (!saveDirs.length) {
    if (game.id === 'gta6') {
      // GTA6 优先使用实时探测到的真实存档（VODKA data / Rockstar Documents）；旧档案里无效的 profiles 目录不再沿用
      const fresh = gtaSaveDirs(loaderDir, gameDir);
      const prof = (profile && profile.adapter && Array.isArray(profile.adapter.saveDirs) ? profile.adapter.saveDirs : []).filter(d => isDirSafe(d) && looksLikeSaveDir(d));
      saveDirs = fresh.length ? fresh : prof;
    } else {
      if (profile && profile.adapter && Array.isArray(profile.adapter.saveDirs) && profile.adapter.saveDirs.length) saveDirs = profile.adapter.saveDirs.slice();
      if (!saveDirs.length) saveDirs = (game.savePaths || []).map(expandPath).filter(isDirSafe);
    }
  }
  return { gameId: game.id, gameDir, loaderDir, exePath, launchPath, launchArgs, launchKind, launchLabel, launchManual, modDirs, saveDirs };
}
function modDirsExisting(adapter) { return (adapter.modDirs || []).filter(isDirSafe); }
function gameDirDiagnostics(game, adapter) {
  const dir = adapter.gameDir || '';
  const exists = !!dir && isDirSafe(dir);
  let entries = [];
  if (exists) {
    entries = safeReaddir(dir, 200).map(e => ({ name: e.name, isDir: !!e.isDirectory() }))
      .sort((a, b) => (Number(b.isDir) - Number(a.isDir)) || a.name.localeCompare(b.name));
  }
  return {
    dir, exists, entryCount: entries.length, entries: entries.slice(0, 40),
    exeFound: !!(adapter.exePath && isFileSafe(adapter.exePath)), exePath: adapter.exePath || '',
    loaderDir: adapter.loaderDir || '', loaderFound: !!(adapter.loaderDir && isDirSafe(adapter.loaderDir)),
    modDirsExisting: modDirsExisting(adapter),
  };
}
function countGenericMods(adapter) {
  let n = 0;
  for (const d of modDirsExisting(adapter)) {
    try { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith('.')) continue; if (e.isDirectory() || /\.(zip|pak|dll|asi|esp|esm|7z|rar|mod|json)$/i.test(e.name)) n++; } } catch {}
  }
  return n;
}

/* ------------------------------------------------------------------ */
/* 游戏列表与详情                                                       */
/* ------------------------------------------------------------------ */
let gtaLibCache = { at: 0, data: null };
async function getGtaLibraryCached(force) {
  if (!force && gtaLibCache.data && Date.now() - gtaLibCache.at < 4000) return gtaLibCache.data;
  try { const lib = await L.getLibrary(effectiveGtaConfig()); gtaLibCache = { at: Date.now(), data: lib }; return lib; }
  catch (e) { return { items: [], counts: { total: 0, enabled: 0, disabled: 0, attention: 0 }, prereqs: [] }; }
}
async function getGames(opts) {
  const defs = allGameDefs();
  const libCtx = libraryCtx();
  const profiles = loadProfiles();
  let catCounts = {};
  try { catCounts = LCAT.gameCounts() || {}; } catch {}
  const results = [];
  let gtaLib = null;
  for (const game of defs) {
    const det = detectGamePath(game);
    const adapter = adapterFor(game, det, profiles[game.id] || null);
    const installed = isDirSafe(adapter.gameDir) && (!!adapter.exePath || game.id === 'gta6');
    const profile = effectiveProfile(game, adapter, installed);
    let modCount = 0;
    if (installed) {
      if (game.id === 'gta6') { gtaLib = gtaLib || await getGtaLibraryCached(opts && opts.force); modCount = (gtaLib.counts && gtaLib.counts.total) || 0; }
      else modCount = countGenericMods(adapter);
    }
    const palettes = PLUS.loadPalettes();
    const gamePrefs = PLUS.loadGamePrefs();
    const chosenPal = PLUS.normalizePalette(palettes[game.id] || game.palette);
    const saveDirs = adapter.saveDirs.filter(isDirSafe);
    const summary = {
      id: game.id, name: game.name, short: game.short, tagline: game.tagline, genres: game.genres, year: game.year,
      cover: game.cover, coverRaw: game.builtin && game.source === 'preset' ? '/covers-raw/' + game.id + '.webp' : '', palette: chosenPal, paletteRaw: game.palette, contrast: PLUS.paletteReport(chosenPal), paletteFixed: !!palettes[game.id],
      favorite: gamePrefs.favorites.includes(game.id), recentRank: gamePrefs.recent.indexOf(game.id),
      coverCredit: PLUS.COVER_CREDITS[game.id] || null,
      builtin: !!game.builtin, source: game.source || 'preset',
      inLibrary: isMemberDef(game, libCtx),
      deep: !!game.deep, installed, gameDir: adapter.gameDir, exePath: adapter.exePath, loaderDir: adapter.loaderDir,
      modCount, catalogCount: catCounts[game.id] || 0, modDirs: adapter.modDirs, modDirsExisting: modDirsExisting(adapter),
      calibrated: !!profile, calibrationStatus: profile ? profile.status : 'none', confidence: profile ? profile.confidence : 0,
      calibratedAt: profile ? profile.updatedAt : '', saveDirs,
      launchable: !!adapter.launchPath, launchPath: adapter.launchPath, launchLabel: adapter.launchLabel || '', launchKind: adapter.launchKind || '', launchManual: !!adapter.launchManual,
      sources: game.sources || {},
      steamAppId: game.steamAppId || game.appid || '',
      ...(() => {
        const meta = CONTENT.getMeta(game.id);
        if (!meta) return { contentType: '', typeLabel: '', contentTags: [], modSupport: null, guideCount: 0, guideOverview: '' };
        const g = meta.guide || {};
        return { contentType: meta.type, typeLabel: meta.typeLabel, contentTags: meta.tags || [], modSupport: meta.modSupport || null, guideCount: ((g.sections || []).length * 3) + (g.quickStart || []).length, guideOverview: g.overview || '' };
      })(),
    };
    try {
      summary.playtime = TOOLS.playtimeForGame({
        id: game.id, name: game.name, short: game.short,
        steamAppId: game.steamAppId || game.appid || '', gameDir: adapter.gameDir, saveDirs,
      });
      summary.playtimeMinutes = summary.playtime.totalMinutes;
      if (summary.playtime.lastPlayed) summary.lastPlayed = summary.playtime.lastPlayed;
    } catch { summary.playtime = { totalMinutes: 0, trackedMs: 0, trackedMinutes: 0, steamMinutes: 0, saveMinutes: 0, active: false, sources: [] }; summary.playtimeMinutes = 0; }
    results.push(summary);
  }
  return results;
}
async function getGame(id) {
  const game = allGameDefs().find(g => g.id === id);
  if (!game) return null;
  const list = await getGames();
  const summary = list.find(g => g.id === id);
  const det = detectGamePath(game);
  const storedProfile = getProfile(id);
  const baseAdapter = adapterFor(game, det, storedProfile);
  const profileRaw = effectiveProfile(game, baseAdapter, !!(summary && summary.installed));
  // 档案只保留精校结论；路径、Mod 目录与存档目录始终以当前探测/配置结果为准，避免旧档案覆盖新目录
  const profile = profileRaw ? { ...profileRaw, adapter: baseAdapter } : null;
  const adapter = baseAdapter;
  return { ...summary, modDirs: adapter.modDirs, modDirsExisting: modDirsExisting(adapter), saveDirs: adapter.saveDirs.filter(isDirSafe), loaderDir: adapter.loaderDir, launchPath: adapter.launchPath, launchLabel: adapter.launchLabel || '', launchKind: adapter.launchKind || '', launchManual: !!adapter.launchManual, launchable: !!adapter.launchPath, adapter, diagnostics: gameDirDiagnostics(game, adapter), profile, gameMeta: CONTENT.getMeta(id) || null, def: { ...game, cover: undefined } };
}

function generatePrereqItems(game, adapter) {
  return PR.checkGame(game, adapter).items;
}
// GTA VI 的加载器目录支持在专题「路径与适配」里单独覆盖（overrides.json），
// 前置检测与启动器报告必须读取同一个有效目录，否则切换启动器后页面不会跟着变。
function effectiveGtaConfig() {
  const base = S.getConfig();
  try {
    const game = allGameDefs().find(g => g.id === 'gta6');
    if (!game) return base;
    const det = detectGamePath(game);
    const adapter = adapterFor(game, det, getProfile('gta6'));
    return Object.assign({}, base, {
      gameDir: adapter.gameDir || base.gameDir || '',
      loaderDir: adapter.loaderDir || base.loaderDir || '',
    });
  } catch { return base; }
}
async function getPrereqs(gameId) {
  const game = allGameDefs().find(g => g.id === gameId);
  if (!game) throw new Error('游戏不存在');
  const det = detectGamePath(game);
  const profile = getProfile(gameId);
  const adapter = adapterFor(game, det, profile);
  if (gameId === 'gta6') {
    try {
      const info = await P.checkPrereqs(effectiveGtaConfig());
      const dec = PR.decorateLegacy(info.items || []);
      return { items: dec.items, summary: dec.summary, profile: dec.profile, runtime: info.runtime || null, deep: true };
    } catch (e) { return { items: [], summary: PR.makeSummary([]), runtime: null, deep: true, error: e.message }; }
  }
  return PR.checkGame(game, adapter);
}

/* ------------------------------------------------------------------ */
/* 通用 Mod 扫描 / 启停                                                 */
/* ------------------------------------------------------------------ */
function loadModIndex() { return readJson(MODINDEX_FILE, {}); }
function saveModIndex(idx) { writeJson(MODINDEX_FILE, idx); }
function scanGenericMods(game, adapter) {
  const idx = loadModIndex();
  const out = [];
  let changed = false;
  for (const dir of modDirsExisting(adapter)) {
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (e.name.startsWith('.') || e.name === 'desktop.ini') continue;
      const disabled = /\.disabled$/i.test(e.name);
      const baseName = e.name.replace(/(?:\.disabled)+$/i, '');
      const canonical = disabled ? path.join(dir, baseName) : path.join(dir, e.name);
      const full = path.join(dir, e.name);
      const isDir = e.isDirectory();
      const looksMod = isDir || /\.(zip|pak|dll|asi|esp|esm|7z|rar|mod|ucas|utoc)(?:\.disabled)?$/i.test(e.name);
      if (!looksMod) continue;
      const id = 'v2_' + game.id + '_' + sha1(canonical.toLowerCase()).slice(0, 10);
      let version = '', summary = '';
      if (isDir) {
        for (const mf of ['manifest.json', 'mod.json', 'package.json', 'info.json']) {
          try { const m = JSON.parse(fs.readFileSync(path.join(full, mf), 'utf8')); if (m.version) version = String(m.version); if (m.description || m.summary) summary = String(m.description || m.summary); break; } catch {}
        }
        if (!summary) { try { const files = fs.readdirSync(full); if (files.length) summary = `包含 ${files.length} 个文件`; } catch {} }
      }
      const rec = idx[id];
      out.push({ id, path: canonical, name: baseName, version, category: isDir ? '目录 Mod' : '文件 Mod', summary: summary || (isDir ? '来自本机 Mod 目录' : '来自本机 Mod 文件'), enabled: !disabled, managed: false, enabledOnDisk: !disabled });
      if (!rec || rec.path !== canonical || rec.enabled !== !disabled) { idx[id] = { gameId: game.id, dir, path: canonical, baseName, enabled: !disabled }; changed = true; }
      if (out.length >= 400) break;
    }
    if (out.length >= 400) break;
  }
  if (changed) saveModIndex(idx);
  out.sort((a, b) => Number(b.enabled) - Number(a.enabled) || a.name.localeCompare(b.name));
  return out;
}
async function getGameMods(gameId) {
  const game = allGameDefs().find(g => g.id === gameId);
  if (!game) throw new Error('游戏不存在');
  const det = detectGamePath(game);
  const profile = getProfile(gameId);
  const adapter = adapterFor(game, det, profile);
  if (gameId === 'gta6') {
    const lib = await getGtaLibraryCached(true);
    const items = (lib.items || []).map(it => ({ id: it.id, name: it.name, version: it.version || '', category: it.category || 'Mod', summary: it.summary || '', enabled: !!it.enabled, managed: !!it.managed, source: 'gta6', paths: Array.isArray(it.paths) ? it.paths : [], av: AV.getScanSummary('gta6', it.id) }));
    let antivirus = null; try { antivirus = await AV.getStatus(false); } catch {}
    return { mods: items, counts: lib.counts || { total: items.length, enabled: items.filter(x => x.enabled).length, disabled: items.filter(x => !x.enabled).length, attention: 0 }, calibrated: true, status: 'ready', deep: true, adapter, diagnostics: gameDirDiagnostics(game, adapter), antivirus };
  }
  const mods = scanGenericMods(game, adapter).map(m => ({ ...m, av: AV.getScanSummary(gameId, m.id) }));
  let antivirus = null; try { antivirus = await AV.getStatus(false); } catch {}
  return { mods, counts: { total: mods.length, enabled: mods.filter(m => m.enabled).length, disabled: mods.filter(m => !m.enabled).length, attention: 0 }, calibrated: !!profile, status: profile ? profile.status : 'none', deep: false, adapter, antivirus };
}
async function toggleGenericMod(gameId, modId, enabled) {
  const game = allGameDefs().find(g => g.id === gameId);
  if (!game) throw new Error('游戏不存在');
  const idx = loadModIndex();
  const rec = idx[modId];
  if (!rec || rec.gameId !== gameId) throw new Error('未找到该 Mod 记录，请重新扫描');
  const basePath = String(rec.path || '').replace(/(?:\.disabled)+$/i, '');
  const enabledPath = basePath, disabledPath = basePath + '.disabled';
  const enabledExists = fs.existsSync(enabledPath), disabledExists = fs.existsSync(disabledPath);
  if (!enabledExists && !disabledExists) throw new Error('Mod 文件不存在，可能已被移动');
  const cur = enabledExists ? enabledPath : disabledPath;
  const curEnabled = enabledExists;
  const target = enabled ? enabledPath : disabledPath;
  rec.path = basePath;
  if (curEnabled === !!enabled) { rec.enabled = !!enabled; saveModIndex(idx); return { ok: true, modId, enabled: !!enabled, unchanged: true }; }
  if (fs.existsSync(target)) throw new Error('目标位置已存在同名文件');
  fs.renameSync(cur, target);
  rec.enabled = !!enabled;
  rec.path = basePath;
  saveModIndex(idx);
  return { ok: true, modId, enabled: !!enabled };
}

/* ------------------------------------------------------------------ */
/* 按需精校                                                             */
/* ------------------------------------------------------------------ */
async function calibrateGame(gameId, opts) {
  opts = opts || {};
  const game = allGameDefs().find(g => g.id === gameId);
  if (!game) throw new Error('游戏不存在');
  const answers = opts.answers || {};
  const det = detectGamePath(game);
  const overrides = readJson(path.join(V2_DIR, 'overrides.json'), {});
  const prevProfile = getProfile(gameId);
  if (answers.gameDir) { if (!path.isAbsolute(String(answers.gameDir)) || !isDirSafe(answers.gameDir)) throw new Error('指定的游戏目录不存在'); }
  if (answers.loaderDir) { if (!path.isAbsolute(String(answers.loaderDir)) || !isDirSafe(answers.loaderDir)) throw new Error('指定的加载器目录不存在'); }
  const checkGameDir = answers.gameDir || det.gameDir || (prevProfile && prevProfile.adapter && prevProfile.adapter.gameDir) || '';
  const checkLoaderDir = answers.loaderDir || det.loaderDir || (prevProfile && prevProfile.adapter && prevProfile.adapter.loaderDir) || '';
  if (answers.launchExe) validateLaunchExe(gameId, answers.launchExe, checkGameDir, checkLoaderDir);
  if (answers.gameDir) overrides[gameId] = { ...(overrides[gameId] || {}), gameDir: String(answers.gameDir).trim() };
  if (answers.loaderDir) overrides[gameId] = { ...(overrides[gameId] || {}), loaderDir: String(answers.loaderDir).trim() };
  if (answers.launchExe) overrides[gameId] = { ...(overrides[gameId] || {}), launchExe: String(answers.launchExe).trim() };
  if (answers.gameDir || answers.loaderDir || answers.launchExe) writeJson(path.join(V2_DIR, 'overrides.json'), overrides);
  const det2 = detectGamePath(game);
  const prev = getProfile(gameId);
  const steps = [];
  const add = (id, label, status, evidence, detail) => steps.push({ id, label, status, evidence: evidence || '', detail: detail || '' });

  const gameDir = answers.gameDir || det2.gameDir || (prev && prev.adapter && prev.adapter.gameDir) || '';
  let exePath = det2.exePath || (prev && prev.adapter && prev.adapter.exePath) || '';
  if (answers.launchExe && isFileSafe(answers.launchExe)) exePath = answers.launchExe;
  let loaderDir = answers.loaderDir || det2.loaderDir || (prev && prev.adapter && prev.adapter.loaderDir) || '';
  if (game.id === 'gta6' && loaderDir && LAUNCH.resolveLoaderRoot) { try { const rl = LAUNCH.resolveLoaderRoot(loaderDir); if (rl && isDirSafe(rl)) loaderDir = rl; } catch {} }

  // 1 安装目录与 exe
  if (!gameDir || !isDirSafe(gameDir)) {
    add('install', '安装目录', 'fail', gameDir || '未指定', '没有找到游戏安装目录，请手动指定或把游戏加入 Steam 后再试');
    const profile = { gameId, status: 'needs_input', confidence: 0, source: 'local-probe', updatedAt: nowIso(), steps, questions: [{ id: 'gameDir', label: '请指定游戏安装目录', options: [] }], adapter: { gameId, gameDir: '', loaderDir, exePath: '', launchPath: '', launchArgs: [], modDirs: [], saveDirs: [] } };
    return saveProfile(profile);
  }
  add('install', '安装目录', 'ok', gameDir, `来源：${det2.source || '手动指定'}`);
  if (exePath && isFileSafe(exePath)) add('exe', '可执行文件', 'ok', exePath, '已定位游戏启动文件');
  else add('exe', '可执行文件', 'warn', exePath || '未找到', '常见相对路径未命中，可在下方手动指定 exe');

  // 2 Mod 目录
  let modDirs = [];
  if (game.id === 'gta6') {
    const base = loaderDir || gameDir;
    modDirs = (game.modDirs || []).map(rel => path.join(base, rel));
  } else {
    if (answers.modDir) modDirs = [answers.modDir];
    else if (prev && prev.adapter && prev.adapter.modDirs && prev.adapter.modDirs.length) modDirs = prev.adapter.modDirs;
    else modDirs = (game.modDirs || ['mods']).map(rel => path.join(gameDir, rel));
  }
  const foundModDirs = modDirs.filter(isDirSafe);
  if (foundModDirs.length) add('moddir', 'Mod 目录', 'ok', foundModDirs.join('；'), `发现 ${foundModDirs.length} 个已存在的 Mod 目录`);
  else add('moddir', 'Mod 目录', 'warn', modDirs[0] || '', '尚未发现 Mod 目录，安装第一个 Mod 时会创建（或可在问题中指定）');

  // 3 加载器 / 前置（按游戏真实知识库 + 引擎识别，不再套“通用加载器”）
  let loaderFound = '';
  if (game.id === 'gta6') {
    const lp = LAUNCH.detectGtaLauncher(loaderDir);
    const files = ['vise_core.dll', 'ViceHook.dll', 'vodka.exe', 'vodka-continued.exe', 'vodka-continued-launcher.exe', 'lmb.toml', 'series-x.cmd'];
    const c = (lp.launchPath) || files.map(f => path.join(loaderDir || '', f)).find(isFileSafe) || '';
    loaderFound = c;
    const lname = lp.label && lp.label !== '未识别' ? lp.label : 'GTA VI 启动器';
    if (loaderFound) add('loader', lname + ' / 前置', 'ok', loaderFound, '检测到 ' + lname + (lp.launchPath ? (' 启动程序 ' + path.basename(lp.launchPath) + (Array.isArray(lp.launchArgs) && lp.launchArgs.length ? ' ' + lp.launchArgs.join(' ') : '')) : ' 关键前置文件') + (lp.resolvedFrom ? '（已从父目录自动定位到 ' + (lp.rootDir || loaderDir) + '）' : ''));
    else add('loader', 'GTA VI 启动器 / 前置', 'warn', loaderDir || '', '加载器目录中未检测到已知启动程序或 mods / plugins / scripts 目录，请确认选择的是启动器文件夹');
  } else {
    const chk = PR.checkGame(game, { ...adapterFor(game, det2, prev), gameDir, exePath, loaderDir, modDirs });
    const deps = chk.items.filter(i => i.group === 'dependency');
    const okCore = deps.find(i => i.ok && ['loader', 'framework', 'runtime'].includes(i.kind) && i.required !== 'blocked');
    loaderFound = okCore ? okCore.path : '';
    const blocked = deps.find(i => i.required === 'blocked');
    if (blocked) {
      add('loader', 'Mod 前置检查', 'warn', blocked.name, blocked.detail || '该游戏为在线反作弊游戏，不支持 Mod');
    } else if (deps.length) {
      const s = chk.summary || PR.makeSummary(chk.items);
      const miss = deps.filter(i => i.count && !i.ok).map(i => i.short || i.name);
      const ready = deps.filter(i => i.ok).map(i => i.short || i.name).slice(0, 4);
      if (s.checkedTotal > 0 && s.checkedOk === s.checkedTotal) add('loader', 'Mod 前置检查', 'ok', ready.join('；') || deps[0].path || '', `前置就绪 ${s.checkedOk}/${s.checkedTotal} 项${miss.length ? '；按需项未装：' + miss.join('、') : ''}`);
      else add('loader', 'Mod 前置检查', s.requiredMissing > 0 ? 'warn' : 'ok', ready.join('；') || (miss.length ? '缺少：' + miss.join('、') : '按 Mod 说明'), `前置就绪 ${s.checkedOk}/${s.checkedTotal} 项${miss.length ? '；缺少：' + miss.join('、') : ''}`);
    }
  }

  // 4 存档路径
  let saveDirs = (prev && prev.adapter && Array.isArray(prev.adapter.saveDirs) && prev.adapter.saveDirs.length) ? prev.adapter.saveDirs.filter(d => isDirSafe(d) && (game.id !== 'gta6' || looksLikeSaveDir(d))) : [];
  if (game.id === 'gta6') {
    const freshSaves = gtaSaveDirs(loaderDir, gameDir).filter(d => isDirSafe(d) && looksLikeSaveDir(d));
    if (freshSaves.length) saveDirs = freshSaves;
  }
  if (answers.saveDir && isDirSafe(answers.saveDir)) { const rsv = game.id === 'gta6' ? resolveGtaSaveDirInput(answers.saveDir) : answers.saveDir; if (rsv) saveDirs = [rsv]; }
  if (!saveDirs.length) saveDirs = (game.savePaths || []).map(expandPath).filter(d => isDirSafe(d) && (game.id !== 'gta6' || looksLikeSaveDir(d)));
  if (saveDirs.length) add('saves', '存档目录', 'ok', saveDirs.join('；'), `已定位 ${saveDirs.length} 个存档路径`);
  else add('saves', '存档目录', 'warn', '未自动找到', game.id === 'gta6'
    ? '已检查 VODKA/VISE data 目录、Rockstar Documents（含 OneDrive / 注册表文档路径）与加载器 profiles。请先运行游戏生成一次存档，或点下方「指定存档目录」粘贴实际路径（如 E:\\vodka\\data\\<账号ID>\\saves）'
    : '未找到现有存档路径，不影响 Mod 管理；可在路径与适配中指定');

  // 5 启动链
  let launchPath = '';
  if (game.id === 'gta6') {
    const lp = LAUNCH.detectGtaLauncher(loaderDir);
    launchPath = (answers.launchExe && isFileSafe(answers.launchExe)) ? answers.launchExe : (lp.launchPath || '');
  } else launchPath = (answers.launchExe && isFileSafe(answers.launchExe)) ? answers.launchExe : exePath;
  if (launchPath) {
    const lpFinal = game.id === 'gta6' ? LAUNCH.detectGtaLauncher(loaderDir) : null;
    const lpName = lpFinal ? lpFinal.label : '';
    const lpArgs = lpFinal && Array.isArray(lpFinal.launchArgs) ? lpFinal.launchArgs : [];
    add('launch', '启动链', 'ok', launchPath, game.id === 'gta6' ? ('通过 ' + (lpName && lpName !== '未识别' ? lpName : '启动器') + ' 启动' + (lpArgs.length ? '（参数 ' + lpArgs.join(' ') + '）' : '')) : '直接启动游戏可执行文件');
  } else add('launch', '启动链', 'warn', '未确定', '稍后可在适配器中指定启动 exe');

  // 6 现有 Mod 扫描
  let modCount = 0;
  if (game.id === 'gta6') { const lib = await getGtaLibraryCached(true); modCount = (lib.counts && lib.counts.total) || 0; }
  else modCount = countGenericMods({ modDirs });
  add('scan', '现有 Mod 扫描', 'ok', `${modCount} 个入口`, modCount ? `发现 ${modCount} 个可管理的 Mod 入口` : '还没有 Mod，安装第一个后会自动记录');

  // 7 置信度
  let score = 35; // 安装目录
  if (exePath && isFileSafe(exePath)) score += 15;
  if (foundModDirs.length) score += 20; else if (answers.modDir) score += 20;
  if (loaderFound) score += 15; else if (!game.loaderFiles || !game.loaderFiles.length || game.id === 'gta6') score += 10; else score += 3;
  if (saveDirs.length) score += 10;
  if (launchPath) score += 5;
  if (answers.modDir || answers.loaderDir || answers.saveDir || answers.launchExe) score = Math.max(score, 80);
  if (game.id === 'gta6') score = 100;
  score = Math.min(100, score);
  const questions = [];
  if (!foundModDirs.length && !answers.modDir) questions.push({ id: 'modDir', label: '这个游戏的 Mod 应该放在哪个目录？', options: modDirs.slice(0, 3) });
  if (game.loaderFiles && game.loaderFiles.length && !loaderFound && !answers.loaderDir) questions.push({ id: 'loaderDir', label: '检测到该游戏可能需要加载器：请确认加载器目录（可留空跳过）', options: [gameDir] });
  if (!saveDirs.length && !answers.saveDir) questions.push({ id: 'saveDir', label: '存档目录在哪？（可跳过，之后在存档备份中指定）', options: (game.savePaths || []).map(expandPath).slice(0, 3) });
  let status = score >= 80 ? 'ready' : score >= 55 ? 'partial' : 'needs_input';
  if (game.id === 'gta6') status = 'ready';
  const profile = {
    gameId, status, confidence: score, source: game.id === 'gta6' ? 'deep-preset' : 'local-probe',
    gameVersion: '', updatedAt: nowIso(), steps,
    adapter: { gameId, gameDir, loaderDir, exePath, launchPath, launchArgs: game.id === 'gta6' ? ((LAUNCH.detectGtaLauncher(loaderDir).launchArgs) || []) : [], modDirs: foundModDirs.length ? modDirs : modDirs, saveDirs },
    questions: status === 'ready' ? [] : questions.slice(0, 3),
  };
  return saveProfile(profile);
}
function profileSummary(profile) { return profile ? { status: profile.status, confidence: profile.confidence, source: profile.source, updatedAt: profile.updatedAt, steps: profile.steps || [], questions: profile.questions || [], adapter: profile.adapter } : null; }

/* ------------------------------------------------------------------ */
/* 启动游戏 / 存档备份                                                  */
/* ------------------------------------------------------------------ */
async function launchGame(gameId, opts) {
  opts = opts || {};
  const game = allGameDefs().find(g => g.id === gameId);
  if (!game) throw new Error('游戏不存在');
  const tasklist = await P.runningProcesses().catch(() => []);
  const watch = game.id === 'gta6' ? ['game_scarlett_master.exe', 'gta6.exe', 'playgta6.exe', 'vodka.exe', 'vodka-launcher.exe', 'vodka-continued.exe', 'vodka-continued-launcher.exe', 'vodka-rdna.exe', 'larp.exe', 'larp-launcher.exe', 'larp-znver5.exe', 'larp-znver4.exe', 'minixs.exe', 'minixs-launcher.exe', 'darner.exe', 'darnerlauncher.exe', 'victory.exe', 'victory-bogdy-launcher.exe'] : [(path.basename((game.exeRel || ['game.exe'])[0]))];
  const running = watch.find(w => tasklist.some(p => p.toLowerCase() === w.toLowerCase()));
  if (running) return { ok: false, code: 'ALREADY_RUNNING', error: `游戏已在运行（${running}）` };
  const det = detectGamePath(game);
  const adapter = adapterFor(game, det, getProfile(gameId));
  const launcherExe = adapter.launchPath && isFileSafe(adapter.launchPath) ? adapter.launchPath : '';
  const bodyExe = adapter.exePath && isFileSafe(adapter.exePath) ? adapter.exePath : '';
  const wantMode = opts.mode === 'game' ? 'game' : (opts.mode === 'launcher' ? 'launcher' : 'auto');
  let exe = '';
  if (wantMode === 'game') {
    exe = bodyExe;
    if (!exe) return { ok: false, code: 'NO_EXE', error: '未找到游戏本体 exe，请先在「路径与适配」里指定游戏目录或启动 exe', planned: adapter.exePath || '', mode: 'game' };
  } else if (wantMode === 'launcher') {
    exe = launcherExe;
    if (!exe) return { ok: false, code: 'NO_LAUNCHER', error: '未找到启动器程序（支持 VODKA、LMB、LarpCity、VIctory、MiniXS 等），请在「路径与适配」里选择加载器目录或手动指定启动 exe，或改用「直接启动游戏本体」', planned: adapter.launchPath || '', mode: 'launcher' };
  } else {
    exe = launcherExe || bodyExe;
    if (!exe || !isFileSafe(exe)) return { ok: false, code: 'NO_EXE', error: '未找到可启动的程序，请先在「路径与适配」里指定游戏目录、加载器目录或启动 exe', planned: exe || adapter.launchPath || '', mode: 'auto' };
  }
  const usedMode = exe === launcherExe ? 'launcher' : 'game';
  try { validateLaunchExe(gameId, exe, adapter.gameDir || det.gameDir, adapter.loaderDir || det.loaderDir); }
  catch (e) { return { ok: false, code: 'EXE_OUTSIDE', error: e.message || '启动路径不在游戏或加载器目录内', planned: exe, mode: usedMode }; }
  const isScriptLaunch = /\.(cmd|bat)$/i.test(exe);
  const launchArgs = (usedMode === 'launcher' && Array.isArray(adapter.launchArgs)) ? adapter.launchArgs.slice() : [];
  if (opts.dryRun) return { ok: true, dryRun: true, exe, args: launchArgs, cwd: path.dirname(exe), mode: usedMode, launchKind: adapter.launchKind || '', launchLabel: adapter.launchLabel || '', script: isScriptLaunch, note: '仅校验启动路径，未实际启动' };
  const child = isScriptLaunch
    ? spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', exe].concat(launchArgs), { cwd: path.dirname(exe), detached: true, stdio: 'ignore', windowsHide: false })
    : spawn(exe, launchArgs, { cwd: path.dirname(exe), detached: true, stdio: 'ignore', windowsHide: false });
  const spawnErr = await new Promise(resolve => {
    let settled = false;
    const finish = v => { if (!settled) { settled = true; resolve(v); } };
    child.once('error', e => finish(e || new Error('spawn error')));
    child.once('spawn', () => finish(null));
    setTimeout(() => finish(null), 1800);
  });
  if (spawnErr) return { ok: false, code: 'SPAWN_FAILED', error: '启动进程失败：' + (spawnErr.message || String(spawnErr)), planned: exe, mode: usedMode };
  child.unref();
  try { PLUS.markRecent(gameId); } catch {}
  try {
    TOOLS.trackLaunch(gameId, { id: game.id, name: game.name, short: game.short, exePath: adapter.exePath || bodyExe || exe, steamAppId: game.steamAppId || game.appid || '' }, { exePath: adapter.exePath || bodyExe || exe, launchPath: adapter.launchPath || launcherExe || '' });
  } catch {}
  const note = usedMode === 'launcher'
    ? (game.id === 'gta6' ? '已通过启动器启动，请留意游戏窗口' : '已启动游戏，首次启动可能由系统弹窗确认')
    : (game.id === 'gta6' ? '已直接启动游戏本体（未经过启动器，依赖启动器的 Mod 不会加载）' : '已启动游戏，首次启动可能由系统弹窗确认');
  return { ok: true, pid: child.pid || null, exe, cwd: path.dirname(exe), mode: usedMode, note };
}
function assertGameId(gameId) {
  const id = String(gameId || '').trim();
  if (!/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(id)) throw new Error('游戏 ID 无效');
  return id;
}
async function listSaves(gameId) {
  const gid = assertGameId(gameId);
  const dir = path.join(SAVES_DIR, gid);
  let backups = [];
  try { backups = fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => { const p = path.join(dir, e.name); let size = 0, files = 0; try { const walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const q = path.join(d, f.name); if (f.isDirectory()) walk(q); else { size += fs.statSync(q).size; files++; } } }; walk(p); } catch {} return { name: e.name, path: p, size, files, createdAt: fs.statSync(p).mtime.toISOString() }; }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); } catch {}
  const detail = await getGame(gid);
  return { backups, saveDirs: detail ? detail.saveDirs : [] };
}
function copyDirSync(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDirSync(s, d); else fs.copyFileSync(s, d);
  }
}
async function backupSaves(gameId, opts) {
  opts = opts || {};
  const gid = assertGameId(gameId);
  const detail = await getGame(gid);
  if (!detail) throw new Error('游戏不存在');
  const dirs = (opts.saveDir && isDirSafe(opts.saveDir)) ? [opts.saveDir] : (detail.saveDirs || []).filter(isDirSafe);
  if (!dirs.length) throw new Error('未找到可备份的存档目录，请先选择存档目录');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const dest = path.join(SAVES_DIR, gid, stamp);
  fs.mkdirSync(dest, { recursive: true });
  let bytes = 0;
  dirs.forEach((d, i) => { const sub = path.join(dest, `save-${i + 1}`); copyDirSync(d, sub); });
  writeJson(path.join(dest, 'meta.json'), { gameId: gid, createdAt: nowIso(), dirs, note: opts.note || '' });
  const list = await listSaves(gid);
  const b = list.backups.find(x => x.name === stamp);
  return { ok: true, backup: b || { name: stamp, path: dest }, backups: list.backups };
}
async function restoreSaves(gameId, backupName) {
  const gid = assertGameId(gameId);
  const detail = await getGame(gid);
  if (!detail) throw new Error('游戏不存在');
  const safe = path.basename(String(backupName || ''));
  const dir = path.join(SAVES_DIR, gid, safe);
  if (!safe || !isDirSafe(dir)) throw new Error('备份快照不存在');
  if (safe.startsWith('pre-restore-')) throw new Error('请选择普通备份快照，而不是还原前自动快照');
  const meta = readJson(path.join(dir, 'meta.json'), null);
  if (!meta || !Array.isArray(meta.dirs) || !meta.dirs.length) throw new Error('快照缺少 meta.json，无法确定还原位置');
  // 还原前先自动给当前状态做一份安全快照（失败不阻塞，但会在结果里说明）
  let preBackup = null, preError = '';
  try { const exists = meta.dirs.filter(isDirSafe); if (exists.length) { const r = await backupSaves(gid, { note: '还原 ' + safe + ' 前自动快照' }); preBackup = r.backup; } } catch (e) { preError = e.message || String(e); }
  const restored = [];
  for (let i = 0; i < meta.dirs.length; i++) {
    const target = meta.dirs[i]; const src = path.join(dir, 'save-' + (i + 1));
    if (!isDirSafe(src)) continue;
    if (!target) continue;
    try { fs.mkdirSync(target, { recursive: true }); copyDirSync(src, target); restored.push(target); } catch (e) { throw new Error('写入存档目录失败（' + target + '）：' + (e.message || e)); }
  }
  if (!restored.length) throw new Error('快照内没有可还原的文件，或原存档目录已不存在');
  const list = await listSaves(gid);
  S.logLine('server.log', 'saves restore ' + gid + ' from ' + safe + ' -> ' + restored.join(' | '));
  return { ok: true, restored, preBackup, preError, backups: list.backups, note: '已把快照文件覆盖还原到原存档目录；如游戏正在运行请重启游戏后再读档。' };
}
async function openDir(dir) {
  const raw = String(dir || '').trim();
  if (!raw || !path.isAbsolute(raw)) throw new Error('目录不存在或路径无效');
  if (!isDirSafe(raw)) throw new Error('目录不存在：' + raw);
  if (process.platform !== 'win32') throw new Error('当前系统不支持直接打开资源管理器');
  const abs = path.resolve(raw);
  const child = await new Promise((resolve, reject) => {
    let settled = false;
    const c = spawn('explorer.exe', [abs], { detached: true, stdio: 'ignore', windowsHide: false });
    const timer = setTimeout(() => { if (!settled) { settled = true; resolve(c); } }, 1200);
    c.once('error', e => { if (!settled) { settled = true; clearTimeout(timer); reject(new Error('无法打开资源管理器：' + e.message)); } });
    c.once('spawn', () => { if (!settled) { settled = true; clearTimeout(timer); resolve(c); } });
  });
  try { child.unref(); } catch {}
  return { ok: true, dir: abs };
}

/* ------------------------------------------------------------------ */
/* 四站发现：Nexus / ModDB / CurseForge / Thunderstore                  */
/* ------------------------------------------------------------------ */
function httpFetch(url, opts) {
  opts = opts || {};
  return new Promise((resolve, reject) => {
    let redirects = 0;
    const go = (u, method, headers, body) => {
      let parsed;
      try { parsed = new URL(u); } catch { return reject(new Error('无效地址')); }
      const lib = parsed.protocol === 'http:' ? http : https;
      const req = lib.request({ protocol: parsed.protocol, hostname: parsed.hostname, port: parsed.port || undefined, path: parsed.pathname + parsed.search, method: method || 'GET', headers: Object.assign({ 'User-Agent': 'VI-MOD/2.0 (+mod manager)', 'Accept': '*/*' }, headers || {}), timeout: opts.timeout || 12000 }, res => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 5) { redirects++; res.resume(); return go(new URL(res.headers.location, u).href, res.statusCode === 303 ? 'GET' : method, headers, res.statusCode === 303 ? null : body); }
        const chunks = []; let size = 0; const max = opts.maxBytes || 6 * 1024 * 1024;
        res.on('data', c => { size += c.length; if (size > max) { req.destroy(new Error('响应过大')); return; } chunks.push(c); });
        res.on('end', () => { const buf = Buffer.concat(chunks); resolve({ status: res.statusCode, headers: res.headers, text: buf.toString('utf8'), buffer: buf, url: u }); });
      });
      req.on('timeout', () => req.destroy(new Error('请求超时（' + ((opts.timeout || 12000) / 1000) + 's）')));
      req.on('error', reject);
      if (body) req.write(body);
      req.end();
    };
    go(url, opts.method || 'GET', opts.headers, opts.body);
  });
}
async function jsonFrom(url, opts) {
  const r = await httpFetch(url, opts);
  if (r.status < 200 || r.status >= 300) throw new Error('HTTP ' + r.status);
  try { return JSON.parse(r.text); } catch { throw new Error('返回内容不是 JSON'); }
}

async function searchNexus(q, game) {
  const site = { site: 'nexus', name: 'Nexus Mods', ok: false, items: [], count: 0, error: '', requiresKey: false, docsUrl: 'https://www.nexusmods.com/', note: '' };
  /* 走 Nexus 官方 GraphQL 公开目录，无需 API Key，也不需要安装任何第三方加速器 */
  const slug = NEXUS.domainFor(game && game.id) || (game && game.sources && game.sources.nexus) || '';
  if (!slug) { site.error = game ? '该游戏在 Nexus 没有公开分区' : '请先选择一个游戏，再搜索 Nexus'; return site; }
  try {
    const res = await NEXUS.liveSearch(q || '', slug, 24);
    const items = (res.items || []).map(m => ({
      id: m.id, site: 'nexus', siteName: 'Nexus Mods', name: m.title, summary: m.summary || '暂无简介', author: m.author || '', version: m.version || '',
      downloads: Number(m.downloads || 0) || 0, url: m.url, downloadUrl: '', cover: m.cover || '', gameId: game ? game.id : '', gameName: game ? game.short : 'Nexus Mods', tags: ['Nexus Mods'], badge: '官方公开目录',
    }));
    site.ok = true; site.items = items; site.count = items.length;
    site.note = q ? `官方 GraphQL 公开目录 · 本地匹配（该分区共 ${res.total || 0} 条公开 Mod）` : `官方 GraphQL 公开目录 · 该分区共 ${res.total || 0} 条公开 Mod（当前展示高赞前 ${items.length} 条）`;
  } catch (e) { site.error = 'Nexus GraphQL 查询失败：' + (e.message || e); }
  return site;
}
async function searchCurse(q, game) {
  const s = getSettings();
  const site = { site: 'curse', name: 'CurseForge', ok: false, items: [], count: 0, error: '', requiresKey: false, docsUrl: 'https://console.curseforge.com/', note: '' };
  if (!s.curseApiKey) { site.requiresKey = true; site.error = '需要 CurseForge API Key'; return site; }
  const gid = game && game.sources && game.sources.curse;
  if (!gid) { site.error = game ? '该游戏在 CurseForge 没有对应分区' : '请先选择一个游戏，再搜索 CurseForge'; return site; }
  try {
    const url = `https://api.curseforge.com/v1/mods/search?gameId=${encodeURIComponent(gid)}&pageSize=20&sortField=2&searchFilter=${encodeURIComponent(q || '')}`;
    const data = await jsonFrom(url, { headers: { 'x-api-key': s.curseApiKey, Accept: 'application/json' }, timeout: 14000 });
    const arr = (data && Array.isArray(data.data)) ? data.data : [];
    const items = arr.slice(0, 20).map(m => {
      const lf = (m.latestFiles || [])[0] || {};
      const author = (m.authors || [])[0] || {};
      return { id: 'curse:' + m.id, site: 'curse', siteName: 'CurseForge', name: m.name || ('Mod #' + m.id), summary: m.summary || '', author: author.name || '', version: lf.displayName || '', downloads: Number(m.downloadCount || 0), url: m.links && m.links.websiteUrl ? m.links.websiteUrl : `https://www.curseforge.com/projects/${m.id}`, downloadUrl: lf.downloadUrl || '', gameId: game.id, gameName: game.short, tags: ['CurseForge'] };
    });
    site.ok = true; site.items = items; site.count = items.length; site.note = '通过 CurseForge 官方 API 获取';
  } catch (e) { site.error = 'CurseForge 查询失败：' + (e.message || e); }
  return site;
}
let tsCache = { at: 0, items: [] };
async function searchThunder(q, game) {
  const site = { site: 'thunderstore', name: 'Thunderstore', ok: false, items: [], count: 0, error: '', requiresKey: false, docsUrl: 'https://thunderstore.io/', note: '' };
  try {
    if (!tsCache.items.length || Date.now() - tsCache.at > 5 * 60000) {
      const data = await jsonFrom('https://thunderstore.io/api/experimental/package/?page_size=60', { timeout: 14000 });
      const arr = (data && Array.isArray(data.results)) ? data.results : (Array.isArray(data) ? data : []);
      tsCache = { at: Date.now(), items: arr };
    }
    const all = tsCache.items.filter(p => p && p.latest && !p.is_deprecated);
    const ql = (q || '').toLowerCase();
    const filtered = ql ? all.filter(p => `${p.full_name || p.name} ${p.latest.description || ''} ${p.owner || ''}`.toLowerCase().includes(ql)) : all;
    const items = filtered.slice(0, 24).map(p => ({
      id: 'ts:' + (p.uuid4 || p.full_name || p.name), site: 'thunderstore', siteName: 'Thunderstore', name: p.name || p.full_name, summary: p.latest.description || '', author: p.owner || p.namespace || '',
      version: p.latest.version_number || '', downloads: Number(p.total_downloads || 0) || 0, url: p.package_url || '', downloadUrl: p.latest.download_url || '',
      icon: p.latest.icon || '', gameId: game ? game.id : '', gameName: game ? game.short : 'Thunderstore 社区', tags: ['Thunderstore'], badge: '可直接下载',
    }));
    site.ok = true; site.items = items; site.count = items.length;
    site.note = ql ? '公开接口 · 按关键词筛选当前收录' : '公开接口 · 最新收录（不限游戏）';
    if (game && !(game.sources && game.sources.thunderstore)) site.note += ' · 该游戏可能不在 Thunderstore 分区，结果仅供全站浏览';
  } catch (e) { site.error = 'Thunderstore 查询失败：' + (e.message || e); }
  return site;
}
async function searchModdb(q, game) {
  const site = { site: 'moddb', name: 'ModDB', ok: false, items: [], count: 0, error: '', requiresKey: false, docsUrl: 'https://www.moddb.com/', note: '' };
  const slug = game && game.sources && game.sources.moddb;
  if (!slug) { site.error = game ? '该游戏暂未配置 ModDB 分区' : '请先选择一个游戏，再搜索 ModDB'; return site; }
  try {
    const r = await httpFetch(`https://www.moddb.com/games/${encodeURIComponent(slug)}/mods`, { timeout: 14000, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) VI-MOD/2.0' } });
    if (r.status < 200 || r.status >= 300) throw new Error('HTTP ' + r.status);
    const html = r.text || '';
    const seen = new Set(); const items = [];
    const re = /<a[^>]+href="(\/mods\/[^"?#]+)"[^>]*>([\s\S]{1,160}?)<\/a>/g; let m;
    while ((m = re.exec(html)) && items.length < 24) {
      const href = m[1]; const rawName = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!rawName || rawName.length < 2 || seen.has(href)) continue;
      if (/^(mods|add|search|login|register|news|downloads)$/i.test(rawName)) continue;
      const url = 'https://www.moddb.com' + href;
      seen.add(href);
      if (q && !rawName.toLowerCase().includes(q.toLowerCase())) continue;
      items.push({ id: 'moddb:' + href, site: 'moddb', siteName: 'ModDB', name: rawName, summary: '来自 ModDB 网页索引', author: '', version: '', downloads: 0, url, downloadUrl: '', gameId: game.id, gameName: game.short, tags: ['ModDB'], badge: '网页索引' });
    }
    if (!items.length && !/mods/i.test(html)) throw new Error('页面未返回 Mod 列表（可能被站点拦截）');
    site.ok = true; site.items = items; site.count = items.length; site.note = 'ModDB 无公开 API，通过网页索引获取；可能需要人机验证';
  } catch (e) { site.error = 'ModDB 查询失败：' + (e.message || e); }
  return site;
}
async function searchGta6mod(q, tr) {
  try {
    const originalQ = (tr && tr.original) ? tr.original : (q || '');
    const r = LCAT.query({ q: originalQ, searchTranslation: tr || undefined, game: 'gta6', source: 'gta6mod', pageSize: 36, sort: 'hot' });
    const items = (r.items || []).map(it => ({
      id: it.id, title: it.title, url: it.url, cover: it.cover || '', summary: it.summary || it.summaryClean || '',
      author: it.author || '', downloads: it.downloads || 0, source: 'gta6mod', sourceLabel: 'GTA6MOD 中文社区',
      category: it.category || '', datePublished: it.datePublished || '', originalId: it.originalId || '',
    }));
    return { site: 'gta6mod', name: 'GTA6MOD 中文社区', ok: true, items, count: items.length, total: r.total || items.length, note: 'gta6mod.cc · 毛豆6中文网（GTA6 中文 Mod 社区）' };
  } catch (e) { return { site: 'gta6mod', name: 'GTA6MOD 中文社区', ok: false, items: [], count: 0, error: String(e && e.message || e) }; }
}
function discover3dmQuery(q, tr) {
  const orig = String((tr && tr.original) || q || '').trim();
  const trans = String((tr && tr.translated) || q || '').trim();
  // 3DM 是中文站：优先用原始中文关键词；原始词是外文时再用英文译文
  return /[\u3400-\u9fff]/.test(orig) ? orig : (trans || orig);
}
async function search3dm(q, tr, game) {
  try {
    const gids = game ? await TDM.resolveGameIds({ id: game.id, name: game.name, short: game.short, slug: game.slug }) : null;
    if (Array.isArray(gids) && !gids.length) {
      const gn = game.short || game.name || game.id;
      return { site: '3dm', name: '3DM MOD站', ok: true, items: [], count: 0, total: 0, note: '3DM 没有「' + gn + '」分区，已按游戏过滤，未混入其它游戏' };
    }
    const query = discover3dmQuery(q, tr);
    const r = await TDM.search(query, { page: 1, pageSize: 24, sort: 'relevance', ...(gids ? { gameIds: gids } : {}) });
    const items = (r.items || []).map(it => Object.assign({}, it, {
      site: '3dm', siteName: '3DM MOD站', badge: it.supportGmm ? '支持 GMM' : '实时搜索',
      name: it.title, downloadUrl: '',
    }));
    return { site: '3dm', name: '3DM MOD站', ok: true, items, count: items.length, total: r.total || items.length, note: '官方公开接口 · 实时搜索' + (game ? '「' + (game.short || game.name) + '」分区' : '全站') + ' ' + (r.total || 0) + ' 条目录' + (query && query !== q ? ' · 使用关键词：' + query : '') };
  } catch (e) { return { site: '3dm', name: '3DM MOD站', ok: false, items: [], count: 0, error: String(e && e.message || e) }; }
}
async function searchModrinth(q, tr, game) {
  try {
    if (game && game.id !== 'minecraft') {
      return { site: 'modrinth', name: 'Modrinth', ok: true, items: [], count: 0, total: 0, note: 'Modrinth 主要面向 Minecraft，没有「' + (game.short || game.name || game.id) + '」分区，已自动过滤' };
    }
    const query = String(q || (tr && tr.translated) || (tr && tr.original) || '').trim();
    const r = await MRD.search(query, { limit: 24, sort: query ? 'relevance' : 'downloads' });
    const items = (r.items || []).map(it => Object.assign({}, it, {
      site: 'modrinth', siteName: 'Modrinth', badge: '官方 API', name: it.title, downloadUrl: '',
    }));
    return { site: 'modrinth', name: 'Modrinth', ok: true, items, count: items.length, total: r.total || items.length, note: 'Modrinth 官方 API v2 · 实时搜索 ' + (r.total || 0) + ' 条项目' };
  } catch (e) { return { site: 'modrinth', name: 'Modrinth', ok: false, items: [], count: 0, error: String(e && e.message || e) }; }
}
async function discover(q, gameId, sites, tr) {
  const game = gameId ? allGameDefs().find(g => g.id === gameId) : null;
  const wanted = Array.isArray(sites) && sites.length ? sites : ['nexus', 'moddb', 'curse', 'thunderstore', '3dm', 'modrinth', 'gta6mod'];
  const jobs = [];
  if (wanted.includes('gta6mod') && (!game || game.id === 'gta6')) jobs.push(searchGta6mod(q || '', tr));
  if (wanted.includes('nexus')) jobs.push(searchNexus(q || '', game));
  if (wanted.includes('moddb')) jobs.push(searchModdb(q || '', game));
  if (wanted.includes('curse')) jobs.push(searchCurse(q || '', game));
  if (wanted.includes('thunderstore')) jobs.push(searchThunder(q || '', game));
  if (wanted.includes('3dm')) jobs.push(search3dm(q || '', tr, game));
  if (wanted.includes('modrinth')) jobs.push(searchModrinth(q || '', tr, game));
  const results = await Promise.all(jobs.map(p => p.catch(e => ({ site: 'unknown', name: '未知', ok: false, items: [], count: 0, error: String(e && e.message || e) }))));
  const items = [];
  results.forEach(s => (s.items || []).forEach(it => items.push(it)));
  return { ok: true, gameId: gameId || '', query: q || '', searchTranslation: tr || null, items, sources: results.map(s => ({ site: s.site, name: s.name, ok: s.ok, count: s.count, total: s.total || s.count || 0, error: s.error || '', requiresKey: !!s.requiresKey, docsUrl: s.docsUrl || '', note: s.note || '' })), fetchedAt: nowIso() };
}
function sourceCatalog() {
  return [
    { site: 'nexus', name: 'Nexus Mods', desc: '官方 GraphQL 公开目录 · 匿名可读，无需 Key；库内已收录真实条目并将图片直连显示', docsUrl: 'https://www.nexusmods.com/' },
    { site: 'moddb', name: 'ModDB', desc: '老牌 Mod 社区 · 网页索引受站点 Cloudflare 防护影响，可用时自动读取', docsUrl: 'https://www.moddb.com/' },
    { site: 'curse', name: 'CurseForge', desc: 'Minecraft 等游戏 Mod 中心 · 官方 API 要求个人 API Key（可在设置中填写）', docsUrl: 'https://console.curseforge.com/' },
    { site: 'thunderstore', name: 'Thunderstore', desc: 'Unity / 独立游戏 Mod 社区 · 公开接口，可直接搜索', docsUrl: 'https://thunderstore.io/' },
    { site: 'gta6mod', name: 'GTA6MOD 中文社区', desc: 'gta6mod.cc（毛豆6中文网）· GTA6 中文 Mod 社区，可直接搜索中文模组', docsUrl: 'https://gta6mod.cc/' },
    { site: '3dm', name: '3DM MOD站', desc: 'mod.3dmgame.com · 国内最大综合 Mod 站之一，官方公开接口实时搜索约 18 万条目录，支持详情与直链下载', docsUrl: 'https://mod.3dmgame.com/' },
    { site: 'modrinth', name: 'Modrinth', desc: 'modrinth.com · 全球开源 Mod 平台，官方 API v2 免 Key 实时搜索、详情与版本文件', docsUrl: 'https://modrinth.com/' },
  ];
}
/* 来源连通性诊断：真正的请求探测（短超时），结果只陈述实测状态，不伪造可用 */
async function diagnoseSources() {
  const probe = async (fn, timeoutMs) => {
    const t0 = Date.now();
    let timer; try {
      const r = await Promise.race([fn(), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('超时')), timeoutMs || 9000); })]);
      return { ...r, ms: Date.now() - t0 };
    } catch (e) { return { ok: false, status: 'blocked', detail: String(e && e.message || e).slice(0, 160), ms: Date.now() - t0 }; }
    finally { clearTimeout(timer); }
  };
  const s = getSettings();
  const [nexus, thunder, curse, moddb] = await Promise.all([
    probe(async () => {
      const r = await NEXUS.queryMods('cyberpunk2077', { sort: 'endorsements', count: 1 });
      return { ok: true, status: 'ok', detail: `官方 GraphQL 匿名访问正常 · 该分区 ${r.totalCount || 0} 条公开 Mod` };
    }, 12000),
    probe(async () => { const d = await jsonFrom('https://thunderstore.io/api/experimental/package/?page_size=1', { timeout: 9000 }); return { ok: true, status: 'ok', detail: '公开 API 正常' }; }, 11000),
    probe(async () => {
      if (!s.curseApiKey) return { ok: false, status: 'needs_key', detail: '需要个人 CurseForge API Key（设置 → 来源与网络）' };
      const d = await jsonFrom('https://api.curseforge.com/v1/games?index=0&pageSize=1', { headers: { 'x-api-key': s.curseApiKey, Accept: 'application/json' }, timeout: 9000 });
      return { ok: true, status: 'ok', detail: '官方 API Key 验证通过' };
    }, 10000),
    probe(async () => {
      const r = await httpFetch('https://www.moddb.com/', { timeout: 9000, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) VI-MOD/2.2' } });
      if (r.status >= 200 && r.status < 400) return { ok: true, status: 'ok', detail: `网页访问正常（HTTP ${r.status}）` };
      return { ok: false, status: 'blocked', detail: `站点返回 HTTP ${r.status}（Cloudflare 人机防护），暂不可抓取` };
    }, 10000),
  ]);
  return {
    ok: true, checkedAt: nowIso(),
    sources: [
      { site: 'nexus', name: 'Nexus Mods', access: '匿名 GraphQL（官方接口）', ...nexus },
      { site: 'thunderstore', name: 'Thunderstore', access: '公开 API', ...thunder },
      { site: 'curse', name: 'CurseForge', access: s.curseApiKey ? '个人 API Key' : '需要个人 Key', ...curse },
      { site: 'moddb', name: 'ModDB', access: '网页索引（受 Cloudflare 防护）', ...moddb },
    ],
    strategy: 'Nexus 使用官方 GraphQL 公开目录直连；CurseForge 使用个人 API Key；其他来源按实测状态显示。',
  };
}

/* ------------------------------------------------------------------ */
/* 联网自动更新游戏目录（不设游戏数量上限）                                 */
/* ------------------------------------------------------------------ */
let lastManifest = { at: 0, ok: false, message: '' };
async function refreshGamesManifest(force) {
  const s = getSettings();
  const url = s.manifestUrl || process.env.VIMOD_GAMES_MANIFEST || '';
  if (!url) return { ok: false, code: 'NO_SOURCE', error: '尚未配置游戏目录更新源 URL（在「设置 → 游戏目录更新源」填写指向 JSON 清单的 https 地址）', added: 0, updated: 0, total: allGameDefs().length };
  let data;
  try { data = await jsonFrom(url, { timeout: 12000, maxBytes: 2 * 1024 * 1024 }); }
  catch (e) { lastManifest = { at: Date.now(), ok: false, message: e.message }; return { ok: false, code: 'FETCH_FAILED', error: '更新源拉取失败：' + (e.message || e), added: 0, updated: 0, total: allGameDefs().length }; }
  const arr = Array.isArray(data) ? data : (data && Array.isArray(data.games) ? data.games : null);
  if (!arr) return { ok: false, code: 'BAD_MANIFEST', error: '清单格式不对：应为游戏数组，或 { "games": [...] }', added: 0, updated: 0, total: allGameDefs().length };
  const existing = new Set(allGameDefs().map(g => g.id));
  let added = 0, updated = 0;
  const remote = getRemoteGames();
  const byId = new Map(remote.map(g => [g.id, g]));
  for (const raw of arr) {
    if (!raw || !raw.id || !raw.name) continue;
    const g = normalizeGameDef({ ...raw, id: String(raw.id).replace(/[^a-z0-9_\-]/gi, '_') }, 'remote');
    if (g.id === 'gta6' || SEED_GAMES.some(x => x.id === g.id)) { if (byId.has(g.id)) { byId.set(g.id, g); updated++; } continue; }
    if (existing.has(g.id)) { if (byId.has(g.id)) { byId.set(g.id, g); updated++; } continue; }
    byId.set(g.id, g); added++;
  }
  writeJson(REMOTE_FILE, [...byId.values()]);
  lastManifest = { at: Date.now(), ok: true, message: `新增 ${added} 款，更新 ${updated} 款` };
  // 远程清单新增的每一款游戏也都自动排队同步全站 Mod 目录
  try { for (const g of byId.values()) if (!existing.has(g.id)) SYNC.queueGame(g.id); } catch {}
  return { ok: true, added, updated, total: allGameDefs().length, fetchedAt: nowIso(), source: url };
}
function autoManifestTick() {
  const s = getSettings();
  if (!s.manifestUrl || !s.autoRefreshCatalog) return;
  if (Date.now() - lastManifest.at < 12 * 3600000) return;
  refreshGamesManifest().catch(() => {});
}
let manifestTimer = null;
let nightlyBusy = false, snapshotBusy = false;
function localDateKey(d) { const z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
function nightlyTick() {
  if (nightlyBusy) return;
  const s = getSettings(); if (s.nightlySync !== true) return;
  const now = new Date(); if (now.getHours() !== Number(s.nightlyHour)) return;
  const date = localDateKey(now); const file = path.join(V2_DIR, 'nightly-sync.json'); const st = readJson(file, {});
  if (st.lastDate === date) return;
  nightlyBusy = true;
  try {
    const r = SYNC.startAuto();
    writeJson(file, { lastDate: date, lastRunAt: now.toISOString(), lastResult: r && r.disabled ? '已关闭自动同步，跳过今晚的夜间同步' : '已触发夜间全站目录同步' });
    try { S.logLine('operations.log', 'nightly sync triggered ' + date + ' hour=' + s.nightlyHour); } catch {}
  } catch (e) { writeJson(file, { lastDate: date, lastRunAt: now.toISOString(), lastResult: '夜间同步失败：' + (e.message || e) }); }
  finally { nightlyBusy = false; }
}
async function saveSnapshotTick() {
  if (snapshotBusy) return;
  const s = getSettings(); if (s.saveAutoSnapshot === false) return;
  snapshotBusy = true;
  try {
    const games = (await getGames()) || [];
    const file = path.join(V2_DIR, 'save-timeline.json'); const stateMap = readJson(file, {});
    for (const g of games) {
      if (!g || !g.gameDir || !isDirSafe(g.gameDir)) continue;
      const lastAt = Date.parse(stateMap[g.id] || 0) || 0;
      if (Date.now() - lastAt < 11 * 3600 * 1000) continue;
      try {
        const detail = await getGame(g.id); const dirs = ((detail && detail.saveDirs) || []).filter(isDirSafe);
        if (!dirs.length) continue;
        const ls = await listSaves(g.id); const latest = (ls.backups || [])[0];
        const latestAt = latest ? (Date.parse(latest.createdAt) || 0) : 0;
        if (!latest || Date.now() - latestAt >= 10 * 3600 * 1000) { await backupSaves(g.id, { note: '自动时间线快照' }); S.logLine('operations.log', 'save auto snapshot ' + g.id); }
        stateMap[g.id] = new Date().toISOString();
      } catch {}
    }
    writeJson(file, stateMap);
  } catch {} finally { snapshotBusy = false; }
}
function startBackground() {
  setTimeout(autoManifestTick, 4000); setTimeout(() => { try { SYNC.startAuto(); } catch {} }, 6000);
  if (!manifestTimer) { manifestTimer = setInterval(autoManifestTick, 6 * 3600000); if (manifestTimer.unref) manifestTimer.unref(); }
  setTimeout(nightlyTick, 15000); const nt = setInterval(nightlyTick, 60000); if (nt.unref) nt.unref();
  setTimeout(() => { saveSnapshotTick().catch(() => {}); }, 18000); const st = setInterval(() => { saveSnapshotTick().catch(() => {}); }, 6 * 3600000); if (st.unref) st.unref();
}

async function addCustomGame(body, opts) {
  opts = opts || {};
  const name = String(body.name || '').trim(); const gameDir = String(body.gameDir || '').trim();
  if (!name && !body.id) throw new Error('请填写游戏名称');
  // 2.3.4：添加游戏的搜索目录允许先“加入库”、安装目录稍后在专题「路径与适配」补上；
  // 如果用户填了目录，则必须是真实存在的文件夹（不伪造、不自动创建）。
  if (gameDir && !isDirSafe(gameDir)) throw new Error('游戏安装目录不存在，请检查后重试（也可以先留空，加入库后再补目录）');
  // exeRel 支持带子目录的相对路径（例如 TslGame\Binaries\Win64\TslGame.exe），只接受位于 gameDir 内部的相对路径
  const rels = [];
  for (const raw of (Array.isArray(body.exeRel) ? body.exeRel : [])) {
    const rel = String(raw || '').replace(/\//g, '\\').replace(/^[A-Za-z]:\\?/, '').replace(/^\\+/, '');
    if (rel && !rel.includes('..') && !path.isAbsolute(rel)) rels.push(rel);
  }
  if (body.exeName) { const r = String(body.exeName).replace(/\//g, '\\'); if (r && !r.includes('..')) rels.push(r); }
  let exeFound = '';
  if (gameDir) {
    for (const rel of rels) { if (isFileSafe(path.join(gameDir, rel))) { exeFound = rel; break; } }
    if (!exeFound) {
      try {
        for (const f of fs.readdirSync(gameDir, { withFileTypes: true })) {
          if (f.isFile() && /\.exe$/i.test(f.name) && !/unins|setup|install|crash|vcredist|dxsetup/i.test(f.name)) { exeFound = f.name; break; }
        }
      } catch {}
    }
  }
  const custom = getCustomGames(); const remote = getRemoteGames();
  const nkName = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const rawId = String(body.id || '').trim();
  // 若加入的是内置预设 / 联网游戏：不再报“已在库中”卡住，而是把它显式加入用户的游戏库（首次启动不再默认铺满预设）
  const presetDef = (rawId && (SEED_GAMES.find(g => g.id === rawId) || remote.find(g => g && g.id === rawId)))
    || [...SEED_GAMES, ...remote].find(g => nkName(g.name) === nkName(name) || nkName(g.short) === nkName(body.short || name));
  if (presetDef) {
    const id = presetDef.id;
    try { const hidden = getHiddenGames(); if (hidden.includes(id)) writeJson(HIDDEN_FILE, hidden.filter(x => x !== id)); } catch {}
    addLibraryMember(id);
    if (gameDir || exeFound) {
      const ov = readJson(path.join(V2_DIR, 'overrides.json'), {});
      ov[id] = { ...(ov[id] || {}) };
      if (gameDir) ov[id].gameDir = gameDir;
      if (exeFound && id !== 'gta6') ov[id].launchExe = path.join(gameDir, exeFound);
      writeJson(path.join(V2_DIR, 'overrides.json'), ov);
    }
    try { catalogSummaryCache.at = 0; } catch {}
    let syncQueued = false;
    if (!opts.skipSync) { try { SYNC.onGameAdded(presetDef); syncQueued = true; } catch {} }
    return { ok: true, game: { ...presetDef, gameDir: gameDir || '', inLibrary: true }, syncQueued, alreadyPreset: true };
  }
  const existingAll = [...SEED_GAMES, ...remote, ...custom];
  // 旧包残留的“未入本库”自定义游戏（例如 2.3.6 发布包误带的旧扫描记录）允许被新扫描/手动添加直接接管并更新为当前电脑的真实路径
  const rawId0 = rawId; const curIds = libraryCtx().ids;
  const staleSame = custom.find(g => g && !curIds.has(g.id) && (g.id === rawId0 || nkName(g.name) === nkName(name) || nkName(g.short) === nkName(name)));
  if (staleSame) {
    if (gameDir) {
      staleSame.pathCands = [gameDir]; staleSame.exeRel = exeFound ? [exeFound] : []; staleSame.steamAppId = body.steamAppId || null; staleSame.scannedFrom = body.scannedFrom || 'manual';
      if (body.cover) staleSame.cover = body.cover; if (body.tagline) staleSame.tagline = body.tagline; if (body.name) staleSame.name = body.name; if (body.short) staleSame.short = body.short;
      writeJson(CUSTOM_FILE, custom);
      const ov = readJson(path.join(V2_DIR, 'overrides.json'), {});
      ov[staleSame.id] = { ...(ov[staleSame.id] || {}), gameDir, ...(exeFound && staleSame.id !== 'gta6' ? { launchExe: path.join(gameDir, exeFound) } : {}) };
      writeJson(path.join(V2_DIR, 'overrides.json'), ov);
    }
    try { const hidden = getHiddenGames(); if (hidden.includes(staleSame.id)) writeJson(HIDDEN_FILE, hidden.filter(x => x !== staleSame.id)); } catch {}
    addLibraryMember(staleSame.id);
    try { catalogSummaryCache.at = 0; } catch {}
    let syncQueued = false;
    if (!opts.skipSync) { try { SYNC.onGameAdded(staleSame); syncQueued = true; } catch {} }
    return { ok: true, game: staleSame, syncQueued, reused: true };
  }
  if (gameDir) {
    const dupDir = custom.find(g => (g.pathCands && g.pathCands.some(p => path.resolve(p).toLowerCase() === path.resolve(gameDir).toLowerCase())));
    if (dupDir) throw new Error('该目录的游戏已在库中：' + (dupDir.short || dupDir.name));
  }
  const dupName = existingAll.find(g => nkName(g.name) === nkName(name) || nkName(g.short) === nkName(body.short || name));
  if (dupName) throw new Error('该游戏已在库中：' + (dupName.short || dupName.name));
  if (body.steamAppId) {
    const dupSteam = existingAll.find(g => String(g.steamAppId || g.appid || '') === String(body.steamAppId));
    if (dupSteam) throw new Error('该 Steam 游戏已在库中：' + (dupSteam.short || dupSteam.name));
  }
  let id = rawId;
  if (!id || SEED_GAMES.some(g => g.id === id) || custom.some(g => g.id === id)) id = 'custom_' + sha1(name + gameDir).slice(0, 8);
  const g = normalizeGameDef({ id, name, short: body.short || name, tagline: body.tagline || '我的游戏 · 按需精校', genres: Array.isArray(body.genres) && body.genres.length ? body.genres : ['搜索添加 · 待精校'], year: body.year || '', cover: body.cover || '', palette: body.palette || null, exeRel: exeFound ? [exeFound] : [], folderNames: gameDir ? [path.basename(gameDir)] : [], modDirs: Array.isArray(body.modDirs) && body.modDirs.length ? body.modDirs : ['mods', 'Mods'], loaderFiles: [], savePaths: [], sources: body.sources || {} }, 'custom');
  g.pathCands = gameDir ? [gameDir] : []; g.steamAppId = body.steamAppId || null; g.sizeBytes = Number(body.sizeBytes) || 0; g.scannedFrom = body.scannedFrom || (gameDir ? 'manual' : 'catalog-search');
  custom.push(g); writeJson(CUSTOM_FILE, custom);
  addLibraryMember(id);
  try { const hidden = getHiddenGames(); if (hidden.includes(id)) writeJson(HIDDEN_FILE, hidden.filter(x => x !== id)); } catch {}
  // 写入 override，避免被 Steam 扫描结果覆盖（只有用户提供了真实目录才写）
  if (gameDir) {
    const ov = readJson(path.join(V2_DIR, 'overrides.json'), {});
    ov[id] = { ...(ov[id] || {}), gameDir, ...(exeFound && id !== 'gta6' ? { launchExe: path.join(gameDir, exeFound) } : {}) };
    writeJson(path.join(V2_DIR, 'overrides.json'), ov);
  }
  try { catalogSummaryCache.at = 0; } catch {}
  // 新游戏加入游戏库：立即在后台排队同步该游戏在所有 Mod 站点的真实目录（首次启动自动扫描入库时可跳过，避免拖慢首屏）
  let syncQueued = false;
  if (!opts.skipSync) { try { SYNC.onGameAdded(g); syncQueued = true; } catch {} }
  return { ok: true, game: g, syncQueued };
}
let catalogSummaryCache = { at: 0, summaries: [] };
async function getCatalogSummaries(force) {
  if (!force && catalogSummaryCache.summaries.length && Date.now() - catalogSummaryCache.at < 15000) return catalogSummaryCache.summaries;
  let summaries = [];
  try { summaries = await getGames({ force: false }); } catch { summaries = []; }
  catalogSummaryCache = { at: Date.now(), summaries };
  return summaries;
}
function buildCatalogLibraryItems(summaries) {
  const sums = new Map((summaries || []).map(g => [g.id, g]));
  const hidden = new Set(getHiddenGames());
  const map = new Map();
  SEED_GAMES.forEach(g => map.set(g.id, { ...g, builtin: true, source: 'preset' }));
  getRemoteGames().forEach(g => { if (g && g.id && !map.has(g.id)) map.set(g.id, normalizeGameDef(g, 'remote')); });
  getCustomGames().forEach(g => { if (g && g.id && !map.has(g.id)) map.set(g.id, normalizeGameDef(g, 'custom')); });
  const arc = getRemovedArchive();
  for (const id of hidden) { if (!map.has(id) && arc[id] && arc[id].game) map.set(id, normalizeGameDef(arc[id].game, arc[id].kind || 'custom')); }
  const items = [];
  for (const g of map.values()) {
    const isHidden = hidden.has(g.id); const sum = sums.get(g.id);
    const builtinPreset = !!(g.builtin && g.source === 'preset');
    items.push({
      key: 'lib:' + g.id, kind: 'library', id: g.id, existingId: g.id,
      name: g.name, short: g.short || g.name, cover: g.cover || '', coverRaw: builtinPreset ? '/covers-raw/' + g.id + '.webp' : '',
      palette: g.palette || null, genres: Array.isArray(g.genres) ? g.genres : [], year: String(g.year || ''), tagline: g.tagline || '',
      source: g.source || 'preset', inLibrary: !isHidden && !!(sum && sum.inLibrary), hidden: isHidden,
      installed: !isHidden && !!(sum && sum.installed), calibrated: !isHidden && !!(sum && sum.calibrated),
      modCount: (sum && sum.modCount) || 0, catalogCount: (sum && sum.catalogCount) || 0,
      steamAppId: String(g.steamAppId || g.appid || ''), sources: g.sources || {}, addPayload: null,
      path: (sum && sum.gameDir) || '',
    });
  }
  return items;
}
function scanLocalGames() { return require('./v2-scan').scanLocalGames({ allGameDefs: userLibraryDefs(), detectGamePath, isDirSafe }); }
let onboardingPromise = null;
/* 首次启动自动扫描本机：只把真实检测到的游戏加入库，不再默认铺满 12 款未安装预设 */
async function ensureOnboarding() {
  const st = readLibraryStateRaw();
  if (st && st.initialized) return st.autoScan || null;
  if (onboardingPromise) return onboardingPromise;
  onboardingPromise = (async () => {
    // 若从旧版 data 直接升级：先触发旧数据迁移，确保本机原有合法入库项不被丢掉；全新空白数据则不会写任何东西。
    try { getLibraryState(); } catch {}
    let scan = { items: [] };
    try { scan = await scanLocalGames(); } catch (e) { scan = { items: [], error: e.message || String(e) }; }
    const items = Array.isArray(scan.items) ? scan.items : [];
    let added = 0; const failed = [];
    for (const it of items) {
      try {
        const payload = { id: it.id, name: it.name, short: it.short, tagline: it.tagline, genres: it.genres, year: it.year, cover: it.cover || '', palette: it.palette || undefined, gameDir: it.gameDir, exeRel: it.exeRel ? [it.exeRel] : [], steamAppId: it.steamAppId || null, sources: it.sources || {}, sizeBytes: it.sizeBytes || 0, scannedFrom: it.source };
        await addCustomGame(payload, { skipSync: true });
        added++;
      } catch (e) { failed.push((it.short || it.name || it.gameDir) + '：' + e.message); }
    }
    const stateToSave = {
      initialized: true,
      ids: [...new Set([...(readLibraryStateRaw() || { ids: [] }).ids || [], ...items.map(x => x.id).filter(Boolean)])],
      onboardedAt: nowIso(),
      autoScan: { scannedAt: nowIso(), found: items.length, added, failed: failed.length, error: scan.error || '', items: items.map(it => ({ id: it.id, name: it.short || it.name, dir: it.gameDir })) },
    };
    writeLibraryState(stateToSave);
    try { catalogSummaryCache.at = 0; } catch {}
    return stateToSave.autoScan;
  })();
  try { return await onboardingPromise; } finally { onboardingPromise = null; }
}
function validateLaunchExe(gameId, exeRaw, gameDir, loaderDir) {
  const exe = String(exeRaw || '').trim();
  if (!exe) return '';
  if (!path.isAbsolute(exe)) throw new Error('启动程序必须是绝对路径');
  const allowed = gameId === 'gta6' ? /\.(exe|cmd|bat)$/i : /\.exe$/i;
  if (!allowed.test(exe)) throw new Error(gameId === 'gta6' ? '启动程序必须是 .exe / .cmd / .bat 文件' : '启动程序必须是 .exe 文件');
  if (!isFileSafe(exe)) throw new Error('启动程序不存在：' + exe);
  let ok = false;
  if (gameDir && isDirSafe(gameDir) && U.isSubPath(gameDir, exe)) ok = true;
  if (gameId === 'gta6' && loaderDir && isDirSafe(loaderDir) && U.isSubPath(loaderDir, exe)) ok = true;
  if (!ok) throw new Error('启动程序必须位于已设置的游戏目录或加载器目录内');
  return exe;
}
function resolveGtaSaveDirInput(dir) {
  if (!dir || !isDirSafe(dir)) return '';
  // 允许粘贴上一级目录（如 ...\data\<账号ID>），优先自动补到 saves 子目录
  const sub = path.join(dir, 'saves');
  if (isDirSafe(sub) && looksLikeSaveDir(sub)) return sub;
  if (looksLikeSaveDir(dir)) return dir;
  return '';
}
function saveGameConfig(gameId, body) {
  const game = allGameDefs().find(g => g.id === gameId);
  if (!game) throw new Error('游戏不存在');
  const ov = readJson(path.join(V2_DIR, 'overrides.json'), {});
  const cur = { ...(ov[gameId] || {}) };
  const det = detectGamePath(game);
  const prevAdapter = adapterFor(game, det, getProfile(gameId));
  const prevLoaderDir = prevAdapter.loaderDir || '';
  const prevGameDir = prevAdapter.gameDir || '';
  const prevAutoLaunch = prevAdapter.launchPath || '';
  const prevLaunchManual = !!prevAdapter.launchManual;
  for (const k of ['gameDir', 'loaderDir', 'launchExe', 'saveDir']) if (pObj(body, k)) cur[k] = String(body[k] || '').trim();
  if (cur.gameDir) { if (!path.isAbsolute(cur.gameDir) || !isDirSafe(cur.gameDir)) throw new Error('游戏目录不存在或不是绝对路径'); }
  if (cur.loaderDir) { if (!path.isAbsolute(cur.loaderDir) || !isDirSafe(cur.loaderDir)) throw new Error('加载器目录不存在或不是绝对路径'); }
  if (cur.saveDir) {
    if (!path.isAbsolute(cur.saveDir) || !isDirSafe(cur.saveDir)) throw new Error('存档目录不存在或不是绝对路径');
    if (gameId === 'gta6') {
      const resolved = resolveGtaSaveDirInput(cur.saveDir);
      if (!resolved) throw new Error('这个文件夹里没有找到 GTA VI 存档文件（应包含 000900... 等存档目录/文件，或直接粘贴 ...\\saves 文件夹）');
      cur.saveDir = resolved;
    }
  }
  // 切换游戏目录或加载器目录时，前端可能把旧的“自动识别路径”原样带回；不要把它保存成手动覆盖
  const normPath = p => { try { return p ? path.resolve(p).toLowerCase() : ''; } catch { return String(p || '').toLowerCase(); } };
  const dirChanged = (pObj(body, 'gameDir') && normPath(cur.gameDir) !== normPath(prevGameDir)) || (pObj(body, 'loaderDir') && normPath(cur.loaderDir || '') !== normPath(prevLoaderDir));
  const carriedAutoExe = !!(pObj(body, 'launchExe') && cur.launchExe && !prevLaunchManual && prevAutoLaunch && normPath(cur.launchExe) === normPath(prevAutoLaunch));
  if (dirChanged && carriedAutoExe) delete cur.launchExe;
  if (dirChanged && cur.launchExe) {
    const le = normPath(cur.launchExe);
    const inDir = d => { if (!d) return false; const base = normPath(d); return le === base || le.startsWith(base + path.sep); };
    if (!inDir(cur.gameDir) && !inDir(cur.loaderDir)) {
      if (pObj(body, 'launchExe') && !carriedAutoExe) { /* 用户明确填写的新 exe 交给下面校验并报错 */ }
      else delete cur.launchExe;
    }
  }
  const effGameDir = cur.gameDir || det.gameDir || '';
  const effLoaderDir = cur.loaderDir || det.loaderDir || '';
  if (!pObj(body, 'launchExe') && cur.launchExe && !isFileSafe(cur.launchExe)) delete cur.launchExe;
  if (cur.launchExe) cur.launchExe = validateLaunchExe(gameId, cur.launchExe, effGameDir, effLoaderDir);
  if (pObj(body, 'saveDir') && !cur.saveDir) delete cur.saveDir;
  ov[gameId] = cur; writeJson(path.join(V2_DIR, 'overrides.json'), ov);
  // 已精校档案同步更新路径，避免保存后仍显示旧目录
  const profile = getProfile(gameId);
  if (profile) {
    if (profile.adapter) {
      if (cur.gameDir) profile.adapter.gameDir = cur.gameDir;
      if (pObj(body, 'loaderDir')) profile.adapter.loaderDir = cur.loaderDir || '';
      if (pObj(body, 'saveDir')) profile.adapter.saveDirs = cur.saveDir ? [cur.saveDir] : [];
      if (pObj(body, 'gameDir') || pObj(body, 'loaderDir')) { delete profile.adapter.modDirs; delete profile.adapter.launchPath; }
      if (cur.launchExe) profile.adapter.launchPath = cur.launchExe;
    }
    profile.updatedAt = nowIso();
    if (gameId !== 'gta6' && (pObj(body, 'gameDir') || pObj(body, 'loaderDir'))) profile.status = 'needs_input', profile.confidence = Math.min(profile.confidence || 0, 60);
    writeJson(PROFILES_FILE, { ...loadProfiles(), [gameId]: profile });
  }
  return { ok: true, override: cur };
}

/* ------------------------------------------------------------------ */
/* 内置多线程下载内核（Motrix 风格 · Range 分片 · 断点续传 · 本地缓存）    */
/* ------------------------------------------------------------------ */
const dlTasks = new Map();
const UA = 'VI-MOD/2.0 Downloader';
function publicTask(t) {
  return { id: t.id, url: t.url, name: t.name, gameId: t.gameId, gameName: t.gameName || '', catalogId: t.catalogId || '', source: t.source || '', status: t.status, total: t.total, received: t.received, speed: t.speed || 0, connections: t.connections || 0, acceptRanges: !!t.acceptRanges, filePath: t.filePath || '', error: t.error || '', cacheHit: !!t.cacheHit, createdAt: t.createdAt, completedAt: t.completedAt || '', finalUrl: t.finalUrl || t.url, sha256: t.sha256 || '', expectedSha256: t.expectedSha256 || '', verified: t.verified === true ? true : (t.verified === false ? false : null), verifyNote: t.verifyNote || '', mirrors: Array.isArray(t.mirrors) ? t.mirrors.slice() : [], retryCount: Number(t.retryCount) || 0, note: t.note || '' };
}
function listDownloads() { return [...dlTasks.values()].map(publicTask).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
function persistDlTasks() { try { writeJson(DL_INDEX_FILE, { tasks: listDownloads(), savedAt: nowIso(), note: '重启后未完成任务会以已暂停状态恢复，可点击继续断点续传；分片保存在 data/v2/parts。' }); } catch {} }
(function restoreDlTasksFromDisk() {
  const saved = readJson(DL_INDEX_FILE, { tasks: [] });
  for (const t of (saved.tasks || [])) {
    if (!t || !t.id || !t.url) continue;
    let status = ['downloading', 'connecting', 'queued'].includes(t.status) ? 'paused' : t.status;
    let error = t.error || '';
    if (status === 'completed' && !isFileSafe(t.filePath)) { status = 'error'; error = '原下载文件已被移动或删除'; }
    dlTasks.set(t.id, { ...t, status, error, speed: 0, connections: 0, requests: new Set(), parts: [], _abort: false });
  }
})();
setInterval(() => { if (dlTasks.size) persistDlTasks(); }, 4000).unref();
async function probeDownload(url, redirects) {
  redirects = redirects || 0;
  let u;
  try { u = await U.assertPublicHttpUrl(url); } catch (e) { throw e; }
  return new Promise((resolve, reject) => {
    const lib = u.protocol === 'http:' ? http : https;
    const req = lib.request({ protocol: u.protocol, hostname: u.hostname.replace(/^\[|\]$/g, ''), port: u.port || undefined, path: u.pathname + u.search, method: 'GET', headers: { 'User-Agent': UA, 'Range': 'bytes=0-0', 'Accept-Encoding': 'identity' }, timeout: 15000 }, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 5) { res.resume(); probeDownload(new URL(res.headers.location, u.href).href, redirects + 1).then(resolve, reject); return; }
      if (res.statusCode >= 400) { res.resume(); return reject(new Error('下载地址返回 HTTP ' + res.statusCode)); }
      let total = null, acceptRanges = false;
      const cr = res.headers['content-range'];
      if (cr) { const m = /\/(\d+)\s*$/.exec(cr); if (m) total = Number(m[1]); acceptRanges = /^bytes\s+\d+-\d+\/\d+/i.test(cr); }
      if (!acceptRanges && res.statusCode === 200 && res.headers['content-length']) total = Number(res.headers['content-length']);
      if (res.statusCode === 206 && total == null && res.headers['content-length'] === '1') total = null;
      let filename = '';
      const cd = res.headers['content-disposition'] || '';
      const m2 = /filename\*?=(?:UTF-8''|")?([^";]+)/i.exec(cd);
      if (m2) { try { filename = decodeURIComponent(m2[1].replace(/"/g, '')); } catch { filename = m2[1]; } }
      const finalUrl = u.href;
      res.resume();
      resolve({ finalUrl, total: Number.isFinite(total) && total > 0 ? total : null, acceptRanges, filename, status: res.statusCode });
    });
    req.on('timeout', () => req.destroy(new Error('探测下载地址超时')));
    req.on('error', reject);
    req.end();
  });
}
function cacheMetaPath(key) { return path.join(CACHE_DIR, key + '.json'); }
function cacheDataPath(key) { return path.join(CACHE_DIR, key + '.bin'); }
function findCached(url) {
  const key = sha1(url); const data = cacheDataPath(key); const meta = readJson(cacheMetaPath(key), null);
  if (isFileSafe(data) && meta) { try { return { key, data, meta, size: fs.statSync(data).size }; } catch {} }
  return null;
}
function startSpeedTimer(task) {
  if (task._timer) clearInterval(task._timer);
  task._lastT = Date.now(); task._lastR = task.received;
  task._timer = setInterval(() => {
    const now = Date.now(); const dt = (now - task._lastT) / 1000;
    if (dt > 0.05) { const delta = task.received - task._lastR; task.speed = delta > 0 ? delta / dt : 0; task._lastT = now; task._lastR = task.received; }
  }, 500);
  if (task._timer.unref) task._timer.unref();
}
function stopSpeedTimer(task) { if (task._timer) { clearInterval(task._timer); task._timer = null; } task.speed = 0; }
function abortTaskRequests(task) {
  for (const req of task.requests) { try { req.destroy(new Error('ABORTED')); } catch {} }
  task.requests.clear();
}
async function startDownload(body) {
  const url = String(body.url || '').trim();
  if (!/^https?:\/\//i.test(url)) throw new Error('请输入 http/https 下载链接');
  try { await U.assertPublicHttpUrl(url); } catch (e) { throw new Error(e.message || '下载地址不可用'); }
  const game = body.gameId ? allGameDefs().find(g => g.id === body.gameId) : null;
  const cached = findCached(url);
  let name = safeName(body.name || (cached && cached.meta && cached.meta.name) || '');
  const id = 'dl_' + Date.now().toString(36) + '_' + crypto.randomBytes(2).toString('hex');
  const rawMirrors = (Array.isArray(body.mirrors) ? body.mirrors : []).map(x => String(x || '').trim()).filter(x => /^https?:\/\//i.test(x));
  const mirrors = [];
  for (const mx of rawMirrors) { try { await U.assertPublicHttpUrl(mx); mirrors.push(mx); } catch {} }
  const expectedSha256 = String(body.sha256 || '').trim().toLowerCase();
  if (cached) {
    const out = uniquePath(DOWNLOADS_DIR, name || cached.meta.name || ('mod-' + id + '.zip'));
    fs.copyFileSync(cached.data, out);
    const task = { id, url, name: path.basename(out), gameId: game ? game.id : '', gameName: game ? game.short : '', catalogId: String(body.catalogId || ''), source: String(body.source || ''), status: 'completed', total: cached.size, received: cached.size, speed: 0, connections: 0, acceptRanges: true, filePath: out, error: '', cacheHit: true, createdAt: nowIso(), completedAt: nowIso(), requests: new Set(), parts: [], mirrors, expectedSha256, sha256: (cached.meta && cached.meta.sha256) || '', verified: expectedSha256 ? ((cached.meta && cached.meta.sha256) === expectedSha256) : null, verifyNote: '' };
    if (expectedSha256 && task.verified !== true) { task.verified = false; task.verifyNote = '缓存文件与期望 SHA256 不一致，建议重新下载'; task.error = task.verifyNote; }
    else task.verifyNote = task.sha256 ? '命中本地缓存 · SHA256 ' + task.sha256.slice(0, 12) + '…' : '命中本地缓存（旧缓存未记录 SHA256）';
    dlTasks.set(id, task); persistDlTasks(); return publicTask(task);
  }
  const task = { id, url, name: name || 'connecting...', gameId: game ? game.id : '', gameName: game ? game.short : '', catalogId: String(body.catalogId || ''), source: String(body.source || ''), status: 'queued', total: null, received: 0, speed: 0, connections: 0, acceptRanges: false, filePath: '', error: '', cacheHit: false, createdAt: nowIso(), completedAt: '', requests: new Set(), parts: [], _abort: false, mirrors, expectedSha256, sha256: '', verified: null, verifyNote: '', retryCount: 0, note: '' };
  dlTasks.set(id, task); persistDlTasks();
  runTaskSmart(task).catch(e => { task.status = 'error'; task.error = e.message || String(e); stopSpeedTimer(task); persistDlTasks(); });
  return publicTask(task);
}
/* 2.3.1：镜像回退 + 网络失败自动断点续传 + SHA256 校验 */
async function runTaskSmart(task) {
  task.status = 'queued';
  while (true) {
    try {
      await runTask(task);
      if (task.status === 'completed' && task.expectedSha256 && task.verified === false) { task.status = 'error'; task.error = 'SHA256 校验不匹配：期望 ' + task.expectedSha256.slice(0, 16) + '…，实际 ' + String(task.sha256 || '').slice(0, 16) + '…'; persistDlTasks(); return; }
      return;
    } catch (e) {
      if (task._cancelled || task.status === 'paused') return;
      const msg = e && e.message ? e.message : String(e);
      if (Array.isArray(task.mirrors) && task.mirrors.length) {
        const next = task.mirrors.shift(); task.url = next; task.retryCount = (task.retryCount || 0) + 1; task.note = '主地址失败，已切换备用镜像（第 ' + task.retryCount + ' 次）'; task.error = '';
        try { fs.rmSync(path.join(PARTS_DIR, task.id), { recursive: true, force: true }); } catch {}
        task.status = 'connecting'; persistDlTasks(); await new Promise(r => setTimeout(r, 250)); continue;
      }
      if ((task.retryCount || 0) < 1) {
        task.retryCount = (task.retryCount || 0) + 1; task.note = '连接中断，2 秒后自动从分片断点续传'; task.error = '';
        task.status = 'connecting'; persistDlTasks(); await new Promise(r => setTimeout(r, 2000));
        if (task._cancelled || task.status === 'paused') return;
        continue;
      }
      task.status = 'error'; task.error = msg; task.note = '自动重试后仍失败，可点击「继续」从断点续传'; stopSpeedTimer(task); persistDlTasks(); return;
    }
  }
}
async function runTask(task) {
  if (task.status === 'downloading') return;
  task._abort = false; task._cancelled = false; task.error = '';
  task.status = 'connecting'; task.speed = 0; task.requests = new Set();
  let probe;
  try { probe = await probeDownload(task.url); } catch (e) { throw e; }
  if (task._cancelled) return;
  if (!task.name || task.name === 'connecting...') { task.name = safeName(probe.filename || decodeURIComponent(path.basename(new URL(probe.finalUrl).pathname)) || ('mod-' + task.id + '.zip')); }
  task.finalUrl = probe.finalUrl; task.total = probe.total; task.acceptRanges = probe.acceptRanges;
  const settings = getSettings();
  const want = clampNum(settings.connections, 1, 16, 8);
  let n = 1;
  if (probe.acceptRanges && probe.total) n = Math.max(1, Math.min(want, Math.ceil(probe.total / (256 * 1024))));
  task.connections = n;
  const partDir = path.join(PARTS_DIR, task.id); fs.mkdirSync(partDir, { recursive: true });
  const parts = [];
  if (n === 1) {
    parts.push({ i: 0, start: 0, end: probe.total ? probe.total - 1 : null, size: probe.total || 0, file: path.join(partDir, 'p0'), received: 0, done: false });
  } else {
    const each = Math.floor(probe.total / n); let start = 0;
    for (let i = 0; i < n; i++) { const size = i === n - 1 ? probe.total - start : each; parts.push({ i, start, end: start + size - 1, size, file: path.join(partDir, 'p' + i), received: 0, done: false }); start += size; }
  }
  // 断点续传：已有分片从已有大小继续
  task.received = 0;
  for (const p of parts) {
    let existing = 0; try { existing = fs.statSync(p.file).size; } catch {}
    if (existing > p.size && p.size > 0) { try { fs.truncateSync(p.file, 0); existing = 0; } catch {} }
    p.received = Math.min(existing, p.size || existing);
    if (p.size > 0 && p.received >= p.size) p.done = true;
    task.received += p.received;
  }
  task.parts = parts; task.status = 'downloading'; startSpeedTimer(task);
  await Promise.all(parts.map(p => task._cancelled || task.status === 'paused' ? Promise.resolve() : downloadPart(task, p).catch(e => { if (task.status === 'downloading') throw e; })));
  if (task.status === 'paused') { stopSpeedTimer(task); return; }
  if (task.status !== 'downloading') { stopSpeedTimer(task); return; }
  // 校验完整性
  const missing = parts.find(p => !p.done && p.end != null && p.size > 0 && (p.received < p.size));
  if (missing) throw new Error('分片未完成，可点击继续下载断点续传');
  stopSpeedTimer(task);
  await mergeParts(task);
  task.status = 'completed'; task.received = task.total || task.received; task.completedAt = nowIso();
  // 2.3.1：落盘后计算 SHA256 并校验期望值
  try { task.sha256 = await fileSha256(task.filePath); if (task.expectedSha256) { task.verified = task.sha256.toLowerCase() === task.expectedSha256.toLowerCase(); task.verifyNote = task.verified ? 'SHA256 校验通过' : 'SHA256 与期望值不一致'; } else { task.verified = null; task.verifyNote = '已计算 SHA256（下载时未提供期望值，可自行比对）'; } } catch (e) { task.verifyNote = 'SHA256 计算失败：' + (e.message || e); }
  try { await fs.promises.copyFile(task.filePath, cacheDataPath(sha1(task.url))); writeJson(cacheMetaPath(sha1(task.url)), { url: task.url, name: task.name, size: task.total || 0, sha256: task.sha256 || '', savedAt: nowIso() }); } catch {}
  try { fs.rmSync(path.join(PARTS_DIR, task.id), { recursive: true, force: true }); } catch {}
  persistDlTasks();
}
function fileSha256(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256'); const rs = fs.createReadStream(file);
    rs.on('error', reject); rs.on('data', d => h.update(d)); rs.on('end', () => resolve(h.digest('hex')));
  });
}
function downloadPart(task, part) {
  if (part.done) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = err => { if (settled) return; settled = true; err ? reject(err) : resolve(); };
    let ws = null;
    let curUrl = task.finalUrl || task.url;
    async function attempt(redirects) {
      if (task.status !== 'downloading' || task._cancelled) return done();
      let existing = 0; try { existing = fs.statSync(part.file).size; } catch {}
      if (part.size > 0 && existing >= part.size) { part.done = true; return done(); }
      if (!task.acceptRanges && existing > 0) { try { fs.truncateSync(part.file, 0); } catch {} task.received -= existing; part.received = 0; existing = 0; }
      let u; try { u = await U.assertPublicHttpUrl(curUrl); } catch (e) { return done(e); }
      const lib = u.protocol === 'http:' ? http : https;
      const headers = { 'User-Agent': UA, 'Accept-Encoding': 'identity' };
      if (task.acceptRanges && part.end != null) headers.Range = `bytes=${part.start + existing}-${part.end}`;
      const req = lib.request({ protocol: u.protocol, hostname: u.hostname.replace(/^\[|\]$/g, ''), port: u.port || undefined, path: u.pathname + u.search, method: 'GET', headers, timeout: 30000 }, res => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && (redirects || 0) < 5) {
          res.resume();
          try { curUrl = new URL(res.headers.location, curUrl).href; task.finalUrl = curUrl; } catch (e) { return done(e); }
          return attempt((redirects || 0) + 1).catch(done);
        }
        if (res.statusCode !== 200 && res.statusCode !== 206) { res.resume(); return done(new Error('HTTP ' + res.statusCode)); }
        ws = fs.createWriteStream(part.file, { flags: 'a' });
        res.on('data', chunk => { task.received += chunk.length; part.received += chunk.length; if (ws && !ws.write(chunk)) { res.pause(); ws.once('drain', () => res.resume()); } });
        res.on('end', () => {
          ws.end(() => {
            if (task.status !== 'downloading') return done();
            let sz = 0; try { sz = fs.statSync(part.file).size; } catch {}
            if (part.size > 0 && sz < part.size) return done(new Error('连接提前断开，可继续下载断点续传'));
            part.done = true; done();
          });
        });
        res.on('error', e => { try { ws.destroy(); } catch {} if (task.status === 'downloading') done(e); else done(); });
        ws.on('error', e => { if (task.status === 'downloading') done(e); else done(); });
      });
      req.on('timeout', () => req.destroy(new Error('分片下载超时')));
      req.on('error', e => { if (task.status === 'downloading' && !settled) done(e); else done(); });
      task.requests.add(req); req.on('close', () => task.requests.delete(req));
      req.end();
    }
    attempt(0).catch(done);
  });
}
async function mergeParts(task) {
  const tmp = path.join(PARTS_DIR, task.id, 'merged.tmp');
  const out = fs.createWriteStream(tmp, { flags: 'w' });
  const finished = new Promise((resolve, reject) => { out.on('finish', resolve); out.on('error', reject); });
  for (const p of task.parts.slice().sort((a, b) => a.i - b.i)) {
    await new Promise((resolve, reject) => { const rs = fs.createReadStream(p.file); rs.on('error', reject); rs.on('end', resolve); rs.pipe(out, { end: false }); });
  }
  out.end(); await finished;
  const dest = uniquePath(DOWNLOADS_DIR, task.name);
  try { fs.renameSync(tmp, dest); } catch { fs.copyFileSync(tmp, dest); try { fs.unlinkSync(tmp); } catch {} }
  task.filePath = dest;
}
function pauseDownload(id) {
  const t = dlTasks.get(id); if (!t) throw new Error('任务不存在');
  if (t.status === 'completed' || t.status === 'error') return publicTask(t);
  t.status = 'paused'; abortTaskRequests(t); stopSpeedTimer(t); persistDlTasks(); return publicTask(t);
}
function resumeDownload(id) {
  const t = dlTasks.get(id); if (!t) throw new Error('任务不存在');
  if (t.status === 'paused' || t.status === 'error') runTaskSmart(t).then(() => persistDlTasks()).catch(e => { t.status = 'error'; t.error = e.message || String(e); stopSpeedTimer(t); persistDlTasks(); });
  return publicTask(t);
}
function cancelDownload(id) {
  const t = dlTasks.get(id); if (!t) throw new Error('任务不存在');
  t.status = 'cancelled'; t._cancelled = true; abortTaskRequests(t); stopSpeedTimer(t);
  try { fs.rmSync(path.join(PARTS_DIR, t.id), { recursive: true, force: true }); } catch {}
  persistDlTasks(); return publicTask(t);
}
function removeDownload(id) {
  const t = dlTasks.get(id); if (!t) return { ok: true };
  if (t.status === 'downloading' || t.status === 'connecting' || t.status === 'queued') { t._cancelled = true; t.status = 'cancelled'; abortTaskRequests(t); stopSpeedTimer(t); }
  try { fs.rmSync(path.join(PARTS_DIR, t.id), { recursive: true, force: true }); } catch {}
  dlTasks.delete(id); persistDlTasks(); return { ok: true };
}
function openDownload(id) {
  const t = dlTasks.get(id); if (!t) throw new Error('任务不存在');
  if (t.filePath && isFileSafe(t.filePath)) { const c = spawn('explorer.exe', ['/select,', t.filePath], { detached: true, stdio: 'ignore' }); c.unref(); return { ok: true, filePath: t.filePath }; }
  if (t.status === 'downloading' || t.status === 'paused' || t.status === 'connecting') { const c = spawn('explorer.exe', [DOWNLOADS_DIR], { detached: true, stdio: 'ignore' }); c.unref(); return { ok: true, filePath: DOWNLOADS_DIR }; }
  throw new Error('文件尚未下载完成');
}
function clearCache() {
  let n = 0, img = 0;
  try { for (const f of fs.readdirSync(CACHE_DIR)) { const p = path.join(CACHE_DIR, f); try { if (fs.statSync(p).isFile()) { fs.unlinkSync(p); n++; } } catch {} } } catch {}
  try { for (const f of fs.readdirSync(path.join(CACHE_DIR, 'img'))) { try { fs.unlinkSync(path.join(CACHE_DIR, 'img', f)); img++; } catch {} } } catch {}
  return { ok: true, removed: n + img, downloadCacheRemoved: n, imgCacheRemoved: img, imgCache: PLUS.imgCacheStats() };
}

/* ------------------------------------------------------------------ */
/* HTTP 路由                                                            */
/* ------------------------------------------------------------------ */
function sendJson(res, status, obj) {
  const body = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  res.end(body);
}
const THEME_IMAGE_RE = /^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i;
function themeImageMagic(file) {
  try {
    const fd = fs.openSync(file, 'r'); const b = Buffer.alloc(16);
    try { fs.readSync(fd, b, 0, 16, 0); } finally { fs.closeSync(fd); }
    if (b[0] === 0xff && b[1] === 0xd8) return { type: 'image/jpeg', ext: 'jpg' };
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { type: 'image/png', ext: 'png' };
    if (b.slice(0, 4).toString() === 'GIF8') return { type: 'image/gif', ext: 'gif' };
    if (b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') return { type: 'image/webp', ext: 'webp' };
    if (b[0] === 0x42 && b[1] === 0x4d) return { type: 'image/bmp', ext: 'bmp' };
  } catch {}
  return null;
}
function themeImageFind(kind) {
  const base = kind === 'wallpaper' ? 'theme-bg-wallpaper' : 'theme-bg-custom';
  for (const ext of ['jpg', 'png', 'webp', 'gif', 'bmp']) {
    const f = path.join(V2_DIR, base + '.' + ext);
    try { if (fs.existsSync(f) && fs.statSync(f).size > 32) return f; } catch {}
  }
  return '';
}
function themeImageRemove(kind, keepExt) {
  const base = kind === 'wallpaper' ? 'theme-bg-wallpaper' : 'theme-bg-custom';
  for (const ext of ['jpg', 'png', 'webp', 'gif', 'bmp']) {
    if (ext === keepExt) continue;
    try { fs.unlinkSync(path.join(V2_DIR, base + '.' + ext)); } catch {}
  }
}
function saveThemeImageDataUrl(dataUrl) {
  const m = THEME_IMAGE_RE.exec(String(dataUrl || ''));
  if (!m) throw new Error('只支持 JPG / PNG / WebP / GIF 图片');
  const buf = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
  if (!buf.length) throw new Error('图片内容为空');
  if (buf.length > 1.5 * 1024 * 1024) throw new Error('图片压缩后仍超过 1.5 MB，请换一张更小的图片');
  const ext = /png/i.test(m[1]) ? 'png' : /webp/i.test(m[1]) ? 'webp' : /gif/i.test(m[1]) ? 'gif' : 'jpg';
  themeImageRemove('custom', ext);
  const file = path.join(V2_DIR, 'theme-bg-custom.' + ext);
  fs.writeFileSync(file, buf);
  return { file, url: '/api/v2/theme/image?kind=custom&v=' + Date.now() };
}
function wallpaperFileInfo(file, source) {
  try {
    if (!file) return null;
    const p = String(file).replace(/^"|"$/g, '').trim();
    if (!p) return null;
    const st = fs.statSync(p);
    if (!st.isFile() || st.size < 256 || st.size > 80 * 1024 * 1024) return null;
    const info = themeImageMagic(p);
    if (!info) return null;
    return { p, source, mtime: st.mtimeMs, size: st.size, ext: info.ext, type: info.type };
  } catch { return null; }
}
function desktopWallpaperCandidates() {
  const list = [];
  const add = (p, source) => { const v = wallpaperFileInfo(p, source); if (v && !list.some(x => x.p.toLowerCase() === v.p.toLowerCase())) list.push(v); };
  try {
    const ps = `[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false);
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; using System.Text; public static class XiWall { [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern bool SystemParametersInfo(int uAction, int uParam, StringBuilder lpvParam, int fuWinIni); public static string Get() { var sb = new StringBuilder(520); try { SystemParametersInfo(0x0073, 520, sb, 0); } catch {} return sb.ToString(); } }';
$api = [XiWall]::Get();
$reg = (Get-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name WallPaper -ErrorAction SilentlyContinue).WallPaper;
$reg2 = (Get-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name TranscodedImageCache -ErrorAction SilentlyContinue).TranscodedImageCache;
Write-Output ('API=' + $api); Write-Output ('REG=' + $reg);`;
    const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8', windowsHide: true, timeout: 12000 });
    for (const line of String(out || '').split(/\r?\n/)) {
      const s = line.trim();
      if (/^API=/.test(s)) { const p = s.slice(4).trim(); if (p) add(p, /wallpaper\s*engine/i.test(p) ? 'Wallpaper Engine 当前壁纸（静态画面）' : 'Windows 当前桌面壁纸'); }
      if (/^REG=/.test(s)) { const p = s.slice(4).trim(); if (p) add(p, /wallpaper\s*engine/i.test(p) ? 'Wallpaper Engine 当前壁纸（静态画面）' : 'Windows 桌面壁纸'); }
    }
  } catch {}
  const themesDir = path.join(os.homedir(), 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Themes');
  try {
    if (fs.existsSync(themesDir)) {
      let names = [];
      try { names = fs.readdirSync(themesDir); } catch {}
      const overrides = names.filter(n => /^WallpaperEngineOverride.*\.(jpe?g|png|webp|bmp)$/i.test(n)).map(n => path.join(themesDir, n)).sort((a, b) => { try { return fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs; } catch { return 0; } });
      if (overrides.length) add(overrides[0], 'Wallpaper Engine 当前壁纸（静态画面）');
      const transcoded = path.join(themesDir, 'TranscodedWallpaper');
      if (fs.existsSync(transcoded)) add(transcoded, 'Windows 桌面壁纸（缓存转码）');
      const cachedDir = path.join(themesDir, 'CachedFiles');
      try {
        if (fs.existsSync(cachedDir)) {
          const cached = fs.readdirSync(cachedDir).filter(n => /\.(jpe?g|png|webp|bmp)$/i.test(n)).map(n => path.join(cachedDir, n)).sort((a, b) => { try { return fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs; } catch { return 0; } });
          if (cached.length) add(cached[0], 'Windows 壁纸缓存');
        }
      } catch {}
    }
  } catch {}
  /* 保持优先级：系统 API / 注册表指向的“当前壁纸”最准确；Wallpaper Engine 覆盖图和系统缓存只作兜底，不能按修改时间反客为主 */
  return list;
}
function desktopWallpaperInfo() {
  if (process.platform !== 'win32') return { ok: true, available: false, error: '当前系统不是 Windows，无法读取桌面壁纸' };
  const list = desktopWallpaperCandidates();
  if (!list.length) return { ok: true, available: false, error: '没找到当前桌面壁纸文件，请先在 Windows 设置里设置一张壁纸' };
  const best = list[0];
  return { ok: true, available: true, path: best.p, source: best.source, size: best.size, mtime: best.mtime, fingerprint: [best.p.toLowerCase(), best.size, Math.round(best.mtime)].join('|') };
}
function currentDesktopWallpaper() {
  if (process.platform !== 'win32') throw new Error('当前系统不是 Windows，无法同步桌面壁纸');
  const info = desktopWallpaperInfo();
  if (!info.available) throw new Error(info.error || '没找到当前桌面壁纸文件');
  const src = wallpaperFileInfo(info.path, info.source);
  if (!src) throw new Error('当前桌面壁纸不是可读取的静态图片（可能是动态壁纸或纯色壁纸）');
  themeImageRemove('wallpaper', src.ext);
  fs.copyFileSync(src.p, path.join(V2_DIR, 'theme-bg-wallpaper.' + src.ext));
  return { source: src.source, url: '/api/v2/theme/image?kind=wallpaper&v=' + Date.now(), fingerprint: info.fingerprint, syncedAt: new Date().toISOString() };
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    const ctype = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    if (['POST', 'PUT', 'PATCH', 'DELETE'].indexOf(req.method) >= 0 && ctype !== 'application/json') return reject(new Error('请求头 Content-Type 必须为 application/json'));
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 2 * 1024 * 1024) { reject(new Error('请求内容过大')); req.destroy(); return; } chunks.push(c); });
    req.on('end', () => { if (!chunks.length) return resolve({}); try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new Error('请求格式不是合法 JSON')); } });
    req.on('error', reject);
  });
}
async function testApiKey(kind, value) {
  kind = String(kind || '').toLowerCase(); const s = getSettings();
  const field = { github: 'githubToken', nexus: 'nexusApiKey', steam: 'steamWebApiKey', curse: 'curseApiKey', modio: 'modioApiKey', virustotal: 'virusTotalApiKey' }[kind];
  const key = String(value || (field ? s[field] : '') || '').trim();
  if (!field && !['modrinth', 'thunderstore'].includes(kind)) return { ok: true, kind, valid: false, status: 0, detail: '不支持的测试类型：' + kind };
  if (!key && kind !== 'github' && kind !== 'modrinth' && kind !== 'thunderstore') return { ok: true, kind, valid: false, status: 0, detail: '尚未填写 Key，无法测试' };
  const timeout = 15000;
  const req = async (url, headers) => { const r = await fetch(url, { headers: Object.assign({ 'User-Agent': 'XI-MOD/2.3.4 (key test)' }, headers || {}), signal: AbortSignal.timeout(timeout) }); const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch {} return { r, j, text }; };
  try {
    if (kind === 'github') {
      const headers = key ? { Authorization: 'Bearer ' + key } : {};
      const { r, j } = await req('https://api.github.com/rate_limit', headers);
      if (r.status === 401) return { ok: true, kind, valid: false, status: 401, detail: 'Token 无效或已过期（HTTP 401）' };
      if (!r.ok) return { ok: true, kind, valid: false, status: r.status, detail: 'GitHub 返回 HTTP ' + r.status };
      const search = j && j.resources && j.resources.search ? j.resources.search : null; const core = j && j.resources && j.resources.core ? j.resources.core : null;
      if (!key) return { ok: true, kind, valid: true, anonymous: true, status: 200, detail: '未填 Token：匿名接口可用（搜索限额 ' + (search ? search.remaining + '/' + search.limit : '60') + ' 次/小时，每游戏最多取 300 条）' };
      const login = j && j.rate ? '' : '';
      return { ok: true, kind, valid: true, status: 200, detail: 'Token 有效 · 搜索额度剩余 ' + (search ? search.remaining + '/' + search.limit : '?') + ' 次/小时 · 核心额度 ' + (core ? core.remaining + '/' + core.limit : '?') + ' 次/小时' };
    }
    if (kind === 'nexus') {
      const { r, j } = await req('https://api.nexusmods.com/v1/users/validate.json', { apikey: key, Accept: 'application/json' });
      if (r.status === 401) return { ok: true, kind, valid: false, status: 401, detail: 'Nexus API Key 无效（HTTP 401）' };
      if (!r.ok) return { ok: true, kind, valid: false, status: r.status, detail: 'Nexus 返回 HTTP ' + r.status };
      return { ok: true, kind, valid: true, status: 200, detail: 'Nexus Key 有效' + (j && j.name ? ' · 账号：' + j.name : '') + (j && j.is_premium ? '（Premium）' : '') };
    }
    if (kind === 'steam') {
      const { r, j } = await req('https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=' + encodeURIComponent(key) + '&steamids=76561197960435530');
      if (r.status === 403) return { ok: true, kind, valid: false, status: 403, detail: 'Steam Web API Key 无效（HTTP 403）' };
      if (!r.ok) return { ok: true, kind, valid: false, status: r.status, detail: 'Steam 返回 HTTP ' + r.status };
      const players = j && j.response && j.response.players; return { ok: true, kind, valid: Array.isArray(players) && players.length > 0, status: 200, detail: Array.isArray(players) && players.length ? 'Steam Key 有效（已成功读取公开资料示例）' : 'Steam 返回异常结构' };
    }
    if (kind === 'curse') {
      const { r } = await req('https://api.curseforge.com/v1/games?index=0&pageSize=1', { 'x-api-key': key, Accept: 'application/json' });
      if (r.status === 403 || r.status === 401) return { ok: true, kind, valid: false, status: r.status, detail: 'CurseForge API Key 无效或无权限（HTTP ' + r.status + '）' };
      return { ok: true, kind, valid: r.ok, status: r.status, detail: r.ok ? 'CurseForge Key 有效，可正常读取官方目录 API' : 'CurseForge 返回 HTTP ' + r.status };
    }
    if (kind === 'modio') {
      const { r } = await req('https://api.mod.io/v1/games?api_key=' + encodeURIComponent(key) + '&_limit=1');
      if (r.status === 401 || r.status === 403) return { ok: true, kind, valid: false, status: r.status, detail: 'mod.io API Key 无效（HTTP ' + r.status + '）' };
      return { ok: true, kind, valid: r.ok, status: r.status, detail: r.ok ? 'mod.io Key 有效，可正常读取游戏 Mod 列表' : 'mod.io 返回 HTTP ' + r.status };
    }
    if (kind === 'virustotal') {
      const t = await AV.testVtKey(key);
      return { ok: true, kind, ...t };
    }
    if (kind === 'modrinth') {
      const { r } = await req('https://api.modrinth.com/v2/search?limit=1', {});
      return { ok: true, kind, valid: r.ok, status: r.status, detail: r.ok ? 'Modrinth 公开 API 可直连，无需 Key（已实测）' : 'Modrinth 返回 HTTP ' + r.status };
    }
    if (kind === 'thunderstore') {
      const { r } = await req('https://thunderstore.io/api/experimental/community/?page=1', {});
      return { ok: true, kind, valid: r.ok, status: r.status, detail: r.ok ? 'Thunderstore 公开 API 可直连，无需 Key（已实测）' : 'Thunderstore 返回 HTTP ' + r.status };
    }
    return { ok: true, kind, valid: false, status: 0, detail: '不支持的测试类型' };
  } catch (e) { return { ok: true, kind, valid: false, status: 0, detail: '连接失败：' + (e.name === 'TimeoutError' ? '请求超时' : (e.message || String(e))) }; }
}
async function assistantAnswer(question, gameId) {
  const q = String(question || '').trim();
  const ql = q.toLowerCase();
  const games = await getGames();
  const installed = games.filter(g => g.installed);
  const calibrated = games.filter(g => g.calibrated);
  const tasks = listDownloads();
  const activeDl = tasks.filter(t => ['downloading', 'connecting', 'queued', 'paused'].includes(t.status));
  const s = getSettings();
  let cur = null;
  if (gameId) cur = games.find(g => g.id === gameId) || null;
  const head = cur ? '当前游戏：' + cur.name + '（' + (cur.installed ? '已安装' : '未安装') + '，' + (cur.calibrated ? '已精校 ' + cur.confidence + '%' : '尚未精校') + '，' + (cur.modCount || 0) + ' 个 Mod 入口）。\n' : '';
  const has = (...words) => words.some(w => ql.includes(w));
  /* 2.3.25：询问找 Mod / 推荐 Mod 时，直接查真实目录并按相关度返回可点击卡片 */
  const wantsMod = /(推荐|安利|找|搜索|搜|求|有没有|有什么|有哪些|哪些|来点|来几个|给我|要).{0,20}(mod|模组|插件)/i.test(q)
    || /(mod|模组|插件).{0,14}(推荐|安利|找|有哪些|有没有|有什么|好玩|好用)/i.test(q)
    || (/推荐/.test(q) && /(画质|帧数|性能|手机|载具|车辆|存档|涩涩|18\+|地图|天气|界面|角色|武器|皮肤|剧情)/i.test(q));
  if (wantsMod) {
    const EXTRA_ALIASES = {
      gta6: ['gta6', 'gta 6', 'gta vi', 'gta', '侠盗猎车手', '罪恶都市'],
      cyberpunk: ['cyberpunk', 'cyberpunk 2077', '赛博朋克', '赛博朋克2077', '2077'],
      elden: ['elden ring', 'elden', '艾尔登法环', '老头环', '法环'],
      minecraft: ['minecraft', '我的世界', 'mc'],
      rdr2: ['red dead redemption 2', 'rdr2', '荒野大镖客', '大镖客'],
      skyrim: ['skyrim', '上古卷轴', '天际'],
      stardew: ['stardew valley', 'stardew', '星露谷', '星露谷物语'],
      baldursgate3: ['baldurs gate 3', 'bg3', '博德之门'],
      wukong: ['black myth wukong', '黑神话', '悟空'],
      phantom_blade_zero: ['phantom blade zero', '影之刃零', '影之刃'],
    };
    const compactText = s => String(s || '').toLowerCase().replace(/[\s_\-:.·：]/g, '');
    const cq = compactText(q);
    let targetGame = '';
    let matchedAlias = '';
    const tryAliases = (id, arr) => {
      for (const a of arr) {
        const ac = compactText(a);
        if (ac.length >= 2 && cq.includes(ac) && ac.length > matchedAlias.length) { targetGame = id; matchedAlias = a; }
      }
    };
    const defs = allGameDefs();
    for (const g of defs) tryAliases(g.id, [g.id, g.short, g.name].concat(EXTRA_ALIASES[g.id] || []));
    for (const g of games) tryAliases(g.id, [g.id, g.short, g.name]);
    if (!targetGame && gameId && defs.some(g => g.id === gameId)) targetGame = gameId;

    let rest = q;
    const aliasList = [matchedAlias].concat(EXTRA_ALIASES[targetGame] || [], targetGame ? [targetGame] : []).filter(Boolean).sort((a, b) => b.length - a.length);
    for (const a of aliasList) { try { rest = rest.replace(new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' '); } catch {} }
    rest = rest
      .replace(/不(闪退|卡顿|掉帧)/g, '$1')
      .replace(/不(破坏|影响|损坏|覆盖|修改)/g, ' ')
      .replace(/[?？!！,，。、;；:：]/g, ' ')
      .replace(/(请|麻烦)?(帮我|给我)?(推荐|安利|搜索|搜|找|求|来|要|看)(一下|几个|一些|点)?/g, ' ')
      .replace(/(有没有|有什么|有哪些|哪些|什么|适合|好玩的?|好用的?|不错的?|热门|好玩|好用|一点|一些|几个|一个|这个游戏|游戏|的|啊|吧|呢|吗|呗|推荐)/gi, ' ')
      .replace(/\b(mods?|plugins?)\b/gi, ' ')
      .replace(/模组|插件/g, ' ')
      .replace(/\s+/g, ' ').trim();
    if (rest.length > 40) rest = rest.slice(0, 40);
    let res = null;
    try { res = PLUS.queryLibrary({ q: rest, game: targetGame, pageSize: 6, sort: 'hot' }); } catch (e) { res = null; }
    if (!res) return { ok: true, answer: 'Mod 目录暂时读取失败，请稍后再试；也可以直接到「Mod 展示」页刷新目录后搜索。', mods: [] };
    const mods = (res.items || []).slice(0, 6).map(it => ({
      id: it.id, title: it.title || '', summary: String(it.summaryClean || it.summary || '').replace(/\s+/g, ' ').slice(0, 130),
      source: it.sourceLabel || it.source || '', url: it.url || '', coverUrl: it.coverUrl || '',
      cat: it.catGroupLabel || it.category || 'Mod', author: it.author || it.owner || '',
      adult: !!it.adult, gameId: it.gameId || targetGame || '', downloads: Number(it.downloads) || 0, stars: Number(it.stars) || 0,
    }));
    const gname = targetGame ? ((games.find(g => g.id === targetGame) || defs.find(g => g.id === targetGame) || {}).short || (games.find(g => g.id === targetGame) || defs.find(g => g.id === targetGame) || {}).name || targetGame) : '';
    const emptyAdult = res.search && res.search.adultIntent && !(getSettings().showAdult18);
    let text = '';
    if (!res.total) {
      text = emptyAdult
        ? '当前没有开启 18+ 显示，相关 Mod 不会出现在推荐结果里。到 Mod 展示页的 18+ 提示条点「允许显示 18+ 内容」，或到 设置 → 站点与账号 开启后再让我找。'
        : `没有找到${gname ? '「' + gname + '」里' : ''}和「${rest || q}」匹配的 Mod。可以换个更短的词，比如「画质」「帧数」「手机」「载具」「存档」，或去掉游戏名在全部游戏里找。`;
    } else {
      text = `${gname ? '在「' + gname + '」里' : '在全部游戏里'}按${rest ? '「' + rest + '」' : '当前热度'}找到 ${res.total} 条 Mod，先挑 ${mods.length} 条给你：`;
      if (res.search && res.search.summary) text += `\n${res.search.summary}。`;
      text += '\n点下面的卡片直接看详情，想继续看更多就点「查看全部结果」。';
    }
    return { ok: true, answer: text, mods, total: res.total || 0, query: rest, game: targetGame, searchSummary: (res.search && res.search.summary) || '', adultBlocked: emptyAdult };
  }
  let body = '';
  if (has('精校', 'calibrat', '适配', '新游戏怎么', '第一次', '新加的游戏', '刚加的游戏')) {
    body = '按需精校不是套通用模板，也不会在后台把没装过的游戏全跑一遍：\n1. 打开这款游戏的专题页，在「Mod 管理」或左侧栏点「按需精校」。\n2. 它会现场探测：安装目录、exe、Mod 目录、加载器/前置、存档目录、启动链，并给出置信度和证据。\n3. 置信度不够时只问你 1–2 个关键项（通常是安装目录或 Mod 目录），提交后保存为该游戏专属的精校档案。\n4. 之后这款游戏就按档案管理 Mod、扫描、启停、备份存档和启动；没精校前不会写 Mod 目录。\nGTA VI 例外：它沿用已验证的内置深度预设（当前 100%）。' + (cur ? '\n' + cur.name + ' 现在' + (cur.calibrated ? '已经精校，可以直接用；想改路径就点「重新精校」。' : '还没精校，直接点「按需精校」即可。') : '') + '\n当前游戏库：' + games.length + ' 款，已安装 ' + installed.length + ' 款，已精校 ' + calibrated.length + ' 款。';
  } else if (has('添加游戏', '加游戏', '新增游戏', '游戏数量', '更多游戏', '游戏库', '更新目录', '自动更新', '更新源')) {
    body = '游戏库支持任意数量：\n· 手动加：游戏库右上角「添加游戏」，填名称和安装目录（可点浏览选文件夹），会生成专属卡片与配色。\n· 联网加：在「设置 → 游戏目录更新源」填一个 JSON 清单 URL，保存后点「联网更新」，新游戏会自动并入游戏库。\n当前状态：共 ' + games.length + ' 款（已安装 ' + installed.length + ' 款）；更新源' + (s.manifestUrl ? '已配置' : '还没配置，所以现在点联网更新会如实提示 NO_SOURCE') + '。';
  } else if (has('下载', 'motrix', '加速', '代理', '断点', '续传', '慢')) {
    body = '内置下载器类似 Motrix，但不依赖外部 aria2c：\n· 每个任务按设置切 Range 分片（默认 ' + (s.connections || 8) + ' 连接，可在设置或下载页切 4/8/16），并发写入分片，完成后校验合并。\n· 支持暂停、继续和断点续传；同一 URL 完成过一次后，再下会命中本地缓存直接秒传。\n· 链接直接走本机网络栈（会遵循系统代理环境变量），实际速度看源站与你的网络。\n当前任务：' + tasks.length + ' 个，进行中/暂停 ' + activeDl.length + ' 个。可从「Mod 发现」把 Thunderstore 的 Mod 一键「转入下载器」。';
  } else if (has('nexus', 'moddb', 'curse', 'thunderstore', '站点', 'api key', 'apikey', '发现', '搜mod', '搜 mod', '来源')) {
    body = '首批四个站点分别适配：\n· Thunderstore：公开接口，无需 Key，已可直接搜索并转入下载器（当前在线）。\n· Nexus Mods：需要 Nexus API Key，在「设置 → 站点与账号」粘贴保存后拉取该游戏最新 Mod；下载文件仍需在来源页登录。\n· CurseForge：需要 CurseForge API Key，同上；Minecraft 的 CurseForge 分区 ID 已内置。\n· ModDB：没有公开 API，用网页索引抓取该游戏的 Mod 列表，可能遇到人机验证，失败会如实提示。\n当前：' + (s.hasNexusKey ? 'Nexus 已配置' : 'Nexus 未配置 Key') + '，' + (s.hasCurseKey ? 'CurseForge 已配置' : 'CurseForge 未配置 Key') + '。';
  } else if (has('启动', '打不开', '没反应', '进不去', 'launch')) {
    body = (cur ? (cur.launchable ? cur.name + ' 已识别启动文件：' + (cur.launchPath || cur.exePath) + '，点左侧「启动游戏」即可。' : cur.name + ' 还没识别到启动 exe：打开它的「游戏专题 → 适配器」，确认游戏安装目录和可执行文件后点保存。') : '启动游戏：进入任意游戏专题页，点左侧「启动游戏」；GTA VI 会优先走 VODKA 启动链。若提示还没找到启动文件，到该游戏的「适配器」里指定安装目录和 exe。') + '\n如果提示已在运行，会先查重避免多开；启动失败不会伪造成功。';
  } else if (has('前置', '依赖', '加载器', 'loader', '缺什么', '还差')) {
    body = (cur ? cur.name + ' 的前置：' + (cur.installed ? '打开专题页「前置环境」可看到按真实游戏知识库与文件探测的逐项结果：区分必需 / 按 Mod 类型 / 可选 / 在线不支持，并给出来源与放置位置。' : '尚未安装或未指定目录，前置检测会显示待处理；先在适配器里设置安装目录。') : '每款游戏专题页都有「前置环境」，按游戏分别检测：GTA VI 查 VODKA/VISE/ViceHook；影之刃零查 UE 资源环境与 UE4SS（dwmapi.dll + ue4ss，位于 platform\\steam）；星露谷查 SMAPI；Balatro 查 Lovely；UE/Unity 新游戏按引擎识别；在线反作弊游戏明确标不支持 Mod。') + '\n当前游戏库中已安装 ' + installed.length + ' 款，已精校 ' + calibrated.length + ' 款。';
  } else if (has('存档', '备份', 'saves')) {
    body = (cur ? (cur.saveDirs && cur.saveDirs.length ? cur.name + ' 已定位存档目录：' + cur.saveDirs.join('；') + '。到「存档备份」可立即备份、打开目录和还原；还原前会自动生成快照。' : cur.name + ' 还没定位存档目录：到「存档备份」点「选择存档目录」，或到「路径与适配」填写存档目录，保存后即可读取与备份。') : '每款游戏专题页有「存档备份」：自动查找或手动选择存档目录，可备份到本机、查看快照、打开目录和还原；还原前自动生成快照，文件不会上传。');
  } else if (has('启动器', '排行', 'vodka', 'vise', 'ranking')) {
    body = 'GTA VI 专题页有独立的「启动器排行」栏位：打开时拉取实时报告，失败则回退最近快照并标注；支持手动刷新。当前环境：VODKA ' + (S.getConfig().vodkaVersion || '0.8.1') + (effectiveGtaConfig().loaderDir ? ' · 加载器目录 ' + effectiveGtaConfig().loaderDir : ' · 尚未设置加载器目录') + '。';
  } else if (has('没生效', '不生效', '启用', '停用', '开关', '冲突', 'mod管理', 'mod 管理')) {
    body = (cur ? cur.name + '：' + (cur.calibrated ? '已精校，可以直接在「Mod 管理」里开关。' : '还没精校，先点「按需精校」，确认 Mod 目录后才会解锁启停。') + '\n' : '') + '通用游戏启停是把 Mod 文件/目录安全改名为 .disabled 再恢复；GTA VI 走原有 /api/toggle。如果开了没生效，先看前置环境是否缺失，再确认 Mod 文件确实在该游戏的 Mod 目录里；很多游戏还需要对应加载器，精校时留意「加载器」那一步的警告。';
  } else if (has('主题', '配色', '背景', '外观', '动画', '界面')) {
    body = '每款游戏都有自己的封面取色配色（12 款预设 + 自定义游戏自动取色），不是固定六套。进入专题页自动切换全局渐变氛围；设置 → 外观与主题可点任意游戏立即预览，也支持「减少动画」关闭翻转与共享元素过渡。';
  } else {
    body = '我可以直接按你现在这台机器的情况回答：\n· 游戏库 ' + games.length + ' 款，已安装 ' + installed.length + ' 款（' + (installed.map(g => g.short).slice(0, 4).join('、') || '暂无') + '），已精校 ' + calibrated.length + ' 款。\n· 下载任务 ' + tasks.length + ' 个，进行中/暂停 ' + activeDl.length + ' 个。\n· 站点：Thunderstore 在线；Nexus ' + (s.hasNexusKey ? '已配 Key' : '缺 Key') + '；CurseForge ' + (s.hasCurseKey ? '已配 Key' : '缺 Key') + '；ModDB 走网页索引。\n你可以更具体地问：怎么给新游戏按需精校、为什么 Mod 没生效、下载怎么断点续传、游戏启动不了怎么办、Nexus/CurseForge Key 怎么配。';
  }
  return { ok: true, answer: head + body };
}

const V2_APP_VERSION = '2.5.0';
const APP_ROOT = path.join(__dirname, '..');
const UPDATES_DIR = path.join(S.dirs.data, 'updates');
const UPDATE_CHECK_TTL = 5 * 60 * 1000;
let UPDATE_CHECK_CACHE = { repo: '', at: 0, data: null };
function cmpVersion(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split(/[.\-+]/).map(x => parseInt(x, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split(/[.\-+]/).map(x => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const x = pa[i] || 0, y = pb[i] || 0; if (x !== y) return x > y ? 1 : -1; }
  return 0;
}
function findStagedUpdate() {
  try {
    if (!fs.existsSync(UPDATES_DIR)) return null;
    const list = fs.readdirSync(UPDATES_DIR, { withFileTypes: true })
      .filter(x => x.isDirectory() && /^v[0-9A-Za-z][0-9A-Za-z._-]{0,31}$/.test(x.name))
      .map(x => {
        const ver = x.name.slice(1);
        const dir = path.join(UPDATES_DIR, x.name);
        const bat = path.join(dir, 'apply-update.bat');
        if (cmpVersion(ver, V2_APP_VERSION) <= 0 || !fs.existsSync(bat)) return null;
        let at = 0; try { at = fs.statSync(bat).mtimeMs; } catch {}
        return { version: ver, stagedDir: dir, applyScript: bat, canAutoApply: true, stagedAt: at };
      })
      .filter(Boolean)
      .sort((a, b) => cmpVersion(b.version, a.version) || (b.stagedAt || 0) - (a.stagedAt || 0));
    return list[0] || null;
  } catch { return null; }
}
function readAppMeta() {
  try { return JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'catalog', 'app-meta.json'), 'utf8')) || {}; } catch { return {}; }
}
function normRepo(raw) { return String(raw || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, ''); }
function builtinUpdateRepo() { return normRepo(readAppMeta().githubRepo || ''); }
function githubApiBase() { return String(process.env.VIMOD_GITHUB_API_BASE || 'https://api.github.com').replace(/\/+$/, ''); }
function ghUpdateUrls(url, mirrorFirst = false) {
  const u = String(url || '');
  const mirror = /^https:\/\/(?:api\.github\.com|github\.com|www\.github\.com)\//i.test(u) ? 'https://gh-proxy.com/' + u : '';
  const list = mirrorFirst ? [mirror, u] : [u, mirror];
  return [...new Set(list.filter(Boolean))];
}
async function githubGetJson(url, token) {
  const headers = { 'User-Agent': 'XI-MOD/' + V2_APP_VERSION, 'Accept': 'application/vnd.github+json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  let lastErr = null;
  const bust = url + (url.includes('?') ? '&' : '?') + 'ts=' + Date.now();
  for (const target of ghUpdateUrls(bust, false)) {
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const r = await fetch(target, { signal: ctrl.signal, headers, redirect: 'follow' });
      if (!r.ok) throw new Error('GitHub HTTP ' + r.status + (r.status === 404 ? '（仓库或 Release 不存在）' : ''));
      return await r.json();
    } catch (e) { lastErr = (e && e.name === 'AbortError') ? new Error('请求 GitHub 超时') : e; }
    finally { clearTimeout(timer); }
  }
  throw lastErr || new Error('请求 GitHub 失败');
}
function decodeHtmlText(s) {
  return String(s || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6])>/gi, '\n').replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n').trim();
}
async function githubWebText(url) {
  let lastErr = null;
  for (const target of ghUpdateUrls(url, true)) {
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 18000);
    try {
      const r = await fetch(target, { signal: ctrl.signal, redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 XI-MOD/' + V2_APP_VERSION, 'Accept': 'text/html,application/xhtml+xml,application/atom+xml' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return { url: r.url || target, text: await r.text() };
    } catch (e) { lastErr = (e && e.name === 'AbortError') ? new Error('请求超时') : e; }
    finally { clearTimeout(timer); }
  }
  throw lastErr || new Error('请求 GitHub 网页失败');
}
/* GitHub API 未登录每小时仅 60 次，且共享出口 IP 很容易 403。API 失败时改用 GitHub 网页版
   （/releases/latest 跳转 + releases.atom + expanded_assets）读取同一个 Release，不再依赖 API 配额。 */
async function githubWebLatestRelease(repo) {
  let tag = ''; let publishedAt = ''; let notes = ''; let releaseName = '';
  let atomOk = false;
  try {
    const atom = await githubWebText('https://github.com/' + repo + '/releases.atom');
    const first = (atom.text.match(/<entry\b[\s\S]*?<\/entry>/i) || [''])[0];
    if (first) {
      const lm = first.match(/<link[^>]*href="([^"]*\/releases\/tag\/([^"?#]+))"/i);
      if (lm) tag = decodeURIComponent(lm[2] || '');
      publishedAt = (first.match(/<updated>([^<]+)<\/updated>/i) || [])[1] || '';
      const title = decodeHtmlText((first.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '');
      releaseName = title;
      const cm = first.match(/<content[^>]*>([\s\S]*?)<\/content>/i);
      notes = decodeHtmlText(cm ? cm[1] : '').slice(0, 3000);
      atomOk = true;
    }
  } catch {}
  if (!tag) {
    const latest = await githubWebText('https://github.com/' + repo + '/releases/latest');
    const tm = String(latest.url || '').match(/\/releases\/tag\/([^/?#]+)/);
    if (!tm) throw new Error('未找到 Release');
    tag = decodeURIComponent(tm[1]);
    const html = latest.text || '';
    const dm = html.match(/<relative-time[^>]*datetime="([^"]+)"/i) || html.match(/datetime="([^"]+)"/i);
    publishedAt = dm ? dm[1] : '';
    const nm = html.match(/<div[^>]*class="[^"]*markdown-body[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    notes = decodeHtmlText(nm ? nm[1] : '').slice(0, 3000);
  }
  const version = String(tag || releaseName || '').replace(/^v/i, '').match(/\d+(?:\.\d+)+/);
  if (!version) throw new Error('无法解析最新版本号');
  let assetUrl = ''; let assetName = ''; let assetSize = 0;
  try {
    const ex = await githubWebText('https://github.com/' + repo + '/releases/expanded_assets/' + encodeURIComponent(tag));
    const links = [...ex.text.matchAll(/href="([^"]*\/releases\/download\/[^"]+\.zip)"/gi)].map(m => m[1]);
    const prefer = links.find(u => /XI[-_ ]?MOD|VI[-_ ]?MOD|XIMOD|VIMOD/i.test(decodeURIComponent(u))) || links[0] || '';
    if (prefer) {
      assetUrl = /^https?:\/\//i.test(prefer) ? prefer : 'https://github.com' + prefer;
      assetName = decodeURIComponent(prefer.split('/').pop().split('?')[0]);
      const bm = ex.text.match(/(?:title|aria-label)="[^"]*?([\d.]+)\s*(KB|MB|GB)/i) || ex.text.match(/([\d.]+)\s*(KB|MB|GB)/i);
      if (bm) { const mult = /GB/i.test(bm[2]) ? 1073741824 : /MB/i.test(bm[2]) ? 1048576 : 1024; assetSize = Math.round(Number(bm[1]) * mult); }
    }
  } catch {}
  return {
    tag, version: version[0], releaseName: releaseName || ('XI MOD v' + version[0]), publishedAt, notes,
    htmlUrl: 'https://github.com/' + repo + '/releases/tag/' + encodeURIComponent(tag),
    assetName, assetUrl, assetSize, digest: '', via: 'web',
  };
}
function updateRepo() {
  const st = getSettings();
  // 优先级：用户在设置里填写的仓库 > 环境变量 > 发布包内置的 catalog/app-meta.json
  return normRepo(st.githubRepo || process.env.VIMOD_GITHUB_REPO || builtinUpdateRepo());
}
async function checkGithubUpdate(force) {
  const repo = updateRepo();
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) return { ok: true, configured: false, currentVersion: V2_APP_VERSION };
  if (!force && UPDATE_CHECK_CACHE.data && UPDATE_CHECK_CACHE.repo === repo && Date.now() - UPDATE_CHECK_CACHE.at < UPDATE_CHECK_TTL) {
    const cached = { ...UPDATE_CHECK_CACHE.data, cached: true };
    const staged = findStagedUpdate(); if (staged) cached.staged = staged;
    return cached;
  }
  let rel; let result;
  try { rel = await githubGetJson(githubApiBase() + '/repos/' + repo + '/releases/latest', getSettings().githubToken); }
  catch (e) {
    try {
      const web = await githubWebLatestRelease(repo);
      result = {
        ok: true, configured: true, repo, currentVersion: V2_APP_VERSION, latestVersion: web.version,
        hasUpdate: cmpVersion(web.version, V2_APP_VERSION) > 0,
        releaseName: web.releaseName, releaseUrl: web.htmlUrl, publishedAt: web.publishedAt, notes: web.notes,
        assetName: web.assetName, assetSize: web.assetSize, assetUrl: web.assetUrl, assetDigest: '',
        source: 'github-web', apiError: e.message,
      };
      const staged = findStagedUpdate(); if (staged) result.staged = staged;
      UPDATE_CHECK_CACHE = { repo, at: Date.now(), data: result };
      return result;
    } catch (e2) {
      const hint = /403/.test(String(e.message)) ? '（GitHub API 匿名配额已用尽，网页备用通道也失败：' + e2.message + '）' : '（网页备用通道：' + e2.message + '）';
      return { ok: true, configured: true, repo, currentVersion: V2_APP_VERSION, hasUpdate: false, error: e.message + hint };
    }
  }
  const latestVersion = String(rel.tag_name || rel.name || '').replace(/^v/i, '');
  const assets = Array.isArray(rel.assets) ? rel.assets : [];
  const zip = assets.find(a => /\.zip$/i.test(a.name || '') && /XI[-_ ]?MOD|VI[-_ ]?MOD|XIMOD|VIMOD/i.test(a.name || '')) || assets.find(a => /\.zip$/i.test(a.name || ''));
  result = {
    ok: true, configured: true, repo, currentVersion: V2_APP_VERSION, latestVersion,
    hasUpdate: cmpVersion(latestVersion, V2_APP_VERSION) > 0,
    releaseName: rel.name || '', releaseUrl: rel.html_url || '', publishedAt: rel.published_at || '', notes: String(rel.body || '').slice(0, 3000),
    assetName: zip ? zip.name : '', assetSize: zip ? zip.size : 0, assetUrl: zip ? zip.browser_download_url : '', assetDigest: zip ? (zip.digest || '') : '',
  };
  const staged0 = findStagedUpdate(); if (staged0) result.staged = staged0;
  UPDATE_CHECK_CACHE = { repo, at: Date.now(), data: result };
  return result;
}
let UPDATE_JOB = { active: false, version: '', phase: 'idle', phaseLabel: '', percent: 0, downloaded: 0, total: 0, speed: 0, attempt: 0, attempts: 0, mirror: '', message: '', error: '', startedAt: 0, finishedAt: 0 };
function patchUpdateJob(patch) { UPDATE_JOB = Object.assign({}, UPDATE_JOB, patch || {}); }
function getUpdateJob() {
  const j = Object.assign({}, UPDATE_JOB);
  const end = j.active ? Date.now() : (j.finishedAt || Date.now());
  j.elapsedMs = j.startedAt ? Math.max(0, end - j.startedAt) : 0;
  j.percent = Math.max(0, Math.min(100, Math.round(Number(j.percent) || 0)));
  return j;
}
function updatePhase(phase, percent, phaseLabel, extra) {
  patchUpdateJob(Object.assign({ phase, percent, phaseLabel }, extra || {}));
}
async function downloadUpdateBuffer(dlUrl, opts) {
  const { signal, headers, totalHint, maxBytes, onProgress, onActivity } = opts;
  const got = await publicFetch(dlUrl, { signal, headers });
  if (!got.r.ok) { try { await got.r.body && await got.r.body.cancel(); } catch {} throw new Error('HTTP ' + got.r.status); }
  const cl = Number(got.r.headers.get('content-length') || 0);
  let total = cl > 0 ? cl : Number(totalHint || 0);
  if (total > maxBytes) { try { await got.r.body && await got.r.body.cancel(); } catch {} throw new Error('更新包体积异常（超过 300 MB）'); }
  const chunks = []; let downloaded = 0;
  const push = (val) => {
    if (!val || !val.length) return;
    const buf = Buffer.from(val);
    downloaded += buf.length;
    if (downloaded > maxBytes) throw new Error('更新包体积异常（超过 300 MB）');
    chunks.push(buf);
    try { if (onActivity) onActivity(); } catch {}
    try { if (onProgress) onProgress(downloaded, total || downloaded); } catch {}
  };
  if (got.r.body && typeof got.r.body.getReader === 'function') {
    const reader = got.r.body.getReader();
    let len = 0;
    while (true) {
      const step = await reader.read();
      if (step.done) break;
      len = step.value ? step.value.length : 0;
      if (!len) { try { if (onActivity) onActivity(); } catch {} continue; }
      push(step.value);
    }
  } else {
    const ab = Buffer.from(await got.r.arrayBuffer());
    push(ab);
  }
  if (downloaded <= 0) throw new Error('更新包体积异常或为空');
  return { buf: Buffer.concat(chunks, downloaded), downloaded, total: total || downloaded };
}
function updateCopyCommands(ver) {
  return [
    'for %%D in (lib public catalog runtime scripts) do (',
    '  if exist "%SRC%%%D" (',
    '    xcopy "%SRC%%%D" "%DST%\\%%D" /E /I /Y /Q >> "%LOG%" 2>&1',
    '    if errorlevel 1 exit /b 1',
    '  )',
    ')',
    'for %%F in (server.js package.json LICENSE README.md) do (',
    '  if exist "%SRC%%%F" (',
    '    copy /Y "%SRC%%%F" "%DST%\\%%F" >nul >> "%LOG%" 2>&1',
    '    if errorlevel 1 exit /b 1',
    '  )',
    ')',
    'if exist "%SRC%XI MOD.exe" (',
    '  copy /Y "%SRC%XI MOD.exe" "%DST%\\XI MOD.exe" >nul >> "%LOG%" 2>&1',
    '  if errorlevel 1 exit /b 1',
    ')',
    'exit /b 0',
  ].join('\r\n');
}
function writeUpdateScripts(stageDir, ver) {
  const dstEsc = String(APP_ROOT).replace(/%/g, '%%');
  const header = `@echo off\r\nchcp 65001 >nul\r\nsetlocal EnableExtensions\r\nset "SRC=%~dp0"\r\nset "DST=${dstEsc}"\r\nset "LOG=%DST%\\data\\logs\\update-apply.log"\r\nif not exist "%DST%\\data\\logs" mkdir "%DST%\\data\\logs" >nul 2>&1\r\n`;
  const manual = header
    + `echo [%date% %time%] 开始手动应用 XI MOD ${ver} 更新 >> "%LOG%" 2>&1\r\necho 正在应用 XI MOD ${ver} 更新...\r\n`
    + `taskkill /IM "XI MOD.exe" /F >> "%LOG%" 2>&1\r\nping -n 3 127.0.0.1 >nul\r\n`
    + `call :copyall\r\n`
    + `if errorlevel 1 (echo 更新失败，请查看 data\\logs\\update-apply.log 并重试。 & pause & exit /b 1)\r\n`
    + `echo 更新完成！正在重启 XI MOD...\r\nif exist "%DST%\\XI MOD.exe" start "" "%DST%\\XI MOD.exe"\r\necho [%date% %time%] 手动更新完成 >> "%LOG%" 2>&1\r\nping -n 2 127.0.0.1 >nul\r\nexit /b 0\r\n:copyall\r\n`
    + updateCopyCommands(ver) + '\r\n';
  fs.writeFileSync(path.join(stageDir, 'apply-update.bat'), manual, 'utf8');
  const auto = header
    + `echo [%date% %time%] 开始自动应用 XI MOD ${ver} 更新 >> "%LOG%" 2>&1\r\n`
    + `ping -n 3 127.0.0.1 >nul\r\n`
    + `taskkill /IM "XI MOD.exe" /F >> "%LOG%" 2>&1\r\n`
    + `if not "%~1"=="" taskkill /PID %~1 /F >> "%LOG%" 2>&1\r\n`
    + `ping -n 4 127.0.0.1 >nul\r\n`
    + `call :copyall\r\n`
    + `if errorlevel 1 (\r\n`
    + `  echo [%date% %time%] 复制失败，尝试恢复旧版本启动 >> "%LOG%" 2>&1\r\n`
    + `  if exist "%DST%\\XI MOD.exe" start "" "%DST%\\XI MOD.exe"\r\n`
    + `  exit /b 1\r\n`
    + `)\r\n`
    + `echo [%date% %time%] 更新完成，正在启动 XI MOD ${ver} >> "%LOG%" 2>&1\r\n`
    + `if exist "%DST%\\XI MOD.exe" start "" "%DST%\\XI MOD.exe"\r\n`
    + `exit /b 0\r\n`
    + `:copyall\r\n`
    + updateCopyCommands(ver) + '\r\n';
  fs.writeFileSync(path.join(stageDir, 'auto-apply-update.bat'), auto, 'utf8');
  return { manual: path.join(stageDir, 'apply-update.bat'), auto: path.join(stageDir, 'auto-apply-update.bat') };
}
function scheduleAutoApply(version) {
  const staged = findStagedUpdate();
  if (!staged) throw new Error('没有找到已下载的更新包，请先下载更新');
  if (version && String(version).replace(/^v/i, '') !== staged.version) throw new Error('暂存更新包版本不匹配，请重新检查更新');
  const scripts = writeUpdateScripts(staged.stagedDir, staged.version);
  const byExe = process.env.VICEMOD_LAUNCHED_BY_EXE === '1';
  if (!byExe) {
    return { ok: true, scheduled: false, version: staged.version, stagedDir: staged.stagedDir, applyScript: scripts.manual, message: '当前不是由 XI MOD.exe 启动，已生成更新脚本，请关闭后运行 apply-update.bat' };
  }
  const { spawn } = require('child_process');
  const child = spawn('cmd.exe', ['/c', scripts.auto, String(process.pid)], { cwd: staged.stagedDir, detached: true, stdio: 'ignore', windowsHide: true });
  child.unref();
  return { ok: true, scheduled: true, restarting: true, version: staged.version, stagedDir: staged.stagedDir, applyScript: scripts.manual, logFile: path.join(APP_ROOT, 'data', 'logs', 'update-apply.log') };
}
async function stageGithubUpdate() {
  if (UPDATE_JOB && UPDATE_JOB.active) throw new Error('更新包正在下载中，请稍候');
  patchUpdateJob({ active: true, version: '', phase: 'checking', phaseLabel: '正在检查更新…', percent: 1, downloaded: 0, total: 0, speed: 0, attempt: 0, attempts: 0, mirror: '', message: '检查 GitHub Release…', error: '', startedAt: Date.now(), finishedAt: 0 });
  try {
    const chk = await checkGithubUpdate(true);
    if (!chk.configured) throw new Error('尚未配置 GitHub 仓库（设置 → 更新与开源 → 仓库 owner/repo）');
    if (chk.error) throw new Error(chk.error);
    if (!chk.hasUpdate) throw new Error('当前已是最新版本 v' + V2_APP_VERSION);
    if (!chk.assetUrl) throw new Error('最新 Release 未附带 zip 安装包');
    const ver = String(chk.latestVersion || '').trim();
    if (!/^[0-9A-Za-z][0-9A-Za-z._-]{0,31}$/.test(ver)) throw new Error('发布版本号格式异常，已停止更新：' + ver);
    const stageDir = path.join(UPDATES_DIR, 'v' + ver);
    const zipFile = path.join(UPDATES_DIR, 'XI-MOD-' + ver + '.zip');
    fs.mkdirSync(UPDATES_DIR, { recursive: true }); fs.mkdirSync(stageDir, { recursive: true });
    const MAX_UPDATE_BYTES = 300 * 1024 * 1024;
    if (Number(chk.assetSize) > MAX_UPDATE_BYTES) throw new Error('更新包体积异常（超过 300 MB），已停止更新');
    const mirrors = ['https://gh-proxy.at9.net/', 'https://gh-proxy.com/'];
    // 国内网络经常能查到 Release 但直连 github.com 下载会被重置，镜像优先、直连兜底；填了 Token 则直连优先。
    const downloadUrls = getSettings().githubToken
      ? [chk.assetUrl, ...mirrors.map(m => m + chk.assetUrl)]
      : [...mirrors.map(m => m + chk.assetUrl), chk.assetUrl];
    let buf = null; const dlErrors = [];
    patchUpdateJob({ version: ver, attempts: downloadUrls.length, total: Number(chk.assetSize) || 0, percent: 3 });
    for (let i = 0; i < downloadUrls.length; i++) {
      const dlUrl = downloadUrls[i];
      let host = '下载源'; try { host = new URL(dlUrl).hostname; } catch {}
      const ctrl = new AbortController();
      let stallTimer = null;
      const armStall = () => { if (stallTimer) clearTimeout(stallTimer); stallTimer = setTimeout(() => ctrl.abort(), 45000); };
      const hardTimer = setTimeout(() => ctrl.abort(), 600000);
      let lastBytes = 0, lastAt = Date.now(), speedBps = 0;
      armStall();
      try {
        updatePhase('connecting', 3, '正在连接下载源…', { attempt: i + 1, mirror: host, downloaded: 0, total: Number(chk.assetSize) || 0, speed: 0, message: '连接下载源 ' + (i + 1) + ' / ' + downloadUrls.length + '：' + host });
        let lastUiAt = 0;
        const got = await downloadUpdateBuffer(dlUrl, {
          signal: ctrl.signal,
          headers: { 'User-Agent': 'XI-MOD/' + V2_APP_VERSION, 'Accept': 'application/octet-stream' },
          totalHint: Number(chk.assetSize) || 0,
          maxBytes: MAX_UPDATE_BYTES,
          onActivity: armStall,
          onProgress: (downloaded, total) => {
            const now = Date.now();
            const dt = now - lastAt;
            if (dt >= 250) {
              const inst = Math.max(0, ((downloaded - lastBytes) * 1000) / dt);
              speedBps = speedBps ? (speedBps * 0.65 + inst * 0.35) : inst;
              lastBytes = downloaded; lastAt = now;
            }
            const pct = total > 0 ? Math.min(82, 3 + (downloaded / total) * 79) : 40;
            // 控制进度推送频率，避免高频刷新
            if (now - lastUiAt >= 120 || (total > 0 && downloaded >= total)) {
              lastUiAt = now;
              updatePhase('downloading', pct, '正在下载更新包…', { downloaded, total: total || 0, speed: Math.round(speedBps), message: '正在下载更新包…' });
            }
          },
        });
        const b = got.buf;
        clearTimeout(hardTimer); if (stallTimer) clearTimeout(stallTimer);
        if (chk.assetDigest) {
          updatePhase('verifying', 86, '正在校验文件完整性…', { downloaded: b.length, total: got.total || b.length, speed: 0, message: '正在校验 SHA-256…' });
          const dm = /^sha256:([a-f0-9]{64})$/i.exec(String(chk.assetDigest).trim());
          if (!dm) throw new Error('更新包摘要格式不受支持');
          const actual = crypto.createHash('sha256').update(b).digest('hex');
          if (actual !== dm[1].toLowerCase()) throw new Error('更新包 SHA-256 校验失败');
        }
        buf = b; break;
      } catch (e) {
        clearTimeout(hardTimer); if (stallTimer) clearTimeout(stallTimer);
        const msg = (e && e.name === 'AbortError') ? '下载超时（45 秒无数据）' : (e && e.message || String(e));
        dlErrors.push(host + '：' + msg);
        patchUpdateJob({ message: '下载源 ' + host + ' 失败，尝试下一个源…' });
      }
    }
    if (!buf) throw new Error('下载更新包失败：直连和镜像都不可用（' + dlErrors.join('；') + '）');
    fs.writeFileSync(zipFile, buf);
    updatePhase('extracting', 90, '正在解压更新包…', { downloaded: buf.length, total: Number(chk.assetSize) || buf.length, speed: 0, message: '正在解压更新包…' });
    // 解压前检查 ZIP 条目路径，阻止 zip-slip 写到目标目录之外
    const zipEsc = zipFile.replace(/'/g, "''"), stageEsc = stageDir.replace(/'/g, "''");
    const ps = `$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.IO.Compression.FileSystem; $z=[System.IO.Compression.ZipFile]::OpenRead('${zipEsc}'); try { $root=[System.IO.Path]::GetFullPath('${stageEsc}'); foreach($e in $z.Entries){ if(!$e.FullName){continue}; $full=[System.IO.Path]::GetFullPath((Join-Path $root $e.FullName)); if($full -ne $root -and !$full.StartsWith($root+[System.IO.Path]::DirectorySeparatorChar,[System.StringComparison]::OrdinalIgnoreCase)){ throw '更新包包含越界路径' } } } finally { $z.Dispose() }; Expand-Archive -LiteralPath '${zipEsc}' -DestinationPath '${stageEsc}' -Force`;
    const { execFile } = require('child_process');
    await new Promise((resolve, reject) => {
      execFile('powershell.exe', ['-NoProfile', '-Command', ps], { timeout: 120000, windowsHide: true }, (err, stdout, stderr) => {
        if (err) reject(new Error(String(stderr || err.message || err).trim().slice(0, 500))); else resolve();
      });
    });
    updatePhase('finalizing', 99, '正在生成更新脚本…', { speed: 0, message: '正在准备应用更新…' });
    writeUpdateScripts(stageDir, ver);
    // 统计解压出的文件
    let files = 0; (function walk(d) { try { for (const x of fs.readdirSync(d, { withFileTypes: true })) { if (x.isDirectory()) walk(path.join(d, x.name)); else files++; } } catch {} })(stageDir);
    const result = { ok: true, version: ver, zipFile, zipBytes: buf.length, stagedDir: stageDir, files, applyScript: path.join(stageDir, 'apply-update.bat') };
    patchUpdateJob({ active: false, phase: 'ready', phaseLabel: '更新包已准备就绪', percent: 100, speed: 0, finishedAt: Date.now(), message: '版本 v' + ver + ' 已下载并解压完成', error: '', result });
    return result;
  } catch (e) {
    const msg = (e && e.message) || String(e);
    patchUpdateJob({ active: false, phase: 'error', phaseLabel: '更新失败', error: msg, message: msg, speed: 0, finishedAt: Date.now() });
    throw e;
  }
}

const WEBVIEW_CACHE = new Map();
const LAUNCHER_LINKS = {
  vodka: { label: 'VODKA 官方归档（GTA Hub）', url: 'https://git.gtahub.st/github/skuza-oss--vodka/releases' },
  vise: { label: 'VISE 官方发布页', url: 'https://github.com/letilav0/VISE/releases' },
  asi: { label: 'Ultimate ASI Loader', url: 'https://github.com/ThirteenAG/Ultimate-ASI-Loader/releases' },
};
function launcherLinksFor(r) {
  const id = String(r.id || ''); const name = String(r.launcher || r.name || '').toLowerCase(); const out = [];
  const add = k => { const l = LAUNCHER_LINKS[k]; if (l && !out.some(x => x.url === l.url)) out.push(l); };
  if (/vodka/.test(id) || /vodka/.test(name)) add('vodka');
  if (/vise|vodka/.test(id) || /vise/.test(name)) add('vise');
  if (/generic|asi/.test(id) || /asi|dll/.test(name)) add('asi');
  if (!out.length && /vise/.test(name)) add('vise');
  return out;
}
function enrichLauncherReport(report) {
  if (!report || typeof report !== 'object') return report;
  const enrichRow = (r) => {
    const extra = launcherLinksFor(r);
    const links = Array.isArray(r.links) && r.links.length ? r.links : extra;
    return Object.assign({}, r, { links, officialUrl: links[0] ? links[0].url : '' });
  };
  const ranking = (report.ranking || []).map(enrichRow);
  const offBoardItems = (report.offBoardItems || []).map(enrichRow);
  return Object.assign({}, report, { ranking, offBoardItems });
}

function ghXmlEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c])); }
function ghCoverPalette(seed) {
  const list = [
    { a: '#06141d', b: '#0d2d3f', c: '#7fdcff', d: '#3d8cb5' },
    { a: '#0d0a19', b: '#211540', c: '#b49cff', d: '#6e58c9' },
    { a: '#171006', b: '#35230e', c: '#ffc978', d: '#c07a2c' },
    { a: '#06140f', b: '#0f3025', c: '#8be4bd', d: '#3b9a79' },
    { a: '#180a11', b: '#351424', c: '#ff9fbd', d: '#b55574' },
    { a: '#0a1017', b: '#1b2635', c: '#b9cae2', d: '#647d9d' },
  ];
  const s = String(seed || ''); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return list[h % list.length];
}
function ghWrapTitle(text, maxChars, maxLines) {
  const s = String(text || '').replace(/\s+/g, ' ').trim() || 'GitHub';
  const toks = s.match(/[A-Za-z0-9\u4e00-\u9fff]+[-_.]?|[-_.]+|\s+/g) || [s];
  const lines = []; let cur = ''; let more = false;
  const pushLine = v => { if (v && lines.length < maxLines) lines.push(v); };
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (!cur && /^\s+$/.test(t)) continue;
    if ((cur + t).trim().length <= maxChars) { cur += t; continue; }
    if (cur.trim()) { pushLine(cur.trim()); cur = ''; }
    let rest = t.replace(/^\s+/, '');
    while (rest.length > maxChars) {
      if (lines.length >= maxLines) { more = true; break; }
      pushLine(rest.slice(0, maxChars)); rest = rest.slice(maxChars);
    }
    if (more || lines.length >= maxLines) { if (i < toks.length - 1) more = true; break; }
    cur = rest;
  }
  if (cur && cur.trim()) { if (lines.length < maxLines) lines.push(cur.trim()); else more = true; }
  if (!lines.length) lines.push('GitHub');
  if (more) { const li = lines.length - 1; const base = lines[li].replace(/…$/, ''); lines[li] = base.slice(0, Math.max(1, maxChars - 1)) + '…'; }
  return lines;
}
function ghWrapDesc(text, maxChars, maxLines) {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ');
  const lines = []; let cur = '';
  for (const w of words) {
    if (!w) continue;
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else { lines.push(cur); cur = w; if (lines.length >= maxLines) break; }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length >= maxLines && words.join(' ').length > lines.join(' ').length) {
    const li = lines.length - 1; const base = lines[li].replace(/…$/, '');
    lines[li] = (base.length >= maxChars ? base.slice(0, maxChars - 1) : base) + '…';
  }
  return lines;
}
function buildGithubCoverSvg(q) {
  const repo = String(q.get('repo') || '').trim().slice(0, 100);
  const name = String(q.get('name') || repo.split('/')[1] || repo || 'GitHub').trim().slice(0, 90);
  const owner = String(q.get('owner') || repo.split('/')[0] || '').trim().slice(0, 60);
  const stars = Math.max(0, Number(q.get('stars')) || 0);
  const forks = Math.max(0, Number(q.get('forks')) || 0);
  const lang = String(q.get('lang') || '').trim().slice(0, 22);
  const desc = String(q.get('desc') || '').replace(/\s+/g, ' ').trim().slice(0, 170);
  const pal = ghCoverPalette(repo || name);
  const lines = ghWrapTitle(name, linesMaxChars(name), 3);
  function linesMaxChars(v) { return String(v || '').length > 14 ? 14 : 13; }
  const titleSize = lines.length >= 3 ? 58 : 66;
  const lineH = Math.round(titleSize * 1.12);
  const titleTop = lines.length >= 3 ? 358 : 384;
  const titleSvg = lines.map((ln, i) => `<text x="48" y="${titleTop + i * lineH}" font-family="'Segoe UI', 'Microsoft YaHei', Arial, sans-serif" font-size="${titleSize}" font-weight="800" fill="#f3f8ff" letter-spacing="-1">${ghXmlEsc(ln)}</text>`).join('');
  const descY = titleTop + (lines.length - 1) * lineH + 66;
  const descLines = ghWrapDesc(desc, 42, 2);
  const descSvg = descLines.length ? descLines.map((ln, i) => `<text x="48" y="${descY + i * 30}" font-family="'Segoe UI', 'Microsoft YaHei', Arial, sans-serif" font-size="21" fill="#dce8f5" opacity=".62">${ghXmlEsc(ln)}</text>`).join('') : '';
  const fmtN = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1000 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k' : String(n);
  const footerRepo = ('github.com/' + (repo || (owner ? owner + '/' + name : name))).slice(0, 44);
  const glass = 'fill="rgba(255,255,255,.065)" stroke="rgba(255,255,255,.16)" stroke-width="1.4"';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 600 900">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${pal.a}"/><stop offset=".58" stop-color="${pal.b}"/><stop offset="1" stop-color="${pal.a}"/></linearGradient>
  <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${pal.c}" stop-opacity=".5"/><stop offset="1" stop-color="${pal.c}" stop-opacity="0"/></radialGradient>
  <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient>
</defs>
<rect width="600" height="900" fill="url(#bg)"/>
<circle cx="520" cy="110" r="300" fill="url(#glow)"/>
<circle cx="30" cy="820" r="320" fill="url(#glow)" opacity=".55"/>
<g opacity=".055" stroke="#fff" stroke-width="1"><path d="M0 150H600M0 300H600M0 450H600M0 600H600M0 750H600M150 0V900M300 0V900M450 0V900"/></g>
<rect x="0" y="0" width="600" height="900" fill="url(#shade)"/>
<rect x="46" y="48" width="64" height="64" rx="20" ${glass}/>
<g transform="translate(62 62) scale(2)" fill="#f4f8ff"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></g>
<text x="128" y="74" font-family="'Segoe UI', Arial, sans-serif" font-size="20" font-weight="800" fill="#ffffff" letter-spacing="3.4">GITHUB</text>
<text x="128" y="100" font-family="'Segoe UI', Arial, sans-serif" font-size="13" font-weight="600" fill="${pal.c}" letter-spacing="2.2" opacity=".85">OPEN SOURCE MOD</text>
<rect x="46" y="278" width="${Math.min(500, 34 + (owner.length + 1) * 17)}" height="42" rx="21" ${glass}/>
<text x="66" y="306" font-family="'Segoe UI', Arial, sans-serif" font-size="21" font-weight="700" fill="${pal.c}">@${ghXmlEsc(owner || 'github')}</text>
${titleSvg}
${descSvg}
<rect x="46" y="684" width="178" height="62" rx="20" ${glass}/>
<text x="66" y="709" font-family="'Segoe UI', Arial, sans-serif" font-size="11" font-weight="700" fill="${pal.c}" letter-spacing="2" opacity=".85">STARS</text>
<text x="66" y="736" font-family="'Segoe UI', Arial, sans-serif" font-size="23" font-weight="800" fill="#ffffff">★ ${ghXmlEsc(fmtN(stars))}</text>
<rect x="236" y="684" width="158" height="62" rx="20" ${glass}/>
<text x="256" y="709" font-family="'Segoe UI', Arial, sans-serif" font-size="11" font-weight="700" fill="${pal.c}" letter-spacing="2" opacity=".85">FORKS</text>
<text x="256" y="736" font-family="'Segoe UI', Arial, sans-serif" font-size="23" font-weight="800" fill="#ffffff">${ghXmlEsc(fmtN(forks))}</text>
<rect x="406" y="684" width="148" height="62" rx="20" ${glass}/>
<text x="426" y="709" font-family="'Segoe UI', Arial, sans-serif" font-size="11" font-weight="700" fill="${pal.c}" letter-spacing="2" opacity=".85">LANGUAGE</text>
<text x="426" y="736" font-family="'Segoe UI', Arial, sans-serif" font-size="21" font-weight="800" fill="#ffffff">${ghXmlEsc(lang || 'Code')}</text>
<path d="M46 786H554" stroke="#fff" stroke-opacity=".14" stroke-width="1.2"/>
<text x="46" y="826" font-family="'Segoe UI', Arial, sans-serif" font-size="18" font-weight="800" fill="#ffffff" letter-spacing="3" opacity=".88">XI MOD</text>
<text x="554" y="826" text-anchor="end" font-family="'Segoe UI', Arial, sans-serif" font-size="14" font-weight="600" fill="#dce8f5" opacity=".5">${ghXmlEsc(footerRepo)}</text>
</svg>`;
}
async function handle(req, res, pathname, searchParams) {
  const m = req.method;
  const sendErr = (status, e) => sendJson(res, status, { ok: false, error: e && e.message ? e.message : String(e) });
  try {
    if (m === 'GET' && pathname === '/api/v2/gh-cover.svg') {
      const svg = buildGithubCoverSvg(searchParams);
      const buf = Buffer.from(svg, 'utf8');
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Content-Length': buf.length, 'Cache-Control': 'public, max-age=604800', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" });
      res.end(buf); return true;
    }
    if (m === 'GET' && pathname === '/api/v2/bootstrap') {
      let onboarding = null; let onboardingFresh = false;
      try { onboarding = await ensureOnboarding(); } catch {}
      if (onboarding && !onboarding.skipped && !onboarding.notified) {
        onboardingFresh = true;
        try { const st = readLibraryStateRaw(); if (st) { st.autoScan = { ...(st.autoScan || onboarding), notified: true }; writeLibraryState(st); } } catch {}
      }
      const allGames = await getGames();
      const games = allGames.filter(g => g.inLibrary);
      return sendJson(res, 200, { ok: true, version: V2_APP_VERSION, games, staticGames: SEED_GAMES.length, totalGames: games.length, allGames: allGames.length, onboarded: onboarding, onboardingFresh, settings: publicSettings(), sources: sourceCatalog(), downloads: listDownloads(), manifest: lastManifest, cache: { downloadsDir: DOWNLOADS_DIR, imgCache: PLUS.imgCacheStats() }, coverPrefs: PLUS.loadCoverPrefs(), gamePrefs: PLUS.loadGamePrefs(), coverCredits: PLUS.COVER_CREDITS, favorites: PLUS.loadFavorites(), sync: SYNC.statusSummary(), modCommunities: MOD_COMM.list() });
    }
    if (m === 'GET' && pathname === '/api/v2/img') {
      const raw = searchParams.get('u') || '';
      try {
        const got = await PLUS.fetchImageCached(raw, 12 * 1024 * 1024);
        if (!/^image\/(jpeg|png|webp|gif|avif|bmp|x-icon|vnd\.microsoft\.icon)$/i.test(String(got.type || ''))) throw new Error('图片类型不受支持');
        const st = fs.statSync(got.file);
        res.writeHead(200, { 'Content-Type': got.type, 'Content-Length': st.size, 'Cache-Control': 'public, max-age=1209600', 'X-Img-Cache': got.cacheHit ? 'HIT' : 'MISS', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" });
        fs.createReadStream(got.file).pipe(res); return true;
      } catch (e) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); res.end('image proxy: ' + (e.message || String(e))); return true;
      }
    }
    /* ---------- App 内置浏览器代理 ---------- */
    if (m === 'GET' && pathname === '/api/v2/webview') {
      const rawUrl = searchParams.get('u') || '';
      const htmlErr = (msg, code) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(`<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;font:14px/1.7 system-ui,"Microsoft YaHei",sans-serif;background:#0c0d14;color:#d7d9e6;padding:46px 28px}div{max-width:620px;margin:0 auto}h2{font-size:19px;margin:0 0 10px;color:#fff}p{margin:6px 0;color:#9da2b8}code{background:#181a26;padding:2px 7px;border-radius:6px;color:#ffc857}a{color:#8fb8ff}</style></head><body><div><h2>${escHtml(msg)}</h2><p>${code ? '<code>' + escHtml(code) + '</code>' : ''}</p><p>可以点上方「用系统浏览器打开」查看完整页面。</p></div></body></html>`); return true; };
      const escHtml = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      let u; try { u = new URL(rawUrl); } catch { htmlErr('链接格式不正确', rawUrl); return true; }
      if (!/^https?:$/i.test(u.protocol)) { htmlErr('只支持 http / https 链接', u.protocol); return true; }
      const host = u.hostname.toLowerCase();
      try { await U.assertPublicHttpUrl(u.href); } catch (e) { htmlErr((e && e.message) || '不允许访问本机或内网地址', host); return true; }
      /* Nexus Mods 网页由 Cloudflare 挑战保护，匿名抓取只会拿到 403。
         这里改用官方 GraphQL 公开接口把 Mod 详情 / 文件列表渲染成只读原生页，图片走 staticdelivery 直链。 */
      if (/(^|\.)nexusmods\.com$/i.test(host)) {
        const csp = "sandbox allow-scripts allow-forms allow-popups; default-src https: http: data: blob:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https: http: data: blob:; connect-src 'none'; frame-ancestors 'self'";
        const cacheKey = 'nexus-native::' + u.href;
        const cp = WEBVIEW_CACHE.get(cacheKey);
        if (cp && Date.now() - cp.t < 8 * 60 * 1000) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-VI-Browser': 'nexus-native', 'X-VI-Browser-Cache': 'hit', 'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
          res.end(cp.html); return true;
        }
        const att = s => escHtml(s).replace(/\n/g, ' ');
        const cleanNexusText = s => escHtml(String(s || '')
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/\[url=[^\]]*\]([\s\S]*?)\[\/url\]/gi, '$1')
          .replace(/\*\*([^*\n]+)\*\*/g, '$1')
          .replace(/__([^_\n]+)__/g, '$1')
          .replace(/\[img\][\s\S]*?\[\/img\]/gi, '')
          .replace(/\[\/?(?:b|i|u|s|quote|code|list|\*|center|left|right|spoiler|heading[^\]]*|color[^\]]*|size[^\]]*|font[^\]]*)\]/gi, '')
          .replace(/\[url[^\]]*\]/gi, '').replace(/\[\/url\]/gi, '')
          .replace(/\[(\*|\-)\]/g, '•')
          .replace(/\[[^\]\n]{1,36}\]/g, ''))
          .replace(/\n{3,}/g, '\n\n');
        const fmtNB = n => { n = Number(n) || 0; if (!n) return '—'; if (n < 1024) return n + ' B'; const u2 = ['KB', 'MB', 'GB']; let i = -1; do { n /= 1024; i++; } while (n >= 1024 && i < u2.length - 1); return n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2) + ' ' + u2[i]; };
        const fmtNNum = n => { n = Number(n) || 0; if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M'; if (n >= 1e4) return (n / 1e3).toFixed(1) + 'k'; return String(n); };
        const nCss = `*{box-sizing:border-box}html{color-scheme:dark}html,body{margin:0;background:#0b0d13;color:#dfe3f0}::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-track{background:#0b0d13}::-webkit-scrollbar-thumb{background:#2a3246;border-radius:99px;border:2px solid #0b0d13}body{font:14px/1.7 system-ui,-apple-system,"Segoe UI","Microsoft YaHei",sans-serif;padding:24px 26px 56px}a{color:#8eb8ff;text-decoration:none}a:hover{text-decoration:underline}img{max-width:100%}code{background:#171a25;border:1px solid #252a3a;border-radius:5px;padding:1px 6px;color:#ffd27d}.nx-wrap{max-width:1040px;margin:0 auto}.nx-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:#8f96ad;margin-bottom:14px}.nx-top .nx-tag{padding:2px 8px;border-radius:99px;background:#171c2b;border:1px solid #283047;color:#aeb9d8}.nx-hero{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:22px;align-items:start;padding:20px;border-radius:18px;background:linear-gradient(150deg,#151a28,#10131d 72%);border:1px solid #242b3f}.nx-hero h1{font-size:25px;line-height:1.25;margin:0 0 6px;color:#fff}.nx-author{color:#9ca4bd;font-size:12.5px;margin-bottom:12px}.nx-sub{color:#cdd4e8;margin:0 0 14px}.nx-badges{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0 0}.nx-badge{padding:3px 9px;border-radius:99px;background:#1b2234;border:1px solid #2b3550;font-size:11.5px;color:#b7c3e4}.nx-badge.ok{background:#11251f;border-color:#1f4a3a;color:#86e2ba}.nx-pic{border-radius:14px;overflow:hidden;background:#07090e;border:1px solid #283149;min-height:150px;display:flex;align-items:center;justify-content:center}.nx-pic img{display:block;width:100%;height:auto;max-height:300px;object-fit:cover}.nx-sec{margin-top:20px;padding:18px 20px;border-radius:16px;background:#111520;border:1px solid #232a3c}.nx-sec h2{font-size:16px;margin:0 0 12px;color:#fff}.nx-desc{font-size:13px;line-height:1.8;color:#c8cfe2;overflow-wrap:anywhere}.nx-note{font-size:12px;color:#8f96ad;margin:0 0 12px;line-height:1.7}.nx-files{display:flex;flex-direction:column;gap:8px}.nx-file{padding:11px 12px;border-radius:12px;background:#161b28;border:1px solid #262e43}.nx-file-head{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.nx-file-name{font-weight:650;color:#f2f5ff;font-size:13.5px}.nx-file-meta{font-size:11.5px;color:#8f96ad;margin-top:4px}.nx-file-desc{font-size:12px;color:#aab3ca;margin-top:5px}.nx-file-actions{margin-top:8px}.nx-btn{display:inline-flex;align-items:center;gap:5px;padding:6px 11px;border-radius:8px;border:1px solid #35527d;background:#172a44;color:#a9d2ff;font:inherit;font-size:12px;cursor:pointer}.nx-btn:hover{background:#1d3557}.nx-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(235px,1fr));gap:12px}.nx-card{display:block;border-radius:14px;background:#141927;border:1px solid #252d42;overflow:hidden;color:inherit}.nx-card:hover{border-color:#3c5684;text-decoration:none}.nx-card img{display:block;width:100%;height:132px;object-fit:cover;background:#090c13}.nx-card .nx-card-body{display:block;padding:10px 11px}.nx-card b{display:block;color:#eef2ff;font-size:13px;line-height:1.45;margin-bottom:4px}.nx-card p{margin:0;color:#9da6bf;font-size:11.5px;line-height:1.55;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.nx-card small{display:block;margin-top:7px;color:#7f8aa6;font-size:11px}.nx-empty{padding:24px;text-align:center;color:#9aa4be}.nx-pic,.nx-card img{background-image:linear-gradient(100deg,#0a0d15 30%,#182033 50%,#0a0d15 70%);background-size:200% 100%;animation:nxLoad 1.4s linear infinite}@keyframes nxLoad{from{background-position:200% 0}to{background-position:-200% 0}}@media(max-width:760px){.nx-hero{grid-template-columns:1fr}.nx-pic{order:-1}}`;
        const nScript = `<script>(function(){document.addEventListener('click',function(e){var el=e.target&&e.target.closest?e.target.closest('[data-href]'):null;if(!el)return;e.preventDefault();var url=el.getAttribute('data-href');if(!url)return;try{parent.postMessage({type:el.getAttribute('data-ext')==='1'?'vi-browser-external':'vi-browser-nav',url:url},'*')}catch(_){}},true);document.addEventListener('DOMContentLoaded',function(){try{parent.postMessage({type:'vi-browser-ready'},'*')}catch(_){}});})();</script>`;
        let nTitle = 'Nexus Mods';
        let nBody = '';
        try {
          const seg = u.pathname.split('/').filter(Boolean);
          let nDomain = '', nModId = '', nList = false;
          if (seg[0] === 'games' && seg[1]) {
            nDomain = seg[1]; if (seg[2] === 'mods' && /^\d+$/.test(seg[3] || '')) nModId = seg[3]; else if (seg[2] === 'mods') nList = true;
          } else if (seg[0]) {
            nDomain = seg[0]; if (seg[1] === 'mods' && /^\d+$/.test(seg[2] || '')) nModId = seg[2]; else if (seg[1] === 'mods') nList = true;
          }
          if (nModId && /^[a-z0-9_-]+$/i.test(nDomain)) {
            const det = await NEXUS.fetchModDetail(nDomain, nModId, { timeoutMs: 15000 });
            if (!det) {
              nTitle = 'Nexus Mod 未找到';
              nBody = `<div class="nx-sec nx-empty"><h2>没有找到这个 Mod</h2><p>可能已被作者删除或转为隐藏。可以回到 ${nDomain} 的 Mod 列表继续浏览。</p><p><button class="nx-btn" data-href="https://www.nexusmods.com/${att(nDomain)}/mods/">查看 ${att(nDomain)} 的 Mod 列表</button></p></div>`;
            } else {
              const m = det.mod; const img = /^https?:\/\//i.test(m.pictureUrl || '') ? m.pictureUrl : (m.thumbnailUrl || '');
              nTitle = (m.name || ('Mod #' + m.modId)) + ' · Nexus Mods';
              const desc = cleanNexusText(m.description || m.summary || '作者暂未填写详细介绍。');
              const fileOrder = (det.files || []).slice().sort((a, b) => Number(!!b.primary) - Number(!!a.primary) || String(b.date || '').localeCompare(String(a.date || '')));
              const fileHtml = fileOrder.length ? fileOrder.map(f => {
                const extUrl = det.url + '?tab=files&file_id=' + encodeURIComponent(String(f.fileId || '')) + '&nmm=1';
                return `<div class="nx-file"><div class="nx-file-head"><span class="nx-file-name">${escHtml(f.name || '未命名文件')}</span>${f.primary ? '<span class="nx-badge ok">主文件</span>' : ''}${f.version ? `<span class="nx-badge">v${escHtml(String(f.version).replace(/^v/i, ''))}</span>` : ''}${f.scannedV2 === 'VERIFIED' ? '<span class="nx-badge ok">已通过安全扫描</span>' : ''}</div><div class="nx-file-meta">${escHtml(f.category || '文件')} · ${fmtNB(f.sizeInBytes || 0)}${f.totalDownloads ? ' · ' + fmtNNum(f.totalDownloads) + ' 次下载' : ''}${f.date ? ' · ' + escHtml(String(f.date).slice(0, 10)) : ''}</div>${f.description ? `<div class="nx-file-desc">${cleanNexusText(f.description).replace(/\n/g, ' ')}</div>` : ''}<div class="nx-file-actions"><button class="nx-btn" data-ext="1" data-href="${att(extUrl)}">在系统浏览器打开 / 下载</button></div></div>`;
              }).join('') : '<div class="nx-empty">这个 Mod 暂无可公开列出的文件。</div>';
              nBody = `<div class="nx-top"><span class="nx-tag">Nexus Mods</span><span>${escHtml(det.gameName || det.domain)}</span><span>·</span><button class="nx-btn" data-href="https://www.nexusmods.com/${att(det.domain)}/mods/">返回 Mod 列表</button></div>
                <div class="nx-hero"><div><h1>${escHtml(m.name || ('Mod #' + m.modId))}</h1><div class="nx-author">作者 ${escHtml(m.author || '未知')}${m.updatedAt ? ' · 更新于 ' + escHtml(String(m.updatedAt).slice(0, 10)) : ''}</div>${m.summary ? `<p class="nx-sub">${cleanNexusText(m.summary).replace(/\n/g, ' ')}</p>` : ''}<div class="nx-badges">${m.version ? `<span class="nx-badge">版本 ${escHtml(m.version)}</span>` : ''}${m.category ? `<span class="nx-badge">${escHtml(m.category)}</span>` : ''}<span class="nx-badge">${fmtNNum(m.downloads)} 下载</span><span class="nx-badge">${fmtNNum(m.endorsements)} 点赞</span>${m.fileSize ? `<span class="nx-badge">${fmtNB(m.fileSize)}</span>` : ''}</div></div>${img ? `<div class="nx-pic"><img src="${att(img)}" alt="${att(m.name || 'Mod 预览图')}" referrerpolicy="no-referrer"></div>` : ''}</div>
                <div class="nx-sec"><h2>Mod 介绍</h2><div class="nx-desc">${desc.replace(/\n/g, '<br>')}</div></div>
                <div class="nx-sec"><h2>文件（${fileOrder.length}）</h2><p class="nx-note">Nexus 的下载按钮需要登录账号；点下方按钮在系统浏览器打开对应文件页，下载后把压缩包拖进 XI MOD 即可导入。</p><div class="nx-files">${fileHtml}</div></div>`;
            }
          } else if (nList && /^[a-z0-9_-]+$/i.test(nDomain)) {
            const lst = await NEXUS.fetchGameModList(nDomain, { count: 24 });
            nTitle = (lst && lst.gameName ? lst.gameName : nDomain) + ' · Nexus Mods';
            if (!lst) {
              nBody = `<div class="nx-sec nx-empty"><h2>没有找到这个游戏分区</h2><p>请检查链接里的游戏域名是否正确。</p></div>`;
            } else {
              const cards = lst.nodes.length ? lst.nodes.map(x => {
                const mid = Number(x.modId); const cover = /^https?:/i.test(x.thumbnailUrl || x.pictureUrl || '') ? (x.thumbnailUrl || x.pictureUrl) : '';
                return `<a class="nx-card" data-href="https://www.nexusmods.com/${att(lst.domain)}/mods/${mid}" href="https://www.nexusmods.com/${att(lst.domain)}/mods/${mid}">${cover ? `<img src="${att(cover)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : ''}<span class="nx-card-body"><b>${escHtml(x.name || ('Mod #' + mid))}</b><p>${escHtml(x.summary || '')}</p><small>${escHtml(x.author || '未知作者')} · ${fmtNNum(x.downloads)} 下载 · ${fmtNNum(x.endorsements)} 点赞</small></span></a>`;
              }).join('') : '<div class="nx-empty">这个分区暂时没有可公开列出的 Mod。</div>';
              nBody = `<div class="nx-top"><span class="nx-tag">Nexus Mods</span><span>${escHtml(lst.gameName || lst.domain)}</span><span>·</span><span>共 ${fmtNNum(lst.total)} 个 Mod，这里显示前 ${lst.nodes.length} 个热门条目</span></div><div class="nx-list">${cards}</div>`;
            }
          } else {
            nTitle = 'Nexus Mods';
            nBody = `<div class="nx-sec nx-empty"><h2>Nexus 网页受访问保护</h2><p>内置浏览器目前支持 Nexus 的 Mod 详情页和游戏 Mod 列表。当前链接不是这两种页面，可以点顶部右侧「在系统浏览器打开」查看完整页面。</p></div>`;
          }
        } catch (e) {
          nTitle = 'Nexus 加载失败';
          nBody = `<div class="nx-sec nx-empty"><h2>暂时无法读取 Nexus 数据</h2><p>${escHtml((e && e.message) || String(e))}</p><p>可以点顶部右侧「在系统浏览器打开」查看原始页面。</p></div>`;
        }
        const nHtml = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escHtml(nTitle)}</title><style>${nCss}</style></head><body><div class="nx-wrap">${nBody}</div>${nScript}</body></html>`;
        WEBVIEW_CACHE.set(cacheKey, { t: Date.now(), html: nHtml });
        if (WEBVIEW_CACHE.size > 30) WEBVIEW_CACHE.delete(WEBVIEW_CACHE.keys().next().value);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-VI-Browser': 'nexus-native', 'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
        res.end(nHtml); return true;
      }
      const cachedPage = WEBVIEW_CACHE.get(u.href);
      if (cachedPage && Date.now() - cachedPage.t < 10 * 60 * 1000) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-VI-Browser': '1', 'X-VI-Browser-Cache': 'hit', 'Content-Security-Policy': 'sandbox allow-scripts allow-forms allow-popups; default-src https: http: data: blob:; script-src https: http: \'unsafe-inline\' \'unsafe-eval\'; style-src https: http: \'unsafe-inline\'; img-src https: http: data: blob:; font-src https: http: data:; connect-src \'none\'; frame-ancestors \'self\'', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
        res.end(cachedPage.html); return true;
      }
      try {
        /* 有的站点（例如 git.gtahub.st）会先回响应头、正文却挂起；有的对带浏览器 UA 的请求直接不响应。
           因此把“响应头 + 正文”一起放进同一个超时里：先默认请求头（8s），失败再用浏览器头重试（12s）。 */
        const tryFetch = async (headers, ms) => {
          const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), ms);
          try {
            const got = await publicFetch(u.href, { signal: ctrl.signal, ...(headers ? { headers } : {}) });
            const r = got.r;
            const buf = Buffer.from(await r.arrayBuffer());
            return { r, finalUrl: got.finalUrl, text: buf.toString('utf8') };
          } catch { return null; }
          finally { clearTimeout(timer); }
        };
        let got = await tryFetch(null, 8000);
        if (!got || !got.r.ok) {
          const got2 = await tryFetch({ 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', 'Accept': 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5', 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.7' }, 12000);
          if (got2 && got2.r.ok) got = got2;
        }
        if (!got) { htmlErr('来源站响应超时或无法连接', u.href); return true; }
        const r = got.r;
        if (!r.ok) { htmlErr('来源站返回 HTTP ' + r.status, u.href); return true; }
        const ct = String(r.headers.get('content-type') || '');
        if (!/html|text\/plain|xml/i.test(ct)) { htmlErr('该链接不是网页（' + (ct || '未知类型') + '），请用系统浏览器或内置下载器处理', u.href); return true; }
        let text = got.text;
        if (text.length > 3.2 * 1024 * 1024) text = text.slice(0, 3.2 * 1024 * 1024);
        const finalUrl = got.finalUrl || u.href;
        /* GTA Hub 归档站的样式表与前端脚本会挂起，导致 iframe 渲染阻塞成白屏：对该站启用轻量阅读模式（保留真实正文与链接，移除阻塞资源） */
        if (/(^|\.)git\.gtahub\.st$/i.test(host)) {
          text = text.replace(/<link[^>]+rel=["'][^"']*stylesheet[^"']*["'][^>]*>/gi, '')
            .replace(/<script[\s\S]*?<\/script>/gi, '')
            .replace(/<link[^>]+rel=["'][^"']*(preload|prefetch|modulepreload)[^"']*["'][^>]*>/gi, '')
            .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
          const readerCss = `<style>html,body{background:#0c0d14!important;color:#d7d9e6!important;margin:0!important}body{padding:26px 32px 70px!important;font:14px/1.8 system-ui,"Microsoft YaHei",sans-serif!important;max-width:1040px;margin:0 auto!important}header,nav,footer,.ui.navbar,.ui.secondary-nav,.ui.menu,.ui.search,.gt-announce,noscript,svg,input,button,select{display:none!important}a{color:#8fb8ff!important;display:inline-block;margin:2px 8px 2px 0;text-decoration:none}a:hover{text-decoration:underline}img{max-width:100%!important;height:auto!important}pre,code{white-space:pre-wrap!important;background:#151824!important;color:#e7e9f3!important;border-radius:6px}header,nav,footer,.ui.navbar,.ui.page{background:transparent!important;border-color:#232739!important;color:#d7d9e6!important}h1,h2,h3,h4{color:#fff!important;margin-top:20px!important}ul,ol{padding-left:20px!important}li{margin:5px 0!important}.ui.label,.ui.basic.label{background:#1a1f31!important;color:#bfc6e0!important;border-radius:99px;padding:2px 8px;margin-right:6px}</style>`;
          if (/<\/head>/i.test(text)) text = text.replace(/<\/head>/i, readerCss + '</head>'); else text = readerCss + text;
        }
        text = text.replace(/<base[^>]*>/gi, '');
        const baseTag = `<base href="${escHtml(finalUrl)}"><meta name="referrer" content="no-referrer">`;
        if (/<head[^>]*>/i.test(text)) text = text.replace(/<head[^>]*>/i, m => m + baseTag); else text = baseTag + text;
        const linkScript = `<script>(function(){document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a'):null;if(a&&a.href){e.preventDefault();try{parent.postMessage({type:'vi-browser-nav',url:a.href},'*')}catch(_){}}},true);})();</script><script>document.addEventListener('DOMContentLoaded',function(){try{parent.postMessage({type:'vi-browser-ready'},'*')}catch(_){}});</script>`;
        if (/<\/body>/i.test(text)) text = text.replace(/<\/body>/i, linkScript + '</body>'); else text += linkScript;
        WEBVIEW_CACHE.set(u.href, { t: Date.now(), html: text });
        if (WEBVIEW_CACHE.size > 30) WEBVIEW_CACHE.delete(WEBVIEW_CACHE.keys().next().value);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-VI-Browser': '1', 'Content-Security-Policy': 'sandbox allow-scripts allow-forms allow-popups; default-src https: http: data: blob:; script-src https: http: \'unsafe-inline\' \'unsafe-eval\'; style-src https: http: \'unsafe-inline\'; img-src https: http: data: blob:; font-src https: http: data:; connect-src \'none\'; frame-ancestors \'self\'', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
        res.end(text); return true;
      } catch (e) { htmlErr('加载失败：' + (e && e.name === 'AbortError' ? '请求超时' : (e.message || String(e))), u.href); return true; }
    }
    /* ---------- 全站 Mod 目录同步（Nexus / Modrinth / Thunderstore / GameBanana / GitHub / CurseForge / ModDB / mod.io / Steam） ---------- */
    if (m === 'GET' && pathname === '/api/v2/catalog/sync/status') {
      const st = SYNC.statusSummary();
      // 一并返回每款游戏的匹配目标与缓存数，便于前端按游戏展示来源矩阵
      const matrix = {}; try { for (const g of allGameDefs()) matrix[g.id] = SYNC.publicMatrix(g.id); } catch {}
      return sendJson(res, 200, Object.assign({}, st, { matrix }));
    }
    if (m === 'POST' && pathname === '/api/v2/catalog/sync/start') {
      const body = await readBody(req);
      if (body && body.all) {
        const r = SYNC.queueAll({ force: !!body.force });
        return sendJson(res, 200, Object.assign({ ok: true }, r));
      }
      const gameId = String(body.gameId || '').trim();
      if (!gameId) return sendErr(400, new Error('缺少 gameId'));
      if (!allGameDefs().some(g => g.id === gameId)) return sendErr(404, new Error('游戏不在库中：' + gameId));
      const sources = Array.isArray(body.sources) && body.sources.length ? body.sources.filter(s => SYNC.ADAPTERS[s]) : (body.source && SYNC.ADAPTERS[body.source] ? [body.source] : []);
      if (body.wait) {
        const r = await SYNC.syncGameNow(gameId, { sources, force: !!body.force, maxItems: Number(body.maxItems) || 0 });
        LCAT.invalidate();
        return sendJson(res, 200, r);
      }
      const r = SYNC.startAsync(gameId, { sources, force: !!body.force, maxItems: Number(body.maxItems) || 0 });
      return sendJson(res, 200, r);
    }
    if (m === 'POST' && pathname === '/api/v2/catalog/sync/cancel') {
      return sendJson(res, 200, SYNC.cancelAll());
    }
    if (m === 'POST' && pathname === '/api/v2/catalog/sync/reset') {
      const body = await readBody(req);
      if (!body || !body.gameId || !body.source) return sendErr(400, new Error('缺少 gameId / source'));
      const r = SYNC.resetJob(String(body.gameId), String(body.source));
      LCAT.invalidate(); return sendJson(res, 200, r);
    }
    /* 2.3.1：同步中心 —— 单来源暂停/恢复与限速、缓存统计/压缩、离线目录包 */
    if (m === 'POST' && pathname === '/api/v2/catalog/sync/control') {
      try { const body = await readBody(req); const r = SYNC.setSourceControl(String(body.source || ''), { paused: pObj(body, 'paused') ? !!body.paused : undefined, rateMs: pObj(body, 'rateMs') ? body.rateMs : undefined, concurrency: pObj(body, 'concurrency') ? body.concurrency : undefined }); return sendJson(res, 200, r); }
      catch (e) { return sendErr(400, e); }
    }
    if (m === 'GET' && pathname === '/api/v2/catalog/sync/maintenance') return sendJson(res, 200, SYNC.maintenanceStats());
    if (m === 'POST' && pathname === '/api/v2/catalog/sync/compact') {
      try { const r = SYNC.compactCache(); LCAT.invalidate(); return sendJson(res, 200, r); } catch (e) { return sendErr(500, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/catalog/sync/hot/rebuild') {
      try { const idx = SYNC.ensureHotIndex(true); LCAT.invalidate(); return sendJson(res, 200, { ok: true, rev: idx.rev, total: idx.total, hot: Object.values(idx.games || {}).reduce((s, x) => s + (x.hot || 0), 0), builtAt: idx.builtAt }); } catch (e) { return sendErr(500, e); }
    }
    if (m === 'GET' && pathname === '/api/v2/catalog/sync/offline') return sendJson(res, 200, { ok: true, files: SYNC.offlineList() });
    if (m === 'GET' && pathname === '/api/v2/catalog/sync/offline/download') {
      const name = path.basename(String(searchParams.get('name') || ''));
      if (!/\.jsonl\.gz$/.test(name)) return sendErr(400, new Error('无效的离线包文件名'));
      const file = path.join(SYNC._path, 'offline', name);
      if (!fs.existsSync(file)) return sendErr(404, new Error('离线包不存在：' + name));
      try {
        const st = fs.statSync(file);
        res.writeHead(200, { 'Content-Type': 'application/gzip', 'Content-Disposition': `attachment; filename="${name}"`, 'Content-Length': st.size, 'Cache-Control': 'no-store' });
        fs.createReadStream(file).pipe(res); return true;
      } catch (e) { return sendErr(500, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/catalog/sync/offline/upload') {
      try {
        const name = path.basename(String(searchParams.get('name') || 'catalog.jsonl.gz')).replace(/[^A-Za-z0-9_.-]/g, '_');
        if (!/\.jsonl\.gz$/.test(name)) return sendErr(400, new Error('仅支持 .jsonl.gz 离线目录包'));
        const dir = path.join(SYNC._path, 'offline'); fs.mkdirSync(dir, { recursive: true });
        const dest = path.join(dir, name); const tmp = dest + '.part';
        const MAX = 700 * 1024 * 1024; let size = 0; let tooBig = false;
        await new Promise((resolve, reject) => {
          const ws = fs.createWriteStream(tmp);
          req.on('data', c => { size += c.length; if (size > MAX) { tooBig = true; req.destroy(); try { ws.destroy(); } catch {} reject(new Error('离线包超过 700MB 上限')); } });
          req.on('error', reject); ws.on('error', reject); ws.on('finish', resolve); req.pipe(ws);
        });
        if (tooBig) { try { fs.unlinkSync(tmp); } catch {} return sendErr(413, new Error('离线包超过 700MB 上限')); }
        fs.renameSync(tmp, dest);
        const r = await SYNC.importOfflinePackage(name); LCAT.invalidate(); return sendJson(res, 200, r);
      } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/catalog/sync/offline/export') {
      try { const r = await SYNC.exportOfflinePackage(); LCAT.invalidate(); return sendJson(res, 200, r); } catch (e) { return sendErr(500, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/catalog/sync/offline/import') {
      try { const body = await readBody(req); const r = await SYNC.importOfflinePackage(String(body.name || '')); LCAT.invalidate(); return sendJson(res, 200, r); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'GET' && pathname === '/api/v2/recommend') {
      let installedNames = [];
      try { const lib = await getGtaLibraryCached(); installedNames = (lib.items || lib.mods || []).map(m => m.name || m.title || '').filter(Boolean); } catch {}
      const rawQ = searchParams.get('q') || '';
      const tr = await SEARCH_TRANS.translateSearchQuery(rawQ);
      const qTranslated = (tr && tr.translated) ? tr.translated : rawQ;
      const source = String(searchParams.get('source') || 'all').toLowerCase();
      const page = Math.max(1, Number(searchParams.get('page')) || 1);
      const pageSize = Math.max(12, Math.min(120, Number(searchParams.get('pageSize')) || 48));
      const sort = searchParams.get('sort') || 'hot';
      const gameParam = searchParams.get('game') || '';
      const result = PLUS.queryLibrary({
        q: qTranslated, searchTranslation: tr, game: gameParam, source,
        group: searchParams.get('group') || 'all', tag: searchParams.get('tag') || 'all',
        category: searchParams.get('category') || 'all', section: searchParams.get('section') || 'all',
        sort, page: String(page), pageSize: String(pageSize),
        favorite: searchParams.get('favorite') || '', installed: searchParams.get('installed') || '', installedNames,
        cover: searchParams.get('cover') || '', direct: searchParams.get('direct') || '',
      });
      // 3DM MOD站 / Modrinth 实时搜索：选中对应来源时直接查线上；全部来源且有关键词时置顶补充
      const sourceOnlyLive = source === '3dm' || source === 'modrinth';
      const liveWanted = [];
      if (source === '3dm') liveWanted.push('3dm');
      if (source === 'modrinth') liveWanted.push('modrinth');
      if (source === 'all' && page === 1 && rawQ.trim()) liveWanted.push('3dm', 'modrinth');
      if (sourceOnlyLive || liveWanted.length) {
        const showAdult = !!getSettings().showAdult18;
        const favSet = new Set(result.favorites || []);
        const instKeys = installedNames.map(PLUS.normKey).filter(Boolean);
        const liveItems = []; const liveSources = []; const liveNotes = [];
        let sourceOnlyTotal = 0, sourceOnlyHasMore = false;
        try {
          if (liveWanted.includes('3dm')) {
            const gameDef = gameParam ? allGameDefs().find(g => g.id === gameParam) : null;
            const gameFor3dm = gameParam ? (gameDef || { id: gameParam, name: gameParam, short: gameParam }) : null;
            const gids3 = gameFor3dm ? await TDM.resolveGameIds(gameFor3dm) : null;
            if (Array.isArray(gids3) && !gids3.length) {
              const gn = (gameDef && (gameDef.short || gameDef.name)) || gameParam;
              liveSources.push({ site: '3dm', name: TDM.SOURCE_LABEL, ok: true, count: 0, total: 0, note: '3DM 没有该游戏分区' });
              result.liveHint = '3DM MOD站没有「' + gn + '」分区，已自动过滤，不会把其它游戏的 Mod 混进来。';
            } else {
              const q3 = /[\u3400-\u9fff]/.test(rawQ) ? rawQ : (qTranslated || rawQ);
              const p3 = source === '3dm' ? page : 1;
              const ps3 = source === '3dm' ? pageSize : 20;
              const r3 = await TDM.search(q3, { page: p3, pageSize: ps3, sort: sort === 'new' ? 'new' : 'relevance', ...(gids3 ? { gameIds: gids3 } : {}) });
              let arr3 = (r3.items || []).filter(it => showAdult || !it.adult);
              if (source === '3dm') { sourceOnlyTotal = Number(r3.total) || arr3.length; sourceOnlyHasMore = p3 * ps3 < sourceOnlyTotal; }
              arr3.forEach(it => liveItems.push(Object.assign({}, it, { live: true })));
              liveSources.push({ site: '3dm', name: TDM.SOURCE_LABEL, ok: true, count: arr3.length, total: r3.total || arr3.length });
            }
          }
        } catch (e) { liveNotes.push('3dm: ' + String(e && e.message || e)); liveSources.push({ site: '3dm', name: TDM.SOURCE_LABEL, ok: false, count: 0, error: String(e && e.message || e) }); }
        try {
          if (liveWanted.includes('modrinth')) {
            if (gameParam && gameParam !== 'minecraft') {
              const gn = (allGameDefs().find(g => g.id === gameParam) || {}).short || gameParam;
              result.liveHint = result.liveHint || ('Modrinth 主要面向 Minecraft，没有「' + gn + '」分区，已自动过滤。');
              liveSources.push({ site: 'modrinth', name: MRD.SOURCE_LABEL, ok: true, count: 0, total: 0, note: 'Modrinth 没有该游戏分区' });
            } else {
              const rmr = await MRD.search(qTranslated || rawQ, {
                limit: source === 'modrinth' ? pageSize : 20,
                offset: source === 'modrinth' ? (page - 1) * pageSize : 0,
                sort: rawQ.trim() ? (sort === 'new' ? 'new' : 'relevance') : 'downloads',
              });
              let arrM = rmr.items || [];
              if (source === 'modrinth') { sourceOnlyTotal = Number(rmr.total) || arrM.length; sourceOnlyHasMore = (page * pageSize) < sourceOnlyTotal; }
              arrM.forEach(it => liveItems.push(Object.assign({}, it, { live: true })));
              liveSources.push({ site: 'modrinth', name: MRD.SOURCE_LABEL, ok: true, count: arrM.length, total: rmr.total || arrM.length });
            }
          }
        } catch (e) { liveNotes.push('modrinth: ' + String(e && e.message || e)); liveSources.push({ site: 'modrinth', name: MRD.SOURCE_LABEL, ok: false, count: 0, error: String(e && e.message || e) }); }
        const decorated = liveItems.map(it => PLUS.decorateItem(it, favSet, instKeys));
        if (sourceOnlyLive) {
          result.items = decorated.slice(0, pageSize);
          result.total = sourceOnlyTotal || decorated.length;
          result.page = page; result.pageSize = pageSize;
          result.hasMore = sourceOnlyHasMore;
          result.facets = result.facets || {};
          result.facets.sources = { [source]: sourceOnlyTotal || decorated.length };
          result.notice = decorated.length ? '' : 'NO_MATCH';
        } else if (decorated.length) {
          const seen = new Set(result.items.map(x => x.id));
          const extra = decorated.filter(x => x && x.id && !seen.has(x.id));
          result.items = extra.concat(result.items).slice(0, Math.max(pageSize, 48));
          result.total = (Number(result.total) || 0) + extra.length;
        }
        result.liveCount = decorated.length; result.liveSources = liveSources; result.liveNotes = liveNotes; result.liveAt = nowIso();
      }
      if (searchParams.get('live') === '1' && result.page === 1 && (!result.game || result.game === 'gta6') && (!result.group || result.group === 'all') && (!result.tag || result.tag === 'all')) {
        const liveExtra = []; const liveNotes = [];
        for (const src of ['github', 'web']) {
          try {
            const live = await CAT.queryCatalogLive({ q: result.query, category: result.category || 'all', sort: result.sort === 'name' ? 'name' : (result.sort === 'new' ? 'new' : 'hot'), page: 1, pageSize: 12, source: src });
            (live.items || []).forEach(it => liveExtra.push({ ...it, live: true }));
            if (live.notice) liveNotes.push(live.notice);
          } catch (e) { liveNotes.push(src + ': ' + (e.message || e)); }
        }
        const seen = new Set(result.items.map(x => x.id));
        const favSet = new Set(result.favorites);
        const instKeys = installedNames.map(PLUS.normKey).filter(Boolean);
        const extra = liveExtra.filter(x => x && x.id && !seen.has(x.id)).slice(0, 12).map(x => PLUS.decorateItem(x, favSet, instKeys));
        result.items = result.items.concat(extra); result.liveCount = (result.liveCount || 0) + extra.length; result.liveNotes = (result.liveNotes || []).concat(liveNotes); result.liveAt = nowIso();
      }
      result.originalQuery = rawQ; result.searchTranslation = tr;
      return sendJson(res, 200, result);
    }
    if (m === 'GET' && pathname === '/api/v2/recommend/detail') {
      const id = searchParams.get('id') || '';
      let raw = PLUS.findCatalogItem(id);
      let tdmDetail = null, mrdDetail = null;
      if (!raw && /^3dm:/i.test(id)) {
        try { raw = await TDM.fetchItemDetail(id.slice(4)); tdmDetail = raw._detail || null; if (raw._detail) delete raw._detail; }
        catch (e) { return sendErr(404, new Error('3DM 详情读取失败：' + (e && e.message || e))); }
      } else if (!raw && /^modrinth:/i.test(id)) {
        try { const d = await MRD.fetchItemDetail(id); raw = d.item; mrdDetail = d.detail; }
        catch (e) { return sendErr(404, new Error('Modrinth 详情读取失败：' + (e && e.message || e))); }
      }
      if (!raw) return sendErr(404, new Error('库里找不到这个 Mod'));
      const gameId = raw.gameId || ((raw.source === '3dm' || raw.source === 'modrinth') ? '' : 'gta6');
      let installedNames = []; try {
        if (gameId === 'gta6') { const lib = await getGtaLibraryCached(); installedNames = (lib.items || lib.mods || []).map(m => m.name || m.title || '').filter(Boolean); }
        else { const gm = await getGameMods(gameId); installedNames = (gm.mods || []).map(m => m.name || m.title || '').filter(Boolean); }
      } catch {}
      const favSet = new Set(PLUS.loadFavorites()); const instKeys = installedNames.map(PLUS.normKey).filter(Boolean);
      const item = PLUS.decorateItem(raw, favSet, instKeys);
      const cat = CAT.loadCatalog(); const all = Array.isArray(cat.items) ? cat.items : [];
      const pool = gameId === 'gta6' ? all : LCAT.gameItems(gameId);
      const related = pool.filter(x => x.id !== raw.id).map(x => PLUS.decorateItem(x, favSet, instKeys)).filter(x => x.catGroup === item.catGroup || (x.author && raw.author && x.author === raw.author)).slice(0, 8);
      const tagSet = new Set((raw.catTags || raw.tags || []).map(x => String(x).toLowerCase()));
      const authorKey = String(raw.author || '').trim().toLowerCase();
      const similar = pool.filter(x => x.id !== raw.id).map(x => {
        const v = PLUS.decorateItem(x, favSet, instKeys); let sc = 0; const reasons = [];
        if (x.catGroup && raw.catGroup && x.catGroup === raw.catGroup) { sc += 3; reasons.push('同分类'); }
        if (authorKey && String(x.author || '').trim().toLowerCase() === authorKey) { sc += 4; reasons.push('同作者'); }
        const ov = (x.catTags || x.tags || []).map(t => String(t).toLowerCase()).filter(t => tagSet.has(t));
        if (ov.length) { sc += Math.min(4, ov.length * 2); reasons.push('同标签：' + ov.slice(0, 2).join(' / ')); }
        if (raw.gameId && x.gameId === raw.gameId) sc += 1;
        return { ...v, _simScore: sc, _simReason: reasons.join(' · ') || '同游戏热门' };
      }).filter(x => x._simScore > 0).sort((a, b) => b._simScore - a._simScore || (Number(b.downloads) || Number(b.stars) || 0) - (Number(a.downloads) || Number(a.stars) || 0)).slice(0, 8);
      let prereqs = []; try { const pre = await getPrereqs(gameId); prereqs = (pre.items || []).filter(i => i.group === 'dependency' && i.required !== 'none').slice(0, 10).map(i => ({ id: i.id, name: i.name || i.short || i.id, ok: !!i.ok, detail: i.detail || '', required: i.required || '', requiredLabel: i.requiredLabel || '', pill: i.pill || '' })); } catch {}
      let profileInfo = null; try { const g = await getGame(gameId); if (g && g.profile) profileInfo = { status: g.profile.status, confidence: g.profile.confidence, modDirs: (g.profile.adapter && g.profile.adapter.modDirs) || [] }; } catch {}
      let gameInfo = null; try { const gl = await getGames(); gameInfo = gl.find(x => x.id === gameId) || null; } catch {}
      if (gameInfo) gameInfo = { id: gameInfo.id, short: gameInfo.short, name: gameInfo.name, gameDir: gameInfo.gameDir, calibrated: gameInfo.calibrated, launchable: gameInfo.launchable, typeLabel: gameInfo.typeLabel, contentType: gameInfo.contentType, modSupport: gameInfo.modSupport };
      const preBad = prereqs.filter(p => !p.ok);
      const compat = {
        gameReady: !!(gameInfo && gameInfo.gameDir && isDirSafe(gameInfo.gameDir)),
        gameText: gameInfo ? (gameInfo.gameDir ? '已识别安装目录' : '未找到安装目录') : '未在游戏库中',
        launchable: !!(gameInfo && gameInfo.launchable),
        launchText: gameInfo && gameInfo.launchable ? '可启动' : '启动程序待确认',
        calibrated: !!(gameInfo && gameInfo.calibrated),
        profileText: gameInfo && gameInfo.calibrated ? '已按需精校' : '尚未精校',
        prereqs: prereqs.length,
        prereqMissing: preBad.length,
        prereqText: !prereqs.length ? '前置待检测' : (preBad.length ? '缺 ' + preBad.length + ' 个前置' : '前置齐全'),
        direct: !!(raw.directDownload && String(raw.directDownload) !== 'True' && /^https?:\/\//i.test(String(raw.directDownload))),
        installText: (raw.directDownload && String(raw.directDownload) !== 'True') ? '支持软件内直链下载导入' : '需下载压缩包后导入',
        level: (gameInfo && gameInfo.gameDir && gameInfo.launchable && !preBad.length) ? 'ok' : ((gameInfo && gameInfo.gameDir) ? 'warn' : 'error'),
      };
      let g6mDetail = null;
      if (String(raw.source || '').toLowerCase() === 'gta6mod') {
        try { g6mDetail = await G6M.fetchDetail(raw.originalId || raw.id); }
        catch (e) {
          const seed = G6M.loadSeed();
          const hit = (seed.items || []).find(x => x && x.id === raw.id) || null;
          g6mDetail = hit ? Object.assign({}, hit, { offline: true, error: String(e && e.message || e) }) : { error: String(e && e.message || e), url: raw.url || '' };
        }
      }
      if (String(raw.source || '').toLowerCase() === '3dm' && !tdmDetail) {
        try { tdmDetail = await TDM.fetchDetail(raw.originalId || String(raw.id).replace(/^3dm:/, '')); }
        catch (e) { tdmDetail = { error: String(e && e.message || e), url: raw.url || '', offline: true }; }
      }
      if (String(raw.source || '').toLowerCase() === 'modrinth' && !mrdDetail) {
        try { const d = await MRD.fetchDetail(raw.originalId || raw.id); mrdDetail = d; }
        catch (e) { mrdDetail = { error: String(e && e.message || e), url: raw.url || '', offline: true }; }
      }
      return sendJson(res, 200, { ok: true, item, related, similar, compat, prereqs, profile: profileInfo, game: gameInfo, gameId, sourceLabel: raw.sourceLabel || raw.source, gta6mod: g6mDetail, tdm: tdmDetail, modrinth: mrdDetail, fetchedAt: raw._live ? '' : (gameId === 'gta6' ? (cat.fetchedAt || '') : LCAT.liveStats().updatedAt) });
    }
    if (m === 'POST' && pathname === '/api/v2/favorites/toggle') {
      const body = await readBody(req); return sendJson(res, 200, PLUS.toggleFavorite(body.id));
    }
    if (m === 'POST' && pathname === '/api/v2/cover-prefs') {
      const body = await readBody(req); return sendJson(res, 200, PLUS.saveCoverPref(body.id, body));
    }
    if (m === 'POST' && pathname === '/api/v2/game-prefs/toggle') {
      const body = await readBody(req); return sendJson(res, 200, PLUS.toggleGameFavorite(body.id));
    }
    if (m === 'POST' && pathname === '/api/v2/palettes/fix') {
      const body = await readBody(req); const g = allGameDefs().find(x => x.id === body.id); if (!g) return sendErr(404, new Error('游戏不存在'));
      return sendJson(res, 200, PLUS.savePaletteFix(g.id, g.palette));
    }
    if (m === 'GET' && pathname === '/api/v2/steam/search') {
      try { return sendJson(res, 200, await PLUS.steamSearch(searchParams.get('q') || '')); } catch (e) { return sendErr(400, e); }
    }
    /* 2.3.4 · 搜索式添加游戏：真实游戏目录 + GameBanana 公开总表 + Steam 在线搜索 */
    if (m === 'GET' && pathname === '/api/v2/games/catalog') {
      try {
        const summaries = await getCatalogSummaries(false);
        const libraryItems = buildCatalogLibraryItems(summaries);
        const result = await GAMECAT.searchCatalog({
          q: searchParams.get('q') || '', source: searchParams.get('source') || 'all', status: searchParams.get('status') || 'all',
          genre: searchParams.get('genre') || '', sort: searchParams.get('sort') || 'smart', page: searchParams.get('page') || 1,
        }, { libraryItems, sourceTotals: GAMECAT.sourceTotalsFor(libraryItems), steamSearch: PLUS.onlineGameSearch });
        return sendJson(res, 200, result);
      } catch (e) { return sendErr(400, e); }
    }
    if (m === 'GET' && pathname === '/api/v2/steam/install-dir') {
      try { const dir = await GAMECAT.findSteamInstallDir(searchParams.get('appid') || ''); return sendJson(res, 200, { ok: true, dir: dir || '' }); }
      catch (e) { return sendJson(res, 200, { ok: true, dir: '' }); }
    }
    if (m === 'POST' && pathname === '/api/v2/img-cache/clear') {
      const r = clearCache(); return sendJson(res, 200, { ok: true, ...r, imgCache: PLUS.imgCacheStats() });
    }
    if (m === 'GET' && pathname === '/api/v2/games') return sendJson(res, 200, { ok: true, games: await getGames({ force: true }) });
    if (m === 'GET' && pathname === '/api/v2/games/active') return sendJson(res, 200, { ok: true, games: await getGames({ force: true }) });
    if (m === 'GET' && pathname === '/api/v2/games/hidden') {
      const hidden = getHiddenGames();
      const map = new Map(); SEED_GAMES.forEach(g => map.set(g.id, g)); getRemoteGames().forEach(g => { if (g && g.id) map.set(g.id, g); }); getCustomGames().forEach(g => { if (g && g.id) map.set(g.id, g); });
      const arc = getRemovedArchive(); for (const [id, e] of Object.entries(arc)) if (e && e.game && !map.has(id)) map.set(id, e.game);
      return sendJson(res, 200, { ok: true, hidden: hidden.map(id => ({ id, name: (map.get(id) && (map.get(id).name || map.get(id).short)) || id, short: (map.get(id) && map.get(id).short) || '', builtin: SEED_GAMES.some(g => g.id === id), restoredKind: arc[id] ? arc[id].kind : 'builtin' })) });
    }
    if (m === 'GET' && /^\/api\/v2\/games\/[^/]+$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]);
      const g = await getGame(id); if (!g) return sendErr(404, new Error('游戏不存在'));
      return sendJson(res, 200, { ok: true, game: g, profile: profileSummary(g.profile), coverPrefs: PLUS.loadCoverPrefs()[id] || {}, coverCredit: PLUS.COVER_CREDITS[id] || null });
    }
    if (m === 'GET' && /^\/api\/v2\/games\/[^/]+\/prereqs$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]); return sendJson(res, 200, { ok: true, ...(await getPrereqs(id)) });
    }
    if (m === 'GET' && /^\/api\/v2\/games\/[^/]+\/mods$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]); return sendJson(res, 200, { ok: true, ...(await getGameMods(id)) });
    }
    if (m === 'POST' && /^\/api\/v2\/games\/[^/]+\/mods\/[^/]+\/toggle$/.test(pathname)) {
      const parts = pathname.split('/'); const gameId = decodeURIComponent(parts[4]), modId = decodeURIComponent(parts[6]); const body = await readBody(req);
      if (gameId === 'gta6') return sendErr(400, new Error('GTA6 请在旧版 API 或通过此入口由前台调用 /api/toggle'));
      return sendJson(res, 200, await toggleGenericMod(gameId, modId, !!body.enabled));
    }
    if (m === 'POST' && /^\/api\/v2\/games\/[^/]+\/calibrate$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]); const body = await readBody(req);
      const profile = await calibrateGame(id, { answers: body.answers || {}, force: !!body.force });
      return sendJson(res, 200, { ok: true, profile: profileSummary(profile), game: await getGame(id) });
    }
    if (m === 'GET' && /^\/api\/v2\/games\/[^/]+\/profile$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]); return sendJson(res, 200, { ok: true, profile: profileSummary(getProfile(id)) });
    }
    if (m === 'POST' && /^\/api\/v2\/games\/[^/]+\/launch$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]); const body = await readBody(req);
      const r = await launchGame(id, { dryRun: !!body.dryRun, mode: body.mode || 'auto' });
      return sendJson(res, 200, r);
    }
    if (m === 'GET' && /^\/api\/v2\/games\/[^/]+\/uninstall-info$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]);
      const g = await getGame(id); if (!g) return sendErr(404, new Error('游戏不存在'));
      const watch = TOOLS.launchWatchForGame(g, g.adapter || { exePath: g.exePath || '', launchPath: g.launchPath || '' }).watch;
      return sendJson(res, 200, await TOOLS.uninstallPreflight(g, { watch }));
    }
    if (m === 'POST' && /^\/api\/v2\/games\/[^/]+\/uninstall$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]); const body = await readBody(req);
      const g = await getGame(id); if (!g) return sendErr(404, new Error('游戏不存在'));
      const watch = TOOLS.launchWatchForGame(g, g.adapter || { exePath: g.exePath || '', launchPath: g.launchPath || '' }).watch;
      const r = await TOOLS.executeUninstall(g, { method: body.method || '', dryRun: !!body.dryRun, watch });
      if (r && r.ok && !body.dryRun) { try { LCAT.invalidate(); } catch {} }
      return sendJson(res, 200, r);
    }
    if (m === 'POST' && pathname === '/api/v2/playtime/sync') {
      const body = await readBody(req);
      const r = await TOOLS.syncPlaytime(readSteamCfg(), { gameId: body.gameId || '' });
      if (body.gameId) {
        const g = await getGame(String(body.gameId));
        return sendJson(res, 200, { ...r, gameId: body.gameId, game: g, playtime: g ? g.playtime : null });
      }
      return sendJson(res, 200, r);
    }
    if (m === 'GET' && /^\/api\/v2\/games\/[^/]+\/launcher-report$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]);
      if (id !== 'gta6') return sendJson(res, 200, { ok: true, notApplicable: true });
      try {
        const wantRefresh = searchParams.get('refresh') === '1';
        const gtaCfg = effectiveGtaConfig();
        const cached = PLUS.loadLauncherCache();
        const cachedDir = (cached && cached.report && ((cached.report.current && cached.report.current.loaderDir) || cached.report.loaderDir)) || '';
        const cacheMatches = !cachedDir || !gtaCfg.loaderDir || path.resolve(cachedDir) === path.resolve(gtaCfg.loaderDir);
        if (cached && cached.report && !wantRefresh && cacheMatches) {
          // 先用本地快照秒开，再在后台静默刷新，更新下次打开时的数据。
          LAUNCH.getLauncherReport(gtaCfg, { refresh: false }).then(r => PLUS.saveLauncherCache(r)).catch(() => {});
          return sendJson(res, 200, { ok: true, report: enrichLauncherReport({ ...cached.report, cachedAt: cached.savedAt || '', fromCache: true }) });
        }
        if (!cached && !wantRefresh) {
          // 首次打开先用内置榜单秒开，联网刷新放到后台，下次打开自动用最新缓存
          LAUNCH.getLauncherReport(gtaCfg, { refresh: false }).then(r => PLUS.saveLauncherCache(r)).catch(() => {});
          const snapReport = await LAUNCH.getLauncherReport(gtaCfg, { offline: true });
          return sendJson(res, 200, { ok: true, report: enrichLauncherReport(snapReport) });
        }
        const report = await LAUNCH.getLauncherReport(gtaCfg, { refresh: wantRefresh });
        PLUS.saveLauncherCache(report);
        return sendJson(res, 200, { ok: true, report: enrichLauncherReport(report) });
      } catch (e) { return sendErr(400, e); }
    }
    if (m === 'GET' && /^\/api\/v2\/games\/[^/]+\/saves$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]); return sendJson(res, 200, { ok: true, ...(await listSaves(id)) });
    }
    if (m === 'POST' && /^\/api\/v2\/games\/[^/]+\/saves\/backup$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]); const body = await readBody(req);
      return sendJson(res, 200, await backupSaves(id, { note: body.note || '', saveDir: body.saveDir || '' }));
    }
    if (m === 'POST' && /^\/api\/v2\/games\/[^/]+\/saves\/restore$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]); const body = await readBody(req);
      return sendJson(res, 200, await restoreSaves(id, body.name || ''));
    }
    if (m === 'POST' && /^\/api\/v2\/games\/[^/]+\/config$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]); const body = await readBody(req);
      return sendJson(res, 200, saveGameConfig(id, body));
    }
    if (m === 'POST' && pathname === '/api/v2/games/add') {
      const body = await readBody(req); return sendJson(res, 200, await addCustomGame(body));
    }
    if (m === 'POST' && pathname === '/api/v2/games/remove') {
      try { const body = await readBody(req); return sendJson(res, 200, removeGameFromLibrary(body.gameId || body.id || '', body)); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/games/restore') {
      try { const body = await readBody(req); const r = restoreHiddenGame(body.gameId || body.id || ''); LCAT.invalidate(); return sendJson(res, 200, r); } catch (e) { return sendErr(400, e); }
    }
    if ((m === 'POST' || m === 'GET') && pathname === '/api/v2/games/scan-local') {
      return sendJson(res, 200, await scanLocalGames());
    }
    /* ---------- Steam 同步 / 游戏进度 / 成就 ---------- */
    if (m === 'POST' && pathname === '/api/v2/steam/sync') {
      const state = PROG.scanSteamState(true);
      return sendJson(res, 200, { ok: true, scannedAt: state.scannedAt, roots: state.roots, accounts: state.accounts.map(a => ({ accountId: a.accountId, steamId64: a.steamId64 })), manifestCount: Object.keys(state.manifests).length });
    }
    if (m === 'GET' && pathname === '/api/v2/progress/overview') {
      const games = await getGames();
      const state = PROG.scanSteamState();
      const ranking = [];
      const appidByGame = {};
      for (const g of games) { const mf0 = PROG.manifestForGame(g, state); const app = (mf0 && mf0.appid) || g.steamAppId || ''; if (app) appidByGame[g.id] = String(app); }
      const achSummaries = {};
      await Promise.all(Object.entries(appidByGame).map(async ([gid, app]) => { try { achSummaries[gid] = await ACH.summaryForGame(app); } catch (e) { achSummaries[gid] = { ok: false, error: e.message || String(e) }; } }));
      for (const g of games) {
        const mf = PROG.manifestForGame(g, state);
        let modsData = { mods: [], counts: { total: 0, enabled: 0 } };
        try { modsData = await getGameMods(g.id); } catch {}
        let prereqs = null; try { prereqs = await getPrereqs(g.id); } catch {}
        let saves = null; try { saves = await listSaves(g.id); } catch {}
        /* 与单游戏进度页共用同一套 buildTasks，保证库内进度和专题页一致 */
        const model = PROG.buildTasks(g, modsData, prereqs, saves);
        const percent = model.percent;
        ranking.push({
          id: g.id, name: g.name, short: g.short || g.name, cover: g.cover, palette: g.palette, installed: g.installed, calibrated: g.calibrated,
          launchable: g.launchable, modCount: g.modCount || 0, typeLabel: g.typeLabel || '', contentType: g.contentType || '', modSupport: g.modSupport || null,
          guideCount: g.guideCount || 0, percent, done: model.done, total: model.total, level: PROG.levelFor(percent),
          steamAppId: (mf && mf.appid) || g.steamAppId || '',
          steamAchievements: achSummaries[g.id] || { ok: false, error: '该游戏没有 Steam AppID' },
          lastPlayed: (mf && mf.lastPlayed) ? new Date(mf.lastPlayed).toISOString() : '',
          sizeOnDisk: (mf && mf.sizeOnDisk) || 0,
        });
      }
      ranking.sort((a, b) => b.percent - a.percent || Number(b.installed) - Number(a.installed) || String(b.lastPlayed).localeCompare(String(a.lastPlayed)));
      const totals = { games: games.length, installed: games.filter(g => g.installed).length, calibrated: games.filter(g => g.calibrated).length, moddable: games.filter(g => !(g.modSupport && g.modSupport.level === 'none')).length, online: games.filter(g => g.contentType === 'online').length, modsCatalog: LCAT.totalCatalogCount() };
      return sendJson(res, 200, { ok: true, totals, ranking, accounts: state.accounts.map(a => ({ accountId: a.accountId, steamId64: a.steamId64 })), scannedAt: state.scannedAt, roots: state.roots });
    }
    if (m === 'GET' && /^\/api\/v2\/games\/[^/]+\/progress$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]);
      const g = await getGame(id); if (!g) return sendErr(404, new Error('游戏不存在'));
      const games = await getGames(); const summary = games.find(x => x.id === id) || g;
      let modsData = { mods: [], counts: { total: 0, enabled: 0 } }; try { modsData = await getGameMods(id); } catch {}
      let prereqs = null; try { prereqs = await getPrereqs(id); } catch (e) { prereqs = { items: [], error: e.message }; }
      let saves = null; try { saves = await listSaves(id); } catch {}
      const model = PROG.buildTasks(summary, modsData, prereqs, saves);
      const state = PROG.scanSteamState();
      const mf = PROG.manifestForGame(summary, state);
      let cfg = readSteamCfg(); let achievements = null;
      const steamAppid = (mf && mf.appid) || summary.steamAppId || '';
      if (steamAppid) achievements = await PROG.fetchSteamAchievements(steamAppid, cfg.steamId || '', cfg.apiKey || '');
      else achievements = { ok: false, error: '未匹配到 Steam AppID，无法读取 Steam 成就' };
      let globalAchievements = null;
      if (steamAppid) { try { globalAchievements = await ACH.gameAchievements(steamAppid, { apiKey: cfg.apiKey || '' }); } catch (e) { globalAchievements = { ok: false, error: e.message || String(e) }; } }
      else globalAchievements = { ok: false, error: '该游戏没有 Steam AppID，无法读取全球成就稀有度' };
      return sendJson(res, 200, {
        ok: true, gameId: id, percent: model.percent, done: model.done, total: model.total, tasks: model.tasks, level: PROG.levelFor(model.percent),
        steam: mf ? { appid: mf.appid, name: mf.name, lastPlayed: mf.lastPlayed ? new Date(mf.lastPlayed).toISOString() : '', sizeOnDisk: mf.sizeOnDisk, installed: mf.installed, gameDir: mf.gameDir } : null,
        steamAchievements: achievements, steamGlobalAchievements: globalAchievements, steamConfigured: !!(cfg.steamId && cfg.apiKey), scannedAt: state.scannedAt,
      });
    }
    if (m === 'GET' && /^\/api\/v2\/games\/[^/]+\/achievements$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]);
      const g = await getGame(id); if (!g) return sendErr(404, new Error('游戏不存在'));
      const state = PROG.scanSteamState(); const mf = PROG.manifestForGame(g, state);
      const appid = (mf && mf.appid) || g.steamAppId || '';
      if (!appid) return sendJson(res, 200, { ok: false, gameId: id, error: '该游戏没有 Steam AppID（GTA VI / Minecraft 等非 Steam 或未发行游戏暂无 Steam 成就）' });
      const cfg = readSteamCfg();
      const [globalAch, userAch] = await Promise.all([
        ACH.gameAchievements(appid, { apiKey: cfg.apiKey || '' }).catch(e => ({ ok: false, error: e.message || String(e) })),
        PROG.fetchSteamAchievements(appid, cfg.steamId || '', cfg.apiKey || '').catch(e => ({ ok: false, error: e.message || String(e) })),
      ]);
      return sendJson(res, 200, { ok: true, gameId: id, appid: String(appid), globalAchievements: globalAch, userAchievements: userAch, configured: !!(cfg.steamId && cfg.apiKey) });
    }
    if (m === 'GET' && pathname === '/api/v2/steam/config') {
      const cfg = readSteamCfg(); const st = PROG.scanSteamState();
      return sendJson(res, 200, { ok: true, steamId: cfg.steamId || ((st.accounts[0] && st.accounts[0].steamId64) || ''), hasKey: !!cfg.apiKey, accounts: st.accounts.map(a => ({ accountId: a.accountId, steamId64: a.steamId64 })) });
    }
    if (m === 'POST' && pathname === '/api/v2/steam/config') {
      const body = await readBody(req); const cur = readSteamCfg();
      if (typeof body.steamId === 'string') cur.steamId = body.steamId.trim();
      if (typeof body.apiKey === 'string' && body.apiKey.trim()) cur.apiKey = body.apiKey.trim();
      if (body.clearKey) cur.apiKey = '';
      writeSteamCfg(cur);
      return sendJson(res, 200, { ok: true, steamId: cur.steamId || '', hasKey: !!cur.apiKey });
    }
    if (m === 'POST' && pathname === '/api/v2/games/refresh') {
      return sendJson(res, 200, await refreshGamesManifest(true));
    }
    /* ---------- 检查更新 / 一键更新 ---------- */
    if (m === 'GET' && pathname === '/api/v2/update/check') {
      return sendJson(res, 200, await checkGithubUpdate(searchParams.get('force') === '1'));
    }
    if (m === 'GET' && pathname === '/api/v2/update/progress') {
      return sendJson(res, 200, { ok: true, job: getUpdateJob() });
    }
    if (m === 'POST' && pathname === '/api/v2/update/apply') {
      return sendJson(res, 200, await stageGithubUpdate());
    }
    if (m === 'POST' && pathname === '/api/v2/update/install') {
      const body = await readBody(req) || {};
      return sendJson(res, 200, scheduleAutoApply(body.version || ''));
    }
    if (m === 'POST' && pathname === '/api/v2/open-dir') {
      const body = await readBody(req); return sendJson(res, 200, await openDir(body.dir || ''));
    }
    if (m === 'GET' && pathname === '/api/v2/discover') {
      const rawQ = searchParams.get('q') || '';
      const tr = await SEARCH_TRANS.translateSearchQuery(rawQ);
      const out = await discover((tr && tr.translated) ? tr.translated : rawQ, searchParams.get('game') || '', (searchParams.get('sites') || '').split(',').filter(Boolean), tr);
      out.originalQuery = rawQ; out.searchTranslation = tr;
      return sendJson(res, 200, out);
    }
    if (m === 'GET' && pathname === '/api/v2/downloads') {
      return sendJson(res, 200, { ok: true, tasks: listDownloads(), settings: publicSettings(), downloadsDir: DOWNLOADS_DIR });
    }
    if (m === 'POST' && pathname === '/api/v2/downloads/start') {
      const body = await readBody(req); return sendJson(res, 200, { ok: true, task: await startDownload(body) });
    }
    /* 窗口标题栏氛围色：由前端随当前页面主题写入，Windows 启动器轮询后应用到原生标题栏 */
    if (m === 'POST' && pathname === '/api/v2/window-theme') {
      try {
        const body = await readBody(req) || {};
        const hx = s => /^#[0-9a-fA-F]{6}$/.test(String(s || ''));
        const color = String(body.color || '').toLowerCase();
        if (!hx(color)) return sendErr(400, new Error('color 格式不正确'));
        const text = hx(body.text) ? String(body.text).toLowerCase() : '#f4f6fb';
        const border = hx(body.border) ? String(body.border).toLowerCase() : color;
        try {
          fs.mkdirSync(S.dirs.data, { recursive: true });
          fs.writeFileSync(path.join(S.dirs.data, 'window-theme.json'), JSON.stringify({ color, text, border }), 'utf8');
        } catch {}
        return sendJson(res, 200, { ok: true, color, text, border });
      } catch (e) { return sendErr(400, e); }
    }
    /* 内置浏览器 / 来源页 → 提取可下载压缩包链接（下载后再转导入） */
    if (m === 'POST' && pathname === '/api/v2/mods/resolve-download') {
      try {
        const body = await readBody(req); const raw = String(body.url || '').trim(); let u; try { u = new URL(raw); } catch { throw new Error('链接格式不正确'); }
        if (!/^https?:$/.test(u.protocol)) throw new Error('只支持 http/https 链接');
        await U.assertPublicHttpUrl(u.href);
        if (/(^|\.)nexusmods\.com$/i.test(u.hostname.toLowerCase())) return sendJson(res, 200, { ok: true, url: '', links: [], note: 'Nexus 的下载页需要登录账号，匿名接口取不到压缩包直链；请在系统浏览器下载文件后拖进 XI MOD 导入。' });
        if (/\.(zip|7z|rar|tar\.gz|tgz|mod|dll|pak|pck|dds|bnk|rpkg)(\?|$)/i.test(u.pathname)) return sendJson(res, 200, { ok: true, url: u.href, links: [{ url: u.href, label: '当前链接即文件直链' }], note: '当前链接本身就是可下载文件' });
        const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 15000);
        let html = ''; let finalUrl = u.href;
        try {
          const got = await publicFetch(u.href, { signal: ctrl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36', 'Accept': 'text/html,application/xhtml+xml' } });
          const r = got.r; finalUrl = got.finalUrl || u.href; html = await r.text();
          if (!r.ok) { clearTimeout(timer); return sendJson(res, 200, { ok: true, url: '', links: [], note: `来源页返回 HTTP ${r.status}（可能需要登录或人机验证）；请直接复制文件直链到下载页。` }); }
        } finally { clearTimeout(timer); }
        const found = new Map(); const seen = new Set(); const candidates = [];
        const re = /(?:href|src|data-download-url|data-src)\s*=\s*["']([^"']+)["']/gi; let m;
        while ((m = re.exec(html)) && candidates.length < 30) {
          let link = m[1].replace(/&amp;/g, '&'); if (!/\.(zip|7z|rar|tar\.gz|tgz|mod|dll|pak|pck)(\?|#|$)/i.test(link)) continue;
          try { const abs = new URL(link, finalUrl); if (!/^https?:$/.test(abs.protocol)) continue; if (!seen.has(abs.href)) { seen.add(abs.href); candidates.push(abs); } } catch {}
        }
        for (const abs of candidates) {
          if (found.size >= 30) break;
          try { await U.assertPublicHttpUrl(abs.href); found.set(abs.href, { url: abs.href, label: decodeURIComponent(abs.pathname.split('/').pop() || '下载文件') }); } catch {}
        }
        const links = [...found.values()];
        return sendJson(res, 200, { ok: true, url: links[0] ? links[0].url : '', links, note: links.length ? `从当前页找到 ${links.length} 个可下载文件` : '当前页没有直接暴露压缩包直链（如 Nexus/CurseForge 需登录后在下载页复制直链）；可把直链粘贴到下载页。' });
      } catch (e) { return sendJson(res, 200, { ok: true, url: '', links: [], note: '提取失败：' + (e.name === 'AbortError' ? '页面加载超时' : (e.message || String(e))) }); }
    }
    if (m === 'POST' && /^\/api\/v2\/downloads\/[^/]+\/(pause|resume|cancel|remove|open)$/.test(pathname)) {
      const parts = pathname.split('/'); const id = decodeURIComponent(parts[4]); const action = parts[5];
      let result;
      if (action === 'pause') result = pauseDownload(id);
      else if (action === 'resume') result = resumeDownload(id);
      else if (action === 'cancel') result = cancelDownload(id);
      else if (action === 'remove') result = removeDownload(id);
      else result = openDownload(id);
      return sendJson(res, 200, { ok: true, result });
    }
    if (m === 'POST' && pathname === '/api/v2/ai/ask') {
      const body = await readBody(req);
      return sendJson(res, 200, await assistantAnswer(body.question || '', body.gameId || ''));
    }
    /* ---------- 导入前体检 ---------- */
    if (m === 'POST' && pathname === '/api/v2/import/preflight') {
      try {
        const body = await readBody(req);
        const gameId = String(body.gameId || '').trim(); const def = allGameDefs().find(g => g.id === gameId);
        if (!def) return sendErr(404, new Error('请选择要导入到哪款游戏'));
        let prof = getProfile(gameId);
        if (gameId !== 'gta6' && (!prof || prof.status !== 'ready')) { try { prof = await calibrateGame(gameId, { answers: {}, force: false }); } catch {} }
        const det = detectGamePath(def); const adapter = adapterFor(def, det, prof);
        const checks = []; const add = (key, label, ok, detail, level) => checks.push({ key, label, ok: !!ok, detail: detail || '', level: ok ? 'ok' : (level || 'warn') });
        add('game', '游戏在库中', true, def.name + ' · ' + (def.id === 'gta6' ? 'GTA VI 深度预设' : (prof && prof.status === 'ready' ? '已精校' : '未精校')));
        add('profile', '按需精校/适配器', gameId === 'gta6' || !!(prof && prof.status === 'ready'), gameId === 'gta6' ? '使用内置深度预设' : (prof && prof.status === 'ready' ? `置信度 ${prof.confidence || 0}%` : '尚未完成精校，可在导入弹窗一键精校'), 'error');
        const gdOk = isDirSafe(adapter.gameDir); add('gamedir', '游戏安装目录', gdOk, adapter.gameDir || '未定位', 'error');
        const existingMods = (function () { try { return (adapter.modDirs || []).map(d => path.isAbsolute(String(d)) ? String(d) : path.join(adapter.gameDir || '', String(d))).filter(isDirSafe); } catch { return []; } })();
        const targetModDir = existingMods[0] || ((adapter.modDirs || [])[0] ? (path.isAbsolute(String(adapter.modDirs[0])) ? String(adapter.modDirs[0]) : path.join(adapter.gameDir || '', String(adapter.modDirs[0]))) : '');
        add('moddir', 'Mod 目录可写', gdOk && !!targetModDir, targetModDir ? (existingMods.length ? '已存在：' + targetModDir : '安装时自动创建：' + targetModDir) : '尚未确定 Mod 目录', 'error');
        let freeGB = 0; try { const st = fs.statfsSync(isDirSafe(adapter.gameDir) ? adapter.gameDir : process.cwd()); freeGB = Math.round((st.bavail * st.bsize) / 1073741824 * 10) / 10; } catch {}
        add('disk', '磁盘剩余空间', !freeGB || freeGB >= 1, freeGB ? `剩余约 ${freeGB} GB（解压后需留足空间）` : '未能读取磁盘空间');
        if (gameId !== 'gta6') {
          const preChk = PR.checkGame(def, adapter);
          const deps = preChk.items.filter(i => i.group === 'dependency');
          const blocked = deps.find(i => i.required === 'blocked');
          const miss = deps.filter(i => i.count && !i.ok);
          if (blocked) add('loader', 'Mod 前置检查', false, blocked.detail || '在线反作弊游戏不支持 Mod', 'error');
          else if (deps.length) add('loader', 'Mod 前置检查', miss.length === 0, miss.length === 0 ? `前置已就绪：${preChk.summary.checkedOk}/${preChk.summary.checkedTotal} 项` : `未就绪：${miss.map(i => i.short || i.name).join('、')}（按 Mod 类型/必需项；安装后可能不生效）`, 'warn');
        } else {
          const loaderKnown = Array.isArray(def.loaderFiles) && def.loaderFiles.length; const loaderBase = adapter.loaderDir || adapter.gameDir || ''; const loaderFound = loaderKnown ? def.loaderFiles.some(rel => { const p = path.isAbsolute(rel) ? rel : path.join(loaderBase, rel); const pb = path.isAbsolute(rel) ? rel : path.join(loaderBase, 'bin', rel); return isFileSafe(p) || isDirSafe(p) || isFileSafe(pb) || isDirSafe(pb); }) : false;
          if (loaderKnown) add('loader', 'GTA VI 前置（VISE/VODKA/ViceHook）', loaderFound, loaderFound ? '已检测到关键文件' : '未检测到关键前置文件，安装后 Mod 可能不生效', 'warn');
        }
        const fname = String(body.filename || body.name || ''); const ext = path.extname(fname).toLowerCase();
        if (fname) {
          const archOk = /\.(zip|7z|rar|001)$/i.test(fname) || body.isFolder; add('archive', '文件类型', archOk, archOk ? '支持的 Mod 压缩包/文件夹' : '不是常见压缩包，可能是零散文件（仍可尝试导入，但不建议散装）', 'warn');
          add('danger', '安全扫描', !/\.(exe|msi|bat|cmd|ps1|vbs|lnk|scr|com|reg)$/i.test(fname), /\.(exe|msi|bat|cmd|ps1|vbs|lnk|scr|com|reg)$/i.test(fname) ? '这是可执行/安装器文件，XI MOD 不会运行它，导入时会被跳过' : '不会执行任何 exe / 安装器', 'error');
        }
        const ready = checks.filter(c => c.level === 'error').every(c => c.ok);
        return sendJson(res, 200, { ok: true, gameId, ready, checks, gameDir: adapter.gameDir || '', targetModDir, freeGB, profileStatus: prof ? prof.status : 'none', calibrated: !!(prof && prof.status === 'ready') });
      } catch (e) { return sendJson(res, 400, { ok: false, error: e.message || String(e) }); }
    }
    /* ---------- 多游戏本地拖拽导入 Mod ---------- */
    if (m === 'POST' && pathname === '/api/v2/import/analyze') {
      try {
        const body = await readBody(req);
        const gameId = String(body.gameId || '').trim();
        const def = allGameDefs().find(g => g.id === gameId);
        if (!def) return sendErr(404, new Error('请选择要导入到哪款游戏'));
        if (!Array.isArray(body.paths) || !body.paths.length) return sendErr(400, new Error('没有收到上传文件'));
        if (gameId === 'gta6') {
          const insp = await A.inspectPaths(body.paths, S.getConfig(), { password: body.password || '', originalName: body.originalName || '', sourceName: '本地拖拽导入', meta: { localImport: true } });
          return sendJson(res, 200, { ok: true, engine: 'gta6', inspection: { ...A.stripInternal(insp), engine: 'gta6', gameId, gameName: def.short || def.name } });
        }
        const det = detectGamePath(def);
        let prof = getProfile(gameId);
        // 未精校的游戏在首次导入时自动现场精校；能自动识别的直接放行，识别不了仍如实阻止并提示手动精校
        if (!prof || prof.status !== 'ready') { try { prof = await calibrateGame(gameId, { answers: {}, force: false }); } catch {} }
        const adapter = adapterFor(def, det, prof);
        const ins = await IMPORT.analyze({ gameId, game: def, adapter, paths: body.paths, password: body.password || '', mode: body.mode || 'folder', modDirIndex: body.modDirIndex, catalogId: body.catalogId || '', source: body.source || 'local-import', profileReady: !!(prof && prof.status === 'ready') });
        return sendJson(res, 200, { ok: true, engine: 'generic', inspection: { ...IMPORT.publicInspection(ins), engine: 'generic', gameId, gameName: def.short || def.name } });
      } catch (e) {
        return sendJson(res, 400, { ok: false, error: e.message || String(e), code: e.code || '' });
      }
    }
    if (m === 'POST' && pathname === '/api/v2/import/replan') {
      try {
        const body = await readBody(req);
        if (body.engine === 'gta6') return sendJson(res, 200, { ok: true, engine: 'gta6', inspection: { ...A.stripInternal(await A.getInspection(body.id || '')), engine: 'gta6' } });
        const ins = IMPORT.replan({ id: body.id || '', mode: body.mode, modDirIndex: body.modDirIndex });
        return sendJson(res, 200, { ok: true, engine: 'generic', inspection: { ...IMPORT.publicInspection(ins), engine: 'generic' } });
      } catch (e) { return sendJson(res, 400, { ok: false, error: e.message || String(e), code: e.code || '' }); }
    }
    if (m === 'POST' && pathname === '/api/v2/import/install') {
      try {
        const body = await readBody(req);
        if (body.engine === 'gta6') {
          const r = await INSTALLER.installInspection(body.id || '', { force: false, confirmOverwrite: !!body.confirmOverwrite, origin: 'local' });
          let snapshot = null; try { snapshot = LIFE.recordInstall({ gameId: 'gta6', title: (r.record && (r.record.name || r.record.title)) || 'GTA VI Mod', version: (r.record && r.record.version) || '', catalogId: body.catalogId || '', source: body.source || 'local-import', engine: 'gta6', files: (r.record && r.record.files) || [], targetModDir: (r.record && Array.isArray(r.record.targetRoots) && r.record.targetRoots[0]) || '', backupRoot: (r.record && r.record.backupRoot) || '' }); } catch {}
          return sendJson(res, 200, { ok: true, engine: 'gta6', installed: r.record && Array.isArray(r.record.files) ? r.record.files.length : (Number(r.record && r.record.files) || 0), backups: (r.overwrites || []).length, record: r.record, overwrites: r.overwrites || [], snapshot });
        }
        const r = IMPORT.install({ id: body.id || '', confirmOverwrite: !!body.confirmOverwrite });
        let snapshot = null; try { if (r.record) snapshot = LIFE.recordInstall({ gameId: r.record.gameId, title: r.record.title || r.record.name, version: r.record.version || '', catalogId: body.catalogId || r.record.catalogId || '', source: body.source || r.record.source || 'local-import', engine: 'generic', files: r.record.installedFiles || [], targetModDir: r.record.targetModDir || r.record.path || '', backupRoot: r.record.backupDir || '' }); } catch {}
        return sendJson(res, 200, { ok: true, engine: 'generic', ...r, snapshot });
      } catch (e) {
        if (e && e.code === 'OVERWRITE_CONFIRM_REQUIRED') {
          return sendJson(res, 409, { ok: false, error: e.message || '需要确认覆盖', code: e.code, overwrites: e.overwrites || [], inspection: e.inspection || null });
        }
        return sendJson(res, 400, { ok: false, error: e.message || String(e), code: e.code || '' });
      }
    }
    if (m === 'POST' && pathname === '/api/v2/import/discard') {
      try {
        const body = await readBody(req);
        if (body.engine === 'gta6') A.discardInspection(body.id || '');
        else IMPORT.discard(body.id || '');
        return sendJson(res, 200, { ok: true });
      } catch (e) { return sendJson(res, 400, { ok: false, error: e.message || String(e) }); }
    }
    /* ---------- 已安装 Mod 更新检查 / 回滚 / 集合 ---------- */
    if (m === 'GET' && pathname === '/api/v2/mods/installed') {
      const gameId = searchParams.get('game') || searchParams.get('gameId') || '';
      return sendJson(res, 200, { ok: true, items: LIFE.listInstalled(gameId || undefined), snapshots: LIFE.snapshots(gameId || undefined) });
    }
    if (m === 'POST' && pathname === '/api/v2/mods/check-updates') {
      const body = await readBody(req); return sendJson(res, 200, LIFE.checkUpdates(body.gameId || undefined));
    }
    if (m === 'GET' && pathname === '/api/v2/mods/check-updates') {
      return sendJson(res, 200, LIFE.checkUpdates(searchParams.get('game') || searchParams.get('gameId') || undefined));
    }
    if (m === 'POST' && pathname === '/api/v2/mods/rollback') {
      try { const body = await readBody(req); return sendJson(res, 200, LIFE.rollback(String(body.snapshotId || body.id || ''))); }
      catch (e) { return sendErr(400, e); }
    }
    if ((m === 'POST' || m === 'GET') && pathname === '/api/v2/mods/update-diff') {
      try { const body = m === 'POST' ? await readBody(req) : { id: searchParams.get('id') || '', gameId: searchParams.get('gameId') || searchParams.get('game') || '', title: searchParams.get('title') || '', catalogId: searchParams.get('catalogId') || '' }; return sendJson(res, 200, LIFE.updateDiff(body)); }
      catch (e) { return sendErr(404, e); }
    }
    if (m === 'GET' && pathname === '/api/v2/collections') return sendJson(res, 200, { ok: true, collections: COLL.list() });
    if (m === 'POST' && pathname === '/api/v2/collections') {
      try {
        const body = await readBody(req); const action = body.action || 'create'; let r;
        if (action === 'create') r = COLL.create(body);
        else if (action === 'save') r = COLL.save(body);
        else if (action === 'delete') r = COLL.delete(String(body.id || ''));
        else if (action === 'add-item') r = COLL.addItem(body);
        else if (action === 'remove-item') r = COLL.removeItem(body);
        else if (action === 'reorder') r = COLL.reorder(body);
        else if (action === 'export') r = COLL.exportCode(body);
        else if (action === 'import') r = COLL.importCode(body);
        else if (action === 'install-plan') r = COLL.planInstall(body);
        else if (action === 'apply-order') r = COLL.applyOrder(body);
        else throw new Error('未知操作：' + action);
        return sendJson(res, 200, r);
      } catch (e) { return sendErr(400, e); }
    }
    /* ---------- 来源诊断 / Nexus 官方公开目录刷新 ---------- */
    if (m === 'GET' && pathname === '/api/v2/mod-communities') {
      return sendJson(res, 200, { ok: true, count: MOD_COMM.list().length, items: MOD_COMM.list(), updatedAt: nowIso() });
    }
    if (m === 'GET' && pathname === '/api/v2/sources/diagnose') {
      return sendJson(res, 200, await diagnoseSources());
    }
    if (m === 'POST' && pathname === '/api/v2/sources/nexus/refresh') {
      try {
        const body = await readBody(req);
        const doc = await NEXUS.refresh({ top: clampNum(body.top, 8, 36, 24), recent: clampNum(body.recent, 0, 16, 8), concurrency: 4 });
        LCAT.invalidate();
        return sendJson(res, 200, { ok: true, count: doc.count, totalAvailable: doc.totalAvailable, byGame: doc.byGame, errors: doc.errors, generatedAt: doc.generatedAt });
      } catch (e) { return sendErr(502, e); }
    }
    if (m === 'GET' && pathname === '/api/v2/theme/image') {
      const kind = searchParams.get('kind') === 'wallpaper' ? 'wallpaper' : 'custom';
      const file = themeImageFind(kind);
      const info = file ? themeImageMagic(file) : null;
      if (!file || !info) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); res.end('theme image not found'); return true;
      }
      const st = fs.statSync(file);
      res.writeHead(200, { 'Content-Type': info.type, 'Content-Length': st.size, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" });
      fs.createReadStream(file).pipe(res); return true;
    }
    if (m === 'POST' && pathname === '/api/v2/theme/upload-image') {
      try {
        const body = await readBody(req);
        const img = saveThemeImageDataUrl(body.dataUrl);
        saveSettings({ themeSkin: 'custom-image', themeBgImage: img.url });
        return sendJson(res, 200, { ok: true, url: img.url, settings: publicSettings() });
      } catch (e) { return sendErr(400, e); }
    }
    if (m === 'GET' && pathname === '/api/v2/theme/wallpaper/info') {
      const info = desktopWallpaperInfo();
      const s = getSettings();
      return sendJson(res, 200, {
        ok: true, available: !!info.available, source: info.source || '', error: info.error || '',
        fingerprint: info.fingerprint || '', syncedFingerprint: s.wallpaperFingerprint || '',
        syncedSource: s.wallpaperSource || '', syncedAt: s.wallpaperSyncedAt || '',
        changed: !!(info.available && String(info.fingerprint || '') !== String(s.wallpaperFingerprint || '')),
        autoFollow: s.wallpaperAutoFollow !== false,
      });
    }
    if (m === 'POST' && pathname === '/api/v2/theme/wallpaper') {
      try {
        const wp = currentDesktopWallpaper();
        saveSettings({ themeSkin: 'wallpaper', themeBgImage: wp.url, wallpaperSource: wp.source, wallpaperSyncedAt: wp.syncedAt, wallpaperFingerprint: wp.fingerprint });
        return sendJson(res, 200, { ok: true, url: wp.url, source: wp.source, fingerprint: wp.fingerprint, syncedAt: wp.syncedAt, settings: publicSettings() });
      } catch (e) { return sendErr(400, e); }
    }
    /* 2.3.25 实用工具：冲突体检 / 游戏体检 / 自然语言找 Mod / 设置内反馈 / 局域网互传 */
    if (m === 'GET' && pathname === '/api/v2/tools/conflicts') {
      try { return sendJson(res, 200, await X.conflictReport(searchParams.get('gameId') || 'gta6')); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'GET' && pathname === '/api/v2/tools/checkup') {
      try { return sendJson(res, 200, await X.gameCheckup(searchParams.get('gameId') || '')); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/tools/natural-search') {
      try { const body = await readBody(req); return sendJson(res, 200, X.naturalSearch(body.q || body.query || '', { gameId: body.gameId || '' })); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'GET' && pathname === '/api/v2/tools/nightly') {
      const s = getSettings();
      const st = readJson(path.join(V2_DIR, 'nightly-sync.json'), { lastRunAt: '', lastDate: '', lastResult: '' });
      return sendJson(res, 200, { ok: true, enabled: s.nightlySync === true, hour: Number(s.nightlyHour) || 0, lastRunAt: st.lastRunAt || '', lastResult: st.lastResult || '' });
    }
    if (m === 'GET' && pathname === '/api/v2/feedback/list') return sendJson(res, 200, { ok: true, items: X.listFeedback() });
    if (m === 'POST' && pathname === '/api/v2/feedback/add') {
      try { const body = await readBody(req); return sendJson(res, 200, X.addFeedback(body, V2_APP_VERSION)); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/feedback/delete') {
      try { const body = await readBody(req); return sendJson(res, 200, X.deleteFeedback(String(body.id || ''))); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/feedback/submit') {
      try {
        const body = await readBody(req);
        const saved = X.addFeedback(body, V2_APP_VERSION);
        const s = getSettings();
        let gh = { ok: false, needToken: true };
        try { gh = await X.submitFeedbackGithub({ ...body, appVersion: V2_APP_VERSION }, { githubToken: s.githubToken, githubRepo: s.githubRepo }); } catch (e) { gh = { ok: false, error: e.message || String(e) }; }
        if (gh.ok) {
          const items = X.listFeedback(); const it = items.find(x => x.id === saved.item.id); if (it) { it.status = '已提交到 GitHub'; it.issueUrl = gh.issueUrl || ''; writeJson(path.join(V2_DIR, 'feedback-list.json'), { items, updatedAt: new Date().toISOString() }); }
        }
        return sendJson(res, 200, { ok: true, item: saved.item, github: gh });
      } catch (e) { return sendErr(400, e); }
    }
    if (m === 'GET' && pathname === '/api/v2/lan/status') return sendJson(res, 200, X.lanStatus());
    if (m === 'POST' && pathname === '/api/v2/lan/share') {
      try { const body = await readBody(req); return sendJson(res, 200, await X.lanStartShare(body)); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/lan/stop') return sendJson(res, 200, X.lanStop());
    if (m === 'POST' && pathname === '/api/v2/lan/receive') {
      try { const body = await readBody(req); return sendJson(res, 200, await X.lanReceive(body)); } catch (e) { return sendErr(400, e); }
    }
    /* 2.5.0 Motrix 风格 aria2 下载器 */
    if (m === 'GET' && pathname === '/api/v2/motrix/state') {
      try { return sendJson(res, 200, await MOTRIX.getState()); }
      catch (e) { return sendJson(res, 200, { ok: false, error: e.message || String(e), engine: { running: false }, tasks: [], stat: { downloadSpeed: 0, uploadSpeed: 0, numActive: 0, numWaiting: 0, numStopped: 0 } }); }
    }
    if (m === 'POST' && pathname === '/api/v2/motrix/settings') {
      try { const body = await readBody(req); return sendJson(res, 200, await MOTRIX.saveSettings(body)); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/motrix/torrent/inspect') {
      try { const body = await readBody(req); return sendJson(res, 200, MOTRIX.inspectTorrent(body)); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/motrix/tasks/add') {
      try { const body = await readBody(req); return sendJson(res, 200, await MOTRIX.addTasks(body)); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/motrix/tasks/pause') {
      try { const body = await readBody(req); return sendJson(res, 200, await MOTRIX.pauseTask(body.gid)); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/motrix/tasks/resume') {
      try { const body = await readBody(req); return sendJson(res, 200, await MOTRIX.resumeTask(body.gid)); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/motrix/tasks/remove') {
      try { const body = await readBody(req); return sendJson(res, 200, await MOTRIX.removeTask(body.gid, body.deleteFile === true)); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/motrix/tasks/retry') {
      try { const body = await readBody(req); return sendJson(res, 200, await MOTRIX.retryTask(body.gid)); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/motrix/tasks/limit') {
      try { const body = await readBody(req); return sendJson(res, 200, await MOTRIX.setTaskLimit(body.gid, body.limit)); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/motrix/tasks/open') {
      try { const body = await readBody(req); return sendJson(res, 200, await MOTRIX.openTaskPath(body.gid, body.mode === 'file' ? 'file' : 'folder')); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/motrix/pause-all') {
      try { return sendJson(res, 200, await MOTRIX.pauseAll()); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/motrix/resume-all') {
      try { return sendJson(res, 200, await MOTRIX.resumeAll()); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/motrix/clear-completed') {
      try { return sendJson(res, 200, await MOTRIX.clearCompleted()); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'POST' && pathname === '/api/v2/motrix/open-dir') {
      try { const body = await readBody(req); return sendJson(res, 200, MOTRIX.openDirectory(body.dir || '')); } catch (e) { return sendErr(400, e); }
    }
    if (m === 'GET' && pathname === '/api/v2/settings') return sendJson(res, 200, { ok: true, settings: publicSettings() });
    if (m === 'POST' && pathname === '/api/v2/settings') {
      const body = await readBody(req);
      saveSettings(body);
      return sendJson(res, 200, { ok: true, settings: publicSettings() });
    }
    /* 2.3.1：API Key 保存前一键测试（真实请求各站点验证接口，不伪造结果） */
    if (m === 'POST' && pathname === '/api/v2/settings/test') {
      try { const body = await readBody(req); return sendJson(res, 200, await testApiKey(String(body.kind || body.source || ''), String(body.value || body.key || ''))); }
      catch (e) { return sendJson(res, 200, { ok: true, valid: false, kind: '', status: 0, detail: '测试失败：' + (e.message || String(e)) }); }
    }
    if (m === 'POST' && pathname === '/api/v2/cache/clear') return sendJson(res, 200, clearCache());
    /* 2.3.6：库内 Mod 查毒检测（真实引擎 + 静态体检，仅检测不自动删除文件） */
    if (m === 'GET' && pathname === '/api/v2/antivirus/status') {
      try { return sendJson(res, 200, { ok: true, ...(await AV.getStatus(true)) }); }
      catch (e) { return sendJson(res, 200, { ok: false, error: '读取查毒引擎状态失败：' + (e.message || String(e)) }); }
    }
    if (m === 'GET' && pathname === '/api/v2/antivirus/result') {
      const gameId = String(searchParams.get('gameId') || ''), modId = String(searchParams.get('modId') || '');
      const result = AV.getResult(gameId, modId);
      return sendJson(res, 200, { ok: true, result: result || null });
    }
    if (m === 'POST' && pathname === '/api/v2/antivirus/scan') {
      try {
        const body = await readBody(req);
        const gameId = String(body.gameId || ''), modId = String(body.modId || '');
        if (!gameId || !modId) throw new Error('缺少 gameId 或 modId');
        const data = await getGameMods(gameId);
        const mod = (data.mods || []).find(x => x.id === modId);
        if (!mod) throw new Error('未在该游戏的 Mod 列表中找到此 Mod，请先重新扫描');
        let paths = [];
        if (Array.isArray(mod.paths) && mod.paths.length) paths = mod.paths.slice();
        else if (mod.path) paths = [mod.path];
        paths = paths.filter(p => p && fs.existsSync(p));
        if (!paths.length) throw new Error('未找到该 Mod 的本地文件（可能未安装、已移动，或只有目录记录）');
        const result = await AV.scanMod({ gameId, modId, modName: mod.name || '', paths });
        return sendJson(res, 200, { ok: true, result });
      } catch (e) { return sendJson(res, 200, { ok: false, error: e.message || String(e) }); }
    }
    if (m === 'GET' && pathname === '/api/v2/search') {
      const q = (searchParams.get('q') || '').toLowerCase().trim();
      const games = (await getGames()).filter(g => !q || `${g.name} ${g.short} ${g.genres.join(' ')}`.toLowerCase().includes(q)).slice(0, 12);
      return sendJson(res, 200, { ok: true, games });
    }
    /* 2.3.6：界面多语言（系统语言默认 + 15 种目标语言） */
    if (m === 'GET' && pathname === '/api/v2/i18n/status') return sendJson(res, 200, { ...UI18N.getStatus(), language: getSettings().language || 'auto' });
    if (m === 'POST' && pathname === '/api/v2/i18n/translate') {
      try { const body = await readBody(req); return sendJson(res, 200, await UI18N.translateUI(body.texts, String(body.to || ''), String(body.from || 'zh-CN'))); }
      catch (e) { return sendJson(res, 200, { ok: false, error: e.message || String(e) }); }
    }
    /* 2.3.6：风灵月影修改器官网搜索 / 下载 / 部署（只走 flingtrainer.com 官方入口） */
    if (m === 'GET' && pathname === '/api/v2/fling/search') {
      try { const q = String(searchParams.get('q') || ''); return sendJson(res, 200, await FLING.searchTrainers(q, { force: searchParams.get('force') === '1' })); }
      catch (e) { return sendJson(res, 200, { ok: false, error: e.message || String(e) }); }
    }
    if (m === 'GET' && pathname === '/api/v2/fling/detail') {
      try { return sendJson(res, 200, await FLING.getTrainerDetail(searchParams.get('id'), searchParams.get('url') || '')); }
      catch (e) { return sendJson(res, 200, { ok: false, error: e.message || String(e) }); }
    }
    if (m === 'GET' && pathname === '/api/v2/fling/deployed') {
      return sendJson(res, 200, { ok: true, items: FLING.listDeployed(searchParams.get('gameId') || '') });
    }
    if (m === 'POST' && pathname === '/api/v2/fling/deploy') {
      try {
        const body = await readBody(req);
        const gameId = String(body.gameId || '');
        let gameName = '';
        if (gameId) { const g = allGameDefs().find(x => x.id === gameId); gameName = g ? g.name : ''; }
        const r = await FLING.deployTrainer({ downloadUrl: body.downloadUrl, filename: body.filename, title: body.title, pageUrl: body.pageUrl, gameId, gameName, fallbackDir: path.join(DOWNLOADS_DIR, 'fling-trainers') });
        return sendJson(res, 200, r);
      } catch (e) { return sendJson(res, 200, { ok: false, error: e.message || String(e) }); }
    }
    if (m === 'POST' && pathname === '/api/v2/fling/launch') {
      try { const body = await readBody(req); return sendJson(res, 200, FLING.launchDeployed(String(body.id || ''))); }
      catch (e) { return sendJson(res, 200, { ok: false, error: e.message || String(e) }); }
    }
    return sendJson(res, 404, { ok: false, error: '接口不存在：' + m + ' ' + pathname });
  } catch (e) {
    try { S.logLine('server.log', 'v2 ' + m + ' ' + pathname + ' ERROR ' + (e && e.stack || e)); } catch {}
    if (!res.headersSent) sendErr(400, e);
    return true;
  }
}

startBackground();

/* 2.3.1：给集合模块提供真实 Mod 目录解析与已安装 Mod 查询 */
try {
  COLL.configure({
    getModDirForGame: gameId => {
      const def = allGameDefs().find(g => g.id === gameId); if (!def) return '';
      try { const det = detectGamePath(def); const adapter = adapterFor(def, det, getProfile(gameId)); return adapter && Array.isArray(adapter.modDirs) && adapter.modDirs.length ? String(adapter.modDirs[0]) : ''; } catch { return ''; }
    },
    getInstalled: gameId => { try { return LIFE.listInstalled(gameId || undefined); } catch { return []; } },
  });
} catch {}

/* 2.3.22：所有已安装游戏的运行时长自动计时（不依赖 Steam，启动方式不限） */
try { TOOLS.startAutoTracking(() => getGames()); } catch {}

module.exports = {
  handle, _buildGithubCoverSvg: buildGithubCoverSvg, GAMES_SEED: SEED_GAMES, getGames, getGame, getPrereqs, getGameMods, scanGenericMods, toggleGenericMod,
  calibrateGame, launchGame, listSaves, backupSaves, restoreSaves, discover, refreshGamesManifest,
  addCustomGame, saveGameConfig, startDownload, listDownloads, pauseDownload, resumeDownload, cancelDownload, removeDownload, openDownload, clearCache,
  getSettings, saveSettings, publicSettings, startBackground,
};
