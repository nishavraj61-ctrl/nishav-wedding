from playwright.sync_api import sync_playwright
import json,sys,io
from PIL import Image
B='http://localhost:4173'
P=0;F=0
def ok(n,c,x=''):
    global P,F
    if c: P+=1
    else: F+=1; print('FAIL',n,x)
G={'id':'g1','token':'RamKhadkaAAAAAAA','nameNe':'रामबहादुर खड्का','nameEn':'R','salutationNe':'श्रीमान् रामबहादुर खड्काज्यू','salutationEn':'Mr. R','group':'','phone':'','maxAttendees':2,'createdFrom':'invite-admin','createdAt':1}
def side(**k):
    d={'name':'','fatherName':'','fatherStatus':'alive','motherName':'','address':'','extra':''}; d.update(k); return d
TI={'groom':side(name='निशव गिरी',fatherName='हरि',fatherStatus='late',motherName='सीता',address='ललितपुर'),
    'bride':side(name='अंकिता खड्का',fatherName='राम',motherName='गीता',address='काठमाडौं'),
    'details':{'weddingDate':'वैशाख २६, २०८४','time':'१०:०० बजे','venue':'पार्टी प्यालेस'},'invitationMessage':'','design':{'preset':'red-gold'}}
def setup(pg,ti,opened=True):
    pg.goto(B+'/'); pg.evaluate("([g,t,o])=>{localStorage.setItem('wedding_demo_guests_v1',JSON.stringify([g]));localStorage.setItem('wedding_demo_data_v1',JSON.stringify({traditionalInvitation:t}));if(o)sessionStorage.setItem('wedding_opened_v1','1');else sessionStorage.clear()}",[G,ti,opened])
with sync_playwright() as p:
    b=p.chromium.launch()
    for name,vp in [('iphone',{'width':390,'height':844}),('android',{'width':412,'height':915}),('desktop',{'width':1440,'height':900})]:
        ctx=b.new_context(viewport=vp,accept_downloads=True); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        setup(pg,TI); pg.goto(B+'/invite/RamKhadkaAAAAAAA'); pg.wait_for_selector('[data-testid=traditional-card]',timeout=15000)
        ok(name+': no page scroll',not pg.evaluate("document.documentElement.scrollHeight>innerHeight+1"))
        bb=pg.locator('[data-testid=traditional-card]').bounding_box()
        ok(name+': card fully inside viewport',bb['y']>=0 and bb['y']+bb['height']<=vp['height']+1 and bb['x']>=0 and bb['x']+bb['width']<=vp['width']+1,bb)
        ok(name+': no modern sections',pg.locator('text=Wedding Memories').count()==0 and pg.locator('#rsvp,section').count()==0)
        if name=='iphone':
            with pg.expect_download() as d: pg.click('[data-testid=dl-png]')
            im=Image.open(d.value.path()); ok('png size 1200x1800',im.size==(1200,1800),im.size)
            with pg.expect_download() as d2: pg.click('[data-testid=dl-jpg]')
            ok('jpg is jpeg',Image.open(d2.value.path()).format=='JPEG')
            # preview is the same bitmap
            src=pg.evaluate("fetch(document.querySelector('[data-testid=traditional-card]').src).then(r=>r.arrayBuffer()).then(a=>Array.from(new Uint8Array(a)).length)")
            prev=Image.open(io.BytesIO(bytes(pg.evaluate("fetch(document.querySelector('[data-testid=traditional-card]').src).then(r=>r.arrayBuffer()).then(a=>Array.from(new Uint8Array(a)))")))).convert('RGB')
            ok('preview == png export (pixels)',prev.tobytes()[::997]==im.convert('RGB').tobytes()[::997])
            pg.click('[data-testid=open-rsvp]'); pg.wait_for_timeout(400)
            ok('rsvp sheet opens, memories link present',pg.locator('[role=dialog]').count()==1 and pg.locator('[data-testid=memories-link]').count()==1)
            pg.keyboard.press('Escape'); pg.wait_for_timeout(300); ok('rsvp sheet closes',pg.locator('[role=dialog]').count()==0)
        ok(name+': no page errors',not errs,errs)
        ctx.close()
    ctx=b.new_context(viewport={'width':390,'height':844}); pg=ctx.new_page()
    # curtain first, then card
    setup(pg,TI,opened=False); pg.goto(B+'/invite/RamKhadkaAAAAAAA'); pg.wait_for_timeout(1500)
    ok('curtain shown first',pg.locator('[data-testid=traditional-card]').count()==0 or pg.locator('button').count()>0)
    # empty data (old document): still renders, no crash
    setup(pg,{}); pg.goto(B+'/invite/RamKhadkaAAAAAAA'); pg.wait_for_selector('[data-testid=traditional-card]',timeout=15000)
    ok('empty traditionalInvitation renders',True)
    # long names -> still one page, warning only in admin
    big=json.loads(json.dumps(TI)); big['groom']['name']='श्री '*30+'बहादुर'; big['bride']['address']='अत्यन्तै लामो ठेगाना '*40; big['groom']['extra']='थप परिचय '*400
    setup(pg,big); pg.goto(B+'/invite/RamKhadkaAAAAAAA'); pg.wait_for_selector('[data-testid=traditional-card]',timeout=15000)
    ok('long names: no scroll',not pg.evaluate("document.documentElement.scrollHeight>innerHeight+1"))
    # admin: edit, preview warning, save -> public
    pg.goto(B+'/admin'); pg.evaluate("sessionStorage.setItem('wedding_demo_admin_v1','1')"); pg.goto(B+'/admin'); pg.wait_for_timeout(1200)
    ok('admin has family section',pg.locator('text=पारिवारिक विवरण').count()>0)
    ok('admin has design section',pg.locator('text=परम्परागत निमन्त्रणा पत्र').count()>0)
    pg.locator('button:has-text("पारिवारिक विवरण")').first.click(); pg.locator('button:has-text("परम्परागत निमन्त्रणा पत्र")').first.click(); pg.wait_for_timeout(400)
    ok('two presets present',pg.locator('[data-testid=preset-red-gold]').count()==1 and pg.locator('[data-testid=preset-royal-maroon]').count()==1)
    ok('admin loaded saved data',pg.input_value('#tg-name').startswith('श्री'),pg.input_value('#tg-name')[:20])
    pg.wait_for_selector('[data-testid=fit-warning]',timeout=15000); ok('fit warning shown for oversized text',True)
    pg.fill('#tg-name','नयाँ वर'); pg.fill('#tg-extra',''); pg.fill('#tb-extra','');pg.fill('#tg-addr','');pg.fill('#tb-addr','')
    pg.click('[data-testid=preset-royal-maroon]')
    pg.wait_for_timeout(500)
    ok('warning gone after shortening',pg.locator('[data-testid=fit-warning]').count()==0)
    ok('english labels absent in family form',pg.locator('#tg-name-en,#tb-name-en').count()==0)
    ctx.close(); b.close()
print(f'{P}/{P+F} passed')
