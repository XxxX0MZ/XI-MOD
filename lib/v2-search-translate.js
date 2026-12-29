'use strict';
/*
 * XI MOD 2.3.32 · 搜索关键词自动翻译
 * - 本地多语言游戏术语词典优先秒翻（中文 / 日文 / 韩文 / 俄文 / 西语 / 法语 / 德语 / 葡语 / 意大利语等 → 英文）
 * - 词典未覆盖的词调用现有 translate.js（MyMemory 等）在线翻译，带超时、缓存与回退
 * - 仅当输入含非 ASCII 字符时触发；纯英文查询原样返回
 */
const fs = require('fs');
const path = require('path');
const S = require('./store');

const CACHE_FILE = path.join(S.dirs.data, 'v2', 'search-translations.json');
const memCache = new Map();
let diskLoaded = false;
let saveTimer = null;

/* 英文同义词：搜索时互为备选，避免机翻的 unlimited/ammo 与目录里的 infinite/bullet 对不上 */
const SYNONYMS = {
  infinite: ['unlimited', 'endless', 'inf'],
  unlimited: ['infinite', 'endless'],
  ammo: ['bullet', 'bullets', 'ammunition'],
  bullet: ['ammo', 'bullets'],
  ammunition: ['ammo', 'bullet'],
  police: ['cop', 'cops', 'lspd', 'officer'],
  cop: ['police', 'cops'],
  cops: ['police', 'cop'],
  zombie: ['zombies', 'undead'],
  zombies: ['zombie', 'undead'],
  undead: ['zombie', 'zombies'],
  alien: ['aliens', 'ufo', 'extraterrestrial'],
  ufo: ['alien', 'aliens'],
  shark: ['sharks', 'jaws'],
  sharks: ['shark'],
  dinosaur: ['dinosaurs', 'dino', 'rex'],
  dinosaurs: ['dinosaur', 'dino'],
  godzilla: ['kaiju', 'monster'],
  kaiju: ['godzilla', 'monster'],
  teleport: ['teleporter', 'teleportation', 'tp'],
  teleporter: ['teleport', 'teleportation'],
  invisible: ['invisibility', 'cloak'],
  invisibility: ['invisible'],
  invincible: ['godmode', 'god', 'undead'],
  godmode: ['god', 'invincible'],
  car: ['vehicle', 'auto', 'cars'],
  cars: ['vehicles', 'car'],
  vehicle: ['car', 'vehicles'],
  vehicles: ['cars', 'vehicle'],
  bike: ['bicycle', 'motorcycle', 'bikes'],
  bicycle: ['bike'],
  motorcycle: ['bike', 'motorbike'],
  aircraft: ['plane', 'airplane', 'heli', 'helicopter'],
  airplane: ['plane', 'aircraft'],
  plane: ['aircraft', 'airplane'],
  helicopter: ['heli', 'aircraft'],
  boat: ['boats', 'ship', 'yacht'],
  yacht: ['boat', 'boats'],
  gun: ['weapon', 'guns', 'firearm'],
  guns: ['weapons', 'gun'],
  weapon: ['gun', 'weapons'],
  weapons: ['guns', 'weapon'],
  outfit: ['clothing', 'clothes', 'costume', 'wardrobe'],
  clothes: ['clothing', 'outfit', 'wardrobe'],
  clothing: ['clothes', 'outfit', 'wardrobe'],
  hair: ['hairstyle', 'hairs'],
  hairstyle: ['hair'],
  hud: ['interface', 'ui', 'overlay'],
  interface: ['hud', 'ui'],
  texture: ['textures', 'material', 'skin'],
  textures: ['texture', 'materials'],
  graphics: ['visual', 'visuals', 'reshade', 'shader'],
  reshade: ['shader', 'graphics', 'preset'],
  weather: ['rain', 'storm', 'climate'],
  rain: ['weather', 'storm'],
  trainer: ['cheat', 'menu', 'modmenu'],
  cheat: ['trainer', 'menu'],
  menu: ['modmenu', 'trainer'],
  map: ['maps', 'location'],
  maps: ['map'],
  save: ['saves', 'savegame', 'savefile'],
  saves: ['save', 'savegame'],
  radio: ['station', 'music'],
  music: ['radio', 'soundtrack'],
  sound: ['audio', 'sfx'],
  audio: ['sound', 'sfx'],
  camera: ['photo', 'photography', 'cam'],
  photo: ['camera', 'photography'],
  jetpack: ['jet'],
  spider: ['spiderman', 'spider'],
  spider_man: ['spiderman'],
  spiderman: ['spider', 'spider_man'],
  ironman: ['iron'],
  superman: ['super'],
  batman: ['bat'],
  firstperson: ['fps', 'first'],
  thirdperson: ['tps', 'third'],
  fps: ['firstperson', 'framerate'],
  framerate: ['fps', 'performance'],
  performance: ['boost', 'fps', 'optimization'],
  optimization: ['optimize', 'performance'],
  fix: ['patch', 'repair', 'fixes'],
  patch: ['fix', 'update'],
  translation: ['translate', 'chinese', 'localization'],
  chinese: ['translation', 'zh'],
  reticle: ['crosshair'],
  crosshair: ['reticle'],
  explosion: ['explosive', 'boom'],
  weaponwheel: ['weapons'],
  carspawner: ['vehicle', 'spawner', 'car'],
  spawner: ['spawn', 'generate'],
};

