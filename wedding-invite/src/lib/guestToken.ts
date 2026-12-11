import { fetchInvitationDoc } from './invite';
import type { InvitationDoc } from '../types/guest';

const KEY = 'wedding_token_v1';
const TOKEN_RE = /^[A-Za-z0-9]{10,40}$/;

/** Remembers the guest's invitation token for this browser session (so /memories knows who may upload). */
export function rememberToken(token: string): void {
  if (!TOKEN_RE.test(token)) return;
  try {
    sessionStorage.setItem(KEY, token);
  } catch {
    /* ignore */
  }
}

/** Token from ?t= in the address, else the one remembered from the personal invitation page. */
export function currentToken(search = window.location.search): string {
  const q = new URLSearchParams((window as unknown as { __SEARCH__?: string }).__SEARCH__ ?? search).get('t') ?? '';
  if (TOKEN_RE.test(q)) {
    rememberToken(q);
    return q;
  }
  try {
    const s = sessionStorage.getItem(KEY) ?? '';
    return TOKEN_RE.test(s) ? s : '';
  } catch {
    return '';
  }
}

/** The token only counts if a real invitation exists for it. */
export async function resolveGuest(token: string): Promise<InvitationDoc | null> {
  if (!token) return null;
  try {
    return await fetchInvitationDoc(token);
  } catch {
    return null;
  }
}
