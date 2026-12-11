"""Full-page screenshots of the public invitation. Usage: python3 shots_all.py OUTDIR [lang]  (needs `node serve.mjs` on :4173)"""
import sys, os
from playwright.sync_api import sync_playwright
out = sys.argv[1]; L = sys.argv[2] if len(sys.argv) > 2 else 'ne'; os.makedirs(out, exist_ok=True)
GUEST = {'id':'g1','token':'RamKhadkaAAAAAAA','nameNe':'रामबहादुर खड्का','nameEn':'Ram Bahadur Khadka','salutationNe':'श्रीमान् रामबहादुर खड्काज्यू','salutationEn':'Mr. Ram Bahadur Khadka','group':'','phone':'','maxAttendees':2,'createdFrom':'invite-admin','createdAt':1}
import json
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, vp in (('m', {'width': 390, 'height': 844}), ('d', {'width': 1280, 'height': 900})):
        ctx = b.new_context(viewport=vp, reduced_motion='reduce')
        ctx.add_init_script(f"try{{ sessionStorage.setItem('wedding_opened_v1','1'); localStorage.setItem('wedding_lang_v1','{L}'); localStorage.setItem('wedding_demo_guests_v1', JSON.stringify([{json.dumps(GUEST)}])); }}catch(e){{}}")
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        for label, path in (('public', '/'), ('guest', '/invite/RamKhadkaAAAAAAA')):
            pg.goto('http://localhost:4173' + path); pg.wait_for_timeout(1500)
            h = pg.evaluate('document.documentElement.scrollHeight')
            for y in range(0, h, 500): pg.evaluate(f'window.scrollTo(0,{y})'); pg.wait_for_timeout(120)
            pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(300)
            pg.screenshot(path=f'{out}/{name}-{label}-{L}.png', full_page=True)
        print(name, 'errors:', errs)
    b.close()
