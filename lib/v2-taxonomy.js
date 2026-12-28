'use strict';
/*
 * 全游戏 Mod 分类体系（参考 Nexus Mods 的“主分类 + 标签”信息层级，不照搬其界面/文案）
 * 目的：所有库内游戏使用同一套可比较的主分类，各游戏再保留自己的细分标签。
 */

const GROUPS = [
  { key: 'gameplay', label: '玩法与机制', short: '玩法', desc: '战斗手感、难度平衡、任务规则、经济与玩法模式' },
  { key: 'characters', label: '角色与装备', short: '角色', desc: '角色与同伴、服装外观、武器、护甲与动作' },
  { key: 'world', label: '世界与载具', short: '世界', desc: '地图场景、环境天气、载具、建筑与道具' },
  { key: 'visuals', label: '画面与音频', short: '画面', desc: '画质光影、纹理模型、特效动画、音效与音乐' },
  { key: 'interface', label: '界面与本地化', short: '界面', desc: 'HUD 菜单、字体、翻译、按键与辅助功能' },
  { key: 'tools', label: '工具与框架', short: '工具', desc: 'Mod 加载器与框架、管理器、修改器、存档工具' },
  { key: 'fixes', label: '修复与优化', short: '修复', desc: 'Bug 修复、版本兼容、冲突处理与性能优化' },
  { key: 'content', label: '内容扩展', short: '扩展', desc: '大型扩展、新任务/区域、整合包与完整重制' },
];
const GROUP_BY_KEY = Object.fromEntries(GROUPS.map(g => [g.key, g]));

