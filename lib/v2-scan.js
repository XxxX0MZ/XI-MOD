'use strict';
/**
 * VI MOD 2.0.2 · 本机游戏扫描（只读）
 * 扫描 Steam / Epic / WeGame / GOG / 腾讯游戏 / Windows 注册表卸载项中真实存在的游戏目录，
 * 过滤空壳、启动器、驱动与软件；只返回候选，不直接写库，由用户确认后再添加到游戏库。
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFile } = require('child_process');

const DRIVES = ['C:', 'D:', 'E:', 'F:', 'G:', 'H:', 'I:', 'J:'];
const REG_BLACKLIST = /(网盘|云盘|Oopz|Mods?\b|平台|助手|加速器|驱动|工具箱|图片|OCR|输入法|壁纸|浏览器|Chat|QQ|微信|WeChat|WPS|ToDesk|Steam|WeGame|KeySteam|HidHide|USBip|PlayStation|Accessories|Control Center|NVIDIA|Intel|Realtek|Creative|Dolby|DTS|Microsoft|Edge|WebView|Runtime|Redistributable|SDK|DirectX|Framework|EA app|Origin|Ubisoft|GOG|Rockstar|AntiCheat|反作弊|7-Zip|WinRAR|Motrix|Blender|Lossless|DSX|Clash|v2ray|Karing|Gloss|Vortex|xmodhub|Ollama|Python|Node)/i;
const SKIP_SOFTWARE = /^(Steamworks Common Redistributables|Steam Controller Configs|Spacewar|Steam Linux Runtime.*|Proton.*|SteamVR|Blender|Lossless Scaling|Wallpaper Engine.*|DSX|Steam|WeGame|Rockstar Games Launcher|Rockstar Games SDK|EA app|Epic Games Launcher|GOG GALAXY|Ubisoft Connect|Battle\.net.*|Motrix|Everything|7-Zip|WinRAR|Notepad\+\+)$/i;
const BLACKLIST_DIR = /(unins|setup|installer|redist|_commonredist|directx|easyanticheat|eaa|battleye|anticheatexpert|crash|report|support|tools|sdk|node_modules|\.git|steamworks|steam controller|steamvr|proton|wallpaper_engine|blender|lossless|dsx|windowsapps|programdata)/i;
const EXE_IGNORE = /(unins|setup|installer|install|\bupdate|updater|crash|report|helper|redist|dxsetup|vcredist|dotnet|easyanticheat|eac|beservice|beupdate|anticheat|sguard|service|dllhost|python|node\.exe|7z|ffmpeg|obs|uninstall|repair)/i;
const EXE_DIR_SKIP = /(\\_CommonRedist\\|\\redist\\b|\\EAAntiCheat\\|\\EasyAntiCheat\\|\\BattlEye\\|\\AntiCheatExpert\\|\\Engine\\Binaries\\ThirdParty\\|\\Engine\\Extras\\|\\Engine\\Plugins\\|\\Support\\|\\Tools\\|\\SDK\\|\\CrashReport|\\Riot Client\\)/i;

const KNOWN = {
  '1238840': { id: 'battlefield1', name: 'Battlefield 1', cover: '/covers-custom/battlefield1.webp', short: '战地 1', tagline: '第一次世界大战 · 史诗战场', genres: ['第一人称射击', '多人'], year: '2016', exe: ['bf1.exe'], palette: { primary: '#e07a2e', secondary: '#4e7c9c', accent: '#d9b48a', deep: '#0b0906', mid: '#1d140d', onPrimary: '#1a0c02' } },
  '2807960': { id: 'battlefield6', name: 'Battlefield 6', cover: '/covers-custom/battlefield6.webp', short: '战地 6', tagline: '现代战争 · 全域对抗', genres: ['第一人称射击', '多人'], year: '2025', exe: ['bf6.exe'], palette: { primary: '#ff8a2a', secondary: '#45b6d9', accent: '#e6d8c7', deep: '#090706', mid: '#1b1410', onPrimary: '#180b02' } },
  '4115450': { id: 'phantom_blade_zero', name: 'Phantom Blade Zero', cover: '/covers-custom/phantom_blade_zero.webp', short: '影之刃零', tagline: '暗黑武侠 · 刀锋断罪', genres: ['动作角色扮演', '武侠'], year: '2026', exe: ['platform\\steam\\PBZ.exe', 'PBZ.exe'], modDirs: ['ProjectPBZ\\Content\\Paks\\~mods', 'ProjectPBZ\\Content\\Paks\\LogicMods', 'platform\\steam\\ue4ss\\Mods'], loaderFiles: ['platform\\steam\\dwmapi.dll', 'platform\\steam\\ue4ss'], palette: { primary: '#c9a15a', secondary: '#a32c2c', accent: '#d8d2c4', deep: '#080606', mid: '#1c1310', onPrimary: '#150b02' } },
  '578080': { id: 'pubg', name: 'PUBG: BATTLEGROUNDS', cover: '/covers-custom/pubg.webp', short: 'PUBG', tagline: '大逃杀 · 绝地求生', genres: ['战术竞技', '第一人称射击'], year: '2017', exe: ['TslGame\\Binaries\\Win64\\TslGame.exe'], palette: { primary: '#e8a428', secondary: '#c9482a', accent: '#d8dee8', deep: '#0a0906', mid: '#1c160d', onPrimary: '#1a0e02' } },
  '2379780': { id: 'balatro', name: 'Balatro', cover: '/covers-custom/balatro.webp', short: 'Balatro', tagline: '小丑牌 · 肉鸽卡牌', genres: ['卡牌', '肉鸽'], year: '2024', exe: ['Balatro.exe'], palette: { primary: '#e64a4a', secondary: '#3c6e9e', accent: '#f0e1b0', deep: '#120b0b', mid: '#241416', onPrimary: '#ffffff' } },
};
const VALORANT_META = { id: 'valorant', name: 'VALORANT', short: '无畏契约', tagline: '5V5 战术射击 · 英雄对决', genres: ['第一人称射击', '战术竞技'], year: '2020', cover: '/covers-custom/valorant.webp', palette: { primary: '#ff4655', secondary: '#25c7b6', accent: '#f2e9df', deep: '#0d0a0b', mid: '#211216', onPrimary: '#ffffff' } };
const KNOWN_BY_DIR = [
  { re: /tencent games[\\/]valorant$/i, meta: VALORANT_META, exe: ['live\\VALORANT.exe', 'live\\ShooterGame\\Binaries\\Win64\\VALORANT-Win64-Shipping.exe'] },
  { re: /\\ACLOS$/i, meta: VALORANT_META, exe: ['live\\VALORANT.exe', 'live\\ShooterGame\\Binaries\\Win64\\VALORANT-Win64-Shipping.exe'] },
];

const statCache = new Map();
let seq = 0;
function sha1(s) { return crypto.createHash('sha1').update(String(s)).digest('hex'); }
function normDir(p) { try { return path.resolve(String(p || '')).replace(/[\\/]+$/, ''); } catch { return String(p || ''); } }
function existsDir(p) { try { return !!p && fs.existsSync(p) && fs.statSync(p).isDirectory(); } catch { return false; } }
function fileSize(p) { try { const s = fs.statSync(p); return s.isFile() ? s.size : 0; } catch { return 0; } }

/** 有限深度扫描目录：累计大小 + 候选 exe（跳过反作弊/运行库/卸载器） */
function collectDir(dir) {
  const key = normDir(dir).toLowerCase();
  if (statCache.has(key)) return statCache.get(key);
  const res = { size: 0, files: 0, exes: [], truncated: false };
  const stack = [{ d: dir, depth: 0 }];
  let budget = 24000;
  while (stack.length) {
    const { d, depth } = stack.pop();
    let entries;
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (--budget <= 0) { res.truncated = true; break; }
      if (e.name.startsWith('.') || e.isSymbolicLink()) continue;
      const full = path.join(d, e.name);
      if (e.isDirectory()) {
        if (depth >= 4) continue;
        if (BLACKLIST_DIR.test(e.name) || BLACKLIST_DIR.test(full)) continue;
        stack.push({ d: full, depth: depth + 1 });
      } else if (e.isFile()) {
        let size = 0; try { size = fs.statSync(full).size; } catch {}
        res.files++; res.size += size;
        if (/\.exe$/i.test(e.name) && size >= 512 * 1024) {
          if (EXE_IGNORE.test(e.name) || EXE_DIR_SKIP.test(full)) continue;
          res.exes.push({ rel: path.relative(dir, full), abs: full, size, name: e.name });
        }
      }
    }
    if (res.truncated) break;
  }
  res.exes.sort((a, b) => b.size - a.size);
  statCache.set(key, res);
  return res;
}
function pickExe(dir, info, preferred) {
  const stats = info || collectDir(dir);
  if (preferred && preferred.length) {
    for (const rel of preferred) {
      const p = path.join(dir, rel);
      if (fs.existsSync(p)) return { rel, abs: p, size: fileSize(p), name: path.basename(p), preferred: true };
    }
  }
  return stats.exes[0] || null;
}
function parseVdfPaths(text) {
  const out = [];
  const re = /"path"\s+"([^"]+)"/g; let m;
  while ((m = re.exec(text))) out.push(m[1].replace(/\\\\/g, '\\'));
  return out;
}
function isSteamAppsDir(p) { return existsDir(path.join(p, 'common')) || existsDir(p); }

