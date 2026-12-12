"""Not Sent / Not Opened lists + Messenger. Needs `node serve.mjs` on :4173 after build-all."""
import json, sys
from playwright.sync_api import sync_playwright
B='http://localhost:4173'; res=[]
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x)
NAMES=[('राम खड्का','Ram Khadka','9800000001'),('हरि थापा','Hari Thapa','9800000002'),('सीता राई','Sita Rai','9800000003')]
with sync_playwright() as p:
    b=p.chromium.launch()
    ctx=b.new_context(viewport={'width':390,'height':844},user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',has_touch=True,is_mobile=True,permissions=['clipboard-read','clipboard-write'])
    ctx.add_init_script("try{ if(!localStorage.getItem('__seed')){ localStorage.setItem('wedding_tracker_lang_v1','en'); localStorage.setItem('__seed','1'); } }catch(e){}")
    ctx.route('**://wa.me/**',lambda r:r.fulfill(status=200,body='ok'))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(B+'/manage/'); pg.click("text=Open demo"); pg.wait_for_timeout(800)
    pg.click("button:has-text('Wedding Management')"); pg.wait_for_timeout(400)
    pg.locator('nav').get_by_text('Guests',exact=True).click(); pg.wait_for_timeout(400)
    for ne,en,ph in NAMES:
        if pg.locator("label:has-text('Name') input").count()==0: pg.click("text=Add a new guest")
        pg.locator("label:has-text('Name') input").first.fill(ne)
        pg.locator("label:has-text('Name (English)') input").fill(en)
        pg.locator("label:has-text('Phone') input").fill(ph)
        pg.locator("button:text-is('Add')").click(); pg.wait_for_timeout(500)
    gl=json.loads(pg.evaluate("localStorage.getItem('wedding_demo_guests_v1')")); byn={g['nameEn']:g['token'] for g in gl}; toks=[byn['Ram Khadka'],byn['Hari Thapa'],byn['Sita Rai']]
    ok('3 guests exist',len(toks)==3)
    # simulate: guest 2 opened their link (as the cloud counter would report)
    pg.evaluate("""t=>new Promise((res,rej)=>{const r=indexedDB.open('wedding-tracker');r.onsuccess=()=>{const d=r.result;const tx=d.transaction('opens','readwrite');tx.objectStore('opens').put({token:t,count:2});tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error)}})""",toks[1]); pg.wait_for_timeout(500)
    pg.click("button[aria-label*='Home'], button[aria-label*='मुख्य']"); pg.click("button:has-text('Wedding Invitation')"); pg.wait_for_timeout(600)
    ok('Not Sent card = 3',pg.locator("[data-testid=card-not-sent]").inner_text().split()[0]=='3',pg.locator("[data-testid=card-not-sent]").inner_text())
    ok('Not Opened card = 2',pg.locator("[data-testid=card-not-opened]").inner_text().split()[0]=='2',pg.locator("[data-testid=card-not-opened]").inner_text())
    # Not Opened list: only guests 1 and 3
    pg.click("[data-testid=card-not-opened]"); pg.wait_for_timeout(500)
    rows=pg.locator("[data-testid=status-row]"); txt=pg.inner_text('main')
    ok('Not Opened list: 2 guests, not the one who opened',rows.count()==2 and 'Hari' not in txt and 'हरि' not in txt,rows.count())
    ok('row shows personal link, phone and status',toks[0] in txt and '9800000001' in txt and 'Not sent' in txt or 'not sent' in txt.lower(),txt[:200])
    # search + sort
    pg.fill("input[type=search]",'सीता'); pg.wait_for_timeout(300)
    ok('search narrows to 1',pg.locator("[data-testid=status-row]").count()==1)
    pg.fill("input[type=search]",''); pg.get_by_role('button',name='Newest first').click(); pg.wait_for_timeout(300)
    ok('sort newest first puts Sita first','Sita' in pg.locator("[data-testid=status-row]").first.inner_text() or 'सीता' in pg.locator("[data-testid=status-row]").first.inner_text())
    # WhatsApp from the list = activity only, not 'sent'
    with ctx.expect_page() as np_: pg.locator("[data-testid=status-row]").first.locator("a:has-text('WhatsApp')").click()
    np_.value.close(); pg.wait_for_timeout(400)
    # Messenger (phone UA, app not installed -> link copied, still not 'sent')
    pg.locator("[data-testid=status-row]").first.get_by_role('button',name='Messenger').click(); pg.wait_for_timeout(2200)
    ok('Messenger: honest fallback message shown',pg.locator("[role=status]").count()>0 and ('copied' in pg.locator("[role=status]").first.inner_text() or 'opened' in pg.locator("[role=status]").first.inner_text()),pg.locator("[role=status]").first.inner_text() if pg.locator("[role=status]").count() else '')
    clip=pg.evaluate("navigator.clipboard.readText()")
    ok('Messenger fallback copied the guest personal link','/invite/' in clip,clip)
    # back to overview, status still not 'sent' for everybody
    pg.get_by_role('button',name='Back to overview').click(); pg.wait_for_timeout(400)
    ok('nobody was auto-marked Sent after WhatsApp/Messenger',pg.locator("[data-testid=card-not-sent]").inner_text().split()[0]=='3')
    # user marks one as sent explicitly -> Not Sent = 2, Not Opened unchanged (separate categories)
    pg.click("[data-testid=card-not-sent]"); pg.wait_for_timeout(400)
    ok('Not Sent list shows 3',pg.locator("[data-testid=status-row]").count()==3)
    pg.locator("[data-testid=status-row]").first.get_by_role('button',name='Mark as sent').click(); pg.wait_for_timeout(500)
    ok('Not Sent list shrinks to 2 after marking sent',pg.locator("[data-testid=status-row]").count()==2)
    pg.get_by_role('button',name='Back to overview').click(); pg.wait_for_timeout(300)
    ok('counts update: Not Sent 2, Not Opened still 2',pg.locator("[data-testid=card-not-sent]").inner_text().split()[0]=='2' and pg.locator("[data-testid=card-not-opened]").inner_text().split()[0]=='2')
    # swipe-back style: browser Back from the list returns to overview
    pg.click("[data-testid=card-not-opened]"); pg.wait_for_timeout(300); pg.go_back(); pg.wait_for_timeout(400)
    ok('browser Back closes the list',pg.locator("[data-testid=card-not-sent]").count()==1)
    # SendView has Messenger button
    pg.locator('nav').get_by_text('Send',exact=True).click(); pg.wait_for_timeout(400)
    pg.locator("select").first.select_option(index=1); pg.wait_for_timeout(500)
    ok('Send tab has Send via Messenger + WhatsApp + Copy',pg.locator("[data-testid=send-messenger]").count()==1 and pg.get_by_text('Send via WhatsApp').count()+pg.get_by_text('WhatsApp').count()>0)
    ok('no page errors',not errs,errs)
    b.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
