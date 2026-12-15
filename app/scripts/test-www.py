"""在電腦上用 Edge 模擬 iPhone 測試 App 版網頁（www/）。
模擬 Capacitor iOS 原生橋接：Preferences、分享、存照片、通知都回傳成功，並記錄 App 呼叫了哪些原生功能。
用法：先 npm run build，再 python scripts/test-www.py <輸出資料夾>（需另開 python -m http.server 8767 --directory www）
"""
import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
URL = 'http://localhost:8767/'
MOCK = """
window.__calls = []; window.__prefs = JSON.parse(sessionStorage.getItem('mockPrefs') || '{}');
window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };   // 讓 Capacitor 判斷為 iOS
const M = (name, ms) => ({ name, methods: ms.map(n => ({ name: n, rtype: 'promise' })) });
const P = window.__prefs, save = () => sessionStorage.setItem('mockPrefs', JSON.stringify(P));
const H = {
  'Preferences.keys': () => ({ keys: Object.keys(P) }),
  'Preferences.get': o => ({ value: P[o.key] ?? null }),
  'Preferences.set': o => { P[o.key] = o.value; save(); return {}; },
  'LocalNotifications.checkPermissions': () => ({ display: 'granted' }),
  'LocalNotifications.requestPermissions': () => ({ display: 'granted' }),
  'LocalNotifications.schedule': o => { window.__scheduled = o.notifications; return { notifications: o.notifications.map(n => ({ id: n.id })) }; },
  'Filesystem.writeFile': o => ({ uri: 'file:///cache/' + o.path }),
};
window.Capacitor = {
  PluginHeaders: [M('Preferences', ['keys', 'get', 'set']), M('Share', ['share']), M('Filesystem', ['writeFile']),
    M('LocalNotifications', ['schedule', 'cancel', 'checkPermissions', 'requestPermissions']), M('StatusBar', ['setStyle']),
    M('PhotoSaver', ['saveImage'])],
  nativePromise(plugin, method, o) {
    window.__calls.push(plugin + '.' + method + (plugin === 'PhotoSaver' ? ':' + String(o.data).slice(0, 22) : ''));
    const f = H[plugin + '.' + method];
    return new Promise(r => setTimeout(() => r(f ? f(o || {}) : {}), 5));
  }
};
"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge')
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                        user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148')
    ctx.add_init_script(MOCK)
    pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    ext = []; ctx.on('request', lambda q: 'localhost' not in q.url and not q.url.startswith('data:') and ext.append(q.url))
    pg.goto(URL, wait_until='networkidle'); pg.wait_for_timeout(1200)
    r = {}
    r['welcome'] = pg.is_visible('#welcome')
    pg.screenshot(path=str(out / 'app_welcome.png'))
    pg.click('#w-start'); pg.wait_for_timeout(800)
    # V3.6：選完語言接著選卡片風格（兩張實際卡面預覽）→ 選經典
    r['styleSheetOnFirstRun'] = pg.is_visible('#stylesheet')
    pg.screenshot(path=str(out / 'app_style_pick.png'))
    pg.click('.style-opt[data-style="classic"]'); pg.wait_for_timeout(1000)
    pg.click('#ss-done'); pg.wait_for_timeout(300)
    r['stylePref'] = pg.evaluate("window.__prefs['ty.style.v1']")
    r['classicLayout'] = pg.evaluate("document.getElementById('card').dataset.layout")
    # V3.7：卡面文字大小滑桿（經典），設定存到原生 Preferences
    pg.click('#style-btn'); pg.wait_for_timeout(500); pg.click('#sz-open'); pg.wait_for_timeout(500)
    pg.evaluate("(() => { const s = document.getElementById('sz-body'); s.value = 52; s.dispatchEvent(new Event('input')); })()"); pg.wait_for_timeout(500)
    pg.screenshot(path=str(out / 'app_text_size.png'))
    pg.click('#ss-done'); pg.wait_for_timeout(300)
    r['textSizePref'] = pg.evaluate("window.__prefs['ty.textSize.v2']")
    r['textSizeLayout'] = pg.evaluate("document.getElementById('card').dataset.layout")
    r['langPref'] = pg.evaluate("window.__prefs['ty.lang.v1']")
    r['native'] = pg.evaluate('!!window.TY_NATIVE && window.TY_NATIVE.platform')
    r['htmlClass'] = pg.evaluate('document.documentElement.className')
    r['sw'] = pg.evaluate("'serviceWorker' in navigator ? navigator.serviceWorker.controller : 'n/a'")
    r['footer'] = pg.inner_text('footer')
    r['position'] = pg.inner_text('#position')
    pg.screenshot(path=str(out / 'app_top.png'))
    # 收藏 → 應同步寫入 Preferences
    pg.click('#fav'); pg.wait_for_timeout(100)
    r['favPref'] = pg.evaluate("window.__prefs['ty.fav.v1']")
    # 分享 / 存照片
    pg.click('#share'); pg.wait_for_timeout(300); r['shareStatus'] = pg.inner_text('#status')
    pg.click('#save'); pg.wait_for_timeout(300); r['saveStatus'] = pg.inner_text('#status')
    # App 版已移除網站專用元素（長按存圖視窗、新版本提示、?check 檢查頁）
    r['webOnlyRemoved'] = pg.evaluate("['sheet','toast','check'].every(id => !document.getElementById(id))")
    # 每日提醒
    pg.check('#remind-on'); pg.wait_for_timeout(300)
    pg.fill('#remind-time', '08:30'); pg.dispatch_event('#remind-time', 'change'); pg.wait_for_timeout(300)
    r['remindHint'] = pg.inner_text('#remind-hint')
    r['scheduled'] = pg.evaluate("(window.__scheduled||[]).map(n => n.schedule.on)")
    pg.screenshot(path=str(out / 'app_full.png'), full_page=True)
    # 重開 App（清掉 localStorage，模擬 iOS 清除 WebView 資料）→ 收藏應從 Preferences 還原
    pg.evaluate('localStorage.clear()'); pg.reload(wait_until='networkidle'); pg.wait_for_timeout(1500)
    r['favAfterRestore'] = pg.inner_text('#fav')
    r['textSizeAfterRestore'] = pg.evaluate("document.getElementById('card').dataset.layout")
    r['styleAfterRestore'] = [pg.inner_text('#style-btn'), pg.evaluate("document.getElementById('card').dataset.layout")]
    r['remindAfterRestore'] = pg.evaluate("[document.getElementById('remind-on').checked, document.getElementById('remind-time').value]")
    r['welcomeAfterRestore'] = pg.is_visible('#welcome')
    r['mainVisibleAfterRestore'] = pg.evaluate("getComputedStyle(document.querySelector('main')).visibility")
    # 介面與卡片改成英文 → 提醒文字、頁尾、通知內容跟著換
    pg.click('#lang-btn'); pg.select_option('#ui-lang', 'en'); pg.select_option('#card-lang', 'en'); pg.click('#ls-done'); pg.wait_for_timeout(500)
    r['en_remindLabel'] = pg.inner_text('#remind-label'); r['en_footer'] = pg.inner_text('footer')
    r['en_notif'] = pg.evaluate("(window.__scheduled||[]).slice(-1).map(n => n.title + ' / ' + n.body)")
    r['en_position'] = pg.inner_text('#position')
    pg.screenshot(path=str(out / 'app_en.png'), full_page=True)
    r['calls'] = sorted(set(pg.evaluate('window.__calls')))
    # 離線：擋掉所有外部網路，App 仍用內建卡片
    off = ctx.new_page(); off.route('**/*', lambda rt: rt.abort() if 'localhost' not in rt.request.url else rt.continue_())
    off.on('pageerror', lambda e: errs.append('offline: ' + str(e)))
    off.on('console', lambda m: m.type == 'error' and errs.append('offline console: ' + m.text))
    off.goto(URL, wait_until='load'); off.wait_for_timeout(4000)
    r['offlineCount'] = off.evaluate("[...document.querySelectorAll('#theme option')].map(o => o.textContent)[0] || '（沒有選項）'")
    r['externalRequests'] = ext   # App 不應連到任何外部網址（卡片全部內建）
    r['errors'] = errs
    b.close()
print(json.dumps(r, ensure_ascii=False, indent=1))
