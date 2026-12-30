'use strict';
/*
 * XI MOD 2.5.0 · Motrix 风格内置下载器（aria2c JSON-RPC 引擎）
 * 支持：HTTP/HTTPS/FTP/SFTP、BT 种子、磁力链接、Metalink/多文件种子选择、断点续传、限速、做种、历史记录。
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const net = require('net');
const crypto = require('crypto');
const { spawn } = require('child_process');
const S = require('./store');

const ROOT = S.dirs.root || path.resolve(__dirname, '..');
const DATA = path.join(S.dirs.data, 'v2', 'motrix');
const SETTINGS_FILE = path.join(DATA, 'settings.json');
const HISTORY_FILE = path.join(DATA, 'history.json');
const META_FILE = path.join(DATA, 'meta.json');
const SESSION_FILE = path.join(DATA, 'session.txt');
const LOG_FILE = path.join(DATA, 'aria2.log');
try { fs.mkdirSync(DATA, { recursive: true }); } catch {}

const DEFAULT_TRACKERS = [
  'udp://tracker.opentrackr.org:1337/announce',
  'udp://open.stealth.si:80/announce',
  'udp://tracker.torrent.eu.org:451/announce',
  'udp://exodus.desync.com:6969/announce',
  'udp://open.demonii.com:1337/announce',
  'udp://explodie.org:6969/announce',
  'udp://tracker.tiny-vps.com:6969/announce',
  'https://tracker.gbitt.info:443/announce',
  'http://tracker.openbittorrent.com:80/announce',
  'udp://tracker.bt4g.com:2095/announce',
];

function clampNum(n, a, b, d) { n = Number(n); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; }
function readJson(file, def) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return def; } }
function writeJson(file, obj) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
    fs.renameSync(tmp, file);
  } catch {}
}
function nowIso() { return new Date().toISOString(); }
function normDir(p) { return path.resolve(String(p || '').trim()); }
function defaultDownloadDir() {
  const home = os.homedir();
  return path.join(home, 'Downloads');
}
function defaultSettings() {
  return {
    downloadDir: defaultDownloadDir(),
    maxConcurrentDownloads: 5,
    split: 16,
    maxConnectionPerServer: 16,
    minSplitSize: '1M',
    globalDownloadLimit: 0,
    globalUploadLimit: 0,
    seedRatio: 1.0,
    seedTime: 0,
    listenPort: 21301,
    maxPeers: 64,
    autoAddTrackers: true,
    trackers: '',
  };
}
function sanitizeSettings(raw) {
  const d = defaultSettings();
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = { ...d };
  if (typeof src.downloadDir === 'string' && src.downloadDir.trim()) out.downloadDir = normDir(src.downloadDir);
  out.maxConcurrentDownloads = clampNum(src.maxConcurrentDownloads, 1, 50, d.maxConcurrentDownloads);
  out.split = clampNum(src.split, 1, 64, d.split);
  out.maxConnectionPerServer = clampNum(src.maxConnectionPerServer, 1, 64, d.maxConnectionPerServer);
  out.minSplitSize = ['1M', '4M', '8M', '16M', '32M'].includes(String(src.minSplitSize)) ? String(src.minSplitSize) : d.minSplitSize;
  out.globalDownloadLimit = clampNum(src.globalDownloadLimit, 0, 10000000, d.globalDownloadLimit);
  out.globalUploadLimit = clampNum(src.globalUploadLimit, 0, 10000000, d.globalUploadLimit);
  out.seedRatio = clampNum(src.seedRatio, 0, 100, d.seedRatio);
  out.seedTime = clampNum(src.seedTime, 0, 100000, d.seedTime);
  out.listenPort = clampNum(src.listenPort, 1024, 65535, d.listenPort);
  out.maxPeers = clampNum(src.maxPeers, 1, 1000, d.maxPeers);
  out.autoAddTrackers = src.autoAddTrackers !== false;
  out.trackers = String(src.trackers || '').split(/[\r\n,]+/).map(s => s.trim()).filter(Boolean).join('\n');
  return out;
}
function getSettings() { return sanitizeSettings(readJson(SETTINGS_FILE, defaultSettings())); }
function publicSettings() { return getSettings(); }
function writeSettings(s) { writeJson(SETTINGS_FILE, sanitizeSettings(s)); }
function limitArg(kb) {
  const n = Math.max(0, Math.round(Number(kb) || 0));
  return n > 0 ? String(n) + 'K' : '0';
}
function trackerOption(settings) {
  const list = [];
  if (settings.autoAddTrackers) list.push(...DEFAULT_TRACKERS);
  for (const t of String(settings.trackers || '').split(/[\r\n,]+/)) { const v = t.trim(); if (/^(udp|https?|wss?):\/\//i.test(v)) list.push(v); }
  return Array.from(new Set(list)).slice(0, 80).join(',');
}

/* ------------------------------------------------------------------ */
/* aria2c 可执行文件与进程管理                                           */
/* ------------------------------------------------------------------ */
function findAria2() {
  const cands = [
    process.env.XI_ARIA2C || '',
    path.join(ROOT, 'runtime', 'aria2c.exe'),
    path.join(ROOT, 'runtime', 'aria2c'),
    'D:\\motrix\\resources\\extra\\win32\\x64\\aria2c.exe',
  ].filter(Boolean);
  for (const c of cands) { try { if (fs.existsSync(c) && fs.statSync(c).isFile()) return c; } catch {} }
  return '';
}

