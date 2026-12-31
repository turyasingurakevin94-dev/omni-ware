/* TD28 · Which shop? for Sales: the shared screen (src/ui/WhichShop.tsx), opened with this app's session. */
import type { JSX } from 'preact';
import { WhichShop as Screen } from '../../../ui/WhichShop.tsx';
import { openShop, session } from './store.ts';

export function WhichShop(): JSX.Element {
  return <Screen shops={(session.value && session.value.shops) || []} app="SALES" onOpen={(id) => { void openShop(id); }} />;
}
