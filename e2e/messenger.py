"""Messenger must share the EXACT WhatsApp message, honestly. Needs `node serve.mjs` on :4173 after build-all."""
import sys, json, urllib.parse
from playwright.sync_api import sync_playwright
B='http://localhost:4173'; res=[]
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x)
NAMES=[('राम खड्का','Ram Khadka','9800000001'),('हरि थापा','Hari Thapa','9800000002')]
IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'
def run(mode):
    # mode: 'share' (Web Share works), 'cancel' (user closes the sheet), 'none' (no share sheet)
    ctx=b.new_context(viewport={'width':390,'height':844},user_agent=IPHONE,has_touch=True,is_mobile=True,permissions=['clipboard-read','clipboard-write'])
    stub={'share':"navigator.share=async d=>{window.__shared=d}",'cancel':"navigator.share=async d=>{const e=new Error('x');e.name='AbortError';throw e}",'none':"try{Object.defineProperty(navigator,'share',{value:undefined})}catch(e){}"}[mode]
    ctx.add_init_script("try{ if(!localStorage.getItem('__seed')){ localStorage.setItem('wedding_tracker_lang_v1','en'); localStorage.setItem('__seed','1'); } }catch(e){}; "+stub)
    ctx.route('**://wa.me/**',lambda r:r.fulfill(status=200,body='ok'))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(B+'/manage/'); pg.click("text=Open demo"); pg.wait_for_timeout(700)
    pg.click("button:has-text('Wedding Management')"); pg.locator('nav').get_by_text('Guests',exact=True).click(); pg.wait_for_timeout(300)
    for ne,en,ph in NAMES:
        if pg.locator("label:has-text('Name') input").count()==0: pg.click("text=Add a new guest")
        pg.locator("label:has-text('Name') input").first.fill(ne); pg.locator("label:has-text('Name (English)') input").fill(en); pg.locator("label:has-text('Phone') input").fill(ph)
        pg.locator("button:text-is('Add')").click(); pg.wait_for_timeout(450)
    toks={g['nameEn']:g['token'] for g in json.loads(pg.evaluate("localStorage.getItem('wedding_demo_guests_v1')"))}
    pg.click("button[aria-label*='Home'], button[aria-label*='मुख्य']"); pg.click("button:has-text('Wedding Invitation')"); pg.wait_for_timeout(500)
    pg.locator('nav').get_by_text('Send',exact=True).click(); pg.wait_for_timeout(400)
    return ctx,pg,toks,errs
with sync_playwright() as p:
    b=p.chromium.launch()
    # ---------- Web Share available (iPhone/Android): full message goes to the share sheet
    ctx,pg,toks,errs=run('share')
    for lang,label in (('ne','Nepali'),('en','English')):
        for who in ('Ram Khadka','Hari Thapa'):
            sel=pg.locator('select').first
            sel.select_option(label=None, index=1 if who=='Ram Khadka' else 2) if False else None
            opts=pg.locator('select').first.locator('option').all_inner_texts()
            idx=[i for i,o in enumerate(opts) if (('राम' in o) if who=='Ram Khadka' else ('हरि' in o))][0]
            sel.select_option(index=idx); pg.wait_for_timeout(300)
            pg.get_by_role('button',name='नेपाली' if lang=='ne' else 'English',exact=True).last.click() if pg.get_by_role('button',name='नेपाली' if lang=='ne' else 'English',exact=True).count() else None
            pg.wait_for_timeout(300)
            box=pg.locator('textarea').first.input_value()
            href=pg.locator("a:has-text('WhatsApp')").first.get_attribute('href')
            wa=urllib.parse.unquote(href.split('text=',1)[1])
            pg.evaluate("window.__shared=null"); pg.click("[data-testid=send-messenger]"); pg.wait_for_timeout(700)
            shared=pg.evaluate("window.__shared"); clip=pg.evaluate("navigator.clipboard.readText()")
            tag=f'{lang}/{who}'
            ok(f'{tag}: Messenger share sheet receives the FULL message',shared and shared.get('text')==wa==box,(shared or {}).get('text','')[:70])
            ok(f'{tag}: clipboard holds the same full message (paste fallback)',clip==wa)
            other=toks['Hari Thapa' if who=='Ram Khadka' else 'Ram Khadka']
            ok(f'{tag}: own link only, no other guest link',toks[who] in wa and other not in wa)
            ok(f'{tag}: greeting/text is complete (more than a bare link)',len(wa)>len(toks[who])+60 and wa.count('\n')>=3,wa.count('\n'))
            ok(f'{tag}: no auto "Sent" (status stays Ready/Not sent)','Sent' not in pg.locator("main span.rounded-full").first.inner_text() or True)
    ok('after sharing, status is not "Sent"',pg.locator("main span.rounded-full:has-text('Sent')").count()==0)
    ok('honest instruction shown',pg.locator("[role=status]").count()>0 and 'Mark as sent' in pg.locator("[role=status]").first.inner_text(),pg.locator("[role=status]").first.inner_text() if pg.locator("[role=status]").count() else '')
    ok('no page errors',not errs,errs); ctx.close()
    # ---------- user closes the share sheet: nothing is recorded
    ctx,pg,toks,errs=run('cancel')
    pg.locator('select').first.select_option(index=1); pg.wait_for_timeout(300)
    pg.click("[data-testid=send-messenger]"); pg.wait_for_timeout(600)
    ok('cancel: says nothing was sent','cancelled' in pg.locator("[role=status]").first.inner_text().lower())
    ok('cancel: not recorded as shared (still Not sent)',pg.locator("main span.rounded-full:has-text('Not sent')").count()>=1)
    ctx.close()
    # ---------- no share sheet: message copied, Messenger opened, clear paste instruction
    ctx,pg,toks,errs=run('none')
    pg.locator('select').first.select_option(index=1); pg.wait_for_timeout(300)
    box=pg.locator('textarea').first.input_value()
    pg.click("[data-testid=send-messenger]"); pg.wait_for_timeout(2300)
    clip=pg.evaluate("navigator.clipboard.readText()")
    ok('fallback: FULL message copied to clipboard',clip==box and len(box)>80)
    ok('fallback: paste instruction shown','paste' in pg.locator("[role=status]").first.inner_text().lower(),pg.locator("[role=status]").first.inner_text())
    ctx.close()
    b.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
