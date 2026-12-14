"""Feature 1 test: the personalised couple appears everywhere, animates, and the old one is gone. Needs `node serve.mjs` on :4173."""
import json
from playwright.sync_api import sync_playwright
B='http://localhost:4173'; res=[]
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x)
GUEST={'id':'g1','token':'RamKhadkaAAAAAAA','nameNe':'रामबहादुर खड्का','nameEn':'Ram Bahadur Khadka','salutationNe':'श्रीमान् रामबहादुर खड्काज्यू','salutationEn':'Mr. Ram Bahadur Khadka','group':'','phone':'','maxAttendees':2,'createdFrom':'invite-admin','createdAt':1}
with sync_playwright() as p:
    b=p.chromium.launch()
    for L in ('ne','en'):
        ctx=b.new_context(viewport={'width':390,'height':844}); errs=[]
        ctx.add_init_script(f"try{{ localStorage.setItem('wedding_lang_v1','{L}'); localStorage.setItem('wedding_demo_guests_v1', JSON.stringify([{json.dumps(GUEST)}])); }}catch(e){{}}")
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(B+'/invite/RamKhadkaAAAAAAA'); pg.wait_for_timeout(600)
        # opening card has the couple badge
        ok(f'{L}: opening card shows the couple', pg.locator('svg.pc').count()>=1)
        pg.evaluate("sessionStorage.setItem('wedding_opened_v1','1')"); pg.reload(); pg.wait_for_timeout(1500)
        n=pg.locator('svg.pc').count()
        ok(f'{L}: couple art in events + our-couple sections (>=3; the first card now has its own silhouettes)', n>=3, n)
        ok(f'{L}: old couple css/classes gone', pg.locator('.cpl, .cpl-bob').count()==0)
        # all svgs carry labels and have non-trivial size
        labels=pg.eval_on_selector_all('svg.pc','els=>els.map(e=>e.getAttribute("aria-label"))')
        ok(f'{L}: every couple has an aria-label', all(labels), labels[:2])
        # our couple section: five tabs, each switches the scene and caption
        sec=pg.locator('section',has=pg.locator('[role=tablist]'))
        sec.scroll_into_view_if_needed(); pg.wait_for_timeout(800)
        tabs=sec.locator('[role=tab]'); ok(f'{L}: five scene tabs', tabs.count()==5)
        caps=[]
        for i in range(5):
            tabs.nth(i).click(); pg.wait_for_timeout(300)
            caps.append(sec.locator('p[aria-live]').inner_text())
        ok(f'{L}: five different captions', len(set(caps))==5, caps)
        # walking scene is animating: leg angle changes over time
        tabs.nth(2).click(); pg.wait_for_timeout(300)
        a1=pg.evaluate("getComputedStyle(document.querySelector('.pc-leg-a')).transform"); pg.wait_for_timeout(350)
        a2=pg.evaluate("getComputedStyle(document.querySelector('.pc-leg-a')).transform")
        ok(f'{L}: walking legs animate', a1!=a2 and a1!='none', (a1,a2))
        # celebration has confetti and sunglasses
        tabs.nth(3).click(); pg.wait_for_timeout(300)
        ok(f'{L}: celebration confetti + sunglasses', sec.locator('.pc-confetti').count()>=10 and sec.locator('rect[fill="#15151a"]').count()==2)
        ok(f'{L}: no page errors', not errs, errs)
        ctx.close()
    # reduced motion: nothing animates
    ctx=b.new_context(viewport={'width':390,'height':844},reduced_motion='reduce'); pg=ctx.new_page()
    pg.add_init_script("sessionStorage.setItem('wedding_opened_v1','1')")
    pg.goto(B+'/'); pg.wait_for_timeout(1200)
    names=pg.evaluate("[...document.querySelectorAll('.pc *')].map(e=>getComputedStyle(e).animationName).filter(n=>n&&n!='none').length")
    ok('reduced motion: couple has no running animations', names==0, names)
    # loader (slow db: intercept by checking the component renders with preview off) -> render check via bundle string
    ok('events show a couple badge', pg.locator('article svg.pc').count()>=1)
    b.close()
print(f"{sum(res)}/{len(res)} passed")
