// 旅拍大富翁 · 纸雕版 — the player's save: film rolls, level, owned items, what is equipped, match history,
// and an unfinished local match. Kept in the page's private db document (data/users/<id>/...) when the platform
// offers it, with a copy in this browser as a fallback.
import { STARTER, item, xpNeed, MAX_LV, ROAD } from './data.js';
import { CARD, RARITY, PACKS, STARTER_CARDS, DECK_SIZE, rollPack, autoDeck, stars } from './cards.js';
import { seasonById, seasonCards, PITY } from './seasons.js';

const LKEY = 'paper-monopoly-profile-v2', MKEY = 'paper-monopoly-match-v2';
const fresh = (name = '旅人') => ({
  v: 2, name, coins: 200, xp: 0, level: 1, owned: [...STARTER], claimed: [1], title: '',
  equip: { token: 't.camera', frame: 'f.cream', board: 'b.oat', weather: 'w.petals', light: 'm.day', landmarks: [] },
  stats: { games: 0, wins: 0, online: 0, coinsEarned: 0, bestWorth: 0, packs: 0 }, history: [], created: Date.now(),
  cards: Object.fromEntries(STARTER_CARDS.map((id) => [id, 1])), deck: [], packs: { basic: 1, premium: 0 }, daily: '', seen: [],
});
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const MAXC = 4;   // copies that still count: 1 · 2 · 4 → ★1 · ★2 · ★3; past that a copy turns into film
const lget = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const lset = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const timeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);

