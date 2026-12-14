from playwright.sync_api import sync_playwright
import json,sys
TI={'groom':{'name':'निशव गिरी','fatherName':'हरि प्रसाद गिरी','fatherStatus':'late','motherName':'सीता गिरी','address':'गोदावरी, ललितपुर','extra':''},
 'bride':{'name':'अंकिता खड्का','fatherName':'राम बहादुर खड्का','fatherStatus':'alive','motherName':'गीता खड्का','address':'कलिकोट, काठमाडौं','extra':''},
 'details':{'weddingDate':'वैशाख २६, २०८४','weekday':'आइतबार','time':'बिहान १०:०० बजे','venue':'पार्टी प्यालेस','venueAddress':'काठमाडौं','contact':'९८XXXXXXXX'},
 'invitationMessage':'','design':{'preset':sys.argv[1] if len(sys.argv)>1 else 'red-gold'}}
G={'id':'g1','token':'RamKhadkaAAAAAAA','nameNe':'रामबहादुर खड्का','nameEn':'R','salutationNe':'श्रीमान् रामबहादुर खड्काज्यू','salutationEn':'Mr. R','group':'','phone':'','maxAttendees':2,'createdFrom':'invite-admin','createdAt':1}
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2); pg=ctx.new_page()
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:4173/'); pg.evaluate("([g,t])=>{localStorage.setItem('wedding_demo_guests_v1',JSON.stringify([g]));localStorage.setItem('wedding_demo_data_v1',JSON.stringify({traditionalInvitation:t}));sessionStorage.setItem('wedding_opened_v1','1')}",[G,TI])
    pg.goto('http://localhost:4173/invite/RamKhadkaAAAAAAA'); pg.wait_for_selector('[data-testid=traditional-card]',timeout=15000); pg.wait_for_timeout(500)
    pg.screenshot(path='/tmp/t_phone.png')
    pg.set_viewport_size({'width':1440,'height':900}); pg.wait_for_timeout(600); pg.screenshot(path='/tmp/t_desk.png')
    print('scrollable:',pg.evaluate("document.documentElement.scrollHeight>innerHeight+1"), errs)
