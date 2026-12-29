'use strict';
const SEARCH_TRANS = require('./v2-search-translate');
/*
 * XI MOD 2.3.25 智能语义搜索（本地离线）
 * 不依赖外部 LLM：用本地意图词典把中文/英文口语需求扩展为站内可匹配的语义关键词，
 * 再叠加关键词加权排序、拼写容错与热度微调。结果与扩展词会由接口返回给界面展示。
 */

const STOP_PHRASES = [
  '帮我找', '帮我', '有没有', '推荐一下', '推荐', '想要', '想找', '找一下', '找一个', '找一些',
  '怎么', '如何', '什么', '哪个', '哪些', '可以', '能够', '好用', '最好', '比较好', '比较',
  '提升', '提高', '改善', '增强', '更强', '一点', '一些', '一个', '相关', '东西', '功能',
  'mod', 'mods', 'please', 'best', 'good', 'how', 'to', 'for', 'with', 'the', 'a', 'an', 'my', 'me', 'find', 'need', 'want',
  'gta6', 'gta vi', 'gta 6', 'gta', 'grand theft auto', 'grand theft auto vi', '侠盗猎车手', '罪恶都市',
  'cyberpunk 2077', 'cyberpunk', '赛博朋克', 'elden ring', 'elden', '艾尔登法环', '老头环', 'minecraft', '我的世界', '星露谷', '星露谷物语',
];
const STOP_SET = new Set(STOP_PHRASES);

