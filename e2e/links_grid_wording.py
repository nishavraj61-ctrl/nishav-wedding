"""Phase 2 steps 1-3 (demo mode): own-side links only, gallery grid default, bride-first wording. Needs `node serve.mjs` on :4173."""
import json
from playwright.sync_api import sync_playwright
B='http://localhost:4173'; res=[]
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x)
TRAD={'groom':{'name':'निशव गिरी','fatherName':'नरेश गिरी','fatherStatus':'late','motherName':'ईश्वरी कुमारी गिरी','address':'हात्तिवन, काठमाडौं','extra':''},
      'bride':{'name':'अंकिता खड्का','fatherName':'जीत बहादुर खड्का','fatherStatus':'alive','motherName':'रेणुका खड्का','address':'','extra':''}}
def openlinks(pg):
    btn=pg.locator('button[aria-expanded]:has-text("Link व्यवस्थापन")').first
    if btn.get_attribute('aria-expanded')!='true': btn.click()
    pg.wait_for_timeout(500)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844},permissions=['clipboard-read','clipboard-write']); errs=[]
    ctx.add_init_script("try{localStorage.setItem('wedding_lang_v1','ne');}catch(e){}")
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    # ---- groom admin
    pg.goto(B+'/admin'); pg.wait_for_timeout(600); pg.click('button[type=submit]'); pg.wait_for_timeout(1000)
    openlinks(pg)
    ok('groom admin: only the groom link is listed',pg.locator('[data-testid=link-groom]').count()==1 and pg.locator('[data-testid=link-bride]').count()==0)
    ok('groom admin: no bride link text anywhere on the page','/family/bride' not in pg.inner_text('body'))
    ok('groom main link unchanged ("/")',pg.get_attribute('a:has-text("Invitation")','href')=='/')
    pg.locator('button:has-text("Link copy")').first.click(); pg.wait_for_timeout(500)
    ok('groom main copy = site root',pg.evaluate("navigator.clipboard.readText()").rstrip('/')==B)
    # ---- bride admin
    pg.click('[data-testid=demo-switch-side]'); pg.wait_for_timeout(800)
    openlinks(pg)
    ok('bride admin: only the bride link is listed',pg.locator('[data-testid=link-bride]').count()==1 and pg.locator('[data-testid=link-groom]').count()==0)
    ok('bride admin: no groom link and no groom copy option','/family/groom' not in pg.inner_text('body') and pg.locator('[data-testid=link-copy-groom]').count()==0)
    ok('bride admin: header open link goes to her family page',pg.get_attribute('a:has-text("Invitation")','href')=='/family/bride')
    pg.locator('button:has-text("Link copy")').first.click(); pg.wait_for_timeout(500)
    ok('bride main copy = /family/bride',pg.evaluate("navigator.clipboard.readText()")==B+'/family/bride',pg.evaluate("navigator.clipboard.readText()"))
    pg.locator('[data-testid=link-copy-bride]').click(); pg.wait_for_timeout(400)
    ok('bride link-manager button copies her link',pg.evaluate("navigator.clipboard.readText()")==B+'/family/bride')
    # ---- guest pages: bride-first wording on her page, original order on the groom page
    pg.goto(B+'/admin'); pg.wait_for_timeout(500)
    pg.evaluate("t=>{const k='wedding_demo_data_v1';const d=JSON.parse(localStorage.getItem(k)||'{}');d.traditionalInvitation=Object.assign({},d.traditionalInvitation||{},t);localStorage.setItem(k,JSON.stringify(d));localStorage.setItem('wedding_demo_bride_v1',JSON.stringify({tiGroom:t.groom,tiBride:t.bride}));}",TRAD)  # groom's data in main, her own in her document
    for side,first in (('bride','हाम्री आयुष्मती सुपुत्री सुश्री अंकिता खड्का'),('groom','निशव गिरी')):
        g=ctx.new_page(); g.goto(B+f'/family/{side}'); g.evaluate("sessionStorage.setItem('wedding_opened_v1','1')"); g.reload(); g.wait_for_timeout(2000)
        txt=g.inner_text('[data-testid=card-before]') if g.locator('[data-testid=card-before]').count() else ''
        if side=='bride':
            ok('bride page: her family is introduced first',txt.replace('\n',' ').strip().startswith(first),txt[:120])
            ok('bride page: groom + his parents follow, then सु-सम्पन्न हुने','निवासी' in txt and 'सुपुत्र श्री निशव गिरी (' in txt and 'सँग सु-सम्पन्न हुने' in txt and 'सु-सम्पन्न हुने' in txt,txt)
            ok('bride page: bride family comes first, then the groom family','हाम्री आयुष्मती' in txt and 'हाम्रा आयुष्मान' in txt and txt.index('हाम्री आयुष्मती')<txt.index('हाम्रा आयुष्मान'))
        else:
            ok('groom page: original wording and order (groom first)','हाम्रा आयुष्मान सुपुत्र' in txt and txt.index('निशव')<txt.index('अंकिता'),txt[:140])
        g.screenshot(path=f'/tmp/lgw_{side}.png'); g.close()
    ok('no page errors',not errs,errs)
    b.close()
print(f'{sum(res)}/{len(res)} passed'); raise SystemExit(0 if all(res) else 1)