function scanSteam() {
  const out = [];
  const steamAppsDirs = new Set();
  for (const root of DRIVES) {
    for (const rel of ['Steam\\steamapps', 'SteamLibrary\\steamapps', 'Program Files (x86)\\Steam\\steamapps', 'Program Files\\Steam\\steamapps', 'Games\\Steam\\steamapps']) {
      const p = path.join(root + '\\', rel);
      if (!existsDir(p)) continue;
      steamAppsDirs.add(normDir(p));
      const vdf = path.join(p, 'libraryfolders.vdf');
      if (fs.existsSync(vdf)) {
        try {
          for (const libRoot of parseVdfPaths(fs.readFileSync(vdf, 'utf8'))) {
            const sa = path.join(libRoot, 'steamapps');
            if (existsDir(sa)) steamAppsDirs.add(normDir(sa));
          }
        } catch {}
      }
    }
  }
  const seen = new Set();
  for (const sa of steamAppsDirs) {
    const common = path.join(sa, 'common');
    const manifestFolders = new Set();
    let manifests = [];
    try { manifests = fs.readdirSync(sa).filter(f => /^appmanifest_\d+\.acf$/i.test(f)); } catch {}
    for (const mf of manifests) {
      let txt = '';
      try { txt = fs.readFileSync(path.join(sa, mf), 'utf8'); } catch { continue; }
      const appid = (mf.match(/appmanifest_(\d+)/) || [])[1] || '';
      const name = (txt.match(/"name"\s+"([^"]+)"/) || [])[1] || '';
      const installdir = (txt.match(/"installdir"\s+"([^"]+)"/) || [])[1] || '';
      const sizeOnDisk = Number((txt.match(/"SizeOnDisk"\s+"(\d+)"/) || [])[1] || 0);
      if (!installdir) continue;
      if (SKIP_SOFTWARE.test(name)) continue;
      const dir = normDir(path.join(common, installdir));
      manifestFolders.add(dir.toLowerCase());
      if (!existsDir(dir) || seen.has(dir.toLowerCase())) continue;
      const info = collectDir(dir);
      const meta = KNOWN[appid] || null;
      const exe = pickExe(dir, info, meta ? meta.exe : null);
      if (!exe) continue; // 没有可执行文件的空壳目录不当作已安装游戏
      if (info.size < 20 * 1024 * 1024 && !meta) continue;
      seen.add(dir.toLowerCase());
      out.push({ dir, name: (meta && meta.name) || name, meta, exe, info, sizeOnDisk, source: 'steam', appid });
    }
    // 没有 appmanifest 但目录里确实有游戏（如第三方安装/入库）时补充扫描
    let dirs = [];
    try { dirs = fs.readdirSync(common, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name); } catch {}
    for (const dn of dirs) {
      if (SKIP_SOFTWARE.test(dn)) continue;
      const dir = normDir(path.join(common, dn));
      if (seen.has(dir.toLowerCase()) || manifestFolders.has(dir.toLowerCase())) continue;
      const info = collectDir(dir);
      if (info.size < 1024 * 1024 * 1024 && !info.exes.some(e => e.size >= 8 * 1024 * 1024)) continue;
      const exe = pickExe(dir, info, null);
      if (!exe) continue;
      // 过滤只含补丁/覆盖层的目录（例如仅 ReShade/DLSS 文件）
      if (info.exes.length === 1 && info.exes[0].size < 8 * 1024 * 1024 && info.size < 2 * 1024 * 1024 * 1024) continue;
      seen.add(dir.toLowerCase());
      out.push({ dir, name: dn, meta: null, exe, info, sizeOnDisk: info.size, source: 'steam-dir', appid: '' });
    }
  }
  return out;
}

