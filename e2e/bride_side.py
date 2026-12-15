"""Bride-side safety (demo mode): per-family memories + stale-save guard. Needs `node serve.mjs` on :4173."""
import sys
from playwright.sync_api import sync_playwright
B='http://localhost:4173'; A='/home/claude/e2e/assets/'; res=[]
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x)
RAM='RamKhadkaAAAAAAA'; SITA='SitaThapaBBBBBBB'
def G(i,ne,en,side,tok): return {'id':i,'token':tok,'nameNe':ne,'nameEn':en,'salutationNe':ne,'salutationEn':en,'group':'','phone':'','maxAttendees':2,'createdFrom':'invite-admin','createdAt':1,'side':side}
GUESTS=[G('g1','रामबहादुर','Ram Bahadur','groom',RAM),G('g2','सीता थापा','Sita Thapa','bride',SITA)]
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844}); errs=[]
    ctx.add_init_script("try{localStorage.setItem('wedding_lang_v1','en');}catch(e){}")
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(B+'/memories'); pg.evaluate("g=>localStorage.setItem('wedding_demo_guests_v1',JSON.stringify(g))",GUESTS)
    for tok,img in ((RAM,'p5.jpg'),(SITA,'p3.jpg')):
        pg.goto(B+f'/memories?t={tok}'); pg.wait_for_timeout(1200)
        pg.set_input_files('[data-testid=upload-input]',[A+img]); pg.click('[data-testid=upload-send]'); pg.wait_for_timeout(2000)
    # groom admin
    pg.goto(B+'/admin'); pg.wait_for_timeout(600); pg.click('button[type=submit]'); pg.wait_for_timeout(900)
    pg.goto(B+'/admin/memories'); pg.wait_for_timeout(1000)
    ok('groom admin sees only the groom guest upload (1 pending)',pg.locator('[data-testid=pending-item]').count()==1,pg.locator('[data-testid=pending-item]').count())
    pg.locator('[data-testid=approve]').first.click(); pg.wait_for_timeout(700)
    ok('groom approval leaves none pending for groom',pg.locator('[data-testid=no-pending]').count()==1)
    # switch to bride
    pg.goto(B+'/admin'); pg.wait_for_timeout(700); pg.click('[data-testid=demo-switch-side]'); pg.wait_for_timeout(600)
    pg.goto(B+'/admin/memories'); pg.wait_for_timeout(1000)
    ok('bride admin sees only the bride guest upload (1 pending)',pg.locator('[data-testid=pending-item]').count()==1,pg.locator('[data-testid=pending-item]').count())
    ok("bride admin does NOT see groom's approved photo in her list",pg.locator('[data-testid=memory-item]').count()==0,pg.locator('[data-testid=memory-item]').count())
    pg.locator('[data-testid=approve]').first.click(); pg.wait_for_timeout(700)
    ok('bride approval worked',pg.locator('[data-testid=no-pending]').count()==1)
    ok('bride admin now sees her own approved photo only',pg.locator('[data-testid=memory-item]').count()==1,pg.locator('[data-testid=memory-item]').count())
    pub=ctx.new_page(); pub.goto(B+'/memories'); pub.wait_for_timeout(1500)
    ok('public album shows both families photos',pub.locator('[data-testid=memories-grid] button').count()==2,pub.locator('[data-testid=memories-grid] button').count())
    # back to groom: sees only groom item
    pg.goto(B+'/admin'); pg.wait_for_timeout(700); pg.click('[data-testid=demo-switch-side]'); pg.wait_for_timeout(600)
    pg.goto(B+'/admin/memories'); pg.wait_for_timeout(1000)
    ok('groom admin sees only own approved photo',pg.locator('[data-testid=memory-item]').count()==1,pg.locator('[data-testid=memory-item]').count())
    # ---- stale-save guard: two admins editing the shared invitation at once
    ctx.clear_cookies()
    a=ctx.new_page(); a.goto(B+'/admin'); a.wait_for_timeout(800)
    if a.locator('button[type=submit]').count(): a.click('button[type=submit]'); a.wait_for_timeout(900)
    a.locator('button:has-text("डिजाइन → निमन्त्रणा पाठ")').first.click(); a.wait_for_selector('[data-testid=text-editor]')
    a.fill('[data-testid=text-ne-title]','पहिलो admin को शीर्षक')
    c=ctx.new_page(); c.goto(B+'/admin'); c.wait_for_timeout(1000)
    if c.locator('button[type=submit]').count(): c.click('button[type=submit]'); c.wait_for_timeout(900)
    c.locator('button:has-text("डिजाइन → निमन्त्रणा पाठ")').first.click(); c.wait_for_selector('[data-testid=text-editor]')
    c.fill('[data-testid=text-ne-wedding]','दोस्रो admin को शब्द'); c.click('button:has-text("सेभ गर्नुहोस्")'); c.wait_for_timeout(1200)
    ok('second admin saved normally','सेभ भयो' in c.inner_text('body'))
    a.wait_for_timeout(500)
    a.click('button:has-text("सेभ गर्नुहोस्")'); a.wait_for_timeout(1200)
    ok('first admin is blocked from overwriting (stale-save message)','अर्को admin' in a.inner_text('body'))
    ok('first admin typed text is kept (nothing lost)',a.input_value('[data-testid=text-ne-title]')=='पहिलो admin को शीर्षक')
    c.reload(); c.wait_for_timeout(1000)
    if c.locator('button[type=submit]').count(): c.click('button[type=submit]'); c.wait_for_timeout(900)
    c.locator('button:has-text("डिजाइन → निमन्त्रणा पाठ")').first.click(); c.wait_for_selector('[data-testid=text-editor]')
    ok("second admin's saved change survived",c.input_value('[data-testid=text-ne-wedding]')=='दोस्रो admin को शब्द')
    # after reloading, the first admin can save again
    a.reload(); a.wait_for_timeout(1000)
    if a.locator('button[type=submit]').count(): a.click('button[type=submit]'); a.wait_for_timeout(900)
    a.locator('button:has-text("डिजाइन → निमन्त्रणा पाठ")').first.click(); a.wait_for_selector('[data-testid=text-editor]')
    a.fill('[data-testid=text-ne-title]','पहिलो फेरि'); a.click('button:has-text("सेभ गर्नुहोस्")'); a.wait_for_timeout(1200)
    ok('after reload the first admin saves fine','सेभ भयो' in a.inner_text('body'))
    # ---- bride-side wording: same card, her own text
    d=ctx.new_page(); d.goto(B+'/admin'); d.wait_for_timeout(800)
    if d.locator('button[type=submit]').count(): d.click('button[type=submit]'); d.wait_for_timeout(900)
    if 'दुलहा' in d.inner_text('[data-testid=my-side]'): d.click('[data-testid=demo-switch-side]'); d.wait_for_timeout(600)
    ok('now acting as bride admin','दुलही' in d.inner_text('[data-testid=my-side]'))
    for i,v in (('groom-ne','वर'),('groom-en','VAR'),('bride-ne','वधू'),('bride-en','VADHU')): d.fill('#'+i,v)  # her own names (her side starts blank)
    d.locator('button:has-text("डिजाइन → निमन्त्रणा पाठ")').first.click(); d.wait_for_selector('[data-testid=text-editor]')
    d.fill('[data-testid=text-ne-title]','वधू पक्षको हार्दिक आमन्त्रण'); d.click('[data-testid=text-lang-en]'); d.fill('[data-testid=text-en-title]','Bride Side Warm Invitation'); d.click('[data-testid=text-lang-ne]'); d.click('button:has-text("सेभ गर्नुहोस्")'); d.wait_for_timeout(1200)
    ok('bride admin saved her wording','सेभ भयो' in d.inner_text('body'))
    def card(tok):
        q=ctx.new_page(); q.goto(B+f'/invite/{tok}'); q.evaluate("sessionStorage.setItem('wedding_opened_v1','1')"); q.reload(); q.wait_for_timeout(1500)
        t=q.inner_text('[data-testid=card-title]'); q.close(); return t
    ok("bride's guest sees the bride-side wording",'Bride Side Warm Invitation' in card(SITA),card(SITA))
    ok("groom's guest still sees the shared wording",'Bride Side' not in card(RAM),card(RAM))
    d.reload(); d.wait_for_timeout(1000)
    if d.locator('button[type=submit]').count(): d.click('button[type=submit]'); d.wait_for_timeout(900)
    d.locator('button:has-text("डिजाइन → निमन्त्रणा पाठ")').first.click(); d.wait_for_selector('[data-testid=text-editor]')
    ok('bride wording persists in her editor',d.input_value('[data-testid=text-ne-title]')=='वधू पक्षको हार्दिक आमन्त्रण')
    ok('no page errors',not errs,errs)
    b.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
