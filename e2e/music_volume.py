"""Music: configured volume really controls playback (native + iPhone-style gain), compact widget never covers the open button. Needs `node serve.mjs` on :4173."""
import sys
from playwright.sync_api import sync_playwright
B='http://localhost:4173'; A='/home/claude/e2e/assets/'; res=[]
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x)
IOS="""Object.defineProperty(HTMLMediaElement.prototype,'volume',{get(){return 1},set(v){}});
window.__gains=[];const oc=AudioContext.prototype.createGain;AudioContext.prototype.createGain=function(){const g=oc.call(this);window.__gains.push(g);return g;};"""
def set_admin_volume(ctx,vol):
    a=ctx.new_page(); a.goto(B+'/admin/media'); a.wait_for_timeout(700)
    if a.locator('button[type=submit]').count(): a.click('button[type=submit]'); a.wait_for_timeout(800)
    if a.locator('[data-testid=track]').count()==0: a.set_input_files('[data-testid=music-input]',A+'song.wav'); a.wait_for_timeout(1200)
    a.locator('input[aria-label="Starting volume"]').fill(str(vol)); a.wait_for_timeout(200)
    a.locator('button:has-text("सेभ गर्नुहोस्")').first.click(); a.wait_for_timeout(1200); a.close()
def guest(ctx):
    g=ctx.new_page(); g.goto(B+'/'); g.wait_for_timeout(1800); g.mouse.click(200,300); g.wait_for_timeout(2600); return g
with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    # ---------- A: normal browsers (audio.volume works)
    ctx=b.new_context(viewport={'width':390,'height':844}); errs=[]
    set_admin_volume(ctx,0.2)
    g=guest(ctx); g.on('pageerror',lambda e:errs.append(str(e)))
    v=g.evaluate("document.querySelector('audio').volume"); lv=g.get_attribute('[data-testid=music]','data-level')
    ok('admin 20% -> guest plays at 20% (native volume)',abs(v-0.2)<0.03 and lv=='0.20',(v,lv))
    ok('music is actually playing',g.evaluate("!document.querySelector('audio').paused"))
    g.close(); set_admin_volume(ctx,0.5)
    g=guest(ctx); v=g.evaluate("document.querySelector('audio').volume")
    ok('admin changed to 50% -> guest plays at 50%',abs(v-0.5)<0.03,v)
    g.close(); set_admin_volume(ctx,0.1)
    g=guest(ctx); v1=g.evaluate("document.querySelector('audio').volume"); g.close(); set_admin_volume(ctx,0.9); g=guest(ctx); v2=g.evaluate("document.querySelector('audio').volume")
    ok('low setting plays quieter than high setting',v1<v2 and abs(v1-0.1)<0.03 and abs(v2-0.9)<0.03,(v1,v2))
    g.locator('[data-testid=music-toggle]').click(); g.wait_for_timeout(300)
    ok('OFF button stops music',g.evaluate("document.querySelector('audio').paused"))
    g.locator('[data-testid=music-toggle]').click(); g.wait_for_timeout(2200)
    ok('ON restarts at the administrator volume (10%/90% setting kept, not reset)',g.evaluate("!document.querySelector('audio').paused") and abs(g.evaluate("document.querySelector('audio').volume")-0.9)<0.03,g.evaluate("document.querySelector('audio').volume"))
    ok('no volume slider / settings button for guests',g.locator('[data-testid=music-volume]').count()==0 and g.locator('[data-testid=music] button').count()==1)
    g.close()
    # ---------- B: iPhone-style (audio.volume is read-only) -> Web Audio gain
    set_admin_volume(ctx,0.2)
    g=ctx.new_page(); g.add_init_script(IOS); g.on('pageerror',lambda e:errs.append(str(e))); g.goto(B+'/'); g.wait_for_timeout(2500)
    mode=g.get_attribute('[data-testid=music]','data-volume-mode'); ok('iPhone-style browser uses the gain path',mode=='gain',mode)
    g.mouse.click(200,300); g.wait_for_timeout(3000)
    gv=g.evaluate("window.__gains.length?window.__gains[window.__gains.length-1].gain.value:-1")
    ok('gain node exists and settles at 20% (not device-only)',abs(gv-0.2)<0.03,gv)
    ok('plays from our own copy of the song (blob) and is playing',g.evaluate("document.querySelector('audio').src.startsWith('blob:') && !document.querySelector('audio').paused"))
    g.locator('[data-testid=music-toggle]').click(); g.wait_for_timeout(300); ok('OFF works on the gain path',g.evaluate("document.querySelector('audio').paused"))
    g.locator('[data-testid=music-toggle]').click(); g.wait_for_timeout(1800); ok('ON works on the gain path',g.evaluate("!document.querySelector('audio').paused"))
    g.close()
    # ---------- C: compact widget, never over the open button / card
    ctx.close(); ctx=b.new_context(viewport={'width':390,'height':844})
    set_admin_volume(ctx,0.6)
    for (w,h) in [(320,568),(360,640),(375,667),(390,844),(430,932),(844,390)]:
        pg=ctx.new_page(); pg.set_viewport_size({'width':w,'height':h}); pg.goto(B+'/'); pg.wait_for_timeout(1800)
        wb=pg.locator('[data-testid=music-toggle]').bounding_box()
        btn=pg.locator('button',has_text='खोल्नुहोस्').or_(pg.locator('button',has_text='Open')).first
        bb=btn.bounding_box() if btn.count() else None
        inter=bb and not (wb['x']+wb['width']<=bb['x'] or bb['x']+bb['width']<=wb['x'] or wb['y']+wb['height']<=bb['y'] or bb['y']+bb['height']<=wb['y'])
        ok(f'{w}x{h}: small pill ({wb["width"]:.0f}x{wb["height"]:.0f}px) at the top-right, inside the screen',wb['height']<=30 and wb['width']<=70 and wb['y']<=16 and w-(wb['x']+wb['width'])<=16 and wb['x']+wb['width']<=w,(round(wb['x']),round(wb['y']),round(wb['width']),round(wb['height'])))
        ok(f'{w}x{h}: nothing left at the bottom-left, one control only, no language switch',pg.locator('[data-testid=music] button').count()==1 and pg.locator('[role=group][aria-label=Language]').count()==0 and pg.evaluate("[...document.querySelectorAll('[data-testid=music] *')].every(e=>{const r=e.getBoundingClientRect();return r.width===0||r.top<120})"))
        ok(f'{w}x{h}: does not cover the open-invitation button',bb is not None and not inter,(wb,bb))
        if (w,h)==(390,844): pg.screenshot(path='/tmp/music_curtain_390.png')
        if (w,h)==(320,568): pg.screenshot(path='/tmp/music_curtain_320.png')
        pg.close()
    pg=ctx.new_page(); pg.set_viewport_size({'width':1280,'height':800}); pg.goto(B+'/'); pg.wait_for_timeout(1500); pg.screenshot(path='/tmp/music_desktop.png')
    mp=ctx.new_page(); mp.goto(B+'/memories'); mp.wait_for_timeout(1200); ok('memories page (guest) has no language switch either',mp.locator('[role=group][aria-label=Language]').count()==0)
    ok('no page errors',not errs,errs)
    b.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
