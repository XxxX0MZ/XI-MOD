'use strict';
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');
const dns = require('dns');
const net = require('net');

function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true }); return dir; }
function exists(p) { try { return fs.existsSync(p); } catch { return false; } }
function isFile(p) { try { return fs.statSync(p).isFile(); } catch { return false; } }
function isDir(p) { try { return fs.statSync(p).isDirectory(); } catch { return false; } }

function readJson(file, fallback = null) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch { return fallback; }
}
function writeJson(file, data) {
  ensureDir(path.dirname(file));
  const tmp = file + '.tmp-' + process.pid + '-' + Date.now();
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}
function uid(prefix = '') { return (prefix ? prefix + '_' : '') + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex'); }
function safeName(name, fallback = 'mod') {
  let s = String(name || '').replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_').replace(/\s+/g, ' ').trim().replace(/[. ]+$/g, '');
  if (!s) s = fallback;
  if (s.length > 120) s = s.slice(0, 120);
  return s;
}
function safeId(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'mod'; }
function isSubPath(base, target) {
  if (!base || !target) return false;
  let b = path.resolve(String(base));
  let t = path.resolve(String(target));
  if (process.platform === 'win32') { b = b.toLowerCase(); t = t.toLowerCase(); }
  if (t === b) return true;
  const rel = path.relative(b, t);
  return !!rel && rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
}

/* 网络安全：只允许访问公网 http/https 地址（含 IPv4/IPv6/DNS 解析检查） */
function isPrivateIp(ip) {
  let v = String(ip || '').trim().toLowerCase();
  if (v.startsWith('[') && v.endsWith(']')) v = v.slice(1, -1);
  const zone = v.indexOf('%'); if (zone >= 0) v = v.slice(0, zone);
  if (v.startsWith('::ffff:')) {
    const rest = v.slice(7);
    if (net.isIPv4(rest)) return isPrivateIp(rest);
  }
  let mapped = /^(?:::ffff:|0:0:0:0:0:ffff:)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(v);
  if (mapped) {
    const hi = parseInt(mapped[1], 16), lo = parseInt(mapped[2], 16);
    return isPrivateIp([(hi >> 8) & 255, hi & 255, (lo >> 8) & 255, lo & 255].join('.'));
  }
  if (v.startsWith('::')) return true;
  if (v.startsWith('64:ff9b:') || v.startsWith('2001:db8:') || v.startsWith('100::')) return true;
  if (net.isIPv4(v)) {
    const p = v.split('.').map(x => Number(x));
    if (p.some(x => !Number.isFinite(x) || x < 0 || x > 255)) return true;
    if (p[0] === 0 || p[0] === 10 || p[0] === 127) return true;
    if (p[0] === 169 && p[1] === 254) return true;
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true;
    if (p[0] === 192 && p[1] === 168) return true;
    if (p[0] === 100 && p[1] >= 64 && p[1] <= 127) return true;
    if (p[0] === 198 && (p[1] === 18 || p[1] === 19)) return true;
    if (p[0] >= 224) return true;
    return false;
  }
  if (v === '::1' || v === '::' || v === '0:0:0:0:0:0:0:1' || v === '0:0:0:0:0:0:0:0') return true;
  if (v.startsWith('fe8') || v.startsWith('fe9') || v.startsWith('fea') || v.startsWith('feb')) return true;
  if (v.startsWith('fc') || v.startsWith('fd') || v.startsWith('ff')) return true;
  if (v.startsWith('fec') || v.startsWith('fed') || v.startsWith('fee') || v.startsWith('fef')) return true;
  return false;
}
async function assertPublicHttpUrl(raw) {
  let u;
  try { u = new URL(String(raw || '').trim()); } catch { throw new Error('链接格式不正确'); }
  if (!/^https?:$/i.test(u.protocol)) throw new Error('只支持 http/https 链接');
  let host = String(u.hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) throw new Error('链接缺少主机名');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) throw new Error('不允许访问本机或内网地址');
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('不允许访问本机或内网地址');
    return u;
  }
  if (!host.includes('.')) throw new Error('不允许访问本机或内网地址');
  let addrs = [];
  try { addrs = await dns.promises.lookup(host, { all: true, verbatim: true }); } catch { throw new Error('域名解析失败：' + host); }
  if (!addrs.length) throw new Error('域名解析失败：' + host);
  for (const a of addrs) if (isPrivateIp(a.address)) throw new Error('不允许访问本机或内网地址');
  return u;
}

