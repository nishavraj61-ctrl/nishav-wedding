const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'; // no look-alikes (0/O, 1/l/I)

/** Secure random link token. 16 chars from a 57-letter alphabet is about 93 bits: not guessable. */
export function newToken(length = 16): string {
  const limit = 256 - (256 % ALPHABET.length); // avoids modulo bias
  let out = '';
  while (out.length < length) {
    const bytes = new Uint8Array(length * 2);
    crypto.getRandomValues(bytes);
    for (const b of bytes) {
      if (b < limit && out.length < length) out += ALPHABET[b % ALPHABET.length];
    }
  }
  return out;
}

export function newGuestId(): string {
  return crypto.randomUUID();
}