function scanEpic() {
  const out = [];
  const dat = path.join(process.env.PROGRAMDATA || 'C:\\ProgramData', 'Epic', 'UnrealEngineLauncher', 'LauncherInstalled.dat');
  if (!fs.existsSync(dat)) return out;
  try {
    const j = JSON.parse(fs.readFileSync(dat, 'utf8'));
    for (const it of (j.InstallationList || [])) {
      const dir = normDir(it.InstallLocation); if (!existsDir(dir)) continue;
      const info = collectDir(dir); const exe = pickExe(dir, info, null);
      if (!exe) continue;
      out.push({ dir, name: it.DisplayName || path.basename(dir), meta: null, exe, info, sizeOnDisk: info.size, source: 'epic', appid: it.AppName || '' });
    }
  } catch {}
  return out;
}

function scanWeGame() {
  const out = [];
  for (const root of DRIVES) {
    for (const rel of ['WeGameApps\\rail_apps', 'WeGameApps\\common_apps', 'WeGameApps']) {
      const p = path.join(root + '\\', rel); if (!existsDir(p)) continue;
      let dirs = []; try { dirs = fs.readdirSync(p, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name); } catch {}
      for (const dn of dirs) {
        if (/dependency|rail_user_data|downloading/i.test(dn)) continue;
        const dir = normDir(path.join(p, dn)); const info = collectDir(dir);
        if (info.size < 500 * 1024 * 1024) continue;
        const exe = pickExe(dir, info, null); if (!exe) continue;
        out.push({ dir, name: dn.replace(/\(\d+\)$/, ''), meta: null, exe, info, sizeOnDisk: info.size, source: 'wegame', appid: '' });
      }
    }
  }
  return out;
}