/* 标签词典：[显示标签, 正则] —— 用于从标题 / 简介 / 来源分类中抽出可点击的细分标签 */
const TAGS = [
  ['存档管理', /save\s*rescue|save\s*manager|save\s*edit|save\s*game|存档|备份|后悔药/i],
  ['框架 / 加载器', /\bframework\b|\bloader\b|\bmod\s*api\b|\bfabric\b|\bforge\b|\bneoforge\b|\bquilt\b|\bsteamodded\b|phone-?kit|\bmod[-_\s]*manager\b|加载器|框架/i],
  ['修改器', /\btrainer(s)?\b|\bcheat(s|er)?\b|\bmod\s*menu\b|修改器|作弊|修改工具/i],
  ['性能优化', /\bperformance\b|\bfps\b|frame\s*gen|\bstutter\b|\bupscal(e|ing|er)\b|\bdlss\b|\bfsr\b|optiscaler|\boptimiz(e|ed|ation)\b|优化|帧数|帧生成/i],
  ['Bug 修复', /\bbug\s*fix(es)?\b|\bfix(es|ed)?\s+.*\bcrash|\bcrash\s*fix\b|\bpatch(es)?\b|\bfix(es)?\b|修复|补丁|兼容/i],
  ['画质与光影', /ray\s*trac(e|ing)|\breshade\b|\blighting\b|\bphotoreal(istic)?\b|\bgraphics?\b|\bvisuals?\b|光影|光追|画质|色调/i],
  ['纹理与模型', /\btexture(s)?\b|\b[48]k\b|\bretexture(s|d)?\b|\bmesh(es)?\b|\bmodel\s*replace(ment)?\b|纹理|材质|模型|贴图|高清/i],
  ['天气与昼夜', /\bweather\b|\brain(y|fall)?\b|\bstorm(s|y)?\b|\bnight(time)?\b|\bday\s*cycle\b|\btime\s*of\s*day\b|天气|降雨|下雨|雨天|昼夜|夜景/i],
  ['载具', /\bvehicle(s)?\b|\bcars?\b|\bbikes?\b|\bmotorcycle(s)?\b|\bboat(s)?\b|\bhelicopter(s)?\b|\baircraft\b|\bdrift(ing)?\b|\bracing\b|\btuning\b|\bflight\b|\bplanes?\b|\bflying\b|载具|车辆|汽车|摩托|漂移|竞速/i],
  ['武器', /\bweapon(s)?\b|\bguns?\b|\bswords?\b|\bkatana(s)?\b|\brifles?\b|\bpistols?\b|武器|枪械|枪|刀剑|太刀|长刀|剑|弓/i],
  ['服装 / 外观', /\boutfit(s)?\b|\bclothing\b|\bcostumes?\b|\bskins?\b|\bhair(st|cut)?\b|\bmakeup\b|\btattoo(s)?\b|\bwardrobe\b|服装|穿搭|外观|皮肤|发型|妆容|纹身/i],
  ['角色 / 同伴', /\bcompanion(s)?\b|\bfollower(s)?\b|\bnpcs?\b|\bcharacters?\b|\bportrait(s)?\b|角色|同伴|队友|随从|人物/i],
  ['地图与场景', /\bmaps?\b|\blocation(s)?\b|\bworld\s*edit(or)?\b|\barena(s)?\b|\bdungeon(s)?\b|\blevel\s*design\b|地图|场景|副本|关卡|建筑/i],
  ['任务与剧情', /\bquests?\b|\bmissions?\b|\bstory\b|\bdialogue(s)?\b|\bnarrative\b|\bcutscenes?\b|任务|剧情|支线|对话/i],
  ['难度与平衡', /\bdifficulty\b|\bhardcore\b|\bbalance\b|\brebalanc(e|ed)\b|\beasy\s*mode\b|难度|平衡|硬核/i],
  ['战斗与弹反', /\bcombat\b|\bparry\b|\bdodge\b|\bboss(es)?\b|\benem(y|ies)\b|战斗|弹反|闪避|敌人|Boss/i],
  ['经济与经营', /\beconomy\b|\bshop(s|ping)?\b|\brent\s*mod\b|\bheist(s)?\b|\bbank(ing)?\b|\bbusiness(es)?\b|\bdealership\b|\bodometer\b|经营|商店|经济|租房/i],
  ['生存与建造', /\bsurvival\b|\bcraft(ing)?\b|\bcrafts?\b|\bbuild\s*mode\b|\bhunger\b|生存|建造|制作/i],
  ['音效与音乐', /\baudio\b|\bsounds?\b|\bmusic\b|\bvoices?\b|\bvoicelines?\b|\bradio\b|\bsoundtrack\b|配乐|音效|音乐|配音|电台|语音/i],
  ['HUD / 菜单', /\bhud\b|\bui\b|\binterface\b|\bmenus?\b|\binventory\b|\bmap\s*icon(s)?\b|界面|菜单|背包|雷达|图标/i],
  ['翻译 / 本地化', /\btranslation\b|\blocaliz(e|ed|ation)\b|\bchinese\s*font\b|汉化|翻译|中文字体/i],
  ['按键与输入', /\bcontroller(s)?\b|\bgamepad(s)?\b|\bkeybind(s|ing)?\b|\binput\b|\bsteam\s*deck\b|\bds5\b|\bdualsense\b|按键|手柄|键位|输入/i],
  ['镜头与摄影', /\bcameras?\b|\bphoto\s*mode\b|\bfov\b|镜头|视角|摄影|拍照/i],
  ['多人 / 联机', /\bmultiplayer\b|\bco-?op\b|\bonline\b|\bsplit.?screen\b|联机|多人|合作/i],
  ['新内容', /new\s+(weapon|vehicle|mission|map|quest|character|enemy|boss|area|mode)s?|adds?\s+\d+|新武器|新载具|新任务|新地图|新角色|新增/i],
  ['大型扩展', /\boverhaul\b|\btotal\s*conversion\b|\bexpansion\b|\brevamp\b|\brework\b|大型|重制|扩展包/i],
];
function normText(s) {
  return String(s || '').replace(/&[a-z0-9#]+;/gi, ' ').replace(/\s+/g, ' ').trim();
}
function pickTags(text, oldCat, trusted, source) {
  const out = [];
  if (source === 'nexus') {
    const primary = nexusTagFor(oldCat);
    if (primary && primary !== '综合') out.push(primary);
    for (const [label, re] of TAGS) { if (out.length >= 3) break; if (!out.includes(label) && re.test(text)) out.push(label); }
  } else {
    for (const [label, re] of TAGS) { if (out.length >= 3) break; if (re.test(text)) out.push(label); }
  }
  if (!out.length) {
    if (source === 'nexus' && oldCat) out.push(nexusTagFor(oldCat));
    else if (!trusted) out.push('综合');
    else if (oldCat === '载具') out.push('载具');
    else if (oldCat === '手机 / UI') out.push('HUD / 菜单');
    else if (oldCat === '画质') out.push('画质与光影');
    else if (oldCat === '修改器') out.push('修改器');
    else if (oldCat === '工具') out.push('实用工具');
    else if (oldCat === '玩法') out.push('玩法调整');
    else if (oldCat === '角色') out.push('角色 / 同伴');
    else out.push('综合');
  }
  return out;
}
/* Nexus 官方 category → 自研主分类/标签（只借用分类语义，文案与界面仍为自研） */
function nexusGroupFor(cat) {
  const c = String(cat || '').toLowerCase();
  if (!c || c === 'miscellaneous') return '';
  if (/bug\s*fix|patch/.test(c)) return 'fixes';
  if (/gameplay|immersion|tweak|combat|magic|spell|skill|fishing|gwent|card|overhaul|expansion/.test(c)) return 'gameplay';
  if (/character|appearance|skin|armour|armor|apparel|cloth|body|hair|equipment|npc|follower|companion|race|player|weapon/.test(c)) return 'characters';
  if (/vehicle|map|location|environment|world|item|inventory/.test(c)) return 'world';
  if (/texture|visual|audio|animation|environmental|resource\/texture/.test(c)) return 'visuals';
  if (/user interface/.test(c)) return 'interface';
  if (/utilit|tool|script|world save|save|debug|console/.test(c)) return 'tools';
  if (/story|quest|mission/.test(c)) return 'content';
  return '';
}
function nexusTagFor(cat) {
  const c = String(cat || '').toLowerCase();
  if (/gameplay|tweak|combat|magic|spell|skill|overhaul|expansion|fishing|gwent|card|immersion/.test(c)) return '玩法调整';
  if (/bug\s*fix|patch/.test(c)) return 'Bug 修复';
  if (/user interface|inventory/.test(c)) return 'HUD / 菜单';
  if (/character|npc|follower|companion|race|player/.test(c)) return '角色 / 同伴';
  if (/appearance|skin|apparel|cloth|body|hair|armour|armor|equipment/.test(c)) return '服装 / 外观';
  if (/weapon/.test(c)) return '武器';
  if (/vehicle/.test(c)) return '载具';
  if (/map|location|world|environment/.test(c)) return '地图与场景';
  if (/texture|resource|lighting/.test(c)) return '纹理与模型';
  if (/visual/.test(c)) return '画质与光影';
  if (/audio/.test(c)) return '音效与音乐';
  if (/animation/.test(c)) return '综合';
  if (/tool|utilit|script|debug|save/.test(c)) return '实用工具';
  if (/story|quest|mission/.test(c)) return '任务与剧情';
  return '综合';
}
function classify(it) {
  const title = normText(it.title || it.name || '');
  const sum = normText(it.summary || it.rawDescription || it.summaryClean || '');
  const text = (title + ' ' + sum + ' ' + (Array.isArray(it.categories) ? it.categories.join(' ') : it.categories || '') + ' ' + (it.section || '')).toLowerCase();
  const oldCat = String(it.category || '');
  /* 只有 GTA VI 目录的分类是逐条人工/来源映射过的；其他游戏的旧分类是脚本粗分，不能作为标签兜底 */
  const trusted = it.gameId === 'gta6' || it.source === 'libertycity' || it.source === 'vicerpf' || it.source === 'gta6';
  let group = '';

  // 1) Nexus 官方分类优先（除非是 Miscellaneous）
  if (it.source === 'nexus' && oldCat && oldCat.toLowerCase() !== 'miscellaneous') {
    const ng = nexusGroupFor(oldCat);
    if (ng) group = ng;
  }
  // 2) 按强语义关键词判断（跨来源、跨游戏都适用；英文全部加词边界，避免 card/car、knight/night 这类误伤）
  if (!group && (/\btrainer(s)?\b|\bcheats?\b|\bmod[-_\s]*manager\b|\bloader\b|\bframework\b|\bmodding\s*tool\b|\bfabric(\s*api)?\b|\bforge\b|\bneoforge\b|\bquilt\b|\bmod\s*api\b|\bsave\s*(edit|editor|manager|rescue|backup)\b|修改器|管理器|框架|存档/.test(text))) group = 'tools';
  else if (!group && /\bbug\s*fix(es)?\b|\bcrash\s*fix\b|\bcompatibility\s*(fix|patch)\b|\bperformance\s*(fix|patch)\b|\bfps\s*boost\b|\bstutter\b|修复|防崩溃|兼容补丁/.test(text)) group = 'fixes';
  else if (!group && /ray\s*trac(e|ing)|\breshade\b|\bretexture(s|d)?\b|\btextures?\b|\bgraphics?\b|\blighting\b|\bweather\b|\brain(y|fall)?\b|\bupscal(e|ing|er)\b|\bdlss\b|\baudio\b|\bsoundtracks?\b|\bmusic\b|\bvoice\s*lines?\b|\bradio\s*stations?\b|画质|光影|纹理|高清|音效|音乐|配音|天气/.test(text)) group = 'visuals';
  else if (!group && /\b(hud|ui|interface|menus?|font|translation|localiz\w*|keybinds?|controller|gamepad|accessibility)\b|汉化|翻译|界面|菜单|字体|手柄|键位/.test(text)) group = 'interface';
  else if (!group && /\b(vehicle(s)?|car(s)?|bike(s)?|motorcycle(s)?|boat(s)?|aircraft|helicopter(s)?|drift(ing)?|racing|tuning|flight|plane(s)?|flying)\b|载具|车辆|汽车|摩托|飞行器|飞机/.test(text)) group = 'world';
  else if (!group && /\b(map(s)?|location(s)?|environment(s)?|building(s)?|day\s*night|arena(s)?|dungeon(s)?|biome(s)?)\b|地图|场景|建筑|环境/.test(text)) group = 'world';
  else if (!group && /\b(weapon(s)?|sword(s)?|katana(s)?|guns?|rifles?|armou?r|armors?|outfit(s)?|clothing|costumes?|hair(st|cut)?|appearance|tattoo(s)?|wardrobe|characters?|companion(s)?|follower(s)?|npcs?|skins?)\b|武器|护甲|服装|发型|外观|角色|同伴/.test(text)) group = 'characters';
  else if (!group && /\b(overhaul|total\s*conversion|expansion|new\s+(map|quest|mission|area|mode|boss|enemy|weapon|vehicle))\b|整合|大型扩展|重制/.test(text)) group = 'content';
  else if (!group && /\b(quest(s)?|mission(s)?|difficulty|balance|combat|parry|dodge|economy|survival|craft(ing)?|heist(s)?|gameplay|boss(es)?|enem(y|ies))\b|任务|难度|战斗|经济|生存|玩法/.test(text)) group = 'gameplay';

  // 2.5) Nexus 官方分类兜底（仅在标题/简介没有命中强语义时使用）
  if (!group && it.source === 'nexus') group = nexusGroupFor(oldCat);
  // 2) 仅在可信来源上用旧分类兜底；其余无关键词的条目归入“内容扩展 / 综合”，不乱贴标签
  if (!group) {
    if (!trusted) group = 'content';
    else if (oldCat === '载具') group = 'world';
    else if (oldCat === '手机 / UI') group = 'interface';
    else if (oldCat === '画质' || oldCat === '画面') group = 'visuals';
    else if (oldCat === '工具' || oldCat === '修改器') group = 'tools';
    else if (oldCat === '角色') group = 'characters';
    else if (oldCat === '玩法') group = 'gameplay';
    else group = 'content';
  }
  const meta = GROUP_BY_KEY[group] || GROUP_BY_KEY.content;
  const tags = pickTags(text, oldCat, trusted, it.source);
  return { group: meta.key, groupLabel: meta.label, tags };
}function annotate(it) {
  const t = classify(it);
  return Object.assign({}, it, {
    catGroup: t.group, catGroupLabel: t.groupLabel, catTags: t.tags,
    taxLabel: t.groupLabel,
    taxLine: t.tags.join(' · '),
  });
}
function groupMeta(key) { return GROUP_BY_KEY[key] || null; }

module.exports = { GROUPS, GROUP_BY_KEY, TAGS, classify, annotate, groupMeta };


