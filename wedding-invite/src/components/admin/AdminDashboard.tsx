import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Camera, Crown, Link2, ScrollText, UsersRound, Check, Copy, ExternalLink, Heart, ImagePlus, Loader2, LogOut, MessageSquareText, Phone, Sparkles, Type, Users, X } from 'lucide-react';
import { backendReady } from '../../lib/backend';
import { prepareForSave } from '../../lib/adminSave';
import { FONT_OPTIONS, loadFonts } from '../../lib/fonts';
import { mergeInvitation } from '../../lib/merge';
import { StaleSaveError, friendlyError, saveInvitation, setDemoSide, signOutAdmin, subscribeInvitation, type AdminUser } from '../../lib/store';
import { markOldDataAsGroomSide } from '../../lib/migrateSides';
import { SIDE_LABEL } from '../../lib/side';
import type { InvitationData } from '../../types/invitation';
import BlessingsEditor from './BlessingsEditor';
import EventsEditor from './EventsEditor';
import FontsEditor from './FontsEditor';
import PhotoField from './PhotoField';
import { DesignEditor, FamilyEditor, TextEditor } from './TraditionalEditor';
import FamilyListEditor from './FamilyListEditor';
import LinkManager from './LinkManager';
import { BiField, btnGhost, btnPrimary, Section, TextField, Toast, type ToastState } from './ui';

/** Compare two invitations ignoring key order. */
const keyOf = (d: InvitationData) => JSON.stringify(mergeInvitation(d));

