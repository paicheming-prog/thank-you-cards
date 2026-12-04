// 把網站原始碼 ../docs 複製成 App 用的 www/，並加上 App 專用的原生功能轉接（native.js）。
// 網站與 App 共用同一份 index.html／style.css／app.js／cards.json，不需要分開維護。
import { cpSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..'), docs = join(app, '..', 'docs'), www = join(app, 'www');
// App 不需要的網站檔案：Service Worker（App 由 App Store 更新）、PWA manifest、GitHub Pages 設定
const SKIP = new Set(['sw.js', 'manifest.webmanifest', '.nojekyll']);

rmSync(www, { recursive: true, force: true });
cpSync(docs, www, { recursive: true, filter: src => !SKIP.has(basename(src)) });

let html = readFileSync(join(www, 'index.html'), 'utf8');
const tag = '<script src="config.js"></script>';
if (!html.includes(tag)) throw new Error('index.html 找不到 config.js 的 script 標籤');
html = html
  .replace('<html lang="zh-Hant">', '<html lang="zh-Hant" class="native">')
  .replace(/\s*<link rel="manifest"[^>]*>/, '')
  .replace(tag, '<script src="native.js"></script>\n' + tag);
writeFileSync(join(www, 'index.html'), html);

await build({
  entryPoints: [join(app, 'src', 'native.js')],
  outfile: join(www, 'native.js'),
  bundle: true, format: 'iife', target: ['safari16'], minify: true, legalComments: 'none'
});
for (const f of ['index.html', 'app.js', 'i18n.js', 'cards.json', 'native.js', 'privacy.html', 'support.html'])
  if (!existsSync(join(www, f))) console.warn('⚠ www 缺少', f);
console.log('✓ www/ 已由 docs/ 產生');
