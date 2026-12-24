# Shogi (`shogi`) — 6-Gate Quality Audit & Calibration Report (v001)

| Gate | Scope | Result | Evidence |
| --- | --- | --- | --- |
| **1. Differential Testing** | Independent clean-room Reference Model (150 random games, ~4,000 plies, seed `424242`) | **PASS** | `node --test tests/shogi.test.mjs` |
| **2. Property-Based & Symmetry** | 40-piece conservation, SFEN/KIF/CSA roundtrip, terminal lock, 180° board symmetry | **PASS** | `node --test tests/shogi.test.mjs` |
| **3. Rules & Classics Regression** | Nifu, Uchifuzume vs Tsuki-fuzume, Sennichite, Perpetual Check foul, Nyūgyoku 27/28pt, 12 Classics & Tsume-Shogi | **PASS** | `node --test tests/shogi.test.mjs` |
| **4. Targeted Mutation Testing** | Isolated OS temp dir, 12 P0/P1 Shogi mutants | **12/12 (100% KILLED)** | `node tools/audit-mutation.mjs` |
| **5. P2P Fault Injection** | Invalid room code rejection, rules normalization, assist permission isolation, malformed USI rejection | **PASS** | `node --test tests/shogi.test.mjs` |
| **6. webapp-kit + Real Browser E2E** | 18 languages, `offline.html`, `verify.mjs` (16/16), Headless Edge `1280×800` & `390×844` (0 errors, 0px overflow, QR `<svg>` 180×180, Study/Setup/Import/Eval/Reload) | **PASS** | `node --test tools/verify.mjs` + Edge CDP E2E |
| **L1–L6 Calibration Gate** | Adjacent win rates 70.0% / 77.5% / 65.0% / 87.5% / 90.0% (target 65–92%); L3–L6 0% missed mate/defense; L4–L6 100% deterministic; P95 L1–L5 ≤ 34.7ms, L6 = 165.1ms; `opponentLevel` monotonic | **PASS** | `node tools/calibrate-levels.mjs` |
