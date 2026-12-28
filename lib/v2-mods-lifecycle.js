'use strict';
/* XI MOD 2.3 · 已安装 Mod 生命周期：安装记录 / 版本更新检查 / 快照回滚 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const S = require('./store');
const LCAT = require('./v2-library-catalog');
const U = require('./util');

const DIR = path.join(S.dirs.data, 'v2', 'installed-mods');
const FILE = path.join(DIR, 'records.json');
function load() { try { const j = JSON.parse(fs.readFileSync(FILE, 'utf8')); return Array.isArray(j) ? j : (j.records || []); } catch { return []; } }
function save(recs) { try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(FILE, JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), records: recs }, null, 2), 'utf8'); } catch {} }
function uid() { return 'snap_' + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex'); }
function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, ''); }
function isFile(p) { try { return !!p && fs.existsSync(p) && fs.statSync(p).isFile(); } catch { return false; } }

function recordInstall(info) {
  if (!info || !info.gameId || !info.title) return null;
  const recs = load();
  const titleKey = norm(info.title);
  const prev = recs.find(r => r.gameId === info.gameId && norm(r.title) === titleKey && !r.rolledBack);
  const files = (Array.isArray(info.files) ? info.files : []).map(f => ({
    destAbs: String(f.destAbs || ''), destRel: String(f.destRel || ''), existed: !!f.existed,
    backupFile: f.backupFile || f.backupAbs || '',
  })).filter(f => f.destAbs);
  const rec = {
    id: uid(), gameId: info.gameId, title: info.title, version: info.version || '',
    catalogId: info.catalogId || (prev && prev.catalogId) || '', source: info.source || (prev && prev.source) || 'local-import',
    engine: info.engine || 'generic', targetModDir: info.targetModDir || '', backupRoot: info.backupRoot || '',
    installedAt: new Date().toISOString(), enabled: true, files, filesCount: files.length,
    previousSnapshotId: prev ? prev.id : '', rolledBack: false,
  };
  // 回填 catalog 信息（如果安装时没传 catalogId，尝试按标题匹配）
  if (!rec.catalogId) {
    try {
      const all = LCAT.gameItems(rec.gameId);
      const hit = all.find(x => norm(x.title) === titleKey) || all.find(x => norm(x.title).length >= 6 && titleKey && (norm(x.title).includes(titleKey) || titleKey.includes(norm(x.title))));
      if (hit && hit.id) { rec.catalogId = hit.id; rec.source = hit.source || rec.source; if (!rec.version && hit.version) rec.version = hit.version; }
    } catch {}
  }
  recs.unshift(rec);
  if (recs.length > 400) recs.length = 400;
  save(recs);
  return rec;
}
function listInstalled(gameId) {
  const recs = load().filter(r => !r.rolledBack && (!gameId || r.gameId === gameId));
  const seen = new Set(); const out = [];
  for (const r of recs) { const k = r.gameId + '::' + norm(r.title); if (seen.has(k)) continue; seen.add(k); out.push(publicRecord(r, recs.filter(x => x.gameId === r.gameId && norm(x.title) === norm(r.title)).length)); }
  return out;
}
function publicRecord(r, historyCount) {
  return { id: r.id, gameId: r.gameId, title: r.title, version: r.version || '', catalogId: r.catalogId || '', source: r.source || '', engine: r.engine || '', installedAt: r.installedAt, filesCount: r.filesCount || (r.files || []).length, rolledBack: !!r.rolledBack, historyCount: historyCount || 1 };
}
function checkUpdates(gameId) {
  const recs = load().filter(r => !r.rolledBack && (!gameId || r.gameId === gameId));
  const seen = new Set(); const items = [];
  for (const r of recs) {
    const k = r.gameId + '::' + norm(r.title); if (seen.has(k)) continue; seen.add(k);
    let cat = null;
    try { if (r.catalogId) cat = LCAT.findItem(r.catalogId); } catch {}
    if (!cat) {
      try {
        const pool = LCAT.gameItems(r.gameId); const tk = norm(r.title);
        cat = pool.find(x => norm(x.title) === tk) || null;
      } catch {}
    }
    let hasUpdate = false, reason = '';
    if (!cat) reason = '目录中未找到对应条目（可能是本地自制或未收录 Mod）';
    else {
      const installedVer = String(r.version || '').trim();
      const latestVer = String(cat.version || '').trim();
      const installedAt = Date.parse(r.installedAt) || 0;
      const catUpdated = Date.parse(cat.updatedAt || cat.datePublished || 0) || 0;
      if (installedVer && latestVer && installedVer !== latestVer) { hasUpdate = true; reason = '版本变化：已装 ' + installedVer + ' → 目录 ' + latestVer; }
      else if (catUpdated && installedAt && catUpdated > installedAt + 60000) { hasUpdate = true; reason = '来源条目在安装后有更新（' + (cat.updatedAt || cat.datePublished || '').slice(0, 10) + '）'; }
      else reason = '已是最新';
    }
    items.push({ id: r.id, gameId: r.gameId, title: r.title, installedVersion: r.version || '', latestVersion: cat ? (cat.version || '') : '', catalogId: r.catalogId || (cat && cat.id) || '', source: r.source || (cat && cat.source) || '', hasUpdate, reason, catalogUpdatedAt: cat ? (cat.updatedAt || cat.datePublished || '') : '', url: cat ? (cat.url || '') : '' });
  }
  return { ok: true, checkedAt: new Date().toISOString(), count: items.filter(x => x.hasUpdate).length, total: items.length, items };
}
function rollback(snapshotId) {
  const recs = load(); const r = recs.find(x => x.id === snapshotId);
  if (!r) throw new Error('找不到这条安装快照');
  if (r.rolledBack) throw new Error('这条快照已经回滚过了');
  let restored = 0, removed = 0, failed = 0;
  const files = Array.isArray(r.files) ? r.files : [];
  for (const f of files.slice().reverse()) {
    try {
      if (f.existed && f.backupFile && isFile(f.backupFile)) {
        fs.mkdirSync(path.dirname(f.destAbs), { recursive: true });
        fs.copyFileSync(f.backupFile, f.destAbs); restored++;
      } else if (!f.existed && fs.existsSync(f.destAbs)) {
        fs.rmSync(f.destAbs, { force: true }); removed++;
        // 清理可能变空的子目录（不越出 Mod 目录）
        try { let dir = path.dirname(f.destAbs); if (r.targetModDir && U.isSubPath(r.targetModDir, dir)) { while (U.isSubPath(r.targetModDir, dir) && path.resolve(dir).toLowerCase() !== path.resolve(r.targetModDir).toLowerCase()) { if (fs.readdirSync(dir).length === 0) { fs.rmdirSync(dir); dir = path.dirname(dir); } else break; } } } catch {}
      }
    } catch { failed++; }
  }
  r.rolledBack = true; r.rolledBackAt = new Date().toISOString(); save(recs);
  return { ok: true, snapshotId, restored, removed, failed, message: `已回滚：还原 ${restored} 个原有文件，移除 ${removed} 个新增文件` + (failed ? `，${failed} 个文件处理失败` : '') };
}
function snapshots(gameId) {
  return load().filter(r => !gameId || r.gameId === gameId).slice(0, 100).map(r => publicRecord(r, 0));
}
function updateDiff(selector) {
  selector = selector || {};
  const recs = load().filter(r => !r.rolledBack);
  let r = null;
  if (selector.id) r = recs.find(x => x.id === selector.id);
  if (!r && selector.catalogId) r = recs.find(x => x.catalogId === selector.catalogId && (!selector.gameId || x.gameId === selector.gameId));
  if (!r && selector.title) r = recs.find(x => norm(x.title) === norm(selector.title) && (!selector.gameId || x.gameId === selector.gameId));
  if (!r) r = recs[0];
  if (!r) throw new Error('还没有已安装 Mod 记录');
  let cat = null;
  try { if (r.catalogId) cat = LCAT.findItem(r.catalogId); } catch {}
  if (!cat) { try { const pool = LCAT.gameItems(r.gameId); cat = pool.find(x => norm(x.title) === norm(r.title)) || null; } catch {} }
  if (!cat) throw new Error('目录中未找到对应条目，无法生成差异预览');
  const row = (field, label, before, after) => ({ field, label, before: before == null ? '' : String(before), after: after == null ? '' : String(after), changed: String(before == null ? '' : before) !== String(after == null ? '' : after) });
  const installedVer = String(r.version || '').trim(), latestVer = String(cat.version || '').trim();
  const changes = [
    row('version', '版本', installedVer || '未记录', latestVer || '未标注'),
    row('updatedAt', '来源更新时间', r.installedAt ? r.installedAt.slice(0, 10) : '', cat.updatedAt || cat.datePublished || ''),
    row('size', '文件大小', r.filesCount ? (r.filesCount + ' 个本机文件') : '', cat.size || '未标注'),
    row('source', '来源', r.source || 'local-import', cat.source || ''),
  ];
  const hasUpdate = changes[0].changed || (Date.parse(cat.updatedAt || cat.datePublished || 0) || 0) > ((Date.parse(r.installedAt) || 0) + 60000);
  const files = (r.files || []).map(f => ({ destRel: f.destRel || path.basename(f.destAbs || ''), existed: !!f.existed, hasBackup: !!(f.backupFile && isFile(f.backupFile)) }));
  return { ok: true, recordId: r.id, gameId: r.gameId, title: r.title, hasUpdate, installed: { version: installedVer, installedAt: r.installedAt || '', filesCount: r.filesCount || files.length, files, targetModDir: r.targetModDir || '' }, latest: { version: latestVer, updatedAt: cat.updatedAt || cat.datePublished || '', size: cat.size || '', author: cat.author || '', summary: String(cat.summary || '').slice(0, 800), url: cat.url || '', directDownload: cat.directDownload || '', cover: cat.cover || '', source: cat.source || '', catalogId: cat.id || '' }, changes, summaryDiff: { installedFiles: files.length, changeFields: changes.filter(x => x.changed).length } };
}
module.exports = { recordInstall, listInstalled, checkUpdates, rollback, snapshots, updateDiff, _file: FILE };