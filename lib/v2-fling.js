'use strict';
/*
 * XI MOD 2.3.6 · 风灵月影（FLiNG Trainer）官网接入
 * 数据来源：官方站点 https://flingtrainer.com/ 的 WordPress 公开 REST API 与公开页面
 * 只调用官方公开接口与官方下载入口，不镜像、不伪造条目与下载链接；下载文件校验 MZ 可执行头后部署到 <游戏目录>/Trainers
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const SITE = 'https://flingtrainer.com/';
const UA = 'XI-MOD/2.3.9';
const MAX_BYTES = 80 * 1024 * 1024;
let DATA_DIR = '';
let DEPLOY_FILE = '';
let getBaseDirFn = () => '';
const memCache = new Map();

function configure(opts) {
  opts = opts || {};
  if (opts.dataDir) { DATA_DIR = opts.dataDir; DEPLOY_FILE = path.join(DATA_DIR, 'fling-deployed.json'); }
  if (typeof opts.getGameBaseDir === 'function') getBaseDirFn = opts.getGameBaseDir;
}

function decodeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&#(\d+);/g, (_, n) => { try { return String.fromCodePoint(Number(n)); } catch { return ''; } })
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => { try { return String.fromCodePoint(parseInt(n, 16)); } catch { return ''; } })
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#039;|&apos;/gi, "'")
    .replace(/\u00a0/g, ' ');
}
function stripTags(html) {
  return decodeHtml(String(html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<br\s*\/?>/gi, ' ').replace(/<\/(p|div|li|h\d|tr)>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}
function safeName(s, fallback) {
  let n = String(s || '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/\s+/g, ' ').trim().replace(/[. ]+$/g, '');
  if (n.length > 150) n = n.slice(0, 150);
  return n || fallback || 'FLiNG-Trainer.exe';
}
function uniquePath(dir, name) {
  let out = path.join(dir, name); if (!fs.existsSync(out)) return out;
  const ext = path.extname(name), base = name.slice(0, name.length - ext.length);
  for (let i = 2; i < 500; i++) { out = path.join(dir, base + ' (' + i + ')' + ext); if (!fs.existsSync(out)) return out; }
  return path.join(dir, base + '-' + Date.now() + ext);
}

async function fetchText(url, opts) {
  opts = opts || {};
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeout || 18000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, redirect: 'follow', headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9,zh-CN;q=0.8', ...(opts.headers || {}) } });
    if (!res.ok) throw new Error('风灵月影官网返回 HTTP ' + res.status);
    return { res, text: await res.text(), url: res.url || url };
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error('请求风灵月影官网超时');
    throw new Error('无法连接风灵月影官网：' + (e.message || String(e)));
  } finally { clearTimeout(timer); }
}

function parsePost(post) {
  const html = (post && post.content && post.content.rendered) || '';
  const title = stripTags(post && post.title && post.title.rendered) || '';
  const mOpt = html.match(/(\d+)\s*Options/i);
  const mVer = html.match(/Game Version\s*:\s*([^<·]+)/i);
  const mUpd = html.match(/Last Updated\s*:\s*([^<·]+)/i);
  const img = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  const date = String(post.modified || post.date || '').slice(0, 10);
  let updated = mUpd ? mUpd[1].trim().replace(/\.$/, '') : date.replace(/-/g, '.');
  let game = title.replace(/\s*Trainer\b.*$/i, '').trim() || title;
  return {
    id: Number(post.id) || 0,
    title,
    game,
    url: String(post.link || ''),
    optionsCount: mOpt ? Number(mOpt[1]) : 0,
    gameVersion: mVer ? mVer[1].trim().replace(/\.$/, '') : '',
    updated,
    modified: post.modified || post.date || '',
    excerpt: stripTags(post.excerpt && post.excerpt.rendered).slice(0, 240),
    cover: img ? decodeHtml(img[1]) : '',
    source: 'fling',
    sourceLabel: '风灵月影 · FLiNG Trainer',
    siteUrl: SITE,
  };
}

async function searchTrainers(q, opts) {
  const query = String(q || '').trim();
  if (!query) throw new Error('请输入要搜索的游戏名称（建议用英文名，例如 Baldur\'s Gate 3、Cyberpunk 2077）');
  if (query.length > 80) throw new Error('搜索关键词过长');
  const cacheKey = 'search:' + query.toLowerCase();
  const cached = memCache.get(cacheKey);
  if (!opts || !opts.force) { if (cached && Date.now() - cached.at < 10 * 60 * 1000) return { ...cached.val, cached: true }; }
  const url = 'https://flingtrainer.com/wp-json/wp/v2/posts?' + new URLSearchParams({ search: query, per_page: '12', _fields: 'id,date,modified,link,title,excerpt,content' }).toString();
  const { text } = await fetchText(url);
  let arr;
  try { arr = JSON.parse(text); } catch { throw new Error('风灵月影官网返回了无法解析的内容'); }
  if (!Array.isArray(arr)) throw new Error('风灵月影官网返回格式异常');
  const items = arr.map(parsePost).filter(x => x.id && x.url);
  const val = { ok: true, query, items, count: items.length, siteUrl: SITE, fetchedAt: new Date().toISOString(), provider: 'flingtrainer.com WordPress REST API' };
  memCache.set(cacheKey, { at: Date.now(), val });
  return val;
}

function parseDownloadsFromPage(html) {
  const out = [];
  const rows = String(html || '').match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];
  for (const row of rows) {
    const a = row.match(/<a[^>]*class=["'][^"']*attachment-link[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!a) continue;
    const href = decodeHtml(a[1]);
    if (!/^https:\/\/flingtrainer\.com\//i.test(href)) continue;
    const name = stripTags(a[2]) || (function () { const t = row.match(/title=["']([^"']+)["']/i); return t ? decodeHtml(t[1]) : ''; })();
    const date = (function () { const m = row.match(/attachment-date[^>]*>([\s\S]*?)<\/td>/i); return m ? stripTags(m[1]) : ''; })();
    const size = (function () { const m = row.match(/attachment-size[^>]*>([\s\S]*?)<\/td>/i); return m ? stripTags(m[1]) : ''; })();
    const downloads = (function () { const m = row.match(/attachment-downloads[^>]*>([\s\S]*?)<\/td>/i); return m ? stripTags(m[1]) : ''; })();
    const ext = (function () { const m = row.match(/ext\/([a-z0-9]+)\.gif/i); return m ? m[1] : ''; })();
    if (!out.some(x => x.url === href)) out.push({ name, url: href, date, size, downloads, ext });
  }
  return out;
}

async function getTrainerDetail(id, url) {
  const pid = Number(id) || 0;
  if (!pid && !url) throw new Error('缺少修改器条目 ID');
  const cacheKey = 'detail:' + (pid || url);
  const cached = memCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return { ...cached.val, cached: true };
  let post = null, pageHtml = '', pageUrl = url || '';
  if (pid) {
    const r = await fetchText('https://flingtrainer.com/wp-json/wp/v2/posts/' + pid);
    try { post = JSON.parse(r.text); } catch { throw new Error('风灵月影官网详情返回格式异常'); }
    if (!pageUrl && post && post.link) pageUrl = post.link;
  }
  if (!/^https:\/\/flingtrainer\.com\/trainer\//i.test(pageUrl)) throw new Error('仅支持风灵月影官网的修改器页面');
  const page = await fetchText(pageUrl);
  pageHtml = page.text;
  const downloads = parseDownloadsFromPage(pageHtml);
  const item = post ? parsePost(post) : { id: pid, title: '', game: '', url: pageUrl, source: 'fling', sourceLabel: '风灵月影 · FLiNG Trainer', siteUrl: SITE };
  if (!item.url) item.url = pageUrl;
  const contentHtml = post ? String(post.content && post.content.rendered || '') : '';
  // 从正文提取 Options 列表（去掉脚本/提示图标），最多 40 条
  const options = [];
  const optBlock = contentHtml.split(/<h6[^>]*>\s*Options\s*<\/h6>/i)[1] || '';
  const stop = optBlock.search(/<h6|<div class="download|Download/i);
  const optHtml = stop > 0 ? optBlock.slice(0, stop) : optBlock;
  for (const piece of optHtml.replace(/<script[\s\S]*?<\/script>/gi, '').split(/<br\s*\/?>|<\/p>/i)) {
    const txt = stripTags(piece).replace(/\s+/g, ' ').trim();
    if (txt && txt.length > 2 && !/^options$/i.test(txt) && !options.includes(txt)) options.push(txt);
    if (options.length >= 40) break;
  }
  const firstDownload = downloads[0] || null;
  const val = {
    ok: true, item, pageUrl, downloads, options,
    latest: firstDownload,
    note: '数据来自风灵月影官网公开页面；修改器是第三方独立 EXE，仅建议单机模式使用，可能被杀毒软件误报。XI MOD 只从官网下载并部署到游戏目录的 Trainers 文件夹，不修改游戏本体。',
    fetchedAt: new Date().toISOString(),
  };
  memCache.set(cacheKey, { at: Date.now(), val });
  return val;
}

function readDeployed() { try { const d = JSON.parse(fs.readFileSync(DEPLOY_FILE, 'utf8')); return Array.isArray(d) ? d : []; } catch { return []; } }
function writeDeployed(arr) { try { fs.mkdirSync(path.dirname(DEPLOY_FILE), { recursive: true }); fs.writeFileSync(DEPLOY_FILE, JSON.stringify(arr, null, 2)); } catch {} }
function listDeployed(gameId) { const arr = readDeployed(); return gameId ? arr.filter(x => x.gameId === gameId) : arr; }

function downloadBinary(url, redirects) {
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(url); } catch { return reject(new Error('下载链接格式不正确')); }
    if (u.protocol !== 'https:' || u.hostname !== 'flingtrainer.com') return reject(new Error('只允许从风灵月影官网 flingtrainer.com 下载'));
    let settled = false;
    const req = require('https').request({
      protocol: u.protocol, hostname: u.hostname, port: u.port || undefined, path: u.pathname + u.search, method: 'GET',
      headers: { 'User-Agent': UA, 'Referer': SITE, 'Accept': 'application/octet-stream,application/x-msdownload,*/*' },
      timeout: 60000,
    }, res => {
      const code = res.statusCode || 0;
      if ([301, 302, 303, 307, 308].includes(code) && res.headers.location && (redirects || 0) < 6) {
        res.resume();
        let next; try { next = new URL(res.headers.location, url).toString(); } catch { return reject(new Error('下载重定向地址无效')); }
        return downloadBinary(next, (redirects || 0) + 1).then(resolve, reject);
      }
      if (code !== 200) { res.resume(); return reject(new Error('官方下载入口返回 HTTP ' + code + '（可能该版本已下架，请打开官网页面手动获取）')); }
      const chunks = []; let size = 0;
      res.on('data', c => {
        size += c.length;
        if (size > MAX_BYTES) { try { req.destroy(); } catch {} return reject(new Error('文件超过 80 MB 安全上限，已停止下载')); }
        chunks.push(c);
      });
      res.on('end', () => { if (!settled) { settled = true; resolve({ buffer: Buffer.concat(chunks), finalUrl: res.responseUrl || url, contentType: res.headers['content-type'] || '' }); } });
      res.on('error', e => { if (!settled) { settled = true; reject(new Error('下载中断：' + (e.message || e))); } });
    });
    req.on('timeout', () => { try { req.destroy(new Error('下载超时')); } catch {} });
    req.on('error', e => { if (!settled) { settled = true; reject(new Error('下载请求失败：' + (e.message || e))); } });
    req.end();
  });
}

