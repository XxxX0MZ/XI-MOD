'use strict';
/* XI MOD · 本地 Mod 使用记录：评论 / 点赞 / 收藏只保存在本机 data 目录，不向任何远端频道发送数据。 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const S = require('./store');

const DATA_DIR = S.dirs.data;
const CACHE_FILE = path.join(DATA_DIR, 'modcommunity-cache.json');
const MAX_COMMENTS_STORE = 400;

let state = loadJson(CACHE_FILE, emptyState());
let saveTimer = 0;

function emptyState() { return { comments: {}, likes: {}, favorites: {}, updatedAt: 0 }; }
function loadJson(file, fallback) {
  try { const v = JSON.parse(fs.readFileSync(file, 'utf8')); return v && typeof v === 'object' ? v : fallback; } catch { return fallback; }
}
function ensureData() {
  for (const k of ['comments', 'likes', 'favorites']) if (!state[k] || typeof state[k] !== 'object') state[k] = {};
}
function saveLocal() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      ensureData();
      state.updatedAt = Date.now();
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = CACHE_FILE + '.tmp-' + process.pid + '-' + Date.now();
      fs.writeFileSync(tmp, JSON.stringify(state), 'utf8');
      fs.renameSync(tmp, CACHE_FILE);
    } catch {}
  }, 120);
  if (saveTimer.unref) saveTimer.unref();
}
function cloudStatus() {
  return { mode: 'local', provider: '本机 data 目录', snapshotUrl: '', snapshotAt: 0, retention: '只保存在这台电脑上' };
}
function cleanModId(v) { return String(v == null ? '' : v).trim().replace(/[^\w.:-]/g, '').slice(0, 120); }
function cleanUserId(v) { const s = String(v == null ? '' : v).trim(); return /^[A-Za-z0-9_-]{6,80}$/.test(s) ? s : ''; }
function cleanNick(v, userId) {
  let s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 24);
  if (!s) s = '玩家-' + String(userId || 'anon').slice(-4);
  return s;
}
function cleanText(v) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, 600);
}
function uniqueUserList(list) { return Array.isArray(list) ? [...new Set(list.filter(x => typeof x === 'string' && x))] : []; }

function applyEvent(ev) {
  if (!ev || typeof ev !== 'object') return false;
  ensureData();
  const modId = cleanModId(ev.modId);
  const userId = cleanUserId(ev.userId);
  if (!modId || !userId) return false;
  const type = String(ev.t || ev.type || '');
  let changed = false;
  if (type === 'comment') {
    const text = cleanText(ev.text);
    if (!text) return false;
    const cid = String(ev.cid || ev.id || '').slice(0, 80) || ('c_' + crypto.randomBytes(6).toString('hex'));
    const list = Array.isArray(state.comments[modId]) ? state.comments[modId] : [];
    if (!list.some(c => c.id === cid)) {
      list.push({ id: cid, modId, userId, nickname: cleanNick(ev.nickname, userId), text, at: Number(ev.at) || Date.now() });
      if (list.length > MAX_COMMENTS_STORE) list.splice(0, list.length - MAX_COMMENTS_STORE);
      state.comments[modId] = list; changed = true;
    }
  } else if (type === 'like' || type === 'unlike') {
    const list = uniqueUserList(state.likes[modId]);
    const has = list.includes(userId);
    if (type === 'like' && !has) { list.push(userId); state.likes[modId] = list; changed = true; }
    if (type === 'unlike' && has) { state.likes[modId] = list.filter(x => x !== userId); changed = true; }
  } else if (type === 'fav' || type === 'unfav') {
    const list = uniqueUserList(state.favorites[userId]);
    const has = list.includes(modId);
    if (type === 'fav' && !has) { list.push(modId); state.favorites[userId] = list; changed = true; }
    if (type === 'unfav' && has) { state.favorites[userId] = list.filter(x => x !== modId); changed = true; }
  }
  if (changed) saveLocal();
  return changed;
}

function modView(modId, userId) {
  ensureData();
  const id = cleanModId(modId); const uid = cleanUserId(userId);
  const likes = uniqueUserList(state.likes[id]);
  const comments = (Array.isArray(state.comments[id]) ? state.comments[id] : []).slice().sort((a, b) => (b.at || 0) - (a.at || 0));
  const favs = uid ? uniqueUserList(state.favorites[uid]) : [];
  return {
    ok: true, modId: id, likes: likes.length, liked: uid ? likes.includes(uid) : false,
    favorited: uid ? favs.includes(id) : false, favoritesCount: favs.length,
    comments, commentsCount: comments.length, online: true, queued: false, error: '', cloud: cloudStatus(),
  };
}
function getMod(modId, userId) { return modView(modId || '', userId || ''); }
function summary(userId) {
  ensureData();
  const uid = cleanUserId(userId || '');
  const likes = {}, comments = {};
  for (const [k, v] of Object.entries(state.likes)) { const n = uniqueUserList(v).length; if (n) likes[k] = n; }
  for (const [k, v] of Object.entries(state.comments)) { if (Array.isArray(v) && v.length) comments[k] = v.length; }
  const favorites = uid ? uniqueUserList(state.favorites[uid]) : [];
  return { ok: true, likes, comments, favorites, online: true, error: '', cloud: cloudStatus() };
}
async function sync() { return true; }
async function publishCloudSnapshot() { return false; }
async function addComment({ modId, userId, nickname, text }) {
  const id = cleanModId(modId); const uid = cleanUserId(userId); const body = cleanText(text);
  if (!id) throw new Error('缺少 Mod 标识');
  if (!uid) throw new Error('用户标识无效');
  if (!body) throw new Error('评论内容不能为空');
  if (body.length > 500) throw new Error('评论最多 500 字');
  const ev = { t: 'comment', cid: 'c_' + Date.now().toString(36) + '_' + crypto.randomBytes(4).toString('hex'), modId: id, userId: uid, nickname: cleanNick(nickname, uid), text: body, at: Date.now() };
  applyEvent(ev);
  return modView(id, uid);
}
async function setLike({ modId, userId, on }) {
  const id = cleanModId(modId); const uid = cleanUserId(userId);
  if (!id || !uid) throw new Error('缺少 Mod 标识或用户标识');
  applyEvent({ t: on ? 'like' : 'unlike', modId: id, userId: uid, at: Date.now() });
  return modView(id, uid);
}
async function setFavorite({ modId, userId, on }) {
  const id = cleanModId(modId); const uid = cleanUserId(userId);
  if (!id || !uid) throw new Error('缺少 Mod 标识或用户标识');
  applyEvent({ t: on ? 'fav' : 'unfav', modId: id, userId: uid, at: Date.now() });
  return modView(id, uid);
}

module.exports = { getMod, summary, addComment, setLike, setFavorite, sync, publishCloudSnapshot, cloudStatus, _state: () => state };