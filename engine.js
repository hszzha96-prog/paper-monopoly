// 旅拍大富翁 · 纸雕版 — the rules engine. No DOM: everything it needs from outside goes through `io`.
// The state S is plain JSON, so it can be saved, restored and sent to other players.
//   io.ask(pi, req) -> Promise<answer>   a decision from a human seat (local or online)
//   io.fx(kind, ...args)                   world visuals: move, jump, owner, houses, mort, follow, dice, out
//   io.say(parts) / io.note(parts)         the dock line / a log line; parts: strings, { p }, { t }, { em }
//   io.changed()                           state changed (ledger, network, autosave)
//   io.wait(ms)
import { TILES, GROUPS, CHANCE, CHEST } from './data.js';
import { CARD, RARITY, REGIONS, DEFAULT_ON, PROP_SLOTS, skillValue } from './cards.js';

export const PROPS = TILES.map((t, i) => i).filter((i) => ['prop', 'rail', 'util'].includes(TILES[i].type));
export const groupTiles = (g) => TILES.map((t, i) => i).filter((i) => TILES[i].g === g);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const P = (p) => ({ p }), T = (t) => ({ t }), E = (em) => ({ em: String(em) });
// ---- season modes. 's1' 环湖小火车: a third die (湖光骰), a neutral steam train that runs station to station round the
// lake carrying everyone it passes, tickets for the station owners, and money counted as 湖光值 (shown as 💧)
export const LAKE_FACES = ['whistle', 'whistle', 'drop', 'drop', 'sail', 'mist'];
export const LAKE_FACE_NAME = { whistle: '汽笛', drop: '水滴', sail: '顺风', mist: '薄雾' };
export const STATIONS = [5, 15, 25, 35];
export const TRAIN = { fare: 50, ride: 20, sail: 2, drop: 20, dropPerStation: 10 };
const nextStation = (from) => STATIONS.find((s) => s > from) ?? STATIONS[0];

// seats: [{ name, art, color, kind: 'ai'|'local'|'remote', peer?, deck: [cardIds], stars: { id: n }, place: { slot: cardId } }]
export function newState(seats, opts = {}) {
  const cards = TILES.map(() => null);
  for (const s of PROP_SLOTS) cards[s] = { c: DEFAULT_ON[s], by: -1 };
  seats.forEach((st, pi) => { for (const [slot, id] of Object.entries(st.place || {})) if (PROP_SLOTS.includes(+slot) && CARD[id]) cards[+slot] = { c: id, by: pi }; });
  return {
    cards,
    v: 2, turn: 0, cur: 0, doubles: 0, bankHouses: 32, bankHotels: 12, over: false, ranks: [], dice: [3, 4, 0],
    mode: opts.mode || null, ...(opts.mode === 's1' ? { train: { pos: STATIONS[0], runs: 0 }, lake: 'mist' } : {}),
    players: seats.map((s) => ({ name: s.name, art: s.art, color: s.color, kind: s.kind, peer: s.peer || null, me: !!s.me, cash: 1500, pos: 0, jail: 0, free: [], out: false,
      hand: s.noSkill ? [] : (s.deck || []).filter((id) => CARD[id]).slice(0, 8).map((c) => ({ c, st: Math.max(1, Math.min(3, +(s.stars || {})[c] || 1)), u: 0 })), buff: { move: 0, rin: 1, rout: 1, again: 0 }, skillTurn: -1,
      stats: { rentGot: 0, rentPaid: 0, bought: 0, built: 0, sets: 0, skills: 0, rides: 0 } })),
    own: TILES.map(() => ({ o: -1, h: 0, m: false })),
    chance: shuffle(CHANCE.map((c, i) => i)), chest: shuffle(CHEST.map((c, i) => i)), log: [], msg: [], card: null,
  };
}

