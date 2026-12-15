"""Small invitation edits: guest name under हार्दिक निमन्त्रणा, exact family sentence, editable wording (NE/EN apart), persistence."""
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
EXACT='हाम्रा आयुष्मान सुपुत्र श्री निशब गिरी (सुपुत्रः स्व. नरेश गिरी तथा श्रीमती ईश्वरी कुमारी गिरी) को मूलपानी काठमाडौँ निवासी हाम्री आयुष्मती सुपुत्री सुश्री अंकिता खड्का (सुपुत्री: श्रीमान् जीत बहादुर खड्का तथा श्रीमती रेणुका खड्का) सँग सु-सम्पन्न हुने'
TI={'groom':side(name='निशब गिरी',fatherName='नरेश गिरी',fatherStatus='late',motherName='ईश्वरी कुमारी गिरी'),
    'bride':side(name='अंकिता खड्का',fatherName='जीत बहादुर खड्का',motherName='रेणुका खड्का',address='मूलपानी काठमाडौँ'),
    'invitationMessage':'','design':{'preset':'red-gold'}}
FAM={'categories':[{'id':'a','title':'काका','names':[{'id':'1','text':'रमेश'}]}],'prarthi':{'lines':'गिरी परिवार','contact':'९८००'}}
def guest(i,tok,sal,sal_en,side_='groom'):
    return {'id':f'g{i}','token':tok,'nameNe':sal,'nameEn':sal_en,'salutationNe':sal,'salutationEn':sal_en,'group':'','phone':'','maxAttendees':2,'createdFrom':'invite-admin','createdAt':i,'side':side_}
LONG='श्रीमान् '+'अत्यन्तै लामो नाम भएका '*3+'रामबहादुर खड्काज्यू'
GS=[guest(1,'RamKhadkaAAAAAAA','श्रीमान् रामबहादुर खड्काज्यू','Mr. Ram Khadka'),guest(2,'SitaThapaBBBBBBBB','श्रीमती सीता थापाज्यू','Mrs. Sita Thapa'),guest(3,'LongNameCCCCCCCC',LONG,'Mr. '+'Very Long Name '*5)]
def seed(pg,trad=TI,lang='ne',admin=False):
    pg.goto(B+'/'); pg.evaluate("([t,f,g,l,a])=>{sessionStorage.clear();localStorage.setItem('wedding_demo_data_v1',JSON.stringify({traditionalInvitation:t}));localStorage.setItem('wedding_demo_family_groom_v1',JSON.stringify(f));localStorage.setItem('wedding_demo_guests_v1',JSON.stringify(g));localStorage.setItem('wedding_lang_v1',l);sessionStorage.setItem('wedding_opened_v1','1');sessionStorage.setItem('wedding_typed_v1','1');if(a)sessionStorage.setItem('wedding_demo_admin_v1','1')}",[trad,FAM,GS,lang,admin])
