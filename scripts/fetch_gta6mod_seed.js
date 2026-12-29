#!/usr/bin/env node
/* 生成 gta6mod.cc 中文社区离线 seed（发布包内置，装上就能搜到） */
const fs = require('fs');
const G = require('../lib/v2-gta6mod');
(async () => {
  const r = await G.fetchList();
  const doc = {
    ok: true, version: 1, source: 'gta6mod.cc', fetchedAt: new Date().toISOString(),
    total: r.items.length, items: r.items,
  };
  fs.writeFileSync(G.SEED_FILE, JSON.stringify(doc), 'utf8');
  console.log(`gta6mod.seed.json written: ${r.items.length} items, ${(fs.statSync(G.SEED_FILE).size / 1024).toFixed(1)} KB`);
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
