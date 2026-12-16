// Service worker：離線使用 + 版本更新。修改網站程式時，請同步修改 VERSION（與 config.js 的 version 相同）。
const VERSION = '3.7.2';
const CACHE = 'ty-shell-' + VERSION;
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'i18n.js', 'card-layout.js', 'card-styles.js', 'config.js', 'cards.json', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/maskable-512.png',
  'icons/favicon-32.png', 'icons/favicon-16.png', 'favicon.ico', 'fonts/GreatVibes-Regular.ttf'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('ty-shell-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

// 同網站檔案：先連網取得最新版（4 秒逾時），失敗才用快取 → 有網路時永遠是最新卡片與程式，沒網路也能開。
// Google 試算表等外部網址不經過快取（由網頁自己保存最近一次成功的資料）。
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await Promise.race([
        fetch(req),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))
      ]);
      if (res && res.ok) cache.put(req.url.split('?')[0] === req.url ? req : req.url.split('?')[0], res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' && await cache.match('index.html'));
      if (hit) return hit;
      throw err;
    }
  })());
});
