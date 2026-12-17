// 旅拍大富翁 · 纸雕版 — lobby, rooms, the match UI, shop, growth road, records and settlement.
import { TILES, GROUPS, CHANCE, CHEST, ITEMS, CATS, item, ROAD, xpNeed, MAX_LV, settle, SEAT_COLORS } from './data.js';
import { Game, newState, PROPS, groupTiles } from './engine.js';
import { openSave } from './profile.js';
import { openRoom, myPeer, newCode, packState, unpackState } from './net.js';
import { CARD, RARITY, REGIONS, PROP_SLOTS, DECK_SIZE, allot, autoDeck, autoPlace, aiDeck, stars, skillText, skillOf } from './cards.js';
import { initCardsUI, cardHTML, cardBig, albumSheet, packsHTML, packClick, deckSheet, thumb, packFace, openPack, seasonAlbumHTML } from './cardsui.js';
import { seasonById } from './seasons.js';
import { LAKE_FACE_NAME } from './engine.js';
import { currentSeason, seasonCards, isLive, isRerun, window as seaWindow, daysLeft, seasonStamps, rewardText, PITY, SEASON_DAYS, RERUN_AFTER } from './seasons.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FAST = /fast/.test(location.search);
const wait = (ms) => new Promise((r) => setTimeout(r, FAST ? 0 : ms));
const photoSrc = (id) => `photos/${id}.jpg`;
// a photo that fails (a slow host, a cache still filling) is tried once more; one that still fails is drawn blank
async function loadPhoto(id) {
  for (let k = 0; k < 2; k++) { const im = new Image(); im.src = photoSrc(id) + (k ? `?r=${Date.now()}` : ''); try { await im.decode(); return im; } catch {} }
  console.warn('photo missing', id); return null;
}
const PHOTO_IDS = [...new Set(TILES.map((t) => t.photo))];
const AI_NAMES = ['电脑 · 阿青', '电脑 · 小金', '电脑 · 紫苏'];
const STARTER_ART = ['camera', 'bus', 'dog', 'cup'];
const bandOf = (t) => (t.g ? GROUPS[t.g].color : t.type === 'rail' ? '#3a3430' : t.type === 'util' ? '#8e6c48' : t.type === 'chance' ? '#a8402f' : t.type === 'chest' ? '#3f7f86' : '#3a2a20');
const BOARD_SW = { 'b.oat': ['#e7e0cd', '#ebe4d2', '#c9cc9f', '#6aa2a4'], 'b.blossom': ['#efdedb', '#f7ece9', '#dcc6c4', '#86b0b2'], 'b.cyan': ['#c9d9df', '#e5eef1', '#a9c3cd', '#4f7f98'], 'b.night': ['#2f3548', '#3e455b', '#3b4a52', '#2f5a6a'] };
const WEATHER_SW = { 'w.petals': ['#e6aeb9', '#f3e2e2', '#d98ea0'], 'w.snow': ['#f7f4ee', '#e6ebf2', '#dfe6ef'], 'w.leaves': ['#d9822b', '#c8552a', '#d9a03a'], 'w.fireflies': ['#ffd27a', '#ffe9a8', '#2f3548'] };
const LIGHT_SW = { 'm.day': 'linear-gradient(160deg,#fff4dc,#e8dcc0)', 'm.golden': 'linear-gradient(160deg,#ffd49a,#c98a5a)', 'm.night': 'linear-gradient(160deg,#3a56b0,#141c48)' };

let W = null, SAVE = null, ROOM = null;
const photos = {};
// names and photos of the squares in the match on screen (players' cards replace the album's)
const curCards = () => R?.game?.S?.cards || null;
const tcard = (i) => { const c = curCards()?.[i]; return c && CARD[c.c] ? c : null; };
// the season match in play, if any: its board, stations and currency
const curMode = () => { const m = R?.game?.S?.mode; return m ? seasonById(m)?.mode || null : null; };
const station = (i) => curMode()?.stations?.[i] || null;
const tname = (i) => { const st = station(i); if (st) return st[1]; const c = tcard(i); return c ? CARD[c.c].name : TILES[i].name; };
const tph = (i) => { const st = station(i); if (st) return photoSrc(st[0]); const c = tcard(i); return c ? photoSrc(CARD[c.c].photo) : photoSrc(TILES[i].photo); };
const money = (s) => { const m = curMode(); return m ? String(s).replace(/¥/g, m.cur) : s; };
async function ensurePhotos(ids) {
  await Promise.all(ids.filter((id) => !photos[id]).map(async (id) => { photos[id] = await loadPhoto(id); }));
}
async function showCards(S) {   // print the players' cards onto the map
  if (!S.cards) return;
  const used = S.cards.filter(Boolean).map((c) => CARD[c.c]?.photo).filter(Boolean);
  await ensurePhotos(used);
  const list = S.cards.map((c) => (c && CARD[c.c] && c.by >= 0 ? { photo: CARD[c.c].photo, name: CARD[c.c].name, gem: RARITY[CARD[c.c].r].color, label: RARITY[CARD[c.c].r].k, by: S.players[c.by]?.color } : null));
  const M = S.mode ? seasonById(S.mode)?.mode : null;
  if (M) {   // the season board: its paper, its card frame, its stations
    await ensurePhotos(Object.values(M.stations).map((x) => x[0]));
    for (const [i, [ph, nm]] of Object.entries(M.stations)) list[+i] = { photo: ph, name: nm };
    W.restyleBoard(M.theme);
  }
  await W.setBoard(list, M ? M.frame : SAVE.p.equip.frame);
}

