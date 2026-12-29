'use strict';
const fs = require('fs');
const path = require('path');
const U = require('./util');
const S = require('./store');
const A = require('./analyzer');
const P = require('./prereqs');

let chain = Promise.resolve();
function withLock(fn) {
  const run = chain.then(fn, fn);
  chain = run.then(() => undefined, () => undefined);
  return run;
}

function allowedDest(rel) {
  const r = String(rel || '').replace(/\\/g, '/');
  return /^(?:mods|plugins|scripts|bin\/(?:plugins|scripts))\//i.test(r) && !r.includes('..') && !r.startsWith('/');
}

function assertSafeDest(loaderDir, destRel) {
  if (!loaderDir) throw new Error('尚未设置 VODKA 目录');
  if (!allowedDest(destRel)) throw new Error('拒绝安装到不安全的路径：' + destRel);
  const abs = path.join(loaderDir, ...String(destRel).split('/'));
  if (!U.isSubPath(loaderDir, abs)) throw new Error('目标路径越界：' + destRel);
  return abs;
}

function moveSync(src, dest) {
  U.ensureDir(path.dirname(dest));
  try { fs.renameSync(src, dest); }
  catch (e) {
    U.copyFile(src, dest);
    fs.rmSync(src, { force: true });
  }
}

function copyFilePreserve(src, dest) {
  U.ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

function cleanupEmptyParents(loaderDir, fileAbs) {
  let dir = path.dirname(fileAbs);
  const root = path.resolve(loaderDir);
  for (let i = 0; i < 8; i++) {
    if (path.resolve(dir) === root) break;
    if (!U.isSubPath(root, dir)) break;
    try {
      const left = fs.readdirSync(dir);
      if (left.length) break;
      fs.rmdirSync(dir);
      dir = path.dirname(dir);
    } catch { break; }
  }
}

async function assertNotBusy() {
  // Test-only escape hatch used by sandbox tests (never set by the app itself).
  if (process.env.VICEMOD_TEST_BYPASS_BUSY === '1') return;
  const running = await P.runningProcesses();
  if (running.length) {
    throw new Error('检测到游戏 / VODKA 正在运行（' + running.join('、') + '），请先退出后再安装或停用 Mod。');
  }
}

function describeOverwrites(insp, cfg, files) {
  const state = S.getState();
  const owners = new Map();
  for (const rec of state.installed || []) {
    const fsArr = Array.isArray(rec.files) ? rec.files : [];
    for (const f of fsArr) {
      if (f && f.destRel) owners.set('rel:' + String(f.destRel).toLowerCase().replace(/\\/g, '/'), rec);
      if (f && f.destAbs) owners.set('abs:' + String(f.destAbs).toLowerCase(), rec);
    }
    for (const p of rec.paths || []) owners.set('abs:' + String(p).toLowerCase(), rec);
  }
  const out = [];
  for (const f of files) {
    if (!U.exists(f.destAbs)) continue;
    let st = null; try { st = fs.statSync(f.destAbs); } catch {}
    const owner = owners.get('rel:' + String(f.destRel).toLowerCase()) || owners.get('abs:' + String(f.destAbs).toLowerCase()) || null;
    out.push({
      destRel: f.destRel, destAbs: f.destAbs, srcRel: f.srcRel || '',
      incomingSize: f.size || 0, existingSize: st ? st.size : 0, existingMtime: st ? st.mtime.toISOString() : '',
      ownerId: owner ? owner.id : '', ownerName: owner ? owner.name : '', ownerManaged: !!(owner && owner.managed),
    });
  }
  return out;
}
async function planInspection(inspectionId) {
  const cfg = S.getConfig();
  const insp = await A.getInspection(inspectionId);
  if (!insp) throw new Error('识别记录不存在或已清理');
  const contentDir = insp._internal && insp._internal.stagingContent;
  const files = [];
  for (const p of insp.plan || []) {
    const destAbs = cfg.loaderDir ? assertSafeDest(cfg.loaderDir, p.destRel) : '';
    const srcAbs = path.join(contentDir || '', ...String(p.srcRel || '').split('/'));
    let size = p.size || 0;
    try { if (contentDir && U.isFile(srcAbs)) size = fs.statSync(srcAbs).size; } catch {}
    files.push({ srcAbs, destRel: p.destRel, destAbs, size, srcRel: p.srcRel || '' });
  }
  const overwrites = describeOverwrites(insp, cfg, files);
  const newFiles = files.filter(f => !U.exists(f.destAbs)).map(f => ({ destRel: f.destRel, incomingSize: f.size }));
  return { ok: true, inspectionId: insp.id, name: insp.name || insp.title, total: files.length, overwrites, newFiles, needsConfirm: overwrites.length > 0 };
}
async function installInspection(inspectionId, opts = {}) {
  return withLock(async () => {
    const cfg = S.getConfig();
    const insp = await A.getInspection(inspectionId);
    if (!insp) throw new Error('识别记录已过期，请重新导入 Mod');
    if (!insp.plan || !insp.plan.length) throw new Error(insp.blockReason || '没有可安装的文件：ViceMod 不会把文件放到根目录。');
    if (insp.status !== 'ready' && !opts.force) throw new Error(insp.blockReason || '当前状态不能安装');
    if (!cfg.loaderDir) throw new Error('请先在设置中填写 VODKA 目录');
    await assertNotBusy();
    const contentDir = insp._internal && insp._internal.stagingContent;
    if (!contentDir || !U.isDir(contentDir)) throw new Error('暂存文件已被清理，请重新导入 Mod');

    // Validate all destinations before touching anything.
    const files = [];
    for (const p of insp.plan) {
      const destAbs = assertSafeDest(cfg.loaderDir, p.destRel);
      const srcAbs = path.join(contentDir, ...String(p.srcRel || '').split('/'));
      if (!U.isFile(srcAbs)) throw new Error('暂存文件缺失：' + (p.srcRel || p.destRel));
      let size = p.size || 0; try { size = fs.statSync(srcAbs).size; } catch {}
      files.push({ srcAbs, destRel: p.destRel, destAbs, size, srcRel: p.srcRel || '' });
    }
    // File-level overwrite manifest: never overwrite silently.
    const overwriteManifest = describeOverwrites(insp, cfg, files);
    if (overwriteManifest.length && !opts.confirmOverwrite) {
      const e = new Error('安装将覆盖 ' + overwriteManifest.length + ' 个已有文件，请先确认文件级覆盖清单');
      e.code = 'OVERWRITE_CONFIRM_REQUIRED';
      e.overwrites = overwriteManifest;
      e.inspectionId = insp.id;
      throw e;
    }

    let state = S.getState();
    // If a managed record with the same name exists, remove it first (restoring originals) so the new install is clean.
    const sameName = state.installed.find(r => r.managed && String(r.name).toLowerCase() === String(insp.name).toLowerCase());
    if (sameName) {
      await doUninstall(sameName.id, { silent: true, keepHistory: true });
      state = S.getState();
    }

    const existingManaged = state.installed.find(r => r.managed && String(r.name).toLowerCase() === String(insp.name).toLowerCase());
    const modId = existingManaged ? existingManaged.id : U.uid('mod');
    const backupRoot = path.join(S.dirs.backups, modId, new Date().toISOString().replace(/[:.]/g, '-'));
    U.ensureDir(backupRoot);
    const entries = [];
    const done = [];
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const existed = U.exists(f.destAbs);
        let backupFile = '';
        if (existed) {
          backupFile = path.join(backupRoot, 'files', String(i).padStart(3, '0') + '__' + path.basename(f.destAbs));
          copyFilePreserve(f.destAbs, backupFile);
        }
        copyFilePreserve(f.srcAbs, f.destAbs);
        done.push({ destAbs: f.destAbs, existed, backupFile });
        entries.push({ destRel: f.destRel, destAbs: f.destAbs, existed, backupFile });
      }
    } catch (e) {
      // Roll back what we already wrote
      for (const d of done.reverse()) {
        try {
          if (d.existed && d.backupFile && U.isFile(d.backupFile)) { U.ensureDir(path.dirname(d.destAbs)); fs.copyFileSync(d.backupFile, d.destAbs); }
          else { fs.rmSync(d.destAbs, { force: true }); cleanupEmptyParents(cfg.loaderDir, d.destAbs); }
        } catch {}
      }
      throw new Error('安装失败，已尽量回滚：' + (e && e.message || e));
    }

    const record = {
      id: modId, name: insp.name, title: insp.name, version: insp.version || '', author: insp.author || '',
      type: insp.type, typeLabel: insp.typeLabel, category: insp.category,
      summary: insp.summary, features: insp.features || [], usage: insp.usage || [],
      sourceUrl: insp.sourceUrl || '', sourceName: insp.sourceName || '',
      installedAt: U.nowIso(), updatedAt: U.nowIso(), enabled: true, managed: true,
      files: entries, backupRoot,
      paths: entries.map(e => e.destAbs),
      targetRoots: insp.targetRoots || [],
      prereqIds: (insp.requirements || []).map(r => r.id),
      warnings: insp.warnings || [], confidence: insp.confidence || 80,
      origin: opts.origin || 'local', inspectionId: insp.id,
      reasoning: insp.reasoning || [],
    };
    state = S.getState();
    // Drop any old unmanaged scan record with same name/overlap to avoid duplicates
    state.installed = state.installed.filter(r => {
      if (r.managed) return true;
      const clash = String(r.name).toLowerCase() === String(record.name).toLowerCase();
      return !clash;
    });
    state.installed.unshift(record);
    S.addHistory(state, 'install', record.name, '安装并启用 · ' + (record.targetRoots.join('、') || 'VODKA 目录') + '（' + record.files.length + ' 个文件）', { modId: record.id });
    S.saveState(state);
    S.logLine('operations.log', 'install ' + record.id + ' ' + record.name + ' files=' + record.files.length);
    // Clean staging & inspection after success
    try {
      const stRoot = path.dirname(contentDir);
      if (U.isSubPath(S.dirs.staging, stRoot)) U.rmrf(stRoot);
    } catch {}
    S.deleteInspection(insp.id);
    return { ok: true, record, overwrites: overwriteManifest };
  });
}

