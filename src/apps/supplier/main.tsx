/*
 * The Supplier app (docs/spec/04-screens-supplier-data.md; the canvas docs/canvas/supplier-agent/, BUILD.md there).
 * Built by tools/build-app.js into supplier.html (switched 2026-12-29; the old page is old/supplier.html). ?demo opens the
 * sample day, nothing sent anywhere (src/core/supplier/demo, &state=ask|coming|prices|money …); &push=<kind> taps a push.
 */
import '../../ui/autofocus.ts';
import '../../ui/doubletap.ts';
import { render } from 'preact';
import '../../ui/tokens.css';
import '../sales/app.css';
import './shell/shell.css';
import { supplierPortal } from '../../core/supplier/portal.ts';
import { watchKeyboard } from '../../ui/keyboard.ts';
import { App } from './shell/App.tsx';
import { demoOpen, startNative } from './shell/native.ts';
import './shell/screens.ts';
import { demo, isDemo, phase, start } from './shell/store.ts';

render(<App />, document.getElementById('app') as HTMLElement);
// Back, the bars, the live update and the pushes in the phone app; the service worker in a browser (shell/native.ts).
startNative();
watchKeyboard();
void start(supplierPortal).then(() => { if (isDemo && phase.value === 'ready') demoOpen(demo()?.opens); });
