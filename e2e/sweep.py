import re, sys
from playwright.sync_api import sync_playwright
L=sys.argv[1]; dev=re.compile(r'[ऀ-ॿ]+')
T={'ne':dict(demo='डेमो खोल्नुहोस्',inv='विवाह निमन्त्रणा',man='विवाह व्यवस्थापन',it=['सारांश','पाहुना','पठाउनुहोस्','जानकारी','Preview','डिजाइन'],mt=['ड्यासबोर्ड','टिम','पाहुना','खर्च','अरू']),
   'en':dict(demo='Open demo',inv='Wedding Invitation',man='Wedding Management',it=['Summary','Guests','Send','Info','Preview','Design'],mt=['Dashboard','Team','Guests','Expenses','More'])}[L]
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844}); errs=[]
    ctx.add_init_script(f"if(!localStorage.getItem('__s')){{localStorage.setItem('wedding_tracker_lang_v1','{L}');localStorage.setItem('__s','1')}}")
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:4173/manage/'); pg.click(f"text={T['demo']}"); pg.wait_for_timeout(700)
    seen={}
    def grab(tag):
        pg.wait_for_timeout(500); t=pg.inner_text('body'); w=set(dev.findall(t)) if L=='en' else set()
        ov=pg.evaluate("document.documentElement.scrollWidth>innerWidth+1")
        print(tag,'devanagari:',sorted(w)[:8],'hscroll:',ov); pg.screenshot(path=f'/tmp/sw_{L}_{tag}.png',full_page=True)
    grab('entry')
    pg.get_by_text(T['man'],exact=True).first.click()
    for x in T['mt']:
        pg.locator('nav').get_by_text(x,exact=True).click(); grab('m_'+x)
        if x==T['mt'][4]:
            keys=['उपस्थिति (विवाहको दिन)','खानाको हिसाब','Vendor र Booking','कार्यक्रम','सपिङ, उपहार र काम','रिपोर्ट','Sync र सेटिङ']
            import json
            en=dict(re.findall(r'"([^"]+)": "([^"]*)"',open('/home/claude/wedding-tracker/src/lib/en.ts',encoding='utf-8').read()))
            for k in keys:
                nm=en.get(k,k) if L=='en' else k
                pg.get_by_role('button',name=re.compile(re.escape(nm))).first.click(timeout=4000); grab('more_'+str(keys.index(k)))
                pg.locator('nav').get_by_text(x,exact=True).click(); pg.wait_for_timeout(300)
    pg.get_by_role('button',name=T['inv']).first.click()
    for x in T['it']:
        pg.locator('nav').get_by_text(x,exact=True).click(); grab('i_'+x)
    print('errors',errs); b.close()