// ---- boot: photos, fonts, the save, the world -------------------------------------------------------------------------
(async () => {
  const prog = (k, l) => { $('#prog i').style.width = Math.round(k * 100) + '%'; if (l) $('#progl').textContent = l + '…'; };
  prog(0.02, '读存档和照片');
  const saveP = openSave();
  await Promise.race([document.fonts.load('700 20px "Noto Serif SC"', '旅拍大富翁冲印卡暗房0123'), wait(2500)]).catch(() => {});
  await Promise.all(PHOTO_IDS.map(async (id) => { photos[id] = await loadPhoto(id); }));
  let guess = {}; try { guess = JSON.parse(localStorage.getItem('paper-monopoly-profile-v2') || '{}').equip || {}; } catch {}
  try {
    const { buildWorld } = await import('./world.js');
    W = await buildWorld({ photos, equip: guess, onProgress: (k, l) => prog(0.05 + k * 0.9, l) });
  } catch (err) { console.error(err); $('#progl').textContent = '纸雕世界没能展开（需要 WebGL）：' + err.message; return; }
  SAVE = await saveP; prog(1, '好了');
  await applyEquip(true);
  W.lobby(true);
  W.onCardClick((i) => { if (!busyModal) showDeed(i); });
  $('#load').classList.add('gone');
  showLobby();
  ROOM = await openRoom();
  initLobbyNet();
})();
async function applyEquip(first = false) {
  const e = SAVE.p.equip;
  W.restyleBoard(e.board); W.setWeather(e.weather); W.setLandmarks(e.landmarks, !first);
  await W.reprintCards(e.frame);
  const mood = item(e.light)?.mood || 'day'; if (first ? mood !== 'day' : true) W.mood(mood);
}
initCardsUI({ modal: (...a) => modal(...a), closeModal: () => closeModal(), setClosable: (f) => { closable = f; }, toast: (...a) => toast(...a), get SAVE() { return SAVE; }, esc, onChange: () => renderMe() });
function toast(text, ms = 2600) { const t = $('#toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms); }

// ---- rich lines: parts are strings, { p }, { t }, { em } — rendered as text, never markup --------------------------
function rich(el, parts, players) {
  el.textContent = '';
  for (const x of parts || []) {
    if (typeof x === 'string') el.append(money(x));
    else if (x && typeof x === 'object' && 'p' in x) { const s = document.createElement('b'); const p = players?.[x.p]; s.textContent = p ? p.name : '?'; if (p) s.style.color = p.color; el.append(s); }
    else if (x && typeof x === 'object' && 't' in x) el.append(`「${TILES[+x.t] ? tname(+x.t) : '?'}」`);
    else if (x && typeof x === 'object' && 'em' in x) { const e = document.createElement('em'); e.textContent = money(String(x.em)); el.append(e); }
  }
  return el;
}

// ---- modal + dock helpers ------------------------------------------------------------------------------------------
let busyModal = false, closable = null;
function modal(html, size = '') { $('#mcard').className = 'sheet' + (size ? ' ' + size : ''); $('#mcard').innerHTML = money(html); $('#modal').classList.add('show'); busyModal = true; closable = null; $('#mcard').onclick = null; }
function closeModal() { $('#modal').classList.remove('show'); busyModal = false; closable = null; $('#mcard').onclick = null; }
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' && closable) { const f = closable; closeModal(); f(); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && closable) { const f = closable; closeModal(); f(); } });
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const LAKE_ICON = { whistle: '🚂', drop: '💧', sail: '⛵', mist: '🌫️' };
function showDice(a, b, anim = true, face = undefined) {
  const lk = $('#dlake');
  if (face !== undefined) { lk.classList.toggle('hide', !face); if (face) { lk.innerHTML = `<b>${LAKE_ICON[face]}</b><small>${LAKE_FACE_NAME[face]}</small>`; lk.dataset.f = face; if (anim) { lk.classList.remove('roll'); void lk.offsetWidth; lk.classList.add('roll'); } } }
  document.querySelectorAll('.die:not(.lake)').forEach((d, k) => { const v = k ? b : a; d.innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[v]?.includes(i) ? 'v' : ''}"></i>`).join(''); if (anim) { d.classList.remove('roll'); void d.offsetWidth; d.classList.add('roll'); } }); }
showDice(3, 4, false);
function acts(list) { $('#acts').innerHTML = ''; for (const a of list) { const b = document.createElement('button'); b.textContent = a.label; if (a.cls) b.className = a.cls; if (a.dis) b.disabled = true; b.onclick = a.fn; $('#acts').append(b); } }

// =====================================================================================================================
// LOBBY
// =====================================================================================================================
function showLobby() {
  document.body.classList.remove('inmatch'); $('#roomv').classList.add('hide'); $('#lobby').classList.remove('hide'); closeModal();
  W.lobby(true); renderMe(); lobbyPresence(); W.setBoard([], SAVE.p.equip.frame); W.restyleBoard(SAVE.p.equip.board || 'b.oat');
}
function renderMe() {
  const p = SAVE.p;
  $('#lv').innerHTML = `${p.level}<small>Lv</small>`;
  if (document.activeElement !== $('#myname')) $('#myname').value = p.name;
  $('#mytitle').textContent = (p.title ? `「${p.title}」 · ` : '') + `第 ${p.level} 站：${ROAD[p.level - 1]?.place || ''}`;
  const need = xpNeed(p.level); $('#xpbar').style.width = (p.level >= MAX_LV ? 100 : Math.round(p.xp / need * 100)) + '%';
  $('#xpt').textContent = p.level >= MAX_LV ? '已经走完整条成长之路' : `经验 ${p.xp} / ${need}，再 ${need - p.xp} 升到 ${p.level + 1} 级`;
  $('#coins').textContent = p.coins + ' 胶片';
  $('#cloud').textContent = SAVE.cloud ? '存档已同步到账户' : '存档保存在这台设备';
  $('#sg').textContent = p.stats.games; $('#sw').textContent = p.stats.wins; $('#so').textContent = p.stats.online;
  const cl = SAVE.claimable().length; $('#roadDot').textContent = cl + ' 个奖励'; $('#roadDot').classList.toggle('hide', !cl);
  const pk = (p.packs.basic || 0) + (p.packs.premium || 0) + (SAVE.dailyReady() ? 1 : 0), have = Object.keys(p.cards).filter((k) => CARD[k]).length;
  $('#cardsDot').textContent = SAVE.dailyReady() ? '今日赠包' : pk + ' 包待拆'; $('#cardsDot').classList.toggle('hide', !pk);
  $('#cardsInfo').textContent = `已收集 ${have} 张 · 牌组 ${p.deck.length}/${DECK_SIZE}`;
  const SEA = currentSeason(), ss = SAVE.ss(SEA.id), tierNow = SEA.tiers.filter((t) => ss.pts >= t.at).length, scl = SAVE.seasonClaimable(SEA.id).length;
  $('#seaName').textContent = `赛季 ${SEA.id.toUpperCase()} · ${SEA.name}${isRerun(SEA) ? ' · 返场' : ''}`;
  $('#seaInfo').textContent = isLive(SEA) ? `${SEA.stampName} ${ss.pts} 枚 · 第 ${tierNow}/${SEA.tiers.length} 档 · 还剩 ${daysLeft(SEA)} 天` : `${SEA.stampName} ${ss.pts} 枚 · 赛季已结束，等下一个赛季`;
  $('#seaDot').textContent = scl + ' 个奖励'; $('#seaDot').classList.toggle('hide', !scl);
  const m = SAVE.match;
  $('#mResume').classList.toggle('hide', !(m && m.S && !m.S.over));
  if (m && m.S) $('#resumeInfo').textContent = `${m.seats.map((s) => s.nm).join('、')} · 第 ${Math.ceil(m.S.turn / m.seats.length)} 轮`;
}
$('#myname').addEventListener('change', () => { const v = $('#myname').value.trim().slice(0, 12); if (v) { SAVE.p.name = v; SAVE.save(); lobbyPresence(); } });
$('#mRoom').onclick = () => openHostRoom();
$('#mQuick').onclick = () => quickStart();
$('#mCards').onclick = () => albumSheet();
$('#mSeason').onclick = () => seasonSheet();
$('#mShop').onclick = () => shopSheet();
$('#mRoad').onclick = () => roadSheet();
$('#mRec').onclick = () => recordsSheet();
$('#mResume').onclick = () => resumeMatch();

// lobby presence + the list of open rooms
let lobbyList = [];
function lobbyPresence(extra = {}) {
  if (!ROOM) return;
  ROOM.presence({ nm: SAVE.p.name, lv: SAVE.p.level, art: item(SAVE.p.equip.token)?.art || 'camera', host: null, seats: null, st: null, ...extra }).catch(() => {});
}
function initLobbyNet() {
  if (!ROOM) { $('#netNote').textContent = '这个页面现在连不上联机房间，可以先和电脑或本机朋友对战。'; return; }
  $('#netNote').textContent = '把这个页面分享给朋友，他们打开后会在这里看到你开的房间。';
  lobbyPresence();
  ROOM.onPeers(() => renderRooms(), () => { $('#netNote').textContent = '联机连接断开了。'; });
}
function renderRooms() {
  if (!ROOM) return;
  lobbyList = ROOM.peers().filter((p) => !p.isMe && p.presence && typeof p.presence.host === 'string' && !p.presence.st);
  const online = ROOM.peers().filter((p) => !p.isMe).length;
  const box = $('#roomList'); box.textContent = '';
  if (!lobbyList.length) { const n = document.createElement('p'); n.className = 'note'; n.textContent = online ? `有 ${online} 位旅人在线，还没人开房间。` : '现在只有你在这里。'; box.append(n); return; }
  for (const p of lobbyList) {
    const r = document.createElement('div'); r.className = 'r';
    const d = document.createElement('div'), nm = document.createElement('b'), sm = document.createElement('small');
    nm.textContent = `${String(p.presence.nm || '旅人').slice(0, 12)} 的房间`; sm.textContent = `${String(p.presence.host).slice(0, 12)} · Lv ${+p.presence.lv || 1} · ${String(p.presence.seats || '')}`;
    d.append(nm, sm); const b = document.createElement('button'); b.textContent = '加入'; b.onclick = () => joinRoom(String(p.presence.host));
    r.append(d, b); box.append(r);
  }
}
$('#codeGo').onclick = () => { const c = $('#codeIn').value.trim().toLowerCase(); if (/^pm-[a-z0-9]{4}$/.test(c)) joinRoom(c); else toast('房间号是 pm- 加 4 位字母数字'); };

// =====================================================================================================================
// ROOM (host)
// =====================================================================================================================
let R = null;   // the room on this page: { code, host, seats, named, started, ... }
const seatColor = (i) => SEAT_COLORS[i];
function freeArt(except = []) { const used = new Set(R.seats.filter((s) => s && s.k !== 'off' && s.k !== 'open').map((s) => s.art).concat(except)); return STARTER_ART.find((a) => !used.has(a)) || 'cup'; }
async function openHostRoom() {
  const me = { k: 'me', nm: SAVE.p.name, art: item(SAVE.p.equip.token)?.art || 'camera', lv: SAVE.p.level };
  R = { code: newCode(), host: true, seats: [me, null, null, null], named: null, started: false, lastAct: {}, asks: new Map(), askN: 0, pubT: 0, noSkill: false, mode: null };
  R.seats[1] = { k: 'ai', nm: AI_NAMES[0], art: freeArt() };
  R.seats[2] = { k: 'ai', nm: AI_NAMES[1], art: freeArt() };
  R.seats[3] = { k: ROOM ? 'open' : 'off' };
  $('#lobby').classList.add('hide'); $('#roomv').classList.remove('hide');
  renderRoom();
  if (ROOM) {
    try {
      R.named = await ROOM.join(R.code);
      R.named.onPeers((ch) => hostPeers(ch));
      renderRoom(); publishHost();
    } catch (e) { console.warn(e); R.named = null; toast('联机房间没开成，先和电脑玩吧'); R.seats.forEach((s, i) => { if (s?.k === 'open') R.seats[i] = { k: 'off' }; }); renderRoom(); }
  }
}
function seatsPublic() { return R.seats.map((s, i) => (s ? { k: s.k === 'me' ? 'host' : s.k, nm: s.nm || '', art: s.art || '', lv: s.lv || 0, peer: s.peer || null, color: seatColor(i) } : { k: 'off' })); }
function publishHost() {
  if (!R?.named) return;
  const now = performance.now();
  if (now - R.pubT < 100) { clearTimeout(R.pubTimer); R.pubTimer = setTimeout(publishHost, 110); return; }
  R.pubT = now;
  const al = R.phase === 'deck' ? PROP_SLOTS.map((k) => (R.allot[k] == null ? 0 : R.allot[k] + 1)).join('') : null;
  const pres0 = { role: 'host', code: R.code, nm: SAVE.p.name, st: R.started ? 1 : R.phase === 'deck' ? 2 : 0, al, ns: R.noSkill ? 1 : 0, md: R.mode || null, seats: seatsPublic(), g: R.game ? packState(R.game.S) : null, ask: [...R.asks.entries()].map(([id, a]) => ({ id, pi: a.pi, req: a.req })) };
  const pres = pres0, key = JSON.stringify(pres);
  if (key === R.lastPub) return; R.lastPub = key;
  R.named.presence(pres).catch(() => { if (pres.g) { pres.g.l = pres.g.l.slice(0, 1); R.named.presence(pres).catch(() => {}); } });
  const lob = { host: R.started || R.phase ? null : R.code, seats: `${R.seats.filter((s) => s && !['off', 'open'].includes(s.k)).length}/${R.seats.filter((s) => s && s.k !== 'off').length} 人`, st: R.started ? 1 : 0 }, lk = JSON.stringify(lob);
  if (lk !== R.lastLobby) { R.lastLobby = lk; lobbyPresence(lob); }
}
function hostPeers(ch) {
  if (!R?.host) return;
  if (ch && ![...ch.joined, ...ch.left, ...ch.updated].some((p) => !p.isMe)) return;   // only my own presence changed
  const before = JSON.stringify(R.seats);
  const peers = R.named.peers(), here = new Set(peers.map((p) => p.peer));
  // seats of guests who left
  R.seats.forEach((s, i) => { if (s?.k === 'remote' && !here.has(s.peer)) { if (!R.started) R.seats[i] = { k: 'open' }; } });
  if (R.started && R.game) for (const [i, pl] of R.game.S.players.entries()) if (pl.kind === 'remote' && !here.has(pl.peer) && !pl.out) dropRemote(i);
  for (const p of peers) {
    if (p.isMe || !p.presence || p.presence.role !== 'guest') continue;
    const pr = p.presence;
    if (!R.started && R.phase === 'deck') {   // a guest's deck and placement
      const dk = pr.dk, seatPi = R.deckSeats.findIndex((s) => s.k === 'remote' && s.peer === p.peer);
      if (seatPi >= 0 && dk && typeof dk === 'object' && Array.isArray(dk.d) && !R.decks[p.peer]) {
        const d = [...new Set(dk.d.map(String).filter((id) => CARD[id]))].slice(0, DECK_SIZE);
        const pl = {}; if (dk.p && typeof dk.p === 'object') for (const [k, id] of Object.entries(dk.p)) if (R.allot[+k] === seatPi && d.includes(String(id))) pl[+k] = String(id);
        const sts = {}; if (dk.s && typeof dk.s === 'object') for (const id of d) sts[id] = Math.max(1, Math.min(3, +dk.s[id] || 1));
        if (d.length) { R.decks[p.peer] = { d, pl, sts }; R.deckUI?.refresh(); }
      }
      continue;
    }
    if (!R.started) {
      const at = R.seats.findIndex((s) => s?.k === 'remote' && s.peer === p.peer);
      const want = Number.isInteger(pr.want) ? pr.want : null;
      const taken = (art, self) => R.seats.some((s, k) => k !== self && s && !['off', 'open'].includes(s.k) && s.art === art);
      const pickArt = (self) => (TOKEN_ARTS.has(pr.art) && !taken(pr.art, self) ? pr.art : (R.seats[self]?.art && !taken(R.seats[self].art, self) ? R.seats[self].art : freeArt([pr.art])));
      if (want != null && want !== at && R.seats[want]?.k === 'open') { if (at >= 0) R.seats[at] = { k: 'open' }; R.seats[want] = { k: 'remote', peer: p.peer, nm: String(pr.nm || '旅人').slice(0, 12), art: null, lv: Math.max(1, Math.min(MAX_LV, +pr.lv || 1)) }; R.seats[want].art = pickArt(want); }
      else if (want == null && at >= 0) R.seats[at] = { k: 'open' };
      else if (at >= 0) { const s = R.seats[at]; s.nm = String(pr.nm || '旅人').slice(0, 12); s.lv = Math.max(1, Math.min(MAX_LV, +pr.lv || 1)); s.art = pickArt(at); }
    } else if (R.game) {
      const pi = R.game.S.players.findIndex((pl) => pl.kind === 'remote' && pl.peer === p.peer);
      if (pi < 0) continue;
      // answers
      if (Array.isArray(pr.ans)) for (const a of pr.ans) { if (!Array.isArray(a)) continue; const q = R.asks.get(a[0]); if (q && q.pi === pi) { R.asks.delete(a[0]); clearTimeout(q.timer); q.resolve(a[1]); publishHost(); } }
      // actions (build / sell / mortgage / trade), each numbered once
      const act = pr.act;
      if (act && Number.isInteger(act.n) && act.n > (R.lastAct[p.peer] || 0)) {
        R.lastAct[p.peer] = act.n;
        if (act.op === 'trade' && act.offer && typeof act.offer === 'object') { const o = act.offer, arr = (v) => (Array.isArray(v) ? v.map((x) => +x).filter((x) => Number.isInteger(x)) : []); R.game.proposeTrade(pi, { to: +o.to, give: arr(o.give), get: arr(o.get), gc: +o.gc || 0, tc: +o.tc || 0 }); }
        else R.game.manage(pi, String(act.op), +act.t);
      }
    }
  }
  if (!R.started && JSON.stringify(R.seats) !== before) renderRoom();
  publishHost();
}
function dropRemote(pi) {
  const G = R.game, pl = G.S.players[pi]; pl.kind = 'ai';
  G.note({ p: pi }, ' 掉线了，由电脑接手。');
  for (const [id, q] of R.asks) if (q.pi === pi) { R.asks.delete(id); clearTimeout(q.timer); q.resolve(G.aiDecide(pi, q.req)); }
  publishHost();
}
const TOKEN_ARTS = new Set(ITEMS.filter((x) => x.cat === 'token').map((x) => x.art));
const roomMode = () => (R?.host ? R.mode : R?.hostMode) || null;
const skillsOff = () => (R?.host ? !!R.noSkill : !!R?.hostNoSkill);
const seaOpen = () => { const S = currentSeason(); return !!S.mode && isLive(S); };
function renderRoom() {
  if (!R) return;
  const host = R.host, pub = host ? seatsPublic() : (R.hostSeats || []), me = host ? 0 : pub.findIndex((s) => s.peer && s.peer === myPeer(ROOM));
  const seatCard = (s, i) => {
    const empty = !s || s.k === 'off' || s.k === 'open';
    const kind = { host: '房主', me: '房主', local: '本机玩家', ai: '电脑', remote: '在线玩家', open: '等人入座', off: '空位' }[s?.k || 'off'];
    let opts = '';
    if (host && i > 0) opts = [['ai', '电脑'], ['local', '本机'], ...(R.named ? [['open', '等人']] : []), ['off', '关闭']].map(([k, l]) => `<button data-seat="${i}" data-k="${k}" class="${s?.k === k || (k === 'open' && s?.k === 'remote') ? 'on' : ''}">${l}</button>`).join('');
    if (!host && s?.k === 'open') opts = `<button class="go" data-sit="${i}">坐这里</button>`;
    if (!host && i === me) opts = `<button data-sit="-1">站起来</button>`;
    const art = empty ? 'camera' : s.art;
    return `<div class="seat sheet ${empty ? 'empty' : ''}" style="--c:${seatColor(i)}"><div class="art"><img alt="" src="${W.preview('token', art)}"></div>
      <div class="nm">${empty ? (s?.k === 'open' ? '空位' : '—') : esc(s.nm)}${i === me ? '（你）' : ''}</div><div class="kd">${kind}${!empty && s.lv ? ' · Lv ' + (+s.lv) : ''}</div><div class="opts">${opts}</div></div>`;
  };
  const mine = host ? R.seats[0] : null;
  const myArt = host ? mine.art : (pub[me]?.art || R.myArt);
  const ownedTokens = ITEMS.filter((x) => x.cat === 'token' && SAVE.owns(x.id));
  const active = pub.filter((s) => s.k && !['off', 'open'].includes(s.k)).length;
  $('#roomc').innerHTML = `<div class="hd"><div><h2 style="font-size:28px;font-weight:900">对战房间</h2><p class="note">${host ? (R.named ? `朋友打开这个页面（用右上角「分享」发给他），在大厅的联机房间里就能看到你的房间，或者输入房间号。` : '联机暂时不可用：可以请电脑或本机朋友入座。') : '等房主开局。'}</p></div>${R.named ? `<span class="rcode">${esc(R.code)}</span>` : ''}</div>
    <div class="seats">${pub.map(seatCard).join('')}</div>
    ${host || me >= 0 ? `<p class="note">我的棋子：</p><div class="tpick">${ownedTokens.map((x) => `<button data-art="${x.art}" class="${x.art === myArt ? 'on' : ''}" title="${esc(x.name)}"><img alt="${esc(x.name)}" src="${W.preview('token', x.art)}"></button>`).join('')}</div>` : ''}
    <p class="note">棋盘：<b style="color:${roomMode() ? '#2f5f8a' : 'var(--ink)'}">${roomMode() ? `赛季 ${roomMode().toUpperCase()} · ${esc(seasonById(roomMode())?.mode?.name || '')}` : '经典'}</b>${roomMode() ? ' · 湖光值、湖光骰、环湖小火车，邮戳 ×1.5' : ''}</p>
    <p class="note">技能卡：<b style="color:${skillsOff() ? 'var(--red)' : 'var(--teal)'}">${skillsOff() ? '本局禁用' : '开启'}</b>${skillsOff() ? ' · 牌只摆进地图当地产，对局里没有手牌' : ' · 每人 8 张，掷骰前打出'}</p>
    <div class="mrow"><button id="rLeave">${host ? '关掉房间' : '离开'}</button>${host && seaOpen() ? `<button id="rMode" class="${R.mode ? 'seago' : ''}">${R.mode ? '换回经典棋盘' : `赛季玩法：${esc(currentSeason().mode.name)}`}</button>` : ''}${host ? `<button id="rSkill" class="${R.noSkill ? 'alt' : ''}">${R.noSkill ? '恢复技能' : '一键禁用技能'}</button><button class="go" id="rStart" ${active < 2 ? 'disabled' : ''}>开局（${active} 人）</button>` : ''}</div>`;
  $('#roomc').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.seat) { const i = +b.dataset.seat, k = b.dataset.k; R.seats[i] = k === 'ai' ? { k, nm: AI_NAMES[i - 1], art: freeArt() } : k === 'local' ? { k, nm: `本机玩家 ${i + 1}`, art: freeArt() } : { k }; renderRoom(); publishHost(); }
    else if (b.dataset.sit) { const i = +b.dataset.sit; R.named?.presence({ want: i >= 0 ? i : null }).catch(() => {}); }
    else if (b.dataset.art) {
      const art = b.dataset.art, it = ITEMS.find((x) => x.art === art && x.cat === 'token');
      if (it) { SAVE.equip('token', it.id); }
      if (host) { if (R.seats.some((s, k) => k && s?.art === art)) { const k = R.seats.findIndex((s, k2) => k2 && s?.art === art); R.seats[k].art = R.seats[0].art; } R.seats[0].art = art; renderRoom(); publishHost(); }
      else { R.myArt = art; R.named?.presence({ art }).catch(() => {}); }
    }
  };
  $('#rLeave').onclick = () => leaveRoom();
  $('#rMode')?.addEventListener('click', () => { R.mode = R.mode ? null : currentSeason().id; toast(R.mode ? `这局用赛季棋盘：${currentSeason().mode.name}` : '换回经典棋盘'); renderRoom(); publishHost(); });
  if (host) { $('#rStart').onclick = () => hostStart(); $('#rSkill').onclick = () => { R.noSkill = !R.noSkill; toast(R.noSkill ? '本局禁用技能：卡只摆进地图' : '技能已恢复'); renderRoom(); publishHost(); }; }
}
async function leaveRoom() {
  const r = R; R = null;
  try { await r?.named?.leave(); } catch {}
  showLobby();
}

// =====================================================================================================================
// ROOM (guest)
// =====================================================================================================================
async function joinRoom(code) {
  if (!ROOM) return toast('联机现在不可用');
  R = { code, host: false, named: null, hostSeats: [], myArt: item(SAVE.p.equip.token)?.art || 'camera', ansList: [], actN: 0, game: null, lastHostSeen: performance.now() };
  $('#lobby').classList.add('hide'); $('#roomv').classList.remove('hide');
  $('#roomc').innerHTML = `<h2>正在进入 ${esc(code)}…</h2>`;
  try { R.named = await ROOM.join(code); } catch (e) { toast('进不去这个房间'); R = null; return showLobby(); }
  R.named.presence({ role: 'guest', nm: SAVE.p.name, lv: SAVE.p.level, art: R.myArt, want: null, ans: [], act: null }).catch(() => {});
  R.named.onPeers(() => guestSync());
  R.watch = setInterval(() => {   // the host gone for a while: the room is over
    if (!R || R.host) return clearInterval(R?.watch);
    const h = R.named.peers().find((p) => p.presence?.role === 'host');
    if (h) R.lastHostSeen = performance.now();
    else if (performance.now() - R.lastHostSeen > 8000) { clearInterval(R.watch); toast('房主离开了，房间关闭。', 4000); const s = R; R = null; s.named?.leave().catch(() => {}); endGuestMatch(); showLobby(); }
  }, 1000);
}
function guestSync() {
  if (!R || R.host) return;
  const h = R.named.peers().find((p) => p.presence?.role === 'host');
  if (!h) return;
  R.lastHostSeen = performance.now();
  const pr = h.presence;
  if (pr === R.lastHostPres) return; R.lastHostPres = pr;
  if ((pr.md || null) !== (R.hostMode || null)) { R.hostMode = pr.md || null; }
  if (!!pr.ns !== !!R.hostNoSkill) { R.hostNoSkill = !!pr.ns; if (R.deckOpen) R.deckUI?.redraw(); }
  R.hostSeats = Array.isArray(pr.seats) ? pr.seats.slice(0, 4).map((s) => ({ k: String(s?.k || 'off'), nm: String(s?.nm || '').slice(0, 12), art: TOKEN_ARTS.has(s?.art) ? s.art : 'camera', lv: +s?.lv || 0, peer: typeof s?.peer === 'string' ? s.peer : null })) : [];
  if (pr.st === 2 && !R.game) {   // 布阵
    if (!R.deckOpen) {
      const act = R.hostSeats.map((s, i) => ({ ...s, color: SEAT_COLORS[i] })).filter((s) => !['off', 'open'].includes(s.k));
      const mePi = act.findIndex((s) => s.peer === myPeer(ROOM)), al = {}, a = String(pr.al || '');
      PROP_SLOTS.forEach((k, j) => { const v = parseInt(a[j], 10); if (v > 0) al[k] = v - 1; });
      if (mePi >= 0) {
        R.deckOpen = true; $('#roomv').classList.add('hide');
        R.deckUI = deckSheet({ mePi, allot: al, seats: act.map((s) => ({ name: s.nm, color: s.color })), title: '布阵', readyLabel: '准备好了', stayAfterReady: true, skills: () => !R.hostNoSkill,
          onReady: (deck, place, st) => { R.named.presence({ dk: { d: deck, p: place, s: st } }).catch(() => {}); toast('已准备，等房主开局'); } });
      }
    }
    return;
  }
  if (R.deckOpen && !pr.st) { R.deckOpen = false; closeModal(); R.named.presence({ dk: null }).catch(() => {}); $('#roomv').classList.remove('hide'); }
  if (!pr.st || !pr.g) { if (!R.game) renderRoom(); return; }
  // the match: rebuild the state from the host's presence
  if (!R.seatsAtStart) {
    R.seatsAtStart = R.hostSeats.map((s, i) => ({ ...s, color: SEAT_COLORS[i] })).filter((s) => !['off', 'open'].includes(s.k));
    R.mePi = R.seatsAtStart.findIndex((s) => s.peer === myPeer(ROOM));
  }
  const S = unpackState(pr.g, R.seatsAtStart.map((s) => ({ ...s, k: s.k === 'host' ? 'local' : s.k })));
  const G = new Game(S, NULL_IO);
  if (!R.game) startGuestMatch(G); else R.game = G;
  reconcile(G);
  renderMatch(G); refreshSheet?.();
  // questions for me
  const asks = Array.isArray(pr.ask) ? pr.ask : [];
  const mine = asks.find((a) => a && a.pi === R.mePi);
  if (mine && R.pending?.id !== mine.id && !R.ansList.some((a) => a[0] === mine.id)) {
    R.pending?.cancel?.();
    const id = mine.id; let cancelled = false;
    R.pending = { id, cancel: () => { cancelled = true; cancelPrompt(); } };
    prompt(() => R.game, R.mePi, sanitizeReq(mine.req), guestVia()).then((v) => {
      if (cancelled || !R) return;
      R.ansList = [[id, v], ...R.ansList].slice(0, 4); R.pending = null;
      R.named.presence({ ans: R.ansList }).catch(() => {});
    });
  } else if (R.pending && !asks.some((a) => a?.id === R.pending.id)) { R.pending.cancel(); R.pending = null; }
  if (S.over && !R.finished) { R.finished = true; setTimeout(() => finishMatch(G, R?.mePi ?? -1, true), 1200); }
}
function sanitizeReq(q) {
  q = q && typeof q === 'object' ? q : {}; const n = (v) => (Number.isFinite(+v) ? +v : 0), arr = (v) => (Array.isArray(v) ? v.map(n).filter((x) => x >= 0 && x < 40) : []);
  return { kind: String(q.kind || ''), canRoll: !!q.canRoll, tile: n(q.tile) % 40, price: n(q.price), lead: Number.isInteger(q.lead) ? q.lead : -1, canPay: !!q.canPay, hasCard: !!q.hasCard, round: n(q.round), deck: q.deck === 'chance' ? 'chance' : 'chest', id: n(q.id) % 16, need: n(q.need), why: String(q.why || '').slice(0, 20), from: n(q.from), swap: Number.isInteger(q.swap) ? q.swap : null, cash: n(q.cash), give: arr(q.give), get: arr(q.get), gc: n(q.gc), tc: n(q.tc) };
}
function guestVia() {
  return {
    act: (op, t) => { R.actN++; R.named.presence({ act: { n: R.actN, op, t } }).catch(() => {}); },
    trade: (offer) => { R.actN++; R.named.presence({ act: { n: R.actN, op: 'trade', offer } }).catch(() => {}); return Promise.resolve('sent'); },
  };
}
const NULL_IO = { ask: async () => null, fx: async () => {}, say() {}, note() {}, changed() {}, wait: () => Promise.resolve() };
function startGuestMatch(G) {
  if (R.deckOpen) { R.deckOpen = false; closeModal(); }
  R.game = G; R.mirror = null; R.skillSeen = G.S.skill?.n || 0;
  showCards(G.S);
  $('#roomv').classList.add('hide'); document.body.classList.add('inmatch'); W.lobby(false); W.resetBoard();
  G.S.players.forEach((p, i) => W.addToken(i, p.art, p.color));
  if (G.S.train) { W.addTrain(G.S.train.pos); seasonRules(G.S, false); }
  $('#bEnd').classList.add('hide');
}
function endGuestMatch() { document.body.classList.remove('inmatch'); $('#bEnd').classList.remove('hide'); }
function reconcile(G) {   // make the world show the state (guests and restored matches)
  const S = G.S;
  if (!R.mirror) {
    R.mirror = { pos: S.players.map((p) => p.pos), own: S.own.map((o) => ({ ...o })), out: S.players.map((p) => p.out), dice: S.dice[2], card: S.card?.n || 0, train: S.train?.pos ?? null, runs: S.train?.runs || 0 };
    if (S.train) W.placeTrain(S.train.pos);
    S.players.forEach((p, i) => { W.placeToken(i, p.pos); if (p.out) W.outToken(i); });
    S.own.forEach((o, i) => { if (o.o >= 0) W.setOwner(i, S.players[o.o]?.color, false); if (o.h) W.setHouses(i, o.h); if (o.m) W.setMortgaged(i, true); });
  } else {
    const M = R.mirror;
    S.players.forEach((p, i) => {
      if (p.pos !== M.pos[i]) { const d = (p.pos - M.pos[i] + 40) % 40; if (d >= 1 && d <= 12 && !(p.jail && p.pos === 10)) { const path = []; for (let k = 1; k <= d; k++) path.push((M.pos[i] + k) % 40); W.moveToken(i, path); } else W.jumpToken(i, p.pos); M.pos[i] = p.pos; }
      if (p.out && !M.out[i]) { W.outToken(i); M.out[i] = true; }
    });
    S.own.forEach((o, i) => {
      const m = M.own[i];
      if (o.o !== m.o) W.setOwner(i, o.o >= 0 ? S.players[o.o]?.color : null, true);
      if (o.h !== m.h) W.setHouses(i, o.h);
      if (o.m !== m.m) W.setMortgaged(i, o.m);
      M.own[i] = { ...o };
    });
    if (S.dice[2] !== M.dice) { M.dice = S.dice[2]; showDice(S.dice[0], S.dice[1], true, S.mode ? S.lake : null); }
    if (S.train && (S.train.pos !== M.train || S.train.runs !== M.runs)) {
      const d = (S.train.pos - M.train + 40) % 40, path = []; for (let k = 1; k <= d; k++) path.push((M.train + k) % 40);
      if (d > 0 && d <= 20) W.moveTrain(path); else W.placeTrain(S.train.pos);
      M.train = S.train.pos; M.runs = S.train.runs;
    }
  }
  W.follow(S.cur);
}

// =====================================================================================================================
// MATCH (host / local)
// =====================================================================================================================
// 布阵 first: everyone picks a deck and pins cards on their squares; computers and hot-seat friends get a fair random deck
function hostStart() {
  const seats = R.seats.map((s, i) => (s && !['off', 'open'].includes(s.k) ? { ...s, color: seatColor(i) } : null)).filter(Boolean);
  if (seats.length < 2) return;
  R.deckSeats = seats; R.allot = allot(seats.length); R.decks = {}; R.phase = 'deck';
  publishHost(); lobbyPresence({ host: null, st: 1 });
  $('#roomv').classList.add('hide');
  const status = () => seats.map((s) => `<span style="--c:${s.color}" class="${s.k === 'remote' && !R.decks[s.peer] ? 'wait' : ''}">${esc(s.nm)} · ${s.k === 'remote' ? (R.decks[s.peer] ? '已准备' : '布阵中…') : s.k === 'me' ? '你' : s.k === 'ai' ? '电脑 · 随机牌组' : '本机 · 随机牌组'}</span>`).join('');
  R.deckUI = deckSheet({
    mePi: 0, allot: R.allot, seats: seats.map((s) => ({ name: s.nm, color: s.color })), title: '布阵', status,
    skills: () => !R.noSkill, toggleSkills: () => { R.noSkill = !R.noSkill; publishHost(); },
    readyLabel: seats.some((s) => s.k === 'remote') ? '开始对局（没准备好的人随机配牌）' : '开始对局',
    onReady: (deck, place, st) => launch(deck, place, st), onQuick: (deck, place, st) => launch(deck, place, st),
    onLeave: () => { R.phase = null; closeModal(); $('#roomv').classList.remove('hide'); publishHost(); renderRoom(); },
  });
  function launch(deck, place, st) {
    closeModal();
    const mine = (pi) => Object.keys(R.allot).map(Number).filter((k) => R.allot[k] === pi);
    const S = newState(seats.map((s, pi) => {
      let d, pl, sts = {};
      if (s.k === 'me') { d = deck; pl = place; sts = st; }
      else if (s.k === 'remote' && R.decks[s.peer]) ({ d, pl, sts } = R.decks[s.peer]);
      else { d = aiDeck(); pl = autoPlace(d, mine(pi)); }
      const okPl = {}; for (const [k, id] of Object.entries(pl || {})) if (R.allot[k] === pi && d.includes(id)) okPl[k] = id;
      const gone = s.k === 'remote' && !R.named?.peers().some((q) => q.peer === s.peer);
      return { name: s.nm, art: s.art, color: s.color, kind: s.k === 'me' || s.k === 'local' ? 'local' : gone ? 'ai' : s.k, peer: s.peer || null, me: s.k === 'me', deck: d, stars: sts, place: okPl, noSkill: !!R.noSkill };
    }), { mode: R.mode || null });
    R.phase = null; R.started = true; R.matchSeats = seats.map((s) => ({ nm: s.nm, art: s.art, color: s.color, k: s.k }));
    startHostMatch(S, { online: seats.some((s) => s.k === 'remote') });
  }
}
// the lobby's one button: me and two computers, decks picked and pinned automatically, straight into the match
function quickStart(mode = null) {
  const me = { k: 'me', nm: SAVE.p.name, art: item(SAVE.p.equip.token)?.art || 'camera', lv: SAVE.p.level };
  R = { code: null, host: true, seats: [me, null, null, { k: 'off' }], named: null, started: false, lastAct: {}, asks: new Map(), askN: 0, pubT: 0 };
  R.seats[1] = { k: 'ai', nm: AI_NAMES[0], art: freeArt() }; R.seats[2] = { k: 'ai', nm: AI_NAMES[1], art: freeArt() };
  const seats = R.seats.map((s, i) => (s && s.k !== 'off' ? { ...s, color: seatColor(i) } : null)).filter(Boolean), al = allot(seats.length);
  const mine = (pi) => Object.keys(al).map(Number).filter((k) => al[k] === pi);
  const deck = autoDeck(SAVE.p.cards); SAVE.setDeck(deck);
  const S = newState(seats.map((s, pi) => { const d = pi ? aiDeck() : deck; return { name: s.nm, art: s.art, color: s.color, kind: pi ? 'ai' : 'local', me: !pi, deck: d, stars: pi ? {} : Object.fromEntries(d.map((id) => [id, SAVE.stars(id)])), place: autoPlace(d, mine(pi)) }; }), { mode });
  R.started = true; R.matchSeats = seats.map((s) => ({ nm: s.nm, art: s.art, color: s.color, k: s.k }));
  $('#lobby').classList.add('hide'); toast(mode ? '换上赛季棋盘，小火车进站中…' : '牌组配好了，正在把你的卡冲印到地图上…');
  startHostMatch(S, { online: false });
}
function resumeMatch() {
  const m = SAVE.match; if (!m?.S) return;
  R = { code: null, host: true, seats: [], named: null, started: true, lastAct: {}, asks: new Map(), askN: 0, matchSeats: m.seats, resumed: true };
  startHostMatch(structuredClone(m.S), { online: false, restore: true });
}
function startHostMatch(S, { online, restore = false }) {
  $('#lobby').classList.add('hide'); $('#roomv').classList.add('hide'); document.body.classList.add('inmatch');
  $('#bEnd').classList.remove('hide');
  W.lobby(false); W.resetBoard();
  S.players.forEach((p, i) => W.addToken(i, p.art, p.color));
  if (S.train) W.addTrain(S.train.pos);
  const io = hostIO();
  const G = new Game(S, io); R.game = G; R.online = online; R.skillSeen = S.skill?.n || 0;
  if (restore) { R.mirror = null; reconcile(G); G.note('继续上一局。'); }
  renderMatch(G); publishHost();
  if (!online) SAVE.saveMatch({ S, seats: R.matchSeats, at: Date.now() });
  showCards(S).then(() => (S.mode && !restore ? seasonRules(S, true) : null)).then(() => { if (R?.game === G) G.run().catch((e) => { console.error(e); toast('对局出错了：' + e.message, 5000); }); });
}
function hostIO() {
  return {
    ask: (pi, req) => {
      const p = R.game.S.players[pi];
      if (p.kind === 'remote') return remoteAsk(pi, req);
      return prompt(() => R.game, pi, req, hostVia(pi));
    },
    fx: (kind, ...a) => {
      const S = R.game?.S;
      switch (kind) {
        case 'move': return FAST ? W.placeToken(a[0], a[1][a[1].length - 1]) : W.moveToken(a[0], a[1]);
        case 'jump': return FAST ? W.placeToken(a[0], a[1]) : W.jumpToken(a[0], a[1]);
        case 'owner': W.setOwner(a[0], a[1] >= 0 ? S.players[a[1]].color : null, a[2] !== false); break;
        case 'houses': W.setHouses(a[0], a[1]); break;
        case 'mort': W.setMortgaged(a[0], a[1]); break;
        case 'follow': W.follow(a[0]); break;
        case 'dice': showDice(a[0], a[1], true, a[2] ?? null); break;
        case 'train': return FAST ? W.placeTrain(a[0][a[0].length - 1]) : W.moveTrain(a[0]);
        case 'trainjump': W.placeTrain(a[0]); return wait(FAST ? 0 : 500);
        case 'out': W.outToken(a[0]); break;
      }
      return Promise.resolve();
    },
    say: (parts) => rich($('#msg'), parts, R.game?.S.players),
    note: () => {},
    changed: () => { if (!R?.game) return; renderMatch(R.game); publishHost(); refreshSheet?.(); },
    wait,
    turnEnd: () => { if (R && !R.online && R.game && !R.game.S.over) SAVE.saveMatch({ S: R.game.S, seats: R.matchSeats, at: Date.now() }); },
    over: () => { if (!R.online) SAVE.saveMatch(null); const me = R.game.S.players.findIndex((p) => p.me); setTimeout(() => finishMatch(R.game, me, R.online), FAST ? 0 : 1400); },
  };
}
function hostVia(pi) { return { act: (op, t) => R.game.manage(pi, op, t), trade: (offer) => R.game.proposeTrade(pi, offer) }; }
function remoteAsk(pi, req) {
  return new Promise((resolve) => {
    const id = ++R.askN, ms = req.kind === 'card' ? 9000 : 90000;
    const timer = setTimeout(() => { if (R.asks.delete(id)) { resolve(R.game.aiDecide(pi, req)); publishHost(); } }, FAST ? 2500 : ms);
    R.asks.set(id, { pi, req, resolve, timer }); publishHost();
  });
}
function renderMatch(G) {
  const S = G.S;
  if (S.skill && S.skill.n !== R.skillSeen) { R.skillSeen = S.skill.n; skillFx(S.skill, S.players[S.skill.pi]); }
  renderHand(G);
  $('#bRules')?.classList.toggle('hide', !S.mode); document.body.classList.toggle('seamatch', !!S.mode);
  $('#ledger').innerHTML = S.players.map((p, i) => {
    const mine = PROPS.filter((t) => S.own[t].o === i);
    return `<div class="pl sheet ${i === S.cur && !S.over ? 'on' : ''} ${p.out ? 'out' : ''}" style="--c:${p.color}">
      <div class="n"><i></i><span>${esc(p.name)}</span></div><div class="cash">${money('¥')}${p.cash}</div>
      <div class="st">${p.out ? '已破产' : p.jail ? '暗房中' : { local: '玩家', ai: '电脑', remote: '在线' }[p.kind] || ''}${p.free.length ? ' · 免冲洗券×' + p.free.length : ''} · ${mine.length} 处</div>
      <div class="chips">${mine.map((t) => `<b class="${S.own[t].m ? 'm' : ''}" style="background:${bandOf(TILES[t])}"></b>`).join('')}</div></div>`;
  }).join('');
  if (!R?.host) rich($('#msg'), S.msg, S.players);
  const lw = $('#logw'); lw.textContent = '';
  for (const line of S.log || []) lw.append(rich(document.createElement('p'), line, S.players));
}
function skillFx(sk, p) {
  const c = CARD[sk.c]; if (!c || FAST) return;
  const box = $('#skfx'); box.innerHTML = `<div class="in" style="--g:${REGIONS[c.region].color}">${cardHTML(sk.c, { count: sk.st >= 3 ? 4 : sk.st >= 2 ? 2 : 1 })}<div class="lab"></div></div>`;
  box.querySelector('.lab').textContent = `${p?.name || ''} · ${skillOf(c, R?.game?.S?.mode).skill}`;
  clearTimeout(skillFx.t); skillFx.t = setTimeout(() => { box.innerHTML = ''; }, 2000);
}
// the hand of skill cards for the seat in front of this screen; live while that seat may play one
let handLive = null;   // { pi, play(k) } while a turn prompt is open
function renderHand(G) {
  const S = G.S, pi = handLive ? handLive.pi : myHumanSeat(G), p = S.players[pi], el = $('#hand');
  if (!p || !p.hand?.length || S.over) { el.innerHTML = ''; return; }
  const live = handLive && handLive.pi === pi && G.canSkill(pi, 0) !== undefined;
  el.classList.toggle('live', !!live && p.skillTurn !== S.turn);
  el.innerHTML = p.hand.map((h, k) => cardHTML(h.c, { count: h.st >= 3 ? 4 : h.st >= 2 ? 2 : 1, size: 'xs', used: !!h.u, attrs: `data-k="${k}" title="${esc(CARD[h.c].name + ' · ' + skillOf(CARD[h.c], S.mode).skill + '：' + skillText(CARD[h.c], h.st, S.mode))}"` })).join('');
}
$('#hand').addEventListener('click', (e) => {
  const pc = e.target.closest('.pc[data-k]'); if (!pc || busyModal) return;
  const G = R?.game; if (!G) return;
  const k = +pc.dataset.k, pi = handLive ? handLive.pi : myHumanSeat(G), h = G.S.players[pi]?.hand?.[k]; if (!h) return;
  const can = handLive && handLive.pi === pi && G.canSkill(pi, k);
  modal(cardBig(h.c, h.st >= 3 ? 4 : h.st >= 2 ? 2 : 1, true, G.S.mode) + `<p class="note">${h.u ? '这张已经用过了。' : can ? '现在打出吗？' : G.S.players[pi].skillTurn === G.S.turn ? '这回合已经打过一张了。' : '轮到你、掷骰之前才能打出。'}</p><div class="mrow"><button id="hkx">留着</button>${can ? '<button class="go" id="hgo">打出</button>' : ''}</div>`, 'wide');
  closable = () => {}; $('#hkx').onclick = closeModal;
  if (can) $('#hgo').onclick = () => { closeModal(); const f = handLive; handLive = null; f.play(k); };
});
const myHumanSeat = (G) => { const S = G.S; if (!R?.host) return R?.mePi ?? -1; if (S.players[S.cur]?.kind === 'local' && !S.players[S.cur].out) return S.cur; return S.players.findIndex((p) => p.me); };

// ---- prompts: the same UI for a local seat and for an online guest ---------------------------------------------------
let cancelPrompt = () => {};
let refreshSheet = null;
function prompt(getG, pi, req, via) {
  return new Promise((resolve) => {
    const G = getG(), p = G.S.players[pi];
    let done = false; const finish = (v) => { if (done) return; done = true; cancelPrompt = () => {}; resolve(v); };
    cancelPrompt = () => { if (done) return; done = true; handLive = null; acts([]); if (busyModal) closeModal(); };
    switch (req.kind) {
      case 'turn': {
        if (req.canRoll) { handLive = { pi, play: (k) => { acts([]); finish({ skill: k }); } }; renderHand(G); }
        const fin0 = finish; const finishT = (v) => { handLive = null; fin0(v); };
        const draw = () => { if (done) return; acts([
          req.canRoll ? { label: '掷骰子', cls: 'go', fn: () => { acts([]); finishT('roll'); } } : { label: '结束回合', cls: 'go', fn: () => { acts([]); finishT('end'); } },
          { label: '我的地产', fn: () => manageSheet(getG, pi, via) }, { label: '交易', fn: () => tradeSheet(getG, pi, via) }]); };
        const canPlay = req.canRoll && p.hand?.some((h, k) => G.canSkill(pi, k));
        rich($('#msg'), req.canRoll ? ['轮到 ', { p: pi }, canPlay ? '：先打一张技能卡，或者直接掷骰子。' : '：掷骰子吧。'] : [{ p: pi }, '，还要盖房或交易吗？'], G.S.players); draw(); break;
      }
      case 'buy': {
        const t = TILES[req.tile];
        showDeed(req.tile, `<button id="dA">拍卖</button><button class="go" id="dB" ${p.cash < t.price ? 'disabled' : ''}>买下 ¥${t.price}</button>`);
        $('#dA').onclick = () => { closeModal(); finish('auction'); }; $('#dB').onclick = () => { closeModal(); finish('buy'); }; break;
      }
      case 'bid': {
        const opts = [10, 50, 100].filter((d) => req.price + d <= p.cash);
        modal(deedHTML(G, req.tile) + `<p class="note">拍卖中 · 当前出价 <b class="big">¥${req.price}</b> <span id="lead"></span></p><p class="note"><span id="who"></span>，加价还是放弃？</p><div class="mrow">${opts.map((d) => `<button class="go" data-d="${d}">+${d}</button>`).join('')}<button id="ap">放弃</button></div>`);
        if (req.lead >= 0) rich($('#lead'), ['· 领先：', { p: req.lead }], G.S.players); rich($('#who'), [{ p: pi }], G.S.players);
        $('#mcard').onclick = (e) => { const b = e.target.closest('button[data-d]'); if (b) { closeModal(); finish(req.price + +b.dataset.d); } };
        $('#ap').onclick = () => { closeModal(); finish(null); }; break;
      }
      case 'jail':
        rich($('#msg'), [{ p: pi }, ` 在暗房里（第 ${req.round} 轮）。`], G.S.players);
        acts([{ label: '掷双数出暗房', cls: 'go', fn: () => { acts([]); finish('roll'); } }, { label: '付 50 出来', dis: !req.canPay, fn: () => { acts([]); finish('pay'); } }, ...(req.hasCard ? [{ label: '用免冲洗券', fn: () => { acts([]); finish('card'); } }] : [])]);
        break;
      case 'card': {
        const c = (req.deck === 'chance' ? CHANCE : CHEST)[req.id] || { t: '' };
        modal(`<div class="band" style="background:${req.deck === 'chance' ? '#a8402f' : '#3f7f86'}"><small>${req.deck === 'chance' ? '那一刻' : '冲印盒'}</small><h2>${req.deck === 'chance' ? '瞬间卡' : '冲印卡'}</h2></div><img class="ph" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:2px" src="${photoSrc(req.deck === 'chance' ? 'ch1' : 'cc1')}" alt=""><p class="cardtxt" id="ctx"></p><div class="mrow"><button class="go" id="cok">好</button></div>`);
        $('#ctx').textContent = c.t; $('#cok').onclick = () => { closeModal(); finish('ok'); };
        if (FAST) { closeModal(); finish('ok'); } break;
      }
      case 'raise': {
        refreshSheet = null;
        manageSheet(getG, pi, via, { need: req.need, why: req.why, onAuto: () => finish('auto') }).then(() => finish('ok')); break;
      }
      case 'broke':
        modal(`<h2>付不起了</h2><p class="note" id="bkn"></p><div class="mrow"><button class="go" id="bk">宣布破产</button></div>`);
        $('#bkn').textContent = `${req.why}需要 ¥${req.need}，把房子全卖、地产全抵押也不够。`; $('#bk').onclick = () => { closeModal(); finish('ok'); }; break;
      case 'offer': {
        const card = (k) => `<button class="pi" style="--c:${bandOf(TILES[k])};cursor:default"><img src="${tph(k)}" alt="">${esc(tname(k))}</button>`;
        modal(`<h2><span id="ofrom"></span> 想和你交易</h2><p class="note">它想要你的：</p><div class="plist">${card(req.tile)}</div><p class="note">给你：</p><div class="plist">${req.swap != null ? card(req.swap) : ''}${req.cash ? `<div class="big">¥${req.cash}</div>` : ''}</div><div class="mrow"><button id="ono">不换</button><button class="go" id="oyes">成交</button></div>`);
        rich($('#ofrom'), [{ p: req.from }], G.S.players);
        $('#ono').onclick = () => { closeModal(); finish(false); }; $('#oyes').onclick = () => { closeModal(); finish(true); }; break;
      }
      case 'trade': {
        const list = (ts) => ts.map((k) => `<button class="pi" style="--c:${bandOf(TILES[k])};cursor:default"><img src="${tph(k)}" alt="">${esc(tname(k))}</button>`).join('') || '<p class="note">没有地产</p>';
        modal(`<h2><span id="tfrom"></span> 提出交易</h2><p class="note" id="tto"></p><div class="cols"><div><h3>你得到</h3><div class="plist">${list(req.give)}</div>${req.gc ? `<p class="big">¥${req.gc}</p>` : ''}</div><div><h3>你给出</h3><div class="plist">${list(req.get)}</div>${req.tc ? `<p class="big">¥${req.tc}</p>` : ''}</div></div><div class="mrow"><button id="tno">不同意</button><button class="go" id="tyes">同意</button></div>`, 'wide');
        rich($('#tfrom'), [{ p: req.from }], G.S.players); rich($('#tto'), ['问 ', { p: pi }], G.S.players);
        $('#tno').onclick = () => { closeModal(); finish(false); }; $('#tyes').onclick = () => { closeModal(); finish(true); }; break;
      }
      default: finish(null);
    }
  });
}

// ---- sheets during a match ------------------------------------------------------------------------------------------
function deedHTML(G, i) {
  const t = TILES[i], o = G ? G.S.own[i] : { o: -1, h: 0, m: false }, band = bandOf(t), price = t.price, tc = tcard(i);
  let rows = '';
  const mul = tc && tc.by >= 0 ? RARITY[CARD[tc.c].r].rent : 1;
  if (t.type === 'prop') rows = ['空地租金', '1 栋房', '2 栋房', '3 栋房', '4 栋房', '酒店'].map((l, k) => `<tr class="${o.o >= 0 && o.h === k ? 'now' : ''}"><td>${l}${k === 0 ? '（集齐整组翻倍）' : ''}</td><td>¥${Math.round(t.rent[k] * mul)}</td></tr>`).join('') + `<tr><td>每栋房 / 酒店造价</td><td>¥${GROUPS[t.g].house}</td></tr>`;
  if (t.type === 'rail') rows = [1, 2, 3, 4].map((n) => `<tr><td>拥有 ${n} 条交通线</td><td>¥${25 * 2 ** (n - 1)}</td></tr>`).join('');
  if (t.type === 'util') rows = `<tr><td>拥有 1 处：点数 × 4</td><td></td></tr><tr><td>拥有 2 处：点数 × 10</td><td></td></tr>`;
  if (price) rows += `<tr><td>抵押可得 / 赎回</td><td>¥${price / 2} / ¥${Math.ceil(price / 2 * 1.1)}</td></tr>`;
  const own = G && o.o >= 0 ? `<p class="note">主人：<b style="color:${G.S.players[o.o].color}">${esc(G.S.players[o.o].name)}</b>${o.m ? ' · 已抵押' : ''}${o.h ? ` · ${o.h === 5 ? '酒店' : o.h + ' 栋房'}` : ''}</p>` : price ? `<p class="note">还没有主人 · 售价 ¥${price}</p>` : '';
  let cardNote = '';
  if (tc && tc.by >= 0 && G) { const c = CARD[tc.c], who = G.S.players[tc.by]; cardNote = `<p class="note"><b style="color:${RARITY[c.r].color}">${RARITY[c.r].name} ${RARITY[c.r].k}</b> · ${esc(REGIONS[c.region].name)} · 由 <b style="color:${who?.color}">${esc(who?.name || '')}</b> 摆上地图：租金 ×${RARITY[c.r].rent}${o.o === tc.by ? '，主人就是摆卡的人，再 ×1.2' : '，摆卡的人自己买下再 ×1.2'}</p>`; }
  return `<div class="deed"><div class="band" style="background:${band}"><small>${esc(t.g ? GROUPS[t.g].name : t.sub)}</small><h2>${esc(tname(i))}</h2></div>
    <img class="ph" src="${tph(i)}" alt="${esc(tname(i))}">${cardNote}${rows ? `<table class="rents">${rows}</table>` : `<p class="note">${esc(t.sub)}</p>`}${own}</div>`;
}
function showDeed(i, buttons = '') {
  const G = R?.game || null;
  modal(deedHTML(G, i) + `<div class="mrow">${buttons || '<button id="dx">合上</button>'}</div>`);
  if (!buttons) { $('#dx').onclick = closeModal; closable = () => {}; }
}
function manageSheet(getG, pi, via, { need = 0, why = '', onAuto = null } = {}) {
  return new Promise((done) => {
    const draw = () => {
      const G = getG(), p = G.S.players[pi], mine = PROPS.filter((t) => G.S.own[t].o === pi);
      const items = mine.map((t) => {
        const o = G.S.own[t], b = [];
        if (G.canBuild(pi, t)) b.push(`<button data-a="build" data-t="${t}">${o.h === 4 ? '盖酒店' : '盖房'} ¥${G.houseCost(t)}</button>`);
        if (G.canSell(pi, t)) b.push(`<button data-a="sell" data-t="${t}">卖房 +${G.houseCost(t) / 2}</button>`);
        if (G.canMortgage(pi, t)) b.push(`<button data-a="mort" data-t="${t}">抵押 +${G.mortVal(t)}</button>`);
        if (G.canUnmortgage(pi, t)) b.push(`<button data-a="unm" data-t="${t}">赎回 ¥${G.unmortCost(t)}</button>`);
        return `<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px dashed rgba(58,42,32,.22);flex-wrap:wrap"><img src="${tph(t)}" alt="" style="width:46px;height:46px;object-fit:cover;border-left:5px solid ${bandOf(TILES[t])};border-radius:2px"><div style="flex:1 1 140px"><b>${esc(tname(t))}</b><div class="note" style="margin:0">${o.m ? '已抵押' : o.h ? (o.h === 5 ? '酒店' : o.h + ' 栋房') : TILES[t].g && G.hasSet(pi, TILES[t].g) ? '整组在手' : ''}</div></div><div style="display:flex;gap:6px;flex-wrap:wrap">${b.join('')}</div></div>`;
      }).join('');
      modal(`<h2>${esc(p.name)} 的地产</h2><p class="note">现金 <b>¥${p.cash}</b>${need ? ` · ${esc(why)}还差 <b style="color:var(--red)">¥${Math.max(0, need - p.cash)}</b>` : ''} · 银行还有 ${G.S.bankHouses} 栋房、${G.S.bankHotels} 家酒店</p>${items || '<p class="note">还没有地产。</p>'}<div class="mrow">${onAuto ? '<button id="mauto">帮我卖房抵押</button>' : ''}<button class="go" id="mx">${need && p.cash < need ? '筹好了再付' : '好了'}</button></div>`, 'wide');
      $('#mcard').onclick = (e) => { const b = e.target.closest('button[data-a]'); if (!b) return; via.act(b.dataset.a, +b.dataset.t); if (R?.host) draw(); };
      $('#mx').onclick = () => { refreshSheet = null; closeModal(); done(); };
      if (onAuto) $('#mauto').onclick = () => { refreshSheet = null; closeModal(); onAuto(); done(); };
      if (!need) closable = () => { refreshSheet = null; done(); };
    };
    refreshSheet = () => { if (busyModal) draw(); };
    draw();
  });
}
function tradeSheet(getG, me, via) {
  const G0 = getG(), others = G0.S.players.map((q, k) => k).filter((k) => k !== me && !G0.S.players[k].out);
  if (!others.length) return;
  let them = others[0]; const give = new Set(), get = new Set();
  const draw = () => {
    const G = getG(), p = G.S.players[me], q = G.S.players[them];
    const list = (pi, sel) => G.tradable(pi).map((t) => `<button class="pi ${sel.has(t) ? 'sel' : ''} ${G.S.own[t].m ? 'm' : ''}" data-t="${t}" data-s="${pi === me ? 'give' : 'get'}" style="--c:${bandOf(TILES[t])}"><img src="${tph(t)}" alt="">${esc(tname(t))}</button>`).join('') || '<p class="note">没有可交易的地产</p>';
    modal(`<h2>交易</h2><p class="note">和谁换：${others.map((k) => `<button data-w="${k}" class="${k === them ? 'alt' : ''}" style="margin:2px">${esc(G.S.players[k].name)}</button>`).join('')}</p>
      <div class="cols"><div><h3>我给出</h3><div class="plist">${list(me, give)}</div><label class="amt">现金 ¥<input id="gc" type="number" min="0" max="${p.cash}" step="10" value="0"></label></div>
      <div><h3>我换来</h3><div class="plist">${list(them, get)}</div><label class="amt">现金 ¥<input id="tc" type="number" min="0" max="${q.cash}" step="10" value="0"></label></div></div>
      <p class="note" id="tn"></p><div class="mrow"><button id="tx">算了</button><button class="go" id="tg">提出交易</button></div>`, 'wide');
    closable = () => {};
    $('#mcard').onclick = (e) => {
      const w = e.target.closest('button[data-w]'); if (w) { them = +w.dataset.w; give.clear(); get.clear(); draw(); return; }
      const b = e.target.closest('button[data-t]'); if (!b) return; const t = +b.dataset.t, set = b.dataset.s === 'give' ? give : get; set.has(t) ? set.delete(t) : set.add(t); b.classList.toggle('sel');
    };
    $('#tx').onclick = closeModal;
    $('#tg').onclick = async () => {
      const offer = { to: them, give: [...give], get: [...get], gc: +$('#gc').value || 0, tc: +$('#tc').value || 0 };
      if (!offer.give.length && !offer.get.length && !offer.gc && !offer.tc) return;
      $('#tn').textContent = '等对方回复…'; $('#tg').disabled = true;
      const r = await via.trade(offer);
      if (r === 'yes') { closeModal(); toast('交易成交。'); }
      else if (r === 'sent') { closeModal(); toast('交易已发给房主处理，看记录里的结果。'); }
      else if (r === 'no') { $('#tn').textContent = '对方没同意，再加点吧。'; $('#tg').disabled = false; }
      else { $('#tn').textContent = '这个交易不成立。'; $('#tg').disabled = false; }
    };
  };
  draw();
}

// ---- tools --------------------------------------------------------------------------------------------------------------
$('#bOver').onclick = () => { if (!W) return; W.overview(!W.isOverview); $('#bOver').textContent = W.isOverview ? '跟随棋子' : '全景'; };
addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !busyModal && document.body.classList.contains('inmatch') && document.activeElement?.tagName !== 'INPUT') $('#bOver').click(); });
$('#bMine').onclick = () => {
  if (!R?.game || busyModal) return; const G = R.game, me = myHumanSeat(G); if (me < 0) return;
  manageSheet(() => R.game, me, R.host ? hostVia(me) : guestVia());
};
$('#bTrade').onclick = () => { if (!R?.game || busyModal) return; const me = myHumanSeat(R.game); if (me < 0 || R.game.S.players[me].out) return; tradeSheet(() => R.game, me, R.host ? hostVia(me) : guestVia()); };
$('#bMood').onclick = () => {
  if (!W) return; const owned = ITEMS.filter((x) => x.cat === 'light' && SAVE.owns(x.id)); const k = owned.findIndex((x) => x.id === SAVE.p.equip.light);
  const nx = owned[(k + 1) % owned.length]; SAVE.equip('light', nx.id); W.mood(nx.mood); toast('光线：' + nx.name + (owned.length < 3 ? '（商店里还有更多光线）' : ''));
};
$('#bLog').onclick = () => $('#logw').classList.toggle('show');
$('#bEnd').onclick = () => {
  if (!R?.game || !R.host || busyModal) return; const G = R.game;
  const rank = G.alive().sort((a, b) => G.netWorth(b) - G.netWorth(a));
  modal(`<h2>现在结算的话</h2><p class="note">按现金 + 地产抵押价 + 房子半价算身家：</p><table class="rents">${rank.map((k) => `<tr><td><b style="color:${G.S.players[k].color}">${esc(G.S.players[k].name)}</b></td><td>¥${G.netWorth(k)}</td></tr>`).join('')}</table><div class="mrow"><button id="ec">接着玩</button><button class="go" id="ee">就此结算</button></div>`);
  closable = () => {}; $('#ec').onclick = closeModal; $('#ee').onclick = () => { closeModal(); cancelPrompt(); G.finish(true); };
};
const hideHint = () => { $('#hint').style.opacity = 0; removeEventListener('pointerdown', hideHint); }; addEventListener('pointerdown', hideHint);

