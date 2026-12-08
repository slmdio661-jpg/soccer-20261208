[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/slmdio661-jpg/soccer-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/slmdio661-jpg/soccer-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# 灯光球场五人制：红坊 vs 蓝巷

一座中国城中村夜色里的灯光笼式五人制足球场，晚上八点准时开波。玩家操控**红坊队（红金战袍）**，迎战**蓝巷队（蓝白战袍）**，每队 5 名球员（1 名门将 + 4 名场上球员），在暖黄探照灯、握手楼剪影、晾衣绳与街边夜市烟火气的环绕下，踢完一场快节奏、重组织、有收束的街头五人制夜赛。

游戏为纯离线单页 HTML5 Canvas 作品，零外部网络请求、零外部素材与字体依赖，音效通过浏览器内置 Web Audio API 实时程序化合成，并通过固定种子（`?seed=1`）确保可复现运行与截图渲染。

---

## 操作方式

| 操作 | 键盘 / 鼠标 | 说明 |
| --- | --- | --- |
| 移动 | `W` `A` `S` `D` 或方向键 | 操控当前选中球员在球场内跑位与带球 |
| 冲刺 | 按住 `Shift` | 加速突破或回防，持续消耗体能条 |
| 瞄准方向 | 移动鼠标 | 实时指示传球、直塞与射门的瞄准方向 |
| 地滚传球 | 鼠标左键 / `J` / `Space` | 向瞄准方向或接应队友送出地滚短传 |
| 穿透直塞 | 鼠标右键 / `K` / `E` | 提前量直塞，配合插上队友撕开防线 |
| 蓄力射门 | 长按射门键 / `L` / `F` | 蓄力控制球速与起球高度，松开打门 |
| 切换球员 | `Q` | 迅速切换到最接近球路或有利位置的队友 |
| 身体拼抢 | `T` | 贴身断球与对抗，带冷却时间与碰撞反馈 |
| 暂停 / 继续 | `P` | 暂停或恢复比赛进程 |
| 开球 / 再来一局 | `Enter` / `Space` | 开球开赛，终场结算后快速开启下一局 |

---

## 核心机制与设计

### 1. 体力管理与组织传切
- 每名场上球员拥有独立体能条：长按冲刺会高速消耗体能，体能跌破阈值后移动变慢、传射发软，无法靠单人盲目追球取胜。
- 队友 AI 会主动拉开纵深并寻找接应空档，对手 AI 则会协同逼抢与封堵传球路线；连续传切配合可显著提升进攻效率，并伴随清晰的传球轨迹线与跑动残影反馈。

### 2. 3D 弧线射门与门将扑救
- 足球物理包含三维坐标 `(x, y, z)`、重力、地面滚动阻尼、空气阻力、铁笼围网反弹与马格努斯弧线偏移。
- 蓄力射门会让皮球带起弧线腾空飞向球门，球影随高度动态分离缩放，高速球配高对比拖尾保证清晰可见；双方门将具备门线站位、预判与飞身侧扑机制。

### 3. 完整赛制与终场结算
- 常规赛分为上下半场（每半场 120 秒），顶部转播级记分牌与倒计时时钟全程清晰可见（红坊比分 – 蓝巷比分 + 上下半场时钟）。
- 常规时间战平后自动进入**金球加时**（先进球者直接制胜）或决出最终胜负；终场哨响后呈现完整赛后结算，包含最终比分、胜负横幅、进球者与助攻记录、用时统计及本场最佳球员（MVP），并可一键再来一局。

### 4. 城中村灯光笼式球场与观众互动
- 场地四周以铁笼围网、球场广告围挡、四角探照灯柱、看台观众席、握手楼夜窗、晾衣绳与夜市摊位构成原创中文街头视觉氛围。
- 球场分区划线（中圈、罚球区、点球点、球门网深）与红蓝双队球衣形成高对比度识别；皮球过线破门瞬间，球网震颤、观众席集体起浪欢呼、记分牌翻分并弹出热烈的街头解说播报。

---

## 项目结构

项目采用“一事一文件”的清晰模块化结构，所有源码均位于仓库根目录及 `game/` 下：

```text
.
├── main.ts                  # Node 22 确定性打包入口：拷贝 game/ 与 screenshots/ 并生成 dossier.json
├── serve.ts                 # 本地 127.0.0.1 静态预览服务器（支持 --port 参数）
├── shots.json               # 4 张展示截图的场景定义（固定 seed=1）
├── LICENSE                  # MIT 开源许可证（SPDX-License-Identifier: MIT）
├── README.md                # 项目说明文档
├── screenshots/             # 1280×720 无后期直出展示截图（开球、组织进攻、射门瞬间、终场结算）
├── vendor/
│   └── makefun-game.ts      # make.fun 官方打包契约模块（原样保留）
└── game/
    ├── index.html           # 离线单页入口与 1280×720 Canvas 舞台
    ├── styles.css           # 居中自适应画布样式
    └── src/
        ├── config.js        # 球场几何、物理调优、赛制规则与红坊/蓝巷五人阵容配置
        ├── random.js        # Mulberry32 + FNV-1a 可复现伪随机数发生器
        ├── audio.js         # Web Audio 程序化哨声、触球、门柱与欢呼音效引擎
        ├── input.js         # 键盘与鼠标瞄准/蓄力输入采样
        ├── physics.js       # 3D 足球运动、弧线、弹跳、铁笼反弹与球门过线判定
        ├── ai.js            # 队友跑位接应、对手协同逼抢与门将站位扑救 AI
        ├── match.js         # 比赛状态机、传射拼抢动作、体能消耗、进球统计与 MVP 计算
        ├── environment.js   # 城中村握手楼天际线、夜市摊位、晾衣绳、灯光柱与铁笼围网渲染
        ├── pitch.js         # 笼式球场草皮条纹、分区划线、围挡与 3D 球门网渲染
        ├── entities.js      # 红蓝双队球员、门将扑救姿态、球衣号码、体能条与 3D 足球渲染
        ├── crowd.js         # 观众席站立/起浪欢呼、粒子特效与街头解说横幅渲染
        ├── hud.js           # 转播记分牌、上下半场时钟、底部战术条与终场 MVP 结算面板
        ├── renderer.js      # 多层画布主合成管线
        ├── shots.js         # 固定种子（?shot=...&seed=1）展示场景状态构建
        └── main.js          # 主循环、固定步长更新、渲染调度与开球/终场流程控制
```

---

## 本地运行与打包

需要 Node.js 22 或更高版本（无需 `npm install` 或任何第三方依赖）。

### 启动本地预览服务

```bash
node serve.ts
# 或指定自定义端口
node serve.ts --port 18089
```

启动后在浏览器打开 `http://127.0.0.1:8080/`（或对应端口）即可开始比赛；也可通过 `?shot=kickoff&seed=1`、`?shot=buildup&seed=1`、`?shot=shot&seed=1`、`?shot=fulltime&seed=1` 直接预览四个标准场景。

### 确定性打包

```bash
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

打包脚本会将 `game/` 与 `screenshots/` 按稳定字典序复制到输出目录，并生成确定性字节一致的 `out/dossier.json`。

---

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
