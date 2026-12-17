// 旅拍大富翁 · 纸雕版 — the card side: card faces, packs and their opening, the album (卡册), and the
// pre-match deck & placement screen (布阵) where each player picks 8 cards and pins some onto their own squares.
import { TILES, GROUPS } from './data.js';
import { CARD, CARDS, RARITY, REGIONS, PACKS, DECK_SIZE, PROP_SLOTS, stars, skillText, skillOf, autoDeck, autoPlace } from './cards.js';
import { SEASONS, seasonById, seasonCards, currentSeason, isLive, PITY } from './seasons.js';

let X = null;   // { modal, closeModal, setClosable, toast, SAVE, esc, onChange }
export function initCardsUI(ctx) { X = ctx; }
const esc = (s) => X.esc(s);
export const thumb = (id) => `thumbs/${CARD[id].photo}.jpg`;
export const photo = (id) => `photos/${CARD[id].photo}.jpg`;

// ---- one card face ---------------------------------------------------------------------------------------------------
export function cardHTML(id, { count = 1, owned = true, size = '', sel = false, used = false, tag = '', attrs = '' } = {}) {
  const c = CARD[id]; if (!c) return '';
  const R = REGIONS[c.region], rr = RARITY[c.r], st = stars(count);
  return `<div class="pc r${c.r} ${c.season ? 'ss' : ''} ${owned ? '' : 'lock'} ${size} ${sel ? 'sel' : ''} ${used ? 'used' : ''}" data-card="${id}" style="--g:${R.color};--rc:${rr.color}" role="button" tabindex="0" aria-label="${esc(owned ? c.name : '未收集的卡')}" ${attrs}>
    <div class="ph"><img loading="lazy" src="${thumb(id)}" alt=""></div><i class="gem"><span>${rr.k}</span></i>${c.season ? `<i class="sr">${c.season.toUpperCase()}</i>` : ''}
    ${owned && count ? `<span class="st">${'★'.repeat(st)}</span>` : ''}${count > 1 && owned ? `<span class="cnt">×${count}</span>` : ''}${tag ? `<span class="tag2">${tag}</span>` : ''}
    <b class="nm">${owned ? esc(c.name) : '？？？'}</b><span class="sk">${esc(R.name)} · ${R.skill}</span></div>`;
}
export function cardBig(id, count = 1, owned = true, mode = null) {
  const c = CARD[id], R = skillOf(c, mode), rr = RARITY[c.r], st = stars(count);
  const rent = rr.rent > 1 ? `摆在地图上，这块地的租金 ×${rr.rent}；自己买下自己摆的卡再 ×1.2。` : '摆在地图上，自己买下自己摆的卡租金 ×1.2。';
  return `<div class="cbig"><div class="cbl">${cardHTML(id, { count, owned, size: 'lg' })}</div><div class="cbr">
    <small style="color:${rr.color};font-weight:900">${rr.name} · ${rr.k}${c.season ? ` · <span style="color:#2f5f8a">${c.season.toUpperCase()} 赛季限定「${esc(seasonById(c.season)?.name || '')}」</span>` : ''}</small><h2>${owned ? esc(c.name) : '还没收集到'}</h2>
    <p class="note">${esc(R.name)}${owned ? ` · ${'★'.repeat(st)}${'☆'.repeat(3 - st)}（拥有 ${count} 张，${count >= 4 ? '已满星' : `再 ${count >= 2 ? 4 - count : 2 - count} 张升星`}）` : ''}</p>
    <div class="skbox" style="--g:${R.color}"><b>技能 · ${R.skill}</b><p>${esc(skillText(c, owned ? st : 1, mode))}</p><small>每局每张卡用一次，在掷骰前打出，一回合一张。</small></div>
    <p class="note">${rent}</p></div></div>`;
}

