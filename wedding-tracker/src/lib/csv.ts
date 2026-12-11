/** One CSV cell. Quotes are doubled; cells that start with = + - @ get a leading ' so Excel never runs them as formulas. */
function cell(v: string | number): string {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/** Returns a CSV Blob with a BOM so Excel and Numbers show Nepali correctly. */
export function toCsvBlob(rows: (string | number)[][]): Blob {
  const text = rows.map((r) => r.map(cell).join(',')).join('\r\n');
  return new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
