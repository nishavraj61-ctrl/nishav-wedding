from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844}); pg=ctx.new_page()
    pg.goto('http://localhost:4173/manage/'); pg.click('text=डेमो खोल्नुहोस्'); pg.wait_for_timeout(800)
    pg.click('text=विवाह निमन्त्रणा'); pg.wait_for_timeout(500)
    pg.locator('nav').get_by_text('पठाउनुहोस्', exact=True).click(); pg.wait_for_timeout(500)
    pg.screenshot(path='/tmp/dbg2.png', full_page=True); print(pg.inner_text('body')[:700])