// ---- packs --------------------------------------------------------------------------------------------------------------
export function packFace(kind, n = 0) {
  const P = PACKS[kind];
  if (P.season) {
    const S = seasonById(P.season);
    return `<div class="pack env" style="--pk:${P.color}"><i class="estamp" style="background-image:url(photos/${S.stampPhoto}.jpg)"></i><i class="epost"><span>${S.en.split(' ').pop().toUpperCase()}</span><span>${S.id.toUpperCase()} · ${S.start.slice(0, 4)}</span></i>
      <i class="ewave"></i><i class="seal">湖</i><b>${esc(P.name)}</b><small>SEASON ${S.no} · ${P.n} 张</small><span class="avion">PAR AVION · 航空</span>${n ? `<span class="pn">×${n}</span>` : ''}</div>`;
  }
  return `<div class="pack" style="--pk:${P.color}"><i class="flap"></i><i class="seal">${kind === 'premium' ? '藏' : '旅'}</i><b>${P.name}</b><small>${P.n} 张照片卡</small>${n ? `<span class="pn">×${n}</span>` : ''}</div>`;
}
export function packsHTML() {
  const p = X.SAVE.p;
  const live = (P) => !P.season || isLive(seasonById(P.season));
  return `<div class="packs">${Object.entries(PACKS).filter(([, P]) => live(P)).map(([k, P]) => `<div class="pkit ${P.season ? 'sea' : ''}">${packFace(k, p.packs[k] || 0)}
    <div class="pkt"><b>${P.name}</b><p class="note" style="margin:2px 0">${P.desc}</p>
    <p class="odds">${RARITY.map((r, i) => `<span style="--rc:${r.color}">${r.k} ${Math.round(P.odds[i] * 1000) / 10}%</span>`).join('')}</p>${P.season ? `<p class="note" style="margin:2px 0;font-size:12px">保底：再开 ${PITY - X.SAVE.ss(P.season).pity} 包必出赛季传说</p>` : ''}
    <div class="mrow" style="justify-content:flex-start;margin-top:6px"><button data-pbuy="${k}" ${p.coins < P.price ? 'disabled' : ''}><span class="film">${P.price}</span>&nbsp;买一包</button><button class="go" data-popen="${k}" ${p.packs[k] > 0 ? '' : 'disabled'}>拆开（${p.packs[k] || 0}）</button></div></div></div>`).join('')}
    <div class="pkit daily"><div class="pkt"><b>每日赠包</b><p class="note" style="margin:2px 0">每天来领一包${PACKS.basic.name}。成长之路第 4、8 级送明信片包，第 13、18 级送典藏包。</p>
    <div class="mrow" style="justify-content:flex-start"><button class="alt" data-pdaily="1" ${X.SAVE.dailyReady() ? '' : 'disabled'}>${X.SAVE.dailyReady() ? '领今天的包' : '今天已领，明天再来'}</button></div></div></div></div>
    <p class="note">重复的卡会升星：2 张 ★★，4 张 ★★★，星越多技能越强。满星后再抽到会换成胶片（普通 10 · 稀有 25 · 史诗 60 · 传说 150）。</p>`;
}
// returns true when it handled the click
export function packClick(b, redraw) {
  if (b.dataset.pbuy) { const k = b.dataset.pbuy; if (X.SAVE.buyPack(k)) { X.toast(`买了一包${PACKS[k].name}`); redraw(); X.onChange(); } return true; }
  if (b.dataset.pdaily) { if (X.SAVE.claimDaily()) { X.toast('领到今天的明信片包'); redraw(); X.onChange(); } return true; }
  if (b.dataset.popen) { openPack(b.dataset.popen, redraw); return true; }
  return false;
}
export function openPack(kind, back) {
  const got = X.SAVE.openPack(kind); if (!got) return;
  X.onChange();
  const { ids, res } = got;
  X.modal(`<div class="opening ${PACKS[kind].season ? 'sea' : ''}"><h2 style="text-align:center">${PACKS[kind].name}${got.pity ? ' · 保底触发' : ''}</h2><p class="note" style="text-align:center" id="otip">点信封拆开</p>
    <div class="ostage" id="ostage">${packFace(kind)}</div>
    <div class="orow hide" id="orow">${ids.map((id, k) => { const c = CARD[id], r = res[k]; return `<div class="flip" data-k="${k}" style="--d:${k * 0.08}s"><div class="fin"><div class="fb pcback ${c.r >= 2 ? 'glow' : ''}" style="--rc:${RARITY[c.r].color}"><i></i><b>旅拍</b></div><div class="ff">${cardHTML(id, { count: X.SAVE.p.cards[id] || 1 })}<div class="ores">${r.film ? `<span class="film">+${r.film}</span>` : r.isNew ? '<em class="nw">新卡</em>' : r.star ? `<em class="up">升到 ${'★'.repeat(r.star)}</em>` : `<em>第 ${r.count} 张</em>`}</div></div></div></div>`; }).join('')}</div>
    <div class="mrow"><button id="oall" class="hide">全部翻开</button><button id="oagain" class="hide go">再拆一包</button><button id="ox" class="hide">收好</button></div></div>`, 'xwide');
  const env = document.querySelector('#ostage .pack');
  let opened = false, flipped = 0;
  const flip = (el) => { if (el.classList.contains('on')) return; el.classList.add('on'); flipped++; if (flipped >= ids.length) done(); };
  const done = () => { document.querySelector('#oall').classList.add('hide'); document.querySelector('#ox').classList.remove('hide'); if (X.SAVE.p.packs[kind] > 0) document.querySelector('#oagain').classList.remove('hide'); document.querySelector('#otip').textContent = '卡都收进卡册了。'; };
  env.onclick = () => {
    if (opened) return; opened = true; env.classList.add('open');
    setTimeout(() => { document.querySelector('#ostage').classList.add('hide'); document.querySelector('#orow').classList.remove('hide'); document.querySelector('#oall').classList.remove('hide'); document.querySelector('#otip').textContent = '点卡片翻面'; }, /fast/.test(location.search) ? 0 : 650);
  };
  document.querySelector('#orow').onclick = (e) => { const f = e.target.closest('.flip'); if (f) flip(f); };
  document.querySelector('#oall').onclick = () => document.querySelectorAll('#orow .flip').forEach((f, k) => setTimeout(() => flip(f), k * 140));
  document.querySelector('#oagain').onclick = () => openPack(kind, back);
  document.querySelector('#ox').onclick = () => { X.closeModal(); back?.(); };
}

