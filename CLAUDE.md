# CLAUDE.md

只放每個 session 都需要的事實。進度、各 Epic 細節、規格都在各自的文件裡，用到再讀，不要抄進這裡。

## 基本規則

- 回覆與計畫一律用**繁體中文（台灣用語）**；指令、API、CLI、IDE 名稱保持原文。
- **不要自動 commit**，由 Rex 自己 commit。
- **所有實作由 `plan/` 驅動**：改程式碼前後都要同步對應的 Epic 文件與 `plan/backlog.md`。狀態符號與目錄慣例見 [plan/README.md](plan/README.md)（來源是 skill `project-structure`）。
- `spec/` 是實作的唯一契約，改動要架構師（海圖 Chart）定案。
- `npm run dev`、`npm start` 是長跑指令，不要在前景執行；驗證指令分開跑、各自看 exit code。

## 專案是什麼

部署在 Rex 本機、同事從公司區網連進來玩的簡易遊戲平台。首頁是不偽裝的紙張質感 UI（輸入暱稱、選介面風格），進遊戲後套上偽裝殼層，上班偷玩不被發現。不需帳號、沒有資料庫，狀態全在 server 記憶體。

| 遊戲 | 目錄 | 偽裝 | 規格 |
|---|---|---|---|
| 我畫你猜 | `draw-guess/` | VS Code、PowerPoint、Google Meet、Excel 四選一 | `spec/overview.md`、`spec/architecture.md` |
| 繪圖比賽 | `draw-contest/` | PowerPoint | `spec/draw-contest/` |
| 猜歌 | `song-guess/` | Google Meet | `spec/song-guess/` |

- `server/`：Node ＋ Socket.IO，房間、回合、筆跡中繼、裁判，並提供三款遊戲的靜態檔。
- `shared/`：前後端共用的事件契約、常數、純函式，沒有執行期相依。
- `user/mock/`：假 Ollama、假 iTunes，供協定測試與離線開發。`user/protocol/`：協定測試，只依 spec 打 Socket，每檔用全新 server 與隔離埠。
- `other/`：事務長維護的 AI 代理遊玩技能，不是產品程式碼。

**進度**：Epic 1–22 除下列外都已完成，總覽見 [plan/backlog.md](plan/backlog.md)。
- Epic 8 語音輸入 ⏸：區網 http 下瀏覽器不開放麥克風。
- Epic 9 Docker 部署 🔄：工程與驗收完成，等 Rex 在新電腦實機部署。
- code review 第二批 18 項未排，見 `plan/code-review-2026-11.md`。

## 技術棧與限制

- 後端：Node、TypeScript `~6.0`、Express 5、Socket.IO 4；開發用 `tsx`，打包用 `tsup`。
- 前端：React 19、Vite 8、TypeScript、Tailwind v4、Zustand、ESLint 10。
- 測試：Vitest `^4`。**不可升到 5**，Node 25 不支援。
- server／shared 沒有 lint。

## 指令

一律在專案根目錄執行（npm workspaces，五個 workspace：shared、server、draw-guess、draw-contest、song-guess）：

```bash
npm install
npm run dev          # server :7180（只當 proxy 目標）＋ 三個 Vite（:80 我畫你猜、:7181 繪圖比賽、:7182 猜歌），開到 http://localhost/
npm run build        # 三個客戶端的 dist/ ＋ server/dist/index.js
npm start            # 正式：node server/dist/index.js，PORT 預設 80、HOST 預設 0.0.0.0
npm run typecheck    # 五個 workspace 的 tsc --noEmit
npm test             # Vitest，五個 workspace
npm run lint         # 三個客戶端
npm run tunnel       # Cloudflare 快速通道指向 :80（需 brew install cloudflared）；備用，等於對全網公開
docker compose up -d --build   # 換電腦部署；HOST_PORT、PUBLIC_URL 可寫在 .env
```

- 驗證或測試時用 `PORT=3100 npm start` 這類埠，**避開 80、7180、7181、7182**（Rex 可能正在用）。
- 環境變數：`PORT`、`HOST`、`PUBLIC_URL`；繪圖比賽 `JUDGE`（預設 `ollama`，連不上自動退回隨機；測試用 `JUDGE=random`）、`COMMENT`（`off` 關掉 AI 評語）、`OLLAMA_URL`；猜歌 `ITUNES_URL`、`ITUNES_RSS_URL`、`ITUNES_COUNTRY`（測試時指向 `user/mock/`）。
- 端點：`/` 遊戲清單、`/draw-guess/`、`/draw-contest/`、`/song-guess/`、`/healthz` 回 `{"ok":true}`。
- 區網分享：`npm start` 的 log 會印出 `http://192.168.x.x/`；macOS 一般使用者即可綁 80，不需 sudo。細節見 `spec/architecture.md` §3。

## 改畫面前

- **先讀 [DESIGN.md](DESIGN.md)**：色碼一律用 token，不得寫死；新主題只加 token 覆寫與殼層，不動功能元件。章節：vscode §3–§5、ppt §13、首頁 §14、meet §15、說明 §16、excel §17。
- **改畫面文字、無障礙標籤、殼層、畫布指標處理、滑桿換算或常數前**，先跑 `grep -n "UI-DEP\|CONST-DEP\|BUG-DEP" other/skills/MAINTENANCE.md`。事務長（Purser）的 AI 代理遊玩技能依賴這些字串與行為，動到要知會事務長。
- 設計新畫面可用 skill `ui-ux-pro-max`，搭配 DESIGN.md。

## 團隊分工

- 多 session 的身分與職責在 [.claude/team/ROSTER.md](.claude/team/ROSTER.md)，查詢與登記用 `/team-identity`。
- 子代理沒有 session 身分；派工 prompt 要註明不得登記名冊、不得跨 session 傳訊。
- 驗收：實作子代理回報完成後，架構師派 [`acceptance-reviewer`](.claude/agents/acceptance-reviewer.md) 子代理獨立驗收（四項指令、契約比對、協定測試、瀏覽器實測），架構師依報告定案並回寫文件，不親自驗收。
- plan／spec 裡的舵手、龍骨、羅盤、帆是 2026-10-10 移除的舊 session，屬歷史紀錄，不改。
