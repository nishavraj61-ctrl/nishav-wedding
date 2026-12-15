"""Traditional card (real HTML): curtain -> typewriter -> card, scroll to the rest of the site, bottom = दर्शनाभिलाषी | प्रार्थी only, NE/EN, preview == public component."""
from playwright.sync_api import sync_playwright
import json, io
from PIL import Image
B='http://localhost:4173'
P=0;F=0
def ok(n,c,x=''):
    global P,F
    if c: P+=1
    else: F+=1; print('FAIL',n,x)
def side(**k):
    d={'name':'','fatherName':'','fatherStatus':'alive','motherName':'','address':'','extra':''}; d.update(k); return d
TI={'groom':side(name='निशव गिरी',fatherName='हरि',fatherStatus='late',motherName='सीता',address='ललितपुर'),
    'bride':side(name='अंकिता खड्का',fatherName='राम',motherName='गीता',address='काठमाडौं'),
    'details':{'weddingDate':'वैशाख २६, २०८४','venue':'पार्टी प्यालेस'},'invitationMessage':'','design':{'preset':'red-gold'}}
FAM={'categories':[{'id':'a','title':'काका / काकी','names':[{'id':'1','text':'रमेश'},{'id':'2','text':'सुनिता'}]},{'id':'e','title':'खाली','names':[]}],'prarthi':{'lines':'गिरी परिवार','contact':'९८००'}}
G={'id':'g1','token':'RamKhadkaAAAAAAA','nameNe':'रामबहादुर','nameEn':'Ram','salutationNe':'श्रीमान् रामबहादुर खड्काज्यू','salutationEn':'Mr. Ram','group':'','phone':'','maxAttendees':2,'createdFrom':'invite-admin','createdAt':1,'side':'groom'}
VISIBLE_LEN="(sel)=>{const el=document.querySelector(sel);let n=0;const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let t;while(t=w.nextNode()){let e=t.parentElement,hidden=false;while(e&&e!==el.parentElement){if(getComputedStyle(e).opacity==='0'){hidden=true;break}e=e.parentElement}if(!hidden)n+=t.textContent.length}return n}"
def seed(pg,lang='ne',opened=False,typed=False):
    pg.goto(B+'/'); pg.evaluate("([t,f,g,l,o,ty])=>{sessionStorage.clear();localStorage.setItem('wedding_demo_data_v1',JSON.stringify({traditionalInvitation:t}));localStorage.setItem('wedding_demo_family_groom_v1',JSON.stringify(f));localStorage.setItem('wedding_demo_guests_v1',JSON.stringify([g]));localStorage.setItem('wedding_lang_v1',l);if(o)sessionStorage.setItem('wedding_opened_v1','1');if(ty)sessionStorage.setItem('wedding_typed_v1','1')}",[TI,FAM,G,lang,opened,typed])