// ---- the album ------------------------------------------------------------------------------------------------------------
let albumTab = 'album', fReg = 'all', fRar = -1;
export function albumSheet(tab) {
  if (tab) albumTab = tab;
  const draw = () => {
    const p = X.SAVE.p, have = CARDS.filter((c) => p.cards[c.id]).length;
    const list = CARDS.filter((c) => (fReg === 'all' || c.region === fReg) && (fRar < 0 || c.r === fRar));
    const sea = SEASONS.find((x) => x.id === albumTab);
    const body = albumTab === 'packs' ? packsHTML() : sea ? seasonAlbumHTML(sea) : `
      <div class="filt"><button data-reg="all" class="${fReg === 'all' ? 'on' : ''}">全部</button>${Object.entries(REGIONS).map(([k, R]) => `<button data-reg="${k}" class="${fReg === k ? 'on' : ''}" style="--g:${R.color}"><i></i>${R.name}</button>`).join('')}</div>
      <div class="filt"><button data-rar="-1" class="${fRar < 0 ? 'on' : ''}">全部稀有度</button>${RARITY.map((r, i) => `<button data-rar="${i}" class="${fRar === i ? 'on' : ''}" style="--g:${r.color}"><i></i>${r.name} ${r.k}</button>`).join('')}</div>
      <div class="deckstrip"><span class="note" style="margin:0">当前牌组 ${p.deck.length}/${DECK_SIZE}：</span>${p.deck.map((id) => cardHTML(id, { count: p.cards[id], size: 'xs' })).join('')}</div>
      <div class="grid">${list.map((c) => cardHTML(c.id, { count: p.cards[c.id] || 0, owned: !!p.cards[c.id], tag: p.deck.includes(c.id) ? '牌组' : '' })).join('')}</div>`;
    X.modal(`<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><h2 style="font-size:28px;font-weight:900">卡包与卡册</h2><span class="note" style="margin:0">收集 ${have} / ${CARDS.length} · <span class="film">${p.coins}</span></span></div>
      <p class="note">每张卡都是照片档案库里的一张照片。对局前挑 8 张组成牌组：一部分摆进地图当地产，全部 8 张都是对局里能打出的技能。</p>
      <div class="tabs"><button data-tab="album" class="${albumTab === 'album' ? 'on' : ''}">卡册</button><button data-tab="packs" class="${albumTab === 'packs' ? 'on' : ''}">卡包${p.packs.basic + p.packs.premium + (p.packs.s1 || 0) || X.SAVE.dailyReady() ? ' ·' : ''}</button>${SEASONS.map((x) => `<button data-tab="${x.id}" class="seatab ${albumTab === x.id ? 'on' : ''}">${x.id.toUpperCase()} ${esc(x.name)} ${X.SAVE.seasonHave(x.id)}/${seasonCards(x.id).length}</button>`).join('')}</div>
      ${body}<div class="mrow"><button id="alx">合上</button></div>`, 'xwide');
    X.setClosable(() => X.onChange());
    document.querySelector('#mcard').onclick = (e) => {
      const b = e.target.closest('button');
      if (b) {
        if (b.dataset.tab) { albumTab = b.dataset.tab; return draw(); }
        if (b.dataset.reg) { fReg = b.dataset.reg; return draw(); }
        if (b.dataset.rar) { fRar = +b.dataset.rar; return draw(); }
        if (packClick(b, draw)) return;
        if (b.dataset.sset) { const r = X.SAVE.claimSet(b.dataset.sset); if (r) { X.toast(`集齐了！领到 ${r.coins} 胶片和称号「${r.title}」`); draw(); X.onChange(); } return; }
        if (b.id === 'alx') { X.closeModal(); X.onChange(); }
        return;
      }
      const pc = e.target.closest('.pc'); if (pc) cardDetail(pc.dataset.card, draw);
    };
  };
  draw();
}
export function seasonAlbumHTML(S) {
  const p = X.SAVE.p, list = seasonCards(S.id), have = X.SAVE.seasonHave(S.id), ss = X.SAVE.ss(S.id);
  return `<div class="seabar" style="--d:${S.colors.deep};--l:${S.colors.lake}"><div><small>SEASON ${S.no} · ${esc(S.place)}</small><b>${esc(S.name)}</b><span>${esc(S.en)}</span></div>
    <div class="seaprog"><span>赛季卡 ${have} / ${list.length}</span><div class="xp"><i style="width:${Math.round(have / list.length * 100)}%"></i></div>
    ${ss.set ? '<span class="note" style="margin:0;color:#f3ead6">已集齐 · 称号「' + esc(S.setReward.title) + '」</span>' : `<button class="${have >= list.length ? 'go' : ''}" data-sset="${S.id}" ${have >= list.length ? '' : 'disabled'}>集齐奖励：${S.setReward.coins} 胶片 + 称号「${esc(S.setReward.title)}」</button>`}</div></div>
    <div class="grid">${list.map((c) => cardHTML(c.id, { count: p.cards[c.id] || 0, owned: !!p.cards[c.id], tag: p.deck.includes(c.id) ? '牌组' : '' })).join('')}</div>
    <p class="note">赛季卡只能从「${esc(PACKS[S.pack].name)}」赛季包和赛季之路拿到，赛季结束后会一直留在卡册里，照样能放进牌组。</p>`;
}
function cardDetail(id, back) {
  const p = X.SAVE.p, owned = !!p.cards[id], inDeck = p.deck.includes(id);
  X.modal(cardBig(id, p.cards[id] || 0, owned) + `<div class="mrow">${owned ? (inDeck ? '<button id="cdo">移出牌组</button>' : `<button class="alt" id="cdi" ${p.deck.length >= DECK_SIZE ? 'disabled' : ''}>放进牌组${p.deck.length >= DECK_SIZE ? '（已满 8 张）' : ''}</button>`) : ''}<button class="go" id="cdx">返回</button></div>`, 'wide');
  X.setClosable(back);
  const go = (d) => { X.SAVE.setDeck(d); back(); };
  document.querySelector('#cdo')?.addEventListener('click', () => go(p.deck.filter((x) => x !== id)));
  document.querySelector('#cdi')?.addEventListener('click', () => go([...p.deck, id]));
  document.querySelector('#cdx').onclick = back;
}

