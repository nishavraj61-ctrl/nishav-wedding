/** The Firebase error code of a failure ("permission-denied", "storage/unauthorized" …), or ''. Shown next to a failure so the real cause can be read from a screenshot. */
export function errCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const c = String((err as { code: unknown }).code);
    return /^[\w/-]{1,60}$/.test(c) ? c : '';
  }
  return '';
}

export const withCode = (msg: string, err: unknown): string => {
  const c = errCode(err);
  return c ? `${msg} [${c}]` : msg;
};