/* 本地多语言术语词典：en 为搜索用英文关键词，aliases 为各语言写法 */
const LEXICON = [
  { en: 'shark', aliases: ['鲨鱼', '鲨', 'サメ', '鮫', '상어', 'акула', 'tiburón', 'tiburon', 'requin', 'hai', 'squalo', 'tubarão'] },
  { en: 'police', aliases: ['警察', '警方', '警车', '交警', '警官', 'ポリス', '警察官', '경찰', 'полиция', 'полицейский', 'policía', 'polizia', 'polizei', 'police'] },
  { en: 'police car', aliases: ['警车', 'パトカー', '경찰차', 'полицейская машина'] },
  { en: 'spider man', aliases: ['蜘蛛侠', '蜘蛛人', 'スパイダーマン', '스파이더맨', 'человек-паук', 'spiderman', 'hombre araña'] },
  { en: 'iron man', aliases: ['钢铁侠', '鋼鐵人', 'アイアンマン', '아이언맨', 'железный человек', 'ironman', 'homem de ferro'] },
  { en: 'batman', aliases: ['蝙蝠侠', 'バットマン', '배트맨', 'бэтмен', 'hombre murciélago'] },
  { en: 'superman', aliases: ['超人', 'スーパーマン', '슈퍼맨', 'супермен'] },
  { en: 'hulk', aliases: ['浩克', '绿巨人', 'ハルク', '헐크', 'халк'] },
  { en: 'thor', aliases: ['雷神', '索尔', 'ソー', '토르', 'тор'] },
  { en: 'captain america', aliases: ['美国队长', 'キャプテン・アメリカ', '캡틴 아메리카', 'капитан америка'] },
  { en: 'godzilla', aliases: ['哥斯拉', 'ゴジラ', '고질라', 'годзилла'] },
  { en: 'ultraman', aliases: ['奥特曼', '鹹蛋超人', 'ウルトラマン', '울트라맨', 'ультрамен'] },
  { en: 'infinite ammo', aliases: ['无限子弹', '無限子彈', '无限弹药', '无限子弹弹药', '弾薬無限', '무한 탄약', 'бесконечные патроны', 'munición infinita', 'munitions infinies', 'unendlich munition', 'munição infinita', 'infinite ammo', 'unlimited ammo'] },
  { en: 'jetpack', aliases: ['喷气背包', '噴射背包', '飞行背包', 'ジェットパック', '제트팩', 'джетпак', 'mochila voladora', 'jet pack'] },
  { en: 'zombie', aliases: ['丧尸', '僵尸', '殭屍', '僵尸潮', 'ゾンビ', '좀비', 'зомби', 'zombi', 'morts-vivants'] },
  { en: 'alien', aliases: ['外星人', '外星生物', '宇宙人', 'エイリアン', '외계인', 'инопланетянин', 'пришелец', 'extraterrestre'] },
  { en: 'zombie apocalypse', aliases: ['末日', '丧尸末日', '僵尸末日', 'パンデミック'] },
  { en: 'aircraft carrier', aliases: ['航母', '航空母舰', '空母', '航空母艦', '항공모함', 'авианосец', 'portaaviones'] },
  { en: 'tank', aliases: ['坦克', '戦車', '전차', 'танк', 'tanque'] },
  { en: 'dinosaur', aliases: ['恐龙', '恐龍', '恐竜', '공룡', 'динозавр', 'dinosaurio'] },
  { en: 'giant', aliases: ['巨人', '巨大', '巨兽', '巨獣', '거인', 'гигант', 'gigante'] },
  { en: 'car', aliases: ['汽车', '車', '车辆', '车子', '自動車', '차', 'машина', 'автомобиль', 'coche', 'voiture', 'auto', 'carro', 'macchina', 'wagen'] },
  { en: 'vehicle', aliases: ['载具', '載具', '交通工具', '乗り物', '차량', 'транспорт', 'vehículo', 'véhicule', 'fahrzeug', 'veicolo'] },
  { en: 'sports car', aliases: ['跑车', '跑車', 'スポーツカー', '스포츠카', 'спорткар', 'deportivo'] },
  { en: 'plane', aliases: ['飞机', '飛機', '飞行器', '飛行機', '비행기', 'самолет', 'avión', 'avion', 'aereo'] },
  { en: 'helicopter', aliases: ['直升机', '直升機', 'ヘリコプター', '헬리콥터', 'вертолет', 'helicóptero', 'hubschrauber'] },
  { en: 'boat', aliases: ['船', '船只', '快艇', '游艇', 'ボート', '배', 'лодка', 'катер', 'barco', 'yate', 'bateau', 'boot'] },
  { en: 'motorcycle', aliases: ['摩托车', '摩托車', '机车', 'バイク', '오토바이', 'мотоцикл', 'moto', 'motorrad'] },
  { en: 'weapon', aliases: ['武器', '枪', '枪械', '銃', '무기', 'оружие', 'arma', 'pistola', 'waffe'] },
  { en: 'rocket launcher', aliases: ['火箭筒', '火箭炮', 'ロケットランチャー', '로켓 발사기', 'ракетница', 'lanzacohetes'] },
  { en: 'sniper', aliases: ['狙击枪', '狙擊槍', 'スナイパー', '저격총', 'снайперка', 'francotirador'] },
  { en: 'minigun', aliases: ['加特林', '机枪', 'ミニガン', '개틀링', 'миниган', 'ametralladora'] },
  { en: 'grenade', aliases: ['手雷', '手榴弹', '榴弾', '수류탄', 'граната', 'granada'] },
  { en: 'explosion', aliases: ['爆炸', '爆破', '爆発', '폭발', 'взрыв', 'explosión', 'explosion'] },
  { en: 'fire', aliases: ['火焰', '火', '燃烧', '火炎', '불', 'огонь', 'fuego', 'feu', 'feuer'] },
  { en: 'water', aliases: ['水', '水面', '水体', '水質'] },
  { en: 'teleport', aliases: ['传送', '傳送', '瞬移', 'テレポート', '순간이동', 'телепорт', 'teletransporte', 'téléportation'] },
  { en: 'invisible', aliases: ['隐身', '隱形', '隐形', '透明', '透明人間', '투명', 'невидимость', 'invisibilidad', 'invisibilité'] },
  { en: 'invincible', aliases: ['无敌', '無敵', '不死', '无敌模式', '無敵モード', '무적', 'неуязвимость', 'invencible', 'invincible'] },
  { en: 'god mode', aliases: ['上帝模式', '神模式', 'ゴッドモード', '갓 모드', 'режим бога', 'modo dios', 'godmode'] },
  { en: 'super speed', aliases: ['超级速度', '超高速', '加速跑', '超速', 'スーパースピード', '초스피드', 'супер скорость', 'super velocidad'] },
  { en: 'super jump', aliases: ['超级跳跃', '高空跳跃', '大跳', 'スーパージャンプ', '슈퍼 점프', 'супер прыжок', 'super salto'] },
  { en: 'flying', aliases: ['飞行', '飞', '飛ぶ', '비행', 'полет', 'volar', 'voler', 'fliegen'] },
  { en: 'spawn car', aliases: ['刷车', '生成汽车', '刷车辆', '召车', 'スポーンカー', '차 소환', 'спавн машин', 'generar coche'] },
  { en: 'mission', aliases: ['任务', '任務', 'ミッション', '임무', 'миссия', 'misión', 'mission', 'quest'] },
  { en: 'story', aliases: ['剧情', '故事', '劇情', 'ストーリー', '스토리', 'сюжет', 'historia', 'histoire', 'geschichte'] },
  { en: 'save', aliases: ['存档', '存檔', 'セーブ', '세이브', 'сохранение', 'partida guardada', 'sauvegarde', 'spielstand'] },
  { en: 'trainer', aliases: ['修改器', '作弊器', 'トレーナー', '트레이너', 'трейнер', 'entrenador', 'cheat engine'] },
  { en: 'menu', aliases: ['菜单', '選單', 'メニュー', '메뉴', 'меню', 'menú', 'menü', 'mod menu'] },
  { en: 'mod menu', aliases: ['超级菜单', '内置菜单', '內置選單', 'modmenu'] },
  { en: 'clothing', aliases: ['服装', '衣服', '时装', '服裝', '衣装', '복장', 'одежда', 'ropa', 'vêtements', 'kleidung', 'roupa'] },
  { en: 'hair', aliases: ['头发', '发型', '发型', '髪', '머리', 'прическа', 'cabello', 'cheveux', 'haare', 'cabelo'] },
  { en: 'character', aliases: ['角色', '人物', '人物模型', 'キャラクター', '캐릭터', 'персонаж', 'personaje', 'personnage', 'charakter'] },
  { en: 'female', aliases: ['女性', '女人', '女主', '女角色', '女性キャラ', '여성', 'женщина', 'mujer', 'femme', 'frau'] },
  { en: 'male', aliases: ['男性', '男人', '男主', '男角色', '男性キャラ', '남성', 'мужчина', 'hombre', 'homme', 'mann'] },
  { en: 'hud', aliases: ['界面', 'hud', 'UI', '抬头显示', '儀表', 'интерфейс', 'interfaz', 'interface'] },
  { en: 'minimap', aliases: ['小地图', 'ミニマップ', '미니맵', 'миникарта', 'minimapa'] },
  { en: 'map', aliases: ['地图', '地圖', 'マップ', '지도', 'карта', 'mapa', 'carte', 'karte'] },
  { en: 'interior', aliases: ['室内', '室内场景', '內景', '屋内', '室内マップ', '실내', 'интерьер', 'interior'] },
  { en: 'new map', aliases: ['新地图', '地图扩展', '拡張マップ', ' nouveaux map'] },
  { en: 'texture', aliases: ['纹理', '贴图', '材質', 'テクスチャ', '텍스처', 'текстура', 'textura', 'texture', 'textur'] },
  { en: 'graphics', aliases: ['画质', '畫質', '画面', '画质增强', 'グラフィック', '그래픽', 'графика', 'gráficos', 'graphismes', 'grafik'] },
  { en: 'reshade', aliases: ['光影', '光追', '光线追踪', 'レイトレーシング', '레이트레이싱', 'трассировка лучей', 'trazado de rayos'] },
  { en: 'lighting', aliases: ['照明', '灯光', '光照', 'ライティング', '조명', 'освещение', 'iluminación', 'éclairage', 'beleuchtung'] },
  { en: 'weather', aliases: ['天气', '天氣', '天気', '날씨', 'погода', 'clima', 'temps', 'wetter'] },
  { en: 'rain', aliases: ['下雨', '雨', '雨天', '雨', '비', 'дождь', 'lluvia', 'pluie', 'regen'] },
  { en: 'night', aliases: ['夜晚', '夜晚模式', '夜間', '夜', '밤', 'ночь', 'noche', 'nuit', 'nacht'] },
  { en: 'fps', aliases: ['帧率', '帧数', '流畅', '帧生成', 'フレームレート', '프레임', 'фпс', 'fotogramas'] },
  { en: 'performance', aliases: ['性能', '优化', '流畅度', 'パフォーマンス', '성능', 'производительность', 'rendimiento', 'leistung'] },
  { en: 'crash fix', aliases: ['崩溃', '闪退', '崩溃修复', 'クラッシュ', '크래시', 'вылет', 'fallo', 'crash'] },
  { en: 'fix', aliases: ['修复', '修正', '修復', 'バグ修正', '수정', 'исправление', 'arreglo', 'réparation', 'reparatur'] },
  { en: 'launcher', aliases: ['启动器', '啟動器', 'ランチャー', '런처', 'лаунчер', 'lanzador', 'lanceur', 'starter'] },
  { en: 'tool', aliases: ['工具', 'ツール', '도구', 'инструмент', 'herramienta', 'outil', 'werkzeug'] },
  { en: 'translation', aliases: ['汉化', '漢化', '翻译', '中文', '中文化', '漢化パッチ', '한글화', 'перевод', 'traducción', 'traduction', 'übersetzung', 'tradução'] },
  { en: 'radio', aliases: ['电台', '广播', 'ラジオ', '라디오', 'радио', 'estación de radio'] },
  { en: 'music', aliases: ['音乐', '音乐包', '歌曲', '音楽', '음악', 'музыка', 'música', 'musique', 'musik'] },
  { en: 'photography', aliases: ['摄影', '拍照', '拍照模式', '写真', '사진', 'фото', 'fotografía'] },
  { en: 'camera', aliases: ['镜头', '相机', '视角', 'カメラ', '카메라', 'камера', 'cámara', 'caméra', 'kamera'] },
  { en: 'first person', aliases: ['第一人称', '第一人稱', '一人称', '1인칭', 'от первого лица', 'primera persona'] },
  { en: 'third person', aliases: ['第三人称', '第三人稱', '三人称', '3인칭', 'от третьего лица', 'tercera persona'] },
  { en: 'phone', aliases: ['手机', '電話', '携帯', '휴대폰', 'телефон', 'teléfono', 'téléphone', 'handy'] },
  { en: 'radio station', aliases: ['电台', '广播台'] },
  { en: 'sound', aliases: ['音效', '声音', 'サウンド', '사운드', 'звук', 'sonido', 'son', 'sound'] },
  { en: 'drifting', aliases: ['漂移', '甩尾', 'ドリフト', '드리프트', 'дрифт', 'derrape'] },
  { en: 'nitro', aliases: ['氮气', '氮氣', '加速', 'ニトロ', '니트로', 'нитро', 'nitro'] },
  { en: 'wardrobe', aliases: ['衣柜', '衣櫃', 'ワードローブ', '옷장', 'гардероб', 'vestuario'] },
  { en: 'bank', aliases: ['银行', '銀行', ' банк', 'banco', 'banque'] },
  { en: 'tank', aliases: ['坦克', '戦車', '전차', 'танк'] },
  { en: 'tornado', aliases: ['龙卷风', '龍捲風', '竜巻', '토네이도', 'торнадо', 'tornado'] },
  { en: 'fire truck', aliases: ['消防车', '消防車', '消防車', '소방차', 'пожарная машина'] },
  { en: 'ambulance', aliases: ['救护车', '救護車', '救急車', '구급차', 'скорая помощь', 'ambulancia'] },
  { en: 'taxi', aliases: ['出租车', '計程車', 'タクシー', '택시', 'такси', 'taxi'] },
  { en: 'helicopter', aliases: ['直升机', '直升機', 'ヘリコプター', '헬리콥터'] },
  { en: 'vice city', aliases: ['罪恶都市', '罪惡都市', '罪城', 'バイスシティ', '바이스 시티', 'вайс сити'] },
  { en: 'spider', aliases: ['蜘蛛', 'クモ', '거미', 'паук', 'araña'] },
  { en: 'shark gun', aliases: ['鲨鱼枪', 'サメ銃'] },
  { en: 'fps booster', aliases: ['帧率提升', '帧数提升', '流畅补丁'] },
  { en: 'mod', aliases: ['模组', '模組', 'モッド', 'мод', 'mod'] },
];