export async function openSave() {
  let db = null, user = null, uid = null, dbOK = false, name = '旅人';
  try { db = await timeout(window.claude?.use?.('db') ?? Promise.resolve(null), 12000); } catch {}
  try { user = await timeout(window.claude?.use?.('user') ?? Promise.resolve(null), 8000); } catch {}
  try { uid = user ? await timeout(user.id(), 6000) : null; } catch {}
  try { const me = user ? await timeout(user.me(), 6000) : null; if (me?.name) name = me.name.split(/\s+/)[0]; } catch {}
  const pdoc = db && uid ? db.doc(`data/users/${uid}/profile`) : null, mdoc = db && uid ? db.doc(`data/users/${uid}/match`) : null;
  let p = null, match = null;
  if (pdoc) {
    try {
      const snap = await timeout(pdoc.get(), 10000);
      dbOK = true;   // a real answer: from here on it is safe to write
      if (snap.exists) p = structuredClone(snap.data());
      const ms = await timeout(mdoc.get(), 8000); if (ms.exists) match = structuredClone(ms.data());
    } catch { dbOK = false; }
  }
  if (!p) p = lget(LKEY);
  if (!match) match = lget(MKEY);
  if (!p) p = fresh(name);
  p = { ...fresh(name), ...p, equip: { ...fresh().equip, ...(p.equip || {}) }, stats: { ...fresh().stats, ...(p.stats || {}) } };
  for (const s of STARTER) if (!p.owned.includes(s)) p.owned.push(s);
  p.cards = { ...(p.cards || {}) }; for (const id of STARTER_CARDS) if (!p.cards[id]) p.cards[id] = 1;
  p.packs = { basic: 0, premium: 0, s1: 0, ...(p.packs || {}) };
  p.season = { ...(p.season || {}) };
  p.deck = (p.deck || []).filter((id) => p.cards[id]).slice(0, DECK_SIZE); if (p.deck.length < DECK_SIZE) p.deck = autoDeck(p.cards);

  let busy = false, again = false;
  async function save() {
    lset(LKEY, p);
    if (!pdoc || !dbOK) return;
    if (busy) { again = true; return; }
    busy = true;
    try { await pdoc.set(JSON.parse(JSON.stringify(p))); } catch (e) { console.warn('save failed', e); }
    busy = false; if (again) { again = false; save(); }
  }
  let mBusy = false, mNext;
  async function saveMatch(m) {   // null deletes
    match = m; lset(MKEY, m);
    if (!mdoc || !dbOK) return;
    mNext = m; if (mBusy) return; mBusy = true;
    while (mNext !== undefined) { const v = mNext; mNext = undefined; try { if (v == null) await mdoc.delete(); else await mdoc.set(JSON.parse(JSON.stringify(v))); } catch (e) { console.warn('match save failed', e); } }
    mBusy = false;
  }
  if (!lget(LKEY)) lset(LKEY, p);

  const api = {
    get p() { return p; }, get match() { return match; }, cloud: !!(pdoc && dbOK), uid, save, saveMatch,
    owns: (id) => p.owned.includes(id),
    canBuy(id) { const it = item(id); return it && !p.owned.includes(id) && p.coins >= it.price && p.level >= (it.lvl || 1); },
    buy(id) { if (!api.canBuy(id)) return false; p.coins -= item(id).price; p.owned.push(id); save(); return true; },
    equip(cat, id) {
      if (!p.owned.includes(id)) return;
      if (cat === 'landmark') { const L = p.equip.landmarks; const k = L.indexOf(id); if (k >= 0) L.splice(k, 1); else L.push(id); }
      else p.equip[cat] = id;
      save();
    },
    // experience: levels up as far as it goes; returns the levels gained
    addXP(x) { const from = p.level; p.xp += x; while (p.level < MAX_LV && p.xp >= xpNeed(p.level)) { p.xp -= xpNeed(p.level); p.level++; } if (p.level >= MAX_LV) p.xp = Math.min(p.xp, xpNeed(MAX_LV)); return p.level - from; },
    claimable: () => ROAD.filter((r) => r.lv <= p.level && !p.claimed.includes(r.lv) && r.reward),
    claim(lv) {
      const r = ROAD.find((x) => x.lv === lv); if (!r || lv > p.level || p.claimed.includes(lv)) return null;
      p.claimed.push(lv);
      if (r.reward.coins) p.coins += r.reward.coins;
      if (r.reward.item && !p.owned.includes(r.reward.item)) p.owned.push(r.reward.item);
      else if (r.reward.item) p.coins += Math.round((item(r.reward.item)?.price || 100) * 0.6);   // already bought: refund in film
      if (r.reward.title) p.title = r.reward.title;
      if (r.reward.pack) p.packs[r.reward.pack] = (p.packs[r.reward.pack] || 0) + 1;
      save(); return r.reward;
    },
    // ---- cards ----
    stars: (id) => stars(p.cards[id] || 0),
    addCards(ids) {   // -> what each pull became
      return ids.map((id) => {
        const had = p.cards[id] || 0, c = CARD[id];
        if (had >= MAXC) { const film = RARITY[c.r].dup; p.coins += film; return { id, film }; }
        p.cards[id] = had + 1; const up = stars(had + 1) > stars(had);
        return { id, isNew: !had, star: had && up ? stars(had + 1) : 0, count: had + 1 };
      });
    },
    canBuyPack: (k) => p.coins >= PACKS[k].price,
    buyPack(k) { if (!api.canBuyPack(k)) return false; p.coins -= PACKS[k].price; p.packs[k] = (p.packs[k] || 0) + 1; save(); return true; },
    dailyReady: () => p.daily !== today(),
    claimDaily() { if (!api.dailyReady()) return false; p.daily = today(); p.packs.basic = (p.packs.basic || 0) + 1; save(); return true; },
    openPack(k) {   // -> { ids, res, pity } or null
      if (!(p.packs[k] > 0)) return null;
      const P = PACKS[k], ss = P.season ? api.ss(P.season) : null;
      const pity = !!ss && ss.pity >= PITY - 1;
      p.packs[k]--; const ids = rollPack(k, Math.random, pity), res = api.addCards(ids); p.stats.packs = (p.stats.packs || 0) + 1;
      if (ss) { ss.opened++; ss.pity = ids.some((id) => CARD[id].season === P.season && CARD[id].r === 3) ? 0 : ss.pity + 1; }
      save();
      return { ids, res, pity };
    },
    // ---- seasons ----
    ss(id) { return (p.season[id] ||= { pts: 0, claimed: [], pity: 0, opened: 0, set: false }); },
    addStamps(id, n) { const ss = api.ss(id); ss.pts += n; return ss.pts; },
    seasonClaimable(id) { const S = seasonById(id), ss = api.ss(id); return S.tiers.map((t, k) => k).filter((k) => ss.pts >= S.tiers[k].at && !ss.claimed.includes(k)); },
    seasonHave(id) { return seasonCards(id).filter((c) => p.cards[c.id]).length; },
    claimTier(id, k) {   // -> reward or null
      const S = seasonById(id), ss = api.ss(id), t = S.tiers[k];
      if (!t || ss.pts < t.at || ss.claimed.includes(k)) return null;
      ss.claimed.push(k); const r = t.reward;
      if (r.pack) p.packs[r.pack] = (p.packs[r.pack] || 0) + (r.n || 1);
      if (r.coins) p.coins += r.coins;
      if (r.item && !p.owned.includes(r.item)) p.owned.push(r.item);
      if (r.card) api.addCards([r.card]);
      if (r.title) p.title = r.title;
      save(); return r;
    },
    claimSet(id) {
      const S = seasonById(id), ss = api.ss(id);
      if (ss.set || api.seasonHave(id) < seasonCards(id).length) return null;
      ss.set = true; p.coins += S.setReward.coins || 0; if (S.setReward.title) p.title = S.setReward.title; save(); return S.setReward;
    },
    setDeck(d) { p.deck = d.filter((id) => p.cards[id]).slice(0, DECK_SIZE); save(); },
    record(entry) { p.history.unshift(entry); p.history.length = Math.min(p.history.length, 20); },
  };
  return api;
}
