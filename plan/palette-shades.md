# Epic 22：色塊色階（點色塊展開同色系 5 個深淺）

> 兩款畫畫遊戲（我畫你猜、繪圖比賽）的 10 個預設色塊，點下去除了選到該色，還在色塊下方展開一列 5 個同色系的深淺色可再選；快速可選的顏色由 10 個變 50 個。顏色面板（Epic 11，任意色）保留不動。

**狀態**：✅
**起訖**：2026-12-03 ~ 2026-12-03
**負責**：Rex × 海圖（Chart，架構師）；實作派水手長（Bosun）；事務長（Purser）核對技能

---

## 需求（Rex 2026-12-03）

「有畫畫功能的遊戲目前預設顏色太少了。點顏色按鈕後會有個下拉介面，出現 3～5 種類似顏色不同明暗度的。例如點紅色出現粉紅、洋紅、深紅；點白色出現白、米白、淡灰。」

## 設計決策

- 決策 1：**點色塊＝立即選該色塊的基本色，同時在色塊下方展開「色階列」**（5 個同色系色，含基本色）。點色階 → 選該色並關閉；再點同一色塊、按 Esc、點色階列以外的地方（含畫布）→ 關閉。原因：只想要基本色的人仍是一次點擊（現況不退步），要深淺的人多一次點擊；事務長的 AI 遊玩技能以「點色塊選色」運作，行為相容。
- 決策 2：**每組 5 色**，由淺到深排列，組內必含原 `PALETTE` 的基本色。新常數 `PALETTE_SHADES`（兩款 `constants.ts` 各一份，逐字相同），型別 `readonly (readonly [string, string, string, string, string])[]`，索引與 `PALETTE` 對齊。中文色名 `PALETTE_SHADE_NAMES`（同形狀）放客戶端 `features/canvas/brush.ts`，與既有 `PALETTE_NAMES` 並列（色名是畫面文字，不進 shared）。`PALETTE` 與 `PALETTE_NAMES`（白、黑、膚色、灰、紅、橘、黃、綠、藍、紫）**不變**：基本色在色階列裡沿用既有色名，所以下表粗體格的名稱以 `PALETTE_NAMES` 為準（膚色組的基本色叫「膚色」、其右一格改叫「暖膚」；橘組叫「橘」；黃組叫「黃」）；組名＝`PALETTE_NAMES`。

  | 組（基本色） | 色階（淺 → 深；**粗體**＝基本色） |
  |---|---|
  | 白 | **`#FFFFFF` 白**、`#F5F5F5` 雪白、`#FFF8E1` 米白、`#FFECB3` 奶油、`#E0E0E0` 淡灰 |
  | 黑 | `#424242` 深灰、`#263238` 藍黑、`#3E2723` 深咖啡、`#212121` 墨黑、**`#000000` 黑** |
  | 膚色 | **`#FFECEA` 膚色**、`#FFDBAC` 暖膚、`#F1C27D` 小麥、`#C68642` 古銅、`#8D5524` 深褐 |
  | 灰 | `#CFD8DC` 淺藍灰、`#BDBDBD` 淺灰、**`#9E9E9E` 灰**、`#757575` 中灰、`#607D8B` 藍灰 |
  | 紅 | `#FFC1CC` 粉紅、**`#F44747` 紅**、`#E91E63` 洋紅、`#C62828` 深紅、`#7F1D1D` 暗紅 |
  | 橘 | `#FFD8A8` 淺橘、`#FFB347` 杏橘、**`#FF8C00` 橘**、`#E65100` 深橘、`#8B4513` 咖啡 |
  | 黃 | `#FFF9C4` 淡黃、`#FFEB3B` 檸檬黃、**`#FFD700` 黃**、`#FBC02D` 芥黃、`#B8860B` 暗金 |
  | 綠 | `#C8E6C9` 淡綠、`#8BC34A` 草綠、**`#6A9955` 綠**、`#2E7D32` 深綠、`#1B5E20` 墨綠 |
  | 藍 | `#BBDEFB` 淡藍、`#4FC3F7` 天藍、**`#569CD6` 藍**、`#1565C0` 深藍、`#0D2B6B` 海軍藍 |
  | 紫 | `#E1BEE7` 淡紫、**`#C586C0` 紫**、`#9C27B0` 紫羅蘭、`#6A1B9A` 深紫、`#4A148C` 暗紫 |

  色值是資料常數（同 `PALETTE`，不是主題 token）；Rex 目視後若要調只改這張表與常數。
