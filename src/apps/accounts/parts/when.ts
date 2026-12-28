/* The hour as every board writes it: "09:40". */
import { clock } from '../../../core/time.ts';
import type { Ms } from '../../../core/types.ts';

export const pad = (ms: Ms): string => clock(ms).padStart(5, '0');
