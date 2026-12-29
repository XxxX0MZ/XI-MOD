#!/usr/bin/env node
/* XI MOD · 仓库基础检查（零依赖，GitHub Actions CI 与本地通用）
 * 1) 所有服务端 / 前端脚本语法检查
 * 2) package.json / lib/v2.js / public/v2.html 版本一致性
 * 3) 开源必需文件与内置 app-meta.json 格式
 */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const ROOT = path.resolve(__dirname, '..');
let failed = 0;
function ok(msg) { console.log('OK   ' + msg); }
function fail(msg) { failed++; console.error('FAIL ' + msg); }

function walk(dir, ext, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === '.git') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, ext, out);
    else if (ent.name.endsWith(ext)) out.push(full);
  }
  return out;
}

// 1) Syntax check
const targets = [
  path.join(ROOT, 'server.js'),
  path.join(ROOT, 'scripts', 'check.js'),
  ...walk(path.join(ROOT, 'lib'), '.js'),
  ...walk(path.join(ROOT, 'public'), '.js')
];
for (const file of targets) {
  const r = cp.spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status !== 0) fail('syntax ' + path.relative(ROOT, file) + ' :: ' + (r.stderr || '').trim());
}
if (!failed) ok(`syntax ${targets.length} js files`);

// 2) Version consistency
let pkg = null;
try {
  pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  ok('package.json ' + pkg.version);
} catch (e) { fail('package.json invalid: ' + e.message); }

const v2 = fs.readFileSync(path.join(ROOT, 'lib', 'v2.js'), 'utf8');
const m = v2.match(/V2_APP_VERSION\s*=\s*['"]([^'"]+)['"]/);
if (!m) fail('lib/v2.js missing V2_APP_VERSION');
else if (pkg && m[1] !== pkg.version) fail(`version mismatch: lib/v2.js=${m[1]} package.json=${pkg.version}`);
else ok('lib/v2.js V2_APP_VERSION ' + m[1]);

const srv = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
const sm = srv.match(/APP_VERSION\s*=\s*['"]([^'"]+)['"]/);
if (!sm) fail('server.js missing APP_VERSION');
else if (pkg && sm[1] !== pkg.version) fail(`version mismatch: server.js=${sm[1]} package.json=${pkg.version}`);
else ok('server.js APP_VERSION ' + sm[1]);

const html = fs.readFileSync(path.join(ROOT, 'public', 'v2.html'), 'utf8');
const tm = html.match(/<title>([^<]+)<\/title>/);
if (!tm) fail('public/v2.html missing <title>');
else if (tm[1].trim() !== 'XI MOD') fail(`public/v2.html <title> must be simplified to "XI MOD" (got ${tm[1].trim()})`);
else ok('public/v2.html title = ' + tm[1].trim());
const vq = html.match(/v2\.js\?v=(\d+\.\d+\.\d+\.\d+)/);
if (!vq) fail('public/v2.html missing versioned asset query');
else if (pkg && vq[1] !== pkg.version + '.0') fail(`version mismatch: public/v2.html assets=${vq[1]} package.json=${pkg.version}.0`);
else ok('public/v2.html assets ' + vq[1]);
const bvm = html.match(/id="brandVersion"[^>]*>([^<]+)</);
if (!bvm) fail('public/v2.html missing #brandVersion');
else if (pkg && bvm[1].trim() !== pkg.version) fail(`brand version mismatch: public/v2.html=${bvm[1].trim()} package.json=${pkg.version}`);
else ok('public/v2.html brandVersion ' + bvm[1].trim());

// 2.5) Launcher source version + required repo files
try {
  const cs = fs.readFileSync(path.join(ROOT, 'launcher', 'ViceModLauncher.cs'), 'utf8');
  const am = cs.match(/AppVersion\s*=\s*"([^"]+)"/);
  if (!am) fail('launcher/ViceModLauncher.cs missing AppVersion');
  else if (pkg && am[1] !== pkg.version) fail(`version mismatch: launcher/ViceModLauncher.cs=${am[1]} package.json=${pkg.version}`);
  else ok('launcher/ViceModLauncher.cs AppVersion ' + am[1]);
} catch (e) { fail('missing or unreadable launcher/ViceModLauncher.cs'); }

// 3) Required files + app-meta
for (const rel of ['server.js', 'LICENSE', '.gitignore', 'package.json', 'README.md', 'catalog/app-meta.json', 'scripts/build_release.py', 'scripts/build_launcher.ps1', 'launcher/ViceModLauncher.cs', 'launcher/README.md', 'XI MOD.exe', 'catalog/mod-translations.seed.json']) {
  if (!fs.existsSync(path.join(ROOT, rel))) fail('missing ' + rel);
}
// 3.5) Secret / local data directories must never be committed (they are ignored by .gitignore)
try {
  const gi = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  for (const pat of ['data/', '_dev/', 'dist/', 'runtime/', '.env']) {
    if (!gi.includes(pat)) fail('.gitignore missing exclusion: ' + pat);
  }
  if (!failed) ok('.gitignore excludes local data/secrets');
} catch { fail('missing .gitignore'); }
try {
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog', 'app-meta.json'), 'utf8'));
  const repo = String(meta.githubRepo || '').trim();
  if (repo && !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) fail('catalog/app-meta.json githubRepo invalid: ' + repo);
  else ok('catalog/app-meta.json githubRepo=' + (repo || '(empty · 由 Actions 发布时写入)'));
} catch (e) { fail('catalog/app-meta.json invalid: ' + e.message); }

// 3.6) Global mod community directory + nav label
try {
  const comm = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog', 'mod-communities.json'), 'utf8'));
  const arr = Array.isArray(comm.items) ? comm.items : [];
  const ids = new Set(arr.map(x => x && x.id).filter(Boolean));
  if (arr.length < 50) fail(`catalog/mod-communities.json only ${arr.length} entries (need >= 50)`);
  else if (ids.size !== arr.length) fail('catalog/mod-communities.json contains duplicate ids');
  else ok(`catalog/mod-communities.json ${arr.length} communities (${arr.filter(x => x.integrated).length} integrated)`);
} catch (e) { fail('catalog/mod-communities.json invalid: ' + e.message); }
if (!html.includes('>Mod 浏览<')) fail('public/v2.html nav label should be Mod 浏览');
else ok('public/v2.html nav label = Mod 浏览');

if (failed) { console.error(`\n${failed} check(s) failed`); process.exit(1); }
console.log('\nAll checks passed');