export class Game {
  constructor(S, io) { this.S = S; this.io = io; this.declined = new Set(); }
  // ---- read helpers (also used by the UI on any copy of the state) -----------------------------------------------
  owner(i) { return this.S.own[i].o; }
  hasSet(pi, g) { return groupTiles(g).every((t) => this.owner(t) === pi); }
  countType(pi, type) { return PROPS.filter((t) => TILES[t].type === type && this.owner(t) === pi).length; }
  rentFor(i, dice, mult = 1) {
    const t = TILES[i], o = this.S.own[i];
    if (o.m || o.o < 0) return 0;
    if (t.type === 'prop') { const base = (o.h ? t.rent[o.h] : t.rent[0] * (this.hasSet(o.o, t.g) ? 2 : 1)) * mult; return Math.round(base * this.cardBonus(i, o.o)); }
    if (t.type === 'rail') return 25 * 2 ** (this.countType(o.o, 'rail') - 1) * mult;
    if (t.type === 'util') return dice * (this.countType(o.o, 'util') === 2 ? 10 : 4);
    return 0;
  }
  cardOn(i) { return this.S.cards?.[i] || null; }
  nameOf(i) { const c = this.cardOn(i); return c && CARD[c.c] ? CARD[c.c].name : TILES[i].name; }
  cardBonus(i, owner) {   // a player's card: its rarity raises the rent, and its own player owning it adds 20 %
    const c = this.cardOn(i); if (!c || c.by < 0 || !CARD[c.c]) return 1;
    return RARITY[CARD[c.c].r].rent * (owner === c.by ? 1.2 : 1);
  }
  mortVal(i) { return TILES[i].price / 2; }
  unmortCost(i) { return Math.ceil(TILES[i].price / 2 * 1.1); }
  houseCost(i) { return GROUPS[TILES[i].g].house; }
  canBuild(pi, i) {
    const S = this.S, t = TILES[i], o = S.own[i]; if (t.type !== 'prop' || o.o !== pi || o.h >= 5) return false;
    const gt = groupTiles(t.g); if (!this.hasSet(pi, t.g) || gt.some((k) => S.own[k].m)) return false;
    if (o.h > Math.min(...gt.map((k) => S.own[k].h))) return false;
    if (o.h === 4 ? S.bankHotels < 1 : S.bankHouses < 1) return false;
    return S.players[pi].cash >= this.houseCost(i);
  }
  canSell(pi, i) {
    const S = this.S, t = TILES[i], o = S.own[i]; if (t.type !== 'prop' || o.o !== pi || !o.h) return false;
    if (o.h < Math.max(...groupTiles(t.g).map((k) => S.own[k].h))) return false;
    return !(o.h === 5 && S.bankHouses < 4);
  }
  canMortgage(pi, i) { const t = TILES[i], o = this.S.own[i]; if (o.o !== pi || o.m) return false; return !(t.g && groupTiles(t.g).some((k) => this.S.own[k].h)); }
  canUnmortgage(pi, i) { const o = this.S.own[i]; return o.o === pi && o.m && this.S.players[pi].cash >= this.unmortCost(i); }
  netWorth(pi) { const p = this.S.players[pi]; let v = p.cash; for (const t of PROPS) if (this.owner(t) === pi) { const o = this.S.own[t]; v += o.m ? 0 : this.mortVal(t); if (o.h) v += o.h * this.houseCost(t) / 2; } return v; }
  liquid(pi) { let v = this.S.players[pi].cash; for (const t of PROPS) if (this.owner(t) === pi) { const o = this.S.own[t]; if (o.h) v += o.h * this.houseCost(t) / 2; if (!o.m) v += this.mortVal(t); } return v; }
  tradable(pi) { return PROPS.filter((t) => this.owner(t) === pi && !(TILES[t].g && groupTiles(TILES[t].g).some((k) => this.S.own[k].h))); }
  alive() { return this.S.players.map((p, i) => i).filter((i) => !this.S.players[i].out); }

  // ---- output helpers ---------------------------------------------------------------------------------------------
  say(...parts) { this.S.msg = parts; this.io.say(parts); this.io.changed(); }
  note(...parts) { this.S.log.unshift(parts); this.S.log.length = Math.min(this.S.log.length, 60); this.io.note(parts); }
  async ask(pi, req) {
    const p = this.S.players[pi];
    if (p.kind === 'ai') return this.aiDecide(pi, req);
    return this.io.ask(pi, req);
  }

  // ---- changes (manage actions may come from any seat at any time; all validated here) -----------------------------
  build(i) { const S = this.S, o = S.own[i], p = S.players[o.o]; p.cash -= this.houseCost(i); if (o.h === 4) { S.bankHotels--; S.bankHouses += 4; } else S.bankHouses--; o.h++; p.stats.built++; this.io.fx('houses', i, o.h); this.note(P(o.o), ' 在', T(i), o.h === 5 ? '盖了酒店。' : `盖了第 ${o.h} 栋房子。`); this.io.changed(); }
  sell(i) { const S = this.S, o = S.own[i], p = S.players[o.o]; p.cash += this.houseCost(i) / 2; if (o.h === 5) { S.bankHotels++; S.bankHouses -= 4; } else S.bankHouses++; o.h--; this.io.fx('houses', i, o.h); this.note(P(o.o), ' 卖掉', T(i), `的一栋房子，收 ${this.houseCost(i) / 2}。`); this.io.changed(); }
  mortgage(i) { const o = this.S.own[i], p = this.S.players[o.o]; o.m = true; p.cash += this.mortVal(i); this.io.fx('mort', i, true); this.note(P(o.o), ' 抵押', T(i), `，收 ${this.mortVal(i)}。`); this.io.changed(); }
  unmortgage(i) { const o = this.S.own[i], p = this.S.players[o.o]; o.m = false; p.cash -= this.unmortCost(i); this.io.fx('mort', i, false); this.note(P(o.o), ' 赎回', T(i), `，付 ${this.unmortCost(i)}。`); this.io.changed(); }
  manage(pi, op, t) {   // -> true if done
    if (this.S.over || this.S.players[pi]?.out || !TILES[t]) return false;
    if (op === 'build' && this.canBuild(pi, t)) { this.build(t); return true; }
    if (op === 'sell' && this.canSell(pi, t)) { this.sell(t); return true; }
    if (op === 'mort' && this.canMortgage(pi, t)) { this.mortgage(t); return true; }
    if (op === 'unm' && this.canUnmortgage(pi, t)) { this.unmortgage(t); return true; }
    return false;
  }
  giveProp(i, to, animate = true) {
    const o = this.S.own[i], before = o.o; o.o = to;
    this.io.fx('owner', i, to, animate);
    if (to < 0) { o.m = false; o.h = 0; this.io.fx('houses', i, 0); this.io.fx('mort', i, false); }
    else if (o.m) this.io.fx('mort', i, true);
    if (to >= 0 && TILES[i].g && this.hasSet(to, TILES[i].g) && before !== to) this.S.players[to].stats.sets++;
  }

