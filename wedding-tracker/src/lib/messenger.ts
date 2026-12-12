import { copyText } from './clipboard';

/**
 * Facebook Messenger sharing.
 * Officially supported routes (Meta): the Messenger share deep link on phones (opens Messenger's own "send to…" screen,
 * where you pick the person or chat) and the Facebook Send Dialog on desktop (needs a registered Facebook App ID).
 * Meta does not let a website pre-select the recipient or pre-fill free text: only the LINK is passed. So the guest's
 * personal link is what gets shared; you choose the conversation inside Messenger.
 * Nothing here knows whether the message was actually sent, so it never marks an invitation as "sent".
 */
export const messengerDeepLink = (link: string): string => `fb-messenger://share/?link=${encodeURIComponent(link)}`;
export const MESSENGER_WEB = 'https://www.messenger.com/';

export const isMobileDevice = (): boolean =>
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform));

export type MessengerResult = 'opened' | 'copied' | 'failed';

/**
 * Phone: hands over to the Messenger app. If the page is still in front a moment later, the app is probably not
 * installed, so the link is copied for pasting. Computer: copies the link and opens messenger.com.
 */
export async function shareViaMessenger(link: string): Promise<MessengerResult> {
  if (isMobileDevice()) {
    let left = false;
    const mark = () => { if (document.visibilityState === 'hidden') left = true; };
    document.addEventListener('visibilitychange', mark);
    window.addEventListener('pagehide', mark);
    window.location.href = messengerDeepLink(link);
    await new Promise((r) => window.setTimeout(r, 1500));
    document.removeEventListener('visibilitychange', mark);
    window.removeEventListener('pagehide', mark);
    if (left) return 'opened';
    return (await copyText(link)) ? 'copied' : 'failed';
  }
  const ok = await copyText(link);
  window.open(MESSENGER_WEB, '_blank', 'noopener');
  return ok ? 'copied' : 'failed';
}
