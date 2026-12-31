'use strict';
const fs = require('fs');
const path = require('path');
const U = require('./util');
const S = require('./store');
const AI = require('./ai');
const P = require('./prereqs');

const MOD_PRIORITY = ['phoneunlock', 'stashbag', 'x3gps', 'bettermoneytransfer', 'native_input', 'cars', 'fight'];
const APP_ORDER = ['guide', 'arcade', 'douyin', 'bili', 'youtube', 'x'];
const PLUGIN_PRIORITY = ['fullreflections', 'brutalfistfightsvi', 'gorevi', 'leonidaaudiobridge', 'menupadguard', 'nativequit', 'vodkatune'];
const SKIP_MODS = /^(viseloader|vicerpf_mods|phone-kit|vise_core|vicehook)$/i;
const SKIP_PLUGINS = /^(vise-|phone-kit)/i;

function normNameKey(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/g, ''); }

const NAME_ACRONYMS = {
  api: 'API', ui: 'UI', ux: 'UX', os: 'OS', gps: 'GPS', hud: 'HUD', mod: 'Mod', mods: 'Mods',
  lmb: 'LMB', vise: 'VISE', gta: 'GTA', vi: 'VI', pc: 'PC', ai: 'AI', vr: 'VR', dll: 'DLL',
  asi: 'ASI', rpf: 'RPF', fx: 'FX', hd: 'HD', '4k': '4K', '2k': '2K', id: 'ID', usb: 'USB',
  http: 'HTTP', https: 'HTTPS', json: 'JSON', ini: 'INI', toml: 'TOML', kziox: 'KZIOX', kz: 'KZ',
  dx: 'DX', dlss: 'DLSS', xess: 'XeSS', fsr: 'FSR', fps: 'FPS', hdr: 'HDR', rtx: 'RTX', gpu: 'GPU',
};
// 把下载站保存下来的 slug / 文件名还原成人类可读名称：kziox-os-new-phone 1798620986 694180 → KZIOX OS New Phone
function prettyModName(raw) {
  const original = String(raw == null ? '' : raw).trim();
  if (!original) return '';
  let s = original;
  const hadCjk = /[\u3400-\u9fff]/.test(s);
  if (!hadCjk && !/\s/.test(s)) s = s.replace(/\.(dll|asi|zip|7z|rar|pak|rpf|exe|luau|json|txt)$/i, '').trim();
  const stripped = s.replace(/(?:[\s_-]+(?:\d{5,}|[a-f0-9]{8,}))+$/i, '').trim();
  if (!stripped) return original;
  s = stripped;
  if (/[\u3400-\u9fff]/.test(s)) return s;
  if (/\s/.test(s)) return s; // 已经是带空格的正常名称（仅去掉尾部下载站数字 ID）
  if (!/[-_]/.test(s)) return /^[a-z][a-z0-9]*$/.test(s) ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  return s.replace(/[-_]+/g, ' ').split(/\s+/).filter(Boolean).map(w => {
    const low = w.toLowerCase();
    if (NAME_ACRONYMS[low]) return NAME_ACRONYMS[low];
    if (/^[A-Z0-9]{2,}$/.test(w)) return w;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ');
}

function genericInfo(type, name) {
  const key = normNameKey(name);
  const known = AI.knownForName(name);
  if (known) {
    const req = P.requiredForType(type);
    return {
      name: known.name || name, version: known.version || '', category: known.category || 'Mod',
      summary: known.summary, features: known.features || [], usage: known.usage || [], requirements: req,
    };
  }
  if (type === 'vise_plugin') return {
    name, version: '', category: 'VISE 插件',
    summary: 'VISE 插件：由 VISE 在启动时加载。未找到可读的说明文档，AI 只按文件类型识别，具体功能以原帖为准。',
    features: ['VISE 插件，随游戏启动加载'],
    usage: ['确认文件位于 VODKA 的 plugins\\ 目录', '启动游戏，由 VISE 自动加载', '具体按键与菜单请查看原帖或随附 README'],
    requirements: ['vise', 'vicehook'],
  };
  if (type === 'asi_dll') return {
    name, version: '', category: 'ASI / DLL Mod',
    summary: 'ASI / DLL 类型 Mod：放入 mods 目录，由 ViceHook / ASI 加载器在启动时加载；未找到可读说明。',
    features: ['随游戏启动由 ASI 加载器加载'],
    usage: ['确认文件位于 VODKA 的 mods\\ 目录', '启动游戏，由 ViceHook / ASI 加载器自动加载', '功能与按键以原帖为准'],
    requirements: ['vodka', 'vicehook'],
  };
  if (type === 'rpf_override') return {
    name, version: '', category: 'RPF 覆写',
    summary: '挂载在 mods\\rpf 下的 RPF 容器文件；可能同时包含多个 Mod 的合并改动，不能简单当成单个独立 Mod。',
    features: ['由 vicerpf_mods.dll 在启动时挂载到游戏'],
    usage: ['确认 mods\\rpf 下文件完好', '启动游戏，由 vicerpf_mods.dll 自动挂载', '如需修改 RPF，请先完整备份并在关闭游戏后进行'],
    requirements: ['vodka', 'vicerpf_mods'],
  };
  return { name, version: '', category: 'Mod', summary: '未找到说明文档；AI 仅按文件类型识别。', features: [], usage: [], requirements: P.requiredForType(type) };
}

function collectCompanions(dirAbs, dirRel, stem, entries) {
  const stemL = stem.toLowerCase();
  const out = [];
  const stack = [];
  for (const e of entries) {
    const rel = e.rel;
    if (rel.includes('/')) continue; // only top-level siblings
    const low = e.rel.toLowerCase();
    const base = e.rel.replace(/\.[^.]+$/, '');
    if (base.toLowerCase() === stemL && e.rel !== stem + path.extname(e.rel)) continue;
    if (e.dir) {
      if (low === stemL) stack.push(e);
    } else {
      if (base.toLowerCase() === stemL && /\.(ini|cfg|conf|json|toml|txt)$/i.test(e.rel) && !/readme|license|log/i.test(e.rel)) out.push(e);
    }
  }
  for (const d of stack) {
    for (const f of U.walkEntries(d.abs)) if (!f.dir) out.push({ rel: relJoin(dirRel, f.rel), abs: f.abs, dir: false });
  }
  return out;
}
function relJoin(a, b) { return (a ? a.replace(/\/$/, '') + '/' : '') + String(b).replace(/\\/g, '/').replace(/^\//, ''); }

async function getLibrary(config) {
  const cfg = config || S.getConfig();
  const pre = await P.checkPrereqs(cfg);
  const state = S.getState();
  const loaderDir = cfg.loaderDir || '';
  const items = [];
  const managedPaths = new Set();
  const managedNames = new Set();

  for (const rec of state.installed) {
    const reqIds = (rec.prereqIds && rec.prereqIds.length) ? rec.prereqIds : P.requiredForType(rec.type);
    const reqs = P.evaluateRequirements(reqIds, pre);
    const paths = (rec.files || []).map(f => f.destAbs || path.join(loaderDir, ...String(f.destRel).split('/')));
    for (const p of paths) managedPaths.add(path.resolve(p).toLowerCase());
    managedNames.add(String(rec.name).toLowerCase());
    const targetRoots = rec.targetRoots && rec.targetRoots.length ? rec.targetRoots : [...new Set((rec.files || []).map(f => f.destRel.split('/')[0]))];
    items.push({
      id: rec.id, name: prettyModName(rec.name), originalName: rec.name, version: rec.version || '', author: rec.author || '',
      type: rec.type, typeLabel: AI.TYPE_LABELS[rec.type] || rec.typeLabel || 'Mod', category: rec.category || 'Mod',
      summary: rec.summary || '', features: rec.features || [], usage: rec.usage || [],
      sourceUrl: rec.sourceUrl || '', sourceName: rec.sourceName || '',
      enabled: rec.enabled !== false, managed: true, origin: rec.origin || 'local',
      installedAt: rec.installedAt, updatedAt: rec.updatedAt,
      paths, destRels: paths.map(p => path.relative(loaderDir, p).replace(/\\/g, '/')),
      files: (rec.files || []).map(f => ({ destRel: f.destRel, destAbs: f.destAbs || path.join(loaderDir, ...f.destRel.split('/')) })),
      targetRoots, prereqs: reqs, missing: reqs.filter(r => !r.ok),
      warnings: rec.warnings || [], confidence: rec.confidence || 85,
    });
  }

  if (loaderDir && U.isDir(loaderDir)) {
    // ---- mods directory ----
    const modsEntries = U.walkEntries(path.join(loaderDir, 'mods'), path.join(loaderDir, 'mods'));
    // Only top-level entries for main files, but companions can be dirs
    const topMods = [];
    try {
      for (const e of fs.readdirSync(path.join(loaderDir, 'mods'), { withFileTypes: true })) {
        if (e.name.startsWith('.')) continue;
        topMods.push({ name: e.name, dir: e.isDirectory(), abs: path.join(loaderDir, 'mods', e.name) });
      }
    } catch {}
    const modsToAdd = [];
    for (const e of topMods) {
      if (e.dir) continue;
      const ext = path.extname(e.name).toLowerCase();
      if (!['.asi', '.dll'].includes(ext)) continue;
      const stem = e.name.replace(/\.[^.]+$/, '');
      if (SKIP_MODS.test(stem)) continue;
      const destAbs = e.abs;
      if (managedPaths.has(path.resolve(destAbs).toLowerCase())) continue;
      const known = AI.knownForName(stem);
      if (managedNames.has(String((known && known.name) || stem).toLowerCase()) && !known) continue;
      const info = genericInfo('asi_dll', stem);
      if (known && managedNames.has(String(info.name).toLowerCase())) continue;
      const files = [{ destRel: 'mods/' + e.name, destAbs }];
      for (const c of collectCompanions(path.join(loaderDir, 'mods'), 'mods', stem, modsEntries)) {
        const rel = c.rel.replace(/^mods\//, '');
        if (rel === e.name) continue;
        if (managedPaths.has(path.resolve(c.abs).toLowerCase())) continue;
        files.push({ destRel: 'mods/' + rel, destAbs: c.abs });
      }
      const reqs = P.evaluateRequirements(info.requirements, pre);
      const key = stem.toLowerCase();
      const pr = MOD_PRIORITY.indexOf(key);
      modsToAdd.push({
        __order: pr < 0 ? 50 : pr,
        id: 'scan_mod_' + U.safeId(stem), name: info.name, version: info.version, author: '',
        type: 'asi_dll', typeLabel: AI.TYPE_LABELS.asi_dll, category: known ? known.category : 'ASI / DLL Mod',
        summary: info.summary, features: info.features, usage: info.usage,
        sourceUrl: '', sourceName: '', enabled: true, managed: false, origin: 'scan',
        installedAt: (() => { try { return fs.statSync(destAbs).mtime.toISOString(); } catch { return U.nowIso(); } })(),
        paths: [path.join(loaderDir, ...files[0].destRel.split('/'))], displayPaths: [destAbs],
        destRels: files.map(f => f.destRel), files, targetRoots: ['mods'],
        prereqs: reqs, missing: reqs.filter(r => !r.ok), warnings: [], confidence: known ? 90 : 65,
      });
    }
    modsToAdd.sort((a, b) => a.__order - b.__order || a.name.localeCompare(b.name));
    modsToAdd.forEach(m => { delete m.__order; items.push(m); });

    // ---- phone-kit apps ----
    const appsRoot = path.join(loaderDir, 'scripts', 'phone_kit', 'apps');
    if (U.isDir(appsRoot)) {
      const appItems = [];
      for (const d of fs.readdirSync(appsRoot, { withFileTypes: true })) {
        if (!d.isDirectory() || d.name.startsWith('.')) continue;
        const appDir = path.join(appsRoot, d.name);
        const manifest = U.readJson(path.join(appDir, 'app.json'), null);
        if (!manifest && !U.isFile(path.join(appDir, 'index.html'))) continue;
        const known = AI.knownForName(d.name) || AI.knownForName(manifest && manifest.label);
        const label = (manifest && manifest.label) || (known && known.name) || d.name;
        const appFiles = [];
        for (const e of U.walkEntries(appDir)) {
          if (e.dir) continue;
          if (/^\.|thumbs\.db|desktop\.ini/i.test(e.rel)) continue;
          const destRel = `scripts/phone_kit/apps/${d.name}/${e.rel.replace(/\\/g, '/')}`;
          if (managedPaths.has(path.resolve(e.abs).toLowerCase()) || managedPaths.has(path.resolve(appDir).toLowerCase())) continue;
          if (managedNames.has(String(label).toLowerCase())) continue;
          appFiles.push({ destRel, destAbs: e.abs });
        }
        if (!appFiles.length) continue;
        // if any managed record already owns files in this app folder, skip
        if (appFiles.every(f => managedPaths.has(path.resolve(f.destAbs).toLowerCase()))) continue;
        const info = (() => {
          if (known) return { name: label, version: (manifest && manifest.version) || known.version || '', author: (manifest && manifest.author) || '', category: known.category, summary: known.summary, features: known.features, usage: known.usage, requirements: P.requiredForType('phone_kit_app') };
          const g = genericInfo('asi_dll', label);
          return { name: label, version: (manifest && manifest.version) || '', author: (manifest && manifest.author) || '', category: '手机 App', summary: 'phone-kit 游戏内 App：安装到 scripts\\phone_kit\\apps\\' + d.name + '，打开手机后点击图标使用。', features: ['游戏内手机 App'], usage: ['打开游戏内手机', '点击「' + label + '」图标进入', '按 App 内提示操作，ESC / ○ 返回'], requirements: P.requiredForType('phone_kit_app') };
        })();
        const reqs = P.evaluateRequirements(info.requirements, pre);
        const orderIdx = APP_ORDER.indexOf(d.name.toLowerCase());
        appItems.push({
          __order: orderIdx < 0 ? 50 : orderIdx,
          id: 'scan_app_' + U.safeId(d.name), name: info.name, version: info.version || '', author: info.author || '',
          type: 'phone_kit_app', typeLabel: AI.TYPE_LABELS.phone_kit_app, category: info.category,
          summary: info.summary, features: info.features, usage: info.usage,
          sourceUrl: '', sourceName: '', enabled: true, managed: false, origin: 'scan',
          installedAt: (() => { try { return fs.statSync(appDir).mtime.toISOString(); } catch { return U.nowIso(); } })(),
          paths: [appDir], destRels: appFiles.map(f => f.destRel), files: appFiles, targetRoots: ['scripts\\phone_kit\\apps\\' + d.name],
          prereqs: reqs, missing: reqs.filter(r => !r.ok), warnings: [], confidence: known ? 90 : 72,
        });
      }
      appItems.sort((a, b) => a.__order - b.__order || a.name.localeCompare(b.name));
      appItems.forEach(m => { delete m.__order; items.push(m); });
    }

    // ---- plugins ----
    const pluginsDir = path.join(loaderDir, 'plugins');
    if (U.isDir(pluginsDir)) {
      const pluginEntries = U.walkEntries(pluginsDir, pluginsDir);
      const pluginItems = [];
      let top = [];
      try { top = fs.readdirSync(pluginsDir, { withFileTypes: true }); } catch {}
      for (const e of top) {
        if (!e.isFile()) continue;
        if (!/\.asi$/i.test(e.name)) continue;
        const stem = e.name.replace(/\.asi$/i, '');
        if (SKIP_PLUGINS.test(e.name)) continue;
        const abs = path.join(pluginsDir, e.name);
        if (managedPaths.has(path.resolve(abs).toLowerCase())) continue;
        const known = AI.knownForName(stem);
        const info = genericInfo('vise_plugin', stem);
        if (managedNames.has(String(info.name).toLowerCase()) && known) continue;
        const files = [{ destRel: 'plugins/' + e.name, destAbs: abs }];
        for (const c of collectCompanions(pluginsDir, 'plugins', stem, pluginEntries)) {
          const rel = c.rel.replace(/^plugins\//, '');
          if (rel === e.name) continue;
          if (managedPaths.has(path.resolve(c.abs).toLowerCase())) continue;
          files.push({ destRel: 'plugins/' + rel, destAbs: c.abs });
        }
        const reqs = P.evaluateRequirements(info.requirements, pre);
        const pr = PLUGIN_PRIORITY.indexOf(stem.toLowerCase());
        pluginItems.push({
          __order: pr < 0 ? 50 : pr,
          id: 'scan_plugin_' + U.safeId(stem), name: info.name, version: info.version, author: '',
          type: 'vise_plugin', typeLabel: AI.TYPE_LABELS.vise_plugin, category: info.category,
          summary: info.summary, features: info.features, usage: info.usage,
          sourceUrl: '', sourceName: '', enabled: true, managed: false, origin: 'scan',
          installedAt: (() => { try { return fs.statSync(abs).mtime.toISOString(); } catch { return U.nowIso(); } })(),
          paths: [path.join(loaderDir, ...files[0].destRel.split('/'))], displayPaths: [abs],
          destRels: files.map(f => f.destRel), files, targetRoots: ['plugins'],
          prereqs: reqs, missing: reqs.filter(r => !r.ok), warnings: [], confidence: known ? 90 : 64,
        });
      }
      pluginItems.sort((a, b) => a.__order - b.__order || a.name.localeCompare(b.name));
      pluginItems.forEach(m => { delete m.__order; items.push(m); });
    }

    // ---- RPF containers ----
    const rpfDir = path.join(loaderDir, 'mods', 'rpf');
    if (U.isDir(rpfDir)) {
      let tops = [];
      try { tops = fs.readdirSync(rpfDir, { withFileTypes: true }); } catch {}
      for (const e of tops) {
        if (!e.isFile() || !/\.rpf$/i.test(e.name)) continue;
        const abs = path.join(rpfDir, e.name);
        if (managedPaths.has(path.resolve(abs).toLowerCase())) continue;
        const name = 'RPF 合并包 ' + e.name;
        if (managedNames.has(name.toLowerCase())) continue;
        const reqs = P.evaluateRequirements(P.requiredForType('rpf_override'), pre);
        items.push({
          id: 'scan_rpf_' + U.safeId(e.name), name, version: '', author: '', type: 'rpf_override', typeLabel: AI.TYPE_LABELS.rpf_override, category: 'RPF 覆写',
          summary: '挂载在 mods\\rpf 下的 ' + e.name + '：可能同时包含多个 Mod 的合并改动（如桌面扩展与轮盘），不要把它当成单个独立 Mod 随意删除。',
          features: ['由 vicerpf_mods.dll 在启动时挂载', '可能包含多个 Mod 合并后的改动'],
          usage: ['确认 mods\\rpf\\' + e.name + ' 完好', '启动游戏，由 vicerpf_mods.dll 自动挂载', '修改或停用前先完整备份，并确认没有其他 Mod 共用这个 RPF'],
          sourceUrl: '', sourceName: '', enabled: true, managed: false, origin: 'scan',
          installedAt: (() => { try { return fs.statSync(abs).mtime.toISOString(); } catch { return U.nowIso(); } })(),
          paths: [abs], displayPaths: [abs], destRels: ['mods/rpf/' + e.name], files: [{ destRel: 'mods/rpf/' + e.name, destAbs: abs }],
          targetRoots: ['mods\\rpf'], prereqs: reqs, missing: reqs.filter(r => !r.ok),
          warnings: ['RPF 文件可能被多个 Mod 共用，停用或卸载会导致共用它的改动一起失效。'], confidence: 60,
        });
      }
    }
  }

  // Final normalize for frontend
  for (const it of items) {
    if (!it.originalName) {
      const pretty = prettyModName(it.name);
      if (pretty && pretty !== it.name) it.originalName = it.name;
      it.name = pretty || it.name;
    }
    if (!it.paths) it.paths = [];
    if (it.displayPaths) it.paths = it.displayPaths.length ? it.displayPaths : it.paths;
    it.installed = true;
    it.missing = it.missing || [];
    it.prereqs = it.prereqs || [];
    it.warnings = it.warnings || [];
  }
  // File-level metadata for conflict/diff UI (size + mtime; read-only stat).
  for (const it of items) {
    for (const f of it.files || []) {
      try { const st = fs.statSync(f.destAbs); f.size = st.size; f.mtime = st.mtime.toISOString(); }
      catch { f.size = f.size || 0; f.mtime = ''; }
    }
    if (!Array.isArray(it.files) && Array.isArray(it.paths)) {
      it.files = it.paths.map((p, i) => ({ destRel: (it.destRels || [])[i] || path.basename(p), destAbs: p }));
    }
  }
  items.forEach(it => { delete it.displayPaths; });

  return {
    items,
    counts: {
      total: items.length,
      enabled: items.filter(i => i.enabled).length,
      disabled: items.filter(i => !i.enabled).length,
      attention: items.filter(i => i.enabled && i.missing && i.missing.length).length,
    },
    runtime: pre.runtime, prereqs: pre.items,
  };
}

module.exports = { getLibrary, genericInfo, prettyModName };