  // ---- computer players ---------------------------------------------------------------------------------------------
  aiValue(pi, i) {
    const t = TILES[i]; let v = t.price;
    const mates = t.g ? groupTiles(t.g) : PROPS.filter((k) => TILES[k].type === t.type);
    const mine = mates.filter((k) => k !== i && this.owner(k) === pi).length, theirs = mates.filter((k) => k !== i && this.owner(k) >= 0 && this.owner(k) !== pi).length;
    if (t.g && mine === mates.length - 1) v *= 1.9; else v *= 1 + 0.35 * mine;
    if (t.g && theirs === mates.length - 1 && new Set(mates.filter((k) => k !== i).map((k) => this.owner(k))).size === 1) v *= 1.4;
    return v;
  }
  aiReserve() { return PROPS.some((t) => this.S.own[t].h >= 3) ? 260 : 140; }
  aiDecide(pi, req) {   // also the fallback for an online seat that stops answering
    const S = this.S, p = S.players[pi];
    switch (req.kind) {
      case 'turn': return req.canRoll ? 'roll' : 'end';
      case 'buy': { const t = TILES[req.tile], afford = p.cash - t.price; return afford >= this.aiReserve() || (afford >= 0 && this.aiValue(pi, req.tile) > t.price * 1.5) ? 'buy' : 'auction'; }
      case 'bid': { const m = Math.min(Math.round(this.aiValue(pi, req.tile) * (0.75 + Math.random() * 0.3)), p.cash - 60); return req.price + 10 <= m ? req.price + (m - req.price > 120 ? 50 : 10) : null; }
      case 'jail': return p.free.length ? 'card' : PROPS.filter((t) => this.owner(t) < 0).length > 8 && p.cash > 300 ? 'pay' : 'roll';
      case 'card': return 'ok';
      case 'offer': return false;
      case 'trade': return this.aiTradeReply(pi, req);
      case 'raise': return 'auto';
      case 'broke': return 'ok';
    }
    return null;
  }
  aiTradeReply(pi, { from, give, get, gc, tc }) {   // pi receives `give` + gc, hands over `get` + tc
    const val = (t) => this.aiValue(pi, t) * (this.S.own[t].m ? 0.55 : 1);
    let gain = give.reduce((s, t) => s + val(t), 0) + gc - get.reduce((s, t) => s + val(t) * 1.15, 0) - tc;
    for (const t of get) if (TILES[t].g && groupTiles(TILES[t].g).every((k) => k === t || this.owner(k) === from || give.includes(k))) gain -= TILES[t].price * 1.6;
    return gain > 20;
  }
  async aiManage(pi) {
    const p = this.S.players[pi];
    for (const t of PROPS.filter((k) => this.S.own[k].o === pi && this.S.own[k].m).sort((a, b) => this.aiValue(pi, b) - this.aiValue(pi, a))) if (p.cash - this.unmortCost(t) > this.aiReserve() + 200) { this.unmortgage(t); await this.io.wait(250); }
    for (let guard = 0; guard < 40; guard++) {
      const opts = PROPS.filter((t) => this.canBuild(pi, t) && p.cash - this.houseCost(t) >= this.aiReserve()).sort((a, b) => this.S.own[a].h - this.S.own[b].h || TILES[b].price - TILES[a].price);
      if (!opts.length) break; this.build(opts[0]); await this.io.wait(350);
    }
  }
  async aiRaise(pi, need) {
    const p = this.S.players[pi];
    while (p.cash < need) {
      const sellable = PROPS.filter((t) => this.canSell(pi, t)).sort((a, b) => this.houseCost(a) - this.houseCost(b));
      if (sellable.length) { this.sell(sellable[0]); await this.io.wait(120); continue; }
      const m = PROPS.filter((t) => this.canMortgage(pi, t)).sort((a, b) => this.aiValue(pi, a) - this.aiValue(pi, b));
      if (m.length) { this.mortgage(m[0]); await this.io.wait(120); continue; }
      return false;
    }
    return true;
  }
  async aiTrade(pi) {   // a set-for-set swap, or cash (twice the price) for the one square that completes a set
    const S = this.S, me = S.players[pi];
    for (const g of Object.keys(GROUPS)) {
      const gt = groupTiles(g), missing = gt.filter((t) => this.owner(t) !== pi);
      if (missing.length !== 1 || gt.some((k) => S.own[k].h)) continue;
      const t = missing[0], other = this.owner(t);
      if (other < 0 || S.players[other].out || this.declined.has(pi + ':' + t)) continue;
      let swap = null;
      for (const g2 of Object.keys(GROUPS)) {
        if (g2 === g) continue; const gt2 = groupTiles(g2), miss2 = gt2.filter((k) => this.owner(k) !== other);
        if (miss2.length === 1 && this.owner(miss2[0]) === pi && !gt2.some((k) => S.own[k].h)) { swap = miss2[0]; break; }
      }
      const cash = swap != null ? Math.max(0, Math.round((TILES[t].price - TILES[swap].price) / 10) * 10) : Math.round(TILES[t].price * 2 / 10) * 10;
      if (me.cash - cash < this.aiReserve()) continue;
      const q = S.players[other];
      const ok = q.kind === 'ai' ? swap != null || q.cash < 300 : await this.io.ask(other, { kind: 'offer', from: pi, tile: t, swap, cash });
      if (!ok) { this.declined.add(pi + ':' + t); continue; }
      this.giveProp(t, pi); if (swap != null) this.giveProp(swap, other);
      me.cash -= cash; q.cash += cash;
      this.note(P(pi), ' 和 ', P(other), ' 交易：拿到', T(t), swap != null ? '，换出' : '', ...(swap != null ? [T(swap)] : []), cash ? `，付 ¥${cash}。` : '。');
      this.io.changed(); await this.io.wait(600); return;
    }
  }
  // a human's trade proposal: offer { to, give: [tiles], get: [tiles], gc, tc }
  async proposeTrade(pi, offer) {
    const S = this.S, { to } = offer, me = S.players[pi], q = S.players[to];
    if (!q || q.out || to === pi || me.out) return 'bad';
    const give = (offer.give || []).filter((t) => this.tradable(pi).includes(t)), get = (offer.get || []).filter((t) => this.tradable(to).includes(t));
    const gc = Math.max(0, Math.min(me.cash, Math.round(+offer.gc || 0))), tc = Math.max(0, Math.min(q.cash, Math.round(+offer.tc || 0)));
    if (!give.length && !get.length && !gc && !tc) return 'bad';
    const req = { kind: 'trade', from: pi, give, get, gc, tc };
    const ok = q.kind === 'ai' ? this.aiTradeReply(to, req) : await this.io.ask(to, req);
    if (!ok) return 'no';
    for (const t of give) this.giveProp(t, to); for (const t of get) this.giveProp(t, pi);
    me.cash += tc - gc; q.cash += gc - tc;
    this.note(P(pi), ' 和 ', P(to), ' 完成交易。'); this.io.changed();
    return 'yes';
  }

