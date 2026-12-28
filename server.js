'use strict';
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const U = require('./lib/util');
const S = require('./lib/store');
const P = require('./lib/prereqs');
const A = require('./lib/analyzer');
const I = require('./lib/installer');
const L = require('./lib/library');
const D = require('./lib/discovery');
const LAUNCH = require('./lib/launchers');
const AI = require('./lib/ai');
const CATALOG = require('./lib/catalog');
const TRANSLATE = require('./lib/translate');
const MODCOMMUNITY = require('./lib/modcommunity');
const FEEDBACK = require('./lib/feedback');
const V2 = require('./lib/v2');

const APP_VERSION = '2.3.25';
const LOCAL_TOKEN = String(process.env.VICEMOD_TOKEN || '').trim() || crypto.randomBytes(24).toString('base64url');
const PUBLIC_DIR = path.join(__dirname, 'public');
const HOST = '127.0.0.1';

function json(res, status, obj) {
  const body = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  res.end(body);
}
function fail(res, status, err, extra) {
  const msg = err && err.message ? err.message : String(err || '未知错误');
  json(res, status, { ok: false, error: msg, ...(extra || {}) });
}
function readJsonBody(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > limit) { reject(new Error('请求内容过大')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new Error('请求格式不是合法 JSON')); }
    });
    req.on('error', reject);
  });
}