const engine = { proc: null, port: 0, secret: '', version: '', starting: null, logTail: [], error: '' };
let rpcId = 0;

function pushLogLine(line) {
  const s = String(line || '').trim();
  if (!s) return;
  engine.logTail.push(s.slice(0, 500));
  if (engine.logTail.length > 20) engine.logTail.shift();
}
function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => { const p = srv.address().port; try { srv.close(() => resolve(p)); } catch { resolve(p); } });
  });
}
function rpc(method, params, timeoutMs) {
  const e = engine;
  if (!e.port || !e.secret) return Promise.reject(new Error('下载引擎尚未启动'));
  return new Promise((resolve, reject) => {
    const payload = Buffer.from(JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'aria2.' + method, params: ['token:' + e.secret, ...(params || [])] }), 'utf8');
    const req = http.request({
      host: '127.0.0.1', port: e.port, path: '/jsonrpc', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': payload.length },
    }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        let j = null;
        try { j = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch {}
        if (!j) return reject(new Error('aria2 返回了无法解析的数据'));
        if (j.error) {
          const er = new Error(j.error.message || ('aria2 错误 ' + j.error.code));
          er.ariaCode = j.error.code;
          return reject(er);
        }
        resolve(j.result);
      });
    });
    req.setTimeout(timeoutMs || 8000, () => { try { req.destroy(new Error('aria2 RPC 超时')); } catch {} });
    req.on('error', reject);
    req.end(payload);
  });
}

function spawnArgs(port, secret, s) {
  const args = [
    '--no-conf=true',
    '--enable-rpc=true',
    '--rpc-listen-all=false',
    '--rpc-allow-origin-all=true',
    '--rpc-listen-port=' + port,
    '--rpc-secret=' + secret,
    '--dir=' + s.downloadDir,
    '--continue=true',
    '--max-concurrent-downloads=' + s.maxConcurrentDownloads,
    '--split=' + s.split,
    '--max-connection-per-server=' + s.maxConnectionPerServer,
    '--min-split-size=' + s.minSplitSize,
    '--max-overall-download-limit=' + limitArg(s.globalDownloadLimit),
    '--max-overall-upload-limit=' + limitArg(s.globalUploadLimit),
    '--seed-ratio=' + s.seedRatio,
    '--seed-time=' + s.seedTime,
    '--listen-port=' + s.listenPort,
    '--dht-listen-port=' + s.listenPort,
    '--enable-dht=true',
    '--enable-dht6=false',
    '--bt-max-peers=' + s.maxPeers,
    '--bt-save-metadata=true',
    '--bt-detach-seed-only=true',
    '--bt-hash-check-seed=true',
    '--bt-tracker-connect-timeout=10',
    '--bt-tracker-timeout=10',
    '--enable-peer-exchange=true',
    '--peer-id-prefix=-TR3000-',
    '--peer-agent=Transmission/3.00',
    '--follow-torrent=mem',
    '--file-allocation=none',
    '--no-file-allocation-limit=64M',
    '--max-file-not-found=10',
    '--enable-http-keep-alive=true',
    '--enable-http-pipelining=false',
    '--http-accept-gzip=true',
    '--content-disposition-default-utf8=true',
    '--check-certificate=true',
    '--allow-piece-length-change=true',
    '--summary-interval=0',
    '--console-log-level=warn',
    '--log=' + LOG_FILE,
    '--log-level=warn',
    '--save-session=' + SESSION_FILE,
    '--save-session-interval=10',
  ];
  try {
    if (fs.existsSync(SESSION_FILE) && fs.statSync(SESSION_FILE).size > 0) args.push('--input-file=' + SESSION_FILE);
  } catch {}
  return args;
}