const CONCEPTS = [
  {
    key: 'visuals', label: '画质 / 光影', groups: ['visuals'], tags: ['画质与光影', '纹理与模型', '天气与昼夜'],
    triggers: ['画质', '画面', '光影', '光追', '反射', '分辨率', '纹理', '材质', '模型', '贴图', '高清', '美化', '滤镜', '色调', 'reshade', 'graphics', 'graphic', 'visual', 'visuals', 'lighting', 'ray tracing', 'raytracing', 'reflection', 'reflections', 'texture', 'textures', 'retexture', '4k', '8k', 'photorealistic'],
    terms: ['graphics', 'graphic', 'visual', 'visuals', 'lighting', 'ray tracing', 'raytracing', 'reflection', 'reflections', 'reshade', 'texture', 'textures', 'retexture', '4k', '8k', 'photoreal', 'light', 'shadow', 'shadows', 'render', 'resolution', '画质', '光影', '反射', '纹理', '高清', '材质'],
    expandedLabel: ['graphics', 'visual', 'lighting', 'reflection', 'texture'],
  },
  {
    key: 'performance', label: '性能 / 帧数', groups: [], tags: ['性能优化'],
    triggers: ['帧数', '帧率', '卡顿', '掉帧', '流畅', '性能', '优化', '加速', '高帧', '低配', '帧生成', '超分', 'fps', 'stutter', 'performance', 'optimize', 'optimization', 'optimized', 'optimizing', 'boost', 'smooth', 'dlss', 'fsr', 'frame gen', 'upscal', 'upscale', 'upscaling', 'optiscaler'],
    terms: ['performance', 'fps', 'stutter', 'optimize', 'optimization', 'optimized', 'boost', 'dlss', 'fsr', 'frame generation', 'frame gen', 'upscal', 'upscaling', 'optiscaler', 'fps boost', 'low end', 'smooth', 'latency', '优化', '帧数', '帧生成', '性能', '流畅', '卡顿'],
    expandedLabel: ['performance', 'fps', 'dlss', 'optiscaler', 'optimization'],
  },
  {
    key: 'phone', label: '手机 / Phone', groups: [], tags: ['手机 / UI', '手机 App'],
    triggers: ['手机', '电话', 'phone', 'phone-kit', 'phonekit', 'mobile', 'android', 'ios', 'iphone', 'ifruit'],
    terms: ['phone', 'phone-kit', 'phonekit', 'mobile', 'android', 'iphone', 'ios', 'app', 'smartphone', '手机', '桌面', '图标'],
    expandedLabel: ['phone', 'phone-kit', 'mobile', 'app'],
  },
  {
    key: 'vehicle', label: '载具 / 车辆', groups: [], tags: ['载具'],
    triggers: ['载具', '车辆', '汽车', '车', '摩托', '摩托車', '跑车', '卡车', '飞机', '直升机', '船', '漂移', '竞速', '驾驶', 'vehicle', 'vehicles', 'car', 'cars', 'bike', 'bikes', 'motorcycle', 'motorcycles', 'drift', 'driving', 'racing', 'boat', 'boats', 'helicopter', 'aircraft', 'plane', 'planes', 'tuning'],
    terms: ['vehicle', 'vehicles', 'car', 'cars', 'bike', 'motorcycle', 'drift', 'racing', 'drive', 'driving', 'tuning', 'boat', 'helicopter', 'aircraft', 'plane', 'traffic', 'vehicle', '载具', '车辆', '汽车', '摩托', '漂移', '驾驶'],
    expandedLabel: ['vehicle', 'car', 'motorcycle', 'driving'],
  },
  {
    key: 'save', label: '存档 / 管理', groups: [], tags: ['存档管理'],
    triggers: ['存档', '存盘', '备份', '保存', 'save', 'saves', 'backup', 'savegame', 'save editor', 'save manager'],
    terms: ['save', 'saves', 'savegame', 'save game', 'backup', 'backups', 'save editor', 'save manager', 'save rescue', '存档', '备份'],
    expandedLabel: ['save', 'backup', 'save editor'],
  },
  {
    key: 'weapon', label: '武器 / 装备', groups: ['characters'], tags: ['武器'],
    triggers: ['武器', '枪', '枪械', '步枪', '手枪', '狙击枪', '刀', '剑', '太刀', '弓箭', '装备', 'weapon', 'weapons', 'gun', 'guns', 'rifle', 'pistol', 'sword', 'katana', 'knife', 'armor', 'armour', 'equipment'],
    terms: ['weapon', 'weapons', 'gun', 'guns', 'rifle', 'pistol', 'sword', 'katana', 'knife', 'armor', 'armour', 'equipment', '武器', '枪械', '刀剑'],
    expandedLabel: ['weapon', 'gun', 'rifle', 'katana'],
  },
  {
    key: 'character', label: '角色 / 外观', groups: ['characters'], tags: ['角色 / 同伴', '服装 / 外观'],
    triggers: ['角色', '人物', '主角', '同伴', '队友', '随从', 'npc', '外观', '皮肤', '服装', '衣服', '穿搭', '发型', '妆容', '纹身', 'character', 'characters', 'npc', 'skin', 'skins', 'outfit', 'outfits', 'clothing', 'clothes', 'appearance', 'hair', 'tattoo', 'wardrobe', 'follower', 'companion'],
    terms: ['character', 'characters', 'npc', 'skin', 'skins', 'outfit', 'outfits', 'clothing', 'clothes', 'appearance', 'hair', 'tattoo', 'wardrobe', 'follower', 'companion', 'body', 'face', '角色', '外观', '服装', '皮肤', '发型'],
    expandedLabel: ['character', 'outfit', 'skin', 'appearance'],
  },
  {
    key: 'map', label: '地图 / 场景', groups: [], tags: ['地图与场景'],
    triggers: ['地图', '小地图', '场景', '地点', '位置', '区域', '副本', '关卡', '建筑', 'map', 'maps', 'minimap', 'location', 'locations', 'marker', 'markers', 'waypoint'],
    terms: ['map', 'maps', 'minimap', 'marker', 'markers', 'waypoint', 'waypoints', 'location', 'locations', 'building', 'interior', 'exterior', '地图', '小地图', '场景', '地点', '位置', '区域'],
    expandedLabel: ['map', 'minimap', 'marker', 'location'],
  },
  {
    key: 'tracker', label: '追踪 / 雷达', groups: [], tags: [],
    triggers: ['追踪', '跟踪', '标记', '雷达', '定位', '探测', 'tracker', 'tracking', 'trace', 'radar', 'marker', 'markers', 'waypoint'],
    terms: ['tracker', 'tracking', 'trace', 'radar', 'marker', 'markers', 'waypoint', 'waypoints', 'locator', '追踪', '跟踪', '标记', '雷达', '定位'],
    expandedLabel: ['tracker', 'tracking', 'radar', 'waypoint'],
  },
  {
    key: 'adult', label: '18+ / 成人内容', groups: [], tags: [],
    triggers: ['18+', '18', '成人', '涩涩', '色色', '绅士', 'nsfw', 'adult', 'sex', 'sexual', 'erotic', 'ostim', 'r18', '18禁', '黄', '搞黄'],
    terms: ['nsfw', 'adult', '18+', 'ostim', 'sex', 'sexual', 'erotic', 'r18', 'nude', 'naked', 'intimate', '成人', '涩涩', '绅士'],
    expandedLabel: ['nsfw', 'adult', '18+', 'ostim'],
  },
  {
    key: 'interface', label: '界面 / 汉化', groups: ['interface'], tags: ['HUD / 菜单', '翻译 / 本地化', '按键与输入'],
    triggers: ['界面', '菜单', 'hud', 'ui', '字体', '字幕', '翻译', '汉化', '中文', '本地化', '按键', '键位', '手柄', '控制器', 'font', 'menu', 'interface', 'translation', 'chinese', 'localization', 'localisation', 'keybind', 'controller', 'gamepad'],
    terms: ['hud', 'ui', 'interface', 'menu', 'font', 'subtitle', 'subtitles', 'translation', 'chinese', 'localization', 'localisation', 'zh', 'keybind', 'keybinds', 'controller', 'gamepad', '界面', '菜单', '字体', '汉化', '翻译', '中文', '按键', '手柄'],
    expandedLabel: ['ui', 'hud', 'font', 'translation', 'chinese'],
  },
  {
    key: 'weather', label: '天气 / 昼夜', groups: ['visuals'], tags: ['天气与昼夜'],
    triggers: ['天气', '雨', '下雨', '雨天', '暴雨', '雷雨', '雪', '雾', '昼夜', '夜晚', '夜景', '白天', '时间', 'weather', 'rain', 'rainy', 'storm', 'snow', 'fog', 'night', 'nighttime', 'day cycle', 'time of day', 'day night'],
    terms: ['weather', 'rain', 'rainy', 'storm', 'snow', 'fog', 'night', 'nighttime', 'day', 'daycycle', 'day cycle', 'time of day', 'sky', 'cloud', 'clouds', 'sunset', '天气', '下雨', '雨天', '昼夜', '夜晚', '夜景'],
    expandedLabel: ['weather', 'rain', 'night', 'day cycle', 'sky'],
  },
  {
    key: 'audio', label: '音效 / 音乐', groups: ['visuals'], tags: ['音效与音乐'],
    triggers: ['音效', '音乐', '配音', '语音', '电台', '声音', 'audio', 'sound', 'sounds', 'music', 'radio', 'voice', 'voices', 'voiceline', 'soundtrack'],
    terms: ['audio', 'sound', 'sounds', 'music', 'radio', 'voice', 'voices', 'voiceline', 'voicelines', 'soundtrack', 'sfx', '音效', '音乐', '配音', '语音', '电台'],
    expandedLabel: ['audio', 'sound', 'music', 'radio', 'voice'],
  },
  {
    key: 'gameplay', label: '玩法 / 难度', groups: ['gameplay'], tags: ['难度与平衡', '战斗与弹反'],
    triggers: ['玩法', '难度', '战斗', '平衡', '硬核', '简单模式', '经济', '商店', '经营', '生存', '建造', '制作', 'gameplay', 'difficulty', 'combat', 'balance', 'hardcore', 'easy mode', 'economy', 'survival', 'craft', 'crafting', 'build'],
    terms: ['gameplay', 'difficulty', 'combat', 'balance', 'hardcore', 'economy', 'survival', 'craft', 'crafting', 'build', 'parry', 'dodge', 'boss', '玩法', '难度', '战斗', '平衡', '生存', '建造'],
    expandedLabel: ['gameplay', 'difficulty', 'combat', 'survival'],
  },
  {
    key: 'quest', label: '任务 / 剧情', groups: ['content'], tags: ['任务与剧情', '大型扩展'],
    triggers: ['任务', '剧情', '支线', '主线', '对话', '故事', '扩展', '新内容', '重制', 'quest', 'quests', 'mission', 'missions', 'story', 'dialogue', 'narrative', 'expansion', 'overhaul', 'new content'],
    terms: ['quest', 'quests', 'mission', 'missions', 'story', 'dialogue', 'narrative', 'cutscene', 'expansion', 'overhaul', 'new content', '任务', '剧情', '支线', '对话', '扩展'],
    expandedLabel: ['quest', 'mission', 'story', 'expansion'],
  },
  {
    key: 'tools', label: '工具 / 修改器', groups: ['tools'], tags: ['框架 / 加载器', '修改器', '实用工具'],
    triggers: ['工具', '管理器', '框架', '加载器', '修改器', '作弊', 'trainer', 'cheat', 'mod menu', 'mod manager', 'framework', 'loader', 'tool', 'tools', 'utility', 'script'],
    terms: ['tool', 'tools', 'manager', 'framework', 'loader', 'trainer', 'cheat', 'mod menu', 'mod manager', 'utility', 'script', 'scripts', '工具', '管理器', '框架', '加载器', '修改器'],
    expandedLabel: ['tool', 'manager', 'framework', 'trainer', 'loader'],
  },
  {
    key: 'fix', label: '修复 / 兼容', groups: ['fixes'], tags: ['Bug 修复'],
    triggers: ['修复', '补丁', '崩溃', '闪退', '兼容', '错误', 'bug', 'fix', 'fixes', 'patch', 'crash', 'compatibility'],
    terms: ['bug', 'fix', 'fixes', 'patched', 'patch', 'crash', 'compatibility', 'compatible', 'hotfix', '修复', '补丁', '崩溃', '兼容'],
    expandedLabel: ['fix', 'patch', 'crash', 'compatibility'],
  },
];

