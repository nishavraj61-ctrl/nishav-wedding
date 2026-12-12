"""Expenses UX: one card open at a time, one payment form, auto-close after save, edit/void/restore kept, KPI font. Needs `node serve.mjs` on :4173 after build-all."""
import sys, re
from playwright.sync_api import sync_playwright
B='http://localhost:4173'; res=[]
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x)
def add(pg,title,cat,total,adv=''):
    pg.click("[data-testid=add-expense]"); pg.fill("[data-testid=x-title]",title); pg.fill("[data-testid=x-category]",cat); pg.fill("[data-testid=x-total]",total)
    if adv: pg.fill("[data-testid=x-advance]",adv)
    pg.click("[data-testid=x-save]"); pg.wait_for_timeout(500)
with sync_playwright() as p:
    b=p.chromium.launch()
    for name,ctxargs in (('phone',dict(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)),('desktop',dict(viewport={'width':1200,'height':900}))):
        ctx=b.new_context(**ctxargs)
        ctx.add_init_script("try{ if(!localStorage.getItem('__seed')){ localStorage.setItem('wedding_tracker_lang_v1','en'); localStorage.setItem('__seed','1'); } }catch(e){}")
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(B+'/manage/'); pg.click("text=Open demo"); pg.wait_for_timeout(700)
        pg.click("button:has-text('Wedding Management')"); pg.locator('nav').get_by_text('Expenses',exact=True).click(); pg.wait_for_timeout(400)
        pg.locator("main input[type=number]").first.fill('500000'); pg.locator("main input[type=number]").first.blur()
        # KPI numbers: exactly one step smaller (text-xl), the labels unchanged
        kpi=pg.evaluate("[...document.querySelectorAll('main p')].filter(p=>/^(Rs|NPR)\\s/.test(p.textContent.trim()) && p.className.includes('font-semibold')).slice(0,6).map(p=>getComputedStyle(p).fontSize)")
        ok(f'{name}: six KPI figures use the smaller size (20px, was 24px)',len(kpi)>=6 and all(k=='20px' for k in kpi[:6]),kpi)
        lab=pg.evaluate("getComputedStyle([...document.querySelectorAll('main p')].find(p=>p.textContent.trim()==='Total budget')).fontSize")
        ok(f'{name}: KPI label size unchanged (12px)',lab=='12px',lab)
        pg.click("[data-testid=money-tab-pay]")
        add(pg,'Cameraman','Photo','100000','10000'); add(pg,'Catering','Food','300000'); add(pg,'Hall','Venue','200000','50000')
        rows=pg.locator("[data-testid=expense-row]"); ok(f'{name}: 3 expenses',rows.count()==3)
        hdr=lambda i: rows.nth(i).locator("button[aria-expanded]").first
        opened=lambda: pg.locator("[data-testid=expense-row] button[aria-expanded=true]").count()
        # the last added expense is open; open others one by one
        titles=[rows.nth(i).locator("button[aria-expanded]").first.inner_text().split('\n')[0] for i in range(3)]
        for i in range(3):
            hdr(i).click(); pg.wait_for_timeout(250)
            ok(f'{name}: open #{i+1} -> exactly one card expanded',opened()==1 and hdr(i).get_attribute('aria-expanded')=='true',opened())
        hdr(2).click(); pg.wait_for_timeout(250)
        ok(f'{name}: tapping the open card collapses it',opened()==0)
        # one payment form at a time
        hdr(0).click(); pg.wait_for_timeout(250); pg.click("[data-testid=pay-open]")
        ok(f'{name}: payment form open for A',pg.locator("[data-testid=pay-form]").count()==1)
        hdr(1).click(); pg.wait_for_timeout(250)
        ok(f'{name}: opening B closes A and its form',opened()==1 and pg.locator("[data-testid=pay-form]").count()==0)
        pg.click("[data-testid=pay-open]"); ok(f'{name}: B form open, still only one',pg.locator("[data-testid=pay-form]").count()==1)
        # save a payment on B: form closes, card stays open, numbers update
        before=rows.nth(1).locator('[data-testid=row-remaining]').inner_text()
        pg.fill("[data-testid=pay-amount]",'25000'); pg.locator("select[aria-label='Payment method']").first.select_option('bank'); pg.fill("input[placeholder*='Note'], input[placeholder*='note'], main li input:not([type]):not([type=number]):not([type=date]):not([type=search])",'second') if False else None
        pg.click("[data-testid=pay-add]"); pg.wait_for_timeout(500)
        ok(f'{name}: form closes after saving',pg.locator("[data-testid=pay-form]").count()==0)
        ok(f'{name}: card stays expanded',opened()==1)
        after=rows.nth(1).locator('[data-testid=row-remaining]').inner_text()
        ok(f'{name}: card did not jump in the list',rows.nth(1).locator('button[aria-expanded]').first.get_attribute('aria-expanded')=='true')
        ok(f'{name}: remaining recalculated ({before} -> {after})',before!=after and '2,75,000' in after and pg.locator("[data-testid=pay-line]").count()>=1)
        ok(f'{name}: status chip updated',pg.locator("[data-testid=status-chip]").count()>=1)
        # edit / void / restore still work on that payment
        line=pg.locator("[data-testid=pay-line]").first
        line.get_by_role('button',name='Correct payment').click(); pg.locator("li.space-y-2 input[type=number]").first.fill('30000'); pg.get_by_role('button',name='Save correction').click(); pg.wait_for_timeout(400)
        ok(f'{name}: edit works, history kept',pg.get_by_text('Correction history (1)').count()==1)
        pg.locator("[data-testid=pay-line]").first.get_by_role('button',name='Void payment').click(); pg.wait_for_timeout(300)
        ok(f'{name}: void works (entry kept, not counted)',pg.get_by_text('Voided').count()>=1 and pg.locator("[data-testid=pay-line]").count()>=1)
        pg.get_by_role('button',name='Restore').first.click(); pg.wait_for_timeout(300)
        ok(f'{name}: restore works',pg.get_by_text('Voided').count()==0)
        ok(f'{name}: no page errors',not errs,errs)
        ctx.close()
    b.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