export default function AdminDashboard({ user }: { user: AdminUser }) {
  const [saved, setSaved] = useState<InvitationData | null>(null);
  const [draft, setDraft] = useState<InvitationData | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const savedRef = useRef<InvitationData | null>(null);
  /** The stored version this admin's draft started from. If the stored one differs at save time, someone else saved meanwhile. */
  const baseRef = useRef<InvitationData | null>(null);

  useEffect(() => {
    loadFonts(['tiro', 'mukta', ...FONT_OPTIONS.map((f) => f.id)]);
  }, []);

  useEffect(
    () =>
      subscribeInvitation(
        (d) => {
          const prev = savedRef.current;
          savedRef.current = d;
          setSaved(d);
          // Keep what is being typed; only follow the saved data when there are no unsaved edits.
          setDraft((cur) => {
            const follow = cur === null || (prev !== null && keyOf(cur) === keyOf(prev));
            if (follow) baseRef.current = d;
            return follow ? d : cur;
          });
        },
        (err) => {
          console.error('Admin load failed', err);
          setLoadFailed(true);
        },
        user.side,
      ),
    [user.side],
  );

  const dirty = draft !== null && saved !== null && keyOf(draft) !== keyOf(saved);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const say = useCallback((kind: ToastState['kind'], text: string) => setToast({ kind, text, key: Date.now() }), []);
  const closeToast = useCallback(() => setToast(null), []);
  const photoError = useCallback((msg: string) => say('error', msg), [say]);

  const update = (p: Partial<InvitationData>) => {
    setConfirmDiscard(false);
    setDraft((d) => (d ? { ...d, ...p } : d));
  };

  const save = async () => {
    if (!draft || saving) return;
    const { data, errors } = prepareForSave(draft);
    if (errors.length) {
      say('error', errors.join('\n'));
      return;
    }
    setSaving(true);
    try {
      await saveInvitation(data, baseRef.current, user.side);
      baseRef.current = mergeInvitation(data);
      setDraft(data);
      say('ok', 'सेभ भयो। Invitation अपडेट भयो, link उही छ।\n(Saved. The same link now shows the new details.)');
    } catch (err) {
      console.error('Save failed', err);
      say(
        'error',
        err instanceof StaleSaveError
          ? 'सेभ गरिएन: तपाईं सम्पादन गर्दागर्दै अर्को admin ले invitation परिवर्तन गरिसक्यो। उसको काम नमेटिनको लागि यो पेज reload गर्नुहोस् (तपाईंको परिवर्तन फेरि गर्नुपर्नेछ)।\n(Not saved: the other admin changed the invitation meanwhile. Reload the page.)'
          : friendlyError(err),
      );
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    if (!confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    baseRef.current = savedRef.current;
    setDraft(saved);
    setConfirmDiscard(false);
  };

  // the groom's main link stays "/" (every link already shared keeps working); the bride's main link is her own family page
  const mainPath = user.side === 'bride' ? '/family/bride' : '/';
  const copyLink = async () => {
    const url = `${window.location.origin}${mainPath}`;
    try {
      await navigator.clipboard.writeText(url);
      say('ok', `Link copy भयो:\n${url}`);
    } catch {
      say('ok', `यो link copy गर्नुहोस्:\n${url}`);
    }
  };

  if (loadFailed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory-100 px-6 text-center">
        <div>
          <p className="text-xl font-semibold text-crimson-700">डाटा लोड हुन सकेन</p>
          <p className="mt-2 text-base text-maroon-900/70">इन्टरनेट वा Firebase नियम (rules) जाँच्नुहोस्, अनि page refresh गर्नुहोस्।</p>
        </div>
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory-100" role="status">
        <Loader2 className="h-8 w-8 animate-spin text-crimson-700" aria-label="Loading" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ivory-100 pb-40">
      <Toast toast={toast} onClose={closeToast} />

      <header className="bg-maroon-royal px-4 pb-5 pt-[max(1rem,env(safe-area-inset-top))] text-gold-300">
        <div className="mx-auto flex max-w-2xl items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-heading text-2xl">विवाह निमन्त्रणा</h1>
            <p className="truncate text-sm text-gold-300/80">{user.demo ? 'Demo admin' : user.email}</p>
          </div>
          <button type="button" onClick={() => void signOutAdmin()} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-gold-500/70 px-4 text-sm hover:bg-white/10">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Logout
          </button>
        </div>
        <div className="mx-auto mt-3 flex max-w-2xl flex-wrap items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm text-gold-300" data-testid="side-badge">
          <span>तपाईंको पक्ष: <b data-testid="my-side">{SIDE_LABEL[user.side].ne}</b> — यहाँका पाहुना र RSVP तपाईंले मात्र देख्नुहुन्छ।</span>
          {user.demo && (
            <button type="button" className="ml-auto rounded-full border border-gold-500/70 px-3 py-1" onClick={() => setDemoSide(user.side === 'groom' ? 'bride' : 'groom')} data-testid="demo-switch-side">
              Demo: अर्को पक्ष
            </button>
          )}
          {!user.demo && user.side === 'groom' && (
            <button
              type="button"
              className="ml-auto rounded-full border border-gold-500/70 px-3 py-1"
              data-testid="migrate-sides"
              onClick={() => {
                markOldDataAsGroomSide()
                  .then((r) => say('ok', `तयार: ${r.guests} पाहुना, ${r.invitations} लिंक, ${r.rsvps} जवाफ, ${r.attendance} उपस्थिति, ${r.management} management रेकर्ड दुलहा पक्षमा चिन्ह लाग्यो।`))
                  .catch((err) => say('error', friendlyError(err)));
              }}
            >
              पुरानो डाटा चिन्ह लगाउनुहोस् (एक पटक)
            </button>
          )}
        </div>
        <div className="mx-auto mt-4 flex max-w-2xl gap-2">
          <a href={mainPath} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-gold-400 px-4 text-base font-semibold text-maroon-950">
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Invitation हेर्नुहोस्
          </a>
          <button type="button" onClick={() => void copyLink()} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-gold-400 px-4 text-base text-gold-300 hover:bg-white/10">
            <Copy className="h-4 w-4" aria-hidden="true" />
            Link copy
          </button>
        </div>
        <div className="mx-auto mt-2 max-w-2xl">
          <Link to="/admin/guests" className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-gold-400 px-4 text-base text-gold-300 hover:bg-white/10">
            <Users className="h-4 w-4" aria-hidden="true" />
            पाहुना सूची र personal link
          </Link>
        </div>
        <div className="mx-auto mt-2 max-w-2xl">
          <Link to="/admin/media" className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-gold-400 px-4 text-base text-gold-300 hover:bg-white/10">
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            संगीत र फोटो ग्यालरी
          </Link>
        </div>
        <div className="mx-auto mt-2 max-w-2xl">
          <Link to="/admin/memories" className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-gold-400 px-4 text-base text-gold-300 hover:bg-white/10" data-testid="admin-memories-link">
            <Camera className="h-4 w-4" aria-hidden="true" />
            विवाहका सम्झना र पाहुनाका फोटो
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-5">
        {!backendReady && (
          <div className="rounded-2xl border border-gold-500/60 bg-white p-4 text-base text-maroon-900">
            <p className="font-semibold text-crimson-700">डेमो मोड (Demo mode)</p>
            <p className="mt-1 text-maroon-900/75">Firebase जोडिएको छैन। यहाँका परिवर्तन यही browser मा मात्र सेभ हुन्छन्, अरूले देख्दैनन्।</p>
          </div>
        )}

        <Section title="जोडी र परिवार" hint="नाम र परिवारको विवरण" icon={Heart} defaultOpen>
          <p className="rounded-xl bg-ivory-100 px-4 py-3 text-base text-maroon-900/80">English नाम invitation मा आफैं CAPITAL अक्षरमा देखिन्छ।</p>
          <BiField id="groom" label="वरको नाम" ne={draft.groomNe} en={draft.groomEn} onNe={(v) => update({ groomNe: v })} onEn={(v) => update({ groomEn: v })} />
          <BiField id="bride" label="वधूको नाम" ne={draft.brideNe} en={draft.brideEn} onNe={(v) => update({ brideNe: v })} onEn={(v) => update({ brideEn: v })} />
          <BiField id="gfam" label="वरको परिवार" hint="जस्तै: पिता-माताको नाम। ऐच्छिक।" ne={draft.groomFamilyNe} en={draft.groomFamilyEn} onNe={(v) => update({ groomFamilyNe: v })} onEn={(v) => update({ groomFamilyEn: v })} multiline rows={3} />
          <BiField id="bfam" label="वधूको परिवार" hint="ऐच्छिक।" ne={draft.brideFamilyNe} en={draft.brideFamilyEn} onNe={(v) => update({ brideFamilyNe: v })} onEn={(v) => update({ brideFamilyEn: v })} multiline rows={3} />
        </Section>

        <Section title="निमन्त्रणा व्यवस्थापन → जानकारी → पारिवारिक विवरण" hint="वर-वधू पक्षको परिवार, कार्यक्रम र निमन्त्रणा पाठ (सबै ऐच्छिक)" icon={ScrollText}>
          <FamilyEditor value={draft.traditionalInvitation} onChange={(traditionalInvitation) => update({ traditionalInvitation })} />
        </Section>

        <Section title="निमन्त्रणा व्यवस्थापन → जानकारी → दर्शनाभिलाषी र प्रार्थी" hint="दुलहा पक्ष र दुलही पक्षको छुट्टाछुट्टै सूची" icon={UsersRound}>
          {(user.side === 'groom' ? (['groom', 'bride'] as const) : (['bride', 'groom'] as const)).map((sd) => (
              <FamilyListEditor key={sd} side={sd} canEdit={sd === user.side || user.full === true} onNotice={(k, m) => say(k, m)} />
          ))}
        </Section>

        <Section title="निमन्त्रणा व्यवस्थापन → Link व्यवस्थापन" hint="तपाईंको पक्षको निमन्त्रणा Link" icon={Link2}>
          <LinkManager mySide={user.side} />
        </Section>

        <Section title="निमन्त्रणा व्यवस्थापन → डिजाइन → निमन्त्रणा पाठ" hint="तयारी वाक्य सम्पादन, थप र मेट्ने (नेपाली र English छुट्टै)" icon={ScrollText}>
          <TextEditor side={user.full ? 'groom' : user.side} value={draft.traditionalInvitation} data={draft} onChange={(traditionalInvitation) => update({ traditionalInvitation })} />
        </Section>

        <Section title="निमन्त्रणा व्यवस्थापन → डिजाइन → परम्परागत निमन्त्रणा पत्र" hint="रङ्ग, फन्ट, सजावट र प्रिभ्यू" icon={Crown}>
          <DesignEditor value={draft.traditionalInvitation} data={draft} onChange={(traditionalInvitation) => update({ traditionalInvitation })} />
        </Section>

        <Section title="फोटो" hint="जोडीको फोटो र व्यक्तिगत फोटो" icon={Camera}>
          <PhotoField id="photo-couple" label="जोडीको फोटो" hint="Portrait (उभिएको) फोटो राम्रो देखिन्छ। फोन बाटै छान्न मिल्छ, आफैं सानो बनाइन्छ।" value={draft.photos.couple} onChange={(url) => update({ photos: { ...draft.photos, couple: url } })} onError={photoError} folder="couple" maxSide={1600} />
          <PhotoField id="photo-groom" label="वरको फोटो (ऐच्छिक)" value={draft.photos.groom} onChange={(url) => update({ photos: { ...draft.photos, groom: url } })} onError={photoError} folder="groom" maxSide={1000} round />
          <PhotoField id="photo-bride" label="वधूको फोटो (ऐच्छिक)" value={draft.photos.bride} onChange={(url) => update({ photos: { ...draft.photos, bride: url } })} onError={photoError} folder="bride" maxSide={1000} round />
          <p className="text-sm text-maroon-900/60">फोटो छानेपछि तल "सेभ गर्नुहोस्" थिच्नुपर्छ, तब मात्र invitation मा देखिन्छ।</p>
        </Section>

        <Section title="कार्यक्रम र मिति" hint="विवाह, स्वागत भोज आदि: मिति, लग्न, स्थान, नक्सा" icon={Calendar}>
          <EventsEditor events={draft.events} countdownEventId={draft.countdownEventId} onChange={(events) => update({ events })} onCountdown={(id) => update({ countdownEventId: id })} />
        </Section>

        <Section title="निमन्त्रणा सन्देश" hint="शीर्षक र स्वागत सन्देश" icon={MessageSquareText}>
          <TextField id="greeting" label="शुरुको मन्त्र" value={draft.greeting} onChange={(v) => update({ greeting: v })} />
          <BiField id="heading" label="मुख्य शीर्षक" ne={draft.headingNe} en={draft.headingEn} onNe={(v) => update({ headingNe: v })} onEn={(v) => update({ headingEn: v })} />
          <BiField id="hero" label="पहिलो पानाको छोटो सन्देश" ne={draft.heroMessageNe} en={draft.heroMessageEn} onNe={(v) => update({ heroMessageNe: v })} onEn={(v) => update({ heroMessageEn: v })} multiline rows={2} />
          <BiField id="msg" label="पूरा निमन्त्रणा सन्देश" ne={draft.messageNe} en={draft.messageEn} onNe={(v) => update({ messageNe: v })} onEn={(v) => update({ messageEn: v })} multiline rows={6} />
        </Section>

        <Section title="शुभाशीर्वाद" hint="परिवार र आफन्तको सूची र आशीर्वाद" icon={Users}>
          <BlessingsEditor blessings={draft.blessings} onChange={(blessings) => update({ blessings })} onError={photoError} onNotice={(m) => say('ok', m)} />
        </Section>

        <Section title="फन्ट शैली" hint="नाम, शीर्षक र लेखनको फन्ट" icon={Type}>
          <FontsEditor fonts={draft.fonts} sample={draft} onChange={(fonts) => update({ fonts })} />
        </Section>

        <Section title="सम्पर्क" hint="Guest ले फोन गर्न सक्ने नम्बर" icon={Phone}>
          <TextField id="contact-name" label="सम्पर्क व्यक्तिको नाम" value={draft.contactName} onChange={(v) => update({ contactName: v })} />
          <TextField id="contact-phone" label="फोन नम्बर" type="tel" inputMode="tel" placeholder="+977 98XXXXXXXX" value={draft.contactPhone} onChange={(v) => update({ contactPhone: v })} />
        </Section>

        <p className="flex items-center gap-2 px-1 text-sm text-maroon-900/55">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          RSVP सूची र visitor हिसाब अर्को चरणमा थपिन्छ।
        </p>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gold-500/50 bg-ivory-50/95 backdrop-blur" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 pt-3">
          <p className="min-w-0 flex-1 text-sm leading-snug text-maroon-900/70">{dirty ? 'सेभ नगरिएका परिवर्तन छन्।' : 'सबै सेभ भएको छ।'}</p>
          <button type="button" onClick={discard} disabled={!dirty || saving} className={btnGhost}>
            <X className="h-4 w-4" aria-hidden="true" />
            {confirmDiscard ? 'पक्का हो?' : 'रद्द'}
          </button>
          <button type="button" onClick={() => void save()} disabled={!dirty || saving} className={btnPrimary}>
            {saving ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Check className="h-5 w-5" aria-hidden="true" />}
            {saving ? 'सेभ हुँदैछ...' : 'सेभ गर्नुहोस्'}
          </button>
        </div>
      </div>
    </div>
  );
}

