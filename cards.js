// 旅拍大富翁 · 纸雕版 — the photo card pool. Every card is one of the owner's own photographs (照片档案库).
// A card does two jobs in a match: placed on the map it becomes a property (rarity raises its rent), and in the
// hand it is a one-use skill, the skill set by the card's region.
// To add photos later: put the image in photos/<id>.jpg and thumbs/<id>.jpg (see tools note in the project doc),
// then add a line here.

export const RARITY = [
  { k: 'N', name: '普通', color: '#b9ab8e', rent: 1.0, dup: 10 },
  { k: 'R', name: '稀有', color: '#3f7f86', rent: 1.1, dup: 25 },
  { k: 'SR', name: '史诗', color: '#7d6aa0', rent: 1.25, dup: 60 },
  { k: 'SSR', name: '传说', color: '#c99532', rent: 1.5, dup: 150 },
];
// one skill per region; v[rarity] is its strength, stars (copies) add 25 % each
export const REGIONS = {
  road: { name: '乡间公路', color: '#8f9d62', skill: '顺风车', v: [1, 2, 3, 4], desc: (v) => `这次掷骰后多走 ${v} 格。` },
  town: { name: '春日小镇', color: '#c9788a', skill: '花期市集', v: [60, 90, 130, 200], desc: (v) => `马上从银行收 ¥${v}。` },
  coast: { name: '白崖海岸', color: '#4f8f96', skill: '海风', v: [0, 30, 60, 100], desc: (v) => `被海风吹到前方最近的交通线${v ? `，并收 ¥${v}` : ''}。` },
  liverpool: { name: '利物浦码头', color: '#b0553a', skill: '码头收租', v: [1.5, 2, 2.5, 3], desc: (v) => `下一次别人付你租金时，按 ${v} 倍付。` },
  lakes: { name: '湖区', color: '#5d7f9a', skill: '蒸汽小火车', v: [0, 30, 60, 100], desc: (v) => `开到前方第一块没人买的地产${v ? `，并收 ¥${v}` : ''}。`,
    // in an S1 season match the lakes skill charters the steam train round the lake
    s1: { skill: '包车', desc: (v) => `环湖小火车马上开到你面前，载你和沿途的人开到下一站，这一趟车票 50 归你${v ? `，另收 ${v}` : ''}。` } },
  valley: { name: '山谷小径', color: '#7d6aa0', skill: '露营', v: [0.5, 0.3, 0, 0], desc: (v) => (v ? `下一次你付租金时只付 ${Math.round(v * 100)}%。` : '下一次你付租金时免付。') },
  chongqing: { name: '山城轨道', color: '#d3a03a', skill: '轻轨穿楼', v: [1, 1, 2, 2], desc: (v) => `在你集齐的整组上免费盖 ${v} 栋房；没有整组就收 ¥100。` },
  jialing: { name: '嘉陵江岸', color: '#3f7d66', skill: '火锅局', v: [20, 30, 50, 80], desc: (v) => `其他玩家每人付你 ¥${v}。` },
  london: { name: '伦敦', color: '#2f4a78', skill: '双层巴士', v: [0, 0, 50, 100], desc: (v) => `这一回合走完后再掷一次${v ? `，并收 ¥${v}` : ''}。` },
  scotland: { name: '苏格兰', color: '#8a6a52', skill: '古堡', v: [0, 30, 60, 100], desc: (v) => `拿一张免冲洗券${v ? `，并收 ¥${v}` : ''}。` },
};
// r: 0 N · 1 R · 2 SR · 3 SSR
export const CARDS = [
  ['c01', 'g1a', '直路穿过田野', 'road', 0], ['c02', 'g1b', '公路转进树林', 'road', 0], ['c03', 'g2a', '花枝越过石墙', 'town', 1], ['c04', 'g2b', '石拱门里的春绿', 'town', 0],
  ['c05', 'g2c', '花冠下的小径', 'town', 1], ['c06', 'g3a', '坡顶的灯塔', 'coast', 1], ['c07', 'g3b', '海湾托起白崖', 'coast', 2], ['c08', 'g3c', '白崖尽头的人', 'coast', 3],
  ['c09', 'g4a', '栏杆外的暮色', 'liverpool', 1], ['c10', 'g4b', '路灯通向水边', 'liverpool', 1], ['c11', 'g4c', '码头的三种轮廓', 'liverpool', 2], ['c12', 'g5a', '木台远眺山谷', 'valley', 1],
  ['c13', 'g5b', '紫花沿着小路开', 'valley', 0], ['c14', 'g5c', '石径通向尖顶小屋', 'valley', 2], ['c15', 'g6a', '站台的两重框', 'chongqing', 1], ['c16', 'g6b', '站台尽头的楼房', 'chongqing', 1],
  ['c17', 'g6c', '列车穿楼的一瞬', 'chongqing', 2], ['c18', 'g7a', '红门外的江水', 'jialing', 1], ['c19', 'g7b', '黄檐下的嘉陵江', 'jialing', 0], ['c20', 'g7c', '隔窗望向江桥', 'jialing', 3],
  ['c21', 'g8a', '塔桥', 'london', 2], ['c22', 'g8b', '大本钟入夜', 'london', 3], ['c23', 'r1', '利物浦观光巴士', 'liverpool', 0], ['c24', 'r2', '湖区蒸汽小火车', 'lakes', 1],
  ['c25', 'r3', '湖上游船', 'lakes', 0], ['c26', 'r4', '伦敦双层巴士', 'london', 1], ['c27', 'u1', '电话亭透出夕光', 'coast', 1], ['c28', 'u2', '黄伞下的茶座', 'jialing', 0],
  ['c29', 'go', '花树与等候的人', 'town', 2], ['c30', 'jail', '风铃铺旁的石阶', 'chongqing', 3], ['c31', 'park', '夜色旋转木马', 'liverpool', 1], ['c32', 'gojail', '圆形阅览室', 'london', 1],
  ['c33', 'ch1', '前爪扬起的沙', 'coast', 1], ['c34', 'ch2', '码头的夜灯', 'liverpool', 0], ['c35', 'cc1', '伞缝里的茶桌', 'jialing', 0], ['c36', 'cc2', '树影穿过伞面', 'jialing', 0],
  ['c37', 'tax1', '湖畔售票亭', 'lakes', 0], ['c38', 'tax2', '一锅两色', 'chongqing', 1],
  ['c39', 'k01', '白屋前的转弯', 'road', 1], ['c40', 'k02', '红车入弯', 'road', 1], ['c41', 'k03', '弯道后的村庄', 'road', 0], ['c42', 'k04', '教堂前的横街', 'road', 0],
  ['c43', 'k05', '远处的石塔', 'town', 0], ['c44', 'k06', '树荫尽头的春天', 'town', 1], ['c45', 'k07', '石屋之间的绿地', 'town', 0], ['c46', 'k08', '绿篱间的白房子', 'town', 0],
  ['c47', 'k09', '树梢间的高塔', 'liverpool', 0], ['c48', 'k10', '蓝天下的崖线', 'coast', 0], ['c49', 'k11', '草坡弯向海岬', 'coast', 1], ['c50', 'k12', '沿弯道走到海边', 'coast', 0],
  ['c51', 'k13', '绳栏尽头是海', 'coast', 0], ['c52', 'k14', '钟楼前的过街人', 'coast', 0], ['c53', 'k15', '黄昏留在草地上', 'coast', 1], ['c54', 'k16', '广场入夜之前', 'liverpool', 0],
  ['c55', 'k17', '弧线尽头的车灯', 'liverpool', 1], ['c56', 'k18', '经过旋转木马', 'liverpool', 0], ['c57', 'k19', '人潮走进双楼之间', 'chongqing', 0], ['c58', 'k20', '枝叶间的玻璃楼', 'chongqing', 0],
  ['c59', 'k21', '轨道向右转', 'chongqing', 1], ['c60', 'k22', '枇杷园的夜宴', 'chongqing', 2], ['c61', 'k23', '灯火落在江面', 'jialing', 1], ['c62', 'k24', '茶室门前的白衣人', 'jialing', 0],
  ['c63', 'k25', '喷泉前的博物馆', 'liverpool', 1], ['c64', 'k26', '灯串下的电视塔', 'liverpool', 0], ['c65', 'k27', '码头的救生圈', 'liverpool', 2], ['c66', 'k28', '海湾边的白屋', 'scotland', 1],
  ['c67', 'k29', '白墙小镇的坡街', 'scotland', 0], ['c68', 'k30', '紫色退潮的海湾', 'scotland', 2], ['c69', 'k31', '酒厂的红门', 'scotland', 1], ['c70', 'k32', '海边的城堡废墟', 'scotland', 1],
  ['c71', 'k33', '古堡与枯树', 'scotland', 0], ['c72', 'k34', '黄昏的老球场', 'scotland', 2], ['c73', 'k35', '一枝樱花', 'town', 2], ['c74', 'k36', '春天的温室', 'town', 1],
  ['c75', 'k37', '石头老城的大教堂', 'scotland', 3], ['c76', 'k38', '石头老城的弯街', 'scotland', 1], ['c77', 'k39', '博物馆的中庭', 'scotland', 1], ['c78', 'k40', '绿谷里的树', 'valley', 0],
  ['c79', 'k41', '坡上的羊群', 'valley', 1], ['c80', 'k42', '枯树下的小路', 'valley', 2], ['c81', 'k43', '山谷里的水库', 'valley', 1], ['c82', 'k44', '塔桥上的人流', 'london', 0],
  ['c83', 'k45', '碎片大厦与游船', 'london', 1], ['c84', 'k46', '白天的伦敦眼', 'london', 0], ['c85', 'k47', '威斯敏斯特桥', 'london', 0], ['c86', 'k48', '大本钟下的街口', 'london', 0],
  ['c87', 'k49', '入夜的伦敦眼', 'london', 2],
  // ---- S1 · 湖光来信 (season cards: only in the season pack and on the season road) ----
  ['c88', 's1_01', '湖面碎银', 'lakes', 0, 's1'], ['c89', 's1_02', '白帆擦过船舷', 'lakes', 2, 's1'], ['c90', 's1_03', '远山落进湖心', 'lakes', 1, 's1'], ['c91', 's1_04', '船头的铁锚', 'lakes', 3, 's1'],
  ['c92', 's1_05', '驾驶舱里的温德米尔', 'lakes', 1, 's1'], ['c93', 's1_06', '木头渡轮靠岸', 'lakes', 1, 's1'], ['c94', 's1_07', '栈桥边的绿色小艇', 'lakes', 2, 's1'], ['c95', 's1_08', '蒸汽机车进站', 'lakes', 3, 's1'],
  ['c96', 's1_09', '车厢里的格子光', 'lakes', 2, 's1'], ['c97', 's1_10', '芦苇边的小湖', 'valley', 0, 's1'], ['c98', 's1_11', '湖边的老橡树', 'valley', 1, 's1'], ['c99', 's1_12', '一串皮划艇', 'lakes', 0, 's1'],
  ['c100', 's1_13', '鲍内斯码头', 'lakes', 1, 's1'], ['c101', 's1_14', '木兰压过石墙', 'town', 2, 's1'], ['c102', 's1_15', '湖心的小艇', 'lakes', 0, 's1'], ['c103', 's1_16', '舷窗里的春林', 'lakes', 0, 's1'],
].map(([id, photo, name, region, r, season = null]) => ({ id, photo, name, region, r, season }));
export const CARD = Object.fromEntries(CARDS.map((c) => [c.id, c]));
export const STARTER_CARDS = ['c01', 'c02', 'c04', 'c13', 'c19', 'c23', 'c25', 'c28', 'c35', 'c36', 'c37', 'c03', 'c09', 'c15'];
// the original album on the 22 property squares, used for squares no player fills
export const DEFAULT_ON = { 1: 'c01', 3: 'c02', 6: 'c03', 8: 'c04', 9: 'c05', 11: 'c06', 13: 'c07', 14: 'c08', 16: 'c09', 18: 'c10', 19: 'c11', 21: 'c12', 23: 'c13', 24: 'c14', 26: 'c15', 27: 'c16', 29: 'c17', 31: 'c18', 32: 'c19', 34: 'c20', 37: 'c21', 39: 'c22' };
export const PROP_SLOTS = Object.keys(DEFAULT_ON).map(Number);
export const DECK_SIZE = 8;
export const stars = (count) => (count >= 4 ? 3 : count >= 2 ? 2 : 1);
export const skillValue = (card, st = 1) => { const R = REGIONS[card.region], v = R.v[card.r]; return card.region === 'road' ? v + (st >= 3 ? 1 : 0) : card.region === 'liverpool' || card.region === 'valley' || card.region === 'chongqing' ? v : Math.round(v * (1 + 0.25 * (st - 1))); };
export const skillOf = (card, mode = null) => { const R = REGIONS[card.region]; return mode && R[mode] ? { ...R, ...R[mode] } : R; };
export const skillText = (card, st = 1, mode = null) => skillOf(card, mode).desc(skillValue(card, st));