- 決策 3：**色階列外觀**（DESIGN §6 新增一列）：浮動面板，樣式同顏色面板（底 `--bg-quickinput`、1px `--border`、圓角 3px、`--quickinput-shadow`、portal 到 body、共用 `useFloatingPanel` 的定位與關閉）；內距 6px、5 個 20×20px 色塊橫排、間距 4px、每個 1px `--border` 外框；目前筆色所在的那格加 2px `--border-focus` 外框；定位在被點色塊的正下方、靠左對齊，超出視窗右緣時向左收。色塊右下角加 4px 的小三角記號（`--fg-muted`）表示可展開。
- 決策 4：**選取狀態**：目前筆色等於某組任一色階時，該組色塊顯示選取外框並 `aria-checked="true"`（現況只在等於基本色時）；色塊的填色永遠是基本色（不跟著上次選的色階變）。「目前顏色」鈕照舊顯示實際筆色。
- 決策 5：**無障礙與鍵盤**：色塊維持 `role="radio"`、aria-label「顏色 #RRGGBB（色名）」不變，加 `aria-haspopup="true"`、`aria-expanded`。色階列 `role="radiogroup"`、aria-label「{組名}色階」（組名＝基本色的色名）；每格 `role="radio"`、aria-label「顏色 #RRGGBB（色名）」、工具提示同字。鍵盤：色塊上 Enter／Space 選色並展開、↓ 展開並把焦點移到目前色那格；色階列內 ←／→ 移動、Enter／Space 選色並關閉、Esc 關閉且焦點回色塊。
- 決策 9（水手長完成回報，2026-12-03 海圖定案）：子代理自選細節全數採用——滑鼠再點同一色塊收起時也選回基本色（點色塊一律先選基本色）；↓ 只展開不改筆色，目前色不在該組時焦點落在基本色那格；列內 ←／→ 兩端循環；選完色焦點回色塊；色塊選取外框只在畫筆模式下算（橡皮擦時不勾選），列內外框只看筆色是否相同；色塊上 Enter／Space 一律「選色並展開」不切換收起；document 層 Esc 備援。**列內 Home／End 兩款都要有**（繪圖比賽已有，我畫你猜補上）。我畫你猜的說明句另起一段、繪圖比賽併入既有段落，各款自定；`plan/help-topics.md` 決策 5 表的 tools 列隨之更新（測試逐字比對該表），海圖確認。`placeFloating`／`useFloatingPanel` 加選填 `align: 'start'`。
- 決策 10（驗收回報，2026-12-03 海圖定案）：(1) 橡皮擦模式下列內仍標示目前筆色（「只看筆色是否相同」，兩款一致；繪圖比賽原本傳 null 要改）；(2) **色階列展開期間，所有預設色塊的工具提示不顯示**（提示出現在色塊正下方會蓋住色階列）；(3) 色階格 hover 樣式兩款統一為 1px `--fg-muted` 外框（繪圖比賽現況）。小三角兩款做法不同但外觀相同，不統一；「向左收」留 4px 邊距寫進 DESIGN。
- 決策 6：**選色後的行為同現況**：切回畫筆、把色碼反推成 HSV 寫回 brush（顏色面板的把手才會在對的位置）。
- 決策 7：**範圍**：`draw-guess`（四套殼層共用 `ToolBar.tsx`）與 `draw-contest`（ppt 殼層）；功能元件新增 `features/canvas/ShadeRow.tsx`（兩款各一份，沿用複製慣例）。server、契約 `events.ts` 不動（任意 `COLOR_PATTERN` 色碼本來就合法）。窄螢幕工具列收合規則不變（色塊本來就不收合）。
- 決策 8：**事務長依賴**：`other/skills/MAINTENANCE.md` UI-DEP 工具列與 `draw-helper.js` 以 `[role="radio"][aria-label^="顏色 #…"]` 點色塊選色——色塊標籤不變、點了仍選基本色，相容；新增的是點色塊後會多一個浮動色階列（下一次 pointerdown 在別處即關閉），以及 DOM 會同時有兩個相同 aria-label 的 radio（色塊與色階列中的基本色）。由海圖知會事務長核對，並可讓技能直接選色階。

## 任務清單

### Phase 0：規格（海圖）

| 狀態 | 任務 | 備註 |
|------|------|------|
| ✅ | 本計畫；spec/architecture.md §4 常數與 §6、spec/draw-contest/architecture.md 常數表；DESIGN.md §6「色階列」；backlog、CLAUDE.md | 2026-12-03 |

### Phase 1：實作（水手長派工）

