/*
 * The capture area (docs/canvas/sourcing-agent/BUILD.md): the red + and the searches that found nothing.
 *
 *   capture        { words?, how? }   Capture p1 (we sell it: Send to Sales) · p2 (seen at a shop: Start the ask) · row 2's states
 *   capture/miss   { key }            Capture p3 (Found nothing · rawl plug 6) · p4 (pvc glue)
 */
import type { ScreenDef } from '../shell/nav.ts';
import { CaptureView } from './Capture.tsx';
import { MissSheet } from './Miss.tsx';

export const screens: Record<string, ScreenDef> = {
  capture: { view: CaptureView, tabBar: false },
  'capture/miss': { view: MissSheet, tabBar: false },
};
