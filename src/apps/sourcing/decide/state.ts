/*
 * What the last price Save moved, for the end screen it opens (Prices p4 "Done for today": "1 price up",
 * Ruth · Cost up · Y12 42,000 → 43,500). The books keep only today's figure, not the one it replaced.
 */
import { signal } from '@preact/signals';

export interface SaveMoved { supplierId: string; at: number; ups: { item: string; was: number; now: number }[] }

export const lastSave = signal<SaveMoved | null>(null);
