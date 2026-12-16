// 旅拍大富翁 · 纸雕版 — board data. Every photo is the player's own (照片档案库, Obsidian).
// PAPER SPEC
// BRIEF    a property-trading board game (classic rules) whose 40 squares are the owner's own travel photographs:
//          English country roads and spring villages, the white chalk coast, Liverpool's docks, a valley garden,
//          Chongqing's monorail and the Jialing river, London. Mood: warm film, a holiday album opened on the table.
// SUBJECT  a pop-up travel album: each square raises a printed photo card on a hinge; the districts behind each side
//          are the places themselves in paper (fields, cliffs and a lighthouse, brick docks, pines and tents, tower
//          blocks and a monorail, a river with yellow umbrellas, a clock tower). The eye goes to the token and its card.
// STOCK    warm cream cardstock, quiet fibre; photos laminated into a cream mat
// PALETTE  ground #d7ceb7/#cdc6ac oat · lead Leica red #b8402f · accents sea teal #4f8f96, mustard #d3a03a ·
//          ink #3a2a20 · cream #efe5cf · shadow leak #9a5a30 · haze #d9c7a2
// LIGHT    warm key #ffdcb2 from the left, 50 deg up; frontal fill 0.27; amber shadows; dusk and night moods with lamps
// LENS     fov 26, pitch 47, dist 66 following the token; sharp band ~40 %, blur 18 px; foreground ring blurred
// GROUND   oat washes; the board printed as torn cream tiles with colour bands; a lane round the inside; sea, river
// LAYOUT   the track itself is the leading line; four districts in the middle, one per side, each behind its squares
// MOTION   cards rise in flat-stack order at the start; a purchase folds the card and lifts it again with a pennant;
//          a mortgage folds it flat; houses pop up as box folds; tokens hop square to square
// LIFE     petals over the spring side, gulls over the coast, leaves drifting
// TYPES    photo cards (layered print), crosses (trees, pines, umbrellas), box folds (cottages, houses), prism folds
//          (warehouses, tower blocks, clock tower, lighthouse, pavilion), stacks (cliffs, hills), drawn pieces (props)
// SOUND    soft paper flaps (the kit), nothing else
// BANNED   look.md section 12; no third-party marks; no copied board text

export const GROUPS = {
  g1: { name: '乡间公路', color: '#8f9d62', house: 50 },
  g2: { name: '春日小镇', color: '#c9788a', house: 50 },
  g3: { name: '白崖海岸', color: '#4f8f96', house: 100 },
  g4: { name: '利物浦码头', color: '#b0553a', house: 100 },
  g5: { name: '山谷小径', color: '#7d6aa0', house: 150 },
  g6: { name: '山城轨道', color: '#d3a03a', house: 150 },
  g7: { name: '嘉陵江岸', color: '#3f7d66', house: 200 },
  g8: { name: '伦敦', color: '#2f4a78', house: 200 },
};