function mimeFor(file) {
  const e = path.extname(file).toLowerCase();
  return ({ '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.woff2': 'font/woff2' })[e] || 'application/octet-stream';
}
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname.split('?')[0]);
  if (rel === '/' || rel === '') rel = '/v2.html';
  if (rel === '/classic') rel = '/index.html';
  const file = path.resolve(PUBLIC_DIR, '.' + rel);
  if (!U.isSubPath(PUBLIC_DIR, file) || !U.isFile(file)) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); return; }
  const data = fs.readFileSync(file);
  res.writeHead(200, { 'Content-Type': mimeFor(file), 'Content-Length': data.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  res.end(data);
}

function psEncoded(script) { return Buffer.from(script, 'utf16le').toString('base64'); }
function runPowerShell(script, timeout = 300000, interactive = false) {
  return new Promise((resolve) => {
    const b64 = psEncoded(script);
    const args = ['-NoProfile', '-STA'];
    if (!interactive) args.push('-NonInteractive');
    args.push('-ExecutionPolicy', 'Bypass', '-EncodedCommand', b64);
    const child = spawn('powershell.exe', args, { windowsHide: true });
    let out = '', err = '', done = false;
    const timer = setTimeout(() => { try { child.kill(); } catch {} }, timeout);
    child.stdout.on('data', d => out += d.toString('utf8'));
    child.stderr.on('data', d => err += d.toString('utf8'));
    child.on('error', e => { if (!done) { done = true; clearTimeout(timer); resolve({ code: -1, stdout: out, stderr: String(e.message || e) }); } });
    child.on('close', code => { if (!done) { done = true; clearTimeout(timer); resolve({ code: code == null ? -1 : code, stdout: out, stderr: err }); } });
  });
}

async function pickNative(kind, initial) {
  let script;
  // Windows 原生选择框：用置顶(Opacity=0)的 owner 窗体把对话框带到最前面，
  // 避免模态窗口被 XI MOD 主窗口盖在背后，用户点了「浏览」却看起来毫无反应。
  const ownerSetup = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$promoteCode = @'
using System;
using System.Runtime.InteropServices;
public class XiWinPromote {
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool attach);
  public static bool Promote(IntPtr owner) {
    IntPtr found = IntPtr.Zero;
    EnumWindows((h, l) => { if (IsWindowVisible(h) && GetWindow(h, 4) == owner) { found = h; return false; } return true; }, IntPtr.Zero);
    if (found == IntPtr.Zero) return false;
    uint pid; uint fgThread = GetWindowThreadProcessId(GetForegroundWindow(), out pid);
    uint me = GetCurrentThreadId();
    AttachThreadInput(me, fgThread, true);
    SetWindowPos(found, new IntPtr(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0040);
    BringWindowToTop(found);
    SetForegroundWindow(found);
    AttachThreadInput(me, fgThread, false);
    return GetForegroundWindow() == found;
  }
}
'@
Add-Type -TypeDefinition $promoteCode -ErrorAction SilentlyContinue
$owner = New-Object System.Windows.Forms.Form
$owner.Text = 'XI MOD 选择窗口'
$owner.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen
$owner.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::None
$owner.ShowInTaskbar = $false
$owner.TopMost = $true
$owner.Opacity = 0
$owner.Width = 2; $owner.Height = 2
$owner.Show()
$owner.Activate()
`;
  const promoteTimer = `
$script:xiPromoteCount = 0
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 120
$timer.Add_Tick({
  $script:xiPromoteCount++
  try { [XiWinPromote]::Promote($owner.Handle) | Out-Null } catch {}
  if ($script:xiPromoteCount -ge 30) { try { $timer.Stop() } catch {} }
})
$timer.Start()
`;
  if (kind === 'folder') {
    const initialDir = String(initial || '').trim().replace(/'/g, "''");
    script = ownerSetup + promoteTimer + `
$modernCode = @'
using System;
using System.Runtime.InteropServices;
public static class XiModernFolderPicker {
  [ComImport, Guid("DC1C5A9C-E88A-4dde-A5A1-60F82A20AEF7")] class FileOpenDialogRCW { }
  [ComImport, Guid("d57c7288-d4ad-4768-be02-9d969532d960"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IFileOpenDialog {
    [PreserveSig] int Show(IntPtr parent);
    void SetFileTypes(uint cFileTypes, IntPtr rgFilterSpec);
    void SetFileTypeIndex(uint iFileType);
    void GetFileTypeIndex(out uint piFileType);
    void Advise(IntPtr pfde, out uint pdwCookie);
    void Unadvise(uint pdwCookie);
    void SetOptions(uint fos);
    void GetOptions(out uint pfos);
    void SetDefaultFolder(IShellItem psi);
    void SetFolder(IShellItem psi);
    void GetFolder(out IShellItem ppsi);
    void GetCurrentSelection(out IShellItem ppsi);
    void SetFileName([MarshalAs(UnmanagedType.LPWStr)] string pszName);
    void GetFileName([MarshalAs(UnmanagedType.LPWStr)] out string pszName);
    void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string pszTitle);
    void SetOkButtonLabel([MarshalAs(UnmanagedType.LPWStr)] string pszText);
    void SetFileNameLabel([MarshalAs(UnmanagedType.LPWStr)] string pszLabel);
    void GetResult(out IShellItem ppsi);
    void AddPlace(IShellItem psi, int fdap);
    void SetDefaultExtension([MarshalAs(UnmanagedType.LPWStr)] string pszDefaultExtension);
    void Close(int hr);
    void SetClientGuid(ref Guid guid);
    void ClearClientData();
    void SetFilter(IntPtr pFilter);
    void GetResults(out IntPtr ppenum);
    void GetSelectedItems(out IntPtr ppsai);
  }
  [ComImport, Guid("43826d1e-e718-42ee-bc55-a1e261c37bfe"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IShellItem {
    void BindToHandler(IntPtr pbc, ref Guid bhid, ref Guid riid, out IntPtr ppv);
    void GetParent(out IShellItem ppsi);
    void GetDisplayName(uint sigdnName, out IntPtr ppszName);
    void GetAttributes(uint sfgaoMask, out uint psfgaoAttribs);
    void Compare(IShellItem psi, uint hint, out int piOrder);
  }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
  static extern int SHCreateItemFromParsingName(string pszPath, IntPtr pbc, ref Guid riid, out IShellItem ppv);
  public static string Pick(IntPtr owner, string title, string initial) {
    IFileOpenDialog dlg = (IFileOpenDialog)new FileOpenDialogRCW();
    try {
      uint opts;
      dlg.GetOptions(out opts);
      opts |= 0x00000020u | 0x00000040u | 0x00000800u;
      dlg.SetOptions(opts);
      if (!String.IsNullOrEmpty(title)) dlg.SetTitle(title);
      if (!String.IsNullOrEmpty(initial)) {
        try {
          Guid guid = new Guid("43826d1e-e718-42ee-bc55-a1e261c37bfe");
          IShellItem item;
          if (SHCreateItemFromParsingName(initial, IntPtr.Zero, ref guid, out item) == 0 && item != null) dlg.SetFolder(item);
        } catch { }
      }
      int hr = dlg.Show(owner);
      if (hr != 0) return null;
      IShellItem result;
      dlg.GetResult(out result);
      if (result == null) return null;
      IntPtr ptr;
      result.GetDisplayName(0x80058000u, out ptr);
      if (ptr == IntPtr.Zero) return null;
      string path = Marshal.PtrToStringUni(ptr);
      Marshal.FreeCoTaskMem(ptr);
      return path;
    } finally {
      try { Marshal.ReleaseComObject(dlg); } catch { }
    }
  }
}
'@
Add-Type -TypeDefinition $modernCode -ErrorAction Stop
$picked = [XiModernFolderPicker]::Pick($owner.Handle, '选择文件夹（顶部地址栏可直接粘贴 / 复制路径）', '${initialDir}')
try { $timer.Stop() } catch {}; try { $owner.Close(); $owner.Dispose() } catch {}
if ($picked) { @($picked) | ConvertTo-Json -Compress } else { '[]' }
`;
  } else {
    script = ownerSetup + promoteTimer + `
$d = New-Object System.Windows.Forms.OpenFileDialog
$d.Title = '选择 Mod 压缩包或成品文件（XI MOD）'
$d.Multiselect = $true
$d.Filter = 'Mod 压缩包 / 成品|*.zip;*.7z;*.rar;*.asi;*.dll;*.luau;*.rpf;*.kawpak|ZIP 压缩包|*.zip|所有文件|*.*'
try { $r = $d.ShowDialog($owner) } finally { try { $timer.Stop() } catch {}; try { $owner.Close(); $owner.Dispose() } catch {} }
if ($r -eq [System.Windows.Forms.DialogResult]::OK) { @($d.FileNames) | ConvertTo-Json -Compress } else { '[]' }
`;
  }
  const r = await runPowerShell(script, 300000, true);
  if (r.code !== 0) throw new Error('打开文件选择器失败：' + (r.stderr || '').slice(0, 200));
  try {
    const j = JSON.parse((r.stdout || '[]').trim().split(/\r?\n/).filter(Boolean).pop() || '[]');
    return Array.isArray(j) ? j : (j ? [j] : []);
  } catch { return []; }
}

async function openExternalUrl(rawUrl) {
  if (!/^https?:\/\//i.test(String(rawUrl || ''))) throw new Error('只能打开 http/https 链接');
  const escaped = String(rawUrl).replace(/'/g, "''");
  const r = await runPowerShell(`Start-Process -FilePath '${escaped}'`, 15000);
  if (r.code !== 0) throw new Error('无法打开浏览器：' + (r.stderr || '').slice(0, 160));
  return true;
}

async function openLibraryPath(id) {
  const lib = await L.getLibrary(S.getConfig());
  const item = lib.items.find(x => x.id === id);
  if (!item) throw new Error('找不到这个 Mod');
  const target = (item.paths || [])[0];
  if (!target) throw new Error('没有可打开的路径');
  if (!U.exists(target)) throw new Error('路径不存在：' + target);
  let args;
  if (U.isFile(target)) args = ['/select,', target];
  else args = [target];
  const child = spawn('explorer.exe', args, { detached: true, stdio: 'ignore', windowsHide: false });
  child.unref();
  return true;
}


function findFileRecursive(dir, re) {
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) {
      const fp = path.join(d, e.name);
      if (e.isDirectory()) stack.push(fp);
      else if (e.isFile() && re.test(e.name)) return fp;
    }
  }
  return '';
}
async function fixPrereq(id) {
  const cfg = S.getConfig();
  if (id === 'game' || id === 'vodka' || id === 'vise' || id === 'vicerpf_mods' || id === 'phone_kit' || id === 'vise_luau' || id === 'kaw') {
    const fix = P.fixes[id] || {};
    return { ok: true, passive: true, action: fix.type || 'open-url', url: fix.url || '', label: fix.label || '', message: fix.hint || '请按提示处理该前置。' };
  }
  if (id !== 'vicehook') throw new Error('不支持自动安装这个前置：' + id);
  if (!cfg.loaderDir || !U.isDir(cfg.loaderDir)) { const e = new Error('请先在设置中填写有效的 VODKA 目录'); e.code = 'NO_LOADER'; throw e; }
  const running = await P.runningProcesses();
  if (running.length && process.env.VICEMOD_TEST_BYPASS_BUSY !== '1') throw new Error('检测到游戏 / VODKA 正在运行，请先退出后再安装前置。');
  const headers = { 'Accept': 'application/vnd.github+json', 'User-Agent': 'VIMOD/1.3' };
  if (cfg.githubToken) headers['Authorization'] = 'Bearer ' + cfg.githubToken;
  const rr = await U.httpText('https://api.github.com/repos/0x000NULL/vicehook/releases/latest', { headers, timeout: 16000, accept: 'application/vnd.github+json' });
  if (!rr.ok) throw new Error('无法读取 ViceHook GitHub Release（HTTP ' + rr.status + '），可打开原帖手动下载。');
  const rel = JSON.parse(rr.text);
  const assets = Array.isArray(rel.assets) ? rel.assets : [];
  const asset = assets.filter(a => /\.(zip)$/i.test(a.name)).sort((a, b) => b.size - a.size)[0]
    || assets.filter(a => /\.(dll|7z|rar)$/i.test(a.name)).sort((a, b) => b.size - a.size)[0];
  if (!asset) throw new Error('ViceHook Release 里没有可安装的 ZIP / DLL 成品。');
  const dlDir = path.join(S.dirs.downloads, U.uid('prereq_vicehook'));
  U.ensureDir(dlDir);
  const dlPath = path.join(dlDir, U.safeName(asset.name));
  await U.downloadToFile(asset.browser_download_url, dlPath, { timeout: 180000, headers: { 'Accept': 'application/octet-stream' } });
  const extractDir = path.join(dlDir, 'extract');
  let dll = '';
  if (/\.dll$/i.test(dlPath)) dll = dlPath;
  else { await A.extractArchive(dlPath, extractDir, {}); dll = findFileRecursive(extractDir, /^ViceHook\.dll$/i) || findFileRecursive(extractDir, /vicehook.*\.dll$/i); }
  if (!dll || !U.isFile(dll)) throw new Error('下载的压缩包里没有找到 ViceHook.dll。');
  const destDir = path.join(cfg.loaderDir, 'mods');
  U.ensureDir(destDir);
  const backupRoot = path.join(S.dirs.backups, 'prereq_vicehook', new Date().toISOString().replace(/[:.]/g, '-'));
  const installed = [];
  const filesToCopy = [{ src: dll, name: 'ViceHook.dll' }];
  const ini = findFileRecursive(extractDir || path.dirname(dll), /vicehook.*\.(ini|json|cfg)$/i);
  if (ini) filesToCopy.push({ src: ini, name: path.basename(ini) });
  for (const f of filesToCopy) {
    const dest = path.join(destDir, f.name);
    if (U.exists(dest)) { U.ensureDir(backupRoot); fs.copyFileSync(dest, path.join(backupRoot, f.name)); }
    fs.copyFileSync(f.src, dest);
    installed.push(dest);
  }
  const state = S.getState();
  S.addHistory(state, 'install_prereq', 'ViceHook 加载层', '一键安装到 mods\\' + (rel.tag_name || ''), {});
  S.saveState(state);
  S.logLine('operations.log', 'prereq install vicehook ' + (rel.tag_name || '') + ' ' + installed.join(','));
  try { U.rmrf(dlDir); } catch {}
  return { ok: true, installed, version: rel.tag_name || '', sourceUrl: 'https://github.com/0x000NULL/vicehook/releases/latest', message: '已安装 ViceHook ' + (rel.tag_name || '') + ' 到 mods\\ViceHook.dll；重启游戏生效。' };
}

function tokenMatches(supplied) {
  if (!supplied) return false;
  const a = Buffer.from(String(supplied), 'utf8');
  const b = Buffer.from(LOCAL_TOKEN, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  const pathname = u.pathname;
  try {
    /* 本机安全边界：只接受本机 Host / 同源 Origin，API 必须携带启动器下发的随机令牌 */
    const localPort = (req.socket && req.socket.localPort) || port;
    const allowedHosts = ['127.0.0.1:' + localPort, 'localhost:' + localPort, '[::1]:' + localPort];
    const reqHost = String(req.headers.host || '').toLowerCase();
    if (reqHost && allowedHosts.indexOf(reqHost) < 0) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); res.end('Forbidden host'); return; }
    const allowedOrigins = allowedHosts.map(h => 'http://' + h);
    const origin = req.headers.origin;
    if (origin && allowedOrigins.indexOf(String(origin).toLowerCase()) < 0) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); res.end('Forbidden origin'); return; }
    const ref = req.headers.referer;
    if (ref) {
      let okRef = false;
      try { okRef = allowedOrigins.indexOf(new URL(String(ref)).origin.toLowerCase()) >= 0; } catch {}
      if (!okRef) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); res.end('Forbidden referer'); return; }
    }
    const sfs = String(req.headers['sec-fetch-site'] || '').toLowerCase();
    if (sfs && sfs !== 'same-origin' && sfs !== 'none') { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); res.end('Forbidden site'); return; }

    if (!pathname.startsWith('/api/')) { serveStatic(req, res, pathname); return; }

    let suppliedToken = req.headers['x-xi-token'];
    if (!suppliedToken && (req.method === 'GET' || req.method === 'HEAD') && pathname !== '/api/v2/webview') suppliedToken = u.searchParams.get('token') || '';
    if (!tokenMatches(suppliedToken)) {
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      res.end(JSON.stringify({ ok: false, error: '本地服务令牌无效，请通过 XI MOD 启动器打开' }));
      return;
    }
    if (['POST', 'PUT', 'PATCH', 'DELETE'].indexOf(req.method) >= 0) {
      const ctype = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      const isUpload = pathname === '/api/upload' || pathname === '/api/v2/catalog/sync/offline/upload';
      if (isUpload) {
        if (ctype && ctype !== 'application/octet-stream' && ctype !== 'multipart/form-data') {
          res.writeHead(415, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify({ ok: false, error: '不支持的上传内容类型' })); return;
        }
      } else if (ctype !== 'application/json') {
        res.writeHead(415, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify({ ok: false, error: '请求头 Content-Type 必须为 application/json' })); return;
      }
    }

    if (pathname.startsWith('/api/v2/')) { await V2.handle(req, res, pathname, u.searchParams); return; }

    if (req.method === 'GET' && pathname === '/api/ui-prefs.js') {
      const prefs = S.getUiPrefs();
      const payload = JSON.stringify(prefs)
        .replace(/</g, '\\u003c')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
      const body = Buffer.from('window.__VIPREFS__=' + payload + ';', 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Content-Length': body.length, 'Cache-Control': 'no-store' });
      return res.end(body);
    }

    if (req.method === 'GET' && pathname === '/api/ui-prefs') {
      return json(res, 200, { ok: true, prefs: S.getUiPrefs() });
    }

    if (req.method === 'POST' && pathname === '/api/ui-prefs') {
      const body = await readJsonBody(req);
      const prefs = S.saveUiPrefs(body);
      return json(res, 200, { ok: true, prefs });
    }

    if (req.method === 'GET' && pathname === '/api/bootstrap') {
      const cfg = S.getConfig();
      const pre = await P.checkPrereqs(cfg);
      const lib = await L.getLibrary(cfg);
      const safeCfg = { gameDir: cfg.gameDir, loaderDir: cfg.loaderDir, vodkaVersion: cfg.vodkaVersion || '', webEnabled: cfg.webEnabled !== false, hasGithubToken: !!cfg.githubToken };
      return json(res, 200, { ok: true, appVersion: APP_VERSION, config: safeCfg, runtime: lib.runtime, prereqs: pre.items, counts: lib.counts, dataDir: S.dirs.data, tools: { kaw: pre.runtime.kawPath || '' } });
    }

    if (req.method === 'GET' && pathname === '/api/library') {
      const lib = await L.getLibrary(S.getConfig());
      return json(res, 200, { ok: true, ...lib });
    }

    if (req.method === 'GET' && pathname === '/api/prereqs') {
      const pre = await P.checkPrereqs(S.getConfig());
      return json(res, 200, { ok: true, ...pre });
    }

    if (req.method === 'GET' && pathname === '/api/launchers') {
      const report = await LAUNCH.getLauncherReport(S.getConfig(), { refresh: u.searchParams.get('refresh') === '1' });
      return json(res, 200, report);
    }

    if (req.method === 'POST' && pathname === '/api/config') {
      const body = await readJsonBody(req);
      const cfg = S.getConfig();
      const patch = {};
      for (const k of ['gameDir', 'loaderDir', 'vodkaVersion']) if (typeof body[k] === 'string') patch[k] = body[k];
      if (typeof body.webEnabled === 'boolean') patch.webEnabled = body.webEnabled;
      if (typeof body.clearGithubToken === 'boolean' && body.clearGithubToken) patch.githubToken = '';
      else if (typeof body.githubToken === 'string' && body.githubToken.trim()) patch.githubToken = body.githubToken.trim();
      S.saveConfig(patch);
      const pre = await P.checkPrereqs(S.getConfig());
      return json(res, 200, { ok: true, runtime: pre.runtime, prereqs: pre.items });
    }

    if (req.method === 'POST' && pathname === '/api/clipboard') {
      const body = await readJsonBody(req);
      const action = String(body.action || '');
      if (action === 'write') {
        const text = String(body.text || '');
        if (!text) return json(res, 400, { ok: false, error: '没有可复制的文本' });
        if (text.length > 16384) return json(res, 400, { ok: false, error: '文本过长，无法复制' });
        const b64 = Buffer.from(text, 'utf8').toString('base64');
        const r = await runPowerShell(`$t=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${b64}')); Set-Clipboard -Value $t`, 8000);
        if (r.code !== 0) return json(res, 500, { ok: false, error: '写入剪贴板失败：' + String(r.stderr || '').slice(0, 160) });
        return json(res, 200, { ok: true, length: text.length });
      }
      if (action === 'read') {
        const r = await runPowerShell(`$t = Get-Clipboard -Raw -ErrorAction SilentlyContinue; if ($null -eq $t) { '' } else { [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([string]$t)) }`, 8000);
        if (r.code !== 0) return json(res, 500, { ok: false, error: '读取剪贴板失败：' + String(r.stderr || '').slice(0, 160) });
        let text = '';
        const b64 = String(r.stdout || '').trim().split(/\r?\n/).filter(Boolean).pop() || '';
        try { text = b64 ? Buffer.from(b64, 'base64').toString('utf8') : ''; } catch { text = ''; }
        return json(res, 200, { ok: true, text });
      }
      return json(res, 400, { ok: false, error: 'action 必须是 read 或 write' });
    }

    if (req.method === 'POST' && pathname === '/api/pick') {
      const body = await readJsonBody(req);
      const paths = await pickNative(body.kind === 'folder' ? 'folder' : 'files', body.initial || '');
      return json(res, 200, { ok: true, paths });
    }

    if (req.method === 'POST' && pathname === '/api/upload') {
      const name = U.safeName(u.searchParams.get('name') || 'mod-upload');
      const relRaw = String(u.searchParams.get('rel') || '').replace(/\\/g, '/').split('/').filter(x => x && x !== '.' && x !== '..');
      const batchRaw = String(u.searchParams.get('batch') || '').trim();
      const batch = /^imp_[A-Za-z0-9_]{4,64}$/.test(batchRaw) ? batchRaw : '';
      const dir = path.join(S.dirs.incoming, batch || U.uid('up'));
      U.ensureDir(dir);
      /* 拖入文件夹导入时保留相对目录结构（每段都经过 safeName 校验，禁止路径穿越） */
      const dest = relRaw.length ? path.join(dir, ...relRaw.map(x => U.safeName(x))) : path.join(dir, name);
      U.ensureDir(path.dirname(dest));
      let size = 0, aborted = false;
      await new Promise((resolve, reject) => {
        const ws = fs.createWriteStream(dest);
        req.on('data', c => { size += c.length; if (size > 2 * 1024 * 1024 * 1024) { aborted = true; req.destroy(); ws.destroy(); reject(new Error('上传文件过大（超过 2 GB）')); } });
        req.on('error', e => { try { ws.destroy(); } catch {} reject(e); });
        req.pipe(ws);
        ws.on('finish', resolve);
        ws.on('error', reject);
      });
      if (aborted) return;
      return json(res, 200, { ok: true, path: dest, name, size, batchDir: dir });
    }

    if (req.method === 'POST' && pathname === '/api/inspect') {
      const body = await readJsonBody(req);
      const cfg = S.getConfig();
      try {
        const insp = await A.inspectPaths(body.paths || [], cfg, {
          sourceUrl: body.sourceUrl || '', sourceName: body.sourceName || '', meta: body.meta || {},
          originalName: body.originalName || '', password: body.password || '',
        });
        return json(res, 200, { ok: true, inspection: A.stripInternal(insp) });
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || String(e), code: e.code || '' });
      }
    }

    if (req.method === 'GET' && pathname.startsWith('/api/inspect/')) {
      const id = pathname.split('/')[3];
      const insp = await A.getInspection(id);
      if (!insp) return fail(res, 404, '识别记录不存在或已清理');
      return json(res, 200, { ok: true, inspection: A.stripInternal(insp) });
    }

    if (req.method === 'POST' && /^\/api\/inspect\/[^/]+\/replan$/.test(pathname)) {
      const id = pathname.split('/')[3];
      const body = await readJsonBody(req);
      const insp = await A.replanInspection(id, body.mode || 'auto');
      return json(res, 200, { ok: true, inspection: A.stripInternal(insp) });
    }

    if (req.method === 'POST' && /^\/api\/inspect\/[^/]+\/discard$/.test(pathname)) {
      const id = pathname.split('/')[3];
      A.discardInspection(id);
      return json(res, 200, { ok: true });
    }

    if (req.method === 'GET' && pathname === '/api/install/plan') {
      try {
        const plan = await I.planInspection(u.searchParams.get('id') || '');
        return json(res, 200, plan);
      } catch (e) { return fail(res, 400, e); }
    }

    if (req.method === 'POST' && pathname === '/api/install') {
      const body = await readJsonBody(req);
      try {
        const r = await I.installInspection(body.inspectionId, { force: !!body.force, confirmOverwrite: !!body.confirmOverwrite, origin: body.origin || 'local' });
        const lib = await L.getLibrary(S.getConfig());
        return json(res, 200, { ok: true, record: r.record, counts: lib.counts, overwrites: r.overwrites || [] });
      } catch (e) {
        if (e && e.code === 'OVERWRITE_CONFIRM_REQUIRED') {
          let insp = null; try { insp = A.stripInternal(await A.getInspection(body.inspectionId || '')); } catch {}
          return json(res, 409, { ok: false, error: e.message || String(e), code: e.code, overwrites: e.overwrites || [], inspection: insp });
        }
        return json(res, 400, { ok: false, error: e.message || String(e), code: e && e.code || '' });
      }
    }

    if (req.method === 'POST' && pathname === '/api/prereqs/fix') {
      const body = await readJsonBody(req);
      try {
        const r = await fixPrereq(body.id || '');
        return json(res, 200, r);
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || String(e), code: e && e.code || '', url: e && e.url || '' });
      }
    }

    if (req.method === 'POST' && pathname === '/api/feedback/package') {
      try {
        const body = await readJsonBody(req);
        const r = await FEEDBACK.createFeedbackPackage({ appVersion: APP_VERSION, clientDiag: body.clientDiag || '' });
        return json(res, 200, r);
      } catch (e) { return fail(res, 400, e); }
    }

    if (req.method === 'GET' && pathname === '/api/feedback/download') {
      const name = u.searchParams.get('name') || '';
      const fp = FEEDBACK.bundlePath(name);
      if (!fp) return fail(res, 404, '反馈包不存在或已过期');
      const data = fs.readFileSync(fp);
      res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Length': data.length, 'Content-Disposition': 'attachment; filename="' + name + '"', 'Cache-Control': 'no-store' });
      return res.end(data);
    }

    if (req.method === 'POST' && pathname === '/api/toggle') {
      const body = await readJsonBody(req);
      let item = null;
      // look up scanned item only if no record exists
      try {
        const lib = await L.getLibrary(S.getConfig());
        item = lib.items.find(x => x.id === body.id) || null;
      } catch {}
      const rec = await I.toggleMod(body.id, !!body.enabled, { item });
      return json(res, 200, { ok: true, record: rec });
    }

    if (req.method === 'POST' && pathname === '/api/uninstall') {
      const body = await readJsonBody(req);
      const r = await I.uninstallMod(body.id);
      const lib = await L.getLibrary(S.getConfig());
      return json(res, 200, { ok: true, ...r, counts: lib.counts });
    }

    if (req.method === 'POST' && pathname === '/api/open') {
      const body = await readJsonBody(req);
      await openLibraryPath(body.id);
      return json(res, 200, { ok: true });
    }

    if (req.method === 'POST' && pathname === '/api/open-url') {
      const body = await readJsonBody(req);
      await openExternalUrl(body.url);
      return json(res, 200, { ok: true });
    }

    if (req.method === 'POST' && pathname === '/api/translate') {
      const body = await readJsonBody(req);
      const target = String(body.target || '');
      if (!TRANSLATE.SUPPORTED.includes(target)) return fail(res, 400, '不支持的目标语言');
      const texts = Array.isArray(body.texts) ? body.texts.slice(0, 50) : [];
      if (!texts.length) return json(res, 200, { ok: true, target, results: [] });
      const results = await TRANSLATE.translateBatch(texts, target, body.source || 'auto');
      return json(res, 200, { ok: true, target, results, stats: TRANSLATE.cacheStats() });
    }

    if (req.method === 'GET' && pathname === '/api/translate/status') {
      return json(res, 200, { ok: true, supported: TRANSLATE.SUPPORTED, ...TRANSLATE.cacheStats() });
    }

    if (req.method === 'GET' && pathname === '/api/downloads/recent') {
      // Opt-in helper: list newly arrived archive files in the user's Downloads folder (read-only).
      const since = Number(u.searchParams.get('since') || 0) || 0;
      const exts = new Set(['.zip', '.7z', '.rar', '.kawpak', '.rpf', '.asi', '.dll', '.luau']);
      const dir = path.join(require('os').homedir(), 'Downloads');
      let raw = [];
      try {
        raw = fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isFile()).map(e => {
          const nm = e.name; const low = nm.toLowerCase();
          if (/^\./.test(nm) || /\.(crdownload|part|download|tmp)$/i.test(nm) || /\.part\d+\.rar$/i.test(nm)) return null;
          const isPlain = exts.has(path.extname(low));
          const splitMatch = /^(.*\.(?:zip|7z|rar))\.(\d{3})$/i.exec(nm);
          const zMatch = /^(.*)\.(z01)$/i.exec(nm);
          if (!isPlain && !splitMatch && !zMatch) return null;
          const fp = path.join(dir, nm);
          try {
            const st = fs.statSync(fp);
            let group = nm; let kind = 'single';
            if (splitMatch) { group = splitMatch[1]; kind = 'split'; if (splitMatch[2] !== '001') return null; }
            if (zMatch) { group = zMatch[1] + '.zip'; kind = 'split'; }
            if (isPlain && /\.zip$/i.test(nm) && fs.existsSync(path.join(dir, nm.replace(/\.zip$/i, '.z01')))) return null;
            return { path: fp, name: nm, size: st.size, mtime: st.mtimeMs, group, kind };
          } catch { return null; }
        }).filter(x => x && x.mtime >= since).sort((a, b) => b.mtime - a.mtime).slice(0, 8);
      } catch {}
      // ignore files still being written (< 1.5s old) and duplicates by group
      const seenGroups = new Set();
      const items = raw.filter(x => Date.now() - x.mtime >= 1500).filter(x => { if (seenGroups.has(x.group)) return false; seenGroups.add(x.group); return true; });
      return json(res, 200, { ok: true, dir, items });
    }

    if (req.method === 'GET' && pathname === '/api/catalog') {
      const q = u.searchParams.get('q') || '';
      const category = u.searchParams.get('category') || 'all';
      const sort = u.searchParams.get('sort') || 'hot';
      const page = Number(u.searchParams.get('page') || 1) || 1;
      const pageSize = Number(u.searchParams.get('pageSize') || 30) || 30;
      const source = u.searchParams.get('source') || 'all';
      const idsRaw = u.searchParams.get('ids');
      const ids = idsRaw != null && idsRaw !== '' ? idsRaw.split(',').map(x => x.trim()).filter(Boolean) : null;
      let status = CATALOG.catalogStatus();
      if (!status.ready) {
        // No seed/cache at all: build once before answering.
        await CATALOG.refreshCatalog();
        status = CATALOG.catalogStatus();
      }
      let r;
      try { r = await CATALOG.queryCatalogLive({ q, category, sort, page, pageSize, source, ids }); }
      catch (e) { r = CATALOG.queryCatalog({ q, category, sort, page, pageSize, source, ids }); r.liveErrors = [e.message || String(e)]; }
      return json(res, 200, { ok: true, ...r, status });
    }

    if (req.method === 'GET' && pathname === '/api/catalog/status') {
      return json(res, 200, CATALOG.catalogStatus());
    }

    if (req.method === 'POST' && pathname === '/api/catalog/refresh') {
      const cat = await CATALOG.refreshCatalog();
      return json(res, 200, { ok: true, total: cat.total || (cat.items || []).length, fetchedAt: cat.fetchedAt || '', sources: cat.sources || {}, errors: cat.errors || [] });
    }

    if (req.method === 'GET' && pathname === '/api/discover') {
      const q = u.searchParams.get('q') || '';
      const source = u.searchParams.get('source') || 'all';
      const category = u.searchParams.get('category') || 'all';
      const sort = u.searchParams.get('sort') || 'hot';
      const r = await D.discover({ q, source, category, sort });
      return json(res, 200, { ok: true, ...r });
    }

    if (req.method === 'GET' && pathname === '/api/discover/preview') {
      const source = u.searchParams.get('source') || 'github';
      if (source === 'github') {
        const p = await D.previewGithub(u.searchParams.get('repo') || '');
        return json(res, 200, { ok: true, preview: p });
      }
      if (source === 'web') {
        const p = await D.previewWeb(u.searchParams.get('url') || '');
        return json(res, 200, { ok: true, preview: p });
      }
      return fail(res, 400, '未知来源');
    }

    if (req.method === 'POST' && pathname === '/api/discover/quick-install') {
      const body = await readJsonBody(req);
      try {
        const r = await D.downloadAndQuickInstall(body);
        return json(res, 200, r);
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || String(e), code: e.code || '', homeUrl: e.homeUrl || '' });
      }
    }

    if (req.method === 'GET' && pathname === '/api/community/summary') {
      const r = await MODCOMMUNITY.summary(u.searchParams.get('userId') || '', u.searchParams.get('refresh') === '1');
      return json(res, 200, r);
    }

    if (req.method === 'GET' && pathname === '/api/community') {
      const r = await MODCOMMUNITY.getMod(u.searchParams.get('modId') || '', u.searchParams.get('userId') || '', u.searchParams.get('refresh') === '1');
      return json(res, 200, r);
    }

    if (req.method === 'POST' && pathname === '/api/community/comment') {
      try {
        const body = await readJsonBody(req);
        const r = await MODCOMMUNITY.addComment(body || {});
        return json(res, 200, r);
      } catch (e) { return fail(res, 400, e); }
    }

    if (req.method === 'POST' && pathname === '/api/community/like') {
      try {
        const body = await readJsonBody(req);
        const r = await MODCOMMUNITY.setLike(body || {});
        return json(res, 200, r);
      } catch (e) { return fail(res, 400, e); }
    }

    if (req.method === 'POST' && pathname === '/api/community/favorite') {
      try {
        const body = await readJsonBody(req);
        const r = await MODCOMMUNITY.setFavorite(body || {});
        return json(res, 200, r);
      } catch (e) { return fail(res, 400, e); }
    }

    if (req.method === 'GET' && pathname === '/api/history') {
      const st = S.getState();
      return json(res, 200, { ok: true, history: st.history || [], counts: { backups: st.installed.filter(x => x.managed).length, installed: st.installed.length } });
    }

    if (req.method === 'POST' && pathname === '/api/ai/ask') {
      const body = await readJsonBody(req);
      const cfg = S.getConfig();
      let lib = [];
      try { lib = (await L.getLibrary(cfg)).items; } catch {}
      let launchers = null;
      try { launchers = await LAUNCH.getLauncherReport(cfg); } catch {}
      let prereqs = [];
      let preInfo = null;
      try { preInfo = await P.checkPrereqs(cfg); prereqs = preInfo.items || []; } catch {}
      const answer = AI.answerQuestion(body.question || '', {
        library: lib,
        preview: body.preview || null,
        launchers,
        prereqs,
        runtime: preInfo ? { gameDir: cfg.gameDir, loaderDir: cfg.loaderDir, vodkaVersion: cfg.vodkaVersion } : null,
        config: { gameDir: cfg.gameDir, loaderDir: cfg.loaderDir, vodkaVersion: cfg.vodkaVersion },
        appVersion: APP_VERSION,
      });
      return json(res, 200, { ok: true, answer });
    }

    return fail(res, 404, '接口不存在：' + req.method + ' ' + pathname);
  } catch (e) {
    S.logLine('server.log', req.method + ' ' + pathname + ' ERROR ' + (e && e.stack || e));
    if (!res.headersSent) return fail(res, 400, e);
  }
});

function parsePortArg() {
  const idx = process.argv.indexOf('--port');
  if (idx >= 0 && process.argv[idx + 1] != null) return Number(process.argv[idx + 1]);
  if (process.env.VICEMOD_PORT != null) return Number(process.env.VICEMOD_PORT);
  return 47826;
}
let port = parsePortArg();
if (!Number.isFinite(port) || port < 0) port = 47826;
const autoPort = port === 0;
let attempts = 0;
function listen() {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && !autoPort && attempts < 20) { attempts++; port++; listen(); return; }
    console.error('VICEMOD_START_ERROR ' + (err.message || err));
    process.exit(1);
  });
  server.listen(port, HOST, () => {
    const actual = server.address().port;
    console.log('VICEMOD_READY ' + actual + ' ' + LOCAL_TOKEN);
    console.log('VICEMOD_OPEN http://127.0.0.1:' + actual + '/?token=' + LOCAL_TOKEN);
    S.logLine('server.log', 'listening on ' + HOST + ':' + actual + ' data=' + S.dirs.data);
    try { CATALOG.ensureBackgroundRefresh(); } catch {}
  });
}
listen();
