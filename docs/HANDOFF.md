# 專案交接｜shogi（將棋）

> 家族共通規則與踩坑請見 [KNOWLEDGE-TWO-PLAYER.md](../../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md) 與 [TWO-PLAYER-GAME-SPEC.md](../../webapp-kit/docs/TWO-PLAYER-GAME-SPEC.md)。

## 目前狀態（v003 · 依 REVIEW.md 完成 Top 3 與關鍵 Bug 修繕）
- **授權**：MIT（輕量純 JS 版，同時作為 `../shogi-master` 單向 UI 與 L1–L5 輕量引擎上游）。
- **版本**：`v003`（`v001` 封存於 `history/v001.html`）。
- **GitHub 儲存庫**：`https://github.com/peterkuo/shogi`（分支 `main`）。
- **正式網址**：`https://peterkuo.github.io/shogi/`（線上 Pages 請於推送後以瀏覽器或 CI `pages-smoke` 複查）。
- **公開目錄 `webApps`**：已透過 `directory-queue.mjs enqueue shogi` 排隊，待總控統一同步。
- **待同步上游**：因本輪更新了 UI（`index.html`、`style.css`、`app.js`、`locales.js`、`version.js`），後續請於 `../shogi-master` 執行 `node tools/sync-ui.mjs; node tools/offline.mjs`。

## 本輪（v003）完成項目（依 `docs/REVIEW.md` 修繕）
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