// type: go | prop | rail | util | chest | chance | tax | jail | park | gojail
export const TILES = [
  { type: 'go', name: '出发', sub: '花树与等候的人', photo: 'go' },
  { type: 'prop', g: 'g1', name: '直路穿过田野', sub: '乡间公路', photo: 'g1a', price: 60, rent: [2, 10, 30, 90, 160, 250] },
  { type: 'chest', name: '冲印盒', sub: '抽一张冲印卡', photo: 'cc1' },
  { type: 'prop', g: 'g1', name: '公路转进树林', sub: '乡间公路', photo: 'g1b', price: 60, rent: [4, 20, 60, 180, 320, 450] },
  { type: 'tax', name: '售票亭', sub: '买船票 付 200', photo: 'tax1', amount: 200 },
  { type: 'rail', name: '利物浦观光巴士', sub: '交通', photo: 'r1', price: 200 },
  { type: 'prop', g: 'g2', name: '花枝越过石墙', sub: '春日小镇', photo: 'g2a', price: 100, rent: [6, 30, 90, 270, 400, 550] },
  { type: 'chance', name: '那一刻', sub: '抽一张瞬间卡', photo: 'ch1' },
  { type: 'prop', g: 'g2', name: '石拱门里的春绿', sub: '春日小镇', photo: 'g2b', price: 100, rent: [6, 30, 90, 270, 400, 550] },
  { type: 'prop', g: 'g2', name: '花冠下的小径', sub: '春日小镇', photo: 'g2c', price: 120, rent: [8, 40, 100, 300, 450, 600] },
  { type: 'jail', name: '暗房', sub: '只是路过 / 冲洗中', photo: 'jail' },
  { type: 'prop', g: 'g3', name: '坡顶的灯塔', sub: '白崖海岸', photo: 'g3a', price: 140, rent: [10, 50, 150, 450, 625, 750] },
  { type: 'util', name: '红色电话亭', sub: '公共设施', photo: 'u1', price: 150 },
  { type: 'prop', g: 'g3', name: '海湾托起白崖', sub: '白崖海岸', photo: 'g3b', price: 140, rent: [10, 50, 150, 450, 625, 750] },
  { type: 'prop', g: 'g3', name: '白崖尽头的人', sub: '白崖海岸', photo: 'g3c', price: 160, rent: [12, 60, 180, 500, 700, 900] },
  { type: 'rail', name: '湖区蒸汽小火车', sub: '交通', photo: 'r2', price: 200 },
  { type: 'prop', g: 'g4', name: '栏杆外的暮色', sub: '利物浦码头', photo: 'g4a', price: 180, rent: [14, 70, 200, 550, 750, 950] },
  { type: 'chest', name: '冲印盒', sub: '抽一张冲印卡', photo: 'cc2' },
  { type: 'prop', g: 'g4', name: '路灯通向水边', sub: '利物浦码头', photo: 'g4b', price: 180, rent: [14, 70, 200, 550, 750, 950] },
  { type: 'prop', g: 'g4', name: '码头的三种轮廓', sub: '利物浦码头', photo: 'g4c', price: 200, rent: [16, 80, 220, 600, 800, 1000] },
  { type: 'park', name: '夜色旋转木马', sub: '歇一歇', photo: 'park' },
  { type: 'prop', g: 'g5', name: '木台远眺山谷', sub: '山谷小径', photo: 'g5a', price: 220, rent: [18, 90, 250, 700, 875, 1050] },
  { type: 'chance', name: '那一刻', sub: '抽一张瞬间卡', photo: 'ch2' },
  { type: 'prop', g: 'g5', name: '紫花沿着小路开', sub: '山谷小径', photo: 'g5b', price: 220, rent: [18, 90, 250, 700, 875, 1050] },
  { type: 'prop', g: 'g5', name: '石径通向尖顶小屋', sub: '山谷小径', photo: 'g5c', price: 240, rent: [20, 100, 300, 750, 925, 1100] },
  { type: 'rail', name: '湖上游船', sub: '交通', photo: 'r3', price: 200 },
  { type: 'prop', g: 'g6', name: '站台的两重框', sub: '山城轨道', photo: 'g6a', price: 260, rent: [22, 110, 330, 800, 975, 1150] },
  { type: 'prop', g: 'g6', name: '站台尽头的楼房', sub: '山城轨道', photo: 'g6b', price: 260, rent: [22, 110, 330, 800, 975, 1150] },
  { type: 'util', name: '黄伞茶水铺', sub: '公共设施', photo: 'u2', price: 150 },
  { type: 'prop', g: 'g6', name: '列车穿楼的一瞬', sub: '山城轨道', photo: 'g6c', price: 280, rent: [24, 120, 360, 850, 1025, 1200] },
  { type: 'gojail', name: '去暗房', sub: '直接进暗房', photo: 'gojail' },
  { type: 'prop', g: 'g7', name: '红门外的江水', sub: '嘉陵江岸', photo: 'g7a', price: 300, rent: [26, 130, 390, 900, 1100, 1275] },
  { type: 'prop', g: 'g7', name: '黄檐下的嘉陵江', sub: '嘉陵江岸', photo: 'g7b', price: 300, rent: [26, 130, 390, 900, 1100, 1275] },
  { type: 'chest', name: '冲印盒', sub: '抽一张冲印卡', photo: 'cc1' },
  { type: 'prop', g: 'g7', name: '隔窗望向江桥', sub: '嘉陵江岸', photo: 'g7c', price: 320, rent: [28, 150, 450, 1000, 1200, 1400] },
  { type: 'rail', name: '伦敦双层巴士', sub: '交通', photo: 'r4', price: 200 },
  { type: 'chance', name: '那一刻', sub: '抽一张瞬间卡', photo: 'ch1' },
  { type: 'prop', g: 'g8', name: '塔桥', sub: '伦敦', photo: 'g8a', price: 350, rent: [35, 175, 500, 1100, 1300, 1500] },
  { type: 'tax', name: '火锅账单', sub: '一锅两色 付 100', photo: 'tax2', amount: 100 },
  { type: 'prop', g: 'g8', name: '大本钟入夜', sub: '伦敦', photo: 'g8b', price: 400, rent: [50, 200, 600, 1400, 1700, 2000] },
];

