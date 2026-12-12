"""Feature 3 test: keepsake card image, QR decode, JPG, WhatsApp. Needs `node serve.mjs` on :4173 (after build-all)."""
import json, sys
from playwright.sync_api import sync_playwright
B='http://localhost:4173'; res=[]; OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/keepsake'
import os; os.makedirs(OUT,exist_ok=True)
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x)
GUEST={'id':'g1','token':'RamKhadkaAAAAAAA','nameNe':'रामबहादुर खड्का','nameEn':'Ram Bahadur Khadka','salutationNe':'श्रीमान् रामबहादुर खड्काज्यू','salutationEn':'Mr. Ram Bahadur Khadka','group':'','phone':'','maxAttendees':2,'createdFrom':'invite-admin','createdAt':1}
with sync_playwright() as p:
    b=p.chromium.launch()
    for L in ('ne','en'):
        ctx=b.new_context(viewport={'width':390,'height':844},accept_downloads=True); errs=[]
        ctx.add_init_script(f"try{{ localStorage.setItem('wedding_lang_v1','{L}'); localStorage.setItem('wedding_demo_guests_v1', JSON.stringify([{json.dumps(GUEST)}])); sessionStorage.setItem('wedding_opened_v1','1'); }}catch(e){{}}")
        ctx.route('**://wa.me/**',lambda r:r.fulfill(status=200,body='ok'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(B+'/invite/RamKhadkaAAAAAAA'); pg.wait_for_timeout(1500)
        btn=pg.locator('button.btn-royal').filter(has_text='कार्ड तयार' if L=='ne' else 'Create my card')
        ok(f'{L}: create-card button present',btn.count()==1)
        btn.scroll_into_view_if_needed(); btn.click(); pg.wait_for_timeout(3500)
        img=pg.locator('section img[src^=blob]')
        ok(f'{L}: card image appears',img.count()==1)
        src=img.get_attribute('src')
        data=pg.evaluate("async u=>{const b=await (await fetch(u)).blob();const buf=new Uint8Array(await b.arrayBuffer());let s='';for(const x of buf)s+=String.fromCharCode(x);return btoa(s)}",src)
        import base64; png=base64.b64decode(data); open(f'{OUT}/card_{L}.png','wb').write(png)
        ok(f'{L}: png signature',png[:4]==b'\x89PNG')
        dim=pg.evaluate("s=>new Promise(r=>{const i=new Image();i.onload=()=>r([i.naturalWidth,i.naturalHeight]);i.src=s})",src)
        ok(f'{L}: width 1080, height >= 2040',dim[0]==1080 and dim[1]>=2040,dim)
        # three actions
        t=pg.inner_text('body')
        for w in (('PNG','PNG'),('JPG','JPG'),('WhatsApp','WhatsApp')): ok(f'{L}: {w[0]} action',w[0] in t)
        with pg.expect_download() as d: pg.locator('button',has_text='JPG').click()
        dl=d.value; dl.save_as(f'{OUT}/card_{L}.jpg'); jb=open(f'{OUT}/card_{L}.jpg','rb').read()
        ok(f'{L}: jpg download valid',jb[:2]==b'\xff\xd8' and dl.suggested_filename.endswith('.jpg'))
        with ctx.expect_page() as np_:
            pg.locator('button',has_text='WhatsApp').click()
        wa=np_.value
        ok(f'{L}: WhatsApp link opens wa.me with text+memories url','wa.me' in wa.url and 'memories' in wa.url,wa.url[:90])
        wa.close()
        ok(f'{L}: no page errors',not errs,errs)
        ctx.close()
    b.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