  // ---- paying, bankruptcy ---------------------------------------------------------------------------------------
  async pay(pi, amount, to = -1, why = '') {
    const p = this.S.players[pi];
    if (amount <= 0 || p.out) return true;
    if (p.cash < amount) {
      let ok;
      if (p.kind === 'ai') ok = await this.aiRaise(pi, amount);
      else {
        ok = true;
        while (p.cash < amount) {
          if (this.liquid(pi) < amount) { await this.io.ask(pi, { kind: 'broke', need: amount, why }); ok = false; break; }
          const r = await this.io.ask(pi, { kind: 'raise', need: amount, why });
          if (r === 'auto') { ok = await this.aiRaise(pi, amount); break; }
        }
      }
      if (!ok) { await this.bankrupt(pi, to); return false; }
    }
    p.cash -= amount; if (to >= 0) { this.S.players[to].cash += amount; }
    this.io.changed(); return true;
  }
  async bankrupt(pi, to) {
    const S = this.S, p = S.players[pi]; p.out = true; S.ranks.unshift(pi);
    this.note(P(pi), ' 破产了', ...(to >= 0 ? ['，全部家当归 ', P(to)] : []), '。');
    for (const t of PROPS) if (this.owner(t) === pi) {
      const o = S.own[t];
      if (o.h) { if (o.h === 5) S.bankHotels++; else S.bankHouses += o.h; if (to >= 0) S.players[to].cash += o.h * this.houseCost(t) / 2; o.h = 0; this.io.fx('houses', t, 0); }
      this.giveProp(t, to, false);
    }
    if (to >= 0) { S.players[to].cash += Math.max(0, p.cash); S.players[to].free.push(...p.free); }
    else for (const f of p.free) if (f.deck) S[f.deck].push(f.id);
    p.cash = 0; p.free = [];
    this.io.fx('out', pi); this.io.changed();
  }