// 那一刻 (chance) and 冲印盒 (community chest): the classic card effects, written for this album
export const CHANCE = [
  { t: '光线正好，回到「出发」取景，领 200', a: 'goto', to: 0 },
  { t: '坐双层巴士直奔「大本钟入夜」', a: 'goto', to: 39 },
  { t: '前往「石径通向尖顶小屋」，经过出发领 200', a: 'goto', to: 24 },
  { t: '前往「坡顶的灯塔」，经过出发领 200', a: 'goto', to: 11 },
  { t: '赶最近的交通线：若有主人，付双倍车费', a: 'nearRail' },
  { t: '赶最近的交通线：若有主人，付双倍车费', a: 'nearRail' },
  { t: '去最近的公共设施：若有主人，按点数付 10 倍', a: 'nearUtil' },
  { t: '照片被杂志选用，稿费 50', a: 'money', v: 50 },
  { t: '免冲洗券：可留着，用来离开暗房', a: 'free' },
  { t: '回头再拍一张：后退 3 格', a: 'back', v: 3 },
  { t: '胶卷不小心曝光，直接进暗房', a: 'jail' },
  { t: '相机保养：每栋房子 25，每家酒店 100', a: 'repair', h: 25, H: 100 },
  { t: '镜头起雾，清洁费 15', a: 'money', v: -15 },
  { t: '坐上「利物浦观光巴士」，经过出发领 200', a: 'goto', to: 5 },
  { t: '请大家吃火锅：付给每位玩家 50', a: 'payEach', v: 50 },
  { t: '投稿获奖，奖金 150', a: 'money', v: 150 },
];
export const CHEST = [
  { t: '回到「出发」，领 200', a: 'goto', to: 0 },
  { t: '冲印店找错钱，多给你 200', a: 'money', v: 200 },
  { t: '换新胶卷，付 50', a: 'money', v: -50 },
  { t: '卖出一组明信片，收 50', a: 'money', v: 50 },
  { t: '免冲洗券：可留着，用来离开暗房', a: 'free' },
  { t: '底片拿错了，直接进暗房', a: 'jail' },
  { t: '旅行基金到账，收 100', a: 'money', v: 100 },
  { t: '退回多交的器材税，收 20', a: 'money', v: 20 },
  { t: '今天生日，每位玩家送你 10', a: 'collectEach', v: 10 },
  { t: '一张老照片被人收藏，收 100', a: 'money', v: 100 },
  { t: '暗房设备维修，付 100', a: 'money', v: -100 },
  { t: '摄影课学费，付 50', a: 'money', v: -50 },
  { t: '帮朋友拍照，收 25', a: 'money', v: 25 },
  { t: '相册重新装裱：每栋房子 40，每家酒店 115', a: 'repair', h: 40, H: 115 },
  { t: '街拍入选小展，收 10', a: 'money', v: 10 },
  { t: '收到一台旧相机，转手收 100', a: 'money', v: 100 },
];

export const TOKENS = [
  { id: 'camera', name: '小相机', color: '#b8402f' },
  { id: 'bus', name: '双层巴士', color: '#3f7f86' },
  { id: 'dog', name: '柴犬', color: '#d3a03a' },
  { id: 'cup', name: '茶杯', color: '#7d6aa0' },
];

