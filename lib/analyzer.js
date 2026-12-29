'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const U = require('./util');
const S = require('./store');
const AI = require('./ai');
const P = require('./prereqs');

const PROTECTED_REL = [
  'vise_core.dll', 'ViceHook.dll', 'ViseLoader.dll', 'mods/vicerpf_mods.dll', 'mods/ViseLoader.dll',
  'plugins/vise-luau.asi', 'plugins/vise-menu.asi', 'plugins/vise-mnk.asi', 'plugins/vise-textures.asi',
  'plugins/vise-vfs.asi', 'plugins/phone-kit.asi', 'scripts/phone_kit_runtime.luau',
  'scripts/vicenet_apps.luau', 'scripts/vicenet_ui.luau',
];
const PROTECTED_RE = [/^plugins[\\/]vise-[^\\/]+\.asi$/i, /^plugins[\\/]phone-kit\.asi$/i, /^mods[\\/]vicerpf_mods\.dll$/i, /^scripts[\\/]phone_kit_runtime\.luau$/i];
const KNOWN_PLUGIN_NAMES = new Set([
  'fullreflections', 'brutalfistfightsvi', 'gorevi', 'leonidaaudiobridge', 'menupadguard', 'nativequit',
  'vodkatune', 'bili_proxy', 'yt_mouse', 'modmee', 'viseeditor', 'mirror', 'load-where-saved',
]);

