# 「謝謝你，真好。」電子感謝卡

## 專案背景
- 使用者為家人（太太）製作的電子感謝卡網站：選卡／抽卡 → 產生 PNG → 用 LINE、Email 分享。
- 靈感來自 womany「謝謝你是你」牌卡的理念，但**所有文案必須原創**，不得複製該商品內容。
- 目標：長期穩定、零月費、低維護、手機單手好操作。

## 部署
- 正式網址：https://paicheming-prog.github.io/thank-you-cards/ （固定不變）
- GitHub repo：paicheming-prog/thank-you-cards（公開），GitHub Pages 從 `main` 分支的 `/docs` 發佈。
- 更新方式：改 `docs/` → `git commit` → `git push`，約 1 分鐘後生效，網址不變。
- gh CLI 路徑：`C:\Program Files\GitHub CLI\gh.exe`（已登入）。
- 本機預覽：`.claude/launch.json` 的 `site`（python http.server 8765，根目錄 docs）。

## 檔案結構
- `docs/` 網站（純靜態，無建置步驟）：index.html、style.css、app.js、config.js、cards.json、sw.js、manifest.webmanifest、icons/
- `docs/cards.json` 內建卡片（試算表連不上時的備援；以 `tools/cards.py pull` 從試算表同步）
- `tools/cards.py` 卡片工具：`check` / `export` / `pull <CSV網址>` / `add <新卡.csv>` / `nextid`
- `tools/make_icons.py` 產生 App 圖示
- `data/cards.csv`、`data/cards.xlsx` 匯入 Google 試算表用；`data/new_cards_*.csv` 每批新增卡片
- `archive/v2.0/index.html` ChatGPT 版 V2.0 原始檔（勿修改）
- `說明文件/`：太太的手機使用說明、維護與更新說明、Google 試算表設定、測試報告（不放在 docs/，不會出現在網站）

## 卡片資料庫
- **主資料＝Google 試算表「謝謝你真好_卡片資料庫」（工作表 cards，使用者私人編輯）**；發佈 CSV 網址已寫在 `docs/config.js` 的 `sheetCsvUrl`。Claude 無法直接寫入試算表，新增卡片時產生 `data/new_cards_*.csv` 請使用者匯入（附加到目前工作表）。
- 試算表 E1 曾被誤設為核取方塊（讀成 TRUE）；app.js 與 cards.py 已防呆把 TRUE/FALSE 標題視為「啟用」欄。
- 欄位：卡片編號｜分類｜標題｜文案｜啟用｜建立日期｜備註
- 卡片編號 `TY` + 三位數（TY001 起），唯一、永不重複使用；停用不刪除。
- 文案以換行分行（試算表儲存格內換行，或用 `｜` 代表換行）。
- 資料來源順序：Google 試算表（`docs/config.js` 的 `sheetCsvUrl`，「發佈到網路」的 CSV）→ 本機最近成功同步 → 內建 cards.json。
- 網站自動檢查：重複編號、非五大分類、空白欄位（略過該列）、重複文案與過長（警告）。網址加 `?check` 可看檢查報告。
- 公開資料只放通用文案。收件人、署名只在使用者手機處理，不上傳；收藏、最近使用存在裝置 localStorage。
- 試算表：擁有者私人編輯；網站只讀取「發佈到網路」的 CSV，不需要 API 金鑰。**不可**把金鑰或私人資料寫入 docs/。

## 固定分類與色系（色碼不可改，不開放手動選色）
| 分類 | 外框 | 底色 | 色系 |
|---|---|---|---|
| 陪伴 | #82ABA3 | #F4F2E9 | 鼠尾草綠 |
| 體貼 | #D6A1A7 | #FFF2EE | 玫瑰粉 |
| 鼓勵 | #96B3C9 | #F0F6F8 | 霧藍 |
| 欣賞 | #D5BA81 | #FFFAEC | 暖杏 |
| 合作 | #B6A3C1 | #F7F0F7 | 淡紫 |

## 文案創作原則
- 溫柔、具體、生活化；以「謝謝你……」或「我欣賞你……」等第二人稱為主，描寫一個具體情境，結尾落在感受。
- 標題 2–7 字（上限 10），像一個溫暖的小標籤。
- 文案 3 行為主（上限 4 行），每行 ≤18 字，全形標點；結尾句通常以「。」收。
- 不說教、不用網路流行語、不用 emoji、不涉及宗教政治、不寫特定性別稱謂（讓卡片適合送給任何人）。
- 新卡必須與既有卡片的情境與句子都不重複（`tools/cards.py add` 會檢查文案重複、標題相同）。
- 分類判斷：陪伴＝在身邊、時間、傾聽；體貼＝細心照顧、小舉動；鼓勵＝信心、支持、成長；欣賞＝對方的特質；合作＝工作與團隊。

## 新增 / 停用 / 修改卡片流程
使用者說「幫我新增 N 張××卡片」時，依 `.claude/skills/add-cards/SKILL.md` 執行。重點：
1. 讀 `docs/cards.json`（若已設定試算表，先 `python tools/cards.py pull <CSV網址>` 同步）。
2. 創作 → 寫入暫存 CSV（編號欄留空可自動配號）→ `python tools/cards.py add 暫存.csv`。
3. 有錯誤就修正重跑；`check` 必須無錯誤。
4. 本機預覽 `?check` 確認新卡顯示、文字未被擠行。
5. 若使用試算表：把 `data/new_cards_*.csv` 提供給使用者匯入（無法直接寫入 Google 試算表）。
6. commit + push（更新內建備援），回報更新紀錄（編號、標題、分類數量）。
- 停用：試算表把「啟用」改 FALSE（或 cards.json `enabled:false`）。修改：直接改文案，編號不變。

## 程式更新與測試規則
- 修改 `docs/` 程式時，`config.js` 的 `version` 與 `sw.js` 的 `VERSION` 一起 +1（觸發手機的「有新版本」提示）。
- 測試：本機預覽（mobile 375×812）→ 上/下一張、分類、隨機抽卡、收藏、分享/儲存、`?check` 無錯誤 → push → 開正式網址確認。
- 卡面繪製（app.js `draw()`）沿用 V2.0 版型 1080×1440；預覽與匯出同一張 canvas。

## 不可任意變更的介面（使用者已決定）
- 保留：網站名稱、視覺風格、卡片比例、五大分類與色系、主題選卡、隨機抽卡、收件人/署名選填、PNG 匯出、手機分享、複製卡片文字。
- **不可恢復**：卡片標題編輯欄、想說的話/額外文案欄、手動選色、AI 文案指令產生區。
- 介面維持簡單：核心就是選卡、抽卡、分享。新增功能前先確認不會增加太太的操作負擔。

## 版本管理與備份
- Git 歷史即版本紀錄；每次變更一個 commit，訊息寫清楚（例：`新增卡片 TY121–TY130（職場）`）。
- GitHub 即遠端備份；試算表另可用「檔案 → 版本記錄」還原。
- 大改版前在 `archive/` 留一份前版 docs。