  // ---- auction ----------------------------------------------------------------------------------------------------
  async auction(i) {
    const S = this.S, n = S.players.length;
    let price = 0, lead = -1, active = this.alive(), turn = (S.cur + 1) % n;
    this.note(T(i), ' 开始拍卖。');
    for (let guard = 0; guard < 300; guard++) {
      if (!active.length || (active.length === 1 && lead === active[0])) break;
      const k = turn; turn = (turn + 1) % n;
      if (!active.includes(k) || k === lead) continue;
      const p = S.players[k];
      let bid = await this.ask(k, { kind: 'bid', tile: i, price, lead });
      if (bid != null) bid = Math.round(+bid);
      if (bid == null || !(bid > price) || bid > p.cash) { active = active.filter((x) => x !== k); continue; }
      price = bid; lead = k; this.say('拍卖', T(i), '：', P(k), ' 出价 ', E('¥' + price));
      await this.io.wait(p.kind === 'ai' ? 260 : 0);
    }
    if (lead >= 0) { S.players[lead].cash -= price; S.players[lead].stats.bought++; this.giveProp(i, lead); this.note(P(lead), ` 以 ¥${price} 拍下`, T(i), '。'); }
    else this.note(T(i), ' 流拍了。');
    this.io.changed();
  }

  // ---- cards --------------------------------------------------------------------------------------------------------
  async drawCard(pi, deck) {
    const S = this.S, list = deck === 'chance' ? CHANCE : CHEST, id = S[deck].shift(), c = list[id];
    if (c.a === 'free') S.players[pi].free.push({ deck, id }); else S[deck].push(id);
    S.card = { n: (S.card?.n || 0) + 1, deck, id, pi };
    this.note(P(pi), ` 抽到${deck === 'chance' ? '那一刻' : '冲印盒'}：${c.t}`);
    this.io.changed();
    await this.ask(pi, { kind: 'card', deck, id });
    return c;
  }
  async applyCard(pi, c) {
    const S = this.S, p = S.players[pi];
    switch (c.a) {
      case 'goto': await this.moveTo(pi, c.to, true); return 'land';
      case 'back': { p.pos = (p.pos + 37) % 40; this.io.fx('jump', pi, p.pos); this.io.changed(); await this.io.wait(900); return 'land'; }
      case 'nearRail': { let k = p.pos; do k = (k + 1) % 40; while (TILES[k].type !== 'rail'); await this.moveTo(pi, k, true); return { mult: 2 }; }
      case 'nearUtil': { let k = p.pos; do k = (k + 1) % 40; while (TILES[k].type !== 'util'); await this.moveTo(pi, k, true); return { util10: true }; }
      case 'money': if (c.v > 0) p.cash += c.v; else await this.pay(pi, -c.v, -1, '卡上要求'); break;
      case 'free': break;
      case 'jail': await this.toJail(pi); break;
      case 'repair': { let h = 0, H = 0; for (const t of PROPS) if (this.owner(t) === pi) { const n = S.own[t].h; if (n === 5) H++; else h += n; } await this.pay(pi, h * c.h + H * c.H, -1, '维修费'); break; }
      case 'payEach': for (const k of this.alive()) if (k !== pi && !p.out) await this.pay(pi, c.v, k, '请客'); break;
      case 'collectEach': for (const k of this.alive()) if (k !== pi) await this.pay(k, c.v, pi, '生日礼物'); break;
    }
    this.io.changed(); return null;
  }

  // ---- moving -------------------------------------------------------------------------------------------------------
  async moveSteps(pi, n) {
    const p = this.S.players[pi], path = [];
    if (p.buff?.move) { n += p.buff.move; this.note(P(pi), ` 搭顺风车，多走 ${p.buff.move} 格。`); p.buff.move = 0; }
    for (let k = 1; k <= n; k++) path.push((p.pos + k) % 40);
    if (p.pos + n >= 40) { p.cash += 200; this.note(P(pi), ' 经过出发，领 200。'); }
    p.pos = (p.pos + n) % 40; this.io.changed();
    await this.io.fx('move', pi, path);
  }
  async moveTo(pi, to, collectGo) {
    const p = this.S.players[pi], n = (to - p.pos + 40) % 40;
    if (n === 0) return;
    if ((collectGo && to < p.pos) || to === 0) { p.cash += 200; this.note(P(pi), ' 经过出发，领 200。'); }
    const path = []; for (let k = 1; k <= n; k++) path.push((p.pos + k) % 40);
    p.pos = to; this.io.changed();
    await (n > 12 ? this.io.fx('jump', pi, to) : this.io.fx('move', pi, path));
  }
  async toJail(pi) { const p = this.S.players[pi]; p.pos = 10; p.jail = 1; this.S.doubles = 0; this.note(P(pi), ' 进了暗房。'); this.io.changed(); await this.io.fx('jump', pi, 10); }

