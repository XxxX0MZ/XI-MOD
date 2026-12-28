'use strict';
/*
 * XI MOD 2.3.25 extras:
 * - Mod 冲突体检 2.0 / 一键游戏体检
 * - 自然语言找 Mod
 * - 设置内反馈记录 + GitHub Issue 直投（可选 Token）
 * - 局域网文件互传（临时 HTTP 分享）
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const crypto = require('crypto');
const { URL } = require('url');
const S = require('./store');
const PLUS = require('./v2-plus');

let CTX = {};
function configure(ctx) { CTX = Object.assign(CTX, ctx || {}); }
const V2_DIR = () => path.join(S.dirs.data, 'v2');
const FEEDBACK_FILE = () => path.join(V2_DIR(), 'feedback-list.json');
const LAN_DIR = () => path.join(V2_DIR(), 'lan-recv');
function readJson(file, def) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return def; } }
function writeJson(file, obj) { try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(obj, null, 2), 'utf8'); } catch {} }
function cleanText(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max || 3000); }

/* ------------------------------ Mod 冲突体检 ------------------------------ */
function normRel(p) { return String(p || '').replace(/\\/g, '/').replace(/^\.?\//, '').toLowerCase(); }
function baseName(p) { return normRel(p).split('/').pop(); }
function walkFiles(root, maxFiles) {
  const out = [];
  const limit = maxFiles || 600;
  const walk = (dir, rel, depth) => {
    if (out.length >= limit || depth > 4) return;
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (out.length >= limit) return;
      if (e.name.startsWith('.') || e.name === 'desktop.ini') continue;
      const abs = path.join(dir, e.name); const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(abs, r, depth + 1);
      else out.push(r);
    }
  };
  try { if (fs.statSync(root).isDirectory()) walk(root, '', 0); } catch {}
  return out;
}
async function collectGameModFiles(gameId) {
  const out = [];
  if (gameId === 'gta6') {
    let lib = null;
    try { lib = await (CTX.getGtaLibraryCached ? CTX.getGtaLibraryCached() : null); } catch {}
    const items = (lib && lib.items) || [];
    for (const it of items) {
      const rels = [];
      for (const f of (it.files || [])) { const rel = f.destRel || f.rel || ''; if (rel) rels.push(normRel(rel)); }
      for (const r of (it.destRels || [])) if (r) rels.push(normRel(r));
      out.push({ id: String(it.id || it.name), name: it.name || it.id, enabled: it.enabled !== false, managed: !!it.managed, version: it.version || '', files: [...new Set(rels)] });
    }
    return { items: out, calibrated: true, gameId: 'gta6' };
  }
  let gm = null;
  try { gm = await (CTX.getGameMods ? CTX.getGameMods(gameId) : null); } catch {}
  const mods = (gm && gm.mods) || [];
  for (const m of mods) {
    const rels = [];
    if (Array.isArray(m.files)) for (const f of m.files) rels.push(normRel(typeof f === 'string' ? f : (f.destRel || f.rel || f.path || '')));
    if (Array.isArray(m.paths)) {
      for (const p of m.paths) {
        try {
          const st = fs.statSync(p);
          if (st.isDirectory()) { const base = path.basename(p); walkFiles(p, 400).forEach(r => rels.push(normRel(base + '/' + r))); }
          else rels.push(normRel(path.basename(p)));
        } catch {}
      }
    }
    if (!rels.length && m.path) { try { if (fs.statSync(m.path).isFile()) rels.push(normRel(path.basename(m.path))); else walkFiles(m.path, 400).forEach(r => rels.push(normRel(path.basename(m.path) + '/' + r))); } catch {} }
    out.push({ id: String(m.id || m.name), name: m.name || m.id, enabled: m.enabled !== false, managed: !!m.managed, version: m.version || '', files: [...new Set(rels.filter(Boolean))] });
  }
  return { items: out, calibrated: !!(gm && gm.calibrated), gameId };
}
function awaitSafe(v) { return v && typeof v.then === 'function' ? v : v; }
async function conflictReport(gameId) {
  const gid = gameId || 'gta6';
  const col = await collectGameModFiles(gid);
  const items = col.items || [];
  const enabled = items.filter(x => x.enabled);
  const exact = new Map(), names = new Map();
  for (const m of enabled) {
    for (const f of (m.files || [])) {
      const k = normRel(f);
      if (!k) continue;
      if (!exact.has(k)) exact.set(k, []); exact.get(k).push(m);
      const bn = baseName(k);
      if (/\.(dll|asi|pak|lua|esp|esm|json|ini|txt|rpf|ytd|yft|meta)$/i.test(bn)) {
        const nk = bn;
        if (!names.has(nk)) names.set(nk, []); const arr = names.get(nk); if (!arr.some(x => x.id === m.id)) arr.push(m);
      }
    }
  }
  const conflicts = [];
  const seenPair = new Set();
  for (const [k, arr] of exact) {
    if (arr.length < 2) continue;
    const sig = 'exact:' + k + ':' + arr.map(x => x.id).sort().join('|');
    if (seenPair.has(sig)) continue; seenPair.add(sig);
    conflicts.push({ kind: 'exact', key: k, label: '同名同路径文件', mods: arr.map(x => ({ id: x.id, name: x.name, version: x.version })), suggestion: `「${arr[arr.length - 1].name}」会覆盖「${arr[0].name}」的 ${k}；只保留一个启用，或把想生效的放在加载顺序最后。` });
  }
  for (const [bn, arr] of names) {
    if (arr.length < 2) continue;
    if (exact.has(bn) && exact.get(bn).length > 1 && arr.length === exact.get(bn).length) continue;
    const sig = 'name:' + bn + ':' + arr.map(x => x.id).sort().join('|');
    if (seenPair.has(sig)) continue; seenPair.add(sig);
    conflicts.push({ kind: 'same-name', key: bn, label: '同名文件', mods: arr.map(x => ({ id: x.id, name: x.name, version: x.version })), suggestion: `多个 Mod 都带 ${bn}，可能互相覆盖；如果其中一个是前置/补丁，把它放在另一个之前。` });
  }
  conflicts.sort((a, b) => (a.kind === 'exact' ? -1 : 1) - (b.kind === 'exact' ? -1 : 1));
  const safeConflicts = conflicts.slice(0, 80);
  return {
    ok: true, gameId: gid, calibrated: !!col.calibrated,
    scannedMods: enabled.length, totalMods: items.length,
    conflictsCount: conflicts.length, conflicts: safeConflicts,
    summary: items.length ? `已检查 ${enabled.length} 个启用 Mod（共 ${items.length} 个），发现 ${conflicts.length} 处潜在冲突。` : '当前游戏还没有扫描到已安装 Mod；先到游戏专题/MOD 管理页扫描一次。',
    checkedAt: new Date().toISOString(),
  };
}

/* ------------------------------ 一键游戏体检 ------------------------------ */
async function gameCheckup(gameId) {
  const games = await CTX.getGames();
  let game = games.find(g => g.id === gameId) || games.find(g => g.id === 'gta6') || games[0];
  if (!game) throw new Error('游戏库里还没有游戏');
  const gid = game.id;
  const detail = await CTX.getGame(gid).catch(() => null);
  let pre = { items: [] }; try { pre = await CTX.getPrereqs(gid); } catch {}
  let gm = { mods: [] }; try { gm = await CTX.getGameMods(gid); } catch {}
  let saves = { backups: [], saveDirs: [] }; try { saves = await CTX.listSaves(gid); } catch {}
  let conflicts = { conflictsCount: 0, conflicts: [] }; try { conflicts = await conflictReport(gid); } catch {}
  const issues = [];
  let score = 100;
  const gameDir = game.gameDir || (detail && detail.gameDir) || '';
  if (!gameDir) { score -= 30; issues.push({ level: 'error', title: '未找到游戏目录', detail: `${game.short || game.name} 还没有识别到安装目录`, suggestion: '到游戏专题的「路径与适配」粘贴游戏目录并重新扫描。' }); }
  else if (!fs.existsSync(gameDir)) { score -= 25; issues.push({ level: 'error', title: '游戏目录不存在', detail: gameDir, suggestion: '检查磁盘是否被移动，或重新选择游戏目录。' }); }
  if (!game.launchable) { score -= 12; issues.push({ level: 'warn', title: '尚未找到可启动的程序', detail: '启动器没在当前目录识别到主程序 exe', suggestion: '在路径与适配里确认 exe 名称，或手动启动游戏确认路径。' }); }
  if (!game.calibrated) { score -= 10; issues.push({ level: 'warn', title: '游戏模式还未精校', detail: '未完成按需精校，Mod 目录和加载器可能不准确', suggestion: '到游戏专题点「重新精校」再扫描一次。' }); }
  const preAll = (pre && pre.items) || [];
  const required = preAll.filter(x => x.required && x.required !== 'none' && x.required !== 'optional');
  const missing = required.filter(x => !x.ok);
  for (const x of missing.slice(0, 5)) { score -= 8; issues.push({ level: 'error', title: '缺少必需前置：' + (x.name || x.short || x.id), detail: x.detail || '前置环境检测未通过', suggestion: '到游戏专题的「前置环境」安装或修复这个运行库/依赖。' }); }
  const mods = (gm && gm.mods) || [];
  if (!mods.length) issues.push({ level: 'info', title: '尚未检测到 Mod', detail: '游戏目录和 Mod 目录里还没有可识别的 Mod', suggestion: '可在 Mod 推荐里挑一个，或把本地压缩包拖进导入窗口。' });
  if (conflicts.conflictsCount) { score -= Math.min(20, conflicts.conflictsCount * 4); issues.push({ level: 'warn', title: `发现 ${conflicts.conflictsCount} 处 Mod 文件冲突`, detail: conflicts.conflicts.slice(0, 3).map(c => c.key).join('、'), suggestion: '到「实用工具 → Mod 冲突体检」查看覆盖关系，停用或调整其中一个。' }); }
  if (!saves.saveDirs || !saves.saveDirs.length) issues.push({ level: 'info', title: '未定位到存档目录', detail: '可能还没进游戏生成存档，或存档在自定义位置', suggestion: '先启动游戏存一次档，再到游戏专题的「存档」里指定存档目录。' });
  score = Math.max(0, Math.min(100, score));
  const grade = score >= 85 ? '状态很好' : score >= 65 ? '基本可用' : score >= 40 ? '建议修复' : '需要处理';
  return {
    ok: true, gameId: gid, gameName: game.short || game.name || gid, score, grade,
    stats: { gameDir: !!gameDir && fs.existsSync(gameDir), launchable: !!game.launchable, calibrated: !!game.calibrated, prereqOk: required.length - missing.length, prereqTotal: required.length, preAllOk: preAll.filter(x => x.ok).length, preAllTotal: preAll.length, mods: mods.length, enabledMods: mods.filter(m => m.enabled).length, conflicts: conflicts.conflictsCount || 0, saveBackups: (saves.backups || []).length },
    issues, checkedAt: new Date().toISOString(),
  };
}

/* ------------------------------ 自然语言找 Mod ------------------------------ */
const NL_GAME_ALIASES = {
  gta6: ['gta6', 'gta vi', 'gta 6', 'gta6', '罪恶都市', '罪恶', '侠盗猎车', 'r星'], cyberpunk: ['2077', '赛博朋克', '赛博', '夜之城'],
  elden: ['老头环', '法环', '艾尔登', '魂系', 'elden'], minecraft: ['我的世界', 'minecraft', 'mc'], rdr2: ['荒野大镖客', '大镖客', 'rdr2', 'red dead'],
  skyrim: ['上古卷轴', '老滚', '天际', 'skyrim'], stardew: ['星露谷', 'stardew'], bg3: ['博德之门', '博德', 'bg3'], witcher: ['巫师3', '巫师', '杰洛特', 'witcher'],
  wukong: ['黑神话', '悟空', 'wukong'], balatro: ['小丑牌', 'balatro'], battlefield1: ['战地1', '战地 1', 'bf1'], battlefield6: ['战地6', '战地 6', 'bf6'], pubg: ['绝地求生', '吃鸡', 'pubg'], valorant: ['无畏契约', '瓦罗兰特', 'valorant'],
  phantom_blade_zero: ['影之刃', '影之刃零', 'phantom blade'],
};
const NL_INTENTS = [
  { re: /(画质|高清|4k|光追|光影|补丁画面|视觉效果|画质提升|reshade|visual|graphics)/i, qs: ['画质', 'graphics', 'visual', 'reshade', '4k', 'texture', '光影'], label: '画质增强' },
  { re: /(帧数|性能|优化|流畅|不卡|fps|performance|优化帧率)/i, qs: ['性能', '优化', 'performance', 'fps', '优化'], label: '性能优化' },
  { re: /(界面|ui|hud|菜单|字体)/i, qs: ['界面', 'UI', 'HUD', 'menu'], label: '界面外观' },
  { re: /(武器|枪械|枪|weapon|gun)/i, qs: ['武器', '枪', 'weapon', 'gun'], label: '武器' },
  { re: /(车辆|汽车|载具|跑车|车|vehicle|car)/i, qs: ['车辆', '载具', 'vehicle', 'car'], label: '车辆载具' },
  { re: /(剧情|任务|玩法|gameplay|quest|任务)/i, qs: ['玩法', '任务', 'gameplay', 'quest'], label: '玩法内容' },
  { re: /(皮肤|服装|衣服|角色|外观|人物|skin|character)/i, qs: ['角色', '皮肤', '服装', 'character', 'skin'], label: '角色外观' },
  { re: /(简单|小白|一键|懒人|easy|one click)/i, qs: ['简单', '一键', 'easy'], label: '安装简单' },
  { re: /(存档|不破坏|安全|稳定|stable|safe)/i, qs: ['稳定', '安全', 'stable'], label: '稳定安全' },
];
function naturalSearch(query, opts) {
  opts = opts || {};
  const raw = String(query || '').trim().slice(0, 200);
  if (!raw) throw new Error('先用一句话描述想找什么 Mod，例如：找个不破坏存档的 GTA6 画质 Mod');
  let gameId = opts.gameId || '';
  if (!gameId) for (const [gid, words] of Object.entries(NL_GAME_ALIASES)) { if (words.some(w => raw.toLowerCase().includes(String(w).toLowerCase()))) { gameId = gid; break; } }
  const intents = NL_INTENTS.filter(x => x.re.test(raw));
  const terms = [];
  if (intents.length) intents.forEach(it => it.qs.forEach(q => terms.push(q)));
  else {
    const cleaned = raw.replace(/(帮我|找|请|推荐|一个|一些|个|不破坏存档的|的|mod|mods|模组|游戏)/ig, ' ').trim();
    cleaned.split(/[\s,，。;；]+/).filter(x => x && x.length < 20).slice(0, 4).forEach(x => terms.push(x));
  }
  const seen = new Set(); const items = [];
  const attempt = t => { try { const r = PLUS.queryLibrary({ q: t, game: gameId || 'all', source: 'all', group: 'all', tag: 'all', page: 1, pageSize: 16, sort: 'hot' }); return r.items || []; } catch { return []; } };
  for (const t of (terms.length ? terms : [raw])) {
    for (const it of attempt(t)) { if (!it || !it.id || seen.has(it.id)) continue; seen.add(it.id); items.push(it); if (items.length >= 24) break; }
    if (items.length >= 24) break;
  }
  if (!items.length) for (const it of attempt('')) { if (!it || !it.id || seen.has(it.id)) continue; seen.add(it.id); items.push(it); if (items.length >= 24) break; }
  const reason = [];
  if (gameId) reason.push('游戏：' + gameId);
  if (intents.length) reason.push('需求：' + intents.map(x => x.label).join('、'));
  else reason.push('关键词：' + terms.join('、'));
  return { ok: true, query: raw, gameId, terms, items, total: items.length, interpreted: reason.join(' · '), tip: '结果来自本机 Mod 目录，按命中关键词和热度排序。' };
}

/* ------------------------------ 设置内反馈 ------------------------------ */
function listFeedback() { const j = readJson(FEEDBACK_FILE(), { items: [] }); return Array.isArray(j.items) ? j.items : []; }
function addFeedback(body, appVersion) {
  const content = cleanText(body && body.content, 2000);
  if (!content) throw new Error('反馈内容不能为空');
  const type = ['建议', '问题', 'Bug', '其他'].includes(String(body && body.type)) ? String(body.type) : '建议';
  const item = {
    id: 'fb_' + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex'),
    type, content, contact: cleanText(body && body.contact, 120), appVersion: appVersion || '',
    status: '已保存到本机反馈记录', createdAt: new Date().toISOString(),
  };
  const items = listFeedback(); items.unshift(item);
  if (items.length > 200) items.length = 200;
  writeJson(FEEDBACK_FILE(), { items, updatedAt: item.createdAt });
  return { ok: true, item, items };
}
function deleteFeedback(id) {
  const items = listFeedback().filter(x => x.id !== id);
  writeJson(FEEDBACK_FILE(), { items, updatedAt: new Date().toISOString() });
  return { ok: true, items };
}
async function submitFeedbackGithub(body, cfg) {
  const repo = cleanText((cfg && (cfg.githubRepo || 'XxxX0MZ/XI-MOD')) || 'XxxX0MZ/XI-MOD', 120).replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '');
  const token = String((cfg && cfg.githubToken) || '').trim();
  if (!token) return { ok: false, needToken: true, error: '尚未配置 GitHub Token，已保存到本机反馈记录；可在下方直接打开 GitHub Issue 或邮件发送。' };
  const content = cleanText(body && body.content, 4000); if (!content) throw new Error('反馈内容不能为空');
  const type = cleanText(body && body.type, 20) || '建议';
  const contact = cleanText(body && body.contact, 120);
  const title = `[XI MOD 反馈] ${type} · ${content.split('\n')[0].slice(0, 48)}`;
  const bodyText = `**类型**：${type}\n**版本**：${cleanText(body && body.appVersion, 30)}\n**联系方式**：${contact || '未填写'}\n\n${content}\n\n---\n由 XI MOD 设置内的反馈表单提交。`;
  const r = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST', headers: { 'User-Agent': 'XI-MOD', Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, body: bodyText }), signal: AbortSignal.timeout(15000),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error((j && j.message) || ('GitHub 返回 HTTP ' + r.status));
  return { ok: true, issueUrl: j && j.html_url, issueNumber: j && j.number };
}

