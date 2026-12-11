"""Phone single-file demo test. Usage: python3 single_demo.py http://localhost:4180/ ne|en"""
import sys, re
from playwright.sync_api import sync_playwright
URL=sys.argv[1]; L=sys.argv[2] if len(sys.argv)>2 else 'ne'
T={'ne':dict(demo='डेमो खोल्नुहोस्',inv='विवाह निमन्त्रणा',man='विवाह व्यवस्थापन',guests='पाहुना',info='जानकारी',add='नयाँ पाहुना थप्नुहोस्',name='नाम (नेपाली)',phone='फोन (गोप्य)',addb='थप्नुहोस्',save='सेभ गर्नुहोस्',venue='स्थानको नाम',prev='Preview',design='डिजाइन'),
   'en':dict(demo='Open demo',inv='Wedding Invitation',man='Wedding Management',guests='Guests',info='Info',add='Add a new guest',name='Name (Nepali)',phone='Phone (private)',addb='Add',save='Save',venue='Venue name',prev='Preview',design='Design')}[L]
G=[('रामबहादुर खड्का','Ram Bahadur Khadka'),('सीता शर्मा','Sita Sharma'),('हरि थापा','Hari Thapa')]
NV=('नयाँ रिसेप्सन प्यालेस','New Reception Palace'); res=[]
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844}); errs=[]
    ctx.add_init_script(f"if(!localStorage.getItem('__s')){{localStorage.setItem('wedding_tracker_lang_v1','{L}');localStorage.setItem('__s','1')}}")
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(URL); pg.click(f"text={T['demo']}"); pg.wait_for_timeout(600)
    pg.click(f"text={T['man']}"); pg.locator('nav').get_by_text(T['guests'],exact=True).click()
    for ne,en in G:
        if pg.locator(f"label:has-text('{T['name']}') input").count()==0: pg.click(f"text={T['add']}")
        pg.locator(f"label:has-text('{T['name']}') input").fill(ne); pg.locator("label:has-text('Name (English)') input").fill(en)
        pg.locator(f"button:text-is('{T['addb']}')").click(); pg.wait_for_timeout(500)
    pg.get_by_role('button',name=T['inv']).first.click(); pg.locator('nav').get_by_text(T['info'],exact=True).click(); pg.wait_for_timeout(500)
    fs=pg.locator(f"fieldset:has(legend:text-is('{T['venue']}'))").nth(1); fs.locator('input').nth(0).fill(NV[0]); fs.locator('input').nth(1).fill(NV[1])
    pg.locator(f"button:has-text('{T['save']}')").first.click(); pg.wait_for_timeout(1000)
    pg.locator('nav').get_by_text(T['prev'],exact=True).click(); pg.wait_for_timeout(500)
    pg.locator('label:has(input[type=checkbox])').click()   # skip opening curtain
    sel=pg.locator('select').first
    ids=sel.locator('option').evaluate_all("o=>o.map(x=>x.value).filter(Boolean)")
    ok('3 guests in preview list',len(ids)==3)
    for lang in ('ne','en'):
        pg.locator(f"[role=group] button:text-is('{'नेपाली' if lang=='ne' else 'English'}')").nth(0 if True else 0).click() if False else None
    for i,gid in enumerate(ids):
        sel.select_option(value=gid); pg.wait_for_timeout(1500)
        txt=pg.frame_locator('iframe').first.locator('body').inner_text(timeout=8000)
        ok(f'guest {i+1} preview NE: new venue',NV[0] in txt); ok(f'guest {i+1} preview NE: own name',G[i][0].split()[0] in txt, '')
    # English invitation language
    pg.locator("[aria-label]").filter(has_text='English').first
    pg.locator("[role=group][aria-label='"+('निमन्त्रणाको भाषा' if L=='ne' else 'Invitation language')+"'] button:text-is('English')").click(); pg.wait_for_timeout(1500)
    txt=pg.frame_locator('iframe').first.locator('body').inner_text(timeout=8000)
    ok('preview EN: new venue',NV[1] in txt)
    pg.locator('nav').get_by_text(T['design'],exact=True).click(); pg.wait_for_timeout(1500)
    dt=pg.frame_locator('iframe').first.locator('body').inner_text(timeout=8000); ok('design editor frame loads',len(dt)>20 and '404' not in dt, dt[:60].replace('\n',' '))
    ok('no page errors',not errs,errs[:2]); b.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
