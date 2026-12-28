'use strict';
/*
 * XI MOD 2.3.6 · 库内 Mod 查毒检测
 *
 * 设计原则：只报告真实引擎与真实文件证据，不伪造“安全”结论。
 *  - 本机引擎：Windows Defender（MpCmdRun.exe 自定义扫描，仅检测不自动处理）
 *              ClamAV（若本机安装了 clamscan / clamdscan）
 *  - 在线引擎：VirusTotal API v3（按文件 SHA-256 查询已知报告；用户自备免费 API Key；
 *              免费 Key 有频率限制，每次最多查询 4 个优先文件哈希）
 *  - 静态体检：识别高危文件类型与脚本里的可疑命令特征；只作风险提示，不是杀毒引擎
 *  - 不会自动删除、隔离或修改任何 Mod 文件
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const https = require('https');
const { spawn, execFile } = require('child_process');

let DATA_DIR = '';
let getSettingsFn = () => ({});
let STORE_FILE = '';
let statusCache = null;
let statusCacheAt = 0;

function configure(opts) {
  opts = opts || {};
  if (opts.dataDir) { DATA_DIR = opts.dataDir; STORE_FILE = path.join(DATA_DIR, 'antivirus-results.json'); }
  if (typeof opts.getSettings === 'function') getSettingsFn = opts.getSettings;
}

function readStore() {
  if (!STORE_FILE) return { results: {}, vt: {} };
  try {
    const d = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
    if (!d || typeof d !== 'object') return { results: {}, vt: {} };
    return { results: d.results && typeof d.results === 'object' ? d.results : {}, vt: d.vt && typeof d.vt === 'object' ? d.vt : {} };
  } catch { return { results: {}, vt: {} }; }
}
function writeStore(store) {
  if (!STORE_FILE) return;
  try { fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true }); const tmp = STORE_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(store)); fs.renameSync(tmp, STORE_FILE); } catch {}
}
function getResult(gameId, modId) { const s = readStore(); return s.results[gameId + ':' + modId] || null; }
function getResults() { const s = readStore(); return s.results || {}; }

function normPath(p) { try { return path.resolve(String(p || '')); } catch { return String(p || ''); } }
function fileExists(p) { try { return !!p && fs.existsSync(p); } catch { return false; } }

/* ------------------------------------------------------------------ */
/* 引擎探测                                                             */
/* ------------------------------------------------------------------ */
function findDefenderPaths() {
  const out = [];
  if (process.platform !== 'win32') return out;
  const pd = process.env.ProgramData || 'C:\\ProgramData';
  const platformRoot = path.join(pd, 'Microsoft', 'Windows Defender', 'Platform');
  try {
    const dirs = fs.readdirSync(platformRoot).sort().reverse();
    for (const d of dirs) {
      const p = path.join(platformRoot, d, 'MpCmdRun.exe');
      if (fileExists(p)) out.push(p);
    }
  } catch {}
  const base = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Windows Defender', 'MpCmdRun.exe');
  if (fileExists(base)) out.push(base);
  return Array.from(new Set(out));
}

