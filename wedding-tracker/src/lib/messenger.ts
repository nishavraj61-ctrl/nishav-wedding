import { copyText } from './clipboard';

/**
 * Facebook Messenger sharing of the COMPLETE personalised invitation message (the very same text WhatsApp sends).
 *
 * What Meta allows: Messenger's own share link (fb-messenger://share) and the Facebook Send Dialog carry only a LINK
 * (plus an app id); neither accepts free message text, and a Page/Send API can only message people who first wrote to a Page.
 * So the full text cannot be pre-filled by a website through Meta. The closest reliable route is:
 *   1. copy the whole message to the clipboard (always),
 *   2. open the phone's share sheet with the whole message as text (Web Share API): choose Messenger, then the person.
 *      Messenger's share target accepts text, so on most phones the message arrives already filled in;
 *   3. if the share sheet is unavailable, open Messenger itself so you can pick the chat and paste.
 * Nothing here can tell whether the message was really sent, so it never marks an invitation "sent".
 */
export const MESSENGER_APP = 'fb-messenger://';
export const MESSENGER_WEB = 'https://www.messenger.com/';

export const isMobileDevice = (): boolean =>
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform));

/** shared: share sheet used; cancelled: closed without choosing; opened: Messenger app opened; copied: message copied only (web messenger opened). */
export type MessengerResult = 'shared' | 'cancelled' | 'opened' | 'copied' | 'failed';
export interface MessengerOutcome { result: MessengerResult; copied: boolean }

export async function shareViaMessenger(text: string): Promise<MessengerOutcome> {
  const copying = copyText(text); // started inside the tap, so the browser allows it
  if (isMobileDevice() && typeof navigator.share === 'function') {
    try {
      await navigator.share({ text });
      return { result: 'shared', copied: await copying };
    } catch (err) {
      if ((err as Error).name === 'AbortError') return { result: 'cancelled', copied: await copying };
      /* share sheet not usable here: fall through to opening Messenger */
    }
  }
  const copied = await copying;
  if (isMobileDevice()) {
    let left = false;
    const mark = () => { if (document.visibilityState === 'hidden') left = true; };
    document.addEventListener('visibilitychange', mark);
    window.addEventListener('pagehide', mark);
    window.location.href = MESSENGER_APP;
    await new Promise((r) => window.setTimeout(r, 1500));
    document.removeEventListener('visibilitychange', mark);
    window.removeEventListener('pagehide', mark);
    return { result: left ? 'opened' : copied ? 'copied' : 'failed', copied };
  }
  window.open(MESSENGER_WEB, '_blank', 'noopener');
  return { result: copied ? 'copied' : 'failed', copied };
}

/** Message (Nepali key, shown through t()) telling the person exactly what to do next. */
export function messengerNote(o: MessengerOutcome): string {
  switch (o.result) {
    case 'shared':
      return o.copied
        ? 'पूरा सन्देश तयार छ र copy पनि भयो। Messenger छानेर पाउने मान्छे छान्नुहोस्। सन्देश खाली देखिए paste गर्नुहोस्। पठाएपछि "पठाइयो चिन्ह लगाउनुहोस्" थिच्नुहोस्।'
        : 'Messenger छानेर पाउने मान्छे छान्नुहोस्। पठाएपछि "पठाइयो चिन्ह लगाउनुहोस्" थिच्नुहोस्।';
    case 'cancelled':
      return 'Share रद्द भयो। केही पठाइएको छैन।';
    case 'opened':
      return 'Messenger खुल्यो र पूरा सन्देश copy भयो। चाहिएको chat खोलेर paste गरी पठाउनुहोस्, अनि "पठाइयो चिन्ह लगाउनुहोस्" थिच्नुहोस्।';
    case 'copied':
      return 'पूरा सन्देश copy भयो। Messenger मा चाहिएको chat खोलेर paste गरी पठाउनुहोस्, अनि "पठाइयो चिन्ह लगाउनुहोस्" थिच्नुहोस्।';
    default:
      return 'Copy गर्न सकिएन। माथिको सन्देश आफैँ select गरेर copy गर्नुहोस्।';
  }
}
/** Share was really started (not cancelled / failed): counts as sharing activity, never as "sent". */
export const messengerStarted = (o: MessengerOutcome): boolean => o.result === 'shared' || o.result === 'opened' || o.result === 'copied';