async function startEngine() {
  const exe = findAria2();
  if (!exe) throw new Error('未找到内置 aria2c 引擎（runtime/aria2c.exe），请重新下载完整安装包');
  const s = getSettings();
  try { fs.mkdirSync(s.downloadDir, { recursive: true }); } catch {}
  const port = await getFreePort();
  const secret = crypto.randomBytes(24).toString('hex');
  const args = spawnArgs(port, secret, s);
  let proc;
  try {
    proc = spawn(exe, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    throw new Error('启动 aria2 引擎失败：' + (e.message || e));
  }
  engine.proc = proc;
  engine.port = port;
  engine.secret = secret;
  engine.version = '';
  engine.error = '';
  engine.logTail = [];
  proc.stderr && proc.stderr.on('data', d => String(d).split(/\r?\n/).forEach(pushLogLine));
  proc.stdout && proc.stdout.on('data', d => String(d).split(/\r?\n/).forEach(pushLogLine));
  proc.on('error', e => { engine.error = e.message || String(e); pushLogLine(engine.error); });
  proc.on('exit', (code, signal) => {
    if (engine.proc === proc) {
      if (code && code !== 0) { engine.error = 'aria2 引擎退出（代码 ' + code + '）'; }
      engine.proc = null; engine.port = 0; engine.secret = '';
    }
  });
  // 等待 RPC 就绪
  const started = Date.now();
  while (Date.now() - started < 8000) {
    if (!engine.proc || engine.proc.exitCode != null) break;
    try {
      const v = await rpc('getVersion', [], 1500);
      engine.version = (v && (v.version || v.versionFull)) || '1.37.0';
      return engine;
    } catch { await new Promise(r => setTimeout(r, 120)); }
  }
  let tail = engine.logTail.slice(-6).join(' | ');
  try { if (!tail && fs.existsSync(LOG_FILE)) tail = fs.readFileSync(LOG_FILE, 'utf8').slice(-1000).replace(/\s+/g, ' '); } catch {}
  try { proc.kill(); } catch {}
  engine.proc = null; engine.port = 0; engine.secret = '';
  throw new Error('aria2 引擎启动失败' + (tail ? '：' + tail : '（请检查端口是否被占用）'));
}
async function ensureEngine() {
  if (engine.proc && engine.proc.exitCode == null && engine.port) return engine;
  if (engine.starting) return engine.starting;
  engine.starting = startEngine().finally(() => { engine.starting = null; });
  return engine.starting;
}
async function stopEngine(graceful) {
  if (!engine.proc) return;
  const proc = engine.proc;
  if (graceful) {
    try { await rpc('saveSession', [], 1500); } catch {}
    try { await rpc('shutdown', [], 1500); } catch {}
    for (let i = 0; i < 30 && proc.exitCode == null; i++) await new Promise(r => setTimeout(r, 100));
  }
  if (proc.exitCode == null) { try { proc.kill(); } catch {} }
  if (engine.proc === proc) { engine.proc = null; engine.port = 0; engine.secret = ''; }
}
async function restartEngine() {
  await stopEngine(true);
  return ensureEngine();
}
function shutdownSync() {
  try { if (engine.proc && engine.proc.exitCode == null) engine.proc.kill(); } catch {}
}
process.on('exit', shutdownSync);

/* ------------------------------------------------------------------ */
/* 错误码与任务归一化                                                   */
/* ------------------------------------------------------------------ */
const ARIA2_ERRORS = {
  1: '发生未知错误', 2: '下载超时', 3: '资源不存在（404）', 4: '服务器返回错误',
  5: '下载速度过慢，连接已断开', 6: '网络错误', 7: '未完成的下载', 8: '服务器不支持断点续传',
  9: '磁盘空间不足', 10: '分片大小不匹配', 11: '文件重复下载', 12: 'BT 种子解析失败 / Tracker 无响应',
  13: '文件已存在', 14: '文件重命名失败', 15: '无法打开已有文件（可能被占用）', 16: '无法创建新文件（路径不可写）',
  17: '文件读写失败', 18: '无法创建保存目录', 19: '域名解析失败', 20: 'Metalink 解析失败',
  21: 'FTP 命令失败', 22: 'HTTP 响应头异常', 23: '重定向次数过多', 24: 'HTTP 认证失败',
  25: 'BT 元数据解析失败', 26: 'BT 种子缺少 info 字段', 27: '磁力链接无效', 28: '下载参数错误',
  29: '无法连接远端服务器', 30: 'RPC 请求解析失败', 31: '暂停操作不合法', 32: '文件已存在但未能续传',
};
function errorText(t) {
  if (!t || !t.errorCode || String(t.errorCode) === '0') return '';
  const n = Number(t.errorCode);
  const base = ARIA2_ERRORS[n] || ('下载失败（错误码 ' + t.errorCode + '）');
  return t.errorMessage ? base + '：' + String(t.errorMessage).slice(0, 220) : base;
}
function safePathJoin(dir, p) {
  if (!p) return '';
  return path.isAbsolute(p) ? p : path.join(dir || '', p);
}
function baseName(p) {
  try { return path.basename(String(p).replace(/[\\/]+$/, '')); } catch { return String(p || ''); }
}
function uriFileName(uri) {
  try {
    const u = new URL(uri);
    const seg = u.pathname.split('/').filter(Boolean).pop() || '';
    const dec = decodeURIComponent(seg);
    return dec || u.hostname || 'download';
  } catch { return ''; }
}
function normalizeTask(t, kind, metaMap) {
  const gid = String(t.gid || '');
  const files = (Array.isArray(t.files) ? t.files : []).map(f => ({
    index: Number(f.index) || 0,
    path: String(f.path || ''),
    length: Number(f.length) || 0,
    completedLength: Number(f.completedLength) || 0,
    selected: f.selected !== 'false',
  }));
  const bt = t.bittorrent && typeof t.bittorrent === 'object' ? t.bittorrent : null;
  const uri = String((t.files && t.files[0] && t.files[0].uris && t.files[0].uris[0] && t.files[0].uris[0].uri) || '');
  const meta = metaMap[gid] || {};
  let name = String((bt && bt.info && bt.info.name) || '');
  if (!name && files.length) {
    if (files.length === 1) name = baseName(safePathJoin(t.dir, files[0].path));
    else {
      const rel = String(files[0].path || '').replace(/\\/g, '/').replace(/^([A-Za-z]:)?\/+/, '');
      const firstSeg = rel.split('/')[0];
      name = firstSeg || baseName(t.dir);
    }
  }
  if (!name && uri) name = uriFileName(uri);
  if (!name && meta.name) name = meta.name;
  if (!name) name = (String(uri).startsWith('magnet:') ? '磁力任务' : '下载任务') + ' ' + gid.slice(0, 6);
  if (/^\[METADATA\]/i.test(name)) name = '获取磁力元数据中…';
  const totalLength = Number(t.totalLength) || files.reduce((a, f) => a + (f.length || 0), 0);
  const completedLength = Number(t.completedLength) || 0;
  let status = String(t.status || 'waiting');
  if (status === 'active' && t.seeder === 'true' && totalLength > 0 && completedLength >= totalLength) status = 'seeding';
  const rawUri = uri || (bt && bt.infoHash ? 'magnet:?xt=urn:btih:' + bt.infoHash : '') || meta.uri || '';
  const isTorrent = !!(bt || /^magnet:/i.test(rawUri) || meta.source === 'torrent') || kind === 'torrent';
  const type = isTorrent ? 'bt' : (/^ftp:/i.test(rawUri) || /^sftp:/i.test(rawUri) ? 'ftp' : 'http');
  const filePath = files.length === 1 ? safePathJoin(t.dir, files[0].path) : '';
  const downloadSpeed = Number(t.downloadSpeed) || 0;
  const uploadSpeed = Number(t.uploadSpeed) || 0;
  const errorCode = Number(t.errorCode) || 0;
  const err = errorText(t);
  return {
    gid, status, type,
    name: String(name).slice(0, 300),
    uri: String(rawUri || ''),
    dir: String(t.dir || ''),
    filePath,
    files: files.map(f => ({ ...f, fullPath: safePathJoin(t.dir, f.path) })),
    totalLength, completedLength, downloadLength: Number(t.downloadLength) || completedLength, uploadLength: Number(t.uploadLength) || 0, downloadSpeed, uploadSpeed,
    connections: Number(t.connections) || 0,
    numSeeders: Number(t.numSeeders) || 0,
    seeder: t.seeder === 'true',
    infoHash: (bt && bt.infoHash) || '',
    errorCode, errorMessage: err,
    rawStatus: String(t.status || ''),
    progress: totalLength > 0 ? Math.min(100, Math.max(0, (completedLength / totalLength) * 100)) : (status === 'complete' ? 100 : 0),
    eta: downloadSpeed > 0 && totalLength > completedLength ? Math.round((totalLength - completedLength) / downloadSpeed) : 0,
    createdAt: meta.createdAt || '',
    completedAt: meta.completedAt || '',
    live: status !== 'complete' && status !== 'error' && status !== 'removed' ? true : false,
  };
}

let historyCache = null;
let metaCache = null;
let lastHistorySig = '';
function loadMeta() { if (!metaCache) metaCache = readJson(META_FILE, {}) || {}; return metaCache; }
function saveMeta() {
  if (!metaCache) return;
  const keys = Object.keys(metaCache);
  if (keys.length > 800) { for (const k of keys.slice(0, keys.length - 800)) delete metaCache[k]; }
  writeJson(META_FILE, metaCache);
}
function loadHistory() { if (!historyCache) historyCache = readJson(HISTORY_FILE, {}) || {}; return historyCache; }
function saveHistoryIfChanged() {
  const h = loadHistory();
  const keys = Object.keys(h);
  if (keys.length > 400) {
    keys.sort((a, b) => String(h[b].completedAt || '').localeCompare(String(h[a].completedAt || '')));
    for (const k of keys.slice(400)) delete h[k];
  }
  const sig = JSON.stringify(h);
  if (sig === lastHistorySig) return;
  lastHistorySig = sig;
  writeJson(HISTORY_FILE, h);
}

/* ------------------------------------------------------------------ */
/* 种子解析（bencode）                                                   */
/* ------------------------------------------------------------------ */
function decodeTorrent(buf) {
  if (!Buffer.isBuffer(buf) || !buf.length) throw new Error('种子文件内容为空');
  let i = 0;
  function parse() {
    if (i >= buf.length) throw new Error('种子文件不完整');
    const c = buf[i];
    if (c === 0x69) { // i...e
      const end = buf.indexOf(0x65, i + 1); if (end < 0) throw new Error('种子整数格式错误');
      const s = buf.slice(i + 1, end).toString('ascii'); i = end + 1;
      const n = Number(s); if (!Number.isFinite(n)) throw new Error('种子整数格式错误');
      return n;
    }
    if (c === 0x6c) { // l
      i++; const arr = [];
      while (i < buf.length && buf[i] !== 0x65) arr.push(parse());
      if (buf[i] !== 0x65) throw new Error('种子列表格式错误'); i++; return arr;
    }
    if (c === 0x64) { // d
      i++; const obj = {};
      while (i < buf.length && buf[i] !== 0x65) {
        const k = parse(); if (!Buffer.isBuffer(k)) throw new Error('种子字典键格式错误');
        obj[k.toString('utf8')] = parse();
      }
      if (buf[i] !== 0x65) throw new Error('种子字典格式错误'); i++; return obj;
    }
    if (c >= 0x30 && c <= 0x39) {
      const colon = buf.indexOf(0x3a, i); if (colon < 0) throw new Error('种子字符串格式错误');
      const len = Number(buf.slice(i, colon).toString('ascii')); if (!Number.isFinite(len) || len < 0) throw new Error('种子字符串长度错误');
      const start = colon + 1, end = start + len; if (end > buf.length) throw new Error('种子字符串越界');
      i = end; return buf.slice(start, end);
    }
    throw new Error('不是有效的 .torrent 种子文件');
  }
  const root = parse();
  if (!root || typeof root !== 'object' || !root.info) throw new Error('种子文件缺少 info 信息');
  const info = root.info;
  const pick = (o, keys) => { for (const k of keys) { if (o && o[k] != null) return o[k]; } return null; };
  const toStr = b => Buffer.isBuffer(b) ? b.toString('utf8') : (b == null ? '' : String(b));
  const name = toStr(pick(info, ['name.utf-8', 'name'])) || 'torrent';
  const files = [];
  if (Array.isArray(info.files)) {
    info.files.forEach((f, idx) => {
      const partsRaw = pick(f, ['path.utf-8', 'path']) || [];
      const parts = Array.isArray(partsRaw) ? partsRaw.map(toStr).filter(Boolean) : [];
      const rel = parts.length ? parts.join('/') : (name + '-' + (idx + 1));
      files.push({ index: idx + 1, path: rel, length: Number(f.length) || 0, selected: true });
    });
  } else {
    files.push({ index: 1, path: name, length: Number(info.length) || 0, selected: true });
  }
  const totalLength = files.reduce((a, f) => a + (f.length || 0), 0);
  return { name, totalLength, files, fileCount: files.length };
}
function parseTorrentInput(body) {
  let b64 = String((body && (body.base64 || body.dataUrl || body.torrent)) || '').trim();
  if (!b64) throw new Error('缺少 .torrent 种子文件内容');
  const m = /^data:application\/x-bittorrent;base64,(.+)$/i.exec(b64);
  if (m) b64 = m[1];
  b64 = b64.replace(/\s+/g, '');
  if (b64.length > 90 * 1024 * 1024) throw new Error('种子文件过大（超过 64MB）');
  const buf = Buffer.from(b64, 'base64');
  if (buf.length > 64 * 1024 * 1024) throw new Error('种子文件过大（超过 64MB）');
  const meta = decodeTorrent(buf);
  return { ...meta, base64: buf.toString('base64') };
}
function inspectTorrent(body) {
  const t = parseTorrentInput(body || {});
  return { ok: true, name: t.name, totalLength: t.totalLength, files: t.files, fileCount: t.fileCount };
}

/* ------------------------------------------------------------------ */
/* 引擎状态与任务列表                                                   */
/* ------------------------------------------------------------------ */
function cleanTaskForSave(t) {
  return {
    gid: t.gid, status: t.status, type: t.type, name: t.name, uri: t.uri, dir: t.dir, filePath: t.filePath,
    files: t.files, totalLength: t.totalLength, completedLength: t.completedLength, uploadLength: t.uploadLength || 0,
    infoHash: t.infoHash, errorCode: t.errorCode, errorMessage: t.errorMessage,
    createdAt: t.createdAt, completedAt: t.completedAt,
  };
}
async function getState() {
  await ensureEngine();
  const metaMap = loadMeta();
  const [active, waiting, stopped, stat, gv] = await Promise.all([
    rpc('tellActive', []).catch(() => []),
    rpc('tellWaiting', [0, 500]).catch(() => []),
    rpc('tellStopped', [0, 500]).catch(() => []),
    rpc('getGlobalStat', []).catch(() => ({})),
    rpc('getVersion', []).catch(() => ({ version: engine.version || '' })),
  ]);
  engine.version = (gv && gv.version) || engine.version || '';
  const rawMap = new Map();
  for (const t of active) rawMap.set(String(t.gid), { t, kind: 'active' });
  for (const t of waiting) rawMap.set(String(t.gid), { t, kind: 'waiting' });
  for (const t of stopped) rawMap.set(String(t.gid), { t, kind: 'stopped' });
  const followedParents = new Set();
  for (const { t } of rawMap.values()) {
    if (Array.isArray(t.followedBy) && t.followedBy.length) t.followedBy.forEach(g => followedParents.add(String(g)));
  }
  // 磁力元数据父任务 -> 子任务拼接 magnet 链接
  const parentUriByChild = new Map();
  for (const { t } of rawMap.values()) {
    if (Array.isArray(t.followedBy) && t.followedBy.length) {
      const puri = (t.files && t.files[0] && t.files[0].uris && t.files[0].uris[0] && t.files[0].uris[0].uri) || '';
      if (puri) for (const cg of t.followedBy) parentUriByChild.set(String(cg), puri);
    }
  }
  const liveTasks = [];
  const seen = new Set();
  const now = nowIso();
  let metaDirty = false;
  for (const [gid, { t, kind }] of rawMap.entries()) {
    if (followedParents.has(gid)) continue;
    if (parentUriByChild.has(gid) && t.files && t.files[0] && !t.files[0].uris?.length) {
      t.files[0].uris = [{ uri: parentUriByChild.get(gid), status: 'used' }];
    }
    if (!metaMap[gid]) { metaMap[gid] = { createdAt: now, source: t.bittorrent ? 'torrent' : 'url' }; metaDirty = true; }
    else if (kind === 'stopped' && !metaMap[gid].completedAt && ['complete', 'error'].includes(String(t.status))) {
      metaMap[gid].completedAt = now; metaDirty = true;
    }
    const task = normalizeTask(t, t.bittorrent ? 'torrent' : '', metaMap);
    liveTasks.push(task);
    seen.add(gid);
    if (kind === 'stopped' && ['complete', 'error'].includes(task.status)) {
      const h = loadHistory();
      const prev = h[gid];
      if (!prev || prev.status !== task.status || prev.completedLength !== task.completedLength) {
        h[gid] = cleanTaskForSave({ ...task, completedAt: task.completedAt || now });
      }
    }
  }
  if (metaDirty) saveMeta();
  saveHistoryIfChanged();
  // 补充历史（重启后 aria2 stopped 列表会清空）
  const hist = loadHistory();
  const histTasks = [];
  for (const gid of Object.keys(hist)) {
    if (seen.has(gid)) continue;
    const t = hist[gid];
    if (!t || !['complete', 'error'].includes(t.status)) continue;
    histTasks.push({ ...t, live: false, downloadSpeed: 0, uploadSpeed: 0, connections: 0, eta: 0, progress: t.totalLength > 0 ? Math.min(100, (t.completedLength / t.totalLength) * 100) : (t.status === 'complete' ? 100 : 0) });
  }
  histTasks.sort((a, b) => String(b.completedAt || '').localeCompare(String(a.completedAt || '')));
  const tasks = [...liveTasks, ...histTasks];
  return {
    ok: true,
    engine: { running: true, version: engine.version || 'aria2', binary: baseName(findAria2() || 'aria2c') },
    settings: publicSettings(),
    defaultDownloadDir: defaultDownloadDir(),
    stat: {
      downloadSpeed: Number(stat.downloadSpeed) || 0,
      uploadSpeed: Number(stat.uploadSpeed) || 0,
      numActive: Number(stat.numActive) || 0,
      numWaiting: Number(stat.numWaiting) || 0,
      numStopped: Number(stat.numStopped) || 0,
    },
    tasks,
    serverTime: now,
  };
}

/* ------------------------------------------------------------------ */
/* 添加任务、控制与删除                                                 */
/* ------------------------------------------------------------------ */
function validGid(gid) {
  const g = String(gid || '').trim();
  if (!/^[0-9a-fA-F]{8,32}$/.test(g)) throw new Error('任务 ID 无效');
  return g;
}
function splitUrls(input) {
  const arr = Array.isArray(input) ? input : String(input || '').split(/\r?\n/);
  const out = [];
  for (const raw of arr) {
    const line = String(raw || '').trim();
    if (!line) continue;
    if (/^magnet:\?/i.test(line)) {
      if (!/[?&]xt=urn:/i.test(line)) throw new Error('磁力链接格式不完整：' + line.slice(0, 80));
      out.push(line);
    } else if (/^(https?|ftp|sftp):\/\//i.test(line)) {
      try { const u = new URL(line); if (!u.hostname) throw new Error('缺少主机名'); out.push(u.href); }
      catch { throw new Error('链接格式不正确：' + line.slice(0, 100)); }
    } else {
      throw new Error('不支持的链接协议：' + line.slice(0, 100) + '（支持 HTTP / HTTPS / FTP / SFTP / magnet 磁力）');
    }
  }
  return out;
}
async function addTasks(body) {
  body = body || {};
  await ensureEngine();
  const s = getSettings();
  const dir = body.dir && String(body.dir).trim() ? normDir(body.dir) : s.downloadDir;
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { throw new Error('无法创建保存目录：' + dir + '（' + (e.message || e) + '）'); }
  const optsBase = {
    dir,
    continue: 'true',
    split: String(clampNum(body.options && body.options.split != null ? body.options.split : s.split, 1, 64, s.split)),
    'max-connection-per-server': String(clampNum(body.options && body.options.maxConnectionPerServer != null ? body.options.maxConnectionPerServer : s.maxConnectionPerServer, 1, 64, s.maxConnectionPerServer)),
    'min-split-size': s.minSplitSize,
    'seed-ratio': String(body.options && body.options.seedRatio != null ? clampNum(body.options.seedRatio, 0, 100, s.seedRatio) : s.seedRatio),
    'seed-time': String(body.options && body.options.seedTime != null ? clampNum(body.options.seedTime, 0, 100000, s.seedTime) : s.seedTime),
    'bt-save-metadata': 'true',
    'follow-torrent': 'mem',
    'user-agent': 'XI-MOD-Downloader/2.5.0',
  };
  if (body.paused) optsBase.pause = 'true';
  const taskLimit = Number(body.options && body.options.maxDownloadLimit);
  if (taskLimit > 0) optsBase['max-download-limit'] = String(Math.round(taskLimit)) + 'K';
  const tracker = trackerOption(s);
  const metaMap = loadMeta();
  const gids = [];
  let torrentInfo = null;
  if (body.torrent || body.base64 || body.dataUrl) {
    torrentInfo = parseTorrentInput(body);
    const opts = { ...optsBase };
    if (tracker) opts['bt-tracker'] = tracker;
    if (Array.isArray(body.selectedFiles) && body.selectedFiles.length) {
      const selected = Array.from(new Set(body.selectedFiles.map(n => Number(n)).filter(n => Number.isInteger(n) && n > 0))).sort((a, b) => a - b);
      const all = torrentInfo.files.map(f => f.index);
      if (selected.length && selected.length < all.length) opts['select-file'] = selected.join(',');
    }
    const gid = String(await rpc('addTorrent', [torrentInfo.base64, [], opts]));
    gids.push(gid);
    metaMap[gid] = { createdAt: nowIso(), source: 'torrent', name: torrentInfo.name, dir, uri: '' };
  }
  const urls = splitUrls(body.urls != null ? body.urls : body.url);
  if (!urls.length && !gids.length) throw new Error('请粘贴下载链接，或选择一个 .torrent 种子文件');
  for (let idx = 0; idx < urls.length; idx++) {
    const url = urls[idx];
    const opts = { ...optsBase };
    if (/^magnet:/i.test(url)) { if (tracker) opts['bt-tracker'] = tracker; }
    if (urls.length === 1 && body.filename && String(body.filename).trim()) {
      opts.out = String(body.filename).trim().replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 200);
    }
    const gid = String(await rpc('addUri', [[url], opts]));
    gids.push(gid);
    metaMap[gid] = { createdAt: nowIso(), source: 'url', uri: url, name: uriFileName(url), dir };
  }
  saveMeta();
  try { await rpc('saveSession', [], 1200); } catch {}
  return { ok: true, gids, count: gids.length, tasks: gids.map(g => ({ gid: g })) };
}