/* ------------------------------ 局域网文件互传 ------------------------------ */
let lanShare = null; // { server, port, token, file, fileName, size, urls, timer }
function lanStop() {
  if (!lanShare) return { ok: true, stopped: false };
  try { clearTimeout(lanShare.timer); } catch {}
  try { lanShare.server.close(); } catch {}
  try { lanShare.server.closeAllConnections && lanShare.server.closeAllConnections(); } catch {}
  lanShare = null;
  return { ok: true, stopped: true };
}
function lanUrls(port, token, fileName) {
  const ips = [];
  try { for (const list of Object.values(os.networkInterfaces())) for (const ni of (list || [])) if (ni && ni.family === 'IPv4' && !ni.internal) ips.push(ni.address); } catch {}
  const rel = '/dl/' + token + '/' + encodeURIComponent(fileName);
  const urls = [...new Set(ips)].map(ip => `http://${ip}:${port}${rel}`);
  urls.push(`http://127.0.0.1:${port}${rel}`);
  return urls;
}
function lanStatus() {
  if (!lanShare) return { ok: true, sharing: false };
  return { ok: true, sharing: true, port: lanShare.port, token: lanShare.token, fileName: lanShare.fileName, size: lanShare.size, urls: lanShare.urls, startedAt: lanShare.startedAt };
}
async function lanStartShare(body) {
  lanStop();
  let file = '';
  if (body && body.downloadId) {
    const tasks = (await CTX.listDownloads()) || [];
    const t = tasks.find(x => String(x.id) === String(body.downloadId) && x.status === 'completed' && x.filePath && fs.existsSync(x.filePath));
    if (t) file = t.filePath;
  } else if (body && body.filePath) {
    const p = String(body.filePath); if (fs.existsSync(p) && fs.statSync(p).isFile()) file = p;
  }
  if (!file) throw new Error('没有找到可分享的已完成文件；请先完成一个下载，或填写本机文件路径');
  const st = fs.statSync(file); if (st.size > 8 * 1024 * 1024 * 1024) throw new Error('文件超过 8 GB，局域网分享请改用其它方式');
  const token = crypto.randomBytes(9).toString('hex');
  const fileName = path.basename(file);
  const server = http.createServer((req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1');
      const prefix = '/dl/' + token + '/';
      if (!u.pathname.startsWith(prefix)) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('分享链接无效或已停止'); return; }
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': st.size, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`, 'Cache-Control': 'no-store' });
      fs.createReadStream(file).on('error', () => { try { res.destroy(); } catch {} }).pipe(res);
    } catch { try { res.writeHead(500); res.end(); } catch {} }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '0.0.0.0', resolve); });
  const port = server.address().port;
  const urls = lanUrls(port, token, fileName);
  const timer = setTimeout(() => { try { lanStop(); } catch {} }, 30 * 60 * 1000); if (timer.unref) timer.unref();
  lanShare = { server, port, token, file, fileName, size: st.size, urls, startedAt: new Date().toISOString(), timer };
  return { ok: true, sharing: true, port, token, fileName, size: st.size, urls };
}
function isPrivateHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (h === 'localhost' || h === '127.0.0.1' || h === '::1') return true;
  if (/^10\./.test(h) || /^192\.168\./.test(h)) return true;
  const m = /^172\.(\d+)\./.exec(h); if (m && Number(m[1]) >= 16 && Number(m[1]) <= 31) return true;
  if (/^169\.254\./.test(h)) return true;
  return false;
}
async function lanReceive(body) {
  const raw = String((body && body.url) || '').trim();
  let u; try { u = new URL(raw); } catch { throw new Error('请粘贴完整的局域网分享链接'); }
  if (u.protocol !== 'http:') throw new Error('仅支持 http:// 开头的局域网分享链接');
  if (!isPrivateHost(u.hostname)) throw new Error('只支持本机 / 局域网地址（192.168.x.x、10.x.x.x、172.16-31.x.x）');
  if (!/^\/dl\/[a-f0-9]{18}\//i.test(u.pathname)) throw new Error('这不是 XI MOD 的局域网分享链接');
  const r = await fetch(u.href, { signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error('对方返回 HTTP ' + r.status + '，可能分享已停止');
  const cd = r.headers.get('content-disposition') || '';
  let name = ''; const m = /filename\*=UTF-8''([^;]+)/i.exec(cd); if (m) { try { name = decodeURIComponent(m[1]); } catch {} }
  if (!name) name = decodeURIComponent(u.pathname.split('/').pop() || 'lan-file');
  name = path.basename(name).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 160) || 'lan-file';
  fs.mkdirSync(LAN_DIR(), { recursive: true });
  let dest = path.join(LAN_DIR(), name);
  if (fs.existsSync(dest)) { const e = path.extname(name), b = name.slice(0, name.length - e.length); dest = path.join(LAN_DIR(), b + '-' + Date.now().toString(36) + e); }
  const { Readable } = require('stream');
  const out = fs.createWriteStream(dest);
  await new Promise((resolve, reject) => { Readable.fromWeb(r.body).on('error', reject).pipe(out).on('finish', resolve).on('error', reject); });
  const st = fs.statSync(dest);
  const isZip = /\.(zip|7z|rar)$/i.test(dest) || (() => { try { const fd = fs.openSync(dest, 'r'); const b = Buffer.alloc(4); fs.readSync(fd, b, 0, 4, 0); fs.closeSync(fd); return b[0] === 0x50 && b[1] === 0x4b; } catch { return false; } })();
  return { ok: true, name: path.basename(dest), path: dest, size: st.size, isArchive: isZip, message: `已收到 ${path.basename(dest)}（${(st.size / 1048576).toFixed(2)} MB）` };
}

module.exports = {
  configure, conflictReport, gameCheckup, naturalSearch,
  listFeedback, addFeedback, deleteFeedback, submitFeedbackGithub,
  lanStatus, lanStartShare, lanStop, lanReceive,
};