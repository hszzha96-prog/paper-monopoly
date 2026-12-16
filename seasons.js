// 旅拍大富翁 · 纸雕版 — seasons. Each season has a theme drawn from one roll of film, its own cards (cards.js, season:
// '<id>'), its own pack (cards.js PACKS[<id>]), a road of tiers paid in season stamps from matches, a frame for the board
// cards, and a reward for collecting the whole set. A new season is a new entry here, plus its cards and pack.
import { CARDS } from './cards.js';

export const SEASONS = [
  {
    id: 's1', no: 1, name: '湖光来信', en: 'Letters from Windermere', start: '2026-12-16', end: '2027-03-31',
    place: '英格兰 · 湖区 温德米尔', roll: '103-2 胶卷',
    blurb: '四月的温德米尔：船头的铁锚、湖面碎银、车厢里的格子光。这一季的 16 张卡都来自同一卷湖区胶片，只能从赛季包和赛季之路里拿到。',
    colors: { deep: '#24496b', lake: '#3d7aa6', paper: '#f3ead6', stamp: '#b8402f', gold: '#c99532' },
    cover: 's1_03', stampPhoto: 's1_08', pack: 's1', frame: 'f.s1', title: '湖上寄信人', setTitle: '湖光收藏家',
    stampName: '湖光邮戳',
    // season stamps needed for each tier (cumulative), and its reward
    tiers: [
      { at: 100, reward: { pack: 's1' } },
      { at: 200, reward: { coins: 120 } },
      { at: 320, reward: { pack: 's1' } },
      { at: 440, reward: { item: 'f.s1' } },
      { at: 580, reward: { pack: 'premium' } },
      { at: 720, reward: { pack: 's1' } },
      { at: 880, reward: { coins: 200 } },
      { at: 1040, reward: { pack: 's1', n: 2 } },
      { at: 1220, reward: { card: 'c101' } },
      { at: 1400, reward: { pack: 'premium' } },
      { at: 1600, reward: { pack: 's1', n: 2 } },
      { at: 1800, reward: { card: 'c91', title: '湖上寄信人' } },
    ],
    setReward: { coins: 500, title: '湖光收藏家' },
  },
];
export const PITY = 10;   // the 10th season pack in a row without a season legend brings one
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };   // the player's own date
export function currentSeason(d = today()) {
  return SEASONS.find((s) => s.start <= d && d <= s.end) || SEASONS.filter((s) => s.start <= d).pop() || SEASONS[0];
}
export const seasonById = (id) => SEASONS.find((s) => s.id === id);
export const seasonCards = (id) => CARDS.filter((c) => c.season === id);
export const isLive = (s, d = today()) => s.start <= d && d <= s.end;
export function daysLeft(s, d = new Date()) { return Math.max(0, Math.ceil((new Date(s.end + 'T23:59:59') - d) / 86400000)); }
// stamps for one match: a base for playing, more for placing higher, a bonus for winning, a little for skills played
export function seasonStamps({ rank, n, skills = 0 }) {
  return 30 + 15 * Math.max(0, n - 1 - rank) + (rank === 0 ? 20 : 0) + Math.min(15, skills * 2);
}
export function rewardText(r, items) {
  if (!r) return '';
  const parts = [];
  if (r.pack) parts.push(`${{ s1: '湖光来信赛季包', basic: '旅行明信片包', premium: '典藏相册包' }[r.pack] || '卡包'}${r.n > 1 ? ' ×' + r.n : ''}`);
  if (r.coins) parts.push(`${r.coins} 胶片`);
  if (r.item) parts.push(`卡框「${items(r.item)?.name || r.item}」`);
  if (r.card) parts.push(`指定卡「${CARDS.find((c) => c.id === r.card)?.name}」`);
  if (r.title) parts.push(`称号「${r.title}」`);
  return parts.join(' · ');
}
