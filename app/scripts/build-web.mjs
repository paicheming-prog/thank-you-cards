// 把網站原始碼 ../docs 複製成 App 用的 www/，並加上 App 專用的原生功能轉接（native.js）。
// 網站與 App 共用同一份 index.html／style.css／app.js／cards.json，不需要分開維護。
//
// App 版與網站版的差異（2026-12-08，Apple Guideline 5.6 退件後調整）：
//  - App 只使用內建 cards.json，不連 Google 試算表；卡片內容只隨 App Store 版本更新。
//  - 移除網站專用程式：docs/ 中以 /* WEB-ONLY */ … /* /WEB-ONLY */（HTML 為 <!-- WEB-ONLY --> … <!-- /WEB-ONLY -->）
//    標記的區塊（試算表同步、?check 維護頁、Service Worker 與新版本提示、瀏覽器長按存圖視窗）。
//  - 打包後自動檢查：www/ 內不得出現試算表網址、Service Worker、?check 等字串，否則中止編譯。
import { cpSync, rmSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, transform } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..'), docs = join(app, '..', 'docs'), www = join(app, 'www');
// App 不需要的網站檔案：Service Worker（App 由 App Store 更新）、PWA manifest、GitHub Pages 設定
const SKIP = new Set(['sw.js', 'manifest.webmanifest', '.nojekyll']);

rmSync(www, { recursive: true, force: true });
cpSync(docs, www, { recursive: true, filter: src => !SKIP.has(basename(src)) });

const read = f => readFileSync(join(www, f), 'utf8');
const write = (f, s) => writeFileSync(join(www, f), s);
function strip(src, re, file) {
  if (!re.test(src)) throw new Error(`${file} 找不到 WEB-ONLY 區塊`);
  return src.replace(re, '');
}

// 1) app.js：移除網站專用區塊，並確認語法仍正確
let js = strip(read('app.js'), /\/\* WEB-ONLY \*\/[\s\S]*?\/\* \/WEB-ONLY \*\//g, 'app.js');
if (/\/\* \/?WEB-ONLY \*\//.test(js)) throw new Error('app.js 的 WEB-ONLY 標記沒有成對');
await transform(js, { loader: 'js' });          // 語法錯誤會在這裡中止
write('app.js', js);

// 2) index.html：移除網站專用區塊、PWA manifest、網站頁尾的瀏覽器建議；加上 App 標記與 native.js
let html = strip(read('index.html'), /<!-- WEB-ONLY[\s\S]*?<!-- \/WEB-ONLY -->/g, 'index.html');
const tag = '<script src="config.js"></script>';
if (!html.includes(tag)) throw new Error('index.html 找不到 config.js 的 script 標籤');
html = html
  .replace('<html lang="zh-Hant">', '<html lang="zh-Hant" class="native">')
  .replace(/\s*<link rel="manifest"[^>]*>/, '')
  .replace(/<br><span data-i18n="footer2">[^<]*<\/span>/, '')
  .replace(tag, '<script src="native.js"></script>\n' + tag);
write('index.html', html);

// 3) config.js：App 不讀取試算表
const cfg = read('config.js');
const cfgApp = cfg.replace(/sheetCsvUrl:\s*'[^']*'/, "sheetCsvUrl: ''");
if (cfgApp === cfg) throw new Error('config.js 找不到 sheetCsvUrl');
write('config.js', cfgApp + '// iOS App：只使用內建 cards.json，不連線讀取卡片（卡片隨 App Store 版本更新）\n');

await build({
  entryPoints: [join(app, 'src', 'native.js')],
  outfile: join(www, 'native.js'),
  bundle: true, format: 'iife', target: ['safari16'], minify: true, legalComments: 'none'
});
for (const f of ['index.html', 'app.js', 'i18n.js', 'card-layout.js', 'card-styles.js', 'config.js', 'cards.json', 'native.js', 'privacy.html', 'support.html',
                 'classic/presence.jpg', 'classic/thoughtfulness.jpg', 'classic/encouragement.jpg', 'classic/appreciation.jpg', 'classic/teamwork.jpg', 'fonts/GreatVibes-Regular.ttf'])
  if (!existsSync(join(www, f))) throw new Error('www 缺少 ' + f);

// 4) 檢查：App 內不得留有遠端資料來源或網站專用功能
const FORBID = [/docs\.google\.com/, /serviceWorker/, /has\('check'\)/, /showCheck/, /loadSheet/, /SKIP_WAITING/, /id="sheet"/, /id="toast"/];
for (const f of ['index.html', 'app.js', 'config.js', 'native.js']) {
  const s = read(f);
  for (const re of FORBID) if (re.test(s)) throw new Error(`www/${f} 仍含有網站專用內容：${re}`);
}
console.log('✓ www/ 已由 docs/ 產生（App 版：內建卡片、已移除網站專用程式）', readdirSync(www).length, '個項目');
