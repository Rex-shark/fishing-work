# 技能維護紀錄（繪圖比賽）

給維護技能的人看的，玩遊戲的 agent 不需要讀，安裝到別的專案時也不會帶過去。維護者：事務長（Purser）。

涵蓋 `play-draw-contest`（含 `scripts/draw-helper.js` 與 `references/manual-ui.md`）與 `set-draw-contest-topic`。

## 依賴清單

技能與輔助腳本依賴 draw-contest 簡報殼層的下列畫面文字、無障礙標籤、行為與常數。遊戲改了其中任何一項，就要回來更新對應的檔案。搜尋方式：

```bash
grep -n "UI-DEP\|CONST-DEP\|BUG-DEP" other/skills/MAINTENANCE.md
```

- UI-DEP 首頁：「繪圖比賽」「暱稱」「介面風格」「簡報」「進入遊戲」「這個暱稱已經有人使用」「此暱稱已在其他分頁或連線重新加入」；`input[name="nickname"]` 與它所在的 form；錯誤訊息是 `[role="alert"]`
- UI-DEP 殼層：「備忘稿」「備忘稿：」「註解」「新增註解…」「聊天輸入」「聊天訊息」「玩家清單」「投影片瀏覽」「繪圖」「說明」「已連線」；分頁標題「簡報1 - PowerPoint」、作畫中前綴「● 」；窄視窗收合玩家清單的按鈕「投影片 n / n，顯示投影片縮圖（玩家清單）」；空白投影片「按一下以新增標題」「按一下以新增副標題」
- UI-DEP 聊天室：`[aria-label="聊天訊息"] > li[data-kind="chat"|"system"]`；玩家訊息的暱稱在 `div > span:not([aria-hidden])`、時間在 `time`、內文在 `p`；輸入框 `[aria-label="聊天輸入"]` 與它所在的 form（送出走 form 的 submit）；系統訊息「X 加入」「X 出題「…」，開始作畫」「揭曉：第一名 X（N 分）」「X 取消出題」「X 出題逾時」「出題者 X 離開」；Epic 20 像不像比賽的開始訊息「X 出題「…」（像不像比賽：照著參考圖畫）」（`topics()` 與 `status().mimic` 依此判斷）
- UI-DEP 出題入口：按鈕的 aria-label 以「：我出題」結尾（簡報殼層是「從目前投影片開始：我出題」）；人數不足時沒有這顆按鈕，改顯示「等待其他玩家加入（1/2）」；錯誤訊息「目前已有回合進行中」「至少要 2 位在線玩家才能開始」
- UI-DEP 出題對話框：`[role="dialog"]`，標題「輸入標題」；輸入框 `[role="dialog"] input` 與它所在的 form；按鈕「確定」「取消」；字數與倒數「0/20 · 01:00」；錯誤 `[role="dialog"] [role="alert"]`「題目需為 1～20 個字，不可含控制字元，也不能只有空白」；Epic 20 起多「參考圖（選填）」區（拖曳區、「選擇圖片」、選後縮圖＋「移除參考圖」），題目輸入框是 `<input type="text">`、參考圖是 `<input type="file">`，腳本用 `[role="dialog"] input:not([type="file"]):not([type="hidden"])` 取題目框（海圖已寫進 spec 當約束，水手長改動會先知會）；檔案欄位 `input[type="file"][aria-label="參考圖"]`；拖曳區「把圖片拖到這裡，或」、轉檔中「正在處理圖片…」、移除鈕可見字「移除」（aria-label「移除參考圖」）、預覽 alt「參考圖預覽」；錯誤「請選擇圖片檔（PNG、JPEG、WebP 或 GIF）」「無法讀取這張圖片，請換一張」「圖片轉檔失敗，請換一張」「圖片太大，請換一張」（技能目前不上傳參考圖，這些只供日後參考）
- UI-DEP 回合狀態列：等待中「上一回合：—」或「上一回合：{題目}　第一名：X（n 分）」、出題「（X ）正在輸入標題… mm:ss」、作畫「作畫中 mm:ss」「標題：」「本回合旁觀：」「已儲存 n/m」、評分「正在評分 n/m…」、揭曉「{題目}　第一名：X（n 分）」或「{題目}　沒有人交卷」（題目後是全形空白 U+3000；隨機評分加「（隨機評分）」）；各段是 `[aria-label="備忘稿"] [role="status"]` 的直接子元素。`status()` 以第一段的句型判斷階段、以全形空白切出題目；Epic 20 像不像比賽揭曉時題目後加「（像不像）」（`lastTopic` 會去掉）；歷史回看的備忘稿列不加「（像不像）」
- UI-DEP 畫布：canvas 的 aria-label「畫布」「畫布（已鎖定）」；「已儲存，等待其他人…」；畫布接受 pointerId 1 的 pointerdown／pointermove／pointerup；Epic 20 像不像比賽作畫中的參考圖面板 `section[aria-label="參考圖"]`，內有「放大參考圖」「收合參考圖」按鈕，收合後只剩「展開參考圖」按鈕（收合後 section 仍在，只剩「展開參考圖」一顆按鈕；放大中按鈕「縮小參考圖」；圖未到顯示「載入中」——海圖 2026-10-26 依實作確認）；`status().mimic` 先看這個 section
- UI-DEP 工具列：「選擇顏色（目前 #RRGGBB）」「顏色 #RRGGBB（色名）」「顏色面板」「色相」「飽和度與明度」「粗細」「更多畫筆設定」「把背景設為目前顏色」「橡皮擦」「復原」「清空畫布」；粗細滑桿、色相條、飽和度明度方塊都是「點哪裡就是哪個值」的線性對應；Epic 22（2026-12-03 海圖知會，同日 commit d71221e 後核對通過）：點色塊會在下方展開浮動「色階列」（portal 到 body，`role="radiogroup"`、aria-label「{組名}色階」，5 格 radio 的 aria-label 同為「顏色 #RRGGBB（色名）」），下一次色階列外的 pointerdown 或 Esc 關閉。腳本取 `[role="radio"][aria-label^="顏色 #…"]` 的第一個＝色塊本身（色階列在 body 尾端），點色塊仍立即選到基本色，不改；對畫布的合成 pointerdown 會順便關掉色階列，且事件直接送到畫布元素、不受浮層遮擋
- UI-DEP 交卷：「完成」「儲存投影片？」「儲存」
- UI-DEP 揭曉：`ol[aria-label="投影片瀏覽"]`；`button[data-reveal]` 的 aria-label「第 N 名 暱稱，X 分（，隨機評分）（，你）（，ミオ：評語）（放大）」；`[data-reveal-comment="pending"|"text"]`；評語前綴「ミオ」、產生中「ミオ：正在寫評語」（評審名稱原為「メスガキ」；2026-10-21 Rex 選定「ミオ」、海圖知會，plan/contest-commentary.md Phase 6）、卡片評語不截斷；Epic 20 像不像比賽第一格是參考圖卡：按鈕帶 `data-reveal-reference`（不帶 `data-reveal`）、aria-label「參考圖（放大）」、放大中「參考圖（回到全部）」，無名次分數；`results()` 只留以「第 N 名」開頭的卡（海圖 2026-10-26 定案，design §3、plan 決策 12）
- UI-DEP 行為：choosing 階段不顯示揭曉畫廊；評語比分數晚到，第一名那句通常最晚、最壞約兩次評語時間，單張逾時 30 秒，所以「正在寫評語」最久約 60 秒（Epic 15 Phase 5，水手長 2026-10-13 知會；技能據此把等評語的上限定在約 100 秒）；單張評語失敗時那張沒有評語行；第一名那句不保證是稱讚；按下出題按鈕後對話框要等伺服器回應才出現；題目送出失敗後焦點留在輸入框、原內容保留；加入房間不換頁（在首頁裝的腳本會留著）
- CONST-DEP：DRAW_SECONDS 120、CHOOSING_SECONDS 60、SUBMIT_GRACE_SECONDS 5、RECONNECT_GRACE_SECONDS 15、MIN_PLAYERS 2、NICKNAME_MAX 12、TOPIC_MAX 20、CHAT_MAX 200、CANVAS_LOGICAL 1280×720、PALETTE 十色、BRUSH 1–64 預設 4、粗細滑桿鍵盤步進 1／8、色相 0–360、飽和度與明度 0–100
- BUG-DEP：（目前沒有）

