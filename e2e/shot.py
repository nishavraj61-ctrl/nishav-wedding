from playwright.sync_api import sync_playwright
import json
G={'id':'g1','token':'RamKhadkaAAAAAAA','nameNe':'रामबहादुर खड्का','nameEn':'R','salutationNe':'श्रीमान् रामबहादुर खड्काज्यू','salutationEn':'Mr. R','group':'','phone':'','maxAttendees':2,'createdFrom':'invite-admin','createdAt':1}
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2); pg=ctx.new_page()
    pg.goto('http://localhost:4190/'); pg.evaluate("g=>{localStorage.setItem('wedding_demo_guests_v1',JSON.stringify([g]));sessionStorage.setItem('wedding_opened_v1','1')}",G)
    pg.goto('http://localhost:4190/invite/RamKhadkaAAAAAAA'); pg.wait_for_timeout(2500)
    pg.screenshot(path='/tmp/v_top.png')
    pg.evaluate("scrollTo(0,520)"); pg.wait_for_timeout(900); pg.screenshot(path='/tmp/v_mid.png')
    pg.evaluate("scrollTo(0,1000)"); pg.wait_for_timeout(900); pg.screenshot(path='/tmp/v_couple.png')