function materializeScannedRecord(item) {
  if (!item) throw new Error('找不到 Mod 记录');
  const files = [];
  if (Array.isArray(item.files) && item.files.length) {
    for (const f of item.files) files.push({ destRel: f.destRel, destAbs: f.destAbs, existed: true, backupFile: '' });
  } else if (Array.isArray(item.destRels)) {
    const cfg = S.getConfig();
    for (const rel of item.destRels) files.push({ destRel: rel, destAbs: path.join(cfg.loaderDir || '', ...rel.split('/')), existed: true, backupFile: '' });
  }
  if (!files.length) throw new Error('这个 Mod 没有可移动的文件路径');
  return {
    id: item.id, name: item.name, title: item.name, version: item.version || '', author: item.author || '',
    type: item.type, typeLabel: item.typeLabel, category: item.category, summary: item.summary || '',
    features: item.features || [], usage: item.usage || [], sourceUrl: item.sourceUrl || '', sourceName: item.sourceName || '',
    installedAt: U.nowIso(), updatedAt: U.nowIso(), enabled: item.enabled !== false, managed: false, origin: 'scan',
    files, backupRoot: '', paths: files.map(f => f.destAbs), targetRoots: item.targetRoots || [], prereqIds: [],
    warnings: item.warnings || [], confidence: 70,
  };
}