  // ---- landing ------------------------------------------------------------------------------------------------------
  async land(pi, dice, extra = null) {
    const S = this.S, p = S.players[pi], i = p.pos, t = TILES[i], o = S.own[i];
    if (['prop', 'rail', 'util'].includes(t.type)) {
      if (o.o < 0) {
        const v = p.cash >= t.price ? await this.ask(pi, { kind: 'buy', tile: i }) : 'auction';
        if (v === 'buy' && p.cash >= t.price) { p.cash -= t.price; p.stats.bought++; this.giveProp(i, pi); this.note(P(pi), ' 买下', T(i), `，¥${t.price}。`); this.io.changed(); await this.io.wait(p.kind === 'ai' ? 450 : 0); }
        else await this.auction(i);
      } else if (o.o !== pi && !o.m && !S.players[o.o].out) {
        let rent = t.type === 'util' ? (extra?.util10 ? (dice[0] + dice[1]) * 10 : this.rentFor(i, dice[0] + dice[1])) : this.rentFor(i, 0, extra?.mult || 1);
        const ow = S.players[o.o];
        if (ow.buff && ow.buff.rin !== 1) { rent = Math.round(rent * ow.buff.rin); this.note(P(o.o), ` 的码头收租生效：×${ow.buff.rin}。`); ow.buff.rin = 1; }
        if (p.buff && p.buff.rout !== 1) { rent = Math.round(rent * p.buff.rout); this.note(P(pi), ` 在露营，租金只付 ${Math.round(p.buff.rout * 100)}%。`); p.buff.rout = 1; }
        this.say(P(pi), ' 停在 ', P(o.o), ' 的', T(i), '：付租金 ', E('¥' + rent));
        this.note(P(pi), ' 付给 ', P(o.o), ` 租金 ¥${rent}（`, T(i), '）。');
        await this.io.wait(700);
        const owner = o.o, before = p.cash;
        if (await this.pay(pi, rent, owner, '租金')) { S.players[owner].stats.rentGot += rent; p.stats.rentPaid += rent; }
        else S.players[owner].stats.rentGot += Math.max(0, before);
      } else if (o.o === pi) this.say(P(pi), ' 回到自己的', T(i), '。');
      else this.say(T(i), ' 已抵押，不收租。');
    } else if (t.type === 'tax') { this.say(T(i), '：付 ', E('¥' + t.amount)); this.note(P(pi), ' 在', T(i), ` 付 ${t.amount}。`); await this.io.wait(500); await this.pay(pi, t.amount, -1, t.name); }
    else if (t.type === 'chance' || t.type === 'chest') {
      const c = await this.drawCard(pi, t.type), r = await this.applyCard(pi, c);
      if ((r === 'land' || (r && typeof r === 'object')) && !p.jail && !p.out) await this.land(pi, dice, r === 'land' ? null : r);
    } else if (t.type === 'gojail') await this.toJail(pi);
    else if (t.type === 'park') this.say(P(pi), ' 在', T(i), '歇一歇。');
    else if (t.type === 'go') this.say(P(pi), ' 停在出发。');
    else if (t.type === 'jail') this.say(P(pi), ' 只是路过暗房。');
  }