| 狀態 | 任務 | 備註 |
|------|------|------|
| ✅ | 兩款 `shared/src/*/constants.ts`：`PALETTE_SHADES`；兩款 `brush.ts`：`PALETTE_SHADE_NAMES`（皆逐字同決策 2 的表）＋測試（每組 5 色、含基本色、皆符合 `COLOR_PATTERN`、兩款相同、50 色不重複） | 決策 2。繪圖比賽份完成（2026-12-03）：`draw-contest` `brush.ts` 的 `PALETTE_SHADE_NAMES`＋`shadeLabel`／`shadeGroupLabel`／`shadeGroupOf`／`pickedBrush`，`test/brush.test.ts` 解析本表逐字比對。我畫你猜份完成（2026-12-03）：`draw-guess` `brush.ts` 的 `PALETTE_SHADE_NAMES`＋`shadeGroupOf`／`shadeLabel`／`shadeRowLabel`；`shared/test/paletteShades.test.ts`（每組 5 色、含基本色、`COLOR_PATTERN`、50 色不重複、兩款相同、解析本表逐字比對）、`draw-guess/test/paletteShades.test.tsx`（色名形狀、基本色名＝`PALETTE_NAMES`、解析本表）；`draw-contest.constants.test.ts` 匯出清單加 `PALETTE_SHADES` |
| ✅ | 兩款 `features/canvas/ShadeRow.tsx` 與 `ToolBar.tsx`：點色塊選色並展開、色階選色、關閉規則、選取狀態、鍵盤、aria | 決策 1、3–6。繪圖比賽份完成（2026-12-03）：`ShadeRow.tsx`（外觀 `ShadeRowView`）、純邏輯 `shadeNav.ts`、`ToolBar.tsx` 的 `SwatchButton`；`placeFloating`／`useFloatingPanel` 加選填 `align: 'start'`（靠左對齊、超出右緣向左收）。我畫你猜份完成（2026-12-03）：`ShadeRow.tsx`、`ToolBar.tsx` 的 `Swatches`（四殼層共用）；`placeFloating`／`useFloatingPanel`（draw-guess 那份）同樣加選填 `align: 'start'` |
| ✅ | 測試：元件互動（點色塊 → 筆色＝基本色且色階列出現；點色階 → 筆色與 HSV 更新、列關閉；Esc／外點關閉；選取狀態）、`shellBoundary` 照舊；我畫你猜四殼層與繪圖比賽各看一次不被 overflow 裁掉 | 繪圖比賽份完成（2026-12-03）：`test/shadeRow.test.tsx`；建置版實測 10 組皆在視窗內、未被遮擋（1024／375／300 寬）。我畫你猜份完成（2026-12-03）：`test/paletteShades.test.tsx`（假 DOM 掛真 `ToolBar`：點色塊、點色階、再點同色塊、外點、Esc 三種、縮放、鍵盤 Enter／Space／↓／←→、選取狀態、事務長選擇器）；`shellBoundary` 照舊通過；建置版四殼層（vscode／ppt／meet／excel，1024 寬）與 vscode 375 寬點色塊，色階列皆在視窗內、未被祖先 overflow 裁切、最上層；選色階畫一筆，另一分頁畫布像素同色 |
| ✅ | 說明對話框「作畫」主題加一句「點色塊會展開同色系的深淺色」 | 繪圖比賽份完成（2026-12-03）。我畫你猜份完成（2026-12-03）：「畫師工具與放棄」第 2 段「點色塊會展開同色系的深淺色。」，同步 `plan/help-topics.md` 決策 5 的表（helpTopics 測試逐字比對） |

### Phase 1.5：決策 9 補做（水手長派工）

| 狀態 | 任務 | 備註 |
|------|------|------|
| ✅ | 我畫你猜色階列加 Home／End（與繪圖比賽一致）＋測試 | 2026-12-03 水手長完成（draw-guess 969），驗收實測通過 |
| ✅ | 決策 10 三項：橡皮擦時列內標示一致、展開期間色塊不顯示工具提示、色階格 hover 統一＋測試 | 2026-12-03；2026-12-03 完成：繪圖比賽 ShadeRow 一律傳目前筆色、展開時色塊 showTip=false；我畫你猜展開時色塊不帶 data-tooltip、色格 hover 1px --fg-muted；水手長複驗兩款四項 exit 0（971／959） |

### Phase 2：驗收

| 狀態 | 任務 | 備註 |
|------|------|------|
| ✅ | 水手長回報 → 海圖派 acceptance-reviewer（四項、常數與表逐字、瀏覽器：兩款各殼層點色塊展開與選色、畫出來的筆色正確且同步給其他人、鍵盤、375px 不溢出、顏色面板不退化） | 2026-12-03 通過：四項 exit 0（shared 337、server 1057、draw-guess 969、draw-contest 956、song-guess 613）；自寫腳本比對 50 色碼與色名 19 項全過；server／契約／song-guess 無變動；瀏覽器四殼層＋繪圖比賽：選色階後觀眾收到的 begin color 正確、交卷 PNG 含色階色、色階列開著自動交卷不入圖；鍵盤全過（含 Home／End）；375／768／320 不溢出；DESIGN §6 computed style 相符；低嚴重度 2 項（橡皮擦時兩款標示不一致、工具提示蓋住色階列）→ 決策 10 補修 |
| ✅ | 事務長：核對技能與腳本（點色塊選色仍可用、色階列不擋後續作畫） | 2026-12-03 事務長對 d71221e 建置版核對通過：8 步多色作畫逐點取樣顏色正確、作畫後色階列已關、選擇器第一個仍是工具列色塊；技能與腳本不用改、不用重裝 |
| ✅ | Rex 目視（含色值是否要調） | 2026-12-03 Rex「OK 沒問題」，色值不調 |

## 驗收標準

- [x] 四項指令 exit 0；契約 `events.ts` 無變動。
- [x] 兩款遊戲點任一色塊：立即選到基本色並展開 5 個色階；點色階後筆色正確、其他玩家看到的筆畫顏色一致。
- [x] 色階列在四套殼層與繪圖比賽都不被裁切，Esc／外點可關，鍵盤可操作。
- [x] 顏色面板、背景色、橡皮擦、復原等既有工具不退化；事務長技能可照常選色作畫。

## 踩雷紀錄

（尚無）