with sync_playwright() as p:
    b=p.chromium.launch()
    ctx=b.new_context(viewport={'width':390,'height':844}); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    seed(pg); pg.goto(B+'/invite/RamKhadkaAAAAAAA'); pg.wait_for_timeout(1200)
    # --- curtain first, then the card appears and TYPES
    btn=pg.locator('button',has_text='खोल्नुहोस्').or_(pg.locator('button',has_text='Open')).first
    ok('curtain button shown first',btn.count()>0)
    btn.click()
    pg.wait_for_selector('[data-testid=traditional-card]',timeout=10000)
    # --- OPTION C: no typing at all; every text is fully readable the moment the card shows
    pg.wait_for_timeout(150)
    HIDDEN="()=>{const el=document.querySelector('[data-testid=traditional-card]');let hid=0,tot=0;const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let t;while(t=w.nextNode()){if(!t.textContent.trim())continue;tot++;let e=t.parentElement;while(e&&e!==el.parentElement){if(getComputedStyle(e).opacity==='0'||getComputedStyle(e).visibility==='hidden'){hid++;break}e=e.parentElement}}return [hid,tot]}"
    hid,tot=pg.evaluate(HIDDEN)
    ok('all invitation text visible right after the curtain opens (nothing hidden)',hid==0 and tot>10,(hid,tot))
    t0=pg.inner_text('[data-testid=card-before]'); pg.wait_for_timeout(1500); t1=pg.inner_text('[data-testid=card-before]')
    ok('no typing: text identical immediately and 1.5 s later and already complete',t0==t1 and t0.rstrip().endswith('सु-सम्पन्न हुने'),(t0,t1))
    ok('card is "done" from the start (no animation stages)',pg.locator('[data-testid=traditional-card]').get_attribute('data-stage')=='done')
    ok('decorative glow animation runs on borders/ornaments',pg.evaluate("()=>{const f=document.querySelector('[data-testid=traditional-card] .tc-frame');const o=document.querySelector('[data-testid=traditional-card] .tc-orn');return getComputedStyle(f).animationName!=='none'&&getComputedStyle(o).animationName!=='none'}"))
    ok('text elements themselves are not animated',pg.evaluate("()=>[...document.querySelectorAll('[data-testid=traditional-card] p, [data-testid=traditional-card] h2')].every(e=>getComputedStyle(e).animationName==='none')"))
    h1=pg.locator('[data-testid=traditional-card]').bounding_box()['height']
    h2=pg.locator('[data-testid=traditional-card]').bounding_box()['height']
    ok('card height stable',abs(h1-h2)<1.5,(h1,h2))
    full=pg.inner_text('[data-testid=card-before]')
    ok('family sentence is real text with the names','निशव गिरी' in full and 'अंकिता खड्का' in full and 'स्व. हरि' in full,full)
    ok('card is real HTML (no canvas/img)',pg.locator('[data-testid=traditional-card] canvas, [data-testid=traditional-card] img').count()==0)
    # --- bottom: only दर्शनाभिलाषी | प्रार्थी
    bt=pg.inner_text('[data-testid=card-bottom]')
    ok('bottom has दर्शनाभिलाषी and प्रार्थी','दर्शनाभिलाषी' in bt and 'प्रार्थी' in bt and 'रमेश' in bt and 'गिरी परिवार' in bt,bt)
    ok('no date/venue in the card',all(x not in pg.inner_text('[data-testid=traditional-card]') for x in ['वैशाख २६','पार्टी प्यालेस']))
    ok('empty category hidden','खाली' not in bt)
    # --- the whole existing website continues below
    ok('page is long (card + existing sections)',pg.evaluate("document.documentElement.scrollHeight")>3*844)
    ok('existing sections present below the card',('उपस्थिति' in pg.inner_text('main')) and ('कार्यक्रम' in pg.inner_text('main')))
    ok('existing Details/gallery/countdown present',pg.locator('main section').count()>=6)
    pg.evaluate("window.scrollTo(0,document.body.scrollHeight)"); pg.wait_for_timeout(500); pg.evaluate("window.scrollTo(0,0)"); pg.wait_for_timeout(300)
    ok('no replay on scroll',pg.locator('[data-testid=traditional-card]').get_attribute('data-stage')=='done')
    # --- reload in same session: no replay
    pg.reload(); pg.wait_for_selector('[data-testid=traditional-card]',timeout=10000)
    ok('no replay after reload (same session)',pg.locator('[data-testid=traditional-card]').get_attribute('data-stage')=='done')
    # --- language switch
    pg.evaluate("l=>localStorage.setItem('wedding_lang_v1',l)",'en'); pg.reload(); pg.wait_for_timeout(1500)
    ok('English: title + sentence',pg.inner_text('[data-testid=card-title]')=='Heartfelt Invitation' and 'Our dear son' in pg.inner_text('[data-testid=card-before]'))
    ok('English: bottom headings','Eagerly awaiting' in pg.inner_text('[data-testid=card-darshan]'))
    pg.evaluate("l=>localStorage.setItem('wedding_lang_v1',l)",'ne'); pg.reload(); pg.wait_for_timeout(1500)
    ok('Nepali again',pg.inner_text('[data-testid=card-title]')=='हार्दिक निमन्त्रणा')
    ok('no page errors',not errs,errs)
    # --- no horizontal scroll on several sizes
    for w,h in [(360,740),(390,844),(768,1024),(1440,900)]:
        pg.set_viewport_size({'width':w,'height':h}); pg.wait_for_timeout(300)
        ok(f'no horizontal scroll {w}',pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
    ctx.close()
    # --- reduced motion: shown at once
    ctx=b.new_context(viewport={'width':390,'height':844},reduced_motion='reduce'); pg=ctx.new_page(); seed(pg,opened=True); pg.goto(B+'/invite/RamKhadkaAAAAAAA'); pg.wait_for_selector('[data-testid=traditional-card]',timeout=10000)
    ok('reduced motion: no decorative animation',pg.evaluate("()=>{const f=document.querySelector('[data-testid=traditional-card] .tc-frame');const o=document.querySelector('[data-testid=traditional-card] .tc-orn');return getComputedStyle(f).animationName==='none'&&getComputedStyle(o).animationName==='none'}")); ctx.close()
    # --- long names: still readable, nothing clipped
    big=json.loads(json.dumps(TI)); big['groom']['name']='श्री '*20+'बहादुर'; big['bride']['address']='अत्यन्तै लामो ठेगाना '*30
    ctx=b.new_context(viewport={'width':360,'height':740}); pg=ctx.new_page(); seed(pg,opened=True,typed=True); pg.evaluate("t=>localStorage.setItem('wedding_demo_data_v1',JSON.stringify({traditionalInvitation:t}))",big); pg.goto(B+'/invite/RamKhadkaAAAAAAA'); pg.wait_for_selector('[data-testid=traditional-card]',timeout=10000)
    ok('long names: no horizontal overflow',pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")); ctx.close()
    # --- admin preview is the same component
    ctx=b.new_context(viewport={'width':430,'height':900}); pg=ctx.new_page(); seed(pg,opened=True); pg.evaluate("sessionStorage.setItem('wedding_demo_admin_v1','1')"); pg.goto(B+'/admin'); pg.wait_for_timeout(1200)
    pg.locator('button:has-text("परम्परागत निमन्त्रणा पत्र")').first.click(); pg.wait_for_timeout(500)
    ok('admin preview renders the same card component',pg.locator('[data-testid=admin-card-preview] [data-testid=traditional-card]').count()==1 and pg.locator('[data-testid=admin-card-preview] [data-testid=traditional-card]').get_attribute('data-stage')=='done')
    ok('admin preview text equals public text','निशव गिरी' in pg.inner_text('[data-testid=admin-card-preview] [data-testid=card-before]'))
    ok('two presets present',pg.locator('[data-testid=preset-red-gold]').count()==1 and pg.locator('[data-testid=preset-royal-maroon]').count()==1)
    ctx.close(); b.close()
print(f'{P}/{P+F} passed')
