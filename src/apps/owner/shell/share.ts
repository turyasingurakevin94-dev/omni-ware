/*
 * A file handed to the phone: the phone app's own share sheet (@capacitor/share), a browser's, else a download.
 * False: they closed the sheet, so nothing was kept.
 */
import { inPhoneApp } from '../../../native/start.ts';

export async function shareFile(name: string, text: string): Promise<boolean> {
  const C = inPhoneApp(), P = C && C.Plugins, closed = (e: unknown) => (e as Error).name === 'AbortError' || /cancel/i.test(String((e as Error).message || e));
  if (P && P.Share && P.Filesystem) {
    const { uri } = await P.Filesystem.writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
    try { await P.Share.share({ files: [uri], title: name, dialogTitle: 'Save a copy' }); return true; } catch (e) { if (closed(e)) return false; throw e; }
  }
  const file = new File([text], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    // Refused for another reason than closing it (no tap behind it): the download below.
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (closed(e)) return false; }
  }
  const url = URL.createObjectURL(file), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}
