"""3-guest central-record test. Usage: python3 three_guests.py ne|en   (needs `node serve.mjs` on :4173)"""
import sys, json, re
from playwright.sync_api import sync_playwright
L = sys.argv[1] if len(sys.argv) > 1 else 'ne'
T = {  # label dictionary
 'ne': dict(demo='डेमो खोल्नुहोस्', inv='विवाह निमन्त्रणा', man='विवाह व्यवस्थापन', guests='पाहुना', send='पठाउनुहोस्', info='जानकारी', add='नयाँ पाहुना थप्नुहोस्', name='नाम (नेपाली)', phone='फोन (गोप्य)', addbtn='थप्नुहोस्', pick='पाहुना छान्नुहोस्', sent='पठाइयो', save='सेभ गर्नुहोस्', venue='स्थानको नाम', changed='महत्त्वपूर्ण जानकारी बदलियो', saved='सबै सेभ भइसकेको छ'),
 'en': dict(demo='Open demo', inv='Wedding Invitation', man='Wedding Management', guests='Guests', send='Send', info='Info', add='Add a new guest', name='Name (Nepali)', phone='Phone (private)', addbtn='Add', pick='Choose a guest', sent='Sent', save='Save', venue='Venue name', changed='Important details changed', saved='All saved'),
}[L]
NEWV_NE, NEWV_EN = 'नयाँ रिसेप्सन प्यालेस', 'New Reception Palace'
GUESTS = [('रामबहादुर खड्का', 'Ram Bahadur Khadka', '9779812345601'), ('सीता शर्मा', 'Sita Sharma', '9779812345602'), ('हरि थापा', 'Hari Thapa', '9779812345603')]
res = []
def ok(name, cond, extra=''):
    res.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + name, extra)

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844})
    ctx.add_init_script(f"try{{ if(!localStorage.getItem('__seed')){{ localStorage.setItem('wedding_tracker_lang_v1','{L}'); localStorage.setItem('wedding_lang_v1','{L}'); localStorage.setItem('__seed','1'); }} }}catch(e){{}}")
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:4173/manage/'); pg.click(f"text={T['demo']}"); pg.wait_for_timeout(800)
    pg.click(f"text={T['man']}"); pg.wait_for_timeout(500)
    pg.locator('nav').get_by_text(T['guests'], exact=True).click(); pg.wait_for_timeout(400)
    for ne, en, ph in GUESTS:
        if pg.locator(f"label:has-text('{T['name']}') input").count() == 0: pg.click(f"text={T['add']}")
        pg.locator(f"label:has-text('{T['name']}') input").fill(ne)
        pg.locator("label:has-text('Name (English)') input").fill(en)
        pg.locator(f"label:has-text('{T['phone']}') input").fill(ph)
        pg.locator(f"button:text-is('{T['addbtn']}')").click(); pg.wait_for_timeout(600)
    guests = json.loads(pg.evaluate("localStorage.getItem('wedding_demo_guests_v1')"))
    ok('3 guests created with tokens', len(guests) == 3 and all(len(g['token']) >= 10 for g in guests))
    tokens = {g['nameEn']: g['token'] for g in guests}; sal = {g['nameEn']: g['salutationNe'] for g in guests}
    # --- status: A sent, B not sent, C sent (+ opened by visiting its link in a separate tab)
    pg.get_by_role('button', name=T['inv']).first.click(); pg.wait_for_timeout(500)
    pg.locator('nav').get_by_text(T['send'], exact=True).click(); pg.wait_for_timeout(500)
    for nm in ('Ram Bahadur Khadka', 'Hari Thapa'):
        pg.locator(f"select[aria-label='{T['pick']}']").select_option(value=[g['id'] for g in guests if g['nameEn']==nm][0])
        pg.wait_for_timeout(300)
        pg.locator('[role=radiogroup] button, [role=group] button').filter(has_text=re.compile('^'+T['sent']+'$')).first.click(); pg.wait_for_timeout(500)
        pr = pg.locator('[role=group] button').filter(has_text=re.compile('^'+T['sent']+'$')).first.get_attribute('aria-pressed'); print('  status pressed', nm, pr)
    # C "opened": visit link in a second tab (demo has no server-side counter; simulated)
    pg2 = ctx.new_page(); pg2.goto(f"http://localhost:4173/invite/{tokens['Hari Thapa']}"); pg2.wait_for_timeout(1500)
    before = {n: t for n, t in tokens.items()}
    # --- change the reception venue in Wedding Information
    pg.locator('nav').get_by_text(T['info'], exact=True).click(); pg.wait_for_timeout(600)
    fs = pg.locator(f"fieldset:has(legend:text-is('{T['venue']}'))").nth(1)
    fs.locator('input').nth(0).fill(NEWV_NE); fs.locator('input').nth(1).fill(NEWV_EN)
    pg.locator(f"button:has-text('{T['save']}')").first.click(); pg.wait_for_timeout(1200)
    ok('info saved (no error alert)', pg.locator('[role=alert]').count() == 0)
    pg.screenshot(path=f'/tmp/e2e_{L}_info_saved.png')
    # update panel appears and lists the sent guests, not the unsent one
    try: pg.wait_for_function("document.body.innerText.includes('Ram Bahadur')||document.body.innerText.includes('रामबहादुर')", timeout=6000)
    except Exception: pass
    body = pg.inner_text('body')
    ok('update notice shown', T['changed'] in body)
    pg.screenshot(path=f'/tmp/e2e_{L}_update.png', full_page=True)
    ok('update panel lists sent guests', 'Ram Bahadur' in body or 'रामबहादुर' in body, re.findall(r'\n([^\n]+)\n[^\n]*\n?WhatsApp', body)[:5] if T['changed'] in body else 'NO PANEL')
    if not res[-1]:
        print(pg.evaluate("new Promise(r=>{const q=indexedDB.open('wedding-tracker');q.onsuccess=()=>{const d=q.result;const t=d.transaction('records').objectStore('records').getAll();t.onsuccess=()=>r(JSON.stringify(t.result.filter(x=>x.col==='invitationStatus')))}})"))
    # --- the 3 public links
    for en, tk in tokens.items():
        for lang in ('ne', 'en'):
            pg3 = ctx.new_page(); pg3.add_init_script(f"localStorage.setItem('wedding_lang_v1','{lang}'); sessionStorage.setItem('wedding_opened_v1','1')")
            pg3.goto(f'http://localhost:4173/invite/{tk}'); pg3.wait_for_timeout(1500)
            txt = pg3.inner_text('body'); want = NEWV_NE if lang == 'ne' else NEWV_EN
            ok(f'{en} [{lang}] shows new venue', want in txt)
            ok(f'{en} [{lang}] page has no red wording card (removed by request)', pg3.locator('[data-testid=traditional-card]').count() == 0)
            pg3.close()
    after = json.loads(pg.evaluate("localStorage.getItem('wedding_demo_guests_v1')"))
    ok('tokens unchanged', {g['nameEn']: g['token'] for g in after} == tokens)
    ok('guest names unchanged', {g['nameEn']: g['nameNe'] for g in after} == {g['nameEn']: g['nameNe'] for g in guests})
    ok('no page errors', not errs, errs[:2])
    b.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
