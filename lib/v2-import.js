'use strict';
/*
 * VI MOD 2.2 · 多游戏本地 Mod 导入
 * - 浏览器上传 / 拖入的文件 -> 解压到独立暂存目录 -> 自动识别说明与文件 -> 生成安装计划
 * - 所有 exe / 安装器只记录不执行；覆盖前自动备份原文件
 * - GTA VI 继续走 2.0 的深度识别 / VODKA 目录引擎（由 v2.js 路由分流），本模块面向其他精校游戏
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const A = require('./analyzer');
const S = require('./store');
const U = require('./util');

const V2_DIR = path.join(S.dirs.data, 'v2');
const STAGE_ROOT = path.join(V2_DIR, 'import-staging');
const BACKUP_ROOT = path.join(V2_DIR, 'import-backups');
const ARCH_EXT = /\.(zip|7z|rar|001)$/i;
const DANGEROUS_EXT = /\.(exe|msi|bat|cmd|ps1|psm1|vbs|vbe|wsf|wsh|lnk|scr|com|reg)$/i;
const MANIFESTS = ['manifest.json', 'mod.json', 'package.json', 'info.json', 'fomod/ModuleConfig.xml', 'modinfo.json'];
const READMES = ['readme.txt', 'readme.md', 'readme', '安装说明.txt', '安装说明.md', '说明.txt', 'description.txt'];

function uid(prefix) { return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + crypto.randomBytes(4).toString('hex'); }
function isDir(p) { try { return !!p && fs.existsSync(p) && fs.statSync(p).isDirectory(); } catch { return false; } }
function isFile(p) { try { return !!p && fs.existsSync(p) && fs.statSync(p).isFile(); } catch { return false; } }
function norm(p) { return String(p || '').replace(/\\/g, '/').replace(/^\/+/, ''); }
function ensureDir(p) { fs.mkdirSync(p, { recursive: true }); }
function rmrf(p) { try { fs.rmSync(p, { recursive: true, force: true }); } catch {} }
function sizeOf(p) { try { return fs.statSync(p).size; } catch { return 0; } }
function safeReadText(p, max) { try { const b = fs.readFileSync(p); return b.slice(0, max || 65536).toString('utf8').replace(/^\uFEFF/, ''); } catch { return ''; } }
function stripHtml(s) { return String(s || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim(); }

function walk(root) {
  const out = [];
  function rec(dir, rel) {
    let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (e.name === '.DS_Store' || e.name === 'Thumbs.db' || e.name === 'desktop.ini') continue;
      const abs = path.join(dir, e.name); const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) rec(abs, r);
      else if (e.isFile()) out.push({ abs, rel: r, size: sizeOf(abs) });
    }
  }
  rec(root, '');
  return out;
}
function safeName(s) {
  let n = String(s || '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/^\.+/, '').trim();
  if (!n) n = 'Mod';
  return n.length > 80 ? n.slice(0, 80) : n;
}
function archiveBaseName(filePath) {
  let b = path.basename(String(filePath || ''), path.extname(String(filePath || '')));
  b = b.replace(/\.(zip|7z|rar|001)$/i, '');
  return safeName(b || 'Mod');
}

function findTopDir(contentDir) {
  let ents = []; try { ents = fs.readdirSync(contentDir, { withFileTypes: true }).filter(e => !e.name.startsWith('.')); } catch { return null; }
  if (ents.length === 1 && ents[0].isDirectory()) return ents[0].name;
  return null;
}
/* 解压后如果只有一层包装目录，并且它是游戏本身 / 通用包装名，则剥掉；否则保留为 Mod 子目录 */
function shouldStripWrapper(name) {
  return /^(mod|mods|package|release|dist|build|upload|content|files|pc|win|windows|游戏|模组)$/i.test(name);
}