  // ---- skills: each hand card once per match, at most one per turn, before the roll ------------------------------
  canSkill(pi, k) { const p = this.S.players[pi], h = p?.hand?.[k]; return !!h && !h.u && !p.jail && p.skillTurn !== this.S.turn && !p.out; }
  async useSkill(pi, k) {
    const S = this.S, p = S.players[pi], h = p.hand[k]; if (!this.canSkill(pi, k)) return false;
    const card = CARD[h.c], R0 = REGIONS[card.region], R = S.mode && R0[S.mode] ? { ...R0, ...R0[S.mode] } : R0, v = skillValue(card, h.st);
    h.u = 1; p.skillTurn = S.turn; p.stats.skills++;
    S.skill = { n: (S.skill?.n || 0) + 1, pi, c: h.c, st: h.st };
    this.note(P(pi), ` 打出「${card.name}」· ${R.skill}`); this.say(P(pi), ' 打出 ', E(R.skill), `：${R.desc(v)}`); this.io.changed();
    await this.io.wait(700);
    switch (card.region) {
      case 'road': p.buff.move = v; break;
      case 'town': p.cash += v; break;
      case 'liverpool': p.buff.rin = v; break;
      case 'valley': p.buff.rout = v; break;
      case 'london': p.buff.again = 1; p.cash += v; break;
      case 'scotland': p.free.push({ deck: null, id: -1 }); p.cash += v; break;
      case 'jialing': for (const k2 of this.alive()) if (k2 !== pi) await this.pay(k2, v, pi, '火锅局'); break;
      case 'chongqing': {
        let built = 0;
        for (let n = 0; n < v; n++) {
          const opts = PROPS.filter((t) => { if (TILES[t].type !== 'prop' || S.own[t].o !== pi) return false; p.cash += this.houseCost(t); const ok = this.canBuild(pi, t); p.cash -= this.houseCost(t); return ok; }).sort((a, b) => S.own[a].h - S.own[b].h || TILES[b].price - TILES[a].price);
          if (!opts.length) break; p.cash += this.houseCost(opts[0]); this.build(opts[0]); built++;
        }
        if (!built) { p.cash += 100; this.note(P(pi), ' 还没有整组，收 ¥100。'); }
        break;
      }
      case 'lakes': if (S.mode === 's1' && S.train) {   // 包车: the train comes to you and carries you on; this ticket is yours
        p.cash += v; S.train.pos = p.pos; this.io.changed(); await this.io.fx('trainjump', p.pos); await this.trainRun(pi, true); break;
      }   // otherwise the ordinary lakes skill, below
      // falls through
      case 'coast': {
        let k2 = p.pos, guard = 0;
        if (card.region === 'coast') { do k2 = (k2 + 1) % 40; while (TILES[k2].type !== 'rail'); }
        else { do { k2 = (k2 + 1) % 40; guard++; } while (guard < 40 && !(PROPS.includes(k2) && S.own[k2].o < 0)); }
        p.cash += v;
        if (guard >= 40) { p.cash += 100; this.note(P(pi), ' 前面没有空地了，收 ¥100。'); break; }
        await this.moveTo(pi, k2, true); await this.land(pi, [0, 0]); break;
      }
    }
    this.io.changed(); return true;
  }
  async aiSkill(pi) {
    const S = this.S, p = S.players[pi]; if (!p.hand?.length || Math.random() > 0.45) return;
    const mine = PROPS.filter((t) => S.own[t].o === pi), sets = Object.keys(GROUPS).some((g) => this.hasSet(pi, g));
    const ok = p.hand.map((h, k) => [h, k]).filter(([h, k]) => this.canSkill(pi, k) && (() => {
      const g = CARD[h.c].region;
      if (g === 'liverpool') return mine.length >= 3;
      if (g === 'chongqing') return sets || S.turn > 30;
      if (g === 'valley') return PROPS.some((t) => S.own[t].o >= 0 && S.own[t].o !== pi && S.own[t].h >= 2);
      if (g === 'lakes') return PROPS.some((t) => S.own[t].o < 0);
      return true;
    })());
    if (ok.length) await this.useSkill(pi, ok[Math.floor(Math.random() * ok.length)][1]);
  }

