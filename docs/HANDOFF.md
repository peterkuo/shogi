# 專案交接｜shogi（將棋）

> 家族共通規則與踩坑請見 [KNOWLEDGE-TWO-PLAYER.md](../../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md) 與 [TWO-PLAYER-GAME-SPEC.md](../../webapp-kit/docs/TWO-PLAYER-GAME-SPEC.md)。

## 目前狀態（v005 · Wave 2 棋類修繕：對齊 `TWO-PLAYER-GAME-SPEC.md` v2 ＋ `R163` 護眼配色）
- **授權**：MIT（輕量純 JS 版，同時作為 `../shogi-master` 單向 UI 與 L1–L5 輕量引擎上游）。
- **版本**：`v005`（`v001` 封存於 `history/v001.html`）。
- **GitHub 儲存庫**：`https://github.com/peterkuo/shogi`（分支 `main`）。
- **正式網址**：`https://peterkuo.github.io/shogi/`。
- **本輪（v005，2026-12-27）完成項目**：
  1. **修復 `stability-lint` 錯誤與警告（0 error / 0 warn）**：補齊全域 `[hidden] { display: none !important; }`（R105）；將 `#helpDialog` 移為第一個 `<dialog>` 並移除 `querySelector('dialog[open]')`（R111/R168）；`t(key)` 移除原始 `key` fallback（R095）。
  2. **手機直向 `390×844` 5 層 Flex 重構**：`main` 改 `display: flex; flex-direction: column; height: 100dvh; overflow: hidden;`（頂列單行 `48px`、狀態列 `28px`、`.board-stage` `flex: 0 0 auto`、`#moveLog` `flex: 1 1 auto` 空棋譜隱藏、`#playBar` `50px` 單排 6 欄貼底）；預設單人隱藏 `#modeBadge`；手機開評估 **0px** 位移。
  3. **`R163` 護眼背景與功能區同步配色**：`#helpDialog` 新增 6 組校準預設色票＋自訂 `<input id="bgColorPicker" type="color">`（WCAG 亮度自動推導功能區與高對比文字），深色微降棋盤/駒台亮度，持久化至 `taione:shogi:v1`（18 語系 213 keys）。
  4. **`v2` 體驗升級**：新增 `#evalBar`（桌機 `10×533px`／手機 `4px` 水平，`0px` 位移）、`#evalBtn.is-thinking` 脈衝圓點與 `evalBasisNote`；猜招 **±3% 好手同認**（`studyGuessGood`）＋ `#shareChallengeCheck`（`?study=<id>&ply=<n>&challenge=1` 不破梗）；賽後「覆盤找 3 大失誤」（`#reviewStrip`）＋ 本機錯題本 `shogi.mistakes`（`#studyDialog` `mistakes` 分頁）；`#boardSvg` Pointer 拖曳雙模式（觸控上偏 `30px`、`1.15x` 放大）；線上認輸加入 **3 秒二次點擊確認**（R099）。
  5. **驗收結果（v005）**：重建 `offline.html`；`node --test tools/verify.mjs tests/shogi.test.mjs` **23/23 PASS**；`stability-lint shogi` **0 error / 0 warn**；`stability-smoke shogi` **7/8 gates PASS**（Gate 8 `board-status-gap` 47px 屬工具假陽性：`div.status-bar`→`#komadaiTop` 僅 `4px`、`#komadaiTop` `40px`→`#boardSvg` 僅 `3px`，已送交共通規範提案 **`R173`** / `id=2978`）；無頭 Edge CDP（`390×844` 預設/`de`/`ar` RTL：0 溢位、頂列 `48px`、重疊 `0px`、按鈕 `50px`、`evalShift=0px`；`1280×800` R163 深茶木/`#112233`、QR `180×180`、`file://` `offline.html`）PASS。