function readMeta(contentDir, files, fallbackTitle) {
  let title = '', version = '', author = '', summary = '';
  for (const mf of MANIFESTS) {
    const f = files.find(x => x.rel.toLowerCase() === mf.toLowerCase());
    if (!f) continue;
    const txt = safeReadText(f.abs, 120000);
    if (mf.endsWith('.xml')) {
      const nm = /<Name[^>]*>([\s\S]*?)<\/Name>/i.exec(txt); if (nm) title = stripHtml(nm[1]).slice(0, 80);
      const ver = /<Version[^>]*>([\s\S]*?)<\/Version>/i.exec(txt); if (ver) version = stripHtml(ver[1]).slice(0, 40);
      const au = /<Author[^>]*>([\s\S]*?)<\/Author>/i.exec(txt); if (au) author = stripHtml(au[1]).slice(0, 60);
      const de = /<Description[^>]*>([\s\S]*?)<\/Description>/i.exec(txt); if (de) summary = stripHtml(de[1]).slice(0, 400);
      continue;
    }
    try {
      const j = JSON.parse(txt);
      title = String(j.name || j.title || j.displayName || title || '').slice(0, 80);
      version = String(j.version || j.version_number || version || '').slice(0, 40);
      author = String(j.author || (j.authors && (j.authors[0].name || j.authors[0])) || j.owner || author || '').slice(0, 60);
      summary = String(j.description || j.summary || summary || '').slice(0, 400);
    } catch {}
  }
  if (!summary) {
    for (const rf of READMES) {
      const f = files.find(x => x.rel.toLowerCase().split('/').pop() === rf || x.rel.toLowerCase() === rf);
      if (f) { summary = stripHtml(safeReadText(f.abs, 24000)).slice(0, 420); break; }
    }
  }
  /* 从 README 正文补充 版本 / 作者（很多 Mod 不写清单，只在 README 里写明） */
  if (!version || !author) {
    for (const rf of READMES) {
      const f = files.find(x => x.rel.toLowerCase().split('/').pop() === rf || x.rel.toLowerCase() === rf);
      if (!f) continue;
      const txt = safeReadText(f.abs, 12000);
      if (!version) { const m = /(?:^|\n)\s*(?:version|ver\.?|版本)\s*[:：]?\s*v?([0-9][\w.\-]{0,24})/i.exec(txt) || /\bv(\d+(?:\.\d+){1,3})\b/i.exec(txt); if (m) version = m[1].slice(0, 30); }
      if (!author) { const m = /(?:^|\n)\s*(?:author|by|作者|制作者)\s*[:：]?\s*([^\r\n]{2,60})/i.exec(txt); if (m) author = m[1].replace(/\bv?\d+(?:\.\d+)+\b.*$/i, '').trim().slice(0, 50); }
      break;
    }
  }
  /* 压缩包名里的名称与版本：MyCoolMod-1.2.3 -> 标题 MyCoolMod，版本 1.2.3 */
  if (!title && fallbackTitle) {
    const m = /^(.*?)[\s\-_\[\]()]*v?(\d+(?:\.\d+){1,3})(?:[\s\-_\[\]()].*)?$/.exec(fallbackTitle);
    if (m && m[1].trim().length >= 2) { title = m[1].replace(/[\s\-_]+$/g, '').trim().slice(0, 80); if (!version) version = m[2]; }
    else title = fallbackTitle;
  }
  title = title || fallbackTitle || '未命名 Mod';
  if (!summary) summary = '已读取到 Mod 文件；没有发现 README 或清单说明。请确认文件与游戏版本匹配。';
  return { title, version, author, summary };
}

