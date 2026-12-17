// 旅拍大富翁 · 纸雕版 — online rooms over the platform's `room` capability.
// The lobby (everyone with the page open) lists open rooms from presence. A match lives in a named room: the host
// runs the engine and publishes the whole state in its presence (absolute state: late joiners and dropped messages
// heal by themselves); guests answer questions and send actions through their own presence. No event topics are
// used, so anyone who can open the page can play.
const T = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);
export async function openRoom() { try { return await T(window.claude?.use?.('room') ?? Promise.resolve(null), 10000); } catch { return null; } }
export const myPeer = (room) => room?.peers().find((p) => p.isMe && p.sameTab)?.peer || null;
export const newCode = () => 'pm-' + Math.random().toString(36).slice(2, 6);

import { CARD, PROP_SLOTS } from './cards.js';
const cnum = (id) => String(parseInt(String(id).slice(1), 10) || 0).padStart(3, '0');
const cid = (s) => { const n = parseInt(s, 10); const id = 'c' + String(n).padStart(n < 100 ? 2 : 3, '0'); return n > 0 && CARD[id] ? id : null; };
// state <-> a compact object that fits in presence (4 KiB with everything else)
export function packState(S) {
  return {
    t: S.turn, c: S.cur, o: S.over ? 1 : 0, r: S.ranks, d: S.dice, b: [S.bankHouses, S.bankHotels], x: S.byTally ? 1 : 0,
    p: S.players.map((p) => [p.cash, p.pos, p.jail, p.out ? 1 : 0, p.free.length, p.stats.rentGot, p.stats.sets, p.stats.built, p.stats.bought]),
    w: S.own.map((o) => (o.o + 1).toString(36) + o.h + (o.m ? 1 : 0)).join(''),
    m: S.msg || [], l: (S.log || []).slice(0, 5), k: S.card || null,
    // the cards on the map (slot order: card number + who placed it + 1), each hand (number, stars, used), buffs
    cd: S.cards ? PROP_SLOTS.map((i) => (S.cards[i] ? cnum(S.cards[i].c) + (S.cards[i].by + 1) : '0000')).join('') : '',
    h: S.players.map((p) => (p.hand || []).map((h) => cnum(h.c) + h.st + (h.u ? 1 : 0)).join('')),
    bf: S.players.map((p) => [p.buff?.move || 0, p.buff?.rin || 1, p.buff?.rout || 1, p.buff?.again || 0, p.skillTurn ?? -1]),
    sk: S.skill || null,
    md: S.mode || null, tr: S.train ? [S.train.pos, S.train.runs] : null, lk: S.lake || null,
  };
}
export function unpackState(pk, seats) {
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const own = []; const w = String(pk.w || '');
  for (let i = 0; i < 40; i++) { const s = w.slice(i * 3, i * 3 + 3); own.push({ o: (parseInt(s[0], 36) || 0) - 1, h: Math.max(0, Math.min(5, num(s[1]))), m: s[2] === '1' }); }
  const players = seats.map((st, i) => {
    const a = (pk.p || [])[i] || [];
    const hs = String((pk.h || [])[i] || ''), hand = [];
    for (let k = 0; k + 5 <= hs.length && hand.length < 8; k += 5) { const c = cid(hs.slice(k, k + 3)); if (c) hand.push({ c, st: Math.max(1, Math.min(3, num(hs[k + 3], 1))), u: hs[k + 4] === '1' ? 1 : 0 }); }
    const b = (pk.bf || [])[i] || [];
    return { name: st.nm, art: st.art, color: st.color, kind: st.k, peer: st.peer, cash: num(a[0], 1500), pos: num(a[1]) % 40, jail: num(a[2]), out: !!a[3], free: Array.from({ length: num(a[4]) }, () => ({})), stats: { rentGot: num(a[5]), sets: num(a[6]), built: num(a[7]), bought: num(a[8]) },
      hand, buff: { move: num(b[0]), rin: num(b[1], 1), rout: num(b[2], 1), again: num(b[3]) }, skillTurn: num(b[4], -1) };
  });
  const cards = Array(40).fill(null), cd = String(pk.cd || '');
  PROP_SLOTS.forEach((i, j) => { const c = cid(cd.slice(j * 4, j * 4 + 3)); if (c) cards[i] = { c, by: Math.max(-1, Math.min(3, num(cd[j * 4 + 3]) - 1)) }; });
  const sk = pk.sk && typeof pk.sk === 'object' && cid(String(pk.sk.c).slice(1)) ? { n: num(pk.sk.n), pi: num(pk.sk.pi), c: String(pk.sk.c), st: num(pk.sk.st, 1) } : null;
  return { turn: num(pk.t), cur: num(pk.c), over: !!pk.o, byTally: !!pk.x, ranks: Array.isArray(pk.r) ? pk.r.map((x) => num(x)) : [], dice: Array.isArray(pk.d) ? pk.d.map((x) => num(x)) : [3, 4, 0],
    bankHouses: num(pk.b?.[0], 32), bankHotels: num(pk.b?.[1], 12), players, own, cards, skill: sk,
    mode: pk.md === 's1' ? 's1' : null, train: Array.isArray(pk.tr) ? { pos: num(pk.tr[0], 5) % 40, runs: num(pk.tr[1]) } : null,
    lake: ['whistle', 'drop', 'sail', 'mist'].includes(pk.lk) ? pk.lk : null, msg: Array.isArray(pk.m) ? pk.m : [], log: Array.isArray(pk.l) ? pk.l : [], card: pk.k && typeof pk.k === 'object' ? pk.k : null };
}
