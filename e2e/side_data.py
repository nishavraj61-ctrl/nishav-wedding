"""Step 4 (demo mode): the bride's names/dates/venue are her own; the groom's invitation/main is never touched. Needs `node serve.mjs` on :4173."""
import json
from playwright.sync_api import sync_playwright
B='http://localhost:4173'; res=[]
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844}); errs=[]
    ctx.add_init_script("try{localStorage.setItem('wedding_lang_v1','ne');}catch(e){}")
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(B+'/admin'); pg.wait_for_timeout(600); pg.click('button[type=submit]'); pg.wait_for_timeout(1000)
    # groom admin: sets his own names and saves
    pg.fill('#groom-ne','ग्रूमनाम'); pg.fill('#bride-ne','ग्रूमकीदुलही'); pg.click('button:has-text("सेभ गर्नुहोस्")'); pg.wait_for_timeout(900)
    main=json.loads(pg.evaluate("localStorage.getItem('wedding_demo_data_v1')"))
    ok('groom save writes invitation/main',main['groomNe']=='ग्रूमनाम' and main['brideNe']=='ग्रूमकीदुलही')
    ok('no bride document yet',pg.evaluate("localStorage.getItem('wedding_demo_bride_v1')") is None)
    # bride admin starts blank, edits her own names
    pg.click('[data-testid=demo-switch-side]'); pg.wait_for_timeout(900)
    ok("bride admin starts with a blank slate (does not see the groom's names)",pg.input_value('#groom-ne')=='' and pg.input_value('#bride-ne')=='')
    pg.fill('#groom-ne','दुलहीकोवर'); pg.fill('#groom-en','VAR'); pg.fill('#bride-ne','अंकिता'); pg.fill('#bride-en','ANKITA'); pg.click('button:has-text("सेभ गर्नुहोस्")'); pg.wait_for_timeout(900)
    bd=json.loads(pg.evaluate("localStorage.getItem('wedding_demo_bride_v1')") or '{}')
    ok('bride save writes her own document',bd.get('groomNe')=='दुलहीकोवर' and bd.get('brideNe')=='अंकिता',bd.get('groomNe'))
    main2=json.loads(pg.evaluate("localStorage.getItem('wedding_demo_data_v1')"))
    ok("groom's invitation/main is untouched by her save",main2['groomNe']=='ग्रूमनाम' and main2['brideNe']=='ग्रूमकीदुलही' and main2['events']==main['events'] and main2['traditionalInvitation']['details']==main['traditionalInvitation']['details'])
    # guest pages
    for path,want,notwant in (('/family/bride','अंकिता','ग्रूमकीदुलही'),('/family/groom','ग्रूमकीदुलही','अंकिता'),('/','ग्रूमकीदुलही','अंकिता')):
        g=ctx.new_page(); g.goto(B+path); g.evaluate("sessionStorage.setItem('wedding_opened_v1','1')"); g.reload(); g.wait_for_timeout(2000)
        t=g.inner_text('body')
        ok(f'{path}: shows its own family ({want}) and not the other ({notwant})',want in t and notwant not in t)
        g.close()
    # back to groom admin: still his own
    pg.click('[data-testid=demo-switch-side]'); pg.wait_for_timeout(900)
    ok('groom admin still sees only his own names',pg.input_value('#groom-ne')=='ग्रूमनाम')
    ok('no page errors',not errs,errs); b.close()
print(f'{sum(res)}/{len(res)} passed'); raise SystemExit(0 if all(res) else 1)