function computePlan(ins) {
  const files = ALL_FILES_CACHE.get(ins.id) || [];
  const mode = ins.mode === 'merge' ? 'merge' : 'folder';
  const modRoot = ins.targetModDir;
  const wrapper = ins.wrapperDir || '';
  const base = ins.gameDir;
  const plan = []; const skipped = []; let totalSize = 0;
  for (const f of files) {
    let rel = f.rel;
    if (mode === 'folder' && !ins.singleTopDir) {
      /* 多顶层文件 / 多顶层目录：统一放进以 Mod 名命名的独立子文件夹，避免散落到 Mod 目录 */
      rel = ins.folderName + '/' + rel;
    } else if (mode === 'merge' && ins.singleTopDir && rel.startsWith(ins.singleTopDir + '/')) {
      /* 合并到 Mod 目录：去掉唯一的包装目录，内容直接按相对结构并入 */
      rel = rel.slice(ins.singleTopDir.length + 1);
    }
    const relParts = rel.split('/').filter(Boolean);
    if (!relParts.length || relParts.some(x => x === '..')) continue;
    const baseName = relParts[relParts.length - 1];
    if (DANGEROUS_EXT.test(baseName)) { skipped.push({ rel: f.rel, reason: '可执行文件 / 安装器' }); continue; }
    if (/\.(zip|rar|7z)$/i.test(baseName)) { skipped.push({ rel: f.rel, reason: '嵌套压缩包' }); continue; }
    const destAbs = path.join(modRoot, ...relParts);
    const destRel = base ? norm(path.relative(base, destAbs)) || norm(rel) : norm(rel);
    plan.push({ srcAbs: f.abs, srcRel: f.rel, destAbs, destRel, size: f.size, exists: fs.existsSync(destAbs) });
    totalSize += f.size;
  }
  ins.plan = plan; ins.skipped = skipped; ins.overwriteCount = plan.filter(p => p.exists).length;
  ins.fileCount = plan.length; ins.totalSize = totalSize;
  ins.planPaths = plan.slice(0, 8).map(p => p.destAbs);
  ins.canInstall = !!ins.plan.length && ins.status !== 'blocked';
  return ins;
}
const ALL_FILES_CACHE = new Map();

function publicInspection(ins) {
  const { _internal, ...rest } = ins;
  return { ...rest, plan: (rest.plan || []).slice(0, 600).map(p => ({ destRel: p.destRel, destAbs: p.destAbs, size: p.size, exists: p.exists })) };
}
function recomputeExists(ins) {
  (ins.plan || []).forEach(p => { p.exists = fs.existsSync(p.destAbs); });
  ins.overwriteCount = (ins.plan || []).filter(p => p.exists).length;
  ins.canInstall = !!ins.plan.length && ins.status !== 'blocked';
  return ins;
}
function saveInspection(ins) {
  const dir = path.join(STAGE_ROOT, ins.id); ensureDir(dir);
  const saved = { ...ins, _internal: { ...(ins._internal || {}), contentDir: path.join(dir, 'content') } };
  try { fs.writeFileSync(path.join(dir, 'inspection.json'), JSON.stringify(saved), 'utf8'); } catch {}
  LIVEMAP.set(ins.id, saved);
  return saved;
}
const LIVEMAP = new Map();
function safeInspectId(id) {
  const v = String(id || '').trim();
  return /^[a-z0-9][a-z0-9_-]{0,79}$/i.test(v) ? v : '';
}
function getInspection(id) {
  id = safeInspectId(id);
  if (!id) return null;
  if (LIVEMAP.has(id)) { const ins = LIVEMAP.get(id); recomputeExists(ins); return ins; }
  try {
    const p = path.join(STAGE_ROOT, id, 'inspection.json');
    const ins = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (isDir(ins._internal && ins._internal.contentDir)) {
      const files = walk(ins._internal.contentDir);
      ALL_FILES_CACHE.set(id, files);
      LIVEMAP.set(id, ins);
      recomputeExists(ins);
      return ins;
    }
  } catch {}
  return null;
}