## 上輪狀態（v004 · 依共通規範提案 R106 全面體檢與修繕，已提交並推送至 GitHub）
- **授權**：MIT（輕量純 JS 版，同時作為 `../shogi-master` 單向 UI 與 L1–L5 輕量引擎上游）。
- **版本**：`v004`（`v001` 封存於 `history/v001.html`）。
- **GitHub 儲存庫**：`https://github.com/peterkuo/shogi`（分支 `main`）。
- **正式網址**：`https://peterkuo.github.io/shogi/`（線上 Pages 請於推送後以瀏覽器或 CI `pages-smoke` 複查）。
- **公開目錄 `webApps`**：已透過 `directory-queue.mjs enqueue shogi` 排隊，待總控統一同步。
- **待同步上游**：因本輪更新了 UI、名局庫與語系（`version.js`、`config.js`、`ai.js`、`classics.js`、`index.html`、`style.css`、`app.js`、`locales.js`、`README.md`），後續請於 `../shogi-master` 執行 `node tools/sync-ui.mjs; node tools/offline.mjs`。

## 本輪（v004）完成項目（依共通規範提案 `R106` 體檢與修繕）
1. **猜招防洩題＋兩段式提示（已修繕）**：
   - 進入「猜著練習（`studyGuessMode`）」自動暫停並隱藏 AI 評估箭頭與勝率資訊、鎖定 `#evalBtn`，並於退出猜招／從此手開打／切換名局（換局）自動恢復原評估狀態。
   - 猜招區新增「💡 提示（`#studyHintBtn`）」：第 1 下標示起點棋子虛線圈（盤面 SVG 虛線圈；持駒打入則於持駒台 `.hand-btn.hint-origin` 標示虛線框），第 2 下顯示正解虛線箭頭（打入則標示落點虛線圈）。
   - 新增 `#studyGuessStats` 顯示純命中率與提示次數，使用提示另計次且絕不灌水純命中率。
2. **內建歷史經典名局完整性核對（已修繕）**：
   - 原本 4 局開局定跡與 5 局詰將棋（全數 `checkmate`）及 2 局戰術型維持原樣；原本 `habu-52-silver` 標註 1989 卻為 5 手合成殘片且末步 `G*1b` 可被吃。
   - 已替換為完整歷史原局 `habu-kato-1989`（1989/1/9 第 38 屆 NHK 盃八強賽 羽生善治五段 vs 加藤一二三九段，含第 61 手傳奇 `▲5二銀打` 至第 67 手 `▲3二金打` 投了，全程 67 手經 `engine.js` 100% 合法驗證）。
3. **棋譜紀錄編號符合將棋慣例與全 18 語系一致性（已修繕）**：
   - 棋譜紀錄（`1.▲7六歩`, `2.△3四歩`…）與 KIF 匯出皆依將棋「手（1手目、2手目…）」計數，副標題與狀態列一致。
   - 修正 `renderStudyDialogList()` 原本寫死英文 `moves` 的問題，改以全 18 語系 `studyMoveCount` 呈現，並將繁／簡中 `studyPlayFromHere` 對齊為「從此手開打／从此手开打」；核對全 18 語系無跨棋種殘留。
4. **引擎棋力宣稱誠實專業（18 語系＋README）（已修繕）**：
   - 確認無未換算 ELO 宣稱，調整部分過度誇張之段位／稱號用語，改寫 `helpLevels` 與 `README.md` 為誠實純 JS 引擎規格（深度 2–4、節點預算 1.6k–45k／評估 240k、L3–L6 零漏殺、L4–L6 確定性）與實際變因表述，並補齊全部 18 語系翻譯。
5. **首次預設難度改為新手友善 Lv.2（已修繕）**：
   - 調整 `config.js`、`app.js`、`ai.js` 預設難度為 `2`，保留 `localStorage` 記住使用者上次選擇。
6. **自動化測試與重建離線檔**：
   - 於 `tests/shogi.test.mjs` 新增 R106 回歸測試與 `habu-kato-1989` 67 手驗證，重建 `offline.html`（v004）。
   - 驗收結果：`node --test tools/verify.mjs tests/shogi.test.mjs` **23/23 PASS**、`stability-lint shogi` **0 error / 0 warn**、`stability-smoke shogi` **5/5 gates PASS**、無頭 Edge 實機 E2E（9 項 R106 情境含桌機＋手機 `de`/`ar` RTL 零溢位）**PASS**。

