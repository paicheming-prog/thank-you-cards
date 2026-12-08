# App Review 回覆（Guideline 2.1 - Information Needed，2026-12-07）

Apple 要求補充說明。下面英文全文要貼兩個地方：
1. App Store Connect →「App 審查」的訊息回覆（Resolution Center）
2. 「iOS App 版本 1.0」→「App 審查資訊」→「備註」欄（之後每次送審都會參考）

另外要附上一段 iPhone 實機螢幕錄影（見本檔最下方）。

---

## 英文回覆（直接複製貼上）

```
Hello App Review Team,

Thank you for reviewing our app. Please find the requested information below. A screen recording captured on a physical iPhone is attached.

1. Screen recording
Attached. It starts from launching the app and shows the typical flow: choosing a language on first launch, drawing and browsing cards, filtering by recipient and theme, adding an optional name and sign-off, sharing the card image, saving it to Photos, adding a favorite, switching the language, and turning on the daily reminder.
The app has no account registration, no login, no user-generated content shared with other users, and no paid content.

2. Purpose and target audience
"謝謝你，真好。" (English name: Glad You're Here) helps people express gratitude that is often left unsaid. Users pick one of 160+ original thank-you messages, written in Traditional Chinese and English and grouped into five themes (Being there, Thoughtfulness, Encouragement, Admiration, Teamwork). The app turns the message into a card image they can send to a partner, child, parents, family, a friend, a colleague, a manager, or themselves.
Target audience: general users of all ages who want a simple, warm way to say thank you. The app is free, has no ads, and collects no personal data.

3. How to use the main features (no login or sample files needed)
- On first launch, choose a language and tap Start.
- Tap "Draw a card" for a random card, or use Back / Next (or swipe the card) to browse.
- Use "Who is it for?" and "Theme" to filter the cards.
- Optionally type a recipient name ("To") and a sign-off ("From"); they are drawn on the card.
- Tap "Share image" to open the iOS share sheet, or "Save PNG" to save the card to Photos (the app requests add-only Photos permission).
- Tap "Save" (heart) to add a favorite; favorites appear under Theme > Favorites.
- Tap the globe icon at the top right to change the app language and the card language separately.
- Turn on "Daily thank-you reminder" to schedule a local notification at a chosen time.

4. External services
- Google Sheets (read-only, publicly published CSV): used only to download updated card texts. No user data is sent. If it is unreachable, the app uses the cards built into the app, so it works fully offline.
- GitHub Pages: hosts the privacy policy and support pages, opened in the browser.
- Apple system features only: share sheet, Photos (add only), and local notifications (scheduled on the device, no server).
The app does not use any login, analytics, advertising, payment, or AI services.

5. Regional differences
The app works the same way in all regions where it is available. The interface and cards are available in Traditional Chinese and English, selectable by the user. The app is not distributed in mainland China.

6. Regulated industry / third-party material
Not applicable. The app is not in a regulated industry. All card texts, illustrations, and the app icon are original content created by the developer. No third-party protected material is used.

7. In-App Purchase
None. The app is completely free with no In-App Purchases, subscriptions, or ads.

Thank you,
CHE MING PAI
```

## 中文對照（給你看的，不用貼）

1. 螢幕錄影：已附上，從打開 App 開始，示範選語言、抽卡、篩選、填收件人署名、分享、存照片、收藏、切換語言、每日提醒。沒有帳號、登入、使用者互相分享的內容、付費內容。
2. 用途與對象：幫人把說不出口的感謝變成卡片；160+ 張原創中英文文案、五大主題；給所有想說謝謝的一般使用者；免費、無廣告、不收集資料。
3. 使用說明：不用登入；列出抽卡、篩選、分享、存照片、收藏、切換語言、提醒的操作。
4. 外部服務：Google 試算表（唯讀，只下載卡片文字，不送出使用者資料，連不上就用內建卡片）、GitHub Pages（隱私權與支援頁）、Apple 系統功能。沒有登入、分析、廣告、付款、AI 服務。
5. 地區差異：各地區功能相同；繁中與英文可選；不在中國大陸上架。
6. 法規／第三方內容：不適用；文案、插畫、圖示都是原創。
7. App 內購買：沒有，完全免費。

## iPhone 螢幕錄影步驟

1. 先開啟螢幕錄影按鈕：iPhone「設定」→「控制中心」→ 把「螢幕錄製」加進來（新版 iOS 已內建可略過）。
2. 先把 App 完全關掉；如果想錄到語言選擇畫面，可先刪除 App 再從 TestFlight 重新安裝。
3. 從右上角往下滑打開控制中心 → 按「螢幕錄製」（圓點圖示），倒數 3 秒。
4. 回主畫面，點 App 圖示打開，依序操作（約 1～2 分鐘）：
   選語言 → 開始使用 → 隨機抽卡 → 下一張／滑動 → 想送給誰選「孩子」→ 感謝主題選「鼓勵」→
   收件人打「親愛的你」、署名打「我」→ 分享圖片（叫出分享面板後關閉即可）→ 儲存 PNG（允許加入照片）→
   按收藏 → 地球按鈕切換成 English → 往下打開每日感謝提醒。
5. 打開控制中心再按一次錄製按鈕結束，影片會存在「照片」。
6. 上傳：在 App Store Connect 回覆訊息時，點「附件」上傳這段影片（建議用電腦網頁上傳；影片可先用 AirDrop 或 iCloud 照片傳到電腦）。