## 改了 draw-helper.js 之後

1. 重新產生壓縮版（在 fishing-work 專案根目錄；結尾的分號要拿掉，agent 才能把內容包進 `() => { return (…) }`）：

   ```bash
   node_modules/.bin/esbuild other/skills/play-draw-contest/scripts/draw-helper.js --minify --charset=utf8 | sed -e '$ s/;$//' > other/skills/play-draw-contest/scripts/draw-helper.min.js
   ```

2. 重新安裝到用得到的專案（見 `other/README.md`）。

## 驗證方式

- 隔離的測試伺服器（不碰 :80）：`HOST=127.0.0.1 PORT=3191 JUDGE=random COMMENT=off node server/dist/index.js`，兩個分頁各加入一位玩家跑完一回合。
- 用真正的 Playwright MCP 驗證：`npx -y @playwright/mcp@latest --headless --isolated`，以 `browser_run_code_unsafe` 的 `page.addScriptTag({ path })` 載入壓縮版，再用 `browser_evaluate` 呼叫 `dc.*`。

## 沿革

- 2026-10-12：建立兩份技能；子代理實戰兩回合（第一回合兩個同模型；第二回合 opus／sonnet／haiku）後修訂；對上海圖當日通知的兩次畫面改動（出題對話框失焦修正、揭曉列帶題目與評語不截斷）。
- 2026-10-13：水手長知會 Epic 15 Phase 5（第一名評語可能更晚、單張逾時 30 秒），技能加上等評語的上限。
- 2026-10-13：子代理連玩兩回合無誤。整理：流程改以腳本函式為主（新增 `join`／`say`／`volunteer`／`setTopic`／`cancelTopic`），手動操作移到 `references/manual-ui.md`，依賴清單從 SKILL.md 檔頭移到本檔。以 Playwright MCP 1.64（無頭）對建置版實測整回合通過。安裝到 pi-agent 專案。
- 2026-10-21：Rex 反映不同 agent、不同場次出的題目都一樣（實測都照出題技能難度表裡的例子出）。拿掉技能文件裡當題目建議的具體詞，改由腳本 `dc.suggestTopics(level, n)` 從內建題庫（簡單 60、中等 55、困難 40）隨機給候選並排除已出過的；題庫在 draw-helper.js 的 `TOPIC_BANK`。
- 2026-10-21：ollama-agent 實戰回報（Claude Code ＋ Ollama 雲端模型 ＋ 有視窗的 Playwright MCP，多個終端機同時玩）：截圖一直逾時、39 步作畫耗 86 秒、出題者把 `volunteer` 與 `setTopic` 分兩次呼叫而逾時。原因是視窗被遮住時 Chrome 停止繪製並把計時器拉長到 1 秒以上（無頭模式實測不受影響）。腳本改用 MessageChannel 讓出執行權、MutationObserver 等待狀況成立，不再依賴短間隔計時器（17 步 34 毫秒）；技能改為作畫一次送完、截圖不能用就畫完直接交、出題四步放同一次呼叫。
- 2026-10-26：海圖預告 Epic 20「像不像比賽」（出題附參考圖，評分比相似度）。腳本先做相容：題目輸入框排除檔案欄位、`results()` 略過參考圖卡、`topics()`／`status().mimic` 認新的開始訊息、`lastTopic` 去掉「（像不像）」；技能補上像不像回合要照參考圖畫、出題時參考圖區不理會。依規格預先改的；海圖同日確認實作 DOM 與決策 12 一致（參考圖卡帶 `data-reveal-reference` 不帶 `data-reveal`、面板 `section[aria-label="參考圖"]` 收合後仍在），驗收通過、commit 17e8c35 後，事務長以 Playwright MCP（無頭）對建置版跑一局像不像比賽核對通過：題目框選擇器避開檔案欄位、面板收合後 section 仍在且 mimic 為 true（出題者與背景分頁的參賽者皆是）、揭曉第一格只帶 `data-reveal-reference`、`results()` 只回名次卡、開始訊息與「（像不像）」都被正確解析。
- 2026-11-23：四模型陪 Rex 玩兩回合（Haiku 加入時被 Claude Code 自動模式擋下、未參加）。Opus 回報回合中途加入時是旁觀者，照文件的 `waitFor('drawing')` 會立刻回來、等不到下一回合；腳本新增 `dc.waitForMyTurn(seconds)`（作畫中且 canDraw 才算），技能第 2 步改用它並寫明旁觀不算回合；另補「腳本沒貼完整」的排錯。
- 2026-12-03：海圖預告 Epic 22「色塊色階」，評估腳本不必改（見 UI-DEP 工具列）。commit d71221e 後以 Playwright MCP（無頭）對建置版核對通過：8 步多色作畫（連續兩次同一色塊、沿用上一步顏色、自訂色、背景色、畫布最上緣）逐點取樣顏色正確（自訂色 #8B4513 經顏色面板得 #8C4614，屬既有誤差）；作畫後色階列已關；手動點色塊會展開「藍色階」5 格，選擇器第一個仍是工具列色塊，對畫布畫一筆即關閉。