function execFileText(file, args, timeout) {
  return new Promise(resolve => {
    let done = false;
    const child = execFile(file, args, { timeout: timeout || 10000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (done) return; done = true;
      resolve({ err, stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
    child.on('error', () => {});
  });
}

async function checkDefender() {
  const paths = findDefenderPaths();
  if (!paths.length) return { available: false, path: '', reason: '未找到 Windows Defender（MpCmdRun.exe）', checkedAt: Date.now() };
  const mp = paths[0];
  let info = null;
  if (process.platform === 'win32') {
    const cmd = "try { Get-MpComputerStatus | Select-Object AMServiceEnabled,AntivirusEnabled,RealTimeProtectionEnabled,AntivirusSignatureVersion,AntivirusSignatureLastUpdated | ConvertTo-Json -Compress } catch { Write-Output 'ERR:' + $_.Exception.Message }";
    const r = await execFileText('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', cmd], 9000);
    const raw = (r.stdout || '').trim().split(/\r?\n/).filter(Boolean).pop() || '';
    if (raw && raw[0] === '{') { try { info = JSON.parse(raw); } catch {} }
  }
  const enabled = info ? (info.AntivirusEnabled === true) : null;
  const service = info ? (info.AMServiceEnabled !== false) : null;
  if (enabled === false || service === false) {
    return {
      available: false, path: mp, checkedAt: Date.now(),
      reason: 'Windows Defender 服务存在，但防病毒功能当前处于关闭状态（AntivirusEnabled=false），MpCmdRun 实测无法执行扫描',
      signatureVersion: info && info.AntivirusSignatureVersion ? String(info.AntivirusSignatureVersion) : '',
      realtime: !!(info && info.RealTimeProtectionEnabled),
      disabled: true,
    };
  }
  return {
    available: true, path: mp, checkedAt: Date.now(), reason: '',
    enabled: enabled !== false, service: service !== false,
    signatureVersion: info && info.AntivirusSignatureVersion ? String(info.AntivirusSignatureVersion) : '',
    signatureUpdated: info && info.AntivirusSignatureLastUpdated ? String(info.AntivirusSignatureLastUpdated) : '',
    realtime: !!(info && info.RealTimeProtectionEnabled),
  };
}

async function checkClamAV() {
  const cands = [];
  if (process.platform === 'win32') {
    const r = await execFileText('where.exe', ['clamscan'], 4000);
    for (const line of String(r.stdout || '').split(/\r?\n/)) { const p = line.trim(); if (p && /clamscan\.exe$/i.test(p)) cands.push(p); }
    const pf = process.env.ProgramFiles || 'C:\\Program Files';
    cands.push(path.join(pf, 'ClamAV', 'clamscan.exe'), path.join(pf, 'ClamWin', 'bin', 'clamscan.exe'));
  } else {
    for (const p of ['/usr/bin/clamscan', '/usr/local/bin/clamscan', '/opt/homebrew/bin/clamscan']) cands.push(p);
  }
  const found = Array.from(new Set(cands)).filter(fileExists);
  if (!found.length) return { available: false, path: '', reason: '未安装 ClamAV（clamscan）', checkedAt: Date.now() };
  const p = found[0];
  const r = await execFileText(p, ['--version'], 5000);
  const ver = (r.stdout || '').trim().split(/\r?\n/)[0] || '';
  return { available: !r.err, path: p, version: ver.slice(0, 120), reason: r.err ? 'ClamAV 无法启动：' + (r.err.message || '未知错误') : '', checkedAt: Date.now() };
}

function vtKeyFromSettings() {
  try { const s = getSettingsFn() || {}; return String(s.virusTotalApiKey || '').trim(); } catch { return ''; }
}

async function getStatus(force) {
  const now = Date.now();
  if (!force && statusCache && now - statusCacheAt < 30000) return statusCache;
  const [defender, clamav] = await Promise.all([checkDefender(), checkClamAV()]);
  const key = vtKeyFromSettings();
  const val = {
    platform: process.platform,
    checkedAt: new Date().toISOString(),
    defender: {
      name: 'Windows Defender', available: !!defender.available, path: defender.path || '',
      reason: defender.reason || '', signatureVersion: defender.signatureVersion || '',
      realtime: !!defender.realtime, disabled: !!defender.disabled,
    },
    clamav: { name: 'ClamAV', available: !!clamav.available, path: clamav.path || '', version: clamav.version || '', reason: clamav.reason || '' },
    virustotal: {
      name: 'VirusTotal', configured: !!key, keyTail: key ? key.slice(-4) : '',
      docsUrl: 'https://www.virustotal.com/gui/my-apikey',
      note: key ? '已配置 API Key：按文件 SHA-256 查询已知多引擎报告；免费 Key 每分钟 4 次请求，每次最多查 4 个优先文件哈希' : '未配置 API Key：到 VirusTotal 官网免费注册并复制 API Key，填入设置后可按文件哈希查询多引擎报告',
    },
    enginesReady: !!(defender.available || clamav.available || key),
    disclaimer: '查毒结果来自本机杀毒引擎、VirusTotal 公开哈希库与静态特征体检，反映检测时刻的已知信息。本工具只检测，不改动文件。',
  };
  statusCache = val; statusCacheAt = now;
  return val;
}

/* ------------------------------------------------------------------ */
/* VirusTotal API v3                                                    */
/* ------------------------------------------------------------------ */
function httpsJson(url, opts) {
  opts = opts || {};
  return new Promise(resolve => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    let req;
    try {
      req = https.request(url, { method: opts.method || 'GET', headers: opts.headers || {}, timeout: opts.timeout || 14000 }, res => {
        const chunks = []; let total = 0; let overflow = false;
        res.on('data', c => {
          if (overflow) return;
          total += c.length;
          if (total > 8 * 1024 * 1024) { overflow = true; try { res.destroy(); } catch {} finish({ status: res.statusCode || 0, json: null, error: '响应内容超过 8MB 上限' }); return; }
          chunks.push(c);
        });
        res.on('end', () => {
          if (overflow) return;
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try { json = JSON.parse(text); } catch {}
          finish({ status: res.statusCode || 0, json, text: text.slice(0, 500) });
        });
      });
      req.on('timeout', () => { try { req.destroy(new Error('请求超时')); } catch {} });
      req.on('error', e => finish({ status: 0, json: null, error: e.message || String(e) }));
      if (opts.body) req.write(opts.body);
      req.end();
    } catch (e) { finish({ status: 0, json: null, error: e.message || String(e) }); }
  });
}

function parseVtAttributes(attrs) {
  attrs = attrs || {};
  const stats = attrs.last_analysis_stats || {};
  const engines = attrs.last_analysis_results && typeof attrs.last_analysis_results === 'object' ? attrs.last_analysis_results : {};
  const detections = [];
  let malicious = Number(stats.malicious) || 0;
  let suspicious = Number(stats.suspicious) || 0;
  for (const k of Object.keys(engines)) {
    const r = engines[k] || {};
    if (r.category === 'malicious' || r.category === 'suspicious') {
      detections.push({ engine: String(r.engine_name || k), category: r.category, result: String(r.result || r.category) });
    }
  }
  return {
    malicious: Math.max(malicious, detections.filter(x => x.category === 'malicious').length),
    suspicious: Math.max(suspicious, detections.filter(x => x.category === 'suspicious').length),
    undetected: Number(stats.undetected) || 0,
    harmless: Number(stats.harmless) || 0,
    timeout: Number(stats.timeout) || 0,
    stats: { malicious, suspicious, undetected: Number(stats.undetected) || 0, harmless: Number(stats.harmless) || 0, timeout: Number(stats.timeout) || 0 },
    detections: detections.slice(0, 12),
    lastAnalysisDate: attrs.last_analysis_date ? new Date(attrs.last_analysis_date * 1000).toISOString() : '',
    reputation: typeof attrs.reputation === 'number' ? attrs.reputation : null,
    timesSubmitted: attrs.times_submitted || null,
  };
}

async function vtLookupHash(sha256, key, store) {
  const now = Date.now();
  const cached = store.vt && store.vt[sha256];
  if (cached && cached.fetchedAt && now - cached.fetchedAt < (cached.found ? 12 * 3600 * 1000 : 6 * 3600 * 1000)) return { ...cached, cached: true };
  const r = await httpsJson('https://www.virustotal.com/api/v3/files/' + encodeURIComponent(sha256), {
    headers: { 'x-apikey': key, 'User-Agent': 'XI-MOD/2.3.9', Accept: 'application/json' },
    timeout: 15000,
  });
  let out;
  if (r.status === 200 && r.json && r.json.data) {
    const parsed = parseVtAttributes(r.json.data.attributes || {});
    out = {
      found: true, sha256, fetchedAt: now,
      webUrl: 'https://www.virustotal.com/gui/file/' + sha256,
      ...parsed,
      status: parsed.malicious > 0 ? 'threat' : parsed.suspicious > 0 ? 'suspicious' : 'clean',
    };
  } else if (r.status === 404) {
    out = {
      found: false, sha256, fetchedAt: now, status: 'unknown',
      webUrl: 'https://www.virustotal.com/gui/file/' + sha256,
      message: 'VirusTotal 尚未收录该文件哈希（≠ 安全，只是没有现成报告）',
    };
  } else if (r.status === 401 || r.status === 403) {
    out = { found: false, sha256, status: 'error', error: 'VirusTotal API Key 无效或无权访问（HTTP ' + r.status + '）' };
  } else if (r.status === 429) {
    out = { found: false, sha256, status: 'error', rateLimited: true, error: 'VirusTotal 免费 API 请求频率超限（HTTP 429），请约 1 分钟后再试' };
  } else {
    out = { found: false, sha256, status: 'error', error: 'VirusTotal 请求失败' + (r.status ? '（HTTP ' + r.status + '）' : '') + (r.error ? '：' + r.error : '') };
  }
  if (out.status !== 'error') {
    if (!store.vt) store.vt = {};
    store.vt[sha256] = { ...out, fetchedAt: now };
  }
  return out;
}

async function testVtKey(value) {
  const key = String(value || vtKeyFromSettings() || '').trim();
  if (!key) return { ok: true, valid: false, status: 0, detail: '尚未填写 VirusTotal API Key' };
  // EICAR 哈希：有效 Key 返回 200（已收录）或 404（未收录）都说明认证通过；401/403 表示 Key 无效
  const r = await httpsJson('https://www.virustotal.com/api/v3/files/275a021bbfb6489e54d471899f7db9d1663fc695ec2fe2a2c4538aabf651fd0f', {
    headers: { 'x-apikey': key, 'User-Agent': 'XI-MOD/2.3.9', Accept: 'application/json' }, timeout: 12000,
  });
  if (r.status === 200) {
    const p = parseVtAttributes(r.json && r.json.data ? r.json.data.attributes : {});
    return { ok: true, valid: true, status: 200, detail: `VirusTotal Key 验证通过（测试查询：${p.malicious} 个引擎判定恶意 / ${p.undetected} 个未检出）` };
  }
  if (r.status === 404) return { ok: true, valid: true, status: 404, detail: 'VirusTotal Key 验证通过（认证正常，仅测试哈希未收录）' };
  if (r.status === 429) return { ok: true, valid: false, status: 429, detail: 'VirusTotal Key 有效，但当前请求频率超限（HTTP 429），稍后再试' };
  if (r.status === 401 || r.status === 403) return { ok: true, valid: false, status: r.status, detail: 'VirusTotal API Key 无效或未授权（HTTP ' + r.status + '）' };
  return { ok: true, valid: false, status: r.status || 0, detail: 'VirusTotal 连接失败' + (r.error ? '：' + r.error : '') };
}

/* ------------------------------------------------------------------ */
/* 本地引擎扫描                                                         */
/* ------------------------------------------------------------------ */
function parseDefenderOutput(text) {
  const s = String(text || '');
  const names = [];
  let m;
  const nameRe = /(?:Threat|Detection|Found)\s*[:：]\s*([A-Za-z0-9_./!+\- ]+(?::[A-Za-z0-9_./!+\-]+)?)/gi;
  while ((m = nameRe.exec(s)) && names.length < 12) names.push(m[1].trim());
  const familyRe = /\b(?:Trojan|Virus|Worm|Backdoor|PUA|HackTool|Ransom|Spyware|Adware|Exploit|Rootkit|Malware|Vulnerability|Behavior)[:.][A-Za-z0-9_./!+\-]+/gi;
  while ((m = familyRe.exec(s)) && names.length < 16) { if (!names.some(x => x.includes(m[0]))) names.push(m[0]); }
  const foundCount = (() => { const mm = s.match(/Threats?\s*found\s*[:：]\s*([1-9]\d*)/i); return mm ? Number(mm[1]) : 0; })();
  const disabled = /Product\/Feature disabled|AntivirusEnabled\s*=\s*false|0x80004005/i.test(s);
  return { names, foundCount, disabled };
}

function runDefenderTarget(mp, target, timeoutMs) {
  return new Promise(resolve => {
    const started = Date.now();
    let stdout = '', stderr = '', settled = false, timedOut = false;
    let child;
    const finish = (exitCode, errMsg) => {
      if (settled) return; settled = true;
      const out = (stdout + '\n' + stderr).trim();
      const parsed = parseDefenderOutput(out);
      const ms = Date.now() - started;
      if (timedOut) return resolve({ status: 'error', exitCode: null, ms, threats: [], message: 'Windows Defender 扫描超时（' + Math.round(timeoutMs / 1000) + ' 秒）', rawTail: out.slice(-400) });
      if (parsed.disabled && !parsed.foundCount && !parsed.names.length) {
        return resolve({ status: 'unavailable', exitCode, ms, threats: [], message: 'Windows Defender 防病毒功能已关闭，MpCmdRun 无法执行扫描', rawTail: out.slice(-400) });
      }
      if (parsed.foundCount > 0 || parsed.names.length > 0) {
        return resolve({ status: 'threat', exitCode, ms, threats: parsed.names.length ? parsed.names : ['Windows Defender 检出威胁'], message: `Windows Defender 报告 ${Math.max(parsed.foundCount, parsed.names.length)} 项威胁`, rawTail: out.slice(-500) });
      }
      if (exitCode === 0) return resolve({ status: 'clean', exitCode: 0, ms, threats: [], message: 'Windows Defender 未发现威胁', rawTail: out.slice(-200) });
      return resolve({ status: 'error', exitCode, ms, threats: [], message: 'Windows Defender 返回错误（退出码 ' + exitCode + '）' + (errMsg ? '：' + errMsg : '') + (out ? '；' + out.replace(/\s+/g, ' ').slice(-180) : ''), rawTail: out.slice(-400) });
    };
    try {
      child = spawn(mp, ['-Scan', '-ScanType', '3', '-File', target, '-DisableRemediation'], { windowsHide: true });
    } catch (e) { return resolve({ status: 'error', exitCode: null, ms: 0, threats: [], message: '无法启动 Windows Defender：' + (e.message || String(e)) }); }
    child.stdout.on('data', d => { stdout += d.toString('utf8'); if (stdout.length > 30000) stdout = stdout.slice(-24000); });
    child.stderr.on('data', d => { stderr += d.toString('utf8'); if (stderr.length > 10000) stderr = stderr.slice(-8000); });
    const timer = setTimeout(() => { timedOut = true; try { child.kill(); } catch {} finish(null, 'timeout'); }, timeoutMs || 180000);
    child.on('error', e => { clearTimeout(timer); finish(null, e.message || String(e)); });
    child.on('close', code => { clearTimeout(timer); finish(code == null ? -1 : code, ''); });
  });
}

async function runDefender(engineInfo, targets, timeoutMs) {
  if (!engineInfo || !engineInfo.available) {
    return { engine: 'Windows Defender', status: 'unavailable', ms: 0, threats: [], message: (engineInfo && engineInfo.reason) || 'Windows Defender 不可用', targets: [] };
  }
  const out = { engine: 'Windows Defender', status: 'clean', ms: 0, threats: [], message: '', targets: [], path: engineInfo.path || '' };
  let clean = 0, threat = 0, unavailable = 0, errors = 0;
  for (const t of targets.slice(0, 20)) {
    const r = await runDefenderTarget(engineInfo.path, t.abs, timeoutMs || 180000);
    out.ms += r.ms;
    out.targets.push({ name: t.name, status: r.status, exitCode: r.exitCode, ms: r.ms, message: r.message });
    if (r.status === 'clean') clean++;
    else if (r.status === 'threat') { threat++; for (const n of r.threats) if (!out.threats.some(x => x.name === n)) out.threats.push({ name: n, target: t.name }); }
    else if (r.status === 'unavailable') { unavailable++; out.message = r.message; }
    else { errors++; out.message = r.message; }
  }
  if (threat > 0) { out.status = 'threat'; out.message = `Windows Defender 在本机扫描中报告 ${threat} 个目标存在威胁：${out.threats.map(x => x.name).slice(0, 6).join('、')}`; }
  else if (clean === out.targets.length && out.targets.length) { out.status = 'clean'; out.message = 'Windows Defender 已扫描全部目标，未发现威胁'; }
  else if (unavailable > 0 && clean === 0) { out.status = 'unavailable'; }
  else { out.status = 'error'; out.message = out.message || `Windows Defender 未能完成全部扫描（成功 ${clean} / 错误 ${errors} / 不可用 ${unavailable}）`; }
  return out;
}

function runClamTarget(bin, target, timeoutMs) {
  return new Promise(resolve => {
    const started = Date.now();
    let stdout = '', stderr = '', settled = false, timedOut = false;
    const finish = (code, errMsg) => {
      if (settled) return; settled = true;
      const out = (stdout + '\n' + stderr).trim();
      const ms = Date.now() - started;
      if (timedOut) return resolve({ status: 'error', exitCode: null, ms, threats: [], message: 'ClamAV 扫描超时' });
      const found = [];
      for (const line of out.split(/\r?\n/)) { if (/\bFOUND\b\s*$/i.test(line.trim())) { const mm = line.match(/:\s*([^:]+?)\s+FOUND\s*$/i); if (mm) found.push(mm[1].trim()); } }
      if (found.length) return resolve({ status: 'threat', exitCode: code, ms, threats: Array.from(new Set(found)).slice(0, 12), message: 'ClamAV 报告 ' + found.length + ' 项威胁', rawTail: out.slice(-400) });
      if (code === 0) return resolve({ status: 'clean', exitCode: 0, ms, threats: [], message: 'ClamAV 未发现威胁', rawTail: out.slice(-200) });
      return resolve({ status: 'error', exitCode: code, ms, threats: [], message: 'ClamAV 返回错误（退出码 ' + code + '）' + (errMsg ? '：' + errMsg : '') + (out ? '；' + out.replace(/\s+/g, ' ').slice(-180) : '') });
    };
    let child;
    try { child = spawn(bin, ['-r', '--no-summary', '--stdout', '--max-filesize=200M', '--max-scansize=500M', target], { windowsHide: true }); }
    catch (e) { return resolve({ status: 'error', exitCode: null, ms: 0, threats: [], message: '无法启动 ClamAV：' + (e.message || String(e)) }); }
    child.stdout.on('data', d => { stdout += d.toString('utf8'); if (stdout.length > 30000) stdout = stdout.slice(-24000); });
    child.stderr.on('data', d => { stderr += d.toString('utf8'); if (stderr.length > 10000) stderr = stderr.slice(-8000); });
    const timer = setTimeout(() => { timedOut = true; try { child.kill(); } catch {} finish(null, 'timeout'); }, timeoutMs || 180000);
    child.on('error', e => { clearTimeout(timer); finish(null, e.message || String(e)); });
    child.on('close', code => { clearTimeout(timer); finish(code == null ? -1 : code, ''); });
  });
}

async function runClamAV(engineInfo, targets, timeoutMs) {
  if (!engineInfo || !engineInfo.available) {
    return { engine: 'ClamAV', status: 'unavailable', ms: 0, threats: [], message: (engineInfo && engineInfo.reason) || '未安装 ClamAV', targets: [] };
  }
  const out = { engine: 'ClamAV', status: 'clean', ms: 0, threats: [], message: '', targets: [], path: engineInfo.path || '' };
  let clean = 0, threat = 0, errors = 0;
  for (const t of targets.slice(0, 20)) {
    const r = await runClamTarget(engineInfo.path, t.abs, timeoutMs || 180000);
    out.ms += r.ms;
    out.targets.push({ name: t.name, status: r.status, exitCode: r.exitCode, ms: r.ms, message: r.message });
    if (r.status === 'clean') clean++;
    else if (r.status === 'threat') { threat++; for (const n of r.threats) if (!out.threats.some(x => x.name === n)) out.threats.push({ name: n, target: t.name }); }
    else { errors++; out.message = r.message; }
  }
  if (threat > 0) { out.status = 'threat'; out.message = `ClamAV 在本机扫描中报告 ${threat} 个目标存在威胁：${out.threats.map(x => x.name).slice(0, 6).join('、')}`; }
  else if (clean === out.targets.length && out.targets.length) { out.status = 'clean'; out.message = 'ClamAV 已扫描全部目标，未发现威胁'; }
  else { out.status = 'error'; out.message = out.message || `ClamAV 未能完成全部扫描（成功 ${clean} / 错误 ${errors}）`; }
  return out;
}

/* ------------------------------------------------------------------ */
/* 文件枚举与哈希                                                       */
/* ------------------------------------------------------------------ */
const MAX_FILES = 800;
const MAX_TOTAL_BYTES = 800 * 1024 * 1024;
const MAX_HASH_FILE_BYTES = 160 * 1024 * 1024;
const MAX_TEXT_SCAN_BYTES = 256 * 1024;

function collectTargets(paths) {
  const targets = [];
  const seen = new Set();
  for (const p of paths || []) {
    const abs = normPath(p);
    if (!abs || seen.has(abs.toLowerCase ? abs.toLowerCase() : abs)) continue;
    if (!fileExists(abs)) continue;
    seen.add(abs.toLowerCase ? abs.toLowerCase() : abs);
    targets.push({ abs, name: path.basename(abs) });
  }
  return targets;
}

function walkFiles(targets) {
  const files = [];
  const errors = [];
  let totalBytes = 0, truncated = false;
  const pushFile = (abs, rootName, relBase) => {
    if (files.length >= MAX_FILES) { truncated = true; return; }
    let st; try { st = fs.lstatSync(abs); } catch (e) { errors.push({ path: abs, message: e.message }); return; }
    if (st.isSymbolicLink()) return;
    if (!st.isFile()) return;
    if (totalBytes + st.size > MAX_TOTAL_BYTES) { truncated = true; return; }
    totalBytes += st.size;
    const rel = relBase ? ((rootName ? rootName + '/' : '') + path.relative(relBase, abs).replace(/\\/g, '/')) : (rootName || path.basename(abs));
    files.push({ abs, rel, size: st.size, mtimeMs: st.mtimeMs || 0, ext: path.extname(abs).toLowerCase(), rootName: rootName || '' });
  };
  const walkDir = (dir, rootName, relBase, depth) => {
    if (depth > 14) { truncated = true; return; }
    let entries = []; try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { errors.push({ path: dir, message: e.message }); return; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      if (e.name === '.' || e.name === '..') continue;
      const abs = path.join(dir, e.name);
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) walkDir(abs, rootName, relBase, depth + 1);
      else if (e.isFile()) pushFile(abs, rootName, relBase);
      if (truncated && files.length >= MAX_FILES) break;
    }
  };
  for (const t of targets) {
    let st; try { st = fs.lstatSync(t.abs); } catch { continue; }
    if (st.isDirectory()) walkDir(t.abs, t.name, t.abs, 0);
    else if (st.isFile()) pushFile(t.abs, t.name, '');
  }
  return { files, errors, totalBytes, truncated };
}

function sha256File(abs) {
  return new Promise(resolve => {
    try {
      const h = crypto.createHash('sha256');
      const rs = fs.createReadStream(abs);
      rs.on('data', c => h.update(c));
      rs.on('end', () => resolve(h.digest('hex')));
      rs.on('error', () => resolve(''));
    } catch { resolve(''); }
  });
}

const PRIORITY_EXTS = new Set(['.exe', '.scr', '.com', '.pif', '.dll', '.asi', '.msi', '.bat', '.cmd', '.ps1', '.vbs', '.vbe', '.js', '.jse', '.wsf', '.wsh', '.hta', '.ahk', '.reg', '.jar', '.zip', '.rar', '.7z', '.lnk', '.sys', '.cpl']);

/* ------------------------------------------------------------------ */
/* 静态风险体检（不是杀毒引擎）                                         */
/* ------------------------------------------------------------------ */
const STATIC_RULES = [
  { id: 'ps-download-exec', severity: 'high', label: 'PowerShell 下载 / 解码执行', re: /powershell(?:\.exe)?[^\r\n]{0,120}(?:-enc(?:odedcommand)?\b|frombase64string|downloadstring|downloadfile|invoke-webrequest|\biex\b|invoke-expression|bypass)/i },
  { id: 'lolbin-download', severity: 'high', label: '系统工具下载或执行远程文件（certutil / bitsadmin / mshta）', re: /(?:certutil(?:\.exe)?\s+[^\r\n]{0,80}-urlcache|bitsadmin(?:\.exe)?\s+[^\r\n]{0,80}\/transfer|mshta(?:\.exe)?\s+["']?https?:\/\/)/i },
  { id: 'shadow-delete', severity: 'high', label: '删除卷影副本 / 关闭启动恢复 / 清空日志', re: /(?:vssadmin(?:\.exe)?\s+delete\s+shadows|bcdedit\s+[^\r\n]{0,60}recoveryenabled\s+no|wevtutil(?:\.exe)?\s+cl\b|cipher(?:\.exe)?\s+\/w)/i },
  { id: 'av-tamper', severity: 'high', label: '尝试关闭杀毒或为恶意路径添加排除', re: /(?:DisableRealtimeMonitoring|(?:Set|Add)-MpPreference[^\r\n]{0,100}Exclusion)/i },
  { id: 'base64-eval', severity: 'high', label: '脚本 Base64 动态执行', re: /(?:eval\s*\(\s*atob\s*\(|new\s+Function\s*\(\s*(?:atob|unescape|decodeURIComponent)\s*\()/i },
  { id: 'reg-run-key', severity: 'medium', label: '写入当前用户/系统自启动注册表项（Run）', re: /reg(?:\.exe)?\s+add[^\r\n]{0,140}CurrentVersion[\\/]+Run/i },
  { id: 'schtasks-create', severity: 'medium', label: '创建计划任务', re: /schtasks(?:\.exe)?\s+\/create\b/i },
  { id: 'startprocess-elevate', severity: 'medium', label: '提权启动进程（Start-Process -Verb RunAs）', re: /Start-Process[^\r\n]{0,100}-Verb\s+["']?RunAs/i },
  { id: 'shell-object', severity: 'medium', label: '脚本调用系统外壳 / 网络组件（WScript.Shell / WinHTTP 等）', re: /(?:wscript\.shell|shell\.application|adodb\.stream|winhttp\.winhttprequest|xmlhttp\.serverxmlhttp)/i },
  { id: 'downloadfile-cmd', severity: 'medium', label: '脚本内下载文件（DownloadFile / WebClient）', re: /(?:DownloadFile\s*\(|new-object\s+system\.net\.webclient|invoke-webrequest\s+-uri|curl(?:\.exe)?\s+[^\r\n]{0,60}-o\s+\S+\s+https?:\/\/)/i },
];
const URL_RULE = { id: 'remote-url', severity: 'info', label: '脚本 / 配置中出现远程 URL（可能只是正常下载或更新地址）', re: /https?:\/\/[^\s"'<>]{6,240}/i };

const TEXT_EXTS = new Set(['.txt', '.md', '.json', '.xml', '.ini', '.cfg', '.conf', '.yml', '.yaml', '.toml', '.log', '.csv', '.js', '.mjs', '.cjs', '.ts', '.jsx', '.tsx', '.html', '.htm', '.css', '.bat', '.cmd', '.ps1', '.psm1', '.vbs', '.vbe', '.wsf', '.wsh', '.hta', '.ahk', '.py', '.lua', '.sh', '.reg', '.inf', '.c', '.cpp', '.h', '.hpp', '.cs', '.java', '.ini', '.url', '.desktop', '.service']);
const RISK_EXT_KINDS = {
  executable: { exts: ['.exe', '.com', '.scr', '.msi', '.pif', '.dll', '.asi', '.sys', '.cpl', '.so', '.dylib'], label: '可执行 / 加载器', note: 'Mod 常包含 DLL/ASI 加载器，本身不等于病毒，但需要确认来源可靠' },
  script: { exts: ['.bat', '.cmd', '.ps1', '.vbs', '.vbe', '.js', '.jse', '.wsf', '.wsh', '.hta', '.ahk', '.reg', '.sh'], label: '脚本 / 注册表文件', note: '脚本可以执行系统命令，需重点检查内容与来源' },
  shortcut: { exts: ['.lnk', '.url'], label: '快捷方式', note: '快捷方式可能指向外部程序或带参数的命令' },
  archive: { exts: ['.zip', '.rar', '.7z', '.iso', '.img', '.cab', '.tar', '.gz'], label: '压缩包 / 镜像', note: '压缩包只做哈希与静态特征检查，内部文件未逐一展开' },
  macro: { exts: ['.docm', '.xlsm', '.pptm'], label: '带宏文档', note: '宏文档可包含自动执行的 VBA 代码' },
};
const EICAR_SIG = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

function isProbablyText(buf, ext) {
  if (TEXT_EXTS.has(ext)) return true;
  const n = Math.min(buf.length, 4096);
  if (!n) return false;
  let ctrl = 0;
  for (let i = 0; i < n; i++) { const b = buf[i]; if (b === 0) return false; if (b < 9 || (b > 13 && b < 32)) ctrl++; }
  return ctrl / n < 0.02;
}

async function staticAudit(files) {
  const riskyExts = [];
  const kindCounts = {};
  const hits = [];
  const ruleStats = {};
  let eicarFound = false;
  let scanTruncated = false;
  let textScanned = 0;
  const extCount = {};
  for (const f of files) extCount[f.ext || '(无扩展名)'] = (extCount[f.ext || '(无扩展名)'] || 0) + 1;

  for (const kind of Object.keys(RISK_EXT_KINDS)) {
    const meta = RISK_EXT_KINDS[kind];
    for (const ext of meta.exts) {
      const count = extCount[ext];
      if (count) {
        kindCounts[kind] = (kindCounts[kind] || 0) + count;
        riskyExts.push({ ext, count, kind, kindLabel: meta.label, note: meta.note, severity: kind === 'shortcut' || kind === 'script' ? 'medium' : kind === 'executable' ? 'info' : 'medium' });
      }
    }
  }
  // 双扩展名伪装：例如 readme.pdf.exe
  for (const f of files) {
    if (/\.(?:pdf|jpg|jpeg|png|gif|txt|docx?|xlsx?|pptx?|mp3|mp4|avi|mkv|zip|rar)\.(?:exe|scr|com|bat|cmd|vbs|vbe|js|jse|ps1|lnk|hta)$/i.test(path.basename(f.abs))) {
      hits.push({ ruleId: 'double-ext', label: '双扩展名伪装（例如 .pdf.exe）', severity: 'high', file: f.rel, line: 0, snippet: path.basename(f.abs) });
      ruleStats['double-ext'] = { label: '双扩展名伪装（例如 .pdf.exe）', severity: 'high', count: (ruleStats['double-ext'] && ruleStats['double-ext'].count || 0) + 1 };
    }
  }

  for (const f of files) {
    let fd;
    try {
      const st = fs.statSync(f.abs);
      const readLen = Math.min(st.size, MAX_TEXT_SCAN_BYTES);
      if (!readLen) continue;
      const buf = Buffer.allocUnsafe(readLen);
      fd = fs.openSync(f.abs, 'r');
      const n = fs.readSync(fd, buf, 0, readLen, 0);
      const data = n === readLen ? buf : buf.subarray(0, n);
      const latin = data.toString('latin1');
      if (latin.includes(EICAR_SIG) || latin.includes(EICAR_SIG.slice(0, 56))) {
        eicarFound = true;
        if (hits.length < 100) hits.push({ ruleId: 'eicar', label: '命中 EICAR 标准杀毒测试特征（用于验证查毒链路，不是真实病毒）', severity: 'high', file: f.rel, line: 0, snippet: EICAR_SIG.slice(0, 42) + '...' });
        ruleStats['eicar'] = { label: 'EICAR 标准杀毒测试特征', severity: 'high', count: (ruleStats['eicar']?.count || 0) + 1 };
      }
      if (!isProbablyText(data, f.ext)) continue;
      textScanned++;
      const text = data.toString('utf8');
      const lines = text.split(/\r?\n/);
      let perFileHits = 0;
      for (let i = 0; i < lines.length && i < 2500; i++) {
        const line = lines[i];
        if (line.length < 4) continue;
        for (const rule of STATIC_RULES.concat([URL_RULE])) {
          if (perFileHits >= 12 || hits.length >= 100) { scanTruncated = true; break; }
          if (!rule.re.test(line)) continue;
          if (rule.severity === 'info') {
            const cur = ruleStats[rule.id] || { label: rule.label, severity: 'info', count: 0 };
            if (cur.count >= 6) continue;
          }
          const idx = Math.max(0, line.search(rule.re));
          const snippet = line.slice(Math.max(0, idx - 30), idx + 150).trim().slice(0, 180);
          if (hits.length < 100) hits.push({ ruleId: rule.id, label: rule.label, severity: rule.severity, file: f.rel, line: i + 1, snippet });
          const cur = ruleStats[rule.id] || { label: rule.label, severity: rule.severity, count: 0 };
          cur.count++;
          ruleStats[rule.id] = cur;
          perFileHits++;
        }
      }
    } catch {} finally { if (fd != null) try { fs.closeSync(fd); } catch {} }
  }

  const high = Object.values(ruleStats).filter(x => x.severity === 'high').reduce((a, b) => a + b.count, 0);
  const medium = Object.values(ruleStats).filter(x => x.severity === 'medium').reduce((a, b) => a + b.count, 0);
  const info = Object.values(ruleStats).filter(x => x.severity === 'info').reduce((a, b) => a + b.count, 0);
  const suspicious = high > 0 || medium >= 2;
  return {
    kindCounts, riskyExts: riskyExts.sort((a, b) => b.count - a.count),
    hits: hits.slice(0, 100), hitsTruncated: scanTruncated || hits.length >= 100,
    rulesTriggered: Object.keys(ruleStats).map(k => ({ id: k, ...ruleStats[k] })).sort((a, b) => (b.severity === 'high') - (a.severity === 'high') || b.count - a.count),
    high, medium, info, eicarFound, suspicious, textScanned,
    disclaimer: '静态体检按文件扩展名与脚本文本特征做提示。',
  };
}

/* ------------------------------------------------------------------ */
/* 主扫描流程                                                           */
/* ------------------------------------------------------------------ */
const scanningKeys = new Set();

function fmtBytes(n) { n = Number(n) || 0; if (n >= 1073741824) return (n / 1073741824).toFixed(2) + ' GB'; if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB'; if (n >= 1024) return (n / 1024).toFixed(1) + ' KB'; return n + ' B'; }

async function scanMod(opts) {
  opts = opts || {};
  const gameId = String(opts.gameId || ''), modId = String(opts.modId || '');
  const key = gameId + ':' + modId;
  if (scanningKeys.has(key)) throw new Error('该 Mod 正在查毒中，请等待当前扫描完成');
  scanningKeys.add(key);
  const started = Date.now();
  try {
    const paths = (opts.paths || []).map(normPath).filter(Boolean);
    const targets = collectTargets(paths);
    if (!targets.length) throw new Error('未找到该 Mod 的本地文件（可能未安装、仅有目录记录，或路径不存在）');
    const status = await getStatus(true);
    const walked = walkFiles(targets);
    const files = walked.files;
    if (!files.length) throw new Error('Mod 路径存在，但没有可读取的文件' + (walked.errors.length ? '（' + walked.errors[0].message + '）' : ''));

    // 1) 文件哈希（供 VirusTotal 查询）
    let hashedBytes = 0;
    for (const f of files) {
      if (f.size > MAX_HASH_FILE_BYTES) { f.sha256 = ''; f.hashSkip = '超过 160 MB 未计算哈希'; continue; }
      if (hashedBytes + f.size > MAX_TOTAL_BYTES) { f.sha256 = ''; f.hashSkip = '本次哈希总量超过 800 MB 上限'; continue; }
      f.sha256 = await sha256File(f.abs);
      if (f.sha256) hashedBytes += f.size;
      else f.hashSkip = '读取失败';
    }

    // 2) 本机引擎（用户没装/被禁用时如实记录 unavailable）
    const [defenderResult, clamavResult] = await Promise.all([
      runDefender(status.defender, targets, 180000),
      runClamAV(status.clamav, targets, 180000),
    ]);

    // 3) VirusTotal 哈希查询（有 Key 时才请求；免费 Key 每个 Mod 最多请求 4 个未缓存哈希）
    const store = readStore();
    const vtKey = vtKeyFromSettings();
    const vt = {
      configured: !!vtKey, checked: 0, found: 0, unknown: 0, errors: 0, lookupAttempts: 0,
      cachedHits: 0, limit: 4, truncated: false, rateLimited: false,
      cleanFiles: [], unknownFiles: [], checks: [], detections: [], suspiciousDetections: [],
      engineResults: [], errorMessages: [], status: vtKey ? 'skipped' : 'not_configured',
    };
    if (vtKey) {
      const candidates = files.filter(f => f.sha256).slice().sort((a, b) => {
        const pa = PRIORITY_EXTS.has(a.ext) ? 0 : 1, pb = PRIORITY_EXTS.has(b.ext) ? 0 : 1;
        return pa - pb || (b.size - a.size);
      });
      for (const f of candidates) {
        const hasCached = !!(store.vt && store.vt[f.sha256] && store.vt[f.sha256].status !== 'error');
        if (!hasCached && vt.lookupAttempts >= vt.limit) { vt.truncated = true; continue; }
        if (!hasCached) { vt.lookupAttempts++; await new Promise(r => setTimeout(r, 250)); }
        const r = await vtLookupHash(f.sha256, vtKey, store);
        if (r.cached) vt.cachedHits++;
        if (r.rateLimited) {
          vt.rateLimited = true; vt.errors++; vt.errorMessages.push(r.error || '请求频率超限');
          vt.lookupAttempts = Math.max(vt.lookupAttempts, vt.limit); // 本次不再继续请求未缓存哈希
          continue;
        }
        if (r.status === 'error') { vt.errors++; vt.errorMessages.push(r.error || '查询失败'); continue; }
        if (!r.found) {
          vt.unknown++; vt.unknownFiles.push(f.rel);
          vt.checks.push({ file: f.rel, sha256: f.sha256, status: 'unknown', message: r.message || '未收录' });
          continue;
        }
        vt.checked++; vt.found++;
        vt.engineResults.push(r);
        if (r.malicious > 0 || r.suspicious > 0) {
          const det = { file: f.rel, sha256: f.sha256, webUrl: r.webUrl, malicious: r.malicious, suspicious: r.suspicious, undetected: r.undetected, detections: r.detections || [], lastAnalysisDate: r.lastAnalysisDate || '' };
          if (r.malicious > 0) vt.detections.push(det); else vt.suspiciousDetections.push(det);
          vt.checks.push({ file: f.rel, sha256: f.sha256, status: r.malicious > 0 ? 'threat' : 'suspicious', message: `${r.malicious} 个引擎判恶意 / ${r.suspicious} 个可疑 / ${r.undetected} 未检出`, webUrl: r.webUrl });
        } else {
          vt.cleanFiles.push(f.rel);
          vt.checks.push({ file: f.rel, sha256: f.sha256, status: 'clean', message: `VirusTotal 多引擎未检出（${r.undetected} 个未检出 / ${r.harmless || 0} 个判定无害）`, webUrl: r.webUrl });
        }
      }
      if (vt.detections.length) vt.status = 'threat';
      else if (vt.suspiciousDetections.length) vt.status = 'suspicious';
      else if (vt.checked > 0) {
        const hashedFiles = files.filter(f => f.sha256).length;
        const allEligibleCovered = vt.unknown === 0 && vt.errors === 0 && !vt.truncated && vt.checked === hashedFiles;
        vt.status = allEligibleCovered ? 'clean' : 'partial';
      } else vt.status = vt.errors ? 'error' : 'unknown';
    }
    if (vtKey) writeStore(store);

    // 4) 静态风险体检
    const audit = await staticAudit(files);

    // 5) 汇总真实引擎记录
    const engines = [
      { engine: 'Windows Defender', kind: 'local', available: status.defender.available, status: defenderResult.status, message: defenderResult.message || status.defender.reason || '', ms: defenderResult.ms || 0, threats: defenderResult.threats || [], targets: defenderResult.targets || [], availabilityReason: status.defender.reason || '' },
      { engine: 'ClamAV', kind: 'local', available: status.clamav.available, status: clamavResult.status, message: clamavResult.message || status.clamav.reason || '', ms: clamavResult.ms || 0, threats: clamavResult.threats || [], targets: clamavResult.targets || [], availabilityReason: status.clamav.reason || '' },
      { engine: 'VirusTotal', kind: 'online', available: !!vtKey, status: vt.status, message: '', ms: 0, threats: [], checks: vt.checks || [] },
    ];
    const threatItems = [];
    for (const e of [defenderResult, clamavResult]) {
      if (e.status === 'threat') for (const t of (e.threats || [])) threatItems.push({ source: e.engine, name: typeof t === 'string' ? t : t.name, target: typeof t === 'object' ? t.target : '' });
    }
    for (const d of vt.detections) {
      const top = (d.detections || []).slice(0, 4).map(x => x.engine + ': ' + x.result).join('；');
      threatItems.push({ source: 'VirusTotal', name: top || `VirusTotal ${d.malicious} 个引擎判定恶意`, target: d.file, webUrl: d.webUrl, malicious: d.malicious, totalEngines: d.malicious + (d.undetected || 0) });
    }
    const engineClean = defenderResult.status === 'clean' || clamavResult.status === 'clean' || vt.status === 'clean';
    const vtHasFindings = vt.checked > 0;
    let statusKey = 'no_engine';
    let statusLabel = '无引擎结论';
    let summary = '';
    const cleanEngines = [];
    if (defenderResult.status === 'clean') cleanEngines.push('Windows Defender 本机扫描');
    if (clamavResult.status === 'clean') cleanEngines.push('ClamAV 本机扫描');
    if (vt.status === 'clean') cleanEngines.push('VirusTotal 多引擎哈希库');

    if (threatItems.length) {
      statusKey = 'threat'; statusLabel = '发现威胁';
      summary = `检测到 ${threatItems.length} 项威胁结果：${threatItems.slice(0, 4).map(x => x.name).join('；')}。本工具不会自动删除文件，请先停用该 Mod 并谨慎启动游戏。`;
    } else if (audit.suspicious || vt.suspiciousDetections.length) {
      statusKey = 'suspicious'; statusLabel = '可疑特征';
      const bits = [];
      if (audit.suspicious) bits.push(`静态体检命中 ${audit.high} 项高危 / ${audit.medium} 项中危特征`);
      if (vt.suspiciousDetections.length) bits.push(`VirusTotal 有 ${vt.suspiciousDetections.length} 个文件被部分引擎标记为可疑`);
      summary = bits.join('；') + '。建议先停用该 Mod、核对来源并提交 VirusTotal 复核。';
    } else if (engineClean) {
      statusKey = 'clean'; statusLabel = '未发现威胁';
      const bits = [];
      if (cleanEngines.length) bits.push(cleanEngines.join(' + '));
      if (vt.status === 'partial' || vt.status === 'unknown') bits.push(`VirusTotal 已查 ${vt.found} 个哈希，${vt.unknown} 个未收录${vt.truncated ? '，因免费 API 限速仅查询部分文件' : ''}`);
      if (vt.errors) bits.push(`VirusTotal 有 ${vt.errors} 次查询失败`);
      summary = `${bits.join('；')}；静态体检未发现明显风险特征。新出现的变种可能尚未收录。`;
    } else if (vtHasFindings && (vt.status === 'partial' || vt.status === 'unknown')) {
      statusKey = 'partial'; statusLabel = '部分检测';
      summary = `VirusTotal 已查询 ${vt.checked} 个文件哈希，均未见恶意/可疑；${vt.unknown} 个文件未收录${vt.truncated ? '，且受免费 API 限速只查询了部分文件' : ''}，其余文件仅做静态体检${audit.eicarFound ? '' : '（未发现明显风险特征）'}。无本机杀毒引擎结论，不等于安全。`;
    } else {
      statusKey = 'no_engine'; statusLabel = '仅静态体检';
      const reasons = [];
      if (!status.defender.available) reasons.push('Windows Defender 未启用或不可用');
      if (!status.clamav.available) reasons.push('未安装 ClamAV');
      if (!vtKey) reasons.push('未配置 VirusTotal API Key');
      if (vt.errorMessages.length) reasons.push('VirusTotal 查询失败：' + vt.errorMessages.slice(0, 2).join('；'));
      summary = `没有执行杀毒引擎扫描（${reasons.join('、')}）；已做本地静态体检（${files.length} 个文件，${audit.suspicious ? '命中可疑特征' : '未发现明显风险特征'}）。请到设置填写 VirusTotal Key 或启用 Windows Defender 后重新查毒。`;
    }

    const result = {
      ok: true,
      gameId, modId, modName: opts.modName || '',
      status: statusKey, statusLabel, summary,
      scannedAt: new Date().toISOString(), durationMs: Date.now() - started,
      targets: targets.map(t => ({ name: t.name, path: t.abs, isDir: (() => { try { return fs.statSync(t.abs).isDirectory(); } catch { return false; } })() })),
      files: { total: files.length, hashed: files.filter(f => !!f.sha256).length, textScanned: audit.textScanned, totalBytes: walked.totalBytes, truncated: walked.truncated, walkErrors: walked.errors.slice(0, 5), oversizedSkipped: files.filter(f => f.hashSkip).length },
      engines, defender: defenderResult, clamav: clamavResult, vt,
      threatItems, staticAudit: audit,
      fileList: files.slice(0, 120).map(f => ({ rel: f.rel, size: f.size, sizeText: fmtBytes(f.size), ext: f.ext, sha256: f.sha256 || '', hashSkip: f.hashSkip || '' })),
      note: '本工具只做检测，不会自动删除、隔离或修改 Mod；静态特征提示不是病毒确诊。',
      version: '2.3.6',
    };
    result.statusTone = statusKey === 'threat' ? 'err' : statusKey === 'suspicious' ? 'warn' : statusKey === 'clean' ? 'ok' : statusKey === 'partial' ? 'info' : '';
    const store2 = readStore();
    store2.results = store2.results || {};
    store2.results[key] = result;
    writeStore(store2);
    return result;
  } finally {
    scanningKeys.delete(key);
  }
}

function getScanSummary(gameId, modId) {
  const r = getResult(gameId, modId);
  if (!r) return null;
  return { status: r.status, statusLabel: r.statusLabel, statusTone: r.statusTone || '', scannedAt: r.scannedAt, summary: r.summary, filesTotal: r.files && r.files.total || 0 };
}

module.exports = {
  configure, getStatus, getResult, getResults, getScanSummary, scanMod,
  staticAudit, vtLookupHash, testVtKey, parseVtAttributes, parseDefenderOutput,
  _internal: { walkFiles, collectTargets, STATIC_RULES, EICAR_SIG, parseDefenderOutput },
};