  // ---- a turn -------------------------------------------------------------------------------------------------------
  roll() {
    const S = this.S, d = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    S.dice = [d[0], d[1], (S.dice[2] || 0) + 1];
    if (S.mode === 's1') S.lake = LAKE_FACES[Math.floor(Math.random() * 6)];
    this.io.fx('dice', d[0], d[1], S.mode === 's1' ? S.lake : null); this.io.changed(); return d;
  }
  // ---- S1: the steam train round the lake ------------------------------------------------------------------------------
  stationsOf(pi) { return STATIONS.filter((t) => this.S.own[t].o === pi).length; }
  async trainRun(caller, charter = false) {   // the train runs to the next station; everyone it passes rides along
    const S = this.S; if (!S.train || S.over) return;
    const from = S.train.pos, to = nextStation(from), span = (to - from + 40) % 40, path = [];
    for (let k = 1; k <= span; k++) path.push((from + k) % 40);
    const riders = this.alive().filter((k) => { const p = S.players[k]; return !p.jail && (p.pos - from + 40) % 40 < span; });
    this.say('汽笛一响，', E('环湖小火车'), ' 从', T(from), '开往', T(to), riders.length ? '，沿途的人都上了车。' : '。');
    this.note(E('小火车'), ' 从', T(from), '开到', T(to), riders.length ? `，载上 ${riders.map((k) => S.players[k].name).join('、')}。` : '。');
    S.train.pos = to; S.train.runs++; this.io.changed();
    await this.io.fx('train', path);
    const o = S.own[to];
    if (charter) { S.players[caller].cash += TRAIN.fare; this.note(P(caller), ` 包车，这一趟车票 ${TRAIN.fare} 归自己。`); }
    else if (o.o >= 0 && !o.m && !S.players[o.o].out) { S.players[o.o].cash += TRAIN.fare; S.players[o.o].stats.rentGot += TRAIN.fare; this.note(P(o.o), ` 的`, T(to), `收到车票 ${TRAIN.fare}。`); }
    this.io.changed();
    for (const k of riders) {
      const p = S.players[k]; if (p.out || S.over) continue;
      if (p.pos + ((to - p.pos + 40) % 40) >= 40) { p.cash += 200; this.note(P(k), ' 坐车经过出发，领 200。'); }
      p.pos = to; p.cash += TRAIN.ride; p.stats.rides = (p.stats.rides || 0) + 1;
      this.note(P(k), ` 坐小火车到站，看了一路湖景，湖光值 +${TRAIN.ride}。`); this.io.changed();
      await this.io.fx('jump', k, to); await this.io.wait(250);
      await this.land(k, [0, 0]);
    }
    this.io.changed();
  }
  async jailTurn(pi) {
    const S = this.S, p = S.players[pi];
    const how = await this.ask(pi, { kind: 'jail', canPay: p.cash >= 50, hasCard: p.free.length > 0, round: p.jail });
    if (how === 'card' && p.free.length) { const f = p.free.shift(); if (f.deck) S[f.deck].push(f.id); p.jail = 0; this.note(P(pi), ' 用免冲洗券离开暗房。'); this.io.changed(); return 'free'; }
    if (how === 'pay' && p.cash >= 50) { await this.pay(pi, 50, -1, '出暗房'); p.jail = 0; this.note(P(pi), ' 付 50 离开暗房。'); return 'free'; }
    const d = this.roll(); await this.io.wait(650);
    if (d[0] === d[1]) { p.jail = 0; this.note(P(pi), ` 掷出双 ${d[0]}，离开暗房。`); return d; }
    if (p.jail >= 3) { await this.pay(pi, 50, -1, '出暗房'); p.jail = 0; this.note(P(pi), ' 第三轮没掷出双数，付 50 出来。'); return p.out ? null : d; }
    p.jail++; this.say(P(pi), ' 没掷出双数，继续冲洗。'); return null;
  }
  async run() {
    const S = this.S;
    while (!S.over) {
      const alive = this.alive();
      if (alive.length < 2) { this.finish(); return; }
      const pi = S.cur, p = S.players[pi];
      if (p.out) { S.cur = (S.cur + 1) % S.players.length; continue; }
      S.turn++; S.doubles = 0; this.io.fx('follow', pi); this.say('轮到 ', P(pi), '。');
      await this.io.wait(p.kind === 'ai' ? 600 : 150);
      if (p.kind === 'ai' && !p.jail) await this.aiTrade(pi);
      let again = true;
      while (again && !p.out && !S.over) {
        again = false;
        let d = null;
        if (p.jail) {
          const r = await this.jailTurn(pi);
          if (r === null) break;
          if (r === 'free') { if (p.kind !== 'ai') await this.ask(pi, { kind: 'turn', canRoll: true }); d = this.roll(); await this.io.wait(600); if (d[0] === d[1]) again = true; }
          else d = r;
        } else {
          if (p.kind === 'ai') await this.aiSkill(pi);
          else for (let g2 = 0; g2 < 12; g2++) {
            const v = await this.ask(pi, { kind: 'turn', canRoll: true });
            if (v && typeof v === 'object' && Number.isInteger(v.skill)) { await this.useSkill(pi, v.skill); if (S.over || p.out || p.jail) break; continue; }
            break;
          }
          if (S.over || p.out || p.jail) break;
          d = this.roll(); await this.io.wait(p.kind === 'ai' ? 600 : 450);
          if (d[0] === d[1]) { S.doubles++; if (S.doubles === 3) { this.note(P(pi), ' 连掷三次双数，进暗房。'); await this.toJail(pi); break; } again = true; }
        }
        const face = S.mode === 's1' ? S.lake : null;
        let steps = d[0] + d[1];
        if (face === 'sail') steps += TRAIN.sail;
        this.say(P(pi), ' 掷出 ', E(`${d[0]} + ${d[1]} = ${d[0] + d[1]}`), d[0] === d[1] && again ? '，双数！' : '', face ? ` 湖光骰：${LAKE_FACE_NAME[face]}${face === 'sail' ? `，多走 ${TRAIN.sail} 格` : face === 'whistle' ? '，走完小火车发车' : face === 'drop' ? '，走完接一滴湖光' : ''}。` : '');
        await this.moveSteps(pi, steps);
        await this.land(pi, d);
        if (face === 'drop' && !p.out && !S.over) { const v = TRAIN.drop + TRAIN.dropPerStation * this.stationsOf(pi); p.cash += v; this.note(P(pi), ` 接住一滴湖光，湖光值 +${v}。`); this.io.changed(); }
        if (face === 'whistle' && !p.out && !S.over) { await this.io.wait(300); await this.trainRun(pi); }
        if (p.jail) again = false;
        if (!again && p.buff?.again && !p.jail && !p.out) { p.buff.again = 0; again = true; this.note(P(pi), ' 坐上双层巴士，再掷一次。'); }
        if (again && !p.out) { this.say(P(pi), ' 掷出双数，再掷一次。'); await this.io.wait(700); }
      }
      if (!p.out && !S.over) { if (p.kind === 'ai') await this.aiManage(pi); else await this.ask(pi, { kind: 'turn', canRoll: false }); }
      S.cur = (S.cur + 1) % S.players.length;
      this.io.changed(); this.io.turnEnd?.();
    }
  }
  finish(byTally = false) {   // ranks: best first
    const S = this.S; if (S.over) return;
    const alive = this.alive().sort((a, b) => this.netWorth(b) - this.netWorth(a));
    S.ranks = [...alive, ...S.ranks.filter((k) => !alive.includes(k))];
    S.over = true; S.byTally = byTally;
    this.note(P(S.ranks[0]), byTally ? ' 身家最高，赢下这一局。' : ' 赢下了这一局！');
    this.io.changed(); this.io.over?.();
  }
}