/* 文件夹 / 多文件拖入：整目录保留相对层级复制进暂存区 */
function copyDirInto(srcDir, destDir) {
  ensureDir(destDir);
  for (const e of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'desktop.ini' || e.name === 'Thumbs.db') continue;
    const s = path.join(srcDir, e.name); const d = path.join(destDir, e.name);
    if (e.isDirectory()) copyDirInto(s, d);
    else if (e.isFile()) { try { fs.copyFileSync(s, d); } catch {} }
  }
}
async function extractSources(paths, contentDir, password) {
  const list = Array.isArray(paths) ? paths.filter(Boolean) : [];
  if (!list.length) throw new Error('没有收到要导入的文件');
  if (list.length === 1) {
    const src = list[0];
    if (!fs.existsSync(src)) throw new Error('文件不存在或上传未完成：' + src);
    const stat = fs.statSync(src);
    if (stat.isDirectory()) { copyDirInto(src, contentDir); return; }
    if (stat.size > 2 * 1024 * 1024 * 1024) throw new Error('文件超过 2 GB，已停止导入');
    if (ARCH_EXT.test(src)) {
      const sub = path.join(path.dirname(contentDir), '_raw');
      ensureDir(sub);
      const archivePath = copyArchiveWithParts(src, sub);
      await A.extractArchive(archivePath, contentDir, { password: password || '' });
    } else {
      fs.copyFileSync(src, path.join(contentDir, safeName(path.basename(src))));
    }
  } else {
    const seenGroups = new Set();
    for (const src of list) {
      if (!isFile(src)) continue;
      const st = fs.statSync(src);
      if (st.size > 2 * 1024 * 1024 * 1024) throw new Error('单个文件超过 2 GB，已停止导入');
      if (ARCH_EXT.test(src)) {
        const group = splitGroupKey(src);
        if (group) { if (seenGroups.has(group)) continue; seenGroups.add(group); }
        const sub = path.join(contentDir, safeName(path.basename(src, path.extname(src))));
        ensureDir(sub);
        const tempDir = path.join(path.dirname(contentDir), '_raw', safeName(path.basename(src, path.extname(src))) + '_' + Date.now().toString(36));
        ensureDir(tempDir);
        const temp = copyArchiveWithParts(src, tempDir);
        await A.extractArchive(temp, sub, { password: password || '' });
      } else {
        fs.copyFileSync(src, path.join(contentDir, safeName(path.basename(src))));
      }
    }
  }
}
function splitGroupKey(src) {
  const base = path.basename(src);
  let m = /^(.*\.(?:zip|7z|rar))\.(\d{3})$/i.exec(base);
  if (m) return 'split|' + path.join(path.dirname(src), m[1]).toLowerCase();
  m = /^(.*)\.(z\d{2}|zip)$/i.exec(base);
  if (m && (m[2].toLowerCase() !== 'zip' || isFile(path.join(path.dirname(src), m[1] + '.z01')))) return 'zsplit|' + path.join(path.dirname(src), m[1]).toLowerCase();
  return '';
}
function copyArchiveWithParts(src, destDir) {
  const dir = path.dirname(src); const base = path.basename(src); const names = [];
  let m = /^(.*\.(?:zip|7z|rar))\.(\d{3})$/i.exec(base);
  if (m) {
    const stem = m[1];
    for (let i = 1; i <= 999; i++) { const n = stem + '.' + String(i).padStart(3, '0'); if (!isFile(path.join(dir, n))) break; names.push(n); }
  } else {
    m = /^(.*)\.(z\d{2}|zip)$/i.exec(base);
    if (m) {
      const stem = m[1]; const zs = [];
      for (let i = 1; i <= 99; i++) { const n = stem + '.z' + String(i).padStart(2, '0'); if (!isFile(path.join(dir, n))) break; zs.push(n); }
      const zipName = stem + '.zip';
      if (zs.length && isFile(path.join(dir, zipName))) { names.push(...zs, zipName); }
    }
  }
  ensureDir(destDir);
  if (!names.length) { const out = path.join(destDir, base); fs.copyFileSync(src, out); return out; }
  for (const n of names) { const out = path.join(destDir, n); if (!isFile(out)) fs.copyFileSync(path.join(dir, n), out); }
  const zipName = names.find(n => /\.zip$/i.test(n));
  return path.join(destDir, zipName || names[0]);
}