norm=lambda s:' '.join(s.split())
def card_ready(pg): pg.wait_for_selector('[data-testid=card-guest]',timeout=10000)
with sync_playwright() as p:
    b=p.chromium.launch()
    for vw,vh,name in [(390,844,'iPhone'),(1440,900,'desktop')]:
        ctx=b.new_context(viewport={'width':vw,'height':vh}); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        seed(pg)
        # 1+2 guest name directly under हार्दिक निमन्त्रणा, per guest link
        for g in GS[:2]:
            pg.goto(B+'/invite/'+g['token']); card_ready(pg)
            t=pg.locator('[data-testid=card-title]').bounding_box(); gn=pg.locator('[data-testid=card-guest]').bounding_box(); h=pg.locator('[data-testid=card-hearts]').bounding_box()
            ok(f'{name} {g["token"][:4]}: guest name text',pg.inner_text('[data-testid=card-guest]').strip()==g['salutationNe'],pg.inner_text('[data-testid=card-guest]'))
            ok(f'{name} {g["token"][:4]}: directly below the heading, above the hearts',t['y']+t['height']-2<=gn['y']<=t['y']+t['height']+vw*0.12 and gn['y']+gn['height']<=h['y']+2,(t,gn,h))
            ok(f'{name} {g["token"][:4]}: inside the same framed panel as the heading',pg.evaluate("()=>{const g=document.querySelector('[data-testid=card-guest]');const t=document.querySelector('[data-testid=card-title]');return g.parentElement===t.parentElement}"))
        # nothing above the first frame any more
        top=pg.evaluate("()=>{const c=document.querySelector('[data-testid=traditional-card]');const f=c.querySelector('[data-testid=card-om]').closest('div[class*=relative]');return [...c.querySelectorAll('[data-testid=card-guest]')].length}")
        ok(f'{name}: guest name exists exactly once',top==1,top)
        # English
        pg.evaluate("l=>localStorage.setItem('wedding_lang_v1',l)",'en'); pg.reload(); pg.wait_for_timeout(1500)
        ok(f'{name}: English guest name',pg.inner_text('[data-testid=card-guest]').strip()=='Mrs. Sita Thapa',pg.inner_text('[data-testid=card-guest]'))
        pg.evaluate("l=>localStorage.setItem('wedding_lang_v1',l)",'ne'); pg.reload(); pg.wait_for_timeout(1500)
        # long guest name
        pg.goto(B+'/invite/'+GS[2]['token']); card_ready(pg)
        gb=pg.locator('[data-testid=card-guest]').bounding_box(); cb=pg.locator('[data-testid=traditional-card]').bounding_box()
        ok(f'{name}: long name wraps inside the card',gb['x']>=cb['x'] and gb['x']+gb['width']<=cb['x']+cb['width'] and pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(gb,cb))
        # no guest (family link): no empty line
        pg.goto(B+'/family/groom'); pg.wait_for_selector('[data-testid=traditional-card]',timeout=10000)
        ok(f'{name}: family link without guest has no guest line',pg.locator('[data-testid=card-guest]').count()==0)
        # 4 exact sentence
        pg.goto(B+'/invite/'+GS[0]['token']); card_ready(pg)
        ok(f'{name}: corrected Nepali sentence exactly',norm(pg.inner_text('[data-testid=card-before]'))==EXACT,pg.inner_text('[data-testid=card-before]'))
        ok(f'{name}: existing sections still below',('उपस्थिति' in pg.inner_text('main')) and pg.evaluate("document.documentElement.scrollHeight")>3*vh)
        ok(f'{name}: no page errors',not errs,errs)
        ctx.close()

    # ---- 5..9 admin edits
    ctx=b.new_context(viewport={'width':430,'height':900}); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    seed(pg,admin=True); pg.goto(B+'/admin'); pg.wait_for_timeout(1200)
    pg.locator('button:has-text("डिजाइन → निमन्त्रणा पाठ")').first.click(); pg.wait_for_selector('[data-testid=text-editor]')
    ok('editor shows the default wording as the starting template',pg.input_value('[data-testid=text-ne-title]')=='हार्दिक निमन्त्रणा' and 'हाम्रा आयुष्मान सुपुत्र' in pg.input_value('[data-testid=text-ne-groom]'))
    pg.fill('[data-testid=text-ne-title]','शुभ निमन्त्रणा')
    pg.fill('[data-testid=text-ne-wedding]','शुभ-विवाह उत्सव')
    pg.click('[data-testid=text-delete-mainBefore]')
    pg.click('[data-testid=text-add-block]'); pg.fill('[data-testid=text-block-text-0]','कृपया समयमै पाल्नुहोला।'); pg.select_option('[data-testid=text-block-slot-0]','afterFamily')
    pg.click('[data-testid=text-add-block]'); pg.fill('[data-testid=text-block-text-1]','TEMP BLOCK'); pg.click('[data-testid=text-block-delete-1]')
    ok('add + delete a text block in the editor',pg.locator('[data-testid=text-block-0]').count()==1 and pg.locator('[data-testid=text-block-1]').count()==0)
    pv=lambda:pg.inner_text('[data-testid=text-preview]')
    ok('preview: edited heading, edited शुभ-विवाह, new block','शुभ निमन्त्रणा' in pv() and 'शुभ-विवाह उत्सव' in pv() and 'कृपया समयमै पाल्नुहोला।' in pv(),pv())
    ok('preview: deleted sentence is gone ("सु-सम्पन्न हुने")','सु-सम्पन्न हुने' not in pv())
    ok('preview: sample guest name shown under heading','श्रीमान् रामबहादुर थापा ज्यू' in pv())
    # English apart
    pg.click('[data-testid=text-lang-en]'); pg.wait_for_timeout(300)
    ok('English wording separate: still default',pg.input_value('[data-testid=text-en-title]')=='Heartfelt Invitation' and pg.locator('[data-testid=text-block-0]').count()==0)
    pg.fill('[data-testid=text-en-title]','Warm Invitation')
    ok('English preview uses English edit only','Warm Invitation' in pv() and 'शुभ निमन्त्रणा' not in pv(),pv())
    pg.click('[data-testid=text-lang-ne]'); pg.wait_for_timeout(300)
    ok('Nepali edit untouched by English edit',pg.input_value('[data-testid=text-ne-title]')=='शुभ निमन्त्रणा')
    # reset one
    pg.click('[data-testid=text-reset-wedding]'); ok('reset restores the default',pg.input_value('[data-testid=text-ne-wedding]')=='शुभ-विवाह')
    pg.fill('[data-testid=text-ne-wedding]','शुभ-विवाह उत्सव')
    # save
    pg.click('button:has-text("सेभ गर्नुहोस्")'); pg.wait_for_timeout(1200)
    ok('saved notice','सेभ भयो' in pg.inner_text('body'))
    # persists after refresh (editor)
    pg.reload(); pg.wait_for_timeout(1200); pg.locator('button:has-text("डिजाइन → निमन्त्रणा पाठ")').first.click(); pg.wait_for_selector('[data-testid=text-editor]')
    ok('persists after refresh: edits',pg.input_value('[data-testid=text-ne-title]')=='शुभ निमन्त्रणा' and pg.input_value('[data-testid=text-ne-wedding]')=='शुभ-विवाह उत्सव' and pg.input_value('[data-testid=text-block-text-0]')=='कृपया समयमै पाल्नुहोला।')
    pg.click('[data-testid=text-lang-en]'); ok('persists after refresh: English apart',pg.input_value('[data-testid=text-en-title]')=='Warm Invitation')
    # public page shows them
    pg.goto(B+'/invite/'+GS[0]['token']); card_ready(pg)
    t=pg.inner_text('[data-testid=traditional-card]')
    ok('public card: edited heading/wedding/new block','शुभ निमन्त्रणा' in t and 'शुभ-विवाह उत्सव' in t and 'कृपया समयमै पाल्नुहोला।' in t and pg.inner_text('[data-testid=card-title]').strip()=='शुभ निमन्त्रणा',t)
    ok('public card: guest name kept & still under heading','श्रीमान् रामबहादुर खड्काज्यू' in t)
    ok('public card: deleted sentence gone, names still dynamic','सु-सम्पन्न हुने' not in t and 'निशब गिरी' in t and 'अंकिता खड्का' in t)
    pg.evaluate("l=>localStorage.setItem('wedding_lang_v1',l)",'en'); pg.reload(); pg.wait_for_timeout(1500)
    ok('public English card uses English edit','Warm Invitation' in pg.inner_text('[data-testid=card-title]'))
    ok('no page errors (admin)',not errs,errs)
    ctx.close()
    # ---- no typing even when sentences were deleted: everything is there at once
    ctx=b.new_context(viewport={'width':390,'height':844}); pg=ctx.new_page()
    t2=json.loads(json.dumps(TI)); t2['texts']={'ne':{'values':{'ganesh':'','mainBefore':'','mainAfter':''},'custom':[]},'en':{'values':{},'custom':[]}}
    seed(pg,trad=t2); pg.goto(B+'/invite/'+GS[0]['token']); pg.wait_for_selector('[data-testid=traditional-card]',timeout=10000)
    ok('card with deleted sentences renders fully at once',pg.locator('[data-testid=traditional-card]').get_attribute('data-stage')=='done' and 'निशब गिरी' in pg.inner_text('[data-testid=card-before]'))
    ctx.close()
    b.close()
print(f'{P}/{P+F} passed')
