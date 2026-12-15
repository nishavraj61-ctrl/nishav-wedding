"""Premium invitation E2E (390px). Needs `vite preview` of wedding-invite on :4190."""
import sys, json
from playwright.sync_api import sync_playwright
B='http://localhost:4190'; A='/home/claude/e2e/assets/'; res=[]
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x)
GUEST={'id':'g1','token':'RamKhadkaAAAAAAA','nameNe':'रामबहादुर खड्का','nameEn':'Ram Bahadur Khadka','salutationNe':'श्रीमान् रामबहादुर खड्काज्यू','salutationEn':'Mr. Ram Bahadur Khadka','group':'','phone':'','maxAttendees':2,'createdFrom':'invite-admin','createdAt':1}
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844},has_touch=False); errs=[]
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    # ---- admin: login (demo) and upload
    pg.goto(B+'/admin/media'); pg.wait_for_timeout(800)
    pg.click('button[type=submit]'); pg.wait_for_timeout(800)
    ok('admin media page opens',pg.locator('[data-testid=media-admin]').count()==1)
    pg.set_input_files('[data-testid=music-input]',A+'song.wav'); pg.wait_for_timeout(1200)
    ok('music uploaded + selected',pg.locator('[data-testid=track]').count()==1 and pg.locator('input[type=radio]').nth(1).is_checked())
    pg.locator('[data-testid=track] button:has-text("Preview")').click(); pg.wait_for_timeout(600)
    ok('music preview plays',pg.evaluate("!document.querySelector('audio').paused"))
    pg.locator('[data-testid=track] button:has-text("रोक्नुहोस्")').click()
    cats=['together','bride','groom','memory','prewedding']
    for i,c in enumerate(cats):
        pg.select_option('select[aria-label="New photo category"]',c)
        pg.set_input_files('[data-testid=photo-input]',A+f'p{i+1}.jpg'); pg.wait_for_timeout(900)
    ok('5 photos added',pg.locator('[data-testid=photo-item]').count()==5)
    pg.locator('[aria-label="Caption Nepali"]').first.fill('हाम्रो पहिलो भेट'); pg.locator('[aria-label="Caption English"]').first.fill('Our first meeting')
    pg.locator('[aria-label="Move down"]').first.click()   # reorder: first goes to 2nd
    pg.screenshot(path='/tmp/pm_admin.png',full_page=True)
    pg.click('[data-testid=media-save]'); pg.wait_for_timeout(1200)
    ok('saved (no unsaved notice)','सबै सेभ भएको छ' in pg.inner_text('body'))
    # ---- guest link
    pg.evaluate("g=>localStorage.setItem('wedding_demo_guests_v1',JSON.stringify([g]))",GUEST)
    g=ctx.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.goto(B+f"/invite/{GUEST['token']}"); g.wait_for_timeout(2000)
    g.screenshot(path='/tmp/pm_curtain.png')
    btn=g.locator('button').filter(has_text='निमन्त्रणा खोल्नुहोस्').first; btn.click(); g.wait_for_timeout(4500)
    g.evaluate("window.scrollTo(0,0)"); g.screenshot(path='/tmp/pm_card.png',full_page=False)
    ok('music starts after first tap',g.evaluate("(()=>{const a=document.querySelector('audio');return !!a && !a.paused})()"))
    # order check by Y position
    yy=lambda tid: g.evaluate("t=>{const e=document.querySelector('[data-testid='+t+']');return e?e.getBoundingClientRect().top+scrollY:-1}",tid)
    ys=[yy('card-title'),yy('card-guest')]
    ok('order on the card: title (हार्दिक निमन्त्रणा) above the guest name',all(v>0 for v in ys) and ys==sorted(ys),str([int(v) for v in ys]))
    ok('guest name from link',g.locator('text=श्रीमान् रामबहादुर खड्काज्यू').count()>=1)
    # music controls
    tg=g.locator('[data-testid=music-toggle]'); tg.click(); g.wait_for_timeout(300)
    ok('OFF stops music',g.evaluate("document.querySelector('audio').paused") and 'OFF' in tg.inner_text())
    g.reload(); g.wait_for_timeout(1500)
    ok('preference remembered after reload (still OFF)','OFF' in g.locator('[data-testid=music-toggle]').inner_text())
    g.locator('[data-testid=music-toggle]').click(); g.wait_for_timeout(500)
    ok('ON restarts music',g.evaluate("!document.querySelector('audio').paused"))
    ok('guests see only the ON/OFF pill: no volume slider, no settings button',g.locator('[data-testid=music] button').count()==1 and g.locator('[data-testid=music-volume]').count()==0 and g.locator('[data-testid=music] button[aria-expanded]').count()==0)
    ok('guest has no language switch',g.locator('[role=group][aria-label=Language]').count()==0)
    # gallery
    g.evaluate("document.getElementById('gallery').scrollIntoView()"); g.wait_for_timeout(1000)
    ok('gallery opens in GRID view by default (5 photos)',g.locator('[data-testid=grid] button').count()==5 and g.get_attribute('[data-testid=view-grid]','aria-pressed')=='true' and g.locator('[data-testid=slideshow]').count()==0)
    g.click('[data-testid=view-slide]'); g.wait_for_timeout(700)
    ok('guest can switch to single/slideshow view',g.locator('[data-testid=slideshow]').count()==1)
    ok('gallery visible with 5 photos',g.locator('[data-testid=slideshow] img').count()==5)
    ok('caption reorder: first photo is 2nd item', 'Our first meeting' not in g.evaluate("document.querySelectorAll('[data-testid=slideshow] img')[0].alt"))
    g.screenshot(path='/tmp/pm_gallery.png')
    sl=g.locator('[data-testid=slideshow]'); bb=sl.bounding_box()
    g.mouse.move(bb['x']+bb['width']-40,bb['y']+bb['height']/2); g.mouse.down(); g.mouse.move(bb['x']+40,bb['y']+bb['height']/2,steps=8); g.mouse.up(); g.wait_for_timeout(900)
    tr=g.evaluate("document.querySelector('[data-testid=slideshow] > div').style.transform")
    ok('swipe moves slideshow',tr.startswith('translateX(calc(-100%'),tr)
    g.click('[data-testid=view-grid]'); g.wait_for_timeout(800)
    ok('grid shows 5',g.locator('[data-testid=grid] button').count()==5); g.screenshot(path='/tmp/pm_grid.png')
    g.locator('[data-testid=grid] button').first.click(); g.wait_for_timeout(500)
    ok('tap enlarges (lightbox)',g.locator('[data-testid=lightbox]').count()==1); g.screenshot(path='/tmp/pm_lightbox.png')
    g.keyboard.press('ArrowRight'); g.wait_for_timeout(300)
    ok('lightbox next',g.locator('[data-testid=lightbox]').inner_text().strip().startswith('2 / 5'))
    g.click('[data-testid=lightbox-close]'); ok('lightbox closes',g.locator('[data-testid=lightbox]').count()==0)
    ok('no admin controls for guests',g.locator('a[href^="/admin"]').count()==0 and 'Logout' not in g.inner_text('body'))
    # category tab
    g.locator('[role=tab]:has-text("वधू")').click(); g.wait_for_timeout(400)
    ok('category filter',g.locator('[data-testid=grid] button').count()==1)
    # admin deletes a photo -> live update on guest page (other tab)
    pg.locator('[aria-label="Delete photo"]').first.click(); pg.click('[data-testid=media-save]'); pg.wait_for_timeout(1200)
    g.locator('[role=tab]:has-text("सबै")').click(); g.wait_for_timeout(600)
    ok('admin delete reflects on open guest page',g.locator('[data-testid=grid] button').count()==4)
    # English
    g.evaluate("l=>localStorage.setItem('wedding_lang_v1',l)",'en'); g.reload(); g.wait_for_timeout(1500); g.evaluate("scrollTo(0,0)"); g.screenshot(path='/tmp/pm_card_en.png')
    ok('English card has guest EN name','Mr. Ram Bahadur Khadka' in g.inner_text('body'))
    ok('no page errors',not errs,errs[:2]); b.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
