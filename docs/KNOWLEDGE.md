# shogi（將棋）專案知識庫

> 最後壓縮日期：2026-12-25
> 本檔為 `shogi` 專屬知識（純標準 Markdown、隨專案 Git 保存；跨棋種共通憲法、RWD、AI 校準 SOP 請見 [KNOWLEDGE-TWO-PLAYER.md](../../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md)）。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

> 僅在使用者明確拍板後才可增修或廢止；壓縮時不得自動刪除或改寫。任何 AI 接手前必先完整閱讀此區。

### 專案願景與「為什麼要做」
- 提供零伺服器依賴、離線秒開、規則 100% 完整且介面與 `xiangqi` 母版一致的 9×9 本將棋 Web App（含 L1–L6 校準 AI、評估、名局與詰將棋、擺殘局、P2P 連線與 SFEN/USI/KIF/CSA 支援）。

### 🏛️ 不可動憲法原則
1. **標準本將棋規則 100% 完整**：9×9 盤面、先手☗／後手☖、持駒台打入、敵陣三段成駒與無處可去強制成駒、二步（Nifu）、打步詰（Uchifuzume，允許推步將死）、千日手（4 次重複含持駒）與連續王手千日手犯規負、27/28 點入玉宣言法（Nyūgyoku）。
2. **作為 `../shogi-master` 單向 UI 與 L1–L5 輕量引擎上游**：所有介面、規則、名局題庫、語系與 L1–L5 調整一律先在本專案定案，再透過 `../shogi-master/tools/sync-ui.mjs` 單向同步。

### 🗣️ 真人關鍵原話摘錄（原汁原味保留，公開專案不含個資）
- （跨棋類共同原則引用 `TWO-PLAYER-GAME-SPEC.md`：「我們提供，使用者可以不用；我們有了不提供，想要的使用者就覺得不貼心。一致的棋類體驗是重要的。」）

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

- `2026-12-25`｜純 JS AI 棋力上限 vs. 特級大師版｜輕量版秒開、零外部下載且 L1–L6 已校準，但仍不等於人類頂尖職業／最強引擎；要挑戰人類天花板須使用姊妹專案 `../shogi-master`（YaneuraOu NNUE WASM，GPL-3.0）。
- `2026-12-25`｜離線單檔與 `history.mjs` 安全性限制｜`tools/verify.mjs` 與 `history.mjs` 會靜態攔截 `offline.html` 內的 `location.reload`、`href=`、`src=`、`fetch(`、`localStorage.clear()` 等寫法，以確保單檔離線版永不外連且歷史存檔儲存空間完全隔離。錯誤復原「重新載入」採 `window.history.go(0)`，重設設定只使用 `localStorage.removeItem(`。
- `2026-12-25`｜P2P 連線與零 CDN 飄移｜平時離線與載入首屏 100% 零外部請求；只有使用者主動開房／加入／觀戰時，`pvp.js` 才會連向 `wss://0.peerjs.com/peerjs` 做信令交換，對局封包走 WebRTC P2P。若未來該公共信令站停用，須替換自架 PeerServer。
- `2026-12-25`｜R053 分享鍵與棋類分享彈窗並存｜右上角彎箭頭 `#quickShareBtn` 維持開啟含 QR Code `<svg>` 的 `#shareDialog`（遵守棋類憲法），彈窗內主按鈕 `#shareNativeBtn` 優先呼叫 `navigator.share`（只帶乾淨正式網址，不洩漏 `?sfen`/`?room`），不支援時降級複製乾淨網址並浮現 1.8s 不擠版 Toast。

## ⭐ 第三層：核心決策與踩坑解法（按重要度排序）