// =====================================================================================================================
// SETTLEMENT
// =====================================================================================================================
function finishMatch(G, mePi, online) {
  cancelPrompt(); acts([]);
  if (R?.asks) { for (const q of R.asks.values()) clearTimeout(q.timer); R.asks.clear(); publishHost(); }
  const S = G.S, n = S.players.length;
  const rankRows = S.ranks.map((k, r) => `<tr><td>${r + 1}. <b style="color:${S.players[k].color}">${esc(S.players[k].name)}</b>${S.players[k].out ? '（破产）' : ''}</td><td>¥${G.netWorth(k)}</td></tr>`).join('');
  let gainHTML = '', lvHTML = '';
  const p = SAVE.p, fromLv = p.level, fromXP = p.xp;
  if (mePi >= 0) {
    const rank = Math.max(0, S.ranks.indexOf(mePi)), st = S.players[mePi].stats;
    const res = settle({ rank, n, stats: st, online, turns: Math.round(S.turn / n) });
    p.coins += res.coins; p.stats.games++; if (rank === 0) p.stats.wins++; if (online) p.stats.online++; p.stats.coinsEarned += res.coins; p.stats.bestWorth = Math.max(p.stats.bestWorth, G.netWorth(mePi));
    const up = SAVE.addXP(res.xp);
    const SEA = currentSeason(), seaLive = isLive(SEA), seaMode = S.mode && S.mode === SEA.id ? SEA.mode : null;
    const stamps = seaLive ? Math.round(seasonStamps({ rank, n, skills: (S.players[mePi].hand || []).filter((h) => h.u).length }) * (seaMode ? seaMode.stampBonus : 1)) : 0;
    const seaFrom = SAVE.ss(SEA.id).pts; if (stamps) SAVE.addStamps(SEA.id, stamps);
    const seaNew = SEA.tiers.filter((t) => seaFrom < t.at && SAVE.ss(SEA.id).pts >= t.at).length;
    SAVE.record({ at: Date.now(), rank: rank + 1, n, coins: res.coins, xp: res.xp, online, worth: G.netWorth(mePi), names: S.players.map((q) => q.name).slice(0, 4), tally: !!S.byTally });
    SAVE.save();
    gainHTML = `<div class="gain">${res.lines.map(([l, v]) => `<span>${esc(l)}</span><span class="film">+${v}</span>`).join('')}<span><b>合计</b></span><span class="film">+${res.coins} 胶片</span><span>经验</span><span>+${res.xp}</span>${stamps ? `<span>${SEA.id.toUpperCase()} ${esc(SEA.stampName)}${seaMode ? ` · 赛季对局 ×${seaMode.stampBonus}` : ''}</span><span style="color:#2f5f8a">+${stamps} 枚</span>` : ''}</div>${seaNew ? `<div class="lvup" style="background:#3d7aa6;color:#f3ead6">赛季之路解锁了 ${seaNew} 档奖励，去「赛季 ${SEA.id.toUpperCase()}」领取。</div>` : ''}`;
    lvHTML = `<div class="xp"><i id="sxp" style="width:${fromLv >= MAX_LV ? 100 : Math.round(fromXP / xpNeed(fromLv) * 100)}%"></i></div><p class="note" id="sxpt">Lv ${fromLv}</p>${up ? `<div class="lvup">升到 ${p.level} 级！成长之路上有 ${SAVE.claimable().length} 个奖励等你去领。</div>` : ''}`;
  }
  modal(`<div class="band" style="background:#3a2a20"><small>${S.byTally ? '提前结算' : '对局结束'}</small><h2>${esc(S.players[S.ranks[0]]?.name || '')} 赢了</h2></div><table class="rents">${rankRows}</table>${gainHTML}${lvHTML}<div class="mrow"><button class="go" id="sback">回大厅</button></div>`, 'wide');
  if (mePi >= 0) setTimeout(() => { const b = $('#sxp'); if (b) { b.style.width = (p.level >= MAX_LV ? 100 : Math.round(p.xp / xpNeed(p.level) * 100)) + '%'; $('#sxpt').textContent = `Lv ${p.level} · 经验 ${p.xp} / ${xpNeed(p.level)}`; } }, 400);
  $('#sback').onclick = () => { const r = R; R = null; r?.named?.leave().catch(() => {}); if (r?.watch) clearInterval(r.watch); endGuestMatch(); showLobby(); };
}

