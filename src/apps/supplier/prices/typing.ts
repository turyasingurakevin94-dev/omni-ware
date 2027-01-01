/* A figure in the page's address: null when there is none. */
export const numParam = (v: unknown): number | null => (v == null || v === '' || !Number(v) ? null : Number(v));
