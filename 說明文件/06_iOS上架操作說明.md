# iOS App 上架操作說明（照著做就好）

App 程式已完成，放在 GitHub 的 `ios-app` 分支。網站不受影響。
下面是需要**你本人**操作的步驟（登入、付費、憑證）。每做完一大步，跟 Claude 說一聲，再繼續下一步。

---

## 第 1 步：申請 Apple 開發者帳號（約 20 分鐘＋Apple 審核 1～2 天）

1. 用 iPhone 下載「**Apple Developer**」App（App Store 搜尋），用你的 Apple ID 登入。
2. 點「**帳號**」→「**立即註冊**」，選「**個人**」，照畫面填寫真實姓名與地址（會顯示在 App Store 的「開發者」欄位）。
3. 付款 **US$99／年**（約新台幣 3,300 元）。
4. 等 Apple 寄出「Welcome to the Apple Developer Program」email，就完成了。

## 第 2 步：在 App Store Connect 建立 App（約 10 分鐘）

1. 用電腦打開 https://developer.apple.com/account/resources/identifiers/list
   - 點「＋」→「App IDs」→「App」→ 繼續。
   - Description 填 `Thank You Cards`；Bundle ID 選 Explicit，填 **`io.github.paicheming.thankyoucards`**（一個字都不能錯）。
   - 下方不用勾任何功能，按 Continue → Register。
2. 打開 https://appstoreconnect.apple.com →「App」→ 左上「＋」→「新增 App」：
   - 平台：iOS
   - 名稱：**謝謝你，真好。**
   - 主要語言：**繁體中文**
   - 套裝識別碼：選剛剛建立的 `io.github.paicheming.thankyoucards`
   - SKU：`thankyoucards001`
   - 使用者存取權：完整存取權
3. 建好後，在「**App 資訊**」頁找到「**Apple ID**」（一串數字），把數字傳給 Claude（Claude 會填進 codemagic.yaml）。

## 第 3 步：產生 App Store Connect API 金鑰（約 5 分鐘）

1. App Store Connect →「**使用者與存取權限**」→「**整合**」→「App Store Connect API」→「團隊金鑰」→「＋」。
2. 名稱：`Codemagic`；存取權：**App 管理**。
3. 按「產生」後：
   - 記下 **Issuer ID** 和 **金鑰 ID**；
   - 點「**下載 API 金鑰**」（.p8 檔，**只能下載一次**，請存好）。
4. ⚠ 這三樣東西**不要傳給任何人、不要放到 GitHub**，下一步直接貼到 Codemagic。

## 第 4 步：設定 Codemagic（約 15 分鐘）

1. 打開 https://codemagic.io → **Sign up with GitHub**，用 paicheming-prog 帳號登入並授權。
2. 「Add application」→ 選 GitHub → 選 **thank-you-cards** → 專案類型選「**Other**」（使用 codemagic.yaml）。
3. 右上角頭像 →「**Team settings / Personal account**」→「**Integrations**」→「**Developer Portal**」→ Connect：
   - Name：**`ThankYouCards ASC Key`**（要和 codemagic.yaml 一致）
   - Issuer ID、Key ID：貼上第 3 步記下的
   - API key：上傳 .p8 檔
4. 同一頁「**Code signing identities**」→「iOS certificates」→「**Generate certificate**」：
   - 選剛剛的 API key、類型 **Apple Distribution** → 產生，並按「Download」把憑證備份存好（含密碼）。
5. 「iOS provisioning profiles」→「Fetch profiles」：若沒有，選「Generate profile」，類型 **App Store**、Bundle ID `io.github.paicheming.thankyoucards`。

## 第 5 步：第一次雲端編譯（約 15～20 分鐘）

1. Codemagic 打開 thank-you-cards →「**Start new build**」。
2. Branch 選 **`ios-app`**，Workflow 選「**iOS → TestFlight**」→ Start。
3. 成功後，App 會自動上傳到 TestFlight（Apple 處理約 10～30 分鐘）。
4. 如果失敗：把 Codemagic 畫面上紅色的那一步截圖給 Claude。

## 第 6 步：用 TestFlight 在 iPhone 測試