// ---- 布阵: pick the deck, pin cards onto your squares ------------------------------------------------------------------------
// the 40 squares around an 11 × 11 grid, start at the bottom right like the board's first corner
export function cellOf(i) {
  if (i <= 10) return [10, 10 - i]; if (i <= 20) return [10 - (i - 10), 0]; if (i <= 30) return [0, i - 20]; return [i - 30, 10];
}
// opts: { mePi, allot: {slot: pi}, seats: [{ name, color }], title, readyLabel, onReady(deck, place, stars), onQuick?(deck, place, stars), status?() -> html, onLeave? }
export function deckSheet(opts) {
  const p = X.SAVE.p, mine = Object.keys(opts.allot).map(Number).filter((s) => opts.allot[s] === opts.mePi).sort((a, b) => a - b);
  let deck = [...p.deck], place = {}, sel = null, reg = 'all', sent = false;
  const fill = () => { if (deck.length < DECK_SIZE) { const more = autoDeck(p.cards).filter((id) => !deck.includes(id)); deck = deck.concat(more).slice(0, DECK_SIZE); } };
  fill();
  place = autoPlace(deck, mine);
  const starsOf = () => Object.fromEntries(deck.map((id) => [id, stars(p.cards[id] || 1)]));
  const auto = () => { deck = autoDeck(p.cards); place = autoPlace(deck, mine); sel = null; };
  const clean = () => { for (const s of Object.keys(place)) if (!deck.includes(place[s])) delete place[s]; };
  const draw = () => {
    clean();
    const placed = new Set(Object.values(place));
    const cells = TILES.map((t, i) => {
      const [r, c] = cellOf(i), pi = opts.allot[i], isMine = pi === opts.mePi, cid = place[i];
      const band = t.g ? GROUPS[t.g].color : '#8a7a62';
      let inner;
      if (isMine && cid) inner = `<img src="${thumb(cid)}" alt=""><i class="gm" style="background:${RARITY[CARD[cid].r].color}"></i>`;
      else if (isMine) inner = `<span class="plus">＋</span>`;
      else if (pi != null) inner = `<span class="who" style="background:${opts.seats[pi]?.color}">${esc((opts.seats[pi]?.name || '').slice(0, 2))}</span>`;
      else inner = `<img src="photos/${t.photo}.jpg" alt="" class="alb">`;
      return `<button class="cell ${isMine ? 'mine' : ''} ${pi != null && !isMine ? 'theirs' : ''} ${t.type !== 'prop' ? 'other' : ''} ${sel && isMine ? 'aim' : ''}" data-slot="${isMine ? i : ''}" style="grid-row:${r + 1};grid-column:${c + 1};--b:${band};--me:${opts.seats[opts.mePi]?.color}" title="${esc(t.name)}${t.price ? ' · ¥' + t.price : ''}">${inner}</button>`;
    }).join('');
    const handRow = Array.from({ length: DECK_SIZE }, (_, k) => deck[k] ? cardHTML(deck[k], { count: p.cards[deck[k]], size: 'xs', sel: sel === deck[k], tag: placed.has(deck[k]) ? '已摆' : '', attrs: 'data-deck="1"' }) : '<div class="pc xs empty"></div>').join('');
    const pool = Object.keys(p.cards).filter((id) => CARD[id] && (reg === 'all' || CARD[id].region === reg)).sort((a, b) => CARD[b].r - CARD[a].r || a.localeCompare(b));
    X.modal(`<div class="bz">
      <div class="bzh"><div><h2 style="font-size:26px;font-weight:900">${esc(opts.title || '布阵')}</h2><p class="note" style="margin:2px 0 0">选 8 张牌。点牌再点你颜色的空格，把它摆进地图（${mine.length} 格）；${opts.skills?.() === false ? '本局已禁用技能：牌只摆进地图当地产。' : '8 张都会在对局里当技能用。'}</p></div>
      <div class="bzst" id="bzst">${opts.status ? opts.status() : ''}</div></div>
      <div class="bzb"><div class="mini">${cells}<div class="mid"><b>我的牌组 ${deck.length}/${DECK_SIZE}</b><div class="hand8">${handRow}</div><p class="note" id="bztip" style="margin:4px 0 0;font-size:12px">${sel ? `已选「${esc(CARD[sel].name)}」：点地图上你的格子摆进去，再点一下牌移出牌组` : '已摆：地图上的格子显示照片 · 点格子可取下'}</p></div></div>
      <div class="pool"><div class="filt sm"><button data-reg="all" class="${reg === 'all' ? 'on' : ''}">全部</button>${Object.entries(REGIONS).map(([k, R]) => `<button data-reg="${k}" class="${reg === k ? 'on' : ''}" style="--g:${R.color}"><i></i>${R.name}</button>`).join('')}</div>
      <div class="grid sm">${pool.map((id) => cardHTML(id, { count: p.cards[id], size: 'sm', tag: deck.includes(id) ? '牌组' : '', attrs: 'data-pool="1"' })).join('')}</div>
      <p class="note" style="font-size:12px">点卡册里的牌加入牌组（满 8 张时替换选中的那张）。</p></div></div>
      <div class="mrow">${opts.onLeave ? '<button id="bzl">离开</button>' : ''}${opts.toggleSkills ? `<button id="bzskill" class="${opts.skills() ? '' : 'alt'}">${opts.skills() ? '一键禁用技能' : '恢复技能'}</button>` : ''}<button id="bzauto">一键配置</button>${opts.onQuick ? '<button class="alt" id="bzq">一键配置并开局</button>' : ''}<button class="go" id="bzgo" ${deck.length < DECK_SIZE || sent ? 'disabled' : ''}>${sent ? '已准备，等房主开局' : esc(opts.readyLabel || '开始对局')}</button></div></div>`, 'xwide');
    document.querySelector('#mcard').onclick = (e) => {
      const b = e.target.closest('button');
      if (b?.dataset.reg) { reg = b.dataset.reg; return draw(); }
      if (b?.id === 'bzauto') { auto(); return draw(); }
      if (b?.id === 'bzskill') { opts.toggleSkills(); return draw(); }
      if (b?.id === 'bzl') return opts.onLeave();
      if (b?.id === 'bzq') { auto(); X.SAVE.setDeck(deck); return opts.onQuick(deck, place, starsOf()); }
      if (b?.id === 'bzgo') { X.SAVE.setDeck(deck); sent = !!opts.stayAfterReady; if (sent) draw(); return opts.onReady(deck, { ...place }, starsOf()); }
      if (b?.dataset.slot) {
        const s = +b.dataset.slot;
        if (sel) { for (const k of Object.keys(place)) if (place[k] === sel) delete place[k]; place[s] = sel; sel = null; }
        else delete place[s];
        return draw();
      }
      const pc = e.target.closest('.pc[data-card]'); if (!pc) return;
      const id = pc.dataset.card;
      if (pc.dataset.deck) { if (sel === id) { deck = deck.filter((x) => x !== id); sel = null; } else sel = id; return draw(); }
      if (pc.dataset.pool) {
        if (deck.includes(id)) { sel = id; return draw(); }
        if (deck.length < DECK_SIZE) deck.push(id);
        else if (sel) { const k = deck.indexOf(sel); deck[k] = id; for (const s of Object.keys(place)) if (place[s] === sel) place[s] = id; }
        else { X.toast('牌组满了：先在中间点选一张要换下的牌'); return; }
        sel = id; return draw();
      }
    };
  };
  draw();
  return { refresh: () => { const st = document.querySelector('#bzst'); if (st && opts.status) st.innerHTML = opts.status(); }, redraw: () => { if (document.querySelector('#bzgo')) draw(); } };
}
