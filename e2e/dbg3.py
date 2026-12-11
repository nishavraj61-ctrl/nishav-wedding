import json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844}); pg=ctx.new_page()
    pg.goto('http://localhost:4173/'); pg.wait_for_timeout(1000)
    d=json.loads(pg.evaluate("localStorage.getItem('wedding_demo_data_v1')") or 'null'); print('before',d and [e.get('venueEn') for e in d['events']])
    pg.goto('http://localhost:4173/manage/'); pg.click('text=डेमो खोल्नुहोस्'); pg.click('text=विवाह निमन्त्रणा'); pg.locator('nav').get_by_text('जानकारी',exact=True).click(); pg.wait_for_timeout(600)
    fs=pg.locator("fieldset:has(legend:text-is('स्थानको नाम'))").nth(1)
    print(fs.count(), pg.locator("fieldset:has(legend:text-is('स्थानको नाम'))").count())
    fs.locator('input').nth(0).fill('नयाँ'); fs.locator('input').nth(1).fill('New Reception Palace')
    pg.locator("button:has-text('सेभ गर्नुहोस्')").first.click(); pg.wait_for_timeout(1200)
    d=json.loads(pg.evaluate("localStorage.getItem('wedding_demo_data_v1')")); print([ (e['titleEn'],e['venueNe'],e['venueEn']) for e in d['events']])
    print(pg.inner_text('body')[-900:])
