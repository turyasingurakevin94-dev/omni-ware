/* next/sourcing-demo.js: the Sourcing sample day, loaded only on ?demo (src/apps/sourcing/shell/store.ts). */
import { sourcingDemo } from './index.ts';

(window as unknown as { owSourcingDemo: unknown }).owSourcingDemo = { sourcingDemo };
