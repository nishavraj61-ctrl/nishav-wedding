"""Edge-swipe-back test (touch emulation through CDP). Needs `node serve.mjs` on :4173 after build-all."""
import json, sys
from playwright.sync_api import sync_playwright
B='http://localhost:4173'; res=[]
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x)
GUEST={'id':'g1','token':'RamKhadkaAAAAAAA','nameNe':'रामबहादुर खड्का','nameEn':'Ram Bahadur Khadka','salutationNe':'श्रीमान् रामबहादुर खड्काज्यू','salutationEn':'Mr. Ram','group':'','phone':'','maxAttendees':2,'createdFrom':'invite-admin','createdAt':1}
def swipe(pg,cdp,x0,y0,x1,y1,steps=8):
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x0,'y':y0}]})
    for i in range(1,steps+1):
        cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x0+(x1-x0)*i/steps,'y':y0+(y1-y0)*i/steps}]})
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    pg.wait_for_timeout(450)
with sync_playwright() as p:
    b=p.chromium.launch()
    ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    ctx.add_init_script(f"try{{ localStorage.setItem('wedding_lang_v1','en'); localStorage.setItem('wedding_tracker_lang_v1','en'); localStorage.setItem('wedding_demo_guests_v1', JSON.stringify([{json.dumps(GUEST)}])); sessionStorage.setItem('wedding_opened_v1','1'); }}catch(e){{}}")
    errs=[]
    # ---------- tracker
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); cdp=ctx.new_cdp_session(pg)
    pg.goto(B+'/manage/'); pg.click("text=Open demo"); pg.wait_for_timeout(1000)
    swipe(pg,cdp,6,400,200,405)
    ok('tracker: swipe on the main screen does nothing',pg.locator('text=Wedding Management').count()>0 and pg.url.endswith('/manage/'),pg.url)
    pg.click("button:has-text('Wedding Management')"); pg.wait_for_timeout(500)
    pg.click("nav >> text=More"); pg.wait_for_timeout(400)
    pg.click("text=Events").__class__ if False else None
    items=pg.locator('main button, main a')
    pg.locator("main >> text=/Events|कार्यक्रम/").first.click(); pg.wait_for_timeout(500)
    ok('tracker: nested page open (back bar visible)',pg.locator("button:has-text('More')").count()>0)
    swipe(pg,cdp,6,400,200,405)
    ok('tracker: swipe 1 -> More list',pg.locator("main >> text=/Events|कार्यक्रम/").count()>0 and pg.locator("nav button[aria-current=page]:has-text('More')").count()==1)
    swipe(pg,cdp,6,400,200,405)
    ok('tracker: swipe 2 -> Dashboard',pg.locator("nav button[aria-current=page]:has-text('Dashboard')").count()==1)
    swipe(pg,cdp,6,400,200,405)
    ok('tracker: swipe 3 -> main screen',pg.locator("text=Wedding Invitation").count()>0 and pg.locator("nav").count()==0)
    swipe(pg,cdp,6,400,200,405)
    ok('tracker: extra swipe stays on main screen (site not closed)',pg.locator("text=Wedding Invitation").count()>0 and pg.url.startswith(B))
    # not from the edge -> no navigation
    pg.click("button:has-text('Wedding Management')"); pg.wait_for_timeout(500)
    swipe(pg,cdp,120,400,320,405)
    ok('tracker: swipe not starting at the edge is ignored',pg.locator("nav").count()==1)
    swipe(pg,cdp,6,300,60,640)   # vertical-ish
    ok('tracker: vertical drag at the edge is ignored',pg.locator("nav").count()==1)
    # browser Back also steps one level, no loops
    pg.click("nav >> text=Guests"); pg.wait_for_timeout(300)
    pg.go_back(); pg.wait_for_timeout(500)
    ok('tracker: browser Back from a tab -> Dashboard',pg.locator("nav button[aria-current=page]:has-text('Dashboard')").count()==1)
    pg.go_back(); pg.wait_for_timeout(500)
    ok('tracker: browser Back -> main screen',pg.locator("nav").count()==0)
    # in-app Home button then swipe: no stale history entries
    pg.click("button:has-text('Wedding Management')"); pg.wait_for_timeout(300)
    pg.click("nav >> text=More"); pg.wait_for_timeout(300)
    pg.click("button[aria-label*='Home'], button[aria-label*='मुख्य']"); pg.wait_for_timeout(600)
    ok('tracker: Home button works',pg.locator("nav").count()==0)
    n=pg.evaluate("history.length"); swipe(pg,cdp,6,400,200,405)
    ok('tracker: no extra history created',pg.evaluate("history.length")==n and pg.locator("text=Wedding Invitation").count()>0)
    # ---------- invitation site
    pg2=ctx.new_page(); pg2.on('pageerror',lambda e:errs.append(str(e))); cdp2=ctx.new_cdp_session(pg2)
    pg2.goto(B+'/invite/RamKhadkaAAAAAAA'); pg2.wait_for_timeout(1500)
    url0=pg2.url
    swipe(pg2,cdp2,6,400,200,405)
    ok('invite: first page, swipe stays (no history)',pg2.url==url0)
    pg2.evaluate("sessionStorage.setItem('wedding_opened_v1','1')"); pg2.goto(B+'/invite/RamKhadkaAAAAAAA'); pg2.wait_for_timeout(1500); url0=pg2.url
    pg2.click('[data-testid=open-rsvp]'); pg2.wait_for_timeout(400)
    pg2.evaluate("document.querySelector('a[href*=\"memories\"]').click()"); pg2.wait_for_timeout(800)
    ok('invite: moved to memories',  '/memories' in pg2.url,pg2.url)
    swipe(pg2,cdp2,6,400,200,405)
    ok('invite: swipe goes back to the invitation',pg2.url==url0,pg2.url)
    ok('no page errors',not errs,errs)
    b.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
