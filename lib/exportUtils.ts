import { Platform, Share } from 'react-native';

export function toCSV(headers: string[], rows: (string | number)[][]): string {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))];
  return lines.join('\n');
}

export async function exportCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const csv = toCSV(headers, rows);
  if (Platform.OS === 'web') {
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return;
    } catch (e) {
      // fall through to share
    }
  }
  try {
    await Share.share({ message: csv, title: filename });
  } catch (e) {
    // ignore
  }
}

export function printReport() {
  if (Platform.OS === 'web') {
    try {
      // @ts-ignore
      if (typeof window !== 'undefined' && window.print) window.print();
    } catch (e) {}
  }
}