function hasNonAscii(s) { return /[^\x00-\x7f]/.test(String(s || '')); }
function normSpace(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

function detectLang(text) {
  const s = String(text || '');
  if (/[\u3040-\u30ff]/.test(s)) return 'ja';
  if (/[\uac00-\ud7af]/.test(s)) return 'ko';
  if (/[\u4e00-\u9fff]/.test(s)) return 'zh-CN';
  if (/[\u0400-\u04ff]/.test(s)) return 'ru';
  if (/[\u0600-\u06ff]/.test(s)) return 'ar';
  if (/[\u0e00-\u0e7f]/.test(s)) return 'th';
  if (/[àâçéèêëîïôûùüÿœ]/i.test(s)) return 'fr';
  if (/[áéíóúñ¿¡]/i.test(s)) return 'es';
  if (/[äöüß]/i.test(s)) return 'de';
  if (/[ãõç]/i.test(s)) return 'pt';
  if (/[ìòàù]/i.test(s)) return 'it';
  return 'en';
}

function loadDisk() {
  if (diskLoaded) return;
  diskLoaded = true;
  try {
    const doc = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    if (doc && typeof doc === 'object') for (const [k, v] of Object.entries(doc)) if (typeof v === 'string' && v) memCache.set(k, v);
  } catch {}
}
function saveDiskSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
      const doc = {}; for (const [k, v] of memCache.entries()) doc[k] = v;
      fs.writeFileSync(CACHE_FILE, JSON.stringify(doc), 'utf8');
    } catch {}
  }, 800);
  try { if (saveTimer.unref) saveTimer.unref(); } catch {}
}