async function toggleMod(id, enabled, opts = {}) {
  return withLock(async () => {
    const cfg = S.getConfig();
    if (!cfg.loaderDir) throw new Error('请先在设置中填写 VODKA 目录');
    await assertNotBusy();
    let state = S.getState();
    let rec = state.installed.find(r => r.id === id);
    let fresh = false;
    if (!rec) {
      if (!opts.item) throw new Error('找不到这个 Mod 的记录');
      rec = materializeScannedRecord(opts.item);
      state.installed.unshift(rec);
      fresh = true;
    }
    const want = !!enabled;
    if (!!rec.enabled === want) { if (fresh) S.saveState(state); return rec; }
    const trashRoot = path.join(S.dirs.disabled, rec.id);
    for (const entry of rec.files) {
      const destAbs = entry.destAbs || path.join(cfg.loaderDir, ...entry.destRel.split('/'));
      const qAbs = path.join(trashRoot, ...entry.destRel.split('/'));
      if (!want) {
        if (U.exists(destAbs)) moveSync(destAbs, qAbs);
      } else {
        if (U.exists(qAbs)) {
          if (U.exists(destAbs)) throw new Error('无法启用：目标位置已有同名文件（' + entry.destRel + '）');
          U.ensureDir(path.dirname(destAbs));
          moveSync(qAbs, destAbs);
        }
      }
    }
    rec.enabled = want;
    rec.updatedAt = U.nowIso();
    S.addHistory(state, want ? 'enable' : 'disable', rec.name, want ? '已启用' : '已停用（文件已移入 ViceMod 隔离区，可随时恢复）', { modId: rec.id });
    S.saveState(state);
    S.logLine('operations.log', (want ? 'enable ' : 'disable ') + rec.id);
    return rec;
  });
}