// ---- v2: seats, shop, growth road ------------------------------------------------------------------------------------
export const SEAT_COLORS = ['#b8402f', '#3f7f86', '#d3a03a', '#7d6aa0'];
export const STARTER = ['t.camera', 't.bus', 't.dog', 't.cup', 'f.cream', 'b.oat', 'w.petals', 'm.day'];
// cat: token | frame | board | weather | landmark | light. price in 胶片 (film rolls). lvl: level needed to buy.
export const ITEMS = [
  { id: 't.camera', cat: 'token', name: '小相机', art: 'camera', price: 0, desc: '一台旁轴小相机，镜头是青色的。' },
  { id: 't.bus', cat: 'token', name: '双层巴士', art: 'bus', price: 0, desc: '利物浦街头那辆红色观光巴士。' },
  { id: 't.dog', cat: 'token', name: '柴犬', art: 'dog', price: 0, desc: '沙滩上扬起前爪的那只。' },
  { id: 't.cup', cat: 'token', name: '茶杯', art: 'cup', price: 0, desc: '黄伞下茶座里的一杯茶。' },
  { id: 't.sheep', cat: 'token', name: '小羊', art: 'sheep', price: 100, desc: '英国乡间路边的一只羊。' },
  { id: 't.boat', cat: 'token', name: '小帆船', art: 'boat', price: 120, desc: '白崖海湾里的一条帆船。' },
  { id: 't.tent', cat: 'token', name: '帐篷', art: 'tent', price: 140, lvl: 2, desc: '山谷营地松枝下的那顶。' },
  { id: 't.booth', cat: 'token', name: '电话亭', art: 'booth', price: 160, lvl: 3, desc: '透出夕光的红色电话亭。' },
  { id: 't.lighthouse', cat: 'token', name: '灯塔', art: 'lighthouse', price: 180, lvl: 4, desc: '坡顶上那座红白灯塔。' },
  { id: 't.umbrella', cat: 'token', name: '黄伞', art: 'umbrella', price: 180, lvl: 5, desc: '嘉陵江边茶座的大黄伞。' },
  { id: 't.train', cat: 'token', name: '小火车', art: 'train', price: 240, lvl: 6, desc: '湖区的红色蒸汽小火车。' },
  { id: 't.balloon', cat: 'token', name: '热气球', art: 'balloon', price: 300, lvl: 8, desc: '飘在相册上空的纸热气球。' },
  { id: 'f.cream', cat: 'frame', name: '奶油卡', price: 0, desc: '奶油色卡纸，顶上一条色带写地名。' },
  { id: 'f.kraft', cat: 'frame', name: '牛皮纸', price: 150, desc: '粗纤维的牛皮纸卡，旧旅行社的票根感。' },
  { id: 'f.polaroid', cat: 'frame', name: '拍立得', price: 220, lvl: 2, desc: '白边宽底，顶上贴一条和纸胶带。' },
  { id: 'f.film', cat: 'frame', name: '胶片齿孔', price: 280, lvl: 4, desc: '黑色胶片底，两边一排齿孔。' },
  { id: 'f.stamp', cat: 'frame', name: '邮票齿边', price: 320, lvl: 6, desc: '一圈邮票齿孔，左上角印着面值。' },
  { id: 'f.s1', cat: 'frame', name: '湖光邮戳', price: 0, season: 's1', desc: 'S1 赛季限定：红蓝航空信封边，角上盖一枚温德米尔邮戳。赛季之路第 4 档领取。' },
  { id: 'b.oat', cat: 'board', name: '燕麦纸', price: 0, desc: '暖白燕麦纸印的棋盘。' },
  { id: 'b.blossom', cat: 'board', name: '樱花纸', price: 220, lvl: 2, desc: '带一点粉的春天纸。' },
  { id: 'b.cyan', cat: 'board', name: '蓝晒纸', price: 260, lvl: 3, desc: '像蓝晒照片一样的冷蓝棋盘。' },
  { id: 'b.night', cat: 'board', name: '夜航纸', price: 340, lvl: 7, desc: '深蓝的夜航纸，格子上印奶油色的字。' },
  { id: 'w.petals', cat: 'weather', name: '落樱', price: 0, desc: '春日小镇飘过来的花瓣。' },
  { id: 'w.snow', cat: 'weather', name: '初雪', price: 150, lvl: 2, desc: '纸剪的雪花慢慢落下。' },
  { id: 'w.leaves', cat: 'weather', name: '秋叶', price: 150, lvl: 3, desc: '橙红的纸叶子随风飘。' },
  { id: 'w.fireflies', cat: 'weather', name: '萤火', price: 200, lvl: 5, desc: '入夜后草地上的点点萤火。' },
  { id: 'm.day', cat: 'light', name: '白天', price: 0, mood: 'day', desc: '暖白的日光。' },
  { id: 'm.golden', cat: 'light', name: '黄昏', price: 120, mood: 'golden', desc: '低低的金色斜阳，影子拉长。' },
  { id: 'm.night', cat: 'light', name: '夜晚', price: 200, lvl: 4, mood: 'night', desc: '月光和亮起的窗。' },
  { id: 'l.balloon', cat: 'landmark', name: '热气球', price: 260, lvl: 3, desc: '在棋盘正中升起一只纸热气球。' },
  { id: 'l.bridge', cat: 'landmark', name: '塔桥', price: 320, lvl: 5, desc: '伦敦街区立起一座纸塔桥。' },
  { id: 'l.monorail', cat: 'landmark', name: '轻轨穿楼', price: 320, lvl: 6, desc: '山城街区：一列轻轨从楼里穿过去。' },
];
export const CATS = [['token', '棋子'], ['frame', '照片卡框'], ['board', '棋盘纸'], ['weather', '天气'], ['light', '光线'], ['landmark', '地标']];
export const item = (id) => ITEMS.find((x) => x.id === id);

