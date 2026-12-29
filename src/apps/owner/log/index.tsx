/*
 * The Log (docs/canvas/owner-agent/Log.png): a day of it, one person's, one decision and another value for it, a search,
 * and any other day. Everything is read off the log as the server says it; a page adds only how it is shown (rules.ts).
 */
import type { ScreenDef } from '../../../ui/stack.ts';
import { Decision } from './act.tsx';
import { Log } from './day.tsx';
import { Days } from './days.tsx';
import { PersonLog } from './person.tsx';
import { Search } from './search.tsx';
import { Value } from './value.tsx';
import './log.css';

export const screens: Record<string, ScreenDef> = {
  log: { view: Log }, 'log/person': { view: PersonLog }, 'log/act': { view: Decision }, 'log/value': { view: Value }, 'log/search': { view: Search }, 'log/days': { view: Days },
};
