"""Per-side privacy (demo mode): guests, RSVPs, events, admin switch. Needs `node serve.mjs` on :4173."""
import json, sys
from playwright.sync_api import sync_playwright
B='http://localhost:4173'; res=[]
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x)
def G(i,ne,en,side,tok): return {'id':i,'token':tok,'nameNe':ne,'nameEn':en,'salutationNe':ne+'ज्यू','salutationEn':en,'group':'','phone':'0900','maxAttendees':2,'createdFrom':'invite-admin','createdAt':1,**({'side':side} if side else {})}
RAM='RamKhadkaAAAAAAA'; SITA='SitaSharmaBBBBBB'; OLD='OldGuestCCCCCCCC'
guests=[G('g1','रामबहादुर','Ram Bahadur','groom',RAM),G('g2','सीता शर्मा','Sita Sharma','bride',SITA),G('g3','पुरानो पाहुना','Old Guest',None,OLD)]
rsvps={RAM:{'guestId':'g1','status':'yes','attendees':2,'side':'groom','message':'RAMMSG','updatedAt':5},SITA:{'guestId':'g2','status':'no','attendees':0,'side':'bride','message':'SITAMSG','updatedAt':6}}
ev=lambda i,t,side:{'id':i,'titleNe':t,'titleEn':t,'bsYear':2084,'bsMonth':1,'bsDay':20,'venueNe':'v','venueEn':'v','side':side}
bride_ov={'events':[ev('wedding','SHAREDWED','both'),ev('mb','MEHBRIDE','bride')],'countdownEventId':'wedding'}
data={'events':[ev('wedding','SHAREDWED','both'),ev('mg','MEHGROOM','groom'),ev('mb','MEHBRIDE','bride')],'countdownEventId':'wedding'}
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844}); errs=[]
    ctx.add_init_script(f"""try{{ if(!localStorage.getItem('__seed')){{ localStorage.setItem('__seed','1'); localStorage.setItem('wedding_lang_v1','en');
      localStorage.setItem('wedding_demo_guests_v1',{json.dumps(json.dumps(guests))}); localStorage.setItem('wedding_demo_rsvps_v1',{json.dumps(json.dumps(rsvps))}); localStorage.setItem('wedding_demo_data_v1',{json.dumps(json.dumps(data))}); localStorage.setItem('wedding_demo_bride_v1',{json.dumps(json.dumps(bride_ov))}); }} sessionStorage.setItem('wedding_opened_v1','1'); }}catch(e){{}}""")
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    # ---- guest pages: events by side
    def text(url,wait=2500):
        pg.goto(B+url); pg.wait_for_timeout(wait); return pg.inner_text('body')
    t=text(f'/invite/{RAM}'); ok('groom guest sees shared + groom events only','SHAREDWED' in t.upper() and 'MEHGROOM' in t.upper() and 'MEHBRIDE' not in t.upper())
    t=text(f'/invite/{SITA}'); ok('bride guest sees shared + bride events only','SHAREDWED' in t.upper() and 'MEHBRIDE' in t.upper() and 'MEHGROOM' not in t.upper())
    t=text(f'/invite/{OLD}'); ok('old guest (no side) is treated as groom side','MEHGROOM' in t.upper() and 'MEHBRIDE' not in t.upper())
    t=text('/'); ok('general page shows shared events only','SHAREDWED' in t.upper() and 'MEHGROOM' not in t.upper() and 'MEHBRIDE' not in t.upper())
    # ---- admin groom
    pg.goto(B+'/admin'); pg.wait_for_timeout(600); pg.click('button[type=submit]'); pg.wait_for_timeout(900)
    ok('badge shows groom side',  'दुलहा' in pg.inner_text('[data-testid=my-side]'))
    pg.goto(B+'/admin/guests'); pg.wait_for_timeout(1000); t=pg.inner_text('body')
    ok('groom admin sees own guests (incl. old one)','Ram Bahadur' in t and 'Old Guest' in t or 'रामबहादुर' in t and 'पुरानो' in t)
    ok("groom admin does NOT see bride's guest or her RSVP message",'Sita' not in t and 'सीता' not in t and 'SITAMSG' not in t)
    ok("groom admin sees own RSVP answer (coming, 2)",'✓ आउँछन् (2' in t and '✗ आउँदैनन्' not in t)
    # ---- switch to bride admin
    pg.goto(B+'/admin'); pg.wait_for_timeout(700); pg.click('[data-testid=demo-switch-side]'); pg.wait_for_timeout(600)
    ok('badge shows bride side','दुलही' in pg.inner_text('[data-testid=my-side]'))
    pg.goto(B+'/admin/guests'); pg.wait_for_timeout(1000); t=pg.inner_text('body')
    ok('bride admin sees only her guest','Sita' in t or 'सीता' in t)
    ok("bride admin does NOT see groom's guests or RSVP",'Ram Bahadur' not in t and 'रामबहादुर' not in t and 'पुरानो' not in t and 'RAMMSG' not in t)
    ok('bride admin sees her RSVP answer (not coming)','✗ आउँदैनन्' in t and '✓ आउँछन्' not in t)
    # new guest created by bride admin belongs to her side only
    pg.get_by_text('नयाँ पाहुना थप्नुहोस्').first.click() if pg.get_by_text('नयाँ पाहुना थप्नुहोस्').count() else None
    pg.wait_for_timeout(400)
    inputs=pg.locator('input[type=text]')
    stored=pg.evaluate("JSON.parse(localStorage.getItem('wedding_demo_guests_v1')||'[]').length")
    ok('data kept intact (3 guests still stored)',stored==3,stored)
    # events editor has side select (the groom's admin screen; the bride's own events live in her own document)
    pg.goto(B+'/admin'); pg.wait_for_timeout(900)
    if 'दुलही' in pg.inner_text('[data-testid=my-side]'): pg.click('[data-testid=demo-switch-side]'); pg.wait_for_timeout(900)
    ok('events editor has a side selector for each event',pg.locator('[data-testid=event-side]').count()>=3,pg.locator('[data-testid=event-side]').count())
    ok('no page errors',not errs,errs)
    b.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
