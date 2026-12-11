# Guideline 5.6 修正後重新送審（2026-12-08）

分析報告見 `08_Guideline5.6_根本原因分析與改善計畫.md`。修改前版本已備份為 git 標籤
`backup/2026-12-08-before-5.6-main`、`backup/2026-12-08-before-5.6-ios-app`。

## 一、程式修改紀錄

| 檔案 | 修改 | 分支 |
|---|---|---|
| `docs/app.js` | 網站專用程式加上 `WEB-ONLY` 標記：試算表同步、最近同步快取、`?check` 檢查頁、Service Worker 與新版本提示、瀏覽器長按存圖。**網站功能不變** | main |
| `docs/index.html` | `?check` 區塊、長按存圖視窗、新版本提示加上 `WEB-ONLY` 標記 | main |
| `docs/privacy.html`、`docs/support.html` | 說明「App 卡片全部內建、不連線、只隨 App Store 更新」；加上完整英文版；頁尾改為「網頁版」 | main |
| `docs/config.js`、`docs/sw.js` | 版本 3.5.5 | main |
| `CLAUDE.md` | 記錄 App 只用內建卡片與 WEB-ONLY 打包規則 | main |
| `app/scripts/build-web.mjs` | 打包 App 時移除所有 `WEB-ONLY` 區塊、關閉試算表網址；打包後自動檢查，若 App 內還有試算表網址、Service Worker、`?check` 就中止編譯 | ios-app |
| `app/ios/App/App/Info.plist` | 支援語言加英文（en）；照片權限說明加英文 | ios-app |
| `app/scripts/test-www.py` | 測試加上「沒有任何外部網路請求」「網站專用元素已移除」 | ios-app |

**電腦模擬測試結果（App 版網頁）**：有網路、沒網路都是 167 張；外部網路請求 0 個；沒有錯誤；
歡迎畫面、收藏、分享、存照片、每日提醒、重開後還原、切換英文都正常。

## 二、App 完整功能清單（送審版本 1.0，建置版本 4）
1. 首次開啟：歡迎畫面，選擇繁體中文或 English。
2. 167 張原創感謝卡（中英文），五大主題：陪伴、體貼、鼓勵、欣賞、合作。
3. 想送給誰：伴侶、孩子、父母、家人、朋友、同事、主管、自己（只篩選卡片）。
4. 隨機抽卡、上一張／下一張、左右滑動卡片。
5. 收件人、署名（選填，印在卡面）。
6. 分享圖片（iOS 分享面板）、儲存 PNG（存入照片，只要求「加入照片」權限）、複製卡片文字。
7. 收藏（感謝主題 → 我的收藏）、最近使用。
8. 右上角地球：介面語言與卡片語言分開設定。
9. 每日感謝提醒：本機通知，可選時間。
10. 隱私權政策、使用說明與支援連結（以 Safari 開啟）。
- 沒有：登入、帳號、廣告、付費、分析追蹤、遠端設定、遠端下載程式、依地區或時間改變的功能。

## 三、你要做的步驟

### 步驟 1：用 Codemagic 編譯建置版本 4
1. 打開 codemagic.io → 你的 App → 按「Start new build」。
2. 分支選 **ios-app**，Workflow 選 **iOS → TestFlight** → Start new build。
3. 等約 15～25 分鐘，顯示綠色「Finished」。

### 步驟 2：iPhone 實機測試（TestFlight 更新到建置版本 4 後）
建議先**刪除舊 App 再從 TestFlight 安裝**（才會看到歡迎畫面）。逐項打勾：
- [ ] 打開後出現語言選擇，選繁體中文 → 開始使用
- [ ] 張數顯示「第 1 / 167 張」
- [ ] 打開**飛航模式**，關掉 App 再開，仍是 167 張、所有功能正常
- [ ] 隨機抽卡、上一張／下一張、左右滑動
- [ ] 想送給誰選「孩子」、感謝主題選「鼓勵」，卡片跟著變
- [ ] 收件人、署名打字後出現在卡片上
- [ ] 分享圖片 → 出現分享面板
- [ ] 儲存 PNG → 允許加入照片 → 照片 App 裡看得到
- [ ] 收藏 → 感謝主題選「我的收藏」看得到
- [ ] 地球按鈕 → 介面與卡片改 English → 全部變英文，仍是 167 張
- [ ] 每日感謝提醒打開 → 允許通知 → 時間改成 2 分鐘後 → 有收到通知
- [ ] 底部「隱私權政策」「使用說明與支援」連結能用 Safari 打開
- [ ] （有 iPad 的話）在 iPad 從 TestFlight 安裝，上面幾項都正常

