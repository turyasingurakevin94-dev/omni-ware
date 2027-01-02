/*
 * The Store app (docs/spec/04-screens-store.md, the canvas "Store — in the agent app's
 * language", docs/canvas/store-agent/). Built by tools/build-app.js into store.html at the
 * root (switched 2026-11-12, docs/rebuild.md; the old page, old/store.html, was retired on 2026-12-24); ?demo opens
 * the sample day (src/core/store/demo).
 */
import '../../ui/doubletap.ts';
import '../../ui/autofocus.ts';
import { render } from 'preact';
import { startLink } from '../../native/link.ts';
import { mountFirstPassword } from '../../ui/FirstPassword.tsx';
import { STORE_AUTH_KEY } from '../../core/store/supabase/index.ts';
import '../../ui/tokens.css';
import '../sales/app.css';
import './shell/store.css';
import { keepPage } from '../../ui/keep-page.ts';
import { watchKeyboard } from '../../ui/keyboard.ts';
import { App } from './shell/App.tsx';
import './shell/screens.ts';
import { preloadAreas } from './shell/areas.ts';
import { startNative } from './shell/native.ts';
import { start } from './shell/store.ts';

render(<App />, document.getElementById('app') as HTMLElement);

// An email link opened the app: the person chooses a password before anything else (src/ui/FirstPassword.tsx).

mountFirstPassword(STORE_AUTH_KEY, 'Store');
// The hire link, opened in the phone app: signed in (src/native/link.ts).
startLink(STORE_AUTH_KEY);
// Inside the phone app: Back, the bars, the live update and the pushes (shell/native.ts). Nothing in a browser.
startNative();
watchKeyboard();
keepPage();
void start();
// Pack, Goods in, Shelf and Out, quietly after the first paint (shell/areas.ts).
requestAnimationFrame(() => setTimeout(() => { void preloadAreas(); }, 0));