async function lookupTask(gid) {
  try { return await rpc('tellStatus', [gid]); } catch { return null; }
}
function findKnownTask(gid) {
  const meta = loadMeta()[gid];
  const hist = loadHistory()[gid];
  return { meta: meta || {}, hist: hist || null };
}
async function pauseTask(gid) {
  gid = validGid(gid); await ensureEngine();
  try { await rpc('pause', [gid]); } catch (e) {
    const t = await lookupTask(gid);
    const known = findKnownTask(gid);
    if (!t && known.hist) throw new Error('这个任务已经结束，不能暂停');
    if (t && ['complete', 'error', 'removed'].includes(String(t.status))) throw new Error('任务已经结束，不能暂停');
    throw new Error('暂停失败：' + (e.message || e));
  }
  try { await rpc('saveSession', [], 1000); } catch {}
  return { ok: true, gid };
}
async function resumeTask(gid) {
  gid = validGid(gid); await ensureEngine();
  const t = await lookupTask(gid);
  if (!t) {
    const known = findKnownTask(gid);
    if (known.hist) throw new Error('这个任务已经结束，请点“重新下载”');
    throw new Error('未找到该任务');
  }
  try { await rpc('unpause', [gid]); } catch (e) { throw new Error('继续下载失败：' + (e.message || e)); }
  try { await rpc('saveSession', [], 1000); } catch {}
  return { ok: true, gid };
}
async function removeTask(gid, deleteFile) {
  gid = validGid(gid); await ensureEngine();
  const meta = loadMeta()[gid] || {};
  const hist = loadHistory()[gid] || null;
  const live = await lookupTask(gid);
  const task = live ? normalizeTask(live, live.bittorrent ? 'torrent' : '', {}) : hist;
  let removedLive = false;
  if (live) {
    const st = String(live.status || '');
    try {
      if (['active', 'waiting', 'paused'].includes(st)) await rpc('forceRemove', [gid]);
      else await rpc('removeDownloadResult', [gid]);
      removedLive = true;
    } catch (e) {
      try { await rpc('removeDownloadResult', [gid]); removedLive = true; } catch {}
    }
  }
  delete loadHistory()[gid];
  delete loadMeta()[gid];
  saveMeta(); saveHistoryIfChanged();
  let deletedFiles = 0;
  if (deleteFile && task) {
    const dir = path.resolve(String(task.dir || meta.dir || ''));
    const files = Array.isArray(task.files) && task.files.length ? task.files : (task.filePath ? [{ fullPath: task.filePath }] : []);
    for (const f of files) {
      if (f.selected === false) continue;
      const p = path.resolve(String(f.fullPath || f.path || ''));
      if (!p || !dir || !(p === dir || p.startsWith(dir + path.sep))) continue;
      try { if (fs.existsSync(p) && fs.statSync(p).isFile()) { fs.unlinkSync(p); deletedFiles++; } } catch {}
      try { const ctl = p + '.aria2'; if (fs.existsSync(ctl)) fs.unlinkSync(ctl); } catch {}
    }
  }
  try { await rpc('saveSession', [], 1000); } catch {}
  return { ok: true, gid, deletedFiles, removedLive };
}
async function retryTask(gid) {
  gid = validGid(gid);
  const meta = loadMeta()[gid] || {};
  const hist = loadHistory()[gid] || null;
  let uri = meta.uri || '';
  if (!uri && hist) uri = hist.uri || '';
  if (!uri && hist && hist.infoHash) uri = 'magnet:?xt=urn:btih:' + hist.infoHash;
  if (!uri) throw new Error('找不到原始下载链接，无法重新下载（BT 种子任务请重新选择种子文件）');
  const dir = (hist && hist.dir) || meta.dir || '';
  const r = await addTasks({ urls: uri, dir });
  return { ...r, retriedFrom: gid };
}
async function setTaskLimit(gid, limitKB) {
  gid = validGid(gid); await ensureEngine();
  const kb = clampNum(limitKB, 0, 10000000, 0);
  const option = kb > 0 ? String(Math.round(kb)) + 'K' : '0';
  try { await rpc('changeOption', [gid, { 'max-download-limit': option }]); }
  catch (e) { throw new Error('设置任务限速失败：' + (e.message || e)); }
  return { ok: true, gid, maxDownloadLimit: kb };
}
async function pauseAll() { await ensureEngine(); try { await rpc('pauseAll', []); } catch (e) { throw new Error('全部暂停失败：' + (e.message || e)); } return { ok: true }; }
async function resumeAll() { await ensureEngine(); try { await rpc('unpauseAll', []); } catch (e) { throw new Error('全部继续失败：' + (e.message || e)); } return { ok: true }; }
async function clearCompleted() {
  await ensureEngine();
  const stopped = await rpc('tellStopped', [0, 500]).catch(() => []);
  const hist = loadHistory();
  let count = 0;
  for (const t of stopped) {
    if (String(t.status) !== 'complete') continue;
    const gid = String(t.gid);
    try { await rpc('removeDownloadResult', [gid]); } catch {}
    delete hist[gid]; delete loadMeta()[gid]; count++;
  }
  for (const gid of Object.keys(hist)) {
    if (hist[gid] && hist[gid].status === 'complete') { delete hist[gid]; delete loadMeta()[gid]; count++; }
  }
  saveMeta(); saveHistoryIfChanged();
  return { ok: true, removed: count };
}
async function openTaskPath(gid, mode) {
  gid = validGid(gid);
  const meta = loadMeta()[gid] || {};
  const hist = loadHistory()[gid] || null;
  let task = null;
  try { const live = await rpc('tellStatus', [gid]); if (live) task = normalizeTask(live, live.bittorrent ? 'torrent' : '', {}); } catch {}
  if (!task && hist) task = hist;
  let target = task ? (mode === 'file' ? (task.filePath || (task.files && task.files.find(f => f.selected !== false && f.fullPath) || {}).fullPath || '') : (task.dir || '')) : '';
  if (!target && meta.dir) target = meta.dir;
  if (!target) throw new Error('找不到任务路径');
  if (mode === 'file') {
    if (!fs.existsSync(target)) { const d = task && task.dir; if (d && fs.existsSync(d)) target = d; else throw new Error('文件已被移动或删除'); }
    spawn('explorer.exe', ['/select,', target], { detached: true, stdio: 'ignore', windowsHide: false }).unref();
  } else {
    if (!fs.existsSync(target)) { try { fs.mkdirSync(target, { recursive: true }); } catch { throw new Error('目录不存在：' + target); } }
    spawn('explorer.exe', [target], { detached: true, stdio: 'ignore', windowsHide: false }).unref();
  }
  return { ok: true, path: target };
}
function openDirectory(dir) {
  const d = normDir(dir || getSettings().downloadDir);
  if (!fs.existsSync(d)) { try { fs.mkdirSync(d, { recursive: true }); } catch { throw new Error('目录不存在：' + d); } }
  try { spawn('explorer.exe', [d], { detached: true, stdio: 'ignore', windowsHide: false }).unref(); } catch (e) { throw new Error('打开目录失败：' + (e.message || e)); }
  return { ok: true, path: d };
}
async function saveSettings(patch) {
  const old = getSettings();
  const next = sanitizeSettings({ ...old, ...(patch || {}) });
  if (!next.downloadDir) next.downloadDir = defaultDownloadDir();
  try { fs.mkdirSync(next.downloadDir, { recursive: true }); } catch (e) { throw new Error('无法创建下载目录：' + next.downloadDir + '（' + (e.message || e) + '）'); }
  writeSettings(next);
  if (engine.proc && engine.proc.exitCode == null) {
    if (old.listenPort !== next.listenPort) {
      await restartEngine();
    } else {
      try {
        await rpc('changeGlobalOption', [{
          'max-overall-download-limit': limitArg(next.globalDownloadLimit),
          'max-overall-upload-limit': limitArg(next.globalUploadLimit),
          'max-concurrent-downloads': String(next.maxConcurrentDownloads),
          'seed-ratio': String(next.seedRatio),
          'seed-time': String(next.seedTime),
        }]);
      } catch {}
    }
  }
  return { ok: true, settings: publicSettings(), defaultDownloadDir: defaultDownloadDir(), restarted: old.listenPort !== next.listenPort };
}

module.exports = {
  getState, getSettings, publicSettings, saveSettings, inspectTorrent, addTasks,
  pauseTask, resumeTask, removeTask, retryTask, setTaskLimit, pauseAll, resumeAll, clearCompleted,
  openTaskPath, openDirectory, ensureEngine, restartEngine, stopEngine, findAria2,
};
