'use strict';
const fs = require('fs');
const path = require('path');
const S = require('./store');
const C = require('./community');

const BASE = 'https://gtavi.111mod.com';
const INDEX_URL = BASE + '/news?lang=en';
const CACHE_FILE = path.join(S.dirs.data, 'launcher-live-cache.json');
const CACHE_TTL_MS = 8 * 60 * 1000;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

function decodeEntities(s) {
  return String(s || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}
function stripHtml(s) {
  return decodeEntities(String(s || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ').trim();
}
function normKey(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
function beijingDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
function beijingTime(d = new Date()) {
  return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
}
async function fetchHtml(url, timeout = 12000) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en-US,en;q=0.9,zh-CN;q=0.8' },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return await res.text();
}
function parseLatestDate(indexHtml) {
  const dates = [];
  const re = /\/news\/port-rankings-(\d{4}-\d{2}-\d{2})\?lang=en/gi;
  let m;
  while ((m = re.exec(indexHtml))) dates.push(m[1]);
  if (!dates.length) return '';
  return dates.sort().pop();
}
function translateDelta(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^new$/i.test(s)) return '新上榜';
  if (/^0(?:\.0+)?\b/.test(s) && !/[+-]/.test(s)) return s.includes('#') ? s.replace(/#/g, '#').replace(/\(/, '（').replace(/\)/, '）') : '持平';
  return s.replace(/\(/g, '（').replace(/\)/g, '）');
}
function parseReport(html, dateHint, url) {
  const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || html.match(/<title>([\s\S]*?)<\/title>/i);
  const title = stripHtml(titleMatch ? titleMatch[1] : '').replace(/\s*·\s*Vice Port Radar$/i, '');
  const dateMatch = html.match(/(\d{4}-\d{2}-\d{2})\s+\d{2}:\d{2}\s+UTC\+8/);
  const reportDate = dateHint || (dateMatch ? dateMatch[1] : '');
  const tableMatch = html.match(/<table[^>]*class="[^"]*newsTable[^"]*"[^>]*>([\s\S]*?)<\/table>/i) || html.match(/<table[^>]*>([\s\S]*?)<\/table>/i);
  if (!tableMatch) throw new Error('榜单页未找到排名表格');
  const rows = [];
  const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let tr;
  while ((tr = trRe.exec(tableMatch[1]))) {
    const rowHtml = tr[1];
    if (/<th[\s>]/i.test(rowHtml)) continue;
    const cells = [];
    const tdRe = /<td[^>]*>([\s\S]*?)<\/td>/gi;
    let td;
    while ((td = tdRe.exec(rowHtml))) cells.push(td[1]);
    if (cells.length < 8) continue;
    const rank = parseInt(stripHtml(cells[0]), 10);
    if (!Number.isFinite(rank)) continue;
    const nameHtml = cells[1];
    const hrefMatch = nameHtml.match(/href="([^"]+)"/i);
    const name = stripHtml(nameHtml);
    if (!name) continue;
    const score = parseFloat(stripHtml(cells[2]));
    const fps = parseFloat(stripHtml(cells[5]));
    const fidelity = parseInt(stripHtml(cells[6]), 10);
    const crashes = parseFloat(stripHtml(cells[8]));
    const testers = parseInt(stripHtml(cells[9]), 10);
    rows.push({
      rank,
      name,
      href: hrefMatch ? decodeEntities(hrefMatch[1]) : '',
      score: Number.isFinite(score) ? score : null,
      delta: translateDelta(stripHtml(cells[3])),
      rt: stripHtml(cells[4]) || '—',
      fps: Number.isFinite(fps) ? fps : null,
      fidelity: Number.isFinite(fidelity) ? fidelity : null,
      vramRam: stripHtml(cells[7]) || '—',
      crashes: Number.isFinite(crashes) ? crashes : null,
      testers: Number.isFinite(testers) ? testers : null,
    });
  }
  if (!rows.length) throw new Error('榜单表格为空');
  rows.sort((a, b) => a.rank - b.rank);
  return { reportDate, title, url, rows, fetchedAt: new Date().toISOString() };
}
async function fetchLive() {
  let latestDate = '';
  let indexErr = '';
  try {
    const indexHtml = await fetchHtml(INDEX_URL);
    latestDate = parseLatestDate(indexHtml);
  } catch (e) { indexErr = e && e.message ? e.message : String(e); }
  const candidates = [];
  if (latestDate) candidates.push(latestDate);
  const today = beijingDate();
  if (!candidates.includes(today)) candidates.push(today);
  let lastErr = null;
  for (const date of candidates.slice(0, 2)) {
    const url = BASE + '/news/port-rankings-' + date + '?lang=en';
    try {
      const html = await fetchHtml(url);
      return parseReport(html, date, url);
    } catch (e) { lastErr = e; }
  }
  throw new Error(lastErr ? lastErr.message : (indexErr || '抓取榜单失败'));
}
function readCache() {
  try {
    const data = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    if (data && Array.isArray(data.rows) && data.rows.length) return data;
  } catch {}
  return null;
}
function writeCache(data) {
  try { fs.writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2), 'utf8'); } catch {}
}
function buildCommunity(live, opts = {}) {
  const curated = C.RANKING || [];
  const byKey = new Map();
  for (const x of curated) {
    byKey.set(normKey(x.id), x);
    byKey.set(normKey(x.name), x);
  }
  const matchedIds = new Set();
  const ranking = (live.rows || []).map(row => {
    const st = byKey.get(normKey(row.name)) || byKey.get(normKey(String(row.name).replace(/[（(].*$/, '')));
    if (st) {
      matchedIds.add(st.id);
      return {
        ...st,
        rank: row.rank,
        score: row.score != null ? row.score : st.score,
        fps: row.fps != null ? row.fps : st.fps,
        fidelity: row.fidelity != null ? row.fidelity : st.fidelity,
        crashes: row.crashes != null ? row.crashes : st.crashes,
        testers: row.testers != null ? row.testers : st.testers,
        rt: row.rt || st.rt,
        vramRam: row.vramRam && row.vramRam !== '— / —' ? row.vramRam.replace(/\s*\/\s*/, ' / ') : st.vramRam,
        delta: row.delta || st.delta,
        live: true,
        liveReport: live.url,
      };
    }
    const id = normKey(row.name) || ('live-' + row.rank);
    const projectUrl = row.href ? (row.href.startsWith('http') ? row.href : BASE + row.href) : live.url;
    const fpsText = row.fps != null ? row.fps + ' FPS' : '—';
    const crashText = row.crashes != null ? row.crashes + '/h' : '—';
    const testText = row.testers != null ? row.testers + ' 人' : '—';
    return {
      id,
      rank: row.rank,
      name: row.name,
      score: row.score != null ? row.score : '—',
      fps: row.fps,
      fidelity: row.fidelity != null ? row.fidelity : 0,
      crashes: row.crashes,
      testers: row.testers,
      rt: row.rt || '—',
      vramRam: row.vramRam || '—',
      delta: row.delta || '',
      platforms: [],
      gpuTags: [],
      status: 'Vice Port Radar 实时入榜',
      version: `主榜 ${live.reportDate}`,
      badge: row.rank <= 3 ? `实时主榜第 ${row.rank}` : '',
      tagline: `Vice Port Radar ${live.reportDate} 日报第 ${row.rank} 名，社区综合分 ${row.score != null ? row.score + '%' : '—'}`,
      summary: `来自 Vice Port Radar ${live.reportDate} 日报的实时榜单数据：参考帧率 ${fpsText}、画面保真 ${row.fidelity != null ? row.fidelity + '%' : '—'}、崩溃率 ${crashText}、测试样本 ${testText}。该项目尚未收录在 VI MOD 的本地详细介绍中，平台与下载方式请点下方项目页确认。`,
      features: [
        `社区综合分 ${row.score != null ? row.score + '%' : '—'}（${live.reportDate} 日报）`,
        `参考帧率 ${fpsText} · 画面保真 ${row.fidelity != null ? row.fidelity + '%' : '—'}`,
        `崩溃率 ${crashText} · 测试样本 ${testText} · 显存/内存 ${row.vramRam || '—'}`,
      ],
      caveats: ['该条目由联网抓取实时入榜，VI MOD 未内置其平台与安装说明，请以项目页 / 官方仓库为准'],
      links: [
        { label: 'Vice Port Radar 项目页', url: projectUrl },
        { label: `日报原文（${live.reportDate}）`, url: live.url },
      ],
      live: true,
      liveReport: live.url,
    };
  });
  const offBoardItems = curated.filter(x => !matchedIds.has(x.id)).map(x => ({ ...x, live: false }));
  const offBoard = offBoardItems.map(x => x.name);
  const fetchedAt = live.fetchedAt || new Date().toISOString();
  return {
    ranking,
    offBoard,
    offBoardItems,
    snapshot: {
      primary: { name: 'Vice Port Radar · Daily Port Report', date: live.reportDate, url: live.url },
      secondary: C.SNAPSHOT.secondary,
      tracker: C.SNAPSHOT.tracker,
      dmca: C.SNAPSHOT.dmca,
      checkedAt: beijingTime(new Date(fetchedAt)),
    },
    sources: [
      { label: `主榜日报 ${live.reportDate}（Vice Port Radar）`, url: live.url },
      { label: 'Vice Port Radar 新闻列表', url: INDEX_URL },
      ...(C.SOURCES || []).filter(s => s && s.url && s.url !== live.url),
    ].slice(0, 8),
    live: {
      ok: true,
      cached: !!opts.cached,
      stale: !!opts.stale,
      fetchedAt,
      fetchedAtText: beijingTime(new Date(fetchedAt)),
      reportDate: live.reportDate,
      reportTitle: live.title || '',
      reportUrl: live.url,
      error: opts.error || '',
    },
    note: `主榜数据来自 Vice Port Radar ${live.reportDate} 日报（${opts.cached ? '本地缓存，' : '刚刚联网抓取，'}抓取于 ${beijingTime(new Date(fetchedAt))}），交叉参考 gta6pclab ${C.SNAPSHOT.secondary.date}；分数与名次会随社区测试每日变化。XI MOD 只展示与跳转，不内置下载、不自动切换启动器版本。`,
  };
}
function buildFallback(error) {
  const curated = (C.RANKING || []).map(x => ({ ...x, live: false }));
  return {
    ranking: curated,
    offBoard: [],
    offBoardItems: [],
    snapshot: { ...C.SNAPSHOT, checkedAt: C.SNAPSHOT.checkedAt || beijingDate() },
    sources: C.SOURCES || [],
    live: {
      ok: false,
      cached: false,
      stale: false,
      fetchedAt: '',
      fetchedAtText: '',
      reportDate: C.SNAPSHOT.primary ? C.SNAPSHOT.primary.date : '',
      reportUrl: C.SNAPSHOT.primary ? C.SNAPSHOT.primary.url : '',
      error: error || '联网抓取失败，当前显示内置离线快照',
    },
    note: `内置离线快照（Vice Port Radar ${C.SNAPSHOT.primary ? C.SNAPSHOT.primary.date : '2026-12-19'} 等公开社区榜单整理），联网刷新失败：${error || '未知原因'}。XI MOD 只展示与跳转，不内置下载、不自动切换启动器版本。`,
  };
}
let inflight = null;
async function getLiveCommunity(opts = {}) {
  const force = !!opts.force;
  const cache = readCache();
  const now = Date.now();
  if (!force && cache && cache.fetchedAt && (now - Date.parse(cache.fetchedAt)) < CACHE_TTL_MS) {
    return buildCommunity(cache, { cached: true });
  }
  if (!inflight) {
    inflight = fetchLive().then(data => { writeCache(data); return data; }).finally(() => { inflight = null; });
  }
  try {
    const fresh = await inflight;
    return buildCommunity(fresh, { cached: false });
  } catch (e) {
    const msg = e && e.message ? e.message : String(e);
    if (cache && Array.isArray(cache.rows) && cache.rows.length) {
      return buildCommunity(cache, { cached: true, stale: true, error: msg });
    }
    return buildFallback(msg);
  }
}

module.exports = { getLiveCommunity, fetchLive, parseReport, buildCommunity, buildFallback, CACHE_FILE };