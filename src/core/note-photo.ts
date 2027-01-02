/** The yard's photo rides in the note ("… · photo: <path>", store yard.ts returnAsk): apart again, so its path is never read out. */
export function notePhoto(note: string): [string, string | null] {
  const m = / ?·? ?photo: (\S+)/.exec(note);
  return m ? [(note.slice(0, m.index) + note.slice(m.index + m[0].length)).trim(), m[1]] : [note, null];
}