### 關鍵決策（為何這樣做）
- **盤面與持駒台配置**：採「後手持駒台在盤面上方、先手持駒台在盤面下方」（翻轉時對調），確保 `390×844` 手機直式 0px 溢出且不壓縮 9×9 格子。
- **駒字樣式**：預設傳統漢字五角木駒（先手玉／後手王，成駒朱紅字 `と/杏/圭/全/馬/龍`），並於模式選單內提供國際一字記號（`K/R/B/G/S/N/L/P`）即時切換。
- **棋譜格式**：`#ioDialog` 支援 SFEN / USI / KIF / CSA 匯出與手動貼上直接還原。
- **名局與詰將棋**：`classics.js` 內建 12 局（經典定跡、名局戰術、1/3/5 手詰將棋），每局皆經 `engine.js` 驗證 100% 合法且詰將棋終局為精確 `checkmate`。
- **防禦性前端與一致性（R2）**：`localStorage` 帶 `schemaVersion: 1` 並逐欄驗證型別（相容舊版無版號資料）；全域 `error`/`unhandledrejection` 顯示非侵入式 `#errorBanner` 自救條；CSS 統一 7 個 Design Tokens（含 `--line`、`--tap-min: 44px`）、`:focus-visible`、`prefers-reduced-motion: reduce`、OG 標籤與 `Esc`/`?`/`Ctrl/⌘+S` 快捷鍵。

### 踩坑與解法（防重踩）
- `2026-12-25`｜`history.mjs` 殘留 `xiangqi` 前綴｜`fixedHTML()` 與 `verify.mjs` 原本寫死 `archive:xiangqi:` 與 `xiangqi-` 下載檔名，且掛載點只找 `dialog footer` 而漏了 `dialog .help-footer`。已在首次封存 v001 前全面修正為 `shogi`。
- `2026-12-25`｜`site.js` 誤判可重載時機｜原本只檢查 `window.xiangqiCanApplyUpdate`，已新增 `window.shogiCanApplyUpdate` 並相容保留，避免安裝版更新重載覆蓋進行中對局。
- `2026-12-25`｜`copyText()` 降級提示語意錯誤｜剪貼簿 API 失敗開啟手動複製列時，原本誤顯示「已複製！」，已新增獨立 `copyFallbackLabel`（18 語系）修正。
- `2026-12-25`｜`promoDialog` 按 `Esc` 殘留 `pendingPromo`｜補上 `close` 事件清零。
- `2026-12-25`｜木紋底色與持駒台對比度偏低｜加深 `.komadai-empty`（`#4b3920`）、`.komadai-label`（`#3d2d17`）、棋盤座標字（`#3c2c15`）與 `--muted`（`#5b564c`）以穩達 WCAG AA。

## 📥 第四層：近期討論收件區（待壓縮）

- `2026-12-25`：v001 初版完成並發布至 GitHub Pages，通過 6 道品質驗收與 L1–L6 分級校準。
- `2026-12-25`：v002（R2 規範升級）完成四層知識庫、`schemaVersion` 防禦性儲存、全域錯誤逃生出口、Design Tokens／44px 觸控／WCAG AA／`prefers-reduced-motion`、OG meta、R053 分享＋1.8s Toast、`Esc`/`?` 快捷鍵、CI `verify.yml`＋`tools/smoke.mjs`、v001 歷史封存與 UI 打磨（待於 `../shogi-master` 執行 `sync-ui.mjs` 同步上游變更）。
- `2026-12-27`：v004（R106 體檢與修繕）實作猜招防洩題（鎖評估＋退出／接手／換局自動恢復）與兩段式提示（盤面起點虛線圈／持駒虛線框 → 正解虛線箭頭／落點圈，另計提示次不灌水純命中率）；將 `habu-52-silver` 合成殘片替換為完整 67 手 1989 NHK 盃羽生善治 vs 加藤一二三歷史原局並經 `engine.js` 全程驗證；補齊 18 語系 `studyMoveCount`、誠實純 JS 引擎規格與變因說明，並將首次預設難度改為 Lv.2（保留記憶上次選擇）。
