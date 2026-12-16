# 旅拍大富翁 · 纸雕版

一个立体纸雕风格的地产交易棋盘游戏，棋盘上的每一格、每一张卡都是我自己旅行时拍的照片。

- 当前版本：**v3.2.2 · 赛季 S1「湖光来信」**（更新记录见 [CHANGELOG.md](CHANGELOG.md)）
- 在 Claude 里玩（账户存档 + 联机房间）：https://claude.ai/artifact/XrtrXS1H4XUei2ByqFEPSA
- 不用登录直接玩：https://hszzha96-prog.github.io/paper-monopoly/

## 怎么玩
1. 大厅点「一键配置并开局」，马上和两位电脑开打；或者「开个对战房间」自己排座位，开局前布阵。
2. 布阵：选 8 张照片卡组成牌组，把几张摆到自己颜色的格子上。摆上去的卡稀有度越高，这块地租金越高；自己买下自己摆的卡，租金再 ×1.2。
3. 对局里：掷骰、买地、收租、盖房、交易。轮到自己、掷骰之前可以打出一张技能卡。房间里可以「一键禁用技能」，玩纯大富翁规则。
4. 结束后拿胶片和经验：去商店买卡包、棋子、卡框、棋盘纸、天气、地标，沿成长之路升级。

## 赛季
每个赛季在 `seasons.js` 里一条：主题、日期、赛季包、12 档赛季之路、集齐奖励。赛季卡写在 `cards.js` 里，最后一列标赛季编号（如 `'s1'`），赛季包写在 `cards.js` 的 `PACKS` 里。开新赛季 = 加一条赛季、一组赛季卡和一个赛季包。

- 每个赛季两周（14 天），一个接一个。
- 第 6 个赛季开始后可以安排往期赛季返场：在那个赛季的 `reruns` 里加 `{ start, end }`。返场期间赛季包重新上架，玩家的邮戳和赛季之路接着上次的进度。

- **S1 湖光来信**（2026.12.16 — 2026.12.29）：英格兰湖区温德米尔，16 张赛季卡来自 103-2 胶卷。

## 发新版本
改完代码后把 `index.html` 里所有 `?v=` 版本号一起改掉（importmap 和最后的 script 标签），在 `CHANGELOG.md` 记一条，推送到 main，再发一个同名 Release。

## 两个版本的区别
| | Claude 里 | GitHub Pages |
|---|---|---|
| 要不要登录 | 要登录 Claude | 不用，打开网址就玩 |
| 存档 | 同步到 Claude 账户 | 存在当前浏览器（换设备、清缓存会丢） |
| 和电脑 / 本机朋友对战 | ✓ | ✓ |
| 联机房间 | ✓ | ✗（页面会提示联机不可用） |

## 补充照片卡
1. 照片放进 `photos/<编号>.jpg`（长边约 560px），缩略图放进 `thumbs/<编号>.jpg`（220×170）。
2. 在 `cards.js` 的 `CARDS` 里加一行：`['c88', '<编号>', '卡名', '地区', 稀有度]`，地区是 `road town coast liverpool lakes valley chongqing jialing london scotland` 之一，稀有度 0 普通 · 1 稀有 · 2 史诗 · 3 传说。

## 本地运行
```bash
python3 -m http.server 8000
# 打开 http://localhost:8000
```
需要支持 WebGL 的浏览器。

## 文件
- `index.html` 页面与样式 · `game.js` 大厅、房间、对局界面 · `engine.js` 规则与电脑 AI · `world.js` 纸雕棋盘
- `cards.js` 卡池、技能、卡包 · `cardsui.js` 卡面、拆包、卡册、布阵 · `data.js` 棋盘格、事件卡、商店、成长之路
- `profile.js` 存档 · `net.js` 联机房间 · `harness.js` + `lib/` 纸雕渲染工具包

## 版权
- 照片：© 作者本人，保留所有权利，不随代码授权。
- `harness.js` 与 `lib/` 来自 [xikhar/papercraft](https://github.com/xikhar/papercraft)，MIT 许可，见 `lib/LICENSE.txt`。
- three.js 与思源宋体从 CDN 加载。