// =====================================================================================================================
// SHOP · ROAD · RECORDS
// =====================================================================================================================
let shopCat = 'pack';
function previewHTML(it) {
  if (it.cat === 'token') return `<img alt="" src="${W.preview('token', it.art)}">`;
  if (it.cat === 'landmark') return `<img alt="" src="${W.preview('landmark', it.id)}">`;
  if (it.cat === 'frame') return `<img alt="" src="${W.preview('frame', it.id)}">`;
  if (it.cat === 'board') return `<div class="swatch">${BOARD_SW[it.id].concat(BOARD_SW[it.id]).map((c) => `<i style="background:${c}"></i>`).join('')}</div>`;
  if (it.cat === 'weather') return `<div class="swatch" style="grid-template-columns:repeat(6,1fr);background:${it.id === 'w.fireflies' ? '#2f3548' : 'transparent'}">${Array.from({ length: 18 }, (_, k) => `<i style="background:${WEATHER_SW[it.id][k % 3]};border-radius:${it.id === 'w.snow' ? '50%' : it.id === 'w.leaves' ? '0 70%' : '60% 0'};transform:rotate(${k * 37}deg) scale(${0.55 + (k % 4) * 0.12})"></i>`).join('')}</div>`;
  if (it.cat === 'light') return `<div style="width:100%;height:100%;background:${LIGHT_SW[it.id]}"></div>`;
  return '';
}
function shopSheet() {
  const draw = () => {
    const p = SAVE.p, list = ITEMS.filter((x) => x.cat === shopCat);
    const isOn = (it) => (it.cat === 'landmark' ? p.equip.landmarks.includes(it.id) : p.equip[it.cat] === it.id);
    modal(`<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><h2 style="font-size:28px;font-weight:900">纸雕商店</h2><span class="film" style="font-size:20px">${p.coins} 胶片</span></div>
      <p class="note">对局结束会按名次、收租、集齐整组和盖房发胶片。棋子在开局时带进对局，其他东西马上就换到棋盘上。</p>
      <div class="tabs">${[['pack', '卡包'], ...CATS].map(([c, l]) => `<button data-cat="${c}" class="${c === shopCat ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${shopCat === 'pack' ? packsHTML() : ''}<div class="shop">${list.map((it) => {
        const own = SAVE.owns(it.id), lock = !own && (it.season || p.level < (it.lvl || 1));
        const btn = own ? (it.cat === 'landmark' ? `<button data-eq="${it.id}" class="${isOn(it) ? 'alt' : ''}">${isOn(it) ? '收起来' : '摆出来'}</button>` : isOn(it) ? '<button disabled>使用中</button>' : `<button data-eq="${it.id}" class="alt">使用</button>`)
          : lock ? `<button disabled>${it.season ? '赛季之路奖励' : `Lv ${it.lvl} 解锁`}</button>` : `<button data-buy="${it.id}" class="go" ${p.coins < it.price ? 'disabled' : ''}>买下</button>`;
        return `<div class="it ${isOn(it) ? 'on' : ''}">${isOn(it) ? '<span class="tag">使用中</span>' : ''}<div class="pv">${previewHTML(it)}</div><b>${esc(it.name)}</b><p>${esc(it.desc)}</p><div class="ft">${own ? '<span class="note" style="margin:0">已拥有</span>' : it.season ? '<span class="sslab">S1 限定</span>' : `<span class="film">${it.price}</span>`}${btn}</div></div>`;
      }).join('')}</div><div class="mrow"><button id="shx">合上</button></div>`, 'xwide');
    closable = () => renderMe();
    $('#mcard').onclick = async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.cat) { shopCat = b.dataset.cat; draw(); }
      else if (packClick(b, () => { draw(); renderMe(); })) return;
      else if (b.dataset.buy) { const it = item(b.dataset.buy); if (SAVE.buy(it.id)) { toast(`买下「${it.name}」`); if (it.cat !== 'token') { SAVE.equip(it.cat, it.id); await applyEquip(); } draw(); renderMe(); } }
      else if (b.dataset.eq) { const it = item(b.dataset.eq); SAVE.equip(it.cat, it.id); if (it.cat === 'light') W.mood(it.mood); else if (it.cat !== 'token') await applyEquip(); draw(); }
    };
    $('#shx').onclick = () => { closeModal(); renderMe(); };
  };
  draw();
}
function roadSheet() {
  const p = SAVE.p, W0 = 150, H0 = 290, w = ROAD.length * W0 + 80;
  const y = (i) => 150 + Math.sin(i * 0.85) * 52;
  const pts = ROAD.map((r, i) => [60 + i * W0, y(i)]);
  const d = pts.map(([x, yy], i) => (i ? `S${x - W0 / 2},${yy} ${x},${yy}` : `M${x},${yy}`)).join(' ');
  const stops = ROAD.map((r, i) => {
    const [x, yy] = pts[i], reached = r.lv <= p.level, cur = r.lv === p.level, claimed = p.claimed.includes(r.lv), canClaim = reached && !claimed && r.reward;
    const rw = r.reward ? (r.reward.coins ? `+${r.reward.coins} 胶片` : r.reward.pack ? (r.reward.pack === 'premium' ? '典藏相册包' : '旅行明信片包') : item(r.reward.item)?.name + (r.reward.title ? ` ·「${r.reward.title}」` : '')) : '起点';
    return `<div style="position:absolute;left:${x - 62}px;top:${yy - (cur ? 96 : 26)}px;width:124px;text-align:center">
      ${cur ? `<img alt="" src="${W.preview('token', item(p.equip.token)?.art || 'camera')}" style="height:62px;filter:drop-shadow(1px 3px 2px rgba(58,30,10,.35));margin-bottom:4px">` : ''}
      <div style="width:52px;height:52px;margin:0 auto;border-radius:50%;display:grid;place-items:center;font:900 20px var(--f);font-style:italic;color:${reached ? '#f8f0df' : 'var(--ink)'};background:${reached ? (cur ? '#a8402f' : '#6f8c5c') : '#efe5cf'};box-shadow:inset 0 0 0 4px rgba(248,240,223,.4),0 3px 0 rgba(58,30,10,.3)">${r.lv}</div>
      <div style="font-weight:700;font-size:13px;margin-top:6px;line-height:1.25">${esc(r.place)}</div>
      <div class="note" style="margin:2px 0;font-size:12px">${esc(rw)}</div>
      ${canClaim ? `<button class="go" data-claim="${r.lv}" style="padding:6px 10px;min-height:34px;font-size:13px">领取</button>` : claimed && r.reward ? '<span class="note" style="font-size:12px">已领取</span>' : ''}</div>`;
  }).join('');
  modal(`<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><h2 style="font-size:28px;font-weight:900">成长之路</h2><span class="note" style="margin:0">Lv ${p.level} · 经验 ${p.xp} / ${xpNeed(p.level)}</span></div>
    <p class="note">每升一级往前走一站，每站都是相册里的一个地方。打完一局就拿经验，赢了拿得更多。</p>
    <div class="road" id="roadbox"><div style="position:relative;width:${w}px;height:${H0 + 40}px">
      <svg width="${w}" height="${H0}" style="position:absolute;left:0;top:0"><path d="${d}" fill="none" stroke="#cbb995" stroke-width="30" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#efe5cf" stroke-width="22" stroke-linecap="round"/><path d="${d}" fill="none" stroke="rgba(58,42,32,.4)" stroke-width="2" stroke-dasharray="10 9"/></svg>
      ${stops}</div></div><div class="mrow"><button id="rdx">合上</button></div>`, 'xwide');
  closable = () => renderMe();
  const box = $('#roadbox'); box.scrollLeft = Math.max(0, pts[p.level - 1][0] - box.clientWidth / 2);
  $('#mcard').onclick = (e) => { const b = e.target.closest('button[data-claim]'); if (!b) return; const r = SAVE.claim(+b.dataset.claim); if (r) toast(r.coins ? `领到 ${r.coins} 胶片` : r.pack ? '领到一个卡包，去「卡包与卡册」拆开' : `领到「${item(r.item)?.name}」`); roadSheet(); renderMe(); };
  $('#rdx').onclick = () => { closeModal(); renderMe(); };
}
// ---- a season match's rules, shown when it starts (the host waits for 开始; guests just read) and from the 玩法 button --------
function seasonRules(S, wait) {
  const SE = seasonById(S.mode), M = SE?.mode; if (!M || FAST) return Promise.resolve();
  return new Promise((res) => {
    modal(`<div class="srules" style="--d:${SE.colors.deep};--l:${SE.colors.lake}"><div class="srh"><small>SEASON ${SE.no} · 赛季对局</small><h2>${esc(M.name)}</h2><span>${esc(SE.name)} · ${esc(SE.en)}</span></div>
      <div class="srl">${M.rules.map(([k, v]) => `<div><b>${esc(k)}</b><p>${esc(v)}</p></div>`).join('')}</div>
      <div class="sdice"><span>湖光骰</span>${['whistle', 'whistle', 'drop', 'drop', 'sail', 'mist'].map((f) => `<i class="die lake" data-f="${f}"><b>${LAKE_ICON[f]}</b><small>${LAKE_FACE_NAME[f]}</small></i>`).join('')}</div>
      <div class="mrow"><button class="go" id="srgo">${wait ? '发车' : '知道了'}</button></div></div>`, 'wide');
    closable = () => res();
    $('#srgo').onclick = () => { closeModal(); res(); };
  });
}
$('#bRules')?.addEventListener('click', () => { if (R?.game?.S?.mode) seasonRules(R.game.S, false); });

// ---- the season page: theme, stamp road, season cards, season pack ------------------------------------------------------
function seasonSheet() {
  const S = currentSeason(), draw = () => {
    const p = SAVE.p, ss = SAVE.ss(S.id), live = isLive(S), cards = seasonCards(S.id), have = SAVE.seasonHave(S.id);
    const nextT = S.tiers.find((t) => ss.pts < t.at), lastAt = S.tiers[S.tiers.length - 1].at;
    const stamps = S.tiers.map((t, k) => {
      const got = ss.claimed.includes(k), can = ss.pts >= t.at && !got, r = t.reward;
      const pic = r.card ? `<img alt="" src="${thumb(r.card)}">` : r.pack ? `<span class="ic pk${r.pack === 'premium' ? ' pm' : r.pack === 'basic' ? ' bs' : ''}"></span>` : r.item ? `<img alt="" src="${W.preview('frame', r.item)}">` : `<span class="ic film"></span>`;
      return `<div class="stp ${got ? 'got' : can ? 'can' : ss.pts >= t.at ? '' : 'lock'} ${r.card || r.title ? 'big' : ''}"><div class="in"><small>第 ${k + 1} 档</small><div class="pic">${pic}</div><b>${esc(rewardText(r, item))}</b><span class="at">${t.at} 枚</span>
        ${can ? `<button class="go" data-tier="${k}">领取</button>` : got ? '<i class="pm">已领取</i>' : ''}</div></div>`;
    }).join('');
    modal(`<div class="sea" style="--d:${S.colors.deep};--l:${S.colors.lake};--pp:${S.colors.paper}">
      <div class="hero" style="background-image:linear-gradient(100deg,rgba(20,40,62,.92) 30%,rgba(20,40,62,.35)),url(photos/${S.cover}.jpg)">
        <div class="ht"><small>SEASON ${S.no} · ${esc(S.place)} · ${esc(S.roll)}</small><h2>${esc(S.name)}</h2><em>${esc(S.en)}</em>
          <p>${esc(S.blurb)}</p><span class="dates">${(() => { const w = seaWindow(S) || S; return `${w.rerun ? '返场 · ' : ''}${w.start.replace(/-/g, '.')} — ${w.end.replace(/-/g, '.')} · ${live ? `还剩 ${daysLeft(S)} 天` : '已结束'}`; })()}</span>
          ${S.mode && live ? `<div class="mrow" style="justify-content:flex-start;margin:12px 0 4px"><button class="go seago" data-seaplay="1">开一局赛季对局 · ${esc(S.mode.name)}</button><button data-searules="1">看玩法</button></div>` : ''}
          <small class="srule">每个赛季两周（${SEASON_DAYS} 天）。第 ${RERUN_AFTER} 个赛季开始后，往期赛季会轮流返场：返场期间赛季包重新上架，邮戳和赛季之路接着上次的进度。</small></div>
        <div class="hp">${packFace(S.pack, p.packs[S.pack] || 0)}<div class="mrow" style="justify-content:center"><button data-pbuy2="1" ${p.coins < 300 || !live ? 'disabled' : ''}><span class="film">300</span>&nbsp;买一包</button><button class="go" data-popen2="1" ${p.packs[S.pack] > 0 ? '' : 'disabled'}>拆开（${p.packs[S.pack] || 0}）</button></div>
          <small class="pity">再开 ${PITY - ss.pity} 包必出赛季传说</small></div></div>
      <div class="sbar"><div><b>${esc(S.stampName)} ${ss.pts} 枚</b><span class="note" style="margin:0"> · ${nextT ? `再 ${nextT.at - ss.pts} 枚到下一档` : '赛季之路已走完'}</span></div><div class="xp"><i style="width:${Math.min(100, Math.round(ss.pts / lastAt * 100))}%"></i></div>
        <p class="note" style="margin:2px 0 0;font-size:12px">每打完一局都能拿邮戳：参加 30 枚，名次越靠前越多，第一名再加 20 枚，打出的技能卡每张 2 枚。</p></div>
      <div class="track">${stamps}</div>
      <div style="margin-top:16px">${seasonAlbumHTML(S)}</div>
      <div class="mrow"><button id="seax">合上</button></div></div>`, 'xwide');
    closable = () => renderMe();
    $('#mcard').onclick = (e) => {
      const b = e.target.closest('button');
      if (b?.dataset.tier) { const r = SAVE.claimTier(S.id, +b.dataset.tier); if (r) { toast('领到 ' + rewardText(r, item)); if (r.item === S.frame) { SAVE.equip('frame', r.item); applyEquip(); } } draw(); renderMe(); return; }
      if (b?.dataset.seaplay) { closeModal(); quickStart(S.id); return; }
      if (b?.dataset.searules) { seasonRules({ mode: S.id }, false).then(() => seasonSheet()); return; }
      if (b?.dataset.pbuy2) { if (SAVE.buyPack(S.pack)) toast('买了一包' + S.name + '赛季包'); draw(); renderMe(); return; }
      if (b?.dataset.popen2) { openPack(S.pack, () => { seasonSheet(); renderMe(); }); return; }
      if (b?.dataset.sset) { const r = SAVE.claimSet(S.id); if (r) toast(`集齐了！领到 ${r.coins} 胶片和称号「${r.title}」`); draw(); renderMe(); return; }
      if (b?.id === 'seax') { closeModal(); renderMe(); return; }
      if (e.target.closest('.hp .pack') && p.packs[S.pack] > 0) openPack(S.pack, () => { seasonSheet(); renderMe(); });
    };
  };
  draw();
}
function recordsSheet() {
  const p = SAVE.p, h = p.history;
  const d = (t) => { const x = new Date(t); return `${x.getMonth() + 1}月${x.getDate()}日 ${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; };
  modal(`<h2 style="font-size:28px;font-weight:900">战绩</h2>
    <table class="rents"><tr><td>对局 / 第一名 / 联机</td><td>${p.stats.games} / ${p.stats.wins} / ${p.stats.online}</td></tr><tr><td>一共赚到</td><td>${p.stats.coinsEarned} 胶片</td></tr><tr><td>最高身家</td><td>¥${p.stats.bestWorth}</td></tr></table>
    <h3 style="margin-top:14px">最近的对局</h3>
    <table class="rents">${h.map((x) => `<tr><td>${d(x.at)} · 第 ${x.rank}/${x.n} 名${x.online ? ' · 联机' : ''}${x.tally ? ' · 提前结算' : ''}<div class="note" style="margin:0;font-size:12px">${esc((x.names || []).join('、'))}</div></td><td><span class="film">+${x.coins}</span></td></tr>`).join('') || '<tr><td>还没有对局。</td><td></td></tr>'}</table>
    <div class="mrow"><button id="rcx">合上</button></div>`, 'wide');
  closable = () => {}; $('#rcx').onclick = closeModal;
}

window.__deed = (i) => showDeed(i); window.__hl = () => handLive; window.__ROOM = () => ROOM; window.__S = () => R?.game?.S; window.__W = () => W; window.__SAVE = () => SAVE; window.__R = () => R;