async function deployTrainer(opts) {
  opts = opts || {};
  const downloadUrl = String(opts.downloadUrl || '').trim();
  let u;
  try { u = new URL(downloadUrl); } catch { throw new Error('下载链接格式不正确'); }
  if (u.protocol !== 'https:' || u.hostname !== 'flingtrainer.com' || !/^\/(?:downloads|wp-content\/uploads)\//i.test(u.pathname)) throw new Error('只允许部署来自风灵月影官网（flingtrainer.com）的下载链接');
  const rawName = String(opts.filename || opts.title || 'FLiNG-Trainer').trim();
  let filename = safeName(rawName, 'FLiNG-Trainer.exe');
  if (!/\.exe$/i.test(filename)) filename += '.exe';
  const gameId = String(opts.gameId || '');
  let baseDir = '';
  try { baseDir = String(await getBaseDirFn(gameId, opts) || ''); } catch {}
  let targetDir = '';
  let targetKind = 'downloads';
  let deployNote = '';
  if (baseDir && fs.existsSync(baseDir)) {
    const td = path.join(baseDir, 'Trainers');
    try { fs.mkdirSync(td, { recursive: true }); targetDir = td; targetKind = 'game-trainers'; }
    catch (e) { deployNote = '无法在游戏目录创建 Trainers 文件夹：' + (e.message || e); }
  }
  if (!targetDir) {
    const fb = opts.fallbackDir || path.join(process.env.USERPROFILE || process.env.HOME || '.', 'Downloads', 'XI-MOD-Trainers');
    fs.mkdirSync(fb, { recursive: true }); targetDir = fb; targetKind = 'fallback';
    if (!deployNote) deployNote = '未找到该游戏安装目录，已下载到独立修改器文件夹；配置游戏路径后可再次部署到游戏目录。';
  }
  const r = await downloadBinary(downloadUrl, 0);
  if (!r.buffer || r.buffer.length < 1024) throw new Error('官方下载内容为空或过小（' + (r.buffer ? r.buffer.length : 0) + ' 字节）');
  const isMZ = r.buffer[0] === 0x4d && r.buffer[1] === 0x5a;
  const isPE = isMZ && r.buffer.lastIndexOf(Buffer.from('PE\0\0')) > 0;
  if (!isMZ) throw new Error('官方下载入口返回的不是 Windows 可执行文件（可能是官网页面/人机验证页，未部署）');
  const outPath = uniquePath(targetDir, filename);
  const tmp = outPath + '.part';
  fs.writeFileSync(tmp, r.buffer);
  const sha256 = crypto.createHash('sha256').update(r.buffer).digest('hex');
  fs.renameSync(tmp, outPath);
  const rec = {
    id: 'fling_' + Date.now().toString(36) + '_' + crypto.randomBytes(2).toString('hex'),
    gameId, gameName: String(opts.gameName || ''), title: String(opts.title || filename.replace(/\.exe$/i, '')),
    versionName: rawName, filename: path.basename(outPath), exePath: outPath, dir: targetDir, targetKind,
    pageUrl: String(opts.pageUrl || SITE), sourceUrl: downloadUrl, source: 'flingtrainer.com',
    size: r.buffer.length, sha256, isPE, deployedAt: new Date().toISOString(), note: deployNote,
  };
  const arr = readDeployed(); arr.unshift(rec); writeDeployed(arr.slice(0, 300));
  return { ok: true, deployed: targetKind === 'game-trainers', kind: targetKind, item: rec, note: deployNote || (targetKind === 'game-trainers' ? '已部署到游戏目录的 Trainers 文件夹（未覆盖游戏本体）' : '') };
}

function launchDeployed(id) {
  const arr = readDeployed();
  const rec = arr.find(x => x.id === id);
  if (!rec) throw new Error('未找到已部署的修改器记录');
  if (!fs.existsSync(rec.exePath)) throw new Error('修改器文件已不存在：' + rec.exePath);
  const child = spawn(rec.exePath, [], { cwd: path.dirname(rec.exePath), detached: true, stdio: 'ignore', windowsHide: false });
  child.on('error', () => {});
  child.unref();
  return { ok: true, id: rec.id, exePath: rec.exePath, message: '已启动修改器（请先启动游戏，再按修改器说明使用热键）' };
}

module.exports = { configure, searchTrainers, getTrainerDetail, deployTrainer, listDeployed, launchDeployed, SITE, _parseDownloadsFromPage: parseDownloadsFromPage, _parsePost: parsePost };