function scanStandalone() {
  const out = [];
  for (const root of DRIVES) {
    // Riot / 腾讯《无畏契约》国服
    for (const rel of ['ACLOS\\Tencent Games\\VALORANT', 'Tencent Games\\VALORANT', 'Riot Games\\VALORANT', 'Program Files\\Riot Games\\VALORANT']) {
      const dir = normDir(path.join(root + '\\', rel));
      if (!existsDir(dir)) continue;
      const info = collectDir(dir);
      const km = KNOWN_BY_DIR.find(k => k.re.test(dir));
      const exe = pickExe(dir, info, km ? km.exe : null);
      if (!exe) continue;
      out.push({ dir, name: (km && km.meta.name) || 'VALORANT', meta: km ? km.meta : null, exe, info, sizeOnDisk: info.size, source: 'local', appid: '' });
    }
    // GTA VI（内置已有，但扫描到时标记为已在库）
    for (const rel of ['GTA6', 'Games\\GTA6']) {
      const base = path.join(root + '\\', rel);
      if (!existsDir(base)) continue;
      let sub = '';
      try { sub = fs.readdirSync(base, { withFileTypes: true }).find(e => e.isDirectory() && /GTA6/i.test(e.name)); } catch {}
      const dir = normDir(sub ? path.join(base, sub.name) : base);
      out.push({ dir, name: 'Grand Theft Auto VI', meta: { id: 'gta6' }, exe: null, info: { size: 0 }, sizeOnDisk: 0, source: 'local', appid: '' });
    }
  }
  return out;
}