async function doUninstall(id, opts = {}) {
  const cfg = S.getConfig();
  let state = S.getState();
  const rec = state.installed.find(r => r.id === id);
  if (!rec) throw new Error('找不到这个 Mod 的安装记录');
  if (!rec.managed) throw new Error('这个 Mod 不是通过 ViceMod 安装的，只能停用/启用，避免误删原有文件。');
  if (!opts.skipBusyCheck) await assertNotBusy();
  if (!cfg.loaderDir) throw new Error('请先在设置中填写 VODKA 目录');
  const trashRoot = path.join(S.dirs.disabled, rec.id);
  for (const entry of rec.files) {
    const destAbs = entry.destAbs || path.join(cfg.loaderDir, ...entry.destRel.split('/'));
    const qAbs = path.join(trashRoot, ...entry.destRel.split('/'));
    try { if (U.exists(destAbs)) fs.rmSync(destAbs, { force: true }); } catch {}
    try { if (U.exists(qAbs)) fs.rmSync(qAbs, { force: true }); } catch {}
    if (entry.existed && entry.backupFile && U.isFile(entry.backupFile)) {
      try {
        U.ensureDir(path.dirname(destAbs));
        fs.copyFileSync(entry.backupFile, destAbs);
      } catch (e) {
        throw new Error('恢复备份失败（' + entry.destRel + '）：' + (e && e.message || e));
      }
    } else {
      cleanupEmptyParents(cfg.loaderDir, destAbs);
    }
  }
  if (U.isDir(trashRoot)) U.rmrf(trashRoot);
  if (rec.backupRoot && U.isSubPath(S.dirs.backups, rec.backupRoot) && U.isDir(rec.backupRoot)) {
    try { U.rmrf(rec.backupRoot); } catch {}
  }
  state = S.getState();
  state.installed = state.installed.filter(r => r.id !== id);
  if (!opts.keepHistory) {
    S.addHistory(state, 'uninstall', rec.name, '已卸载并还原安装前的文件', { modId: rec.id });
  }
  S.saveState(state);
  S.logLine('operations.log', 'uninstall ' + rec.id + ' ' + rec.name);
  return { ok: true, modId: id, name: rec.name };
}

async function uninstallMod(id) {
  return withLock(async () => doUninstall(id, {}));
}

module.exports = { installInspection, planInspection, toggleMod, uninstallMod, materializeScannedRecord, withLock, allowedDest, assertSafeDest, describeOverwrites };