1. App Store Connect → 你的 App →「**TestFlight**」→「內部測試」→ 建立群組 → 加入你自己（和太太，若她也有 Apple ID 並加入你的團隊）。
2. iPhone 下載「**TestFlight**」App → 收到邀請後安裝「謝謝你真好」。
3. 測試清單：
   - [ ] 開啟後顯示卡片；飛航模式下重開仍可使用
   - [ ] 想送給誰／感謝主題篩選、上一張、下一張、隨機抽卡、左右滑動
   - [ ] 分享圖片 → LINE 能收到圖片
   - [ ] 儲存 PNG → 第一次會問「加入照片」權限 → 照片 App 裡看得到
   - [ ] 收藏 → 關掉 App 重開，收藏還在
   - [ ] 每日感謝提醒 → 開啟、設定 2 分鐘後的時間，鎖定畫面等通知
   - [ ] 劉海／動態島與底部橫條沒有擋住內容

## 第 7 步：填寫上架資料並送審

App Store Connect → 你的 App →「1.0 準備提交」：

| 欄位 | 填寫內容 |
|---|---|
| 截圖（6.9 吋） | 上傳 `說明文件/AppStore截圖/` 的 4 張（1320×2868）；英文版頁面用 `AppStore截圖/English/` |
| 宣傳文字 | 把那些沒說出口的感謝，送給重要的人。 |
| 描述 | 見下方 |
| 關鍵字 | 感謝卡,謝謝,卡片,感恩,祝福,伴侶,家人,朋友,同事,鼓勵 |
| 支援網址 | https://paicheming-prog.github.io/thank-you-cards/support.html |
| 行銷網址 | https://paicheming-prog.github.io/thank-you-cards/ |
| 版權 | 2026 你的名字 |
| 類別 | 生活風格（次要：社交） |
| 年齡分級 | 問卷全部選「無」→ 4+ |
| 價格 | 免費 |
| 隱私權政策網址 | https://paicheming-prog.github.io/thank-you-cards/privacy.html |
| App 隱私權 | 「資料收集」選「**否，我們不會從此 App 收集資料**」 |
| 審查備註 | 本 App 不需登入。所有卡片內建、可離線使用；提供原生分享、存入照片、每日本機提醒；支援繁體中文與英文（右上角地球按鈕切換）。 |
| 供應國家 | 「價格與供應狀況」→ 取消勾選**中國大陸**（不需提供安全性評估與 AIGC 聲明） |
| 建置版本 | 選 TestFlight 上測試過的版本 |

**描述（可直接貼上）：**

```
「謝謝你，真好。」幫你把說不出口的感謝，變成一張溫柔的卡片。

・超過 160 張原創感謝文案，分成陪伴、體貼、鼓勵、欣賞、合作五大主題
・支援繁體中文與英文，介面語言和卡片語言可以分開選
・選擇想送給誰：伴侶、孩子、父母、家人、朋友、同事、主管，或努力的自己
・隨機抽卡、上一張／下一張，左右滑動挑選
・寫上收件人與署名，一鍵分享到 LINE、訊息或 Email，或存進照片
・收藏喜歡的卡片，查看最近使用的卡片
・每日感謝提醒：在你選的時間，提醒你想一想今天想謝謝誰
・完全離線可用；不需註冊、沒有廣告，不收集任何個人資料
```

全部填好後按「**加入審查**」→「**提交至 App 審查**」。審核通常 1～3 天，通過後就會出現在 App Store。

---

## 之後怎麼更新

- **改卡片**：照舊在 Google 試算表「cards」修改，網站和 App（連網時）都會自動更新，不用重新上架。
- **改程式或要把新卡內建到 App**：請 Claude 修改後，在 Codemagic 對 `ios-app`（或合併後的 `main`）重新 Start new build，
  再到 App Store Connect 建立新版本送審。

---

## 英文版 App Store 頁面（之後加：App Store Connect → 右上角語言選單「英文（美國）」）

| 欄位 | 內容 |
|---|---|
| 名稱 | Glad You're Here（品牌名稱尚待確認是否與既有 App／商標衝突） |
| 副標題 | Thank-you cards that say it well |
| 宣傳文字 | A little appreciation can make someone's day. |
| 關鍵字 | thank you,gratitude,card,appreciation,kindness,family,friend,partner,coworker,note |

**Description:**

```
Glad You're Here helps you turn the thanks you haven't said yet into a gentle, beautiful card.

- 160+ original thank-you messages in five themes: Being there, Thoughtfulness, Encouragement, Admiration and Teamwork
- Pick who it's for: a partner, child, parents, family, a friend, a colleague, a manager, or yourself
- Draw a random card, or browse and swipe through them
- Add a name and a sign-off, then share it in Messages, LINE or email, or save it to Photos
- Save your favorites and find recently used cards
- Daily thank-you reminder at a time you choose
- English and Traditional Chinese, with separate settings for the app and the card
- Works offline. No sign-up, no ads, and no personal data collected
```
