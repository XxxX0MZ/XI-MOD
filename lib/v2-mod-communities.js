'use strict';
/* 全球 Mod 社区目录（catalog/mod-communities.json）：中文 / 俄语 / 全球 / 日系 */
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, '..', 'catalog', 'mod-communities.json');
let cache = null;
function load() {
  if (cache) return cache;
  try { cache = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { cache = { version: 1, items: [] }; }
  if (!cache || !Array.isArray(cache.items)) cache = { version: 1, items: [] };
  return cache;
}
function list() { return load().items || []; }
function regions() {
  const map = {};
  for (const it of list()) {
    const r = it.region || 'global';
    if (!map[r]) map[r] = [];
    map[r].push(it);
  }
  return map;
}
module.exports = { FILE, load, list, regions };