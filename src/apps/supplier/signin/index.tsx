/* The Supplier's signin area: Today 1 and 2: Open, and the PIN. Each route id it builds is added here (shell/routes.ts; BUILD.md). */
import type { ScreenDef } from '../../../ui/stack.ts';
import { Open } from './Open.tsx';
import { Pin } from './Pin.tsx';

export const screens: Record<string, ScreenDef> = { 'signin/open': { view: Open }, 'signin/pin': { view: Pin } };