function basicLower(s) {
  return String(s || '').toLowerCase().normalize('NFKC').replace(/\s+/g, ' ').trim();
}
function compact(s) {
  return basicLower(s).replace(/&[a-z0-9#]+;/gi, ' ').replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '');
}
function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function hasTrigger(text, trigger) {
  const t = basicLower(trigger);
  if (!t) return false;
  if (/^[a-z0-9][a-z0-9\s\-]*$/.test(t)) {
    return new RegExp('(^|[^a-z0-9])' + escapeRe(t).replace(/\s+/g, '\\s+') + '([^a-z0-9]|$)').test(text);
  }
  return text.includes(t);
}
function removeTrigger(text, trigger) {
  const t = basicLower(trigger);
  if (!t) return text;
  if (/^[a-z0-9][a-z0-9\s\-]*$/.test(t)) {
    return text.replace(new RegExp('(^|[^a-z0-9])' + escapeRe(t).replace(/\s+/g, '\\s+') + '([^a-z0-9]|$)', 'g'), ' ');
  }
  return text.split(t).join(' ');
}

function analyzeQuery(rawQ, opts) {
  opts = opts || {};
  const q = String(rawQ || '').trim();
  if (!q) return { active: false, q: '', compact: '', direct: [], concepts: [], expanded: [], summary: '', adultIntent: false, relaxed: false };
  const text = basicLower(q);
  // “18+”里加号在紧凑匹配里会被去掉，单独按原始查询识别成人意图
  const adultTrigger = /(^|[^a-z0-9])(nsfw|adult|r18|18\s*禁|ostim)([^a-z0-9]|$)|18\s*\+|成人|涩涩|色色|绅士|搞黄/.test(text);
  let remaining = ' ' + text + ' ';
  const concepts = [];
  for (const c of CONCEPTS) {
    let hit = c.key === 'adult' ? adultTrigger : c.triggers.some(t => hasTrigger(text, t));
    if (!hit) continue;
    concepts.push(c);
    for (const t of c.triggers) remaining = removeTrigger(remaining, t);
  }
  // 去掉停用词，提取真正的限定词
  for (const sw of STOP_PHRASES) remaining = removeTrigger(remaining, sw);
  let parts = remaining.split(/[^a-z0-9\u4e00-\u9fa5]+/).map(x => x.trim()).filter(Boolean);
  // 连续中文块拆成整词 + 2 字切片，支持“打不开地图”这类自然表达里保留有效词
  const direct = [];
  for (const p of parts) {
    if (STOP_SET.has(p)) continue;
    if (/^[a-z0-9]+$/.test(p)) {
      if (p.length >= 2 || /\d/.test(p)) direct.push({ text: p, fuzzy: p.length >= 4, alts: (typeof SEARCH_TRANS.expandSynonyms === 'function' ? SEARCH_TRANS.expandSynonyms(p) : [p]) });
    } else if (/^[\u4e00-\u9fa5]+$/.test(p)) {
      if (p.length >= 2) direct.push({ text: p, fuzzy: false });
    } else if (p.length >= 2) {
      p.split(/[\u4e00-\u9fa5]/).filter(x => x.length >= 2).forEach(x => direct.push({ text: x, fuzzy: false }));
    }
  }
  // 去重
  const seen = new Set(); const directUniq = [];
  direct.forEach(t => { if (!seen.has(t.text)) { seen.add(t.text); directUniq.push(t); } });

  const expanded = [];
  concepts.forEach(c => (c.expandedLabel || []).slice(0, 6).forEach(t => { if (!expanded.includes(t)) expanded.push(t); }));
  const labels = concepts.map(c => c.label);
  let summary = '';
  if (labels.length) summary = `智能语义：${labels.join(' + ')}${expanded.length ? ' → ' + expanded.slice(0, 5).join(' / ') : ''}`;
  else if (directUniq.some(t => t.fuzzy)) summary = `智能匹配：支持拼写容错`;
  else if (directUniq.length) summary = `关键词匹配：${directUniq.map(t => t.text).slice(0, 4).join(' + ')}`;

  return {
    active: true, q, text, compact: compact(q),
    direct: directUniq, concepts, expanded, summary,
    adultIntent: concepts.some(c => c.key === 'adult'),
    relaxed: !!opts.relaxed,
  };
}

function levenshtein(a, b, max) {
  if (a === b) return 0;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  let prev = new Array(lb + 1); for (let j = 0; j <= lb; j++) prev[j] = j;
  for (let i = 1; i <= la; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= lb; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      cur[j] = v; if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[lb];
}
function fuzzyFieldScore(word, fieldText, words, weight) {
  if (!word || !fieldText) return 0;
  for (const w of words) {
    if (!w || Math.abs(w.length - word.length) > (word.length >= 8 ? 2 : 1)) continue;
    const max = word.length >= 8 ? 2 : 1;
    if (levenshtein(w, word, max) <= max) return weight;
  }
  return 0;
}

/* 预计算文档索引：rawItem 原始条目，annotated 可选的已分类行（带 catGroup/catTags） */
function prepareDoc(it, annotated) {
  const src = annotated || it || {};
  const title = basicLower(src.title || src.name || '');
  const tagsArr = Array.isArray(src.catTags) ? src.catTags : (Array.isArray(src.tags) ? src.tags : []);
  const summary = basicLower(src.summary || src.rawDescription || src.summaryClean || '');
  const author = basicLower(src.author || src.owner || '');
  const tags = tagsArr.join(' ').toLowerCase();
  const cat = basicLower(`${src.category || ''} ${src.section || ''} ${src.catGroupLabel || ''}`);
  const ids = basicLower(`${src.id || ''} ${src.repo || ''} ${src.source || ''}`);
  const titleWords = title.split(/[^a-z0-9]+/).filter(w => w.length >= 3).slice(0, 14);
  const tagWords = tags.split(/[^a-z0-9]+/).filter(w => w.length >= 3).slice(0, 16);
  return {
    title, titleCompact: compact(title), titleWords,
    tags, tagsCompact: compact(tags), tagWords,
    summary, summaryCompact: compact(summary),
    author, authorCompact: compact(author),
    cat, catCompact: compact(cat), ids, idsCompact: compact(ids),
    catGroup: src.catGroup || '', catTags: tagsArr,
    adult: src.adult === true || src.adultContent === true,
    downloads: Number(src.downloads) || 0, stars: Number(src.stars) || 0,
  };
}

function directTokenScore(token, doc, fuzzy) {
  const t = token.text || token;
  let best = 0;
  // 同义词备选：infinite/ammo 与 unlimited/bullet 等互为容错
  const alts = Array.isArray(token.alts) && token.alts.length ? token.alts : null;
  if (alts && alts.length > 1) {
    for (const alt of alts) {
      if (alt === t) continue;
      const altText = String(alt).replace(/[^a-z0-9]+/g, '');
      if (!altText || altText === t) continue;
      const probe = { text: altText, alts: null };
      const s = directTokenScore(probe, doc, false) * 0.92;
      if (s > best) best = s;
    }
    if (best > 0) return best;
  }
  if (doc.titleCompact.includes(t)) {
    best = Math.max(best, (doc.titleCompact === t ? 110 : (doc.titleCompact.startsWith(t) ? 88 : 66)));
  }
  if (doc.tagsCompact.includes(t)) best = Math.max(best, 42);
  if (doc.authorCompact.includes(t)) best = Math.max(best, 22);
  if (doc.summaryCompact.includes(t)) best = Math.max(best, 14);
  if (doc.idsCompact.includes(t)) best = Math.max(best, 10);
  if (!best && fuzzy && t.length >= 4 && /^[a-z0-9]+$/.test(t)) {
    best = Math.max(best,
      fuzzyFieldScore(t, doc.title, doc.titleWords, 26),
      fuzzyFieldScore(t, doc.tags, doc.tagWords, 18),
      fuzzyFieldScore(t, doc.summary, doc.summary.slice(0, 600).split(/[^a-z0-9]+/).filter(w => w.length >= 3).slice(0, 40), 6)
    );
  }
  return best;
}

function conceptScore(c, doc) {
  let best = 0;
  if (c.key === 'adult' && doc.adult) best = 75;
  if (c.groups && c.groups.includes(doc.catGroup)) best = Math.max(best, 18);
  if (c.tags && c.tags.some(t => doc.catTags.includes(t))) best = Math.max(best, 26);
  for (const term of c.terms) {
    const tc = compact(term);
    if (!tc || tc.length < 2) continue;
    const small = tc.length <= 3;
    if (doc.titleCompact.includes(tc)) {
      const w = doc.titleCompact === tc ? 82 : (doc.titleCompact.startsWith(tc) ? 72 : 54);
      best = Math.max(best, small ? Math.min(w, 44) : w);
    }
    if (doc.tagsCompact.includes(tc)) best = Math.max(best, small ? 22 : 36);
    if (doc.catCompact.includes(tc)) best = Math.max(best, small ? 12 : 16);
    if (doc.summaryCompact.includes(tc)) best = Math.max(best, small ? 5 : 10);
  }
  return best;
}

/*
 * 返回 0 表示不匹配；正数为相关度分数。
 * 规则：限定词必须全部命中（支持拼写容错）；语义意图至少命中一个；纯限定词/纯意图均可。
 */
function scoreDoc(doc, analysis) {
  if (!analysis || !analysis.active) return 1;
  let score = 0;
  let any = false;
  const whole = analysis.compact;
  if (whole && whole.length >= 2) {
    if (doc.titleCompact === whole) { score += 180; any = true; }
    else if (doc.titleCompact.includes(whole)) { score += 95; any = true; }
    else if (doc.tagsCompact.includes(whole)) { score += 55; any = true; }
    else if (doc.summaryCompact.includes(whole)) { score += 22; any = true; }
  }
  let directMatched = 0;
  for (const token of analysis.direct) {
    const s = directTokenScore(token, doc, token.fuzzy);
    if (s > 0) { directMatched++; score += s; any = true; }
    else if (!analysis.relaxed) return 0;
  }
  if (analysis.direct.length && analysis.relaxed) {
    // 机器翻译可能有噪声词：翻完的查询允许命中过半关键词即算匹配，但仍需命中至少一个
    const need = Math.max(1, Math.ceil(analysis.direct.length * 0.5));
    if (directMatched < need) return 0;
  }
  if (analysis.concepts.length) {
    let matchedConcepts = 0;
    for (const c of analysis.concepts) {
      const s = conceptScore(c, doc);
      if (s > 0) { matchedConcepts++; score += s; any = true; }
    }
    if (!matchedConcepts) { if (!analysis.relaxed || !directMatched) return 0; }
    else score += (matchedConcepts - 1) * 55;
  }
  if (!any) return 0;
  // 热度只做同relevant度微调，不能压过文本匹配
  score += Math.min(10, Math.log10(doc.downloads + 10) * 1.8 + Math.log10(doc.stars + 5) * 1.2);
  return score;
}

module.exports = { analyzeQuery, prepareDoc, scoreDoc, compact, basicLower, CONCEPTS, levenshtein };