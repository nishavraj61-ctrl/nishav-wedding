from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844}); pg=ctx.new_page()
    pg.goto('http://localhost:4173/manage/'); pg.click('text=डेमो खोल्नुहोस्'); pg.wait_for_timeout(800)
    pg.click('text=विवाह व्यवस्थापन'); pg.wait_for_timeout(500)
    pg.locator('nav').get_by_text('पाहुना', exact=True).click(); pg.wait_for_timeout(400)
    pg.click('text=नयाँ पाहुना थप्नुहोस्'); pg.wait_for_timeout(400); pg.screenshot(path='/tmp/dbg.png')
    print(pg.inner_text('body')[:500])