async function analyze(opts) {
  opts = opts || {};
  const id = uid('v2imp');
  const stage = path.join(STAGE_ROOT, id); const contentDir = path.join(stage, 'content'); ensureDir(contentDir);
  try {
    await extractSources(opts.paths || [], contentDir, opts.password || '');
    let files = walk(contentDir);
    if (!files.length) throw new Error('压缩包 / 文件里没有可导入的内容');
    const topDir = findTopDir(contentDir);
    let wrapperDir = topDir || '';
    if (topDir && shouldStripWrapper(topDir)) {
      const inner = path.join(contentDir, topDir);
      for (const e of fs.readdirSync(inner)) { fs.renameSync(path.join(inner, e), path.join(contentDir, e)); }
      try { fs.rmdirSync(inner); } catch {}
      files = walk(contentDir);
      topDir && (wrapperDir = '');
    }
    if (files.length > 6000) throw new Error('文件数量超过 6000，已停止导入');
    const total = files.reduce((s, f) => s + f.size, 0);
    if (total > 2 * 1024 * 1024 * 1024) throw new Error('解压后超过 2 GB，已停止导入');
    const game = opts.game || {}; const adapter = opts.adapter || {};
    const gameDir = adapter.gameDir || game.gameDir || '';
    const modDirs = (adapter.modDirs || game.modDirs || ['mods']).map(d => path.isAbsolute(String(d)) ? String(d) : path.join(gameDir, String(d)));
    const idx = Math.max(0, Math.min(modDirs.length - 1, Number(opts.modDirIndex) || 0));
    const existingIdx = modDirs.findIndex(d => isDir(d));
    const targetModDir = modDirs[existingIdx >= 0 && opts.modDirIndex == null ? existingIdx : idx] || path.join(gameDir, 'mods');
    const topDirs = (() => { try { return fs.readdirSync(contentDir, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name); } catch { return []; } })();
    const singleTopDir = topDirs.length === 1 && (() => { try { return fs.readdirSync(contentDir).filter(n => !n.startsWith('.')).length === 1; } catch { return false; } })() ? topDirs[0] : '';
    const meta = readMeta(contentDir, files, opts.title || singleTopDir || archiveBaseName((opts.paths || [])[0] || 'Mod'));
    const folderName = safeName(meta.title || 'Mod');
    const warnings = []; const reasons = [];
    const profileReady = opts.profileReady !== false;
    if (!profileReady) warnings.push('该游戏还没有完成按需精校：通用模板可能把文件放进错误的 Mod 目录，已阻止安装。请先回游戏专题页完成「按需精校」，确认安装目录、Mod 目录与加载器后再导入。');
    if (!isDir(gameDir)) warnings.push('尚未定位游戏安装目录：请先到该游戏专题页完成按需精校，再导入 Mod。');
    else reasons.push('目标 Mod 目录：' + targetModDir);
    if (!isDir(targetModDir)) reasons.push('Mod 目录尚不存在，安装时会自动创建：' + targetModDir);
    if (game.loaderFiles && game.loaderFiles.length) {
      const found = game.loaderFiles.some(rel => { const p = path.isAbsolute(rel) ? rel : path.join(gameDir, rel); return isFile(p) || isDir(p); });
      if (!found) warnings.push('未检测到该游戏的已知 Mod 加载器 / 前置组件，Mod 可能需要额外安装加载器才能生效。');
    }
    const ins = {
      id, gameId: opts.gameId || game.id || '', gameName: game.short || game.name || '', source: opts.source || 'local-import', catalogId: opts.catalogId || '', type: 'generic', mode: opts.mode === 'merge' ? 'merge' : 'folder',
      title: meta.title, name: meta.title, author: meta.author || '', version: meta.version || '', summary: meta.summary,
      gameDir, targetModDir, modDirIndex: idx, modDirs, originalName: (opts.paths || [])[0] ? path.basename((opts.paths || [])[0]) : '',
      createdAt: new Date().toISOString(),
      status: (!profileReady || !isDir(gameDir)) ? 'blocked' : 'ready',
      blockReason: !profileReady ? '该游戏尚未完成按需精校，已阻止导入以免放错 Mod 目录' : (!isDir(gameDir) ? '尚未定位游戏安装目录，请先完成按需精校' : ''),
      canInstall: false, warnings, reasoning: reasons, plan: [], skipped: [], overwriteCount: 0, fileCount: 0, totalSize: 0,
      singleTopDir, wrapperDir, folderName, originalPaths: opts.paths || [],
      _internal: { contentDir },
    };
    ALL_FILES_CACHE.set(id, files);
    computePlan(ins);
    if (!ins.plan.length) { ins.status = 'blocked'; ins.blockReason = ins.blockReason || '没有可导入的普通文件（可能全部是可执行文件 / 安装器）'; ins.canInstall = false; }
    if (topDir && singleTopDir === '') wrapperDir = wrapperDir || '';
    ins.reasoning.push(`识别到 ${files.length} 个文件，可导入 ${ins.plan.length} 个` + (ins.skipped.length ? `，已跳过 ${ins.skipped.length} 个可执行/嵌套压缩文件` : ''));
    if (ins.skipped.length) warnings.push(`为安全起见已跳过 ${ins.skipped.length} 个可执行文件 / 安装器 / 嵌套压缩包；App 不会运行 installer。`);
    saveInspection(ins);
    return ins;
  } catch (e) {
    rmrf(stage);
    throw e;
  }
}