/* Windows DPAPI：本机当前用户加密保存 API Key，不落明文 */
function dpapiProtect(plain) {
  const input = Buffer.from(String(plain || ''), 'utf8').toString('base64');
  if (process.platform !== 'win32') throw new Error('DPAPI 仅支持 Windows');
  const script = "Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()); $o=[System.Security.Cryptography.ProtectedData]::Protect($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Out.Write([Convert]::ToBase64String($o))";
  const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { input, encoding: 'utf8', timeout: 15000, windowsHide: true }).trim();
  if (!out) throw new Error('DPAPI 加密失败');
  return 'dpapi:' + out;
}
const dpapiCache = new Map();
function dpapiUnprotect(blob) {
  const raw = String(blob || '');
  if (!raw.startsWith('dpapi:')) return raw;
  if (dpapiCache.has(raw)) return dpapiCache.get(raw);
  if (process.platform !== 'win32') return '';
  const script = "Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()); $o=[System.Security.Cryptography.ProtectedData]::Unprotect($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Out.Write([Convert]::ToBase64String($o))";
  try {
    const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { input: raw.slice(6), encoding: 'utf8', timeout: 15000, windowsHide: true }).trim();
    const plain = Buffer.from(out, 'base64').toString('utf8'); dpapiCache.set(raw, plain); return plain;
  } catch { return ''; }
}
function walkFiles(dir, base = dir, out = []) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (e.name === '__MACOSX' || e.name === '.DS_Store' || e.name === 'Thumbs.db') continue;
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '.git' || e.name === 'node_modules') continue;
      walkFiles(abs, base, out);
    } else if (e.isFile()) {
      out.push(path.relative(base, abs).replace(/\\/g, '/'));
    }
  }
  return out;
}
function walkEntries(dir, base = dir, out = []) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (e.name === '__MACOSX' || e.name === '.DS_Store' || e.name === 'Thumbs.db') continue;
    const abs = path.join(dir, e.name);
    const rel = path.relative(base, abs).replace(/\\/g, '/');
    if (e.isDirectory()) { out.push({ rel, abs, dir: true }); walkEntries(abs, base, out); }
    else if (e.isFile()) out.push({ rel, abs, dir: false });
  }
  return out;
}
function rmrf(p) { try { fs.rmSync(p, { recursive: true, force: true, maxRetries: 3, retryDelay: 80 }); } catch {} }
function copyFile(src, dest) { ensureDir(path.dirname(dest)); fs.copyFileSync(src, dest); }
function copyDir(src, dest) {
  ensureDir(dest);
  fs.cpSync(src, dest, { recursive: true, force: true, filter: (s) => !/[\\/]\.git([\\/]|$)/.test(s) });
}
function sha256File(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    const st = fs.createReadStream(file).on('data', d => h.update(d)).on('error', reject).on('end', () => resolve(h.digest('hex')));
  });
}
function readTextSafe(file, maxBytes = 120000) {
  try {
    const fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(maxBytes);
    const n = fs.readSync(fd, buf, 0, maxBytes, 0);
    fs.closeSync(fd);
    return buf.slice(0, n).toString('utf8').replace(/^\uFEFF/, '');
  } catch { return ''; }
}
function formatSize(n) {
  n = Number(n) || 0;
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
  if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(n < 10485760 ? 2 : 1) + ' MB';
  return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
}
function nowIso() { return new Date().toISOString(); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function run(cmd, args = [], opts = {}) {
  return new Promise((resolve) => {
    let child;
    try { child = spawn(cmd, args, { windowsHide: true, ...opts.spawn || {} }); }
    catch (e) { return resolve({ code: -1, stdout: '', stderr: String(e && e.message || e) }); }
    let stdout = '', stderr = '', done = false;
    const timer = setTimeout(() => { try { child.kill(); } catch {} }, opts.timeout || 60000);
    child.stdout && child.stdout.on('data', d => { if (stdout.length < 8e6) stdout += d.toString('utf8'); });
    child.stderr && child.stderr.on('data', d => { if (stderr.length < 2e6) stderr += d.toString('utf8'); });
    child.on('error', e => { if (done) return; done = true; clearTimeout(timer); resolve({ code: -1, stdout, stderr: String(e && e.message || e) }); });
    child.on('close', code => { if (done) return; done = true; clearTimeout(timer); resolve({ code: code == null ? -1 : code, stdout, stderr }); });
    if (opts.input != null) { try { child.stdin.write(opts.input); child.stdin.end(); } catch {} }
  });
}

async function httpText(url, opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeout || 15000);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: { 'User-Agent': 'XI-MOD/2.3.9', 'Accept': opts.accept || '*/*', ...(opts.headers || {}) },
      signal: ctrl.signal,
    });
    const buf = Buffer.from(await res.arrayBuffer());
    return { ok: res.ok, status: res.status, url: res.url || url, headers: res.headers, text: buf.toString('utf8'), buffer: buf };
  } finally { clearTimeout(timer); }
}

async function downloadToFile(url, dest, opts = {}) {
  ensureDir(path.dirname(dest));
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeout || 300000);
  let res;
  try {
    res = await fetch(url, {
      redirect: 'follow',
      headers: { 'User-Agent': 'XI-MOD/2.3.9', ...(opts.headers || {}) },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error('下载失败：HTTP ' + res.status);
    const len = Number(res.headers.get('content-length') || 0);
    if (len > (opts.maxBytes || 1073741824)) throw new Error('文件过大，已取消下载（' + formatSize(len) + '）');
    const ws = fs.createWriteStream(dest + '.part');
    let received = 0;
    for await (const chunk of res.body) {
      received += chunk.length;
      if (received > (opts.maxBytes || 1073741824)) throw new Error('文件过大，已取消下载');
      if (!ws.write(chunk)) await new Promise(r => ws.once('drain', r));
    }
    await new Promise((resolve, reject) => ws.end(() => resolve()).on('error', reject));
    fs.renameSync(dest + '.part', dest);
    return { dest, size: received, finalUrl: res.url || url };
  } catch (e) {
    try { fs.rmSync(dest + '.part', { force: true }); } catch {}
    throw e;
  } finally { clearTimeout(timer); }
}

module.exports = {
  ensureDir, exists, isFile, isDir, readJson, writeJson, uid, safeName, safeId, isSubPath, walkFiles, walkEntries,
  rmrf, copyFile, copyDir, sha256File, readTextSafe, formatSize, nowIso, sleep, run, httpText, downloadToFile,
  isPrivateIp, assertPublicHttpUrl, dpapiProtect, dpapiUnprotect,
};