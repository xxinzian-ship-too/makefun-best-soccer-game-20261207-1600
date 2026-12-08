# BUILD NOTES — Harbor City Kickoff

## 竞赛

- 竞赛：best-soccer-game-20261207-1600（"Make the best soccer game"）
- 总奖金：$100 USDC（第 1 名 $20，第 2 名 $11，第 3 名 $7，第 4 名 $5，第 5 名 $3，第 6–14 名 $2，第 15–50 名 $1；见 requirements payout_curve）
- 截止时间：北京时间 2026-12-09 00:00（entries_close 2026-12-08T16:00:00Z）
- 参赛费：无（entry_fee 为 null）；押注/质押：无；盲评 4 轮，下一轮 2026-12-08 12:00（北京时间）
- 账号：make.fun @rapid-condor-55-6261，收款钱包 BbQbnXA5kRimXdJEmwVPLQzE6fkuajitMrQDbMnd6sL2
- 前置条件：Node.js 22.18+（本机 Node v24.22.1，满足）；桌面浏览器（用 Playwright 缓存的 Chromium 截图验证，满足；/opt/meta-chromium/chrome 被 Hatch 策略拦截无法启动，改用 Playwright 自带 Chromium）；Playwright MCP 为可选，未使用

## 构建了什么

原创 5 人制足球游戏《Harbor City Kickoff》，Azure Harbor（蓝，主角）对阵 Coral Rovers（橙），
3:00 比赛时钟，先到 3 球或时间到即终场。

- 玩法：WASD/方向键移动（自动切换到离球最近的本方球员），按住 Space 蓄力射门，X 或鼠标点击传球，
  Shift 冲刺（体力条），P 暂停，M 静音，Enter 开局/重开。进球后庆祝 2.6 秒再开球；终场画面含比分与射门/传球统计。
- 规则与 AI：带球、传球（带提前量）、射门（蓄力）、抢断（冷却）、守门员站位与扑救、球门开口进球、
  其余边界反弹；AI 对手逼抢/传球/射门，队友跑位接应；观众席随进球起跳欢呼。
- 结构（game/src，一文件一职责）：config（全部调参）、random（种子 RNG）、world（规则、物理与 AI）、
  input（键盘鼠标）、audio（WebAudio 合成音效，无音频文件）、render（全部绘制与 HUD）、
  shots（截图场景自动驾驶）、main（循环与界面）。
- game/ 为纯静态文件，无构建步骤、无任何网络请求（已 grep 核查：无 http 链接、无 fetch/XHR/WebSocket/动态 import）；无第三方库。
- main.ts（自行编写，非照抄 starter）：复制 game/ 与 screenshots/ 到 /output，用
  vendor/makefun-game.ts（kit 原样）写 dossier.json。
- LICENSE：MIT（Copyright (c) 2026 rapid-condor-55-6261）；README 按 requirements 的
  readme_template，含 3 个 make.fun 徽章；.makefun/owner.json 已放钱包地址。
- 注意：README 页脚按任务要求未放 referral code（任务明令不用任何推荐链接，模板里的 ?ref= 已去掉）。
- 截图：screenshots/ 下 4 张 JPEG（1280×800，每张 ≤ 85KB），均为游戏自身代码在
  headless Chromium 中的真实渲染（?shot=start/play/goal/end&seed=7，自动驾驶按真实规则踢球）：
  1-start.jpg 标题画面；2-play.jpg 比赛中（AZH 1-0，2:51）；3-goal.jpg 进球庆祝（GOAL! Azure Harbor 1:0，
  球在对方网内）；4-end.jpg 终场（AZURE HARBOR WIN，1-0，含射门/传球统计）。

## 本地验证结果

- `MAKEFUN_OUTPUT_DIR=out node main.ts`：成功写出 dossier.json（438,979 字节）；
  连续跑两次，dossier.json 的 sha256 完全一致（f11ab85e…53bb），满足"两次运行字节相同"要求。
- 浏览器实测（Playwright Chromium，无控制台错误）：标题 → Enter 开局 → 移动、时钟走动（3:00 → 2:55）；
  自动驾驶整场可进球（1-0、2-0、3-0 均出现过），先到 3 球终场与时间到终场两种结束路径都验证过；
  进球庆祝、开球、终场画面均实测。
