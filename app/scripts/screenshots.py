"""產生 App Store 截圖（6.9 吋 iPhone：1320×2868）。
用法：npm run build → python -m http.server 8767 --directory www → python scripts/screenshots.py <輸出資料夾> [zh-Hant|en] [medium|large]
"""
import re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
LANG = sys.argv[2] if len(sys.argv) > 2 else 'zh-Hant'
# 尺寸（×3）：medium＝配備動態島的 iPhone（中型顯示器）1206×2622，App Store Connect 必填；large＝大型顯示器 1320×2868（選填）
W, H = (402, 874) if (sys.argv[3] if len(sys.argv) > 3 else 'medium') == 'medium' else (440, 956)
MOCK = re.search(r'MOCK = """(.*?)"""', (Path(__file__).parent / 'test-www.py').read_text(encoding='utf-8'), re.S).group(1)
SAFE_TOP = 62   # 動態島高度：截圖上方留白，模擬實機
# （檔名, 對象代碼, 主題代碼, 捲動到）；介面與卡片語言都用 LANG
shots = [
    ('01_抽一張卡', '', 'all', None),
    ('02_給孩子', 'child', 'encouragement', None),
    ('03_給努力的自己', 'self', 'thoughtfulness', None),
    ('04_每日提醒', 'partner', 'presence', '.reminder'),
]
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge', args=['--lang=en-US'] if LANG == 'en' else [])
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=3, locale='en-US' if LANG == 'en' else 'zh-TW', is_mobile=True, has_touch=True,
                        user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148')
    ctx.add_init_script(MOCK)
    ctx.add_init_script("localStorage.setItem('ty.lang.v1', JSON.stringify({ui:'%s',card:'%s'}))" % (LANG, LANG))
    pg = ctx.new_page()
    pg.goto('http://localhost:8767/', wait_until='networkidle'); pg.wait_for_timeout(1500)
    pg.add_style_tag(content=f'html.native body{{padding-top:{SAFE_TOP}px}}')
    for name, aud, theme, scroll in shots:
        pg.select_option('#audience', aud); pg.select_option('#theme', theme); pg.wait_for_timeout(200)
        pg.evaluate("document.getElementById('status').textContent=''")
        if scroll:
            pg.check('#remind-on'); pg.wait_for_timeout(300)
            pg.evaluate(f"document.querySelector('{scroll}').scrollIntoView({{block:'end'}})")
        else:
            pg.evaluate('window.scrollTo(0,0)')
        pg.wait_for_timeout(200)
        pg.screenshot(path=str(out / f'{name}.png'))
    b.close()
print('saved to', out)