function replan(opts) {
  opts = opts || {};
  const ins = getInspection(opts.id || '');
  if (!ins) throw new Error('这次导入记录不存在或已清理，请重新选择文件');
  if (opts.mode === 'folder' || opts.mode === 'merge') ins.mode = opts.mode;
  if (opts.modDirIndex != null) {
    const i = Math.max(0, Math.min(ins.modDirs.length - 1, Number(opts.modDirIndex) || 0));
    ins.modDirIndex = i; ins.targetModDir = ins.modDirs[i];
  }
  const base = ins.gameDir;
  const files = ALL_FILES_CACHE.get(ins.id) || walk(ins._internal.contentDir);
  /* 重新按新目标目录计算 plan */
  const mode = ins.mode; const plan = []; const skipped = []; let totalSize = 0;
  for (const f of files) {
    let rel = f.rel;
    if (mode === 'folder' && !ins.singleTopDir) rel = ins.folderName + '/' + rel;
    else if (mode === 'merge' && ins.singleTopDir && rel.startsWith(ins.singleTopDir + '/')) rel = rel.slice(ins.singleTopDir.length + 1);
    const parts = rel.split('/').filter(Boolean);
    if (!parts.length || parts.some(x => x === '..')) continue;
    const bn = parts[parts.length - 1];
    if (DANGEROUS_EXT.test(bn)) { skipped.push({ rel: f.rel, reason: '可执行文件 / 安装器' }); continue; }
    if (/\.(zip|rar|7z)$/i.test(bn)) { skipped.push({ rel: f.rel, reason: '嵌套压缩包' }); continue; }
    const destAbs = path.join(ins.targetModDir, ...parts);
    const destRel = base ? norm(path.relative(base, destAbs)) || norm(rel) : norm(rel);
    plan.push({ srcAbs: f.abs, srcRel: f.rel, destAbs, destRel, size: f.size, exists: fs.existsSync(destAbs) });
    totalSize += f.size;
  }
  ins.plan = plan; ins.skipped = skipped; ins.overwriteCount = plan.filter(p => p.exists).length; ins.fileCount = plan.length; ins.totalSize = totalSize; ins.canInstall = plan.length > 0 && ins.status !== 'blocked';
  ins.reasoning = (ins.reasoning || []).filter(x => !x.startsWith('目标 Mod 目录') && !x.startsWith('识别到')).concat(['目标 Mod 目录：' + ins.targetModDir, `模式：${mode === 'merge' ? '直接合并到 Mod 目录' : '放入独立子文件夹'} · 可导入 ${plan.length} 个文件`]);
  saveInspection(ins);
  return ins;
}

