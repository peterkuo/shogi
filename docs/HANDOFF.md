# 專案交接｜shogi（將棋）

> 家族共通規則與踩坑請見 [KNOWLEDGE-TWO-PLAYER.md](../../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md) 與 [TWO-PLAYER-GAME-SPEC.md](../../webapp-kit/docs/TWO-PLAYER-GAME-SPEC.md)。

## 目前狀態（v001 · 本機預覽完成，待試玩與授權存檔發布）
- **授權**：MIT（輕量純 JS 版，同時作為 `../shogi-master` 單向 UI 與 L1–L5 輕量引擎上游）。
- **尚未 `git init` / `git commit` / 推送 GitHub / 寫入 `webApps`**（依指示等使用者試玩確認「發布」後再執行）。
- **區網預覽**：`http://192.168.1.25:4186/`（Port 4186，避開 4190）。

## 檔案分工
- `engine.js`：標準本將棋 9×9 完整規則（打入、成駒與強制成駒、二步、打步詰／推步將死、千日手與連續王手千日手犯規負、27/28 點入玉宣言法、SFEN/USI/KIF/CSA 匯出與手動貼上匯入、180° 盤面對稱）。
- `ai.js`：已校準 L1–L6 純 JS Alpha-Beta/PVS 引擎（Zobrist 置換表、靜態搜尋、LMR/LMP、持駒與圍玉評估、L4–L6 100% 確定性、L3–L6 0% 漏殺、單人對 AI 評估依 `opponentLevel` 換算預期勝率）。
- `classics.js`：12 局經典定跡、名局戰術與 1/3/5 手詰將棋（全數經 `engine.js` 驗證）。
- `app.js` / `style.css` / `index.html` / `locales.js` / `pvp.js` / `qr.js`：對齊 `xiangqi` 9 項憲法介面（含上下持駒台、漢字／國際駒字切換、成駒彈窗、入玉宣言按鈕、名局打譜、擺殘局、存讀棋譜、獨立分享＋QR、P2P 開房＋觀戰、18 語系）。
- `tools/offline.mjs` / `tools/verify.mjs` / `tools/preview.mjs` / `tools/calibrate-levels.mjs` / `tools/audit-mutation.mjs`：單檔離線打包、驗收、預覽、L1–L6 校準與 12 題突變測試。

## 本機驗證與預覽指令
```powershell
node tools/offline.mjs
node --test tools/verify.mjs tests/shogi.test.mjs
node tools/audit-mutation.mjs
node tools/calibrate-levels.mjs
node tools/preview.mjs 4186 --lan 192.168.1.25
# 同步至特級大師版：
node ../shogi-master/tools/sync-ui.mjs; node ../shogi-master/tools/offline.mjs
```

## 已驗收項目
- 見 [AUDIT_REPORT.md](../AUDIT_REPORT.md)：6 道品質驗收全數通過（含 12/12 突變 100% KILLED、`verify.mjs` 16/16、L1–L6 校準全綠燈、桌機 `1280×800` 與手機 `390×844` 實機 Edge E2E 0 錯誤 0px 溢出）。
- **下一步**：等使用者於區網預覽試玩確認後，再詢問是否進行首次 Git 提交、建立 GitHub Repo、發布 Pages 並登記 `webApps`。