function runPowerShell(script) {
  return new Promise(resolve => {
    try {
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { windowsHide: true, timeout: 12000, maxBuffer: 8 * 1024 * 1024 }, (err, stdout) => resolve(stdout || ''));
    } catch { resolve(''); }
  });
}
async function scanRegistry() {
  const out = [];
  const ps = `[Console]::OutputEncoding=[Text.Encoding]::UTF8; $paths=@('HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'); Get-ItemProperty $paths -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -and ($_.InstallLocation -or $_.DisplayIcon -or $_.UninstallString) } | Select-Object DisplayName,InstallLocation,DisplayIcon,UninstallString | ConvertTo-Json -Compress`;
  const txt = await runPowerShell(ps);
  let rows = []; try { const j = JSON.parse(txt.trim() || '[]'); rows = Array.isArray(j) ? j : [j]; } catch { return out; }
  for (const r of rows) {
    const name = String(r.DisplayName || '').trim();
    if (!name || SKIP_SOFTWARE.test(name) || REG_BLACKLIST.test(name)) continue;
    let dir = String(r.InstallLocation || '').trim().replace(/^"|"$/g, '');
    if (!dir && r.DisplayIcon) { let ico = String(r.DisplayIcon).split(',')[0].trim().replace(/^"|"$/g, ''); if (/\.exe$/i.test(ico)) dir = path.dirname(ico); }
    if (!existsDir(dir)) continue;
    dir = normDir(dir);
    // 跳过 Steam 游戏目录（由 Steam 扫描统一处理）、系统/软件目录
    if (/\\steamapps\\common\\/i.test(dir)) continue;
    if (/^[A-Z]:\\(Program Files|Program Files \(x86\)|Windows|ProgramData|Users\\[^\\]+\\AppData)(\\|$)/i.test(dir) && !/Tencent Games|Riot Games|EA Games|Epic Games/i.test(dir)) continue;
    if (/\\AppData\\|\\Program Files\\|\\Program Files \(x86\)\\WeGame\\apps|\\WeGameApps\\rail_user_data|\\ACLOS\\Launcher/i.test(dir + '\\')) continue;
    // 无畏契约：注册表指向 ACLOS 启动器根目录，纠正到真实游戏目录
    if (/无畏契约|VALORANT/i.test(name)) {
      for (const cand of [path.join(dir, 'Tencent Games', 'VALORANT'), dir]) {
        if (existsDir(cand) && existsDir(path.join(cand, 'live'))) {
          const info = collectDir(cand), exe = pickExe(cand, info, ['live\\VALORANT.exe', 'live\\ShooterGame\\Binaries\\Win64\\VALORANT-Win64-Shipping.exe']);
          if (exe) { out.push({ dir: normDir(cand), name: 'VALORANT', meta: VALORANT_META, exe, info, sizeOnDisk: info.size, source: 'registry', appid: '' }); }
          break;
        }
      }
      continue;
    }
    const info = collectDir(dir);
    if (info.size < 2 * 1024 * 1024 * 1024) continue;
    const exe = pickExe(dir, info, null);
    if (!exe || exe.size < 8 * 1024 * 1024) continue;
    out.push({ dir, name, meta: null, exe, info, sizeOnDisk: info.size, source: 'registry', appid: '' });
  }
  return out;
}

async function scanLocalGames(ctx) {
  const all = [
    ...scanSteam(), ...scanEpic(), ...scanWeGame(), ...scanStandalone(), ...(await scanRegistry()),
  ];
  const map = new Map();
  for (const c of all) {
    const k = normDir(c.dir).toLowerCase();
    if (!k || map.has(k)) continue;
    // 已在库中的游戏目录
    let existing = null;
    try {
      for (const g of (ctx.allGameDefs || [])) {
        let det = null;
        try { det = ctx.detectGamePath(g); } catch {}
        const gd = det && det.gameDir ? normDir(det.gameDir) : '';
        if (gd && (gd.toLowerCase() === k || k.startsWith(gd.toLowerCase() + '\\') || gd.toLowerCase().startsWith(k + '\\'))) { existing = g; break; }
      }
    } catch {}
    const meta = c.meta || {};
    let id = meta.id || '';
    const slugBase = id || ('custom_' + sha1(c.name + c.dir).slice(0, 8));
    const appid = c.appid || '';
    const cover = meta.cover || (appid ? `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appid}/library_600x900_2x.jpg` : '');
    const item = {
      key: sha1(k).slice(0, 12),
      id: slugBase,
      name: c.name,
      short: meta.short || (c.name.length > 18 ? c.name.slice(0, 18) + '…' : c.name),
      tagline: meta.tagline || (c.source === 'steam' ? 'Steam 已安装游戏 · 按需精校' : '本机已安装游戏 · 按需精校'),
      genres: meta.genres || ['动作', '冒险'],
      year: meta.year || '',
      cover,
      palette: meta.palette || null,
      gameDir: c.dir,
      exeRel: c.exe ? c.exe.rel : '',
      exePath: c.exe ? c.exe.abs : '',
      exeMB: c.exe ? +(c.exe.size / 1048576).toFixed(1) : 0,
      sizeBytes: c.sizeOnDisk || (c.info && c.info.size) || 0,
      source: c.source,
      appid,
      steamAppId: appid || null,
      alreadyInLibrary: !!existing,
      existingId: existing ? existing.id : '',
      existingName: existing ? (existing.short || existing.name) : '',
      sources: appid ? { steam: appid } : {},
    };
    map.set(k, item);
  }
  const list = [...map.values()].sort((a, b) => (Number(a.alreadyInLibrary) - Number(b.alreadyInLibrary)) || (b.sizeBytes - a.sizeBytes) || a.name.localeCompare(b.name));
  return { ok: true, total: list.length, newCount: list.filter(x => !x.alreadyInLibrary).length, items: list, scannedAt: new Date().toISOString(), rootsNote: 'Steam（含多库 libraryfolders.vdf）、Epic、WeGame、Riot/腾讯游戏目录与 Windows 注册表卸载项；空壳/补丁目录、反作弊与软件已过滤。' };
}

module.exports = { scanLocalGames };