function install(opts) {
  opts = opts || {};
  const ins = getInspection(opts.id || '');
  if (!ins) throw new Error('这次导入记录不存在或已清理，请重新选择文件');
  recomputeExists(ins);
  if (!ins.canInstall || !ins.plan.length) throw new Error(ins.blockReason || '当前不能安装：没有有效的安装计划');
  for (const p of ins.plan) {
    if (!isFile(p.srcAbs)) throw new Error('暂存文件缺失：' + p.srcRel + '，请重新导入');
    const rooted = U.isSubPath(ins.targetModDir, p.destAbs);
    if (!rooted) throw new Error('安装路径越界，已拦截：' + p.destRel);
  }
  if (ins.overwriteCount > 0 && !opts.confirmOverwrite) {
    const e = new Error(`发现 ${ins.overwriteCount} 个已有文件，请确认是否备份并覆盖`);
    e.code = 'OVERWRITE_CONFIRM_REQUIRED';
    e.overwrites = ins.plan.filter(p => p.exists).map(p => ({ destRel: p.destRel, existingSize: sizeOf(p.destAbs), incomingSize: p.size, ownerName: '' }));
    e.inspection = publicInspection(ins);
    throw e;
  }
  const backupDir = path.join(BACKUP_ROOT, ins.id + '_' + Date.now());
  const backups = [];
  const existedBefore = new Map(ins.plan.map(p => [p.destAbs, !!p.exists]));
  let copied = 0;
  for (const p of ins.plan) {
    if (p.exists && isFile(p.destAbs)) {
      const rel = norm(path.relative(ins.targetModDir, p.destAbs));
      const bAbs = path.join(backupDir, ...rel.split('/'));
      ensureDir(path.dirname(bAbs));
      try { fs.copyFileSync(p.destAbs, bAbs); backups.push({ destRel: p.destRel, destAbs: p.destAbs, backupAbs: bAbs, size: p.size }); } catch {}
    }
  }
  ensureDir(ins.targetModDir);
  for (const p of ins.plan) {
    ensureDir(path.dirname(p.destAbs));
    fs.copyFileSync(p.srcAbs, p.destAbs);
    copied++;
  }
  if (backups.length) { try { ensureDir(backupDir); fs.writeFileSync(path.join(backupDir, 'backup-manifest.json'), JSON.stringify({ gameId: ins.gameId, title: ins.title, createdAt: new Date().toISOString(), backups }, null, 2), 'utf8'); } catch {} }
  const result = {
    ok: true, installed: copied, backups: backups.length, backupDir: backups.length ? backupDir : '',
    record: {
      name: ins.title, title: ins.title, version: ins.version || '', author: ins.author || '', gameId: ins.gameId, path: ins.targetModDir, files: copied,
      catalogId: ins.catalogId || '', source: ins.source || 'local-import', targetModDir: ins.targetModDir, backupDir: backups.length ? backupDir : '',
      installedFiles: ins.plan.map(p => { const b = backups.find(x => x.destAbs === p.destAbs); return { destAbs: p.destAbs, destRel: p.destRel, existed: !!existedBefore.get(p.destAbs), backupFile: b ? b.backupAbs : '' }; }),
    },
  };
  try { fs.rmSync(path.join(STAGE_ROOT, ins.id), { recursive: true, force: true }); } catch {}
  LIVEMAP.delete(ins.id); ALL_FILES_CACHE.delete(ins.id);
  return result;
}
function discard(id) {
  const ins = getInspection(id); if (!ins) return { ok: true };
  try { fs.rmSync(path.join(STAGE_ROOT, id), { recursive: true, force: true }); } catch {}
  LIVEMAP.delete(id); ALL_FILES_CACHE.delete(id);
  return { ok: true };
}

/* 清理超过 6 小时的遗留暂存（例如导入弹窗打开时直接关掉 App） */
function cleanupOldStaging() {
  try {
    for (const e of fs.readdirSync(STAGE_ROOT, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const p = path.join(STAGE_ROOT, e.name);
      try { const st = fs.statSync(p); if (Date.now() - st.mtimeMs > 6 * 3600 * 1000) rmrf(p); } catch {}
    }
  } catch {}
}
cleanupOldStaging();
module.exports = { analyze, replan, install, discard, getInspection, publicInspection, STAGE_ROOT, BACKUP_ROOT, copyDirInto };