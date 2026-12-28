'use strict';
/* VI MOD feedback bundle: diagnostics + redacted config + recent logs -> zip */
const fs = require('fs');
const path = require('path');
const U = require('./util');
const S = require('./store');
const P = require('./prereqs');
const L = require('./library');
const I = require('./installer');

function stamp() {
  const d = new Date(); const z = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds());
}
function tailFile(file, maxBytes = 180000) {
  try {
    const st = fs.statSync(file); if (!st.size) return '';
    const start = Math.max(0, st.size - maxBytes);
    const fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(st.size - start);
    fs.readSync(fd, buf, 0, buf.length, start);
    fs.closeSync(fd);
    return buf.toString('utf8');
  } catch { return ''; }
}
async function createFeedbackPackage(opts = {}) {
  const appVersion = opts.appVersion || '1.3.0';
  const cfg = S.getConfig();
  const state = S.getState();
  const outDir = path.join(S.dirs.data, 'feedback');
  U.ensureDir(outDir);
  const tmpDir = path.join(outDir, 'bundle_' + U.uid('fb'));
  U.ensureDir(tmpDir);
  let pre = { runtime: {}, items: [] }; let lib = { items: [], counts: {} };
  try { pre = await P.checkPrereqs(cfg); } catch {}
  try { lib = await L.getLibrary(cfg); } catch {}
  const safeCfg = { ...cfg, githubToken: cfg.githubToken ? '(redacted, set)' : '' };
  const L2 = [];
  L2.push('=== VI MOD Feedback Bundle ===');
  L2.push('App version: ' + appVersion);
  L2.push('Created: ' + new Date().toISOString());
  L2.push('Author: XxxX · Thanks: NO cap · Feedback: 3284954548@qq.com · GitHub Issues');
  L2.push('');
  L2.push('[Environment]');
  L2.push('Platform: ' + process.platform + ' ' + process.arch + ' · Node ' + process.version);
  L2.push('Game folder: ' + (cfg.gameDir || '(unset)'));
  L2.push('Loader folder: ' + (cfg.loaderDir || '(unset)'));
  L2.push('Runtime: ' + JSON.stringify(pre.runtime || {}));
  L2.push('');
  L2.push('[Mods]');
  L2.push('Counts: ' + JSON.stringify(lib.counts || {}));
  for (const it of (lib.items || []).slice(0, 80)) L2.push((it.enabled ? '[ON ] ' : '[OFF] ') + (it.name || it.id) + ' · ' + (it.type || '') + ' · ' + (it.managed ? 'managed' : 'scanned') + ' · files=' + ((it.files || []).length));
  L2.push('');
  L2.push('[Prerequisites]');
  for (const p of (pre.items || [])) L2.push((p.ok ? '[OK] ' : '[MISSING] ') + (p.name || p.id) + (p.version ? ' ' + p.version : '') + ' — ' + (p.detail || ''));
  L2.push('');
  L2.push('[Client diagnostics]');
  L2.push(String(opts.clientDiag || '(not provided)').slice(0, 30000));
  fs.writeFileSync(path.join(tmpDir, 'diagnostics.txt'), L2.join('\n'), 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'config.redacted.json'), JSON.stringify(safeCfg, null, 2), 'utf8');
  const libSummary = {
    counts: lib.counts || {},
    items: (lib.items || []).map(it => ({ id: it.id, name: it.name, type: it.type, enabled: it.enabled, managed: it.managed, version: it.version || '', paths: it.paths || [], missing: (it.missing || []).map(m => m.short || m.id), warnings: it.warnings || [] })),
  };
  fs.writeFileSync(path.join(tmpDir, 'library-summary.json'), JSON.stringify(libSummary, null, 2), 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'history.json'), JSON.stringify((state.history || []).slice(0, 120), null, 2), 'utf8');
  const logDir = S.dirs.logs;
  for (const name of ['server.log', 'operations.log', 'catalog.log']) {
    const txt = tailFile(path.join(logDir, name));
    if (txt) fs.writeFileSync(path.join(tmpDir, name), txt, 'utf8');
  }
  fs.writeFileSync(path.join(tmpDir, 'README.txt'), 'XI MOD feedback bundle\nAuthor: XxxX · Thanks: NO cap\nFeedback: 3284954548@qq.com or open an issue on the project repository and attach this zip. GitHub Token is redacted.\n', 'utf8');
  const zipName = 'VIMOD-feedback-' + stamp() + '.zip';
  const zipPath = path.join(outDir, zipName);
  try {
    let r = await U.run('tar.exe', ['-a', '-c', '-f', zipPath, '-C', tmpDir, '.'], { timeout: 60000 });
    if (r.code !== 0 || !U.isFile(zipPath)) {
      const ps = "$ErrorActionPreference='Stop'; Compress-Archive -Path '" + tmpDir.replace(/'/g, "''") + "\\*' -DestinationPath '" + zipPath.replace(/'/g, "''") + "' -Force";
      r = await U.run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { timeout: 60000 });
      if (r.code !== 0) throw new Error('打包失败：' + (r.stderr || '').slice(0, 200));
    }
    const st = fs.statSync(zipPath);
    S.logLine('operations.log', 'feedback bundle ' + zipName + ' size=' + st.size);
    // keep only the latest 10 bundles
    try {
      const files = fs.readdirSync(outDir).filter(n => /^VIMOD-feedback-.*\.zip$/i.test(n)).sort();
      while (files.length > 10) { const old = files.shift(); try { fs.rmSync(path.join(outDir, old), { force: true }); } catch {} }
    } catch {}
    return { ok: true, name: zipName, size: st.size, downloadUrl: '/api/feedback/download?name=' + encodeURIComponent(zipName), path: zipPath };
  } finally {
    try { U.rmrf(tmpDir); } catch {}
  }
}
function bundlePath(name) {
  if (!/^VIMOD-feedback-[0-9-]+\.zip$/i.test(String(name || ''))) return '';
  const full = path.join(S.dirs.data, 'feedback', name);
  return U.isSubPath(path.join(S.dirs.data, 'feedback'), full) && U.isFile(full) ? full : '';
}
module.exports = { createFeedbackPackage, bundlePath };
