/* 「謝謝你，真好。」App 專用原生功能轉接（只在 App 內載入，網站不會用到）
 * 提供 window.TY_NATIVE 給共用的 docs/app.js：
 *  - ready / persist：收藏、最近使用、抽卡進度另存到原生 Preferences（iOS 可能清除 WebView 的 localStorage）
 *  - shareImage：iOS 原生分享面板（LINE、訊息、Email…）
 *  - saveToPhotos：直接存入「照片」（只要求「加入照片」權限，不讀取相簿）
 *  - 每日感謝提醒：本機通知，不需伺服器、不上傳任何資料
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';
// App 內建的原生外掛（ios/App/App/CapacitorView.swift 的 PhotoSaverPlugin）
const PhotoSaver = registerPlugin('PhotoSaver');

const PREFIX = 'ty.';
const REMIND_KEY = 'ty.remind.v1';
const SITE = 'https://paicheming-prog.github.io/thank-you-cards/';

// 1) 啟動時把 Preferences 的資料還原到 localStorage，app.js 仍用同步的 localStorage 讀寫
const restore = (async () => {
  try {
    const { keys } = await Preferences.keys();
    for (const k of keys.filter(k => k.startsWith(PREFIX))) {
      const { value } = await Preferences.get({ key: k });
      if (value !== null && localStorage.getItem(k) === null) localStorage.setItem(k, value);
    }
  } catch (e) { console.warn('Preferences 還原失敗', e); }
})();
// 最多等 1.5 秒，避免原生端沒有回應時卡片畫面出不來
const ready = Promise.race([restore, new Promise(r => setTimeout(r, 1500))]);
function persist(key, value) {
  Preferences.set({ key, value: JSON.stringify(value) }).catch(e => console.warn('Preferences 儲存失敗', e));
}

const b64 = dataUrl => dataUrl.slice(dataUrl.indexOf(',') + 1);

async function shareImage(dataUrl, filename) {
  const { uri } = await Filesystem.writeFile({ path: filename, data: b64(dataUrl), directory: Directory.Cache });
  try { await Share.share({ files: [uri], dialogTitle: '分享感謝卡' }); return true; }
  catch (e) { if (/cancel/i.test(String(e && (e.message || e)))) return false; throw e; }
}

async function saveToPhotos(dataUrl) {
  await PhotoSaver.saveImage({ data: dataUrl });
}

/* ---------- 每日感謝提醒 ---------- */
const MESSAGES = [
  '今天，有誰讓你覺得溫暖嗎？抽一張卡，把謝謝說出口。',
  '一句謝謝，就能讓今天更柔軟一點。',
  '想起一個人的好，就讓對方知道吧。',
  '今天也辛苦了，別忘了也謝謝自己。',
  '有沒有一件小事，值得被說聲謝謝？',
  '把那些沒說出口的感謝，送給重要的人。',
  '花一分鐘，給重要的人一張感謝卡。'
];
const IDS = [1, 2, 3, 4, 5, 6, 7].map(d => 100 + d);
async function loadRemind() {
  try { const { value } = await Preferences.get({ key: REMIND_KEY }); return value ? JSON.parse(value) : { on: false, time: '21:00' }; }
  catch (e) { return { on: false, time: '21:00' }; }
}
async function applyRemind(r) {
  await LocalNotifications.cancel({ notifications: IDS.map(id => ({ id })) }).catch(() => {});
  if (!r.on) return true;
  let perm = await LocalNotifications.checkPermissions();
  if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions();
  if (perm.display !== 'granted') return false;
  const [hour, minute] = r.time.split(':').map(Number);
  // 一週七天各排一則（每週重複），讓每天的提醒文字不同
  await LocalNotifications.schedule({
    notifications: IDS.map((id, i) => ({
      id, title: '謝謝你，真好。', body: MESSAGES[i],
      schedule: { on: { weekday: i + 1, hour, minute }, allowWhileIdle: true }
    }))
  });
  return true;
}

function buildReminderUI() {
  const panel = document.getElementById('controls');
  if (!panel) return;
  const box = document.createElement('div');
  box.className = 'reminder';
  box.innerHTML = `
    <label class="remind-row"><span>每日感謝提醒</span><input type="checkbox" id="remind-on" role="switch"></label>
    <div class="remind-time" id="remind-time-row"><label for="remind-time">提醒時間</label><input type="time" id="remind-time" value="21:00"></div>
    <p class="hint" id="remind-hint">每天在這個時間提醒你，想一想今天想謝謝誰。</p>
    <p class="links"><a href="${SITE}privacy.html" target="_blank" rel="noopener">隱私權政策</a>・<a href="${SITE}support.html" target="_blank" rel="noopener">使用說明與支援</a></p>`;
  panel.append(box);
  const on = box.querySelector('#remind-on'), time = box.querySelector('#remind-time'), row = box.querySelector('#remind-time-row'), hint = box.querySelector('#remind-hint');
  const render = r => { on.checked = r.on; time.value = r.time; row.hidden = !r.on; };
  loadRemind().then(r => { render(r); if (r.on) applyRemind(r); });   // 每次開啟重新排程，確保提醒持續有效
  const update = async () => {
    const r = { on: on.checked, time: time.value || '21:00' };
    const ok = await applyRemind(r).catch(() => false);
    if (!ok && r.on) { r.on = false; hint.textContent = '尚未允許通知。請到「設定 → 通知 → 謝謝你真好」開啟「允許通知」後再試一次。'; }
    else hint.textContent = r.on ? `已設定：每天 ${r.time} 提醒你。` : '每天在這個時間提醒你，想一想今天想謝謝誰。';
    render(r);
    await Preferences.set({ key: REMIND_KEY, value: JSON.stringify(r) });
  };
  on.addEventListener('change', update);
  time.addEventListener('change', update);
}

if (Capacitor.isNativePlatform()) {
  window.TY_NATIVE = { platform: Capacitor.getPlatform(), ready, persist, shareImage, saveToPhotos };
  StatusBar.setStyle({ style: Style.Light }).catch(() => {});
  buildReminderUI();
  // 頁尾改成 App 用語（拿掉「建議使用 Safari 或 Chrome」），保留 app.js 會用到的 #ver
  const ft = document.querySelector('footer'), ver = document.getElementById('ver');
  if (ft) { ft.textContent = '原創感謝文案・所有內容只在這支手機上處理，不會上傳。'; if (ver) ft.append(ver); }
}
