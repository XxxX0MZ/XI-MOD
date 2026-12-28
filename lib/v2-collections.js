'use strict';
/* XI MOD 2.3 · Mod 集合与加载顺序分享码 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const S = require('./store');
const LCAT = require('./v2-library-catalog');
const DIR = path.join(S.dirs.data, 'v2', 'collections');
const FILE = path.join(DIR, 'collections.json');
let CTX = { getModDirForGame: () => '', getInstalled: () => [] };
function configure(ctx) { CTX = Object.assign(CTX, ctx || {}); }
function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, ''); }
function readJson(f, fb) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fb; } }
function load() { try { const j = JSON.parse(fs.readFileSync(FILE, 'utf8')); return Array.isArray(j.collections) ? j.collections : []; } catch { return []; } }
function save(cols) { try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(FILE, JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), collections: cols }, null, 2), 'utf8'); } catch {} }
function uid() { return 'col_' + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex'); }
function now() { return new Date().toISOString(); }
function cleanItem(it, idx) {
  return { id: String(it.id || ''), title: String(it.title || it.name || '未命名').slice(0, 180), gameId: String(it.gameId || ''), source: String(it.source || ''), cover: String(it.cover || '').slice(0, 500), enabled: it.enabled !== false, note: String(it.note || '').slice(0, 200), order: Number.isFinite(Number(it.order)) ? Number(it.order) : (idx || 0) };
}
function normalizeOrder(c) { c.items = (c.items || []).slice().sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0)); c.items.forEach((it, i) => { it.order = i; }); c.updatedAt = now(); return c; }
function list() { return load().map(c => Object.assign({}, c, { count: (c.items || []).length })); }
function create(body) {
  const cols = load(); const c = { id: uid(), name: String(body.name || '我的 Mod 集合').slice(0, 80), gameId: String(body.gameId || ''), description: String(body.description || '').slice(0, 300), items: [], createdAt: now(), updatedAt: now() };
  if (Array.isArray(body.items)) c.items = body.items.map(cleanItem);
  normalizeOrder(c); cols.unshift(c); save(cols); return { ok: true, collection: c };
}
function get(id) { return load().find(c => c.id === id) || null; }
function saveCollection(body) {
  const cols = load(); const c = cols.find(x => x.id === body.id); if (!c) throw new Error('集合不存在');
  if (typeof body.name === 'string') c.name = body.name.slice(0, 80);
  if (typeof body.description === 'string') c.description = body.description.slice(0, 300);
  if (typeof body.gameId === 'string') c.gameId = body.gameId;
  if (Array.isArray(body.items)) c.items = body.items.map(cleanItem);
  normalizeOrder(c); save(cols); return { ok: true, collection: c };
}
function del(id) { const cols = load(); const n = cols.length; const next = cols.filter(c => c.id !== id); save(next); return { ok: next.length !== n }; }
function addItem(body) {
  const cols = load(); const c = cols.find(x => x.id === body.collectionId) || cols[0]; if (!c) throw new Error('请先创建一个集合');
  const it = cleanItem(body.item || body); if (!it.id) throw new Error('缺少 Mod ID');
  if (c.items.some(x => x.id === it.id)) return { ok: true, collection: c, existed: true };
  it.order = c.items.length; c.items.push(it); normalizeOrder(c); save(cols); return { ok: true, collection: c };
}
function removeItem(body) {
  const cols = load(); const c = cols.find(x => x.id === body.collectionId); if (!c) throw new Error('集合不存在');
  c.items = (c.items || []).filter(x => x.id !== body.itemId); normalizeOrder(c); save(cols); return { ok: true, collection: c };
}
function reorder(body) {
  const cols = load(); const c = cols.find(x => x.id === body.collectionId); if (!c) throw new Error('集合不存在');
  const ids = Array.isArray(body.ids) ? body.ids : [];
  if (ids.length) {
    const map = new Map((c.items || []).map(x => [x.id, x]));
    const ordered = ids.map((id, i) => { const it = map.get(id); if (it) { it.order = i; map.delete(id); } return it; }).filter(Boolean);
    let n = ordered.length; for (const it of map.values()) { it.order = n++; ordered.push(it); }
    c.items = ordered;
  }
  normalizeOrder(c); save(cols); return { ok: true, collection: c };
}
function exportCode(body) {
  const c = get(body.collectionId || body.id); if (!c) throw new Error('集合不存在');
  const payload = { v: 1, n: c.name, g: c.gameId || '', items: (c.items || []).map(it => ({ i: it.id, t: it.title, g: it.gameId, s: it.source, c: it.cover || '', e: it.enabled !== false, o: it.order || 0, x: it.note || '' })) };
  const raw = Buffer.from(JSON.stringify(payload), 'utf8'); const packed = zlib.deflateRawSync(raw, { level: 9 }).toString('base64url');
  return { ok: true, code: 'XIMOD1:' + packed, count: payload.items.length, bytes: packed.length, name: c.name };
}
function importCode(body) {
  let code = String(body.code || '').trim(); if (!code) throw new Error('粘贴集合分享码');
  if (!code.startsWith('XIMOD1:')) throw new Error('不是 XI MOD 集合分享码（应以 XIMOD1: 开头）');
  let payload; try { payload = JSON.parse(zlib.inflateRawSync(Buffer.from(code.slice(7), 'base64url'), { maxOutputLength: 2 * 1024 * 1024 }).toString('utf8')); } catch { throw new Error('分享码损坏或不完整'); }
  if (!payload || !Array.isArray(payload.items)) throw new Error('分享码内容格式不正确');
  const cols = load();
  const c = { id: uid(), name: String(body.name || payload.n || '导入的集合').slice(0, 80), gameId: String(payload.g || ''), description: '从分享码导入 · ' + new Date().toLocaleString('zh-CN'), items: payload.items.map((x, i) => cleanItem({ id: x.i, title: x.t, gameId: x.g, source: x.s, cover: x.c, enabled: x.e !== false, note: x.x, order: x.o != null ? x.o : i }, i)), createdAt: now(), updatedAt: now() };
  normalizeOrder(c); cols.unshift(c); save(cols);
  return { ok: true, collection: c, count: c.items.length };
}
/* ------------------------------------------------------------------ */
/* 2.3.1 集合增强：依赖/安装计划、真实加载顺序改写                         */
/* ------------------------------------------------------------------ */
const DEP_RULES = {
  minecraft: [
    { name: 'Fabric API', trigger: /fabric api/i, match: /^fabric api$/i },
    { name: 'Architectury API', trigger: /architectury/i, match: /architectury/i },
    { name: 'Cloth Config API', trigger: /cloth config|cloth-config/i, match: /cloth config/i },
    { name: 'GeckoLib', trigger: /geckolib/i, match: /geckolib/i },
  ],
};
function findCatalogItem(gameId, id) {
  try { const hot = LCAT.findItem(id); if (hot) return hot; } catch {}
  if (!gameId) return null;
  try { const pool = LCAT.gameItems(gameId); return pool.find(x => x.id === id) || null; } catch { return null; }
}
function isDirect(it) { return !!(it && it.directDownload && String(it.directDownload) !== 'True' && /^https?:\/\//i.test(String(it.directDownload))); }
function planInstall(body) {
  const c = get(body.collectionId || body.id); if (!c) throw new Error('集合不存在');
  const gameId = String(body.gameId || c.gameId || (c.items || []).find(x => x.gameId)?.gameId || '');
  let installed = []; try { installed = CTX.getInstalled(gameId) || []; } catch {}
  const installedTitles = installed.map(x => norm(x.title));
  const ordered = (c.items || []).filter(x => x.enabled !== false).slice().sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  const steps = []; const missing = []; let autoDeps = 0, ready = 0, manual = 0, absent = 0;
  const rules = DEP_RULES[gameId] || [];
  const hasTitle = (pool, re) => pool.some(x => re.test(String(x.title || ''))) || installedTitles.some(t => re.test(t));
  const addStep = (it, cat, auto) => {
    const direct = isDirect(cat); const status = direct ? 'ready-download' : ((cat && cat.url) ? 'manual-page' : 'missing');
    const step = { order: steps.length + 1, title: it.title || (cat && cat.title) || '未命名', catalogId: (cat && cat.id) || it.id, source: (cat && cat.source) || it.source || '', gameId: gameId || it.gameId || '', directDownload: direct ? String(cat.directDownload) : '', url: (cat && cat.url) || '', cover: (cat && cat.cover) || it.cover || '', version: (cat && cat.version) || '', status, autoAdded: !!auto, dependencies: [], missingDeps: [], note: '' };
    if (status === 'ready-download') ready++; else if (status === 'manual-page') manual++; else { absent++; missing.push(step.title); }
    steps.push(step); return step;
  };
  for (const it of ordered) {
    const cat = findCatalogItem(gameId || it.gameId, it.id);
    const hay = `${it.title || ''} ${cat ? cat.title || '' : ''} ${cat ? (cat.summary || '') : ''}`;
    for (const rule of rules) {
      if (rule.match.test(String(it.title || '')) || (cat && rule.match.test(String(cat.title || '')))) continue;
      if (!rule.trigger.test(hay)) continue;
      if (hasTitle(ordered, rule.match) || installedTitles.some(t => rule.match.test(t))) continue;
      // 自动在当前游戏目录中查找前置依赖，找到就按顺序排到本 Mod 之前
      let depCat = null; try { depCat = LCAT.gameItems(gameId || it.gameId).find(x => rule.match.test(String(x.title || ''))) || null; } catch {}
      if (depCat) {
        const prev = steps.find(s => s.title === depCat.title);
        if (!prev) { addStep({ title: depCat.title, id: depCat.id, gameId: depCat.gameId, source: depCat.source, cover: depCat.cover }, depCat, true); autoDeps++; }
      } else missing.push('缺少前置：' + rule.name);
      if (steps.length) steps[steps.length - 1].dependencies.push(rule.name);
    }
    addStep(it, cat, false);
  }
  // 常见加载器前置提醒（仅提示，不伪造可下载条目）
  const loaderHints = [];
  if (gameId === 'balatro') loaderHints.push('Balatro Mod 需要先安装 Lovely Mod Loader，否则不会加载');
  if ((gameId === 'skyrim' || gameId === 'skyrimse') && steps.length) loaderHints.push('ESP/ESM/ESL 插件顺序会在「应用加载顺序」时写入 plugins.txt（自动备份原文件）');
  if (steps.some(s => s.source === 'thunderstore')) loaderHints.push('Thunderstore Mod 通常需要 BepInEx / r2modman 前置');
  if (gameId === 'minecraft') loaderHints.push('Minecraft 需安装对应 Fabric / Forge / NeoForge 加载器及前置 API');
  return { ok: true, collectionId: c.id, name: c.name, gameId, items: steps, summary: { total: steps.length, ready, manual, absent, autoDeps, satisfied: ready + manual }, missing, loaderHints };
}
function findBethesdaPluginsDir(gameId) {
  if (!/skyrim|fallout4|fallout3|newvegas|starfield/i.test(String(gameId))) return '';
  const map = [
    [/skyrim.*(se|special)|skyrimse|skyrimspecialedition/i, 'Skyrim Special Edition'],
    [/skyrim/i, 'Skyrim'],
    [/fallout4/i, 'Fallout4'],
    [/fallout3/i, 'Fallout3'],
    [/newvegas|falloutnv/i, 'FalloutNV'],
    [/starfield/i, 'Starfield'],
  ];
  const local = process.env.LOCALAPPDATA || path.join(require('os').homedir(), 'AppData', 'Local');
  for (const [re, folder] of map) { if (re.test(gameId)) { const dir = path.join(local, folder); if (fs.existsSync(dir)) return dir; } }
  return '';
}
function collectPluginNames(entryPath, depth) {
  const out = []; if ((depth || 0) > 2) return out;
  try {
    const st = fs.statSync(entryPath);
    if (st.isFile()) { if (/\.(esp|esm|esl)$/i.test(entryPath)) out.push(path.basename(entryPath)); return out; }
    if (st.isDirectory()) { for (const f of fs.readdirSync(entryPath)) out.push(...collectPluginNames(path.join(entryPath, f), (depth || 0) + 1)); }
  } catch {}
  return out;
}
function applyOrder(body) {
  const c = get(body.collectionId || body.id); if (!c) throw new Error('集合不存在');
  const gameId = String(body.gameId || c.gameId || (c.items || []).find(x => x.gameId)?.gameId || '');
  if (!gameId) throw new Error('集合没有指定游戏，无法应用加载顺序');
  const modDir = String(CTX.getModDirForGame(gameId) || '').trim();
  if (!modDir || !fs.existsSync(modDir)) return { ok: false, error: '未找到「' + gameId + '」的有效 Mod 目录，请先在游戏专题页完成精校/设置 Mod 目录', gameId, modDir, applied: 0 };
  const ordered = (c.items || []).filter(x => x.enabled !== false).slice().sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  let entries = []; try { entries = fs.readdirSync(modDir).map(n => ({ name: n, norm: norm(n.replace(/\.[a-z0-9]+$/i, '')) })); } catch {}
  const matched = []; const unmatched = [];
  for (const it of ordered) {
    const tn = norm(it.title || ''); const hit = tn.length >= 3 ? entries.find(e => e.norm && (e.norm === tn || e.norm.includes(tn) || tn.includes(e.norm))) : null;
    if (hit) matched.push({ title: it.title, entry: hit.name, enabled: it.enabled !== false, path: path.join(modDir, hit.name) }); else unmatched.push(it.title || '未命名');
  }
  const stamp = new Date().toISOString(); const backups = [];
  const orderFile = path.join(modDir, 'xi-load-order.txt');
  if (fs.existsSync(orderFile)) { try { const b = orderFile + '.bak-' + Date.now(); fs.copyFileSync(orderFile, b); backups.push(b); } catch {} }
  const manifest = { version: 1, app: 'XI MOD 2.3.4', collectionId: c.id, collectionName: c.name, gameId, appliedAt: stamp, modDir, order: ordered.map((it, i) => ({ order: i, title: it.title, enabled: it.enabled !== false })), matched: matched.map(m => ({ order: ordered.findIndex(x => x.title === m.title), title: m.title, entry: m.entry, enabled: m.enabled })), unmatched };
  try { fs.writeFileSync(path.join(modDir, 'xi-load-order.json'), JSON.stringify(manifest, null, 2), 'utf8'); } catch {}
  try { fs.writeFileSync(orderFile, ['# XI MOD 加载顺序清单（由集合「' + c.name + '」生成 · ' + stamp + '）', '# 越靠前优先级越高；+ 启用 / - 禁用', ...ordered.map((it, i) => `${it.enabled !== false ? '+' : '-'}[${String(i).padStart(2, '0')}] ${it.title}`), '', '# 本机 Mod 目录中匹配到的条目：', ...matched.map(m => `  ${ordered.findIndex(x => x.title === m.title)} -> ${m.entry}`)].join('\r\n') + '\r\n', 'utf8'); } catch (e) { return { ok: false, error: '写入加载顺序清单失败：' + (e.message || e) }; }
  // Bethesda 游戏：真实改写 plugins.txt 中的插件加载顺序（自动备份原文件）
  let pluginsFile = '', pluginsWritten = 0, loaderApplied = false, note = '';
  const bethesdaDir = findBethesdaPluginsDir(gameId);
  if (bethesdaDir) {
    const pfile = path.join(bethesdaDir, 'plugins.txt');
    const pluginNames = [];
    for (const m of matched) for (const pn of collectPluginNames(m.path, 0)) if (!pluginNames.includes(pn)) pluginNames.push(pn);
    if (pluginNames.length) {
      let existing = ''; try { if (fs.existsSync(pfile)) existing = fs.readFileSync(pfile, 'utf8'); } catch {}
      if (existing) { const b = pfile + '.ximod-backup-' + Date.now(); try { fs.copyFileSync(pfile, b); backups.push(b); } catch {} }
      const existingLines = existing.split(/\r?\n/); const header = existingLines[0] && existingLines[0].startsWith('#') ? existingLines[0] : '';
      const listed = new Set(pluginNames.map(n => n.toLowerCase())); const rest = existingLines.slice(header ? 1 : 0).filter(l => l.trim() && !listed.has(l.replace(/^\*/, '').trim().toLowerCase()));
      const lines = pluginNames.map(n => '*' + n);
      const content = (header ? header + '\r\n' : '') + lines.join('\r\n') + (rest.length ? '\r\n' + rest.join('\r\n') : '') + '\r\n';
      try { fs.mkdirSync(path.dirname(pfile), { recursive: true }); fs.writeFileSync(pfile, content, 'utf8'); pluginsFile = pfile; pluginsWritten = pluginNames.length; loaderApplied = true; } catch (e) { note = 'plugins.txt 写入失败：' + (e.message || e); }
    } else note = '未在匹配到的 Mod 条目中找到 .esp/.esm/.esl 插件文件，plugins.txt 未改动；已写入 XI MOD 加载顺序清单';
  } else if (gameId === 'cyberpunk') {
    note = 'Cyberpunk 2077 按 archive 文件名排序加载，为避免破坏 Mod 引用未擅自重命名文件；已写入 XI MOD 加载顺序清单与匹配映射';
  } else if (gameId === 'minecraft') {
    note = 'Minecraft 由 Fabric/Forge 按依赖自动排序，无通用用户顺序文件；已写入 XI MOD 加载顺序清单供核对，未改动 mods 文件名';
  } else {
    note = '已写入 XI MOD 加载顺序清单（xi-load-order.txt / .json）；该游戏未检测到可安全改写的加载器顺序文件，未擅自修改游戏文件';
  }
  c.lastAppliedAt = stamp; c.lastAppliedOrder = ordered.map(x => x.id); save(load().map(x => x.id === c.id ? c : x));
  return { ok: true, gameId, modDir, collectionId: c.id, collectionName: c.name, applied: ordered.length, matchedCount: matched.length, matched, unmatched, orderFile, manifestFile: path.join(modDir, 'xi-load-order.json'), pluginsFile, pluginsWritten, loaderApplied, backups, note, appliedAt: stamp };
}
module.exports = { list, get, create, save: saveCollection, delete: del, addItem, removeItem, reorder, exportCode, importCode, planInstall, applyOrder, configure, _file: FILE };