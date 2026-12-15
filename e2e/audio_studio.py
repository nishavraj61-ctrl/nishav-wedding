"""Audio Studio (demo mode): multi-file, trim, reorder, remove/replace, merge to ONE mp3, no gaps, guest playback. Needs `node serve.mjs` on :4173."""
import sys, os, re, base64, subprocess, json
from playwright.sync_api import sync_playwright
B='http://localhost:4173'; A='/home/claude/e2e/assets/'; res=[]; OUT='/tmp/studio'; os.makedirs(OUT,exist_ok=True)
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x)
def secs(t): m,s=t.split(':'); return int(m)*60+float(s)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); ctx=b.new_context(viewport={'width':390,'height':844}); errs=[]; reqs=[]
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('request',lambda r:reqs.append(r.url))
    pg.goto(B+'/admin/media'); pg.wait_for_timeout(800); pg.click('button[type=submit]'); pg.wait_for_timeout(800)
    # existing upload still works
    pg.set_input_files('[data-testid=music-input]',A+'song.wav'); pg.wait_for_timeout(1200)
    ok('existing music upload still works (1 track)',pg.locator('[data-testid=track]').count()==1)
    ok('studio code NOT loaded until opened',not any('AudioStudio' in u for u in reqs))
    pg.click('[data-testid=open-studio]'); pg.wait_for_selector('[data-testid=audio-studio]'); pg.wait_for_timeout(500)
    ok('studio code loads only when opened',any('AudioStudio' in u for u in reqs))
    ok('mp3 encoder not loaded yet',not any(re.search(r'lamejs',u,re.I) for u in reqs))
    # one file, then several
    pg.set_input_files('[data-testid=studio-input]',A+'tone_a.wav'); pg.wait_for_timeout(1500)
    ok('one audio file added',pg.locator('[data-testid=studio-clip]').count()==1)
    ok('shows filename and original duration','tone_a.wav' in pg.inner_text('[data-testid=studio-clip]') and '00:20.0' in pg.inner_text('[data-testid=studio-clip]'),pg.inner_text('[data-testid=studio-clip]')[:80])
    pg.set_input_files('[data-testid=studio-input]',[A+'tone_b.wav',A+'tone_c.wav']); pg.wait_for_timeout(2500)
    ok('more files added later (3 total)',pg.locator('[data-testid=studio-clip]').count()==3)
    # trim clip 1 by dragging: start -> 25% (5 s), end -> 50% of 20 s = 10 s
    pg.locator('[data-testid=studio-clip-open]').nth(0).click(); pg.wait_for_selector('[data-testid=waveform]')
    wf=pg.locator('[data-testid=waveform]'); bb=wf.bounding_box(); y=bb['y']+bb['height']/2
    pg.mouse.move(bb['x']+3,y); pg.mouse.down(); pg.mouse.move(bb['x']+bb['width']*0.25,y,steps=6); pg.mouse.up()
    pg.mouse.move(bb['x']+bb['width']-3,y); pg.mouse.down(); pg.mouse.move(bb['x']+bb['width']*0.5,y,steps=6); pg.mouse.up(); pg.wait_for_timeout(200)
    s=secs(pg.inner_text('[data-testid=trim-start]')); e=secs(pg.inner_text('[data-testid=trim-end]')); ln=secs(pg.inner_text('[data-testid=trim-len]'))
    ok('drag handles: start≈5s end≈10s length≈5s',abs(s-5)<0.4 and abs(e-10)<0.4 and abs(ln-5)<0.6,(s,e,ln))
    pg.screenshot(path=OUT+'/studio_trim.png',full_page=True)
    # clip 2 by buttons: start +1 +1 = 2s, end 15 -> 10 via -1 x5  => 8s
    pg.locator('[data-testid=studio-clip-open]').nth(1).click(); pg.wait_for_selector('[data-testid=studio-trim]')
    t=pg.locator('[data-testid=studio-trim]')
    for _ in range(10): t.locator('[data-testid=start-plus]').click()   # +0.1 x10 = 1.0
    for _ in range(10): t.locator('[data-testid=start-plus]').click()   # 2.0
    for _ in range(5): t.locator('button:text-is("−1s")').nth(1).click()  # end 15 -> 10
    ok('buttons fine-tune: clip 2 = 2.0s..10.0s (8s)',abs(secs(t.locator('[data-testid=trim-start]').inner_text())-2)<0.05 and abs(secs(t.locator('[data-testid=trim-end]').inner_text())-10)<0.05,(t.locator('[data-testid=trim-start]').inner_text(),t.locator('[data-testid=trim-end]').inner_text()))
    # clip 3 very short: end handle to 20% of 12 s = 2.4 s
    pg.locator('[data-testid=studio-clip-open]').nth(2).click(); pg.wait_for_selector('[data-testid=waveform]')
    wf=pg.locator('[data-testid=waveform]'); bb=wf.bounding_box(); y=bb['y']+bb['height']/2
    pg.mouse.move(bb['x']+bb['width']-3,y); pg.mouse.down(); pg.mouse.move(bb['x']+bb['width']*0.2,y,steps=6); pg.mouse.up(); pg.wait_for_timeout(200)
    ln3=secs(pg.inner_text('[data-testid=trim-len]')); ok('very short selection allowed (~2.4s)',abs(ln3-2.4)<0.5,ln3)
    # preview single clip
    pg.click('[data-testid=preview-clip]'); pg.wait_for_timeout(300)
    ok('clip preview plays',pg.locator('[data-testid=preview-clip]:has-text("रोक्नुहोस्")').count()==1)
    pg.click('[data-testid=preview-clip]')
    tot=lambda:secs(re.search(r'(\d\d:\d\d\.\d)',pg.inner_text('[data-testid=studio-total]')).group(1))
    print('LENS',pg.locator('[data-testid=studio-clip-len]').all_inner_texts(),pg.inner_text('[data-testid=studio-total]'))
    ok('total playlist duration = sum of the parts (≈ 5 + 8 + 2.4)',abs(tot()-15.4)<1.0,tot())
    # reorder: move clip 3 to the top
    names=lambda:[re.sub(r'^\d+\.\s*','',x.split('\n')[0]) for x in pg.locator('[data-testid=studio-clip-open]').all_inner_texts()]
    for _ in range(2): pg.locator('[data-testid=studio-clip]').nth(2 if _==0 else 1).locator('button[aria-label="Move up"]').click(); pg.wait_for_timeout(150)
    ok('reorder: tone_c first, then a, then b',names()==['tone_c.wav','tone_a.wav','tone_b.wav'],names())
    # remove + replace an extra clip, others untouched
    before=pg.inner_text('[data-testid=studio-total]')
    pg.set_input_files('[data-testid=studio-input]',A+'tone_a.wav'); pg.wait_for_timeout(1200)
    ok('4th clip added',pg.locator('[data-testid=studio-clip]').count()==4)
    pg.wait_for_selector('[data-testid=studio-trim]')
    pg.set_input_files('[data-testid=studio-replace-input]',A+'tone_c.wav') if False else None
    with pg.expect_file_chooser() as fc: pg.click('[data-testid=replace-clip]')
    fc.value.set_files(A+'tone_c.wav'); pg.wait_for_timeout(1200)
    ok('replace one clip: name changes, the other three keep their order',names()==['tone_c.wav','tone_a.wav','tone_b.wav','tone_c.wav'],names())
    pg.locator('[data-testid=studio-clip]').nth(3).locator('[data-testid=remove-clip]').click(); pg.wait_for_timeout(200)
    ok('remove a clip: back to 3, total unchanged',pg.locator('[data-testid=studio-clip]').count()==3 and pg.inner_text('[data-testid=studio-total]')==before)
    # broken file
    pg.set_input_files('[data-testid=studio-input]',A+'broken.mp3'); pg.wait_for_timeout(1200)
    ok('unreadable file: friendly error, nothing lost',pg.locator('[data-testid=studio-clip]').count()==3 and ('खोल्न सकिएन' in pg.inner_text('body')),)
    # preview whole playlist
    pg.click('[data-testid=preview-all]'); pg.wait_for_timeout(500)
    ok('complete playlist preview plays',pg.locator('[data-testid=preview-all]:has-text("रोक्नुहोस्")').count()==1 and pg.locator('[role=progressbar]').count()==1)
    pg.click('[data-testid=preview-all]')
    # save
    pg.fill('[data-testid=studio-title]','Our wedding mix')
    pg.click('[data-testid=studio-save]'); pg.wait_for_selector('[data-testid=track]:nth-of-type(2)',timeout=30000) if False else None
    pg.wait_for_function("document.querySelectorAll('[data-testid=track]').length===2",timeout=40000); pg.wait_for_timeout(500)
    ok('saved: studio track added next to the old one (old music kept)',pg.locator('[data-testid=track]').count()==2)
    ok('new studio track is the selected one',pg.locator('input[type=radio]').nth(2).is_checked())
    ok('mp3 encoder loaded only at save time',any(re.search(r'lamejs',u,re.I) for u in reqs))
    ok('success message','सेभ भयो' in pg.inner_text('body'))
    # guest page: one player, plays the merged file
    g=ctx.new_page(); g.goto(B+'/'); g.evaluate("sessionStorage.setItem('wedding_opened_v1','1')"); g.reload(); g.wait_for_timeout(1500); g.mouse.click(200,300); g.wait_for_timeout(1500)
    src=g.evaluate("document.querySelector('audio').src")
    ok('guest player has exactly ONE audio element with the merged file',g.locator('audio').count()==1 and src.startswith('data:audio/mpeg'),src[:30])
    ok('guest music starts after a tap and keeps playing',g.evaluate("!document.querySelector('audio').paused"))
    open(OUT+'/mix.mp3','wb').write(base64.b64decode(src.split(',',1)[1]))
    pr=json.loads(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','json',OUT+'/mix.mp3'],capture_output=True,text=True).stdout)
    dur=float(pr['format']['duration'])
    ok('merged file is ONE mp3 whose length equals the playlist total',abs(dur-tot())<0.5,(dur,tot()))
    sd=subprocess.run(['ffmpeg','-i',OUT+'/mix.mp3','-af','silencedetect=noise=-45dB:d=0.1','-f','null','-'],capture_output=True,text=True).stderr
    ok('no silence anywhere (no gaps between songs)','silence_start' not in sd,re.findall(r'silence_start: [\d.]+',sd)[:3])
    # frequency per part: 1320 -> 440 -> 880
    subprocess.run(['ffmpeg','-y','-i',OUT+'/mix.mp3','-ac','1','-ar','8000',OUT+'/mix.wav'],capture_output=True)
    import wave,struct
    w=wave.open(OUT+'/mix.wav'); n=w.getnframes(); sr=w.getframerate(); d=struct.unpack('<%dh'%n,w.readframes(n))
    def freq(t0,t1):
        seg=d[int(t0*sr):int(t1*sr)]; z=sum(1 for i in range(1,len(seg)) if (seg[i-1]<0)!=(seg[i]<0)); return z/2/(t1-t0)
    a=freq(0.3,2.0); bq=freq(3.0,6.0); c=freq(9.0,13.0)
    ok('order & parts are right: 1320 Hz, then 440 Hz, then 880 Hz',abs(a-1320)<40 and abs(bq-440)<20 and abs(c-880)<30,(a,bq,c))
    g.screenshot(path=OUT+'/guest.png')
    ok('no page errors',not errs,errs)
    b.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
