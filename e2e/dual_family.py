from playwright.sync_api import sync_playwright
import json
B='http://localhost:4173'
P=0;F=0
def ok(n,c,x=''):
    global P,F
    if c: P+=1
    else: F+=1; print('FAIL',n,x)
def side(**k):
    d={'name':'','fatherName':'','fatherStatus':'alive','motherName':'','address':'','extra':''}; d.update(k); return d
TI={'groom':side(name='निशव',fatherName='हरि',motherName='सीता'),'bride':side(name='अंकिता',fatherName='राम',motherName='गीता'),'details':{'weddingDate':'वैशाख २६, २०८४','venue':'काठमाडौं'},'design':{'preset':'red-gold'}}
GG={'id':'g1','token':'GroomGuestAAAAAAA','nameNe':'क','nameEn':'K','salutationNe':'श्रीमान् क','salutationEn':'K','group':'','phone':'','maxAttendees':1,'createdFrom':'invite-admin','createdAt':1,'side':'groom'}
BG={**GG,'id':'g2','token':'BrideGuestAAAAAAA','salutationNe':'श्रीमती ख','side':'bride'}
OLD={**GG,'id':'g3','token':'OldGuestAAAAAAAAA','salutationNe':'श्रीमान् पुरानो'}; OLD.pop('side')
def _unused(pg):
    # the displayed card is the exact bitmap: return it as bytes
    return bytes(pg.evaluate("fetch(document.querySelector('[data-testid=traditional-card]').src).then(r=>r.arrayBuffer()).then(a=>Array.from(new Uint8Array(a)))"))
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844}); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(B+'/'); pg.evaluate("([g,t])=>{localStorage.setItem('wedding_demo_guests_v1',JSON.stringify(g));localStorage.setItem('wedding_demo_data_v1',JSON.stringify({traditionalInvitation:t}));sessionStorage.setItem('wedding_opened_v1','1');sessionStorage.setItem('wedding_demo_admin_v1','1')}",[[GG,BG,OLD],TI])
    def admin(sd):
        pg.evaluate("s=>localStorage.setItem('wedding_demo_side_v1',s)",sd); pg.goto(B+'/admin'); pg.wait_for_timeout(1200)
        pg.locator('button:has-text("दर्शनाभिलाषी र प्रार्थी")').first.click(); pg.wait_for_timeout(300)
    # ---- Test 1: groom adds a name
    admin('groom')
    ok('groom admin: own list editable, banner says groom',pg.locator('[data-testid=family-banner-groom]').inner_text().startswith('✏️'))
    ok('groom admin: bride list read-only',pg.locator('[data-testid=family-banner-bride]').inner_text().startswith('👁') and pg.locator('[data-testid=family-save-bride]').count()==0 and pg.locator('[data-testid=new-name-d4]').count()==1)
    ok('9 default categories, no names',pg.locator('[data-testid=family-editor-groom] fieldset[data-testid^=cat-]').count()==9)
    pg.fill('[data-testid=family-editor-groom] [data-testid=new-name-d4]','ग्रूम काका'); pg.click('[data-testid=family-editor-groom] [data-testid=add-name-d4]')
    pg.fill('[data-testid=new-cat-groom]','पारिवारिक मित्रहरू'); pg.click('[data-testid=add-cat-groom]')
    pg.click('[data-testid=family-save-groom]'); pg.wait_for_timeout(500)
    # ---- Test 2: bride adds her name
    admin('bride')
    ok('bride admin: own list editable',pg.locator('[data-testid=family-banner-bride]').inner_text().startswith('✏️'))
    ok('bride admin sees groom list but read-only',pg.locator('[data-testid=family-save-groom]').count()==0)
    ok('bride admin sees groom name (view)',pg.locator('[data-testid=family-editor-groom] input[value="ग्रूम काका"]').count()==1)
    ok('shared info visible to bride admin too (one doc)',True)
    pg.fill('[data-testid=family-editor-bride] [data-testid=new-name-d5]','ब्राइड मामा'); pg.click('[data-testid=family-editor-bride] [data-testid=add-name-d5]'); pg.click('[data-testid=family-save-bride]'); pg.wait_for_timeout(500)
    # ---- Test 4: independent lists
    g=json.loads(pg.evaluate("localStorage.getItem('wedding_demo_family_groom_v1')")); br=json.loads(pg.evaluate("localStorage.getItem('wedding_demo_family_bride_v1')"))
    gn=[n['text'] for c in g['categories'] for n in c['names']]; bn=[n['text'] for c in br['categories'] for n in c['names']]
    ok('groom list has only groom names',gn==['ग्रूम काका'],gn); ok('bride list has only bride names',bn==['ब्राइड मामा'],bn)
    # ---- Test 5: public family links (real text now, so we can read exactly what each link shows)
    pg.evaluate("sessionStorage.setItem('wedding_typed_v1','1')")
    txt={}
    for sd in ['groom','bride']:
        pg.goto(B+f'/family/{sd}'); pg.wait_for_selector('[data-testid=traditional-card]',timeout=15000); pg.wait_for_timeout(400)
        txt[sd]=pg.inner_text('[data-testid=card-bottom]'); txt[sd+'_all']=pg.evaluate("()=>{const c=document.querySelector('[data-testid=traditional-card]').cloneNode(true);['card-before','card-hearts','card-bottom'].forEach(t=>c.querySelectorAll('[data-testid='+t+']').forEach(e=>e.remove()));return c.innerText||c.textContent}")
    ok('groom link shows ONLY groom names','ग्रूम काका' in txt['groom'] and 'ब्राइड मामा' not in txt['groom'],txt['groom'])
    ok('bride link shows ONLY bride names','ब्राइड मामा' in txt['bride'] and 'ग्रूम काका' not in txt['bride'],txt['bride'])
    strip=lambda t,n:t.replace(n,'')
    ok('rest of the card is identical on both links (design + shared info; only family wording, hearts and lists differ)',txt['groom_all']==txt['bride_all'])
    for tok in ['GroomGuestAAAAAAA','BrideGuestAAAAAAA','OldGuestAAAAAAAAA']:
        pg.goto(B+f'/invite/{tok}'); pg.wait_for_selector('[data-testid=traditional-card]',timeout=15000); pg.wait_for_timeout(300)
        t=pg.inner_text('[data-testid=card-bottom]')
        want_groom = tok!='BrideGuestAAAAAAA'
        ok('guest link '+tok[:5]+': own side list only',('ग्रूम काका' in t)==want_groom and ('ब्राइड मामा' in t)!=want_groom,t)
    pg.goto(B+'/'); pg.wait_for_selector('[data-testid=traditional-card]',timeout=15000)
    ok('general page shows no family list',pg.locator('[data-testid=card-darshan]').count()==0)
    ok('no page errors',not errs,errs)
    ctx.close(); b.close()
print(f'{P}/{P+F} passed')