export const PACKS = {
  basic: { name: '旅行明信片包', price: 150, n: 5, odds: [0.7, 0.24, 0.05, 0.01], floor: 1, color: '#b8402f', desc: '5 张，至少 1 张稀有。' },
  premium: { name: '典藏相册包', price: 400, n: 5, odds: [0.4, 0.42, 0.14, 0.04], floor: 2, color: '#2f4a78', desc: '5 张，至少 1 张史诗。' },
  s1: { name: '湖光来信', price: 300, n: 5, odds: [0.45, 0.38, 0.14, 0.03], floor: 1, color: '#2f5f8a', season: 's1', seasonMin: 2, desc: '5 张，至少 2 张赛季卡、1 张稀有；连开 10 包必出赛季传说。' },
};
// pity: true forces one season legend into this pack
export function rollPack(kind, rnd = Math.random, pity = false) {   // -> card ids
  const P = PACKS[kind], out = [];
  const pickR = () => { let x = rnd(), r = 0; for (; r < 3; r++) { if (x < P.odds[r]) break; x -= P.odds[r]; } return r; };
  for (let k = 0; k < P.n; k++) out.push(pickR());
  if (Math.max(...out) < P.floor) out[Math.floor(rnd() * P.n)] = P.floor;
  const fromSeason = out.map((_, k) => !!P.season && (k < P.seasonMin || rnd() < 0.45));
  if (pity && P.season) { out[0] = 3; fromSeason[0] = true; }
  return out.map((r, k) => {
    let pool = CARDS.filter((c) => c.r === r && (fromSeason[k] ? c.season === P.season : !c.season));
    if (!pool.length) pool = CARDS.filter((c) => c.r === r && !c.season);
    return pool[Math.floor(rnd() * pool.length)].id;
  });
}
// the squares each player fills: interleaved over the board so everyone gets cheap and dear ones
export function allot(n) {
  const q = Math.min(DECK_SIZE, Math.floor(PROP_SLOTS.length / n)), m = q * n, own = {};
  for (let j = 0; j < m; j++) own[PROP_SLOTS[Math.floor(j * PROP_SLOTS.length / m)]] = j % n;
  return own;   // slot -> player index (slots missing here keep the album photo)
}
// auto: the best 8 (rarity, stars, then a spread of regions) and the rarest on the dearest squares
export function autoDeck(collection) {   // collection: { id: count }
  const ids = Object.keys(collection).filter((id) => CARD[id] && collection[id] > 0);
  ids.sort((a, b) => CARD[b].r - CARD[a].r || stars(collection[b]) - stars(collection[a]) || a.localeCompare(b));
  const deck = [], seen = {};
  for (const id of ids) { const g = CARD[id].region; if ((seen[g] || 0) < 2) { deck.push(id); seen[g] = (seen[g] || 0) + 1; } if (deck.length >= DECK_SIZE) break; }
  for (const id of ids) { if (deck.length >= DECK_SIZE) break; if (!deck.includes(id)) deck.push(id); }
  return deck;
}
export function autoPlace(deck, mySlots) {   // -> { slot: cardId }; dearest slots get the rarest cards
  const slots = [...mySlots].sort((a, b) => b - a), cards = [...deck].sort((a, b) => CARD[b].r - CARD[a].r);
  const out = {}; slots.forEach((s, k) => { if (cards[k]) out[s] = cards[k]; }); return out;
}
export function aiDeck(rnd = Math.random) {   // computer players: a fair random hand, mostly common and rare
  const deck = []; while (deck.length < DECK_SIZE) { const r = rnd() < 0.55 ? 0 : rnd() < 0.85 ? 1 : 2, pool = CARDS.filter((c) => c.r === r && !c.season), id = pool[Math.floor(rnd() * pool.length)].id; if (!deck.includes(id)) deck.push(id); }
  return deck;
}