### 步驟 3：錄審查影片（約 2 分鐘，從 App 圖示開始錄）
1. 刪除 App → 從 TestFlight 重新安裝（讓影片錄到第一次開啟）。
2. 控制中心 → 螢幕錄製 → 回主畫面點 App。
3. 依序：選繁體中文 → 開始使用 → 隨機抽卡 → 下一張、滑動 → 想送給誰「孩子」→ 感謝主題「鼓勵」→
   收件人「親愛的你」、署名「我」→ 分享圖片（面板出現後關閉）→ 儲存 PNG（允許）→ 收藏 →
   感謝主題選「我的收藏」→ 地球改 English（介面＋卡片）→ 隨機抽卡 → 往下打開每日感謝提醒（允許通知）→
   點「Privacy Policy」看一下再回到 App → **打開控制中心開飛航模式 → 回 App 再抽幾張卡**（證明全部內建）。
4. 結束錄影，把影片傳到電腦。

### 步驟 4：App Store Connect 換成建置版本 4
1. App Store Connect → 你的 App → 左邊「iOS App 1.0」。
2. 往下到「建置版本」→ 點舊的建置版本旁的移除（－）→ 按「新增建置版本」→ 選 **4** → 完成。
3. 「App 審查資訊 → 備註」：刪掉舊內容，貼上下面的 **App Review Notes**。
4. 右上角「儲存」。

### 步驟 5：回覆 Apple 並重新送審
1. 到「App 審查」的訊息（Resolution Center），貼上下面的 **英文回覆**，附上新影片，送出。
2. 回到版本頁面，按「提交以供審查」（或「重新提交」）。

> 建議（可之後再做）：App Store Connect 加「英文」語系頁面，讓英文介面也有對應的商店說明。

## 四、App Review Notes（貼到「App 審查資訊 → 備註」）

```
Thank you for reviewing "謝謝你，真好。" (Glad You're Here).

The app is free and has no login, accounts, ads, In-App Purchases, analytics, or user-generated content shared with others. There are no hidden, region-, time-, or server-controlled features. Every feature is visible on the main screen.

All 167 thank-you cards (Traditional Chinese and English) are built into the app. The app makes no network requests for content, works fully offline, and card content changes only through App Store updates.

Features:
- First launch: choose Traditional Chinese or English (same features in both). The globe icon at the top right changes the app language and card language separately.
- Draw a random card, browse with Back / Next or swipe the card.
- Filter by "Who is it for?" and "Theme". Optionally add "To" and "From" text, drawn on the card.
- Share image (iOS share sheet), Save PNG (add-only Photos permission), Copy card text.
- Save favorites (Theme > Favorites) and Recently used.
- Daily thank-you reminder: local notifications scheduled on the device at a time you choose (bottom of the screen).
- Privacy Policy and Help & Support links open in Safari.

The attached screen recording was captured on a physical iPhone and shows every feature, including the app working in Airplane Mode.
```

## 五、英文回覆（貼到 Resolution Center）

```
Hello App Review Team,

Thank you for your feedback regarding Guideline 5.6. We take this seriously and reviewed the whole app. The app has never contained intentionally hidden features, but we found one behavior that could make the app look different from what was reviewed, and we have removed it in build 4:

- Previous builds downloaded an updated list of card texts from a public Google Sheets CSV when online, which replaced the cards built into the app. Because the online list had fewer cards than the built-in list, the number of cards could differ depending on the network.
- In build 4, the app uses only the 167 cards built into the app. It no longer downloads any content, works fully offline, and card content can change only through App Store updates.
- We also removed web-only maintenance code (a card-data check page and a website update prompt) that came from the shared website code and was never reachable in the app.
- The app now declares both supported languages (Traditional Chinese and English) in Info.plist, and the privacy policy and support pages are available in both languages.

The app has no login, no accounts, no In-App Purchases, no ads, no analytics, no remote configuration, and no features that depend on region, time, or review status. All features are visible on the main screen and are listed in the App Review Notes.

A new screen recording from a physical iPhone is attached. It shows all features, including the app working in Airplane Mode.

If any specific behavior still looks hidden, please let us know which screen or feature, and we will address it right away.

Thank you,
CHE MING PAI
```

### 中文對照（不用貼）
- 我們檢查了整個 App。從來沒有刻意隱藏功能，但找到一個會讓 App 看起來和審查時不同的地方，已在建置版本 4 移除：
  舊版有網路時會下載試算表的卡片清單取代內建卡片，因為線上張數較少，有沒有網路看到的張數會不同。
- 建置版本 4 只用內建的 167 張卡，不下載任何內容，可完全離線使用，卡片只隨 App Store 更新改變。
- 移除了從網站共用程式帶來、App 內本來就無法開啟的維護程式（資料檢查頁、網站更新提示）。
- Info.plist 宣告支援繁體中文與英文；隱私權與支援頁都有兩種語言。
- 沒有登入、帳號、內購、廣告、分析、遠端設定，也沒有依地區、時間或審查狀態改變的功能。
- 附上新的實機錄影（含飛航模式）。如果還有哪個部分看起來像隱藏功能，請告訴我們是哪個畫面或功能。
