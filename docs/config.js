// 網站設定（公開檔案：這裡只能放「公開」資訊，絕不可放金鑰、密碼或私人資料）
window.TY_CONFIG = {
  // 版本號：每次修改網站程式時 +1（同時修改 sw.js 的 VERSION）
  version: '3.2.0',
  // Google 試算表「發佈到網路」的 CSV 網址（檔案 → 共用 → 發佈到網路 → 選工作表 → CSV）。
  // 這是「只能讀取」的公開網址，不含任何編輯權限。留空 = 只使用網站內建的 cards.json。
  sheetCsvUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRqt5JfI-dnAWVr6NxSwlEcaKgtMnpxcKZoByWNmGRCm7d4mDgRH0M57rzFPUb7UsMUOsMiqvXAcYsj/pub?gid=1813311561&single=true&output=csv',
  // 讀取試算表的逾時秒數；逾時或失敗時改用最近一次成功同步的卡片或內建卡片
  sheetTimeoutSec: 8
};
