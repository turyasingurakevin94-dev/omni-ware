/*
 * The suppliers area (docs/canvas/sourcing-agent/BUILD.md). Its builder exports one screen per route id of
 * area 'suppliers' in shell/routes.ts; until then the shell draws each id's placeholder.
 */
import type { ScreenDef } from '../shell/nav.ts';

export const screens: Record<string, ScreenDef> = {};