function cleanOnlineTranslation(raw) {
  let s = String(raw || '');
  // MyMemory 偶尔返回 “[さめ] /shark/” 这类带音标/假名的内容，优先取斜杠里的英文
  const slash = /\/\s*([A-Za-z][A-Za-z0-9 '\-]{1,40})\s*\//.exec(s);
  if (slash) s = slash[1];
  s = s.replace(/\[[^\]]*\]/g, ' ').replace(/\([^)]*\)/g, ' ').replace(/（[^）]*）/g, ' ');
  s = s.replace(/[^\x20-\x7e\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff]+/g, ' ');
  return normSpace(s).replace(/^[ ,.;:'"-]+|[ ,.;:'"-]+$/g, '');
}

/* 同步本地词典翻译：把输入里命中的多语言词条替换成英文 */
function localTranslate(text) {
  const original = normSpace(text);
  if (!original) return { original: '', translated: '', changed: false, lang: 'en', source: 'none', error: '' };
  const lang = detectLang(original);
  if (!hasNonAscii(original)) return { original, translated: original, changed: false, lang: 'en', source: 'none', error: '' };
  let out = original;
  const hits = [];
  // 长词优先，避免“警车”被“警察”以外的短词拆坏
  const flat = [];
  for (const e of LEXICON) for (const a of e.aliases) flat.push({ alias: a, en: e.en });
  flat.sort((a, b) => b.alias.length - a.alias.length);
  for (const { alias, en } of flat) {
    if (!alias || alias === en) continue;
    const inText = lang === 'zh-CN' || /[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff]/.test(alias)
      ? out.includes(alias)
      : new RegExp('(^|[^a-z0-9\\u00c0-\\u024f])' + alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9\\u00c0-\\u024f]|$)', 'i').test(out);
    if (!inText) continue;
    const re = lang === 'zh-CN' || /[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff]/.test(alias)
      ? new RegExp(alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')
      : new RegExp('(?<![a-z0-9\\u00c0-\\u024f])' + alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z0-9\\u00c0-\\u024f])', 'gi');
    out = out.replace(re, ' ' + en + ' ');
    hits.push(en);
  }
  out = normSpace(out.replace(/\s+/g, ' '));
  const residual = hasNonAscii(out);
  return {
    original,
    translated: hits.length ? out : original,
    changed: hits.length > 0,
    lang,
    source: hits.length ? 'local' : 'none',
    partial: residual,
    error: '',
  };
}

/* 异步翻译：本地词典优先 → 在线翻译兜底 → 失败时回退本地/原文 */
async function translateSearchQuery(rawQ) {
  loadDisk();
  const original = normSpace(rawQ);
  if (!original) return { original: '', translated: '', changed: false, lang: 'en', source: 'none', error: '' };
  if (!hasNonAscii(original)) return { original, translated: original, changed: false, lang: 'en', source: 'none', error: '' };
  const cacheKey = 'search:' + original.toLowerCase();
  if (memCache.has(cacheKey)) {
    const translated = memCache.get(cacheKey);
    return { original, translated, changed: translated.toLowerCase() !== original.toLowerCase(), lang: detectLang(original), source: 'cache', error: '' };
  }
  const local = localTranslate(original);
  // 本地词典已完全覆盖（没有残留非 ASCII）→ 直接用
  if (local.changed && !local.partial) {
    memCache.set(cacheKey, local.translated); saveDiskSoon();
    return Object.assign({}, local, { source: 'local' });
  }
  // 词典未覆盖/只翻译了一部分：在线翻译剩余部分（或整句）
  const lang = local.lang || detectLang(original);
  const onlineInput = local.changed ? local.translated : original;
  try {
    const TRANS = require('./translate');
    const r = await Promise.race([
      TRANS.translateOne(onlineInput, 'en', lang === 'en' ? 'zh-CN' : lang),
      new Promise(resolve => setTimeout(() => resolve({ text: '', translated: false, error: 'timeout' }), 3200)),
    ]);
    const cleaned = r && r.text ? cleanOnlineTranslation(r.text) : '';
    if (cleaned && /[A-Za-z]/.test(cleaned) && cleaned.toLowerCase() !== onlineInput.toLowerCase()) {
      const merged = local.changed && hasNonAscii(onlineInput) ? normSpace(local.translated.replace(onlineInput, cleaned)) : cleaned;
      const translated = merged && !hasNonAscii(merged) ? merged : normSpace(local.changed ? local.translated + ' ' + cleaned : cleaned);
      memCache.set(cacheKey, translated); saveDiskSoon();
      return { original, translated, changed: translated.toLowerCase() !== original.toLowerCase(), lang, source: local.changed ? 'local+online' : 'online', error: '' };
    }
    if (local.changed) return Object.assign({}, local, { source: 'local', error: r && r.error ? String(r.error) : '' });
    return { original, translated: original, changed: false, lang, source: 'failed', error: (r && r.error) || '未获得译文' };
  } catch (e) {
    if (local.changed) return Object.assign({}, local, { source: 'local', error: String(e && e.message || e) });
    return { original, translated: original, changed: false, lang, source: 'failed', error: String(e && e.message || e) };
  }
}

/* 英文同义词扩展：返回原词 + 同义词替换后的候选（用于直接限定词容错匹配） */
function expandSynonyms(text) {
  const words = String(text || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const out = new Set([String(text || '').toLowerCase()]);
  if (!words.length) return Array.from(out);
  for (let i = 0; i < words.length; i++) {
    const alts = SYNONYMS[words[i]];
    if (!alts) continue;
    for (const a of alts) {
      const copy = words.slice(); copy[i] = a;
      out.add(copy.join(' '));
      if (out.size >= 10) return Array.from(out);
    }
  }
  // 整词组合也查一次（如 spider_man）
  const joined = words.join('');
  if (SYNONYMS[joined]) for (const a of SYNONYMS[joined]) out.add(a);
  return Array.from(out);
}

module.exports = { translateSearchQuery, localTranslate, detectLang, expandSynonyms, cleanOnlineTranslation, SYNONYMS, LEXICON };