## 上輪（v003）完成項目（依 `docs/REVIEW.md` 修繕）
- **接通 P2P 和棋／認輸列與修正「新一局」跨模式誤切**：
  - 於狀態列新增 `#pvpActionsBtn`（僅 `online` 模式且未終局顯示），點按展開 `#pvpDrawResignBar`，並完整接線 `#pvpBarDrawBtn`（送 `req_draw`）、`#pvpBarResignBtn`（送 `resign` 並同步觀戰）、`#pvpBarCancelBtn` 與 `Esc` 關閉。
  - `#newGameDialog` 於 `local` 模式維持本地雙人開新局（依選邊設定視角），於 `online`/`spectate` 模式顯示離開連線房間提醒 `#newGameOnlineNote`，不再無預警切回單人模式。
- **主頁極簡化、手機 `390×844` 首屏收斂與 44px 觸控目標**：
  - `#evalSelfSelect` 與 `#evalOpponentSelect` 改為僅在 `evalActive` 開啟時展開；`#language` 收納至 `#menuDialog`（保留完整 18 語系切換與 `auto`），手機版頂欄單排化且未開評估時 `#playBar` 收斂為 2 排，免捲動露出完整棋盤與操作列。
  - 補齊 `.hand-btn`（`≥44×44px`）、`.tray-piece`（`≥44×44px`）、`.hand-setup-ctrl button`（`36×36px`）觸控熱區。
- **分享分流與細節打磨**：
  - `#shareDialog` 明確分流「分享這盤棋（`#sharePositionBtn`，帶 `?sfen=`/`?room=`）」與「推薦將棋給朋友（`#shareNativeBtn`，R053 乾淨首頁網址）」。
  - `#promoDialog` 動態渲染成駒／原駒木牌預覽徽章（紅字成駒 vs 墨字原駒）；平板面對面模式 `localOrient === 'face'` 為 `#komadaiTop` 加上 180° 旋轉；修正 `studyGuessMode` 猜錯提示寫死漢字「打」的多語系／`intl` 問題。
  - 重建 `offline.html`（v003），驗證結果：`node --test tools/verify.mjs tests/shogi.test.mjs` **21/21 PASS**、`stability-lint` **0 error / 0 warn**、`stability-smoke` **5/5 gates PASS**。

## 上輪（v002）完成項目
- **四層知識庫**：升級 [docs/KNOWLEDGE.md](KNOWLEDGE.md)（願景／憲法／真人原話 → 技術真相 → 核心決策與踩坑 → 收件區，≤ 150 行），同步微調 `AGENTS.md` 開工與「收尾」提醒。
- **防禦性前端**：
  - `localStorage` 新增 `schemaVersion: 1`、逐欄型別／範圍驗證，相容舊版 v001 資料，讀到損毀 JSON 安全降級不白屏。
  - 新增全域 `window.error` / `unhandledrejection` 非侵入式 `#errorBanner` 逃生出口（提供「重設設定／重新載入／關閉」，重設採 `localStorage.removeItem`，重載採 `window.history.go(0)` 以嚴守 `offline.html` 靜態安全限制）。
  - 確認首屏與離線單檔零外部 CDN 依賴（Zero CDN Drift）。
- **系列一致性、R053 分享與 UI 打磨**：
  - 補齊 7 個 CSS Design Tokens（`--bg`、`--surface`、`--ink`、`--accent`、`--line`、`--radius`、`--tap-min: 44px`）、`:focus-visible`、主要互動控制項 ≥ 44×44px、`@media (prefers-reduced-motion: reduce)`。
  - 提升對比度（`--muted`、`.komadai-label`、`.komadai-empty`、SVG 座標字）達 WCAG AA；新增 `.status-bar.is-check` 王手提示、等寬數字 `tabular-nums`、按鈕微互動回饋、彈窗背景柔霧與安全區排版。
  - 補齊 Open Graph（`og:type`、`og:title`、`og:description`、`og:image`）與 18 語系翻譯。
  - **R053 分享**：保留右上角彎箭頭 `#quickShareBtn` 開啟含 QR `<svg>` 之 `#shareDialog`（遵守棋類憲法），彈窗內主按鈕 `#shareNativeBtn` 優先呼叫 `navigator.share`（只傳乾淨正式網址，不洩漏 `?sfen`/`?room`），不支援時降級複製乾淨網址並浮現 **1.8s** 不擠版 `#appToast`（補 `execCommand('copy')` 降級與手動複製列脫困）。
  - 快捷鍵齊備：`Esc`（關閉彈窗／取消選取／關提示列）、`?`（開關說明）、`Ctrl/⌘+S`（下載離線單檔）。