// the growth road: one stop per level, a place from the album, and what you pick up there
export const ROAD = [
  { lv: 1, place: '出发', reward: null },
  { lv: 2, place: '直路穿过田野', reward: { coins: 60 } },
  { lv: 3, place: '花枝越过石墙', reward: { item: 't.boat' } },
  { lv: 4, place: '坡顶的灯塔', reward: { pack: 'basic' } },
  { lv: 5, place: '海湾托起白崖', reward: { item: 'f.kraft' } },
  { lv: 6, place: '栏杆外的暮色', reward: { coins: 120 } },
  { lv: 7, place: '码头的三种轮廓', reward: { item: 'w.snow' } },
  { lv: 8, place: '夜色旋转木马', reward: { pack: 'basic' } },
  { lv: 9, place: '木台远眺山谷', reward: { item: 'm.golden' } },
  { lv: 10, place: '石径通向尖顶小屋', reward: { item: 'l.balloon' } },
  { lv: 11, place: '站台的两重框', reward: { coins: 180 } },
  { lv: 12, place: '列车穿楼的一瞬', reward: { item: 'b.blossom' } },
  { lv: 13, place: '黄伞茶水铺', reward: { pack: 'premium' } },
  { lv: 14, place: '红门外的江水', reward: { item: 't.lighthouse' } },
  { lv: 15, place: '隔窗望向江桥', reward: { item: 'f.film' } },
  { lv: 16, place: '湖上游船', reward: { coins: 250 } },
  { lv: 17, place: '伦敦双层巴士', reward: { item: 'w.fireflies' } },
  { lv: 18, place: '塔桥', reward: { pack: 'premium' } },
  { lv: 19, place: '大本钟入夜', reward: { item: 'l.bridge' } },
  { lv: 20, place: '纸上旅人', reward: { item: 'b.night', title: '纸上旅人' } },
];
export const xpNeed = (lv) => 160 + 60 * (lv - 1);
export const MAX_LV = ROAD.length;
// match settlement: film rolls and experience from the final standing and how the game went
export function settle({ rank, n, stats, online = false, turns = 0 }) {
  const place = [80, 45, 25, 15][rank] ?? 10, xpPlace = [120, 70, 40, 25][rank] ?? 20;
  const lines = [['到场', 30], [`第 ${rank + 1} 名`, place]];
  const rent = Math.min(40, Math.floor((stats.rentGot || 0) / 100) * 2); if (rent) lines.push(['收租', rent]);
  if (stats.sets) lines.push([`集齐 ${stats.sets} 组`, stats.sets * 10]);
  if (stats.built) lines.push([`盖了 ${stats.built} 栋`, Math.min(30, stats.built * 2)]);
  if (online && rank === 0 && n > 1) lines.push(['联机获胜', 20]);
  const coins = lines.reduce((s, l) => s + l[1], 0);
  const xp = 60 + xpPlace + Math.min(60, turns * 2);
  return { coins, xp, lines };
}