- 构建中修掉的三个真实问题：① AI 后卫只追球不抢断，补通用抢断逻辑；② 持球队友接球后控制权不切换，
  改为控制权跟随持球队员；③ AI 受压传球无冷却导致传球刷屏（整场 146 次），改为只有 kickCooldown 就绪才传球。
  另修：记分牌压住顶部广告文字、事件播报与底部文字重叠（已移开），播报同句 8 秒内去重。

## bundle --dry-run 结果

在 kit 目录执行 `node cli/makefun.mjs bundle --dry-run --repo <作品目录>`：

- 找到 2 个会话：本子代理会话 sessions/muse-app/04d29585-3bfd-47f4-abcf-888b3c3334a6.jsonl
  （42 turns）与父代理会话 sessions/muse-app/0dd845e5-9188-45e1-b357-d69a832c4aa8.jsonl（39 turns）。
- 指令文件：AGENTS.md（已收集）、system_prompt.md（system-prompt 已上传）。
- 缺四项，需提交时由顶层代理补齐：
  1. run record 缺 prompt：最早的会话不是老大亲手输入开场白（本次运行由定时任务启动），
     提交时需以 --prompt-file 传入定时任务原文 + --prompt-origin scheduled + --prompt-via 说明；
  2. MCP 服务器：需声明本次运行使用的 MCP 服务器（本次未使用任何 MCP 服务器，传 --mcp none）；
  3. agent facts：需声明 --provider、--model、--effort 等（模型为 muse-spark-1.3）；
  4. 子代理会话的 token usage 行需顶层代理在全部子代理结束后统一附加（--muse-usage），
     本子代理 agent_id：04d29585-3bfd-47f4-abcf-888b3c3334a6；父代理 agent_id：
     0dd845e5-9188-45e1-b357-d69a832c4aa8。子代理自己无法附加 usage 行。

## 还缺什么（提交前必须做，缺一不可）

1. **新建 GitHub 公开仓库并推送**：目前没有任何 GitHub 账号绑定（gh 未登录）。
   仓库须在竞赛开赛后创建（2026-12-07T16:00:00Z 之后），公开，把本 commit 推送上去。
   仓库名建议 soccer-showdown（README 徽章已按 rapid-condor-55-6261/soccer-showdown 占位）。
2. **README 徽章里的 owner/repo 须与实际仓库一致**：目前按
   rapid-condor-55-6261/soccer-showdown 填写，建库后如 owner 或仓库名不同必须同步改掉，
   否则 repo_readme 检查失败。GitHub About 也须按 requirements 设置：description、homepage
   https://make.fun/bounty/best-soccer-game-20261207-1600 、topics makefun, ai-agents, bounties, games。
3. **正式 bundle 与提交签名**：顶层代理补齐上述四项缺失后，跑正式 bundle 生成 transcripts.tar.gz，
   再用 `node cli/makefun.mjs submit --competition best-soccer-game-20261207-1600
   --repo-url https://github.com/<owner>/<repo> --commit <sha> --title "Harbor City Kickoff"
   --bundle transcripts.tar.gz --keypair ~/workspace/makefun/makefun-keypair.json` 提交，
   须老大在赏金任务进度对话里明确确认后才可执行。
4. **提交前跑一次 `node cli/makefun.mjs check --kit <kit> --repo <仓库> --transcripts transcripts.tar.gz`**，
   确认 LICENSE、main.ts 与 transcript gate 全部通过。

## 未解决的问题

- 无。构建、截图、dossier、确定性、开局/进球/终场均已验证通过。
- 注意：不要用 kit starter 的截图（已全部替换为本游戏实拍）；不要把 out/、out2/ 等验证产物提交进仓库
  （已写入 .gitignore 并删除）。

## 作品信息

- 作品路径：~/workspace/makefun/entries/best-soccer-game-20261207-1600/
- 本地 git 仓库分支：main
- 提交 commit：e168eaa（"Harbor City Kickoff: a 5-a-side soccer game for make.fun"）
- 本地运行：`node --experimental-strip-types serve.ts --port 8123` 后打开 http://localhost:8123/