const isProtectedRel = (rel) => {
  const r = String(rel || '').replace(/\\/g, '/');
  return PROTECTED_REL.some(p => p.toLowerCase() === r.toLowerCase()) || PROTECTED_RE.some(re => re.test(r));
};
const posix = (p) => String(p || '').replace(/\\/g, '/').replace(/^\.?\//, '');
const baseName = (p) => posix(p).split('/').pop() || '';
const extName = (p) => path.extname(baseName(p)).toLowerCase();

function baseTitle(input) {
  let s = String(input || '').trim();
  s = s.replace(/\.(zip|rar|7z|asi|dll|luau|rpf|kawpak)$/i, '');
  s = s.replace(/[_\-. ](?:v?\d+(?:\.\d+){1,3})(?:[-_. ].*)?$/i, '');
  s = s.replace(/[-_. ](?:universal|win(?:dows)?|x64|x86|release|latest|final|full|source|src)(?:[-_. ].*)?$/i, '');
  s = s.replace(/_/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[\s._-]+$/g, '').trim();
  return s || String(input || '未命名 Mod').slice(0, 60);
}
const IGNORED_PAYLOAD_DIR_RE = /^(installer|installers|_installer|licenses?|licences?|licenses?)$/i;
function isIgnoredPayloadRel(rel) {
  const dirs = posix(rel).split('/').slice(0, -1);
  return dirs.some(seg => IGNORED_PAYLOAD_DIR_RE.test(seg));
}
const FORBIDDEN_MAIN_RE = /^(dxgi|d3d11|d3d12|xinput1_4|winmm|dsound|version|winhttp|wininet|dinput8|vise_core|vicehook|vicerpf_mods|viseloader)$/i;
const STRUCTURED_TOP_RE = /^(plugins|scripts|mods|bin)$/i;
function extractVersionFromText(t) {
  const m = /v?(\d+\.\d+(?:\.\d+){0,2})/i.exec(String(t || ''));
  return m ? 'v' + m[1] : '';
}
function isDocFile(name) {
  return /^(readme|read me|license|licence|changelog|notice|thanks|credits|third[-_ ]party|copyright|revision|sha256|checksum)/i.test(name)
    || /\.(md|pdf|docx?)$/i.test(name) || /^(使用说明|中文安装说明|说明|安装说明)/.test(name);
}
function shouldCopyFromTree(rel, isScripts) {
  const b = baseName(rel);
  if (/^\./.test(b) || b === 'Thumbs.db' || b === 'desktop.ini') return false;
  if (isDocFile(b)) return false;
  if (/\.(exe|bat|cmd|ps1|sh|msi|lnk|pdb|cpp|cxx|cc|c|h|hpp|cs|py|pyc|java|go|rs|ts|tsx|jsx|map|mjs|cmake|cmakein|sln|vcxproj|zip|rar|7z)$/i.test(b)) return false;
  if (b.toLowerCase() === 'cmakelists.txt' || b.toLowerCase() === 'makefile') return false;
  return true;
}

function validateArchiveEntries(entries) {
  if (!entries.length) throw new Error('压缩包是空的');
  if (entries.length > 5000) throw new Error('压缩包文件数量过多（' + entries.length + '），已拒绝解压');
  for (const e of entries) {
    const n = String(e).replace(/\\/g, '/');
    if (n.includes('..') || /^[a-zA-Z]:/.test(n) || n.startsWith('/')) throw new Error('压缩包包含不安全路径：' + e.slice(0, 80));
  }
}

function passError(message, hadPass) {
  const m = String(message || '');
  if (/wrong password|incorrect password|bad password|invalid password|密码错误/i.test(m)) {
    const e = new Error(hadPass ? '解压密码不正确，请重新输入。' : '压缩包已加密，请输入解压密码。');
    e.code = hadPass ? 'ARCHIVE_PASSWORD_WRONG' : 'ARCHIVE_PASSWORD_REQUIRED'; return e;
  }
  if (/passphrase|password|encrypted|encrypted file is unsupported|encrypted file|加密/i.test(m)) {
    const e = new Error(hadPass ? '解压密码不正确或压缩包已损坏，请检查密码。' : '压缩包已加密，请输入解压密码。');
    e.code = hadPass ? 'ARCHIVE_PASSWORD_WRONG' : 'ARCHIVE_PASSWORD_REQUIRED'; return e;
  }
  return null;
}
function find7z() {
  const cands = ['C:\\Program Files\\7-Zip\\7z.exe', 'C:\\Program Files (x86)\\7-Zip\\7z.exe', 'C:\\Program Files\\WinRAR\\UnRAR.exe', 'C:\\Program Files\\WinRAR\\WinRAR.exe'];
  return cands.find(U.isFile) || '';
}
async function extractWith7z(archivePath, destDir, password, ext) {
  const exe = find7z();
  if (!exe) {
    const e = new Error('系统没有安装 7-Zip / WinRAR，暂时无法解压 ' + ext + '；请改装 ZIP，或安装 7-Zip 后重试。');
    e.code = 'EXTRACTOR_MISSING'; throw e;
  }
  const isUnrar = /unrar\.exe$/i.test(exe);
  const args = isUnrar ? ['x', '-o+', ...(password ? ['-p' + password] : []), archivePath, destDir + '\\']
    : ['x', '-y', ...(password ? ['-p' + password] : []), '-o' + destDir, archivePath];
  const r = await U.run(exe, args, { timeout: 180000 });
  if (r.code === 0) return;
  const raw = (r.stderr || r.stdout || '').slice(0, 400);
  const pe = passError(raw, !!password);
  if (pe) throw pe;
  throw new Error('解压失败：' + raw.slice(0, 280));
}
async function extractArchive(archivePath, destDir, opts = {}) {
  const baseName = path.basename(archivePath);
  if (/\.(zip|7z|rar)\.\d{3}$|\.z\d{2}$|\.part\d+\.rar$|\.r\d{2}$/i.test(baseName)) {
    const split = resolveSplitArchive(archivePath);
    try { return await extractArchive(split.archive, destDir, opts); }
    finally { if (split.cleanup) { try { fs.rmSync(split.cleanup, { force: true }); } catch {} } }
  }
  const ext = path.extname(archivePath).toLowerCase();
  const password = String(opts.password || '');
  U.ensureDir(destDir);
  if (ext === '.zip') {
    const listArgs = password ? ['--passphrase', password, '-tf', archivePath] : ['-tf', archivePath];
    const list = await U.run('tar.exe', listArgs, { timeout: 60000 });
    if (list.code === 0 && list.stdout.trim()) {
      const entries = list.stdout.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      validateArchiveEntries(entries);
    }
    const exArgs = password ? ['--passphrase', password, '-xf', archivePath, '-C', destDir] : ['-xf', archivePath, '-C', destDir];
    const ex = await U.run('tar.exe', exArgs, { timeout: 180000 });
    if (ex.code === 0) return;
    const raw = [ex.stderr, ex.stdout, list.stderr].filter(Boolean).join('\n');
    const pe = passError(raw, !!password);
    if (pe) throw pe;
    if (!password) {
      // fallback to PowerShell Expand-Archive (does not support encrypted zips)
      const escaped = archivePath.replace(/'/g, "''");
      const destEsc = destDir.replace(/'/g, "''");
      const ps = `$ErrorActionPreference='Stop'; Expand-Archive -LiteralPath '${escaped}' -DestinationPath '${destEsc}' -Force`;
      const r = await U.run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { timeout: 180000 });
      if (r.code === 0) return;
      const pe2 = passError([r.stderr, r.stdout].join('\n'), false);
      if (pe2) throw pe2;
      throw new Error('ZIP 解压失败：' + (r.stderr || ex.stderr || '未知错误').slice(0, 300));
    }
    throw new Error('ZIP 解压失败（密码可能不正确）：' + raw.slice(0, 260));
  }
  if (ext === '.7z' || ext === '.rar') {
    await extractWith7z(archivePath, destDir, password, ext);
    return;
  }
  throw new Error('不支持的压缩格式：' + ext);
}
function concatSplitParts(parts, dest) {
  U.ensureDir(path.dirname(dest));
  const out = fs.openSync(dest, 'w');
  const buf = Buffer.allocUnsafe(4 * 1024 * 1024);
  try {
    for (const p of parts) {
      const fd = fs.openSync(p, 'r');
      try {
        let n;
        while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) fs.writeSync(out, buf, 0, n);
      } finally { fs.closeSync(fd); }
    }
  } finally { fs.closeSync(out); }
}
function resolveSplitArchive(srcPath) {
  const dir = path.dirname(srcPath);
  let base = path.basename(srcPath);
  // foo.zip.001 / foo.7z.001 / foo.rar.001 — raw byte split, join all consecutive parts
  let m = /^(.*\.(?:zip|7z|rar))\.(\d{3})$/i.exec(base);
  if (m) {
    const stem = m[1];
    const parts = [];
    for (let i = 1; i <= 999; i++) {
      const p = path.join(dir, stem + '.' + String(i).padStart(3, '0'));
      if (!U.isFile(p)) break;
      parts.push(p);
    }
    if (!parts.length) return { archive: srcPath, cleanup: '' };
    const ext = path.extname(stem).toLowerCase();
    const tmp = path.join(path.dirname(path.dirname(srcPath)), 'joined_' + U.uid('split') + ext);
    concatSplitParts(parts, tmp);
    return { archive: tmp, cleanup: tmp, parts: parts.length };
  }
  // classic split zip: foo.z01 + ... + foo.zip (or clicking .z01)
  m = /^(.*)\.(z\d{2}|zip)$/i.exec(base);
  if (m) {
    const stem = m[1];
    const zparts = [];
    for (let i = 1; i <= 99; i++) {
      const p = path.join(dir, stem + '.z' + String(i).padStart(2, '0'));
      if (!U.isFile(p)) break;
      zparts.push(p);
    }
    const lastZip = path.join(dir, stem + '.zip');
    if (zparts.length && U.isFile(lastZip)) {
      const tmp = path.join(path.dirname(path.dirname(srcPath)), 'joined_' + U.uid('split') + '.zip');
      concatSplitParts([...zparts, lastZip], tmp);
      return { archive: tmp, cleanup: tmp, parts: zparts.length + 1 };
    }
  }
  if (/\.part\d+\.rar$|\.r\d{2}$/i.test(base)) {
    const e = new Error('检测到分卷/固实 RAR（' + base + '），请先安装 7-Zip 或 WinRAR 后用 7-Zip 打开第一卷，或手动解压后再导入文件夹。');
    e.code = 'SPLIT_RAR_UNSUPPORTED'; throw e;
  }
  return { archive: srcPath, cleanup: '', parts: 1 };
}
async function stageSource(srcPath, contentDir, opts = {}) {
  if (!U.exists(srcPath)) throw new Error('找不到文件或文件夹：' + srcPath);
  const st = fs.statSync(srcPath);
  const base = path.basename(srcPath);
  if (st.isDirectory()) {
    U.copyDir(srcPath, contentDir);
    return { sourceKind: 'directory', sourceName: base };
  }
  const ext = path.extname(srcPath).toLowerCase();
  let splitInfo = null;
  let realPath = srcPath;
  if (/\.(zip|7z|rar)(\.\d{3})?$|\.z\d{2}$/i.test(base)) {
    try { splitInfo = resolveSplitArchive(srcPath); realPath = splitInfo.archive; } catch (e) { throw e; }
  }
  const realExt = path.extname(realPath).toLowerCase();
  try {
    if (['.zip', '.7z', '.rar'].includes(realExt)) {
      await extractArchive(realPath, contentDir, { password: opts.password || '' });
      return { sourceKind: 'archive', sourceName: base, splitParts: splitInfo && splitInfo.parts || 1 };
    }
  } finally {
    if (splitInfo && splitInfo.cleanup) { try { fs.rmSync(splitInfo.cleanup, { force: true }); } catch {} }
  }
  if (['.exe', '.msi', '.bat', '.cmd', '.ps1', '.vbs', '.scr'].includes(ext)) {
    throw new Error('无法直接安装可执行安装器（' + ext + '）。请下载 ZIP 压缩包，或手动解压后把成品文件拖进来。');
  }
  if (st.isFile()) {
    U.copyFile(srcPath, path.join(contentDir, U.safeName(base)));
    return { sourceKind: 'file', sourceName: base };
  }
  throw new Error('无法识别的路径：' + srcPath);
}

function readReadmes(contentDir, entries, maxFiles = 5) {
  const cands = entries.filter(e => !e.dir && (
    /^(readme|read me|start here|安装|使用说明|说明|中文安装说明|怎么用|usage)/i.test(baseName(e.rel)) ||
    (/\.(md|txt)$/i.test(e.rel) && posix(e.rel).split('/').length <= 2 && !isDocFile(baseName(e.rel)))
  )).sort((a, b) => {
    const da = a.rel.split('/').length, db = b.rel.split('/').length;
    if (da !== db) return da - db;
    const pa = /readme|说明|start here/i.test(a.rel) ? 0 : 1, pb = /readme|说明|start here/i.test(b.rel) ? 0 : 1;
    return pa - pb;
  });
  let combined = '';
  const used = [];
  for (const c of cands) {
    if (used.length >= maxFiles) break;
    const sz = (() => { try { return fs.statSync(c.abs).size; } catch { return 0; } })();
    if (sz > 400000) continue;
    const txt = U.readTextSafe(c.abs, 80000);
    if (!txt.trim()) continue;
    // Skip repository contributor / changelog boilerplate if it is only credits
    used.push(c.rel);
    combined += '\n\n===== ' + c.rel + ' =====\n' + txt;
  }
  return { text: combined.trim(), files: used };
}

function findManifest(entries) {
  const cands = entries.filter(e => !e.dir && /^(app\.json|mod\.json|manifest\.json|info\.json)$/i.test(baseName(e.rel)))
    .sort((a, b) => a.rel.split('/').length - b.rel.split('/').length);
  for (const c of cands) {
    const j = U.readJson(c.abs, null);
    if (j && typeof j === 'object' && !Array.isArray(j)) return { entry: c, json: j };
  }
  return null;
}

function relDestAllowed(rel) {
  const r = posix(rel);
  if (!r || r.includes('..') || r.startsWith('/') || /^[a-zA-Z]:/.test(r)) return false;
  return /^(?:mods|plugins|scripts|bin\/(?:plugins|scripts))\//i.test(r);
}

function buildInspection({ contentDir, entries, manifestInfo, readmes, options, config, prereqs, sourceInfo }) {
  const rawEntries = entries;
  /* 逐层剥掉纯包装目录：ZIP 里常见 ModName/，拖文件夹时还可能多套一层中文目录/ModName/ */
  const wrapperChain = [];
  let logical = rawEntries.map(e => ({ ...e, rel: posix(e.rel) })).filter(e => e.rel);
  for (let pass = 0; pass < 6; pass++) {
    const files = logical.filter(e => !e.dir);
    if (!files.length) break;
    const firstSeg = files[0].rel.split('/')[0];
    if (!firstSeg || STRUCTURED_TOP_RE.test(firstSeg)) break;
    const allInside = files.every(f => {
      const parts = f.rel.split('/');
      return parts.length > 1 && parts[0] === firstSeg;
    });
    if (!allInside) break;
    wrapperChain.push(firstSeg);
    const pfx = firstSeg + '/';
    logical = logical.map(e => ({ ...e, rel: e.rel.startsWith(pfx) ? e.rel.slice(pfx.length) : e.rel })).filter(e => e.rel);
  }
  const wrapper = wrapperChain.join('/');
  const primaryWrapper = wrapperChain[wrapperChain.length - 1] || wrapperChain[0] || '';
  const logicalFiles = logical.filter(e => !e.dir);
  /* 安装器 / 许可证目录里的文件不是可直接加载的 Mod 主体，不能拿来判定类型或覆盖核心组件 */
  const payloadFiles = logicalFiles.filter(e => !isIgnoredPayloadRel(e.rel));
  const manifest = manifestInfo ? manifestInfo.json : {};
  const appManifestRel = manifestInfo ? (prefix && posix(manifestInfo.entry.rel).startsWith(prefix) ? posix(manifestInfo.entry.rel).slice(prefix.length) : posix(manifestInfo.entry.rel)) : '';
  const readmeText = readmes.text || '';
  const allText = readmeText + '\n' + JSON.stringify(manifest).slice(0, 8000) + '\n' + (options.meta && options.meta.description ? options.meta.description : '');

  // Metadata
  const sourceMeta = options.meta || {};
  const wrapperTitle = primaryWrapper ? baseTitle(primaryWrapper) : '';
  let title = sourceMeta.title || manifest.label || manifest.name || manifest.title || wrapperTitle || baseTitle(options.originalName || (wrapper || (options.sourceName || ''))) || '未命名 Mod';
  const fileNameForVersion = options.originalName || (wrapper || '') + ' ' + (manifest.name || '');
  let version = sourceMeta.version || manifest.version || extractVersionFromText(fileNameForVersion) || '';
  let author = sourceMeta.author || manifest.author || '';

  // Classification & plan
  let type = 'needs_review';
  let plan = []; // {srcAbs, destRel, size}
  let targetRoots = [];
  let reasoning = [];
  let classWarnings = [];
  let blockReason = '';
  let installerInfo = null;
  const isLmbLayout = (() => {
    try {
      const ld = config.loaderDir || '';
      if (!ld) return false;
      if (fs.existsSync(path.join(ld, 'larp-launcher.exe')) && fs.existsSync(path.join(ld, 'lmb.toml'))) return true;
      return fs.existsSync(path.join(ld, 'bin', 'vise_core.dll')) && fs.existsSync(path.join(ld, 'bin', 'plugins'));
    } catch { return false; }
  })();
  const mapDestForLayout = (rel) => {
    const r = posix(rel);
    if (!isLmbLayout) return r;
    if (/^(plugins|scripts)\//i.test(r)) return 'bin/' + r;
    return r;
  };
  const addPlan = (e, destRel) => {
    const d = posix(destRel);
    if (!relDestAllowed(d)) return false;
    if (plan.some(p => p.destRel.toLowerCase() === d.toLowerCase())) return true;
    plan.push({ srcAbs: e.abs, srcRel: posix(e.rel), destRel: d, size: (() => { try { return fs.statSync(e.abs).size; } catch { return 0; } })() });
    return true;
  };

  const logicalByRel = new Map(payloadFiles.map(e => [posix(e.rel).toLowerCase(), e]));
  const hasExt = (ext) => payloadFiles.some(e => extName(e.rel) === ext);

  // 1) phone-kit App
  let appEntry = null;
  if (manifestInfo && appManifestRel) {
    const mrel = posix(appManifestRel).toLowerCase();
    const dir = path.posix.dirname(mrel) === '.' ? '' : path.posix.dirname(mrel) + '/';
    const idx = logicalByRel.get(dir + 'index.html');
    if (idx && (manifest.label || manifest.entry || idx)) appEntry = { manifest, dir, entry: idx };
  }
  if (appEntry) {
    type = 'phone_kit_app';
    const origBase = path.basename(String(options.originalName || ''), path.extname(String(options.originalName || '')));
    const rawIdHint = manifest.id || (wrapper && appEntry.dir === '' ? wrapper : path.posix.basename(appEntry.dir.replace(/\/$/, ''))) || (/^[A-Za-z0-9_-]+$/.test(origBase) ? origBase : '') || title;
    let appId = String(rawIdHint || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (appId.length < 2) appId = 'app-' + crypto.createHash('sha1').update(String(rawIdHint || title)).digest('hex').slice(0, 6);
    const appFiles = payloadFiles.filter(e => posix(e.rel).startsWith(appEntry.dir));
    let copied = 0;
    for (const e of appFiles) {
      const relIn = posix(e.rel).slice(appEntry.dir.length);
      if (!relIn) continue;
      const b = baseName(relIn);
      if (/^\./.test(b)) continue;
      if (/\.(exe|bat|cmd|ps1|msi|lnk)$/i.test(b)) { classWarnings.push('已跳过可执行文件 ' + relIn + '（不会自动运行）。'); continue; }
      if (/^(readme|license|licence|changelog)/i.test(b) || /\.(md|pdf)$/i.test(b)) continue;
      const dest = `scripts/phone_kit/apps/${appId}/${relIn}`;
      if (addPlan(e, dest)) copied++;
    }
    if (copied > 0) {
      title = manifest.label || manifest.name || title;
      version = version || extractVersionFromText(manifest.version || '') || (manifest.version || '');
      author = author || manifest.author || '';
      ranking: {
        targetRoots = [`scripts\\phone_kit\\apps\\${appId}`];
        reasoning.push(`检测到 app.json + index.html → 识别为 phone-kit 游戏内 App，安装到 scripts\\phone_kit\\apps\\${appId}\\。`);
        reasoning.push('只复制 App 自身文件，不执行压缩包里的任何脚本或安装器。');
        break ranking;
      }
    }
  }

  // 2) Structured directories: plugins/ scripts/ mods/ (after stripping wrapper folders)
  if (!plan.length && !appEntry) {
    const structured = payloadFiles.filter(e => /^(plugins|scripts|mods)\//i.test(posix(e.rel)));
    if (structured.length) {
      let copied = 0, hadPlugins = false, hadScripts = false, hadMods = false;
      for (const e of structured) {
        const rel = posix(e.rel);
        const top = rel.split('/')[0].toLowerCase();
        const b = baseName(rel);
        if (isProtectedRel(rel)) { classWarnings.push('已跳过受保护的核心文件：' + rel + '（避免覆盖 VODKA/VISE/vicerpf 核心）。'); continue; }
        const isScriptTree = top === 'scripts';
        if (!shouldCopyFromTree(rel, isScriptTree)) {
          if (/\.(exe|bat|cmd|ps1)$/i.test(b)) classWarnings.push('已跳过安装脚本 ' + rel + '，按目录结构安装，不执行它。');
          continue;
        }
        if (addPlan(e, mapDestForLayout(rel))) {
          copied++;
          if (top === 'plugins') hadPlugins = true;
          if (top === 'scripts') hadScripts = true;
          if (top === 'mods') hadMods = true;
        }
      }
      if (copied > 0) {
        type = hadScripts && hadPlugins ? 'mixed_plugin' : (hadScripts ? 'luau_script' : (hadPlugins ? 'vise_plugin' : 'rpf_override'));
        if (hadMods && !hadPlugins && !hadScripts) {
          const hasAsi = plan.some(p => /\.(asi|dll)$/i.test(p.destRel));
          type = hasAsi ? 'asi_dll' : 'rpf_override';
        }
        targetRoots = [...new Set(plan.map(p => {
          const parts = p.destRel.split('/');
          if (isLmbLayout && parts[0] === 'bin' && parts[1] === 'plugins') return 'bin\\plugins';
          if (isLmbLayout && parts[0] === 'bin' && parts[1] === 'scripts') return 'bin\\scripts';
          if (parts[0] === 'scripts' && parts[1] === 'phone_kit' && parts[2] === 'apps') return ['scripts', 'phone_kit', 'apps', parts[3]].join('\\');
          if (parts[0] === 'scripts') return 'scripts' + (parts.length > 2 ? '\\' + parts[1] : '');
          if (parts[0] === 'plugins') return 'plugins';
          if (parts[0] === 'mods') return parts[1] === 'rpf' ? 'mods\\rpf' : 'mods';
          return parts[0];
        }))];
        reasoning.push('包内包含 ' + [...new Set(structured.map(e => posix(e.rel).split('/')[0]))].join(' / ') + ' 目录 → 按 VODKA 对应目录结构映射，不会放到根目录。');
        if (manifestInfo && appManifestRel && !appEntry) reasoning.push('检测到 app.json，但没有同级 index.html，因此没有按手机 App 安装。');
        classificationDone: {
          // mark handled
        }
      }
    }
  }

  // 3) KAW packages (ignore bundled .kawpak inside installer/, and don't let a helper package hijack an .asi mod)
  if (!plan.length) {
    const kaw = payloadFiles.filter(e => extName(e.rel) === '.kawpak');
    const hasAsiPayload = payloadFiles.some(e => extName(e.rel) === '.asi');
    if (kaw.length && !hasAsiPayload) {
      type = 'kaw_package';
      blockReason = '这是 KAW 附加武器包：需要 kaw.exe 写入游戏 data.rpf，不能直接复制到普通 Mod 目录；ViceMod 已阻止自动安装，请使用 KAW 流程。';
      reasoning.push('检测到 .kawpak → 识别为 KAW 武器包，目标通常是 mods\\kaw\\pkgs 并需要 kaw.exe 写入 RPF。');
      reasoning.push('没有把它放到 mods、plugins 或游戏根目录。');
      classWarnings.push('需要 KAW 安装器；请在确认原帖说明后手动处理，或等待后续版本支持一键 KAW 安装。');
    }
  }

  // 4) RPF files at root
  if (!plan.length && !blockReason) {
    const rpfs = payloadFiles.filter(e => extName(e.rel) === '.rpf');
    if (rpfs.length) {
      type = 'rpf_override';
      for (const e of rpfs) addPlan(e, 'mods/rpf/' + baseName(e.rel));
      if (plan.length) {
        targetRoots = ['mods\\rpf'];
        reasoning.push('检测到 RPF 文件 → 安装到 mods\\rpf\\，由 vicerpf_mods.dll 挂载。');
        classWarnings.push('RPF 覆写会替换或合并已有容器文件（如 data.rpf）；安装前会自动备份，若与已装 Mod 共用同一 RPF 需确认是否应合并。');
        if (logicalFiles.some(e => /\.exe$/i.test(e.rel))) classWarnings.push('压缩包内包含 exe，已忽略且不会执行。');
      }
    }
  }

  // 5) ASI / DLL (also inside nested payload folders; bundled installer scripts are detected first)
  if (!plan.length && !blockReason) {
    const rootDepth = (rel) => posix(rel).split('/').length;
    const stemOf = (e) => baseName(e.rel).replace(/\.[^.]+$/, '');
    const asiMains = payloadFiles.filter(e => extName(e.rel) === '.asi' && rootDepth(e.rel) <= 4);
    const dllMains = payloadFiles.filter(e => extName(e.rel) === '.dll' && rootDepth(e.rel) <= 4);
    let mains = asiMains.length ? asiMains : dllMains;
    if (mains.length) {
      const minDepth = Math.min(...mains.map(e => rootDepth(e.rel)));
      mains = mains.filter(e => rootDepth(e.rel) === minDepth);
    }
    if (mains.length) {
      const badMain = mains.find(e => FORBIDDEN_MAIN_RE.test(stemOf(e)));
      const rootInstallScript = logicalFiles.find(e => rootDepth(e.rel) === 1 && /^(install|setup)\.(bat|cmd|ps1)$/i.test(baseName(e.rel)));
      const nestedInstaller = logicalFiles.some(e => /(^|\/)(installer|installers)\//i.test(e.rel) && /\.(ps1|bat|cmd|psm1|exe)$/i.test(e.rel));
      const docsRequireInstaller = /copying only[^\n.]{0,120}(?:is|isn['’]t)\s+not enough|only copying[^\n.]{0,120}(?:is|isn['’]t)\s+not enough|double[- ]click[^\n]{0,30}(?:install|setup)\.(?:bat|cmd)|run\s+(?:the\s+)?(?:install|setup)\.(?:bat|cmd)|\b(?:install|setup)\.(?:bat|cmd)\s+(?:makes|will|must|is required)|(?:仅|只)复制[^\n。]{0,50}(?:不够|不生效|无效)|需要运行[^\n。]{0,40}(?:install|setup|安装器)|运行\s*(?:install|setup)\.(?:bat|cmd)|双击[^\n。]{0,30}(?:install|setup|安装)/i.test(readmeText);
      const looksInstallerPackage = !badMain && !!rootInstallScript && (nestedInstaller || docsRequireInstaller);
      if (looksInstallerPackage) {
        type = 'installer_package';
        const scriptEntry = rootInstallScript
          || logicalFiles.filter(e => /^(install|setup)\.(bat|cmd|ps1)$/i.test(baseName(e.rel))).sort((a, b) => rootDepth(a.rel) - rootDepth(b.rel))[0]
          || null;
        const scriptRel = scriptEntry ? posix(scriptEntry.rel) : '';
        const scriptDir = scriptEntry ? path.dirname(scriptEntry.abs) : contentDir;
        const mainFile = baseName(mains[0].rel);
        installerInfo = { script: scriptRel, dir: scriptDir, mainFile };
        blockReason = '已识别为自带安装器的 Mod 包（' + title + '）：必须运行包内的 ' + (scriptRel || '安装脚本') + '，它会修改游戏文件，仅复制 ' + mainFile + ' 不会生效。XI MOD 不会自动运行第三方 bat / ps1 / exe；请点击「打开安装器文件夹」，关闭游戏后按包内 README 手动运行它。';
        reasoning.push('检测到包内安装器脚本' + (scriptRel ? '（' + scriptRel + '）' : '') + '，且说明要求运行安装器，普通复制安装不完整。');
        reasoning.push('已跳过自动写入文件，避免只装 ' + mainFile + ' 造成“显示已安装但不生效”。');
        classWarnings.push('自带安装器不会由 XI MOD 自动执行；手动运行前请先完全退出游戏，并确认原帖说明与备份存档。');
      } else if (badMain) {
        type = 'needs_review';
        blockReason = '检测到与系统 / 加载器核心同名的文件（' + baseName(badMain.rel) + '），为避免覆盖核心组件已阻止自动安装。';
        reasoning.push('文件名与 VODKA / 系统加载层组件相同，不会被放进 mods 或 plugins。');
      } else {
        const readmeSaysNoVise = /(?:VISE[^\n。.]{0,24}not\s+(?:needed|required)|不需要\s*VISE|无需\s*VISE)/i.test(readmeText);
        const readmeMentionsVise = !readmeSaysNoVise && /(?:VISE\s*(?:plugin|插件)|vise[-_ ]?plugin|ViseHook\s*(?:plugin|插件)|(?:放到|安装到|放入)[^\n]{0,24}(?:plugins|VISE)|install[^\n]{0,60}(?:VISE\s*(?:plugin|插件)|plugins[\\/]))/i.test(allText);
        const names = mains.map(e => stemOf(e).toLowerCase());
        const knownPlugin = names.some(n => KNOWN_PLUGIN_NAMES.has(n));
        const force = String(options.forceMode || '').toLowerCase();
        let mode = 'mods';
        if (force === 'plugins' || force === 'mods') mode = force;
        else if (knownPlugin || readmeMentionsVise) mode = 'plugins';
        type = mode === 'plugins' ? 'vise_plugin' : 'asi_dll';
        const firstMain = mains.slice().sort((a, b) => posix(a.rel).length - posix(b.rel).length)[0];
        const baseDir = posix(firstMain.rel).includes('/') ? posix(firstMain.rel).split('/').slice(0, -1).join('/') : '';
        const payload = payloadFiles.filter(e => {
          const rel = posix(e.rel);
          if (baseDir && !rel.startsWith(baseDir + '/')) return false;
          const relFromBase = baseDir ? rel.slice(baseDir.length + 1) : rel;
          if (relFromBase.split('/').length > 4) return false;
          const b = baseName(rel);
          if (isProtectedRel(rel)) return false;
          if (isIgnoredPayloadRel(rel)) return false;
          if (/^\./.test(b) || isDocFile(b)) return false;
          if (/\.(exe|bat|cmd|ps1|msi|lnk|zip|rar|7z|pdb|cpp|cxx|cc|c|h|hpp|cs|py|rs|go|java|ts|tsx|jsx|map|vcxproj|sln|sh|psm1)$/i.test(b)) return false;
          if (FORBIDDEN_MAIN_RE.test(b.replace(/\.[^.]+$/, ''))) return false;
          if (/\.(md|pdf|png|jpg|jpeg|webp|gif)$/i.test(b) && !relFromBase.includes('/')) return false;
          return true;
        });
        for (const e of payload) {
          const rel = posix(e.rel);
          const relFromBase = baseDir && rel.startsWith(baseDir + '/') ? rel.slice(baseDir.length + 1) : rel;
          addPlan(e, mapDestForLayout(`${mode}/${relFromBase}`));
        }
        targetRoots = [mode];
        if (mode === 'plugins') {
          reasoning.push((knownPlugin ? '插件名匹配已知 VISE 插件，' : 'README / 说明明确提到 VISE 插件，') + '将 .asi 安装到 plugins\\（VISE 会加载它）。');
        } else {
          reasoning.push('检测到 .asi / .dll 成品 → 安装到 mods\\（由 ViceHook / ASI 加载器加载）。');
        }
        const skippedExe = logicalFiles.filter(e => /\.(exe|bat|cmd|ps1)$/i.test(e.rel) && rootDepth(e.rel) <= 3);
        if (skippedExe.length) classWarnings.push('压缩包内包含安装/脚本文件（' + skippedExe.slice(0, 3).map(e => baseName(e.rel)).join('、') + '），XI MOD 不会执行它们。');
        if (baseDir) reasoning.push('已自动剥掉外层包装目录与 ' + baseDir + '\\，把主插件平铺到 ' + mode + '\\，不会把整个文件夹丢进去。');
      }
    }
  }

  // 6) Luau scripts at root
  if (!plan.length && !blockReason) {
    const luas = payloadFiles.filter(e => extName(e.rel) === '.luau');
    if (luas.length) {
      type = 'luau_script';
      for (const e of payloadFiles) {
        if (extName(e.rel) !== '.luau') continue;
        if (isProtectedRel('scripts/' + e.rel)) { classWarnings.push('已跳过受保护的核心脚本：' + e.rel); continue; }
        addPlan(e, 'scripts/' + e.rel);
      }
      if (plan.length) {
        targetRoots = ['scripts'];
        reasoning.push('检测到 .luau 脚本 → 安装到 scripts\\，由 VISE Luau 加载。');
      }
    }
  }

  // 7) Unknown / installer-only / source code
  if (!plan.length && !blockReason) {
    type = 'needs_review';
    const topExe = payloadFiles.filter(e => /\.(exe|msi)$/i.test(e.rel) && posix(e.rel).split('/').length === 1);
    const hasSource = payloadFiles.some(e => /\.(cpp|cc|cxx|c|h|hpp|rs|cs|py|go|ts|js)$/i.test(e.rel)) || payloadFiles.some(e => /cmakelists\.txt$/i.test(e.rel));
    if (topExe.length) {
      blockReason = '压缩包里是安装器程序（' + topExe[0].rel + '），不是可直接识别的成品文件。XI MOD 不会运行未知 exe，也不会把整个包放到根目录；请查看 README 后手动处理，或寻找免安装 ZIP。';
      reasoning.push('发现顶层安装程序：' + topExe.slice(0, 3).map(e => e.rel).join('、') + '（不会自动执行）。');
      reasoning.push('没有匹配到 plugins/、scripts/、app.json 或单独的 .asi/.dll 结构，已阻止自动落盘。');
    } else if (hasSource) {
      blockReason = '这个压缩包里看起来只有源码/工程文件，没有可直接安装的 .asi、.dll、.luau 或 phone-kit App 目录。XI MOD 不会把源码丢进根目录；请到原帖寻找 Release 成品包。';
      reasoning.push('检测到源码或工程结构，但未发现成品 Mod 文件。');
    } else {
      blockReason = '未找到可安装的 Mod 文件（.asi / .dll / .luau / .rpf / app.json）。XI MOD 不会把未知文件直接放到根目录；请确认压缩包内容或查看原帖。';
      reasoning.push('没有匹配到任何受支持的安装目录规则，已阻止自动安装。');
    }
  }

  // Deduplicate plan & ensure no dest escapes
  plan = plan.filter(p => relDestAllowed(p.destRel));
  const totalSize = plan.reduce((a, p) => a + (p.size || 0), 0);

  // Source URL: prefer explicit sourceUrl; otherwise first URL in README
  const urls = AI.extractUrls(readmeText + '\n' + (options.sourceUrl || '') + '\n' + (sourceMeta.url || ''));
  let sourceUrl = options.sourceUrl || sourceMeta.url || '';
  if (!sourceUrl) {
    sourceUrl = urls.find(u => !/\.(png|jpe?g|gif|webp)(\?|$)/i.test(u)) || '';
  }
  let sourceName = options.sourceName || sourceMeta.sourceName || (() => {
    try { return sourceUrl ? new URL(sourceUrl).hostname.replace(/^www\./, '') : ''; } catch { return ''; }
  })();

  // Requirements & AI doc analysis
  const reqIds = AI.extractRequirements(allText, type);
  const evaluatedReqs = P.evaluateRequirements(reqIds, prereqs);
  const missing = evaluatedReqs.filter(r => !r.ok);
  const aiDoc = AI.analyzeDoc({ type, title, readmeText, manifest, sourceUrl, files: logicalFiles.map(e => e.rel), targetText: targetRoots.join(', ') });
  const warnings = [...new Set([...aiDoc.warnings, ...classWarnings])];
  const versionHints = aiDoc.hints || [];
  const hints = versionHints.length ? ['说明中提到的版本要求：' + versionHints.slice(0, 3).join('；')] : [];

  // Overwrite detection (read-only against configured loader dir)
  const loaderDir = config.loaderDir || '';
  for (const p of plan) {
    p.destRel = posix(p.destRel);
    p.destAbs = loaderDir ? path.join(loaderDir, ...p.destRel.split('/')) : '';
    p.exists = !!(p.destAbs && U.exists(p.destAbs));
  }
  const overwriteCount = plan.filter(p => p.exists).length;

  let confidence = 90;
  if (type === 'asi_dll' || type === 'vise_plugin') confidence = aiDoc.hasReadme ? 84 : 72;
  if (type === 'rpf_override') confidence = 80;
  if (type === 'phone_kit_app') confidence = 97;
  if (type === 'mixed_plugin') confidence = 94;
  if (type === 'installer_package') confidence = aiDoc.hasReadme ? 76 : 60;
  if (type === 'needs_review') confidence = aiDoc.hasReadme ? 60 : 45;
  if (overwriteCount) confidence = Math.max(50, confidence - 5);
  confidence = Math.max(30, Math.min(98, confidence));

  let status = 'needs_review';
  if (plan.length) status = missing.length ? 'blocked' : 'ready';
  if (!loaderDir && plan.length) { status = 'blocked'; blockReason = '尚未设置 VODKA 目录，无法确定安装位置。'; }
  if (status === 'blocked' && !blockReason) blockReason = '缺少前置插件：' + missing.map(x => x.short || x.name).join('、');
  if (!plan.length && !blockReason) blockReason = '未找到可信的安装位置，已阻止直接放到根目录。';
  if (type === 'kaw_package') blockReason = blockReason || 'KAW 武器包需要 kaw.exe 写入游戏 RPF。';
  if (type === 'installer_package' || type === 'kaw_package') status = 'blocked';

  const category = ({
    phone_kit_app: '手机 App', vise_plugin: 'VISE 插件', mixed_plugin: 'VISE 插件', asi_dll: 'ASI / DLL Mod',
    luau_script: 'Luau 脚本', rpf_override: 'RPF 覆写', kaw_package: 'KAW 武器包',
    installer_package: '自带安装器', needs_review: '待确认',
  })[type] || 'Mod';

  const displayName = title;
  const destAbsList = plan.map(p => p.destAbs).filter(Boolean);

  return {
    id: options.id || U.uid('ins'),
    createdAt: U.nowIso(),
    name: displayName, title: displayName, version: version ? String(version).replace(/^v?/i, 'v') : '', author: author || '',
    type, typeLabel: AI.TYPE_LABELS[type] || 'Mod', category,
    status, canInstall: status === 'ready' && plan.length > 0,
    blockReason,
    summary: aiDoc.summary, features: aiDoc.features, usage: aiDoc.usage,
    sourceUrl, sourceName: sourceName || (sourceUrl ? '原帖' : ''),
    source: { name: sourceName || '', url: sourceUrl || '' },
    requirements: evaluatedReqs, missing,
    plan: plan.map(p => ({ destRel: p.destRel, destAbs: p.destAbs, srcRel: p.srcRel, size: p.size, exists: p.exists })),
    planPaths: plan.map(p => p.destAbs || p.destRel),
    targetRoots, reasoning, warnings: [...warnings, ...hints],
    overwriteCount, confidence, readmeFiles: readmes.files || [],
    hints, totalSize, fileCount: plan.length,
    installerDir: installerInfo ? installerInfo.dir : '',
    installerScript: installerInfo ? installerInfo.script : '',
    installerMainFile: installerInfo ? installerInfo.mainFile : '',
    info: {
      sourceKind: sourceInfo.sourceKind, sourceName: sourceInfo.sourceName,
      wrapperFolder: wrapper || '', wrapperChain, archivedFileCount: logicalFiles.length,
      originalPath: options.originalPath || '',
    },
    _internal: {
      stagingContent: contentDir,
      sourcePaths: options.sourcePaths || [],
      originalName: options.originalName || '',
      forceMode: options.forceMode || '',
      sourceMeta,
    },
  };
}

async function inspectPaths(sourcePaths, config, options = {}) {
  const cfg = config || S.getConfig();
  if (!Array.isArray(sourcePaths) || !sourcePaths.length) throw new Error('没有收到要识别的文件');
  const id = options.id || U.uid('ins');
  const stagingRoot = path.join(S.dirs.staging, id);
  const contentDir = path.join(stagingRoot, 'content');
  U.rmrf(stagingRoot);
  U.ensureDir(contentDir);
  try {
    let sourceKind = 'file', sourceName = '';
    if (sourcePaths.length === 1) {
      if (!U.exists(sourcePaths[0])) {
        throw new Error('找不到文件（可能下载未完成、已被移动或改名）：' + sourcePaths[0]);
      }
      const st = fs.statSync(sourcePaths[0]);
      const info = await stageSource(sourcePaths[0], contentDir, { password: options.password || '' });
      sourceKind = info.sourceKind; sourceName = info.sourceName;
    } else {
      for (const p of sourcePaths) {
        const st = fs.statSync(p);
        if (st.isFile()) U.copyFile(p, path.join(contentDir, U.safeName(path.basename(p))));
        else throw new Error('一次只能选择多个文件，或一个文件夹 / 压缩包');
      }
      sourceKind = 'files'; sourceName = path.basename(sourcePaths[0]);
    }
    const entries = U.walkEntries(contentDir);
    const files = entries.filter(e => !e.dir);
    if (!files.length) throw new Error('压缩包 / 文件夹里没有文件');
    if (files.length > 6000) throw new Error('文件数量过多（' + files.length + '），已停止识别');
    const manifestInfo = findManifest(entries);
    const readmes = readReadmes(contentDir, entries);
    const prereqs = await P.checkPrereqs(cfg);
    const optionsWithPath = {
      ...options, id, sourcePaths,
      originalName: options.originalName || (sourceName || path.basename(sourcePaths[0])),
      originalPath: options.originalPath || sourcePaths[0],
      meta: { ...(options.meta || {}) },
    };
    const insp = buildInspection({ contentDir, entries, manifestInfo, readmes, options: optionsWithPath, config: cfg, prereqs, sourceInfo: { sourceKind, sourceName } });
    insp.id = id;
    S.saveInspection(insp);
    S.logLine('operations.log', 'inspect ' + id + ' ' + insp.name + ' type=' + insp.type + ' status=' + insp.status + ' plan=' + insp.plan.length);
    return insp;
  } catch (e) {
    U.rmrf(path.join(stagingRoot, 'content'));
    try { fs.rmdirSync(stagingRoot); } catch {}
    throw e;
  }
}

function stripInternal(insp) {
  if (!insp) return insp;
  const { _internal, ...rest } = insp;
  return rest;
}

async function getInspection(id) {
  const insp = S.getInspection(id);
  if (!insp) return null;
  // Refresh read-only runtime/prereq state and overwrite flags in case environment changed.
  const cfg = S.getConfig();
  const pre = await P.checkPrereqs(cfg);
  const byId = new Map(pre.items.map(i => [i.id, i]));
  if (Array.isArray(insp.requirements)) {
    insp.requirements = insp.requirements.map(r => {
      const now = byId.get(r.id);
      return now ? { ...r, ok: now.ok, detail: now.detail, path: now.path, version: now.version || r.version } : r;
    });
    insp.missing = insp.requirements.filter(r => !r.ok);
  }
  if (Array.isArray(insp.plan)) {
    for (const p of insp.plan) {
      p.destAbs = cfg.loaderDir ? path.join(cfg.loaderDir, ...p.destRel.split('/')) : '';
      p.exists = !!(p.destAbs && U.exists(p.destAbs));
    }
    insp.overwriteCount = insp.plan.filter(p => p.exists).length;
    insp.planPaths = insp.plan.map(p => p.destAbs || p.destRel);
  }
  if (insp.plan && insp.plan.length) {
    if (insp.missing.length) { insp.status = 'blocked'; insp.blockReason = '缺少前置插件：' + insp.missing.map(x => x.short || x.name).join('、'); }
    else { insp.status = 'ready'; insp.blockReason = ''; }
    insp.canInstall = insp.status === 'ready';
  }
  S.saveInspection(insp);
  return insp;
}

async function replanInspection(id, mode) {
  const insp = S.getInspection(id);
  if (!insp || !insp._internal) throw new Error('找不到这次识别记录');
  const cfg = S.getConfig();
  const contentDir = insp._internal.stagingContent;
  if (!U.isDir(contentDir)) throw new Error('暂存文件已清理，请重新拖入 Mod');
  const entries = U.walkEntries(contentDir);
  const readmes = readReadmes(contentDir, entries);
  const manifestInfo = findManifest(entries);
  const prereqs = await P.checkPrereqs(cfg);
  const options = {
    id: insp.id,
    sourcePaths: insp._internal.sourcePaths || [],
    originalName: insp._internal.originalName || '',
    originalPath: insp._internal.originalPath || '',
    sourceUrl: insp.sourceUrl || '',
    sourceName: insp.sourceName || '',
    meta: insp._internal.sourceMeta || {},
    forceMode: mode === 'auto' ? '' : mode,
  };
  const next = buildInspection({ contentDir, entries, manifestInfo, readmes, options, config: cfg, prereqs, sourceInfo: { sourceKind: insp.info.sourceKind, sourceName: insp.info.sourceName } });
  next.id = id;
  next.createdAt = insp.createdAt;
  // preserve manual title/version? keep computed
  S.saveInspection(next);
  return stripInternal(next);
}

function discardInspection(id) {
  const insp = S.getInspection(id);
  if (insp && insp._internal && insp._internal.stagingContent) {
    const stRoot = path.dirname(insp._internal.stagingContent);
    if (U.isSubPath(S.dirs.staging, stRoot)) U.rmrf(stRoot);
  }
  S.deleteInspection(id);
  return true;
}

module.exports = { inspectPaths, getInspection, replanInspection, discardInspection, stripInternal, isProtectedRel, baseTitle, extractArchive };