- **順手修復的 Bug**：
  - `tools/history.mjs` 與 `tools/verify.mjs` 殘留 `archive:xiangqi:` 與 `xiangqi-` 下載檔名前綴、且掛載點漏找 `dialog .help-footer`。
  - `tools/directory-names.mjs` 預設專案名修正為 `'shogi'` 並補登 6 語系已審外來語 `Shogi`。
  - `site.js` 新增 `window.shogiCanApplyUpdate` 避免安裝版更新重載覆蓋對局。
  - `copyText()` 降級開啟手動複製列時改顯示正確語意 `copyFallbackLabel`（且自動關閉阻擋的 `#shareDialog`）；`promoDialog` 關閉清空 `pendingPromo`；`renderStudyDialogList()` 改用 `textContent` 防 XSS。
- **GitHub Actions CI**：新增 `.github/workflows/verify.yml` 與 `tools/smoke.mjs`（靜態＋差分＋Playwright 桌機/手機煙霧測試＋Pages 上線後檢查）。

## 檔案分工
- `engine.js`：標準本將棋 9×9 完整規則（未更動，沿用 v001 差分／突變驗證）。
- `ai.js`：已校準 L1–L6 純 JS Alpha-Beta/PVS 引擎（未更動，沿用 v001 校準結果）。
- `classics.js`：12 局經典定跡、名局戰術與 1/3/5 手詰將棋（未更動）。
- `app.js` / `style.css` / `index.html` / `locales.js` / `site.js` / `pvp.js` / `qr.js`：對齊棋類憲法與 R2 最新規範。
- `history/v001.html` / `history/index.json`：v001 封存之獨立離線快照（`archive:shogi:v001:` 儲存隔離＋嚴格 CSP）。

## 已測項目與結果（v002）
- `node --test tools/verify.mjs tests/shogi.test.mjs`：**21/21 PASS**（含 18 語系、離線單檔、隔離封存、R2 靜態檢查、Gate 1/2/3/5）。
- 無頭 Edge CDP E2E（桌機 `1280×800`＋手機 `390×844`）：**PASS**（0 `console.error`/`pageerror`/失敗請求/外部請求、0px 水平溢出、主控制項 ≥ 44px、QR `<svg>` 180×180、R053 乾淨網址分享＋降級、`?` 快捷鍵、落子＋重整還原 `schemaVersion: 1`、損毀 JSON 降級、`#errorBanner` 重設、`offline.html` `file://` 與 `history/v001.html` 載入正常）。
- **未實機複測**：推送後之 GitHub Pages 正式站（`https://peterkuo.github.io/shogi/`）與真實手機 `navigator.share`／觸控手感。

## 驗證、預覽與同步指令
```powershell
node tools/offline.mjs
node --test tools/verify.mjs tests/shogi.test.mjs
node tools/audit-mutation.mjs
node tools/calibrate-levels.mjs
node tools/smoke.mjs
node tools/preview.mjs 4186 --lan 192.168.1.25
```

## v006 回歸檢查

切桌時撤銷單人 AI，防止舊局干預新局。R252 檢查局面與控制權，保留正常單人回合。

## 2026-12-29 · wave5 SHOGI-P2-001

已修正「844 橫向棋盤縮到每格約 11px」。Chrome 本機與離線版回測及專案驗證 17 項通過，靜態檢查無新增項目。v007 僅本機預覽，未提交、未發布。

## 2026-12-29 · wave5 補驗 SHOGI-P2-001

已修正「844 橫向棋盤縮到每格約 11px」。短橫向的持駒列和控制項改在棋盤右側，評估軸向同步。844、859、860、932 寬均驗證棋盤兩角命中。Chrome 本機與離線版回測及專案驗證 17 項通過，靜態檢查無新增項目。v007 僅本機預覽，未提交、未發布。

## T5 靜態回測 · v007

已處理 moreapps-id-nonstandard。Chrome 網頁與離線版、專案測試 17 項及 strict 通過。沿用本機候選，未